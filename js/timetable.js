const TimetableModule = {
  data: null,
  allGroups: [],
  selectedGroup: '',

  TIME_SLOTS: ['08:00 AM', '08:50 AM', '09:40 AM', '10:30 AM', '11:20 AM', '12:10 PM', '01:00 PM', '01:50 PM', '02:40 PM', '03:30 PM', '04:20 PM', '05:10 PM', '06:00 PM'],
  BASE_TIME_SLOTS: ['08:00 AM', '08:50 AM', '09:40 AM', '10:30 AM', '11:20 AM', '12:10 PM', '01:00 PM', '01:50 PM', '02:40 PM', '03:30 PM', '04:20 PM'],
  DAYS: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  PREPX_TIMETABLE_URL: 'https://www.prepx.fun/timetable/schedule.json',
  LOCAL_TIMETABLE_URL: './data/timetable.json',
  LIVE_CACHE_KEY: 'thapar_live_timetable_v1',
  LIVE_META_KEY: 'thapar_live_timetable_meta_v1',
  SYNC_INTERVAL_MS: 90 * 24 * 60 * 60 * 1000, // 3 months (~90 days)
  CHECK_INTERVAL_MS: 24 * 60 * 60 * 1000,     // Daily check (avoids 32-bit timer overflow)
  _syncTimer: null,
  _syncInFlight: false,
  _lastAttemptAt: 0,
  _syncState: { source: 'bundled', lastSync: 0, batchCount: 0 },

  isSyncDue() {
    const last = this._syncState?.lastSync || 0;
    return !last || (Date.now() - last >= this.SYNC_INTERVAL_MS);
  },

  async init() {
    this.bindEvents();
    try {
      await this.fetchData();
      const loadEl = document.getElementById('tt-loading-state');
      if (loadEl) loadEl.style.display = 'none';

      if (window.App && typeof window.App.populateBatchDatalist === 'function') {
        window.App.populateBatchDatalist();
      }

      const p = window.THAPAR_DATA?.userProfile;
      const cs = window.THAPAR_DATA?.counsellingStatus;
      const targetGroup = this._pendingGroup || (p && p.group) || (cs && cs.classGroup) || '1B44';

      this.selectGroup(targetGroup);

      // Sync zeroed attendance courses from the batch timetable if fresh first-time session has none
      if (window.AttendanceModule && typeof window.AttendanceModule.syncFromTimetableIfFresh === 'function') {
        window.AttendanceModule.syncFromTimetableIfFresh(targetGroup);
      }

      this.startLiveSync();
    } catch (err) {
      console.error(err);
      const loadEl = document.getElementById('tt-loading-state');
      const errEl = document.getElementById('tt-error-state');
      if (loadEl) loadEl.style.display = 'none';
      if (errEl) errEl.style.display = 'block';
    }
  },

  _loadCachedSchedule() {
    try {
      const raw = localStorage.getItem(this.LIVE_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? this._normalizeSchedule(parsed) : null;
    } catch {
      return null;
    }
  },

  _saveCachedSchedule(schedule, meta) {
    try {
      localStorage.setItem(this.LIVE_CACHE_KEY, JSON.stringify(schedule));
      localStorage.setItem(this.LIVE_META_KEY, JSON.stringify(meta));
    } catch {
      // Storage quota full — keep merged schedule in memory
    }
  },

  _loadMeta() {
    try {
      const raw = localStorage.getItem(this.LIVE_META_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  _mergeSchedules(baseSchedule, incomingSchedule) {
    // Additive merge: update changed batches & add new ones, never delete previously cached batches
    const merged = { ...(baseSchedule || {}) };
    let added = 0;
    let updated = 0;
    Object.keys(incomingSchedule || {}).forEach((groupKey) => {
      const nextGroup = incomingSchedule[groupKey];
      if (!nextGroup || typeof nextGroup !== 'object') return;
      if (!merged[groupKey]) {
        merged[groupKey] = nextGroup;
        added++;
      } else if (JSON.stringify(merged[groupKey]) !== JSON.stringify(nextGroup)) {
        merged[groupKey] = nextGroup;
        updated++;
      }
    });
    return { merged, added, updated };
  },

  _formatSyncTime(ts) {
    if (!ts) return '';
    try {
      return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  },

  updateSyncBadge(status = 'idle') {
    const badge = document.getElementById('tt-live-sync-status');
    const btn = document.getElementById('tt-live-sync-btn');
    if (btn) {
      btn.classList.toggle('is-syncing', status === 'syncing');
      btn.disabled = status === 'syncing';
    }
    if (!badge) return;
    badge.classList.remove('is-live', 'is-syncing', 'is-offline');
    const count = this.allGroups.length || this._syncState.batchCount || 0;
    const tStr = this._formatSyncTime(this._syncState.lastSync);
    if (status === 'syncing') {
      badge.classList.add('is-syncing');
      badge.textContent = 'Syncing PrepX...';
    } else if (this._syncState.source === 'prepx-live') {
      badge.classList.add('is-live');
      badge.textContent = `Live · PrepX · ${count} batches${tStr ? ` · ${tStr}` : ''}`;
    } else if (this._syncState.source === 'cache') {
      badge.classList.add('is-offline');
      badge.textContent = `Cached · ${count} batches${tStr ? ` · ${tStr}` : ''}`;
    } else {
      badge.classList.add('is-offline');
      badge.textContent = `Snapshot · ${count} batches`;
    }
  },

  _normalizeTimeKey(rawKey) {
    const str = String(rawKey || '').trim();
    const m = str.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!m) return str;
    const hh = String(parseInt(m[1], 10)).padStart(2, '0');
    return `${hh}:${m[2]} ${m[3].toUpperCase()}`;
  },

  _normalizeSchedule(rawData) {
    const normalized = {};
    if (!rawData || typeof rawData !== 'object') return normalized;
    Object.keys(rawData).forEach((groupKey) => {
      if (!groupKey || groupKey === 'null' || !rawData[groupKey] || typeof rawData[groupKey] !== 'object') return;
      const daysObj = {};
      Object.entries(rawData[groupKey]).forEach(([day, slots]) => {
        if (!slots || typeof slots !== 'object') return;
        const cleanSlots = {};
        Object.entries(slots).forEach(([timeKey, slotVal]) => {
          cleanSlots[this._normalizeTimeKey(timeKey)] = slotVal;
        });
        daysObj[day] = cleanSlots;
      });
      normalized[groupKey] = daysObj;
    });
    return normalized;
  },

  async fetchData() {
    // 1. Load bundled snapshot & any previously saved live cache immediately so UI stays fast & zero-loss
    let bundled = {};
    try {
      const localRes = await fetch(this.LOCAL_TIMETABLE_URL);
      if (localRes.ok) {
        bundled = this._normalizeSchedule(await localRes.json());
      }
    } catch {
      // Continue with local cache if bundled fetch fails
    }

    const cached = this._loadCachedSchedule();
    const cachedMeta = this._loadMeta();
    const { merged } = this._mergeSchedules(bundled, cached || {});

    if (!Object.keys(merged).length) {
      throw new Error('Failed to load timetable');
    }

    this.data = merged;
    this.allGroups = Object.keys(this.data).sort();
    this._syncState = {
      source: cached ? 'cache' : 'bundled',
      lastSync: cachedMeta?.lastSync || 0,
      batchCount: this.allGroups.length
    };
    this.updateSyncBadge('idle');
    if (window.App && typeof window.App.syncRealStats === 'function') {
      window.App.syncRealStats();
    }
    if (window.App && typeof window.App.populateBatchDatalist === 'function') {
      window.App.populateBatchDatalist();
    }
  },

  async syncFromPrepX({ silent = true, force = false } = {}) {
    if (this._syncInFlight) return { ok: false, reason: 'in-flight' };
    if (!force && !this.isSyncDue()) {
      return { ok: false, reason: 'not-due' };
    }
    const now = Date.now();
    if (!force && now - this._lastAttemptAt < 15000) {
      return { ok: false, reason: 'cooldown' };
    }
    this._lastAttemptAt = now;
    this._syncInFlight = true;
    this.updateSyncBadge('syncing');

    try {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 8000) : null;
      const url = `${this.PREPX_TIMETABLE_URL}?_t=${now}`;
      const res = await fetch(url, {
        cache: 'no-cache',
        ...(ctrl ? { signal: ctrl.signal } : {})
      });
      if (timer) clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const parsed = await res.json();
      if (!parsed || typeof parsed !== 'object' || Object.keys(parsed).length < 50) {
        throw new Error('Invalid timetable payload');
      }

      const incoming = this._normalizeSchedule(parsed);
      const prevSelectedSnapshot = this.selectedGroup && this.data ? JSON.stringify(this.data[this.selectedGroup] || null) : null;
      const { merged, added, updated } = this._mergeSchedules(this.data || {}, incoming);

      this.data = merged;
      this.allGroups = Object.keys(this.data).sort();
      const meta = {
        source: 'prepx-live',
        lastSync: Date.now(),
        batchCount: this.allGroups.length
      };
      this._syncState = meta;
      this._saveCachedSchedule(this.data, meta);
      this.updateSyncBadge('idle');

      if (window.App && typeof window.App.syncRealStats === 'function') {
        window.App.syncRealStats();
      }
      if (window.App && typeof window.App.populateBatchDatalist === 'function') {
        window.App.populateBatchDatalist();
      }

      const totalChanges = added + updated;
      if (totalChanges > 0) {
        const nextSelectedSnapshot = this.selectedGroup && this.data ? JSON.stringify(this.data[this.selectedGroup] || null) : null;
        if (this.selectedGroup && prevSelectedSnapshot !== nextSelectedSnapshot) {
          this.renderTable(this.selectedGroup);
        }
        if (window.AttendanceModule && typeof window.AttendanceModule.syncFromTimetableIfFresh === 'function' && this.selectedGroup) {
          window.AttendanceModule.syncFromTimetableIfFresh(this.selectedGroup);
        }
        if (window.App && typeof window.App.showToast === 'function') {
          window.App.showToast(`Timetable updated live from PrepX (${added ? `${added} new, ` : ''}${updated} updated) ⚡`, 'success');
        }
      } else if (!silent && window.App && typeof window.App.showToast === 'function') {
        window.App.showToast('Timetable synced with PrepX — already up to date.', 'info');
      }

      return { ok: true, added, updated };
    } catch (err) {
      this.updateSyncBadge('idle');
      if (!silent && window.App && typeof window.App.showToast === 'function') {
        window.App.showToast('Could not reach PrepX live — keeping cached timetable.', 'info');
      }
      return { ok: false, reason: 'network' };
    } finally {
      this._syncInFlight = false;
    }
  },

  startLiveSync() {
    if (this._syncTimer) return;
    // Sync silently in the background only if never synced or >= 3 months have elapsed
    if (this.isSyncDue()) {
      this.syncFromPrepX({ silent: true, force: true });
    }

    // Safe daily check against the 3-month timestamp (avoids 32-bit setInterval overflow)
    this._syncTimer = setInterval(() => {
      if (document.visibilityState === 'visible' && this.isSyncDue()) {
        this.syncFromPrepX({ silent: true });
      }
    }, this.CHECK_INTERVAL_MS);

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.isSyncDue()) {
        this.syncFromPrepX({ silent: true });
      }
    });
    window.addEventListener('online', () => {
      if (this.isSyncDue()) {
        this.syncFromPrepX({ silent: true, force: true });
      }
    });
    window.addEventListener('focus', () => {
      if (this.isSyncDue()) {
        this.syncFromPrepX({ silent: true });
      }
    });
  },

  render() {
    const group = this.selectedGroup
      || this._pendingGroup
      || window.THAPAR_DATA?.userProfile?.group
      || window.THAPAR_DATA?.counsellingStatus?.classGroup
      || '1B44';
    if (this.data && this.allGroups && this.allGroups.length) {
      this.selectGroup(group);
    }
  },

  bindEvents() {
    const form = document.getElementById('timetable-search-form');
    const input = document.getElementById('tt-group-search');
    const resultsBox = document.getElementById('tt-search-results');

    if (form && input) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        if (input.value.trim()) {
          this.selectGroup(input.value.trim());
        }
      });
    }

    if (input) {
      input.addEventListener('input', () => {
        this.renderResults(input.value);
      });
    }

    document.addEventListener('click', (e) => {
      if (!e.target.closest('#timetable-search-form') && resultsBox) {
        resultsBox.style.display = 'none';
      }
    });
  },

  resolveGroup(query) {
    if (!query || !this.allGroups || !this.allGroups.length) return '';
    const raw = String(query).trim();
    const compact = raw.replace(/\s+/g, '').toUpperCase();
    const alnum = raw.replace(/[^a-z0-9]/gi, '').toUpperCase();

    const direct = (
      this.allGroups.find(g => g.toUpperCase() === raw.toUpperCase()) ||
      this.allGroups.find(g => g.replace(/\s+/g, '').toUpperCase() === compact) ||
      this.allGroups.find(g => g.replace(/[^a-z0-9]/gi, '').toUpperCase() === alnum)
    );
    if (direct) return direct;

    // Normalize legacy "2CO11" / "3CO15" input -> PrepX "2C11" / "3C15"
    if (/^\dCO\d+$/i.test(alnum)) {
      const noO = alnum.replace(/^(\d)CO/i, '$1C');
      const matchNoO = this.allGroups.find(g => g.toUpperCase() === noO);
      if (matchNoO) return matchNoO;
    }

    // Handle 1A1A -> 1A11 style letter suffixes
    if (/^\d[A-Z]\d[A-I]$/i.test(alnum)) {
      const digitIdx = 'ABCDEFGHI'.indexOf(alnum.slice(-1)) + 1;
      const numericCode = alnum.slice(0, -1) + String(digitIdx);
      const matchAlias = this.allGroups.find(g => g.toUpperCase() === numericCode);
      if (matchAlias) return matchAlias;
    }

    return '';
  },

  getSubjectsForGroup(groupName) {
    const resolved = this.resolveGroup(groupName);
    const batchData = resolved && this.data ? this.data[resolved] : null;
    if (!batchData) return [];

    const byCode = new Map();
    this.DAYS.forEach(day => {
      const daySlots = batchData[day];
      if (!daySlots) return;
      this.TIME_SLOTS.forEach(time => {
        const slot = daySlots[time];
        if (!slot) return;
        const [code, , name, type] = slot;
        if (type === 'Elective' || !code) return;
        const rawCode = String(code).trim().toUpperCase();
        const baseCode = rawCode.replace(/^([A-Z]{2,4}\d{3})[LPT]$/, '$1');
        if (!baseCode || byCode.has(baseCode)) return;
        byCode.set(baseCode, {
          id: 'sub-tt-' + baseCode.toLowerCase().replace(/[^a-z0-9]/g, ''),
          code: baseCode,
          name: (name && String(name).trim()) || baseCode,
          faculty: 'TIET Faculty',
          totalClasses: 0,
          attendedClasses: 0,
          credits: 3.5
        });
      });
    });

    return Array.from(byCode.values());
  },

  yearLabel(code) {
    const y = code[0];
    return y === '1' ? 'First Year' : y === '2' ? 'Second Year' : y === '3' ? 'Third Year' : y === '4' ? 'Fourth Year' : `Year ${y}`;
  },

  renderResults(query) {
    const resultsBox = document.getElementById('tt-search-results');
    if (!resultsBox) return;
    resultsBox.innerHTML = '';
    const q = query.trim().toLowerCase();

    if (!q) {
      resultsBox.style.display = 'none';
      return;
    }

    const matches = this.allGroups.filter(g => g.toLowerCase().includes(q)).slice(0, 50);

    if (matches.length === 0) {
      resultsBox.innerHTML = '<div style="padding: 1rem; text-align: center; color: var(--text-muted); font-size: 0.85rem;">No matching groups found</div>';
      resultsBox.style.display = 'block';
      return;
    }

    matches.forEach(g => {
      const div = document.createElement('div');
      div.className = 'tt-search-item';
      div.innerHTML = `
        <span style="font-weight: 700; color: var(--text-primary);">${g}</span>
        <span style="font-size: 0.72rem; color: var(--text-muted); background: var(--bg-sunk); padding: 2px 8px; border-radius: 20px; border: 1px solid var(--border-subtle); margin-left: auto;">${this.yearLabel(g)}</span>
      `;
      div.addEventListener('click', () => {
        this.selectGroup(g);
      });
      resultsBox.appendChild(div);
    });

    resultsBox.style.display = 'block';
  },

  selectGroup(groupName) {
    const cleanInput = (groupName || '').trim().toUpperCase();
    if (!cleanInput) return;

    this._pendingGroup = cleanInput;
    const input = document.getElementById('tt-group-search');
    const resultsBox = document.getElementById('tt-search-results');
    const display = document.getElementById('tt-selected-display');
    const titleEl = document.getElementById('tt-allotted-title');
    const subEl = document.getElementById('tt-allotted-sub');
    const errEl = document.getElementById('tt-error-state');
    const containerEl = document.getElementById('tt-grid-container');
    const tableEl = document.getElementById('tt-native-table');

    // Data still loading — headers reflect the requested batch while spinner finishes
    if (!this.data || !this.allGroups.length) {
      if (input) input.value = cleanInput;
      if (titleEl) titleEl.innerText = `Live Schedule — Class Group ${cleanInput}`;
      if (subEl) subEl.innerText = `Loading schedule for batch ${cleanInput}...`;
      return;
    }

    const resolved = this.resolveGroup(cleanInput);
    if (!resolved) {
      this.selectedGroup = cleanInput;
      if (input) input.value = cleanInput;
      if (resultsBox) resultsBox.style.display = 'none';
      if (display) {
        display.innerHTML = `
          <span class="selected-badge" style="display: inline-flex; align-items: center; gap: 6px; background: rgba(234, 67, 53, 0.14); border: 1px solid rgba(234, 67, 53, 0.35); border-radius: 9999px; padding: 4px 12px; font-size: 0.78rem; font-weight: 600; color: var(--danger-rose);">
            ⚠ Group "${cleanInput}" not found in timetable list — select a batch above
          </span>
        `;
      }
      if (titleEl) titleEl.innerText = `Live Schedule — Batch ${cleanInput}`;
      if (subEl) subEl.innerText = `No matching schedule found for "${cleanInput}". Search your exact TIET group code above.`;
      if (tableEl) tableEl.innerHTML = '';
      if (containerEl) containerEl.style.display = 'none';
      if (errEl) {
        errEl.textContent = `No timetable schedule found for batch "${cleanInput}". Search or pick your exact TIET group code above.`;
        errEl.style.display = 'block';
      }
      return;
    }

    if (errEl) errEl.style.display = 'none';
    this.selectedGroup = resolved;
    this._pendingGroup = resolved;
    if (input) input.value = resolved;
    if (resultsBox) resultsBox.style.display = 'none';

    if (display) {
      display.innerHTML = `
        <span class="selected-badge" style="display: inline-flex; align-items: center; gap: 6px; background: rgba(52, 168, 83, 0.14); border: 1px solid rgba(52, 168, 83, 0.32); border-radius: 9999px; padding: 4px 12px; font-size: 0.78rem; font-weight: 600; color: var(--safe-emerald);">
          ✓ Allotted Group: ${resolved} • ${this.yearLabel(resolved)} (UG 2026-27 Even)
        </span>
      `;
    }

    if (titleEl) titleEl.innerText = `Live Schedule — Class Group ${resolved}`;
    if (subEl) subEl.innerText = `Allotted Weekly Schedule (${this.yearLabel(resolved)}) • PrepX Even Sem (Jan–May 2027)`;

    this.renderTable(resolved);
  },

  formatTime(t) {
    return t.replace(/^0/, '').replace(' ', '').toLowerCase();
  },

  typeToClass(type) {
    if (!type) return 'tt-cell-empty';
    const t = type.toLowerCase();
    if (t === 'lecture') return 'tt-cell-l';
    if (t === 'practical') return 'tt-cell-p';
    if (t === 'tutorial') return 'tt-cell-t';
    return 'tt-cell-empty';
  },

  getSelections(batchId) {
    try {
      const raw = localStorage.getItem('tt_electives_' + batchId);
      return raw ? JSON.parse(raw) : {};
    } catch { return {}; }
  },

  saveSelections(batchId, selections) {
    try { localStorage.setItem('tt_electives_' + batchId, JSON.stringify(selections)); } catch { }
  },

  renderTable(groupName) {
    const tableEl = document.getElementById('tt-native-table');
    const containerEl = document.getElementById('tt-grid-container');
    const batchData = this.data[groupName];

    if (!batchData) return;

    const selections = this.getSelections(groupName);
    const hasSaturday = batchData.Saturday && Object.keys(batchData.Saturday).length > 0;
    const activeDays = hasSaturday ? this.DAYS : this.DAYS.slice(0, 5);
    const activeSlots = this.TIME_SLOTS.filter((time) => (
      this.BASE_TIME_SLOTS.includes(time) ||
      activeDays.some((day) => Boolean(batchData[day] && batchData[day][time]))
    ));

    tableEl.innerHTML = '';

    // Header Row
    const headTr = document.createElement('tr');
    const timeTh = document.createElement('th');
    timeTh.className = 'tt-header-col';
    timeTh.textContent = 'Time';
    headTr.appendChild(timeTh);

    activeDays.forEach(day => {
      const th = document.createElement('th');
      th.className = 'tt-header-col';
      th.textContent = day.slice(0, 3).toUpperCase();
      headTr.appendChild(th);
    });
    tableEl.appendChild(headTr);

    // Data Rows
    activeSlots.forEach(time => {
      const tr = document.createElement('tr');

      const timeTd = document.createElement('td');
      timeTd.className = 'tt-time-col';
      timeTd.textContent = this.formatTime(time);
      tr.appendChild(timeTd);

      activeDays.forEach(day => {
        const slot = batchData[day]?.[time] ?? null;
        const selKey = `${day}|${time}`;
        const td = this.buildCell(slot, selKey, groupName, selections);
        tr.appendChild(td);
      });

      tableEl.appendChild(tr);
    });

    containerEl.style.display = 'block';
    if (window.App && typeof window.App.replayPanelItemsDownToUp === 'function') {
      requestAnimationFrame(() => window.App.replayPanelItemsDownToUp(containerEl));
    }
  },

  buildCell(slot, selKey, batchId, selections) {
    const td = document.createElement('td');

    if (!slot) {
      td.className = 'tt-cell-empty';
      return td;
    }

    const [code, room, name, type, week, electives] = slot;
    const isElective = type === 'Elective' && electives && electives.length > 0;

    if (isElective) {
      return this.buildElectiveCell(td, slot, selKey, batchId, selections);
    }

    const typeClass = this.typeToClass(type);
    td.className = `tt-cell-filled ${typeClass}`;

    let innerHTML = `<div class="tt-cell-code">${code} ${room ? '<br><span style="opacity:0.7">' + room + '</span>' : ''}</div>`;
    if (name) innerHTML += `<div class="tt-cell-name">${name}</div>`;
    if (week === 1 || week === 2) innerHTML += `<div class="tt-cell-week">Week ${week}</div>`;

    td.innerHTML = innerHTML;
    return td;
  },

  buildElectiveCell(td, slot, selKey, batchId, selections) {
    const [, , , , , electives] = slot;
    const selIdx = selections[selKey] ?? null;
    const chosen = selIdx !== null ? electives[selIdx] : null;

    if (chosen) {
      const typeClass = this.typeToClass(chosen.type);
      td.className = `tt-cell-filled ${typeClass} tt-cell-elective-chosen`;
      td.style.cursor = 'pointer';

      let innerHTML = `<div class="tt-cell-code">${chosen.subject_code} <br><span style="opacity:0.7">${chosen.place}</span></div>`;
      innerHTML += `<div class="tt-cell-name">${chosen.subject_name}</div>`;
      innerHTML += `<div class="tt-cell-edit">✎ change</div>`;

      td.innerHTML = innerHTML;
      td.addEventListener('click', () => this.openElectiveModal(slot, selKey, batchId, selections));
    } else {
      td.className = 'tt-cell-elective-unset';
      td.innerHTML = `
        <div style="font-size: 0.7rem; color: var(--text-muted); margin-bottom: 4px; text-transform: uppercase;">Elective</div>
        <button class="header-action-btn primary" style="padding: 0.25rem 0.5rem; font-size: 0.75rem; width: 100%; justify-content: center;">SELECT</button>
      `;
      td.querySelector('button').addEventListener('click', () => this.openElectiveModal(slot, selKey, batchId, selections));
    }
    return td;
  },

  openElectiveModal(slot, selKey, batchId, selections) {
    const [, , , , , electives] = slot;
    const selIdx = selections[selKey] ?? null;
    const [dayStr, timeStr] = selKey.split('|');
    const timeLabel = this.formatTime(timeStr).toUpperCase();

    // Re-using ThaparPulse Modal structure natively
    const modalId = 'modal-elective-' + Date.now();

    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop active';
    backdrop.id = modalId;
    backdrop.style.display = 'flex';

    let optionsHtml = '<option value="-1">-- Choose elective subject --</option>';
    electives.forEach((e, i) => {
      optionsHtml += `<option value="${i}" ${i === selIdx ? 'selected' : ''}>${e.subject_code} - ${e.subject_name} (${e.place})</option>`;
    });

    backdrop.innerHTML = `
      <div class="modal-card">
        <button class="modal-close-btn" onclick="document.getElementById('${modalId}').remove()">✕</button>
        <h3 style="font-size: 1.25rem; font-weight: 700; margin-bottom: 0.2rem;">Edit Class Slot</h3>
        <p style="font-size: 0.82rem; color: var(--tiet-gold); margin-bottom: 1.25rem; font-weight: 600;">${dayStr.toUpperCase()} AT ${timeLabel}</p>

        <div class="form-group">
          <label class="form-label">Select Elective Subject</label>
          <select id="${modalId}-select" class="form-control">
            ${optionsHtml}
          </select>
        </div>

        <div style="display: flex; gap: 0.75rem; margin-top: 1.5rem;">
          <button class="header-action-btn" style="color: var(--danger-rose); border-color: var(--danger-rose-glow);" onclick="TimetableModule.removeElective('${selKey}', '${batchId}', '${modalId}')">
            🗑 Remove
          </button>
          <div style="flex: 1;"></div>
          <button class="header-action-btn" onclick="document.getElementById('${modalId}').remove()">Cancel</button>
          <button class="header-action-btn primary" onclick="TimetableModule.saveElective('${selKey}', '${batchId}', '${modalId}')">Save</button>
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);
  },

  removeElective(selKey, batchId, modalId) {
    const selections = this.getSelections(batchId);
    delete selections[selKey];
    this.saveSelections(batchId, selections);
    document.getElementById(modalId).remove();
    this.renderTable(batchId);
  },

  saveElective(selKey, batchId, modalId) {
    const val = parseInt(document.getElementById(`${modalId}-select`).value);
    if (val >= 0) {
      const selections = this.getSelections(batchId);
      selections[selKey] = val;
      this.saveSelections(batchId, selections);
      document.getElementById(modalId).remove();
      this.renderTable(batchId);
    }
  }
};

window.TimetableModule = TimetableModule;

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('tab-timetable')) {
    TimetableModule.init();
  }
});
