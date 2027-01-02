/**
 * ThaparPulse - Academic PYQ & Subject Folder Vault
 * Subject-wise 5-folder explorer (Assignments, Books, Lectures, Others, PYQs)
 * Unifies ThaparConnect & PrepX (https://www.prepx.fun/) verified resources
 */

const AcademicModule = {
  vaultItems: [],
  poolFilter: 'all',
  subjectFilter: 'all',
  typeFilter: 'all',
  branchFilter: 'all',
  searchQuery: '',
  displayLimit: 12,
  activeSubjectFolder: null, // { subject: string, category: 'Assignments'|'Books'|'Lectures'|'Others'|'PYQs' }
  showFlatGrid: false,
  currentPreviewItem: null,
  currentPreviewPage: 0,
  selectedUploadFile: null,

  STANDARD_FOLDERS: ['Assignments', 'Books', 'Lectures', 'Others', 'PYQs'],

  SUBJECT_ORDER: [
    'Calculus for Engineers',
    'Chemistry',
    'Electrical & Electronic Engineering',
    'Energy & Environment',
    'Programming for Problem Solving',
    'Differential Equations & Linear Algebra',
    'Engineering Drawing',
    'Manufacturing Process',
    'Physics',
    'Professional Communication',
    'Data Structures',
    'Discrete Mathematical Structures',
    'Object-Oriented Programming',
    'Numerical Linear Algebra',
    'Operating Systems',
    'Design & Analysis of Algorithms',
    'Engineering Design Project – I',
    'Engineering Design Project – II',
    'Sustainable Green Computing'
  ],

  PREPX_HOME_URL: 'https://www.prepx.fun/',
  LIVE_RESOURCES_KEY: 'thapar_live_prepx_resources_v1',
  LIVE_META_KEY: 'thapar_live_prepx_meta_v1',
  SYNC_INTERVAL_MS: 90 * 24 * 60 * 60 * 1000, // 3 months (~90 days)
  CHECK_INTERVAL_MS: 24 * 60 * 60 * 1000,     // Daily check (avoids 32-bit timer overflow)
  _syncTimer: null,
  _syncInFlight: false,
  _lastAttemptAt: 0,
  _syncState: { source: 'bundled', lastSync: 0, addedTotal: 0 },

  isSyncDue() {
    const last = this._syncState?.lastSync || 0;
    return !last || (Date.now() - last >= this.SYNC_INTERVAL_MS);
  },

  SUBJECT_ALIASES: {
    'energy and environment': 'Energy & Environment',
    'electrical & electronics engineering': 'Electrical & Electronic Engineering',
    'electrical and electronics engineering': 'Electrical & Electronic Engineering',
    'manufacturing processes': 'Manufacturing Process',
    'differential equations and linear algebra': 'Differential Equations & Linear Algebra',
    'object-oriented programming': 'Object-Oriented Programming',
    'object oriented programming': 'Object-Oriented Programming',
    'operating systems': 'Operating Systems',
    'introduction to sustainable green computing': 'Sustainable Green Computing',
    'design and analysis of algorithms': 'Design & Analysis of Algorithms',
    'engineering design project - i': 'Engineering Design Project – I',
    'engineering design project - ii': 'Engineering Design Project – II'
  },

  init() {
    this._baseCount = Array.isArray(window.THAPAR_DATA.academicVault) ? window.THAPAR_DATA.academicVault.length : 0;
    const persisted = this._loadPersistedResources();
    this.vaultItems = this._mergeAdditiveResources(window.THAPAR_DATA.academicVault || [], persisted).merged;
    this._syncAcademicVaultRef();

    const meta = this._loadSyncMeta();
    this._syncState = {
      source: meta?.source || (persisted.length ? 'cache' : 'bundled'),
      lastSync: meta?.lastSync || 0,
      addedTotal: Math.max(0, this.vaultItems.length - this._baseCount)
    };

    this.populateSubjectSelect();
    this.updatePoolButtons();
    this.updateSyncBadge('idle');
    this.renderFolderGrid();
    this.render();
    this.bindEvents();
    this.bindDropzone();
    this.startLiveSync();
  },

  _loadPersistedResources() {
    try {
      const raw = localStorage.getItem(this.LIVE_RESOURCES_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  _savePersistedResources(items) {
    try {
      localStorage.setItem(this.LIVE_RESOURCES_KEY, JSON.stringify(items));
    } catch {
      // Storage full — keep merged resources in memory
    }
  },

  _loadSyncMeta() {
    try {
      const raw = localStorage.getItem(this.LIVE_META_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  _saveSyncMeta(meta) {
    try {
      localStorage.setItem(this.LIVE_META_KEY, JSON.stringify(meta));
    } catch { }
  },

  _extractDriveId(url) {
    if (!url || typeof url !== 'string') return '';
    const m = url.match(/\/(?:drive\/folders|file\/d|document\/d|presentation\/d|spreadsheets\/d)\/([a-zA-Z0-9_-]{10,})/)
      || url.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
    return m ? m[1] : '';
  },

  _dedupeKeyForItem(item) {
    if (!item) return '';
    if (item.url) {
      const driveId = this._extractDriveId(item.url);
      if (driveId) return `drive:${driveId}`;
      return `url:${String(item.url).trim().toLowerCase().replace(/[?#].*$/, '').replace(/\/+$/, '')}`;
    }
    const subj = this.getSubjectTitle(item).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const title = String(item.shortTitle || item.title || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const fmt = String(item.format || item.type || '').toLowerCase().trim();
    return `meta:${subj}|${title}|${fmt}`;
  },

  _mergeAdditiveResources(existingList, incomingList) {
    const merged = [...(existingList || [])];
    const seen = new Set();
    const seenIds = new Set();
    merged.forEach((item) => {
      if (!item) return;
      if (item.id) seenIds.add(item.id);
      const k = this._dedupeKeyForItem(item);
      if (k) seen.add(k);
    });

    const added = [];
    (incomingList || []).forEach((item) => {
      if (!item) return;
      const k = this._dedupeKeyForItem(item);
      if (k && seen.has(k)) return;
      if (item.id && seenIds.has(item.id)) return;
      if (k) seen.add(k);
      if (item.id) seenIds.add(item.id);
      merged.push(item);
      added.push(item);
    });

    return { merged, added };
  },

  _syncAcademicVaultRef() {
    if (window.THAPAR_DATA) {
      window.THAPAR_DATA.academicVault = [...this.vaultItems];
    }
    if (window.App && typeof window.App.syncRealStats === 'function') {
      window.App.syncRealStats();
    }
  },

  _normalizeSubjectName(rawTitle) {
    const clean = String(rawTitle || '').replace(/\s+/g, ' ').trim();
    if (!clean) return 'General Study Material';
    const alias = this.SUBJECT_ALIASES[clean.toLowerCase()];
    return alias || clean;
  },

  _parsePoolAndSem(semLabel, yearLabel) {
    const hay = `${semLabel || ''} ${yearLabel || ''}`.toLowerCase();
    const semMatch = hay.match(/semester\s*(\d+)/i);
    const sem = semMatch ? parseInt(semMatch[1], 10) : 0;
    if (hay.includes('pool a') || sem === 1) return { pool: 'Pool A', semester: 1, branch: '1st Year Common (Pool A)' };
    if (hay.includes('pool b') || sem === 2) return { pool: 'Pool B', semester: 2, branch: '1st Year Common (Pool B)' };
    if (sem === 3 || sem === 4 || hay.includes('year 2') || hay.includes('sophomore')) {
      return { pool: '2nd Year', semester: sem || 3, branch: '2nd Year (TIET)' };
    }
    if (sem >= 5 || hay.includes('year 3') || hay.includes('year 4')) {
      return { pool: '2nd Year', semester: sem || 5, branch: `${sem ? `Semester ${sem}` : 'Senior Year'} (TIET)` };
    }
    return { pool: '2nd Year', semester: sem || 3, branch: 'TIET Common' };
  },

  _extractOpenLinkUrl(btnEl) {
    if (!btnEl) return '';
    const onclick = btnEl.getAttribute('onclick') || '';
    const m = onclick.match(/openLink\(\s*['"]([^'"]+)['"]/i);
    if (m) return m[1].trim();
    const href = btnEl.getAttribute('href') || '';
    if (/^https?:\/\//i.test(href)) return href.trim();
    return '';
  },

  _parsePrepXResources(htmlText) {
    const items = [];
    if (!htmlText || typeof DOMParser === 'undefined') return items;
    const doc = new DOMParser().parseFromString(htmlText, 'text/html');
    const nowTag = new Date().getFullYear() + '-' + String((new Date().getFullYear() + 1) % 100).padStart(2, '0');

    const yearCards = doc.querySelectorAll('.year-card');
    if (yearCards.length) {
      yearCards.forEach((yearCard) => {
        const yearLabel = yearCard.querySelector('.year-header span')?.textContent?.trim() || '';
        const semBlocks = yearCard.querySelectorAll('.semester-block');
        semBlocks.forEach((semBlock) => {
          const semLabel = semBlock.querySelector('.sem-label')?.textContent?.trim() || '';
          const meta = this._parsePoolAndSem(semLabel, yearLabel);
          semBlock.querySelectorAll('.note-card').forEach((card) => {
            const rawTitle = card.querySelector('.note-title')?.textContent?.trim() || '';
            const courseCode = card.querySelector('.note-prof')?.textContent?.trim() || 'TIET';
            if (!rawTitle) return;
            const subject = this._normalizeSubjectName(rawTitle);

            const viewBtn = card.querySelector('.view-btn');
            const dlBtn = card.querySelector('.dl-btn');
            const viewUrl = this._extractOpenLinkUrl(viewBtn);
            const dlUrl = this._extractOpenLinkUrl(dlBtn);

            if (viewUrl) {
              const idKey = this._extractDriveId(viewUrl) || `${courseCode}-${rawTitle}`.toLowerCase().replace(/[^a-z0-9]+/g, '-');
              const isFolder = viewUrl.includes('/folders/');
              items.push({
                id: `prepx-live-view-${idKey}`,
                courseCode,
                title: `${subject} — Complete PrepX Drive Folder`,
                shortTitle: isFolder ? 'Complete Drive Folder' : rawTitle,
                subject,
                pool: meta.pool,
                category: isFolder ? 'Others' : this.normalizeItemFolder({ title: rawTitle }),
                type: isFolder ? 'Drive Folder' : 'PDF',
                format: isFolder ? 'FOLDER' : 'PDF',
                branch: meta.branch,
                branchCode: 'Common',
                semester: meta.semester,
                year: nowTag,
                fileSize: isFolder ? 'Drive Folder' : 'PDF / Drive',
                uploader: `PrepX Live • ${meta.pool}`,
                rating: 4.9,
                downloads: 1,
                isLiveAdded: true,
                tags: ['PrepX Live', meta.pool, subject, isFolder ? 'Drive Folder' : 'Resource'],
                url: viewUrl
              });
            }

            if (dlUrl && this._extractDriveId(dlUrl) !== this._extractDriveId(viewUrl)) {
              const idKey = this._extractDriveId(dlUrl) || `${courseCode}-${rawTitle}-dl`.toLowerCase().replace(/[^a-z0-9]+/g, '-');
              const isFolder = dlUrl.includes('/folders/');
              items.push({
                id: `prepx-live-dl-${idKey}`,
                courseCode,
                title: `${subject} — Complete Subject Archive (.zip)`,
                shortTitle: isFolder ? 'Resource Folder' : 'All Resources (.zip)',
                subject,
                pool: meta.pool,
                category: 'Others',
                type: isFolder ? 'Drive Folder' : 'ZIP Bundle',
                format: isFolder ? 'FOLDER' : 'ZIP',
                branch: meta.branch,
                branchCode: 'Common',
                semester: meta.semester,
                year: nowTag,
                fileSize: isFolder ? 'Drive Folder' : 'Full ZIP Bundle',
                uploader: `PrepX Live • ${meta.pool}`,
                rating: 4.9,
                downloads: 1,
                isLiveAdded: true,
                tags: ['PrepX Live', meta.pool, subject, isFolder ? 'Drive Folder' : 'ZIP Download'],
                url: dlUrl
              });
            }
          });
        });
      });
    }

    // Fallback scan for any new standalone Drive links PrepX might add outside .note-card
    const seenFallback = new Set(items.map(i => this._extractDriveId(i.url) || i.url));
    const rawLinks = htmlText.match(/https:\/\/drive\.google\.com\/(?:drive\/folders|file\/d)\/[a-zA-Z0-9_-]{12,}(?:\?[^'"<>\s)]*)?/g) || [];
    rawLinks.forEach((rawUrl) => {
      const id = this._extractDriveId(rawUrl);
      if (!id || seenFallback.has(id)) return;
      seenFallback.add(id);
      const isFolder = rawUrl.includes('/folders/');
      items.push({
        id: `prepx-live-extra-${id}`,
        courseCode: 'PREPX',
        title: isFolder ? 'PrepX Live — Added Study Folder' : 'PrepX Live — Added Study Pack',
        shortTitle: isFolder ? 'Added Drive Folder' : 'Added Study File',
        subject: 'PrepX Live Updates',
        pool: '2nd Year',
        category: 'Others',
        type: isFolder ? 'Drive Folder' : 'ZIP Bundle',
        format: isFolder ? 'FOLDER' : 'PDF',
        branch: 'All TIET Branches',
        branchCode: 'Common',
        semester: 1,
        year: nowTag,
        fileSize: isFolder ? 'Drive Folder' : 'PDF / Drive',
        uploader: 'PrepX Live • Auto-Synced',
        rating: 4.9,
        downloads: 1,
        isLiveAdded: true,
        tags: ['PrepX Live', 'New Addition'],
        url: rawUrl
      });
    });

    return items;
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
    const badge = document.getElementById('vault-live-sync-status');
    const btn = document.getElementById('vault-live-sync-btn');
    if (btn) {
      btn.classList.toggle('is-syncing', status === 'syncing');
      btn.disabled = status === 'syncing';
    }
    if (!badge) return;
    badge.classList.remove('is-live', 'is-syncing', 'is-offline');
    const total = this.vaultItems.length || 0;
    const tStr = this._formatSyncTime(this._syncState.lastSync);
    if (status === 'syncing') {
      badge.classList.add('is-syncing');
      badge.textContent = 'Syncing PrepX...';
    } else if (this._syncState.source === 'prepx-live') {
      badge.classList.add('is-live');
      badge.textContent = `Live · PrepX · ${total} items${tStr ? ` · ${tStr}` : ''}`;
    } else if (this._syncState.source === 'cache') {
      badge.classList.add('is-offline');
      badge.textContent = `Cached · ${total} items${tStr ? ` · ${tStr}` : ''}`;
    } else {
      badge.classList.add('is-offline');
      badge.textContent = `Vault · ${total} items`;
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
      const res = await fetch(`${this.PREPX_HOME_URL}?_t=${now}`, {
        cache: 'no-cache',
        ...(ctrl ? { signal: ctrl.signal } : {})
      });
      if (timer) clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const htmlText = await res.text();
      const parsedItems = this._parsePrepXResources(htmlText);
      const { merged, added } = this._mergeAdditiveResources(this.vaultItems, parsedItems);

      if (added.length > 0) {
        this.vaultItems = merged;
        const persisted = this._loadPersistedResources();
        const updatedPersisted = this._mergeAdditiveResources(persisted, added).merged;
        this._savePersistedResources(updatedPersisted);
        this._syncAcademicVaultRef();
        this.populateSubjectSelect();
        this.updatePoolButtons();
        this.renderFolderGrid();
        this.render();
      }

      const meta = {
        source: 'prepx-live',
        lastSync: Date.now(),
        addedTotal: Math.max(0, this.vaultItems.length - (this._baseCount || 0))
      };
      this._syncState = meta;
      this._saveSyncMeta(meta);
      this.updateSyncBadge('idle');

      if (added.length > 0 && window.App && typeof window.App.showToast === 'function') {
        window.App.showToast(`${added.length} new resource${added.length === 1 ? '' : 's'} synced live from PrepX! ⚡`, 'success');
      } else if (!silent && window.App && typeof window.App.showToast === 'function') {
        window.App.showToast('Resources synced with PrepX — all previous items kept.', 'info');
      }

      return { ok: true, added: added.length };
    } catch {
      this.updateSyncBadge('idle');
      if (!silent && window.App && typeof window.App.showToast === 'function') {
        window.App.showToast('Could not reach PrepX live — all saved resources stay available.', 'info');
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

  normalizeItemFolder(item) {
    const c = (item.category || '').trim().toLowerCase();
    const t = (item.type || '').trim().toLowerCase();
    const title = (item.title || item.shortTitle || '').toLowerCase();
    if (c === 'assignments' || t === 'assignments' || t.includes('assign') || t.includes('tut')) return 'Assignments';
    if (c === 'books' || t === 'books' || title.includes('syllabus') || title.includes('handout')) return 'Books';
    if (c === 'pyqs' || t === 'pyq' || t === 'mst' || t === 'est' || t === 'aux' || t === 'quiz' || title.includes('mst') || title.includes('est') || title.includes('quiz')) return 'PYQs';
    if (c === 'lectures' || t === 'notes' || t === 'ppt' || t === 'doc' || title.includes('lecture') || title.includes('slides')) return 'Lectures';
    return 'Others';
  },

  getSubjectTitle(item) {
    if (item.subject && item.subject.trim()) return item.subject.trim();
    return item.courseCode || 'General Study Material';
  },

  matchesFilters(item, { ignoreType = false } = {}) {
    if (this.poolFilter !== 'all' && (item.pool || '') !== this.poolFilter) return false;
    if (this.subjectFilter !== 'all' && this.getSubjectTitle(item) !== this.subjectFilter) return false;

    if (!ignoreType && this.typeFilter !== 'all') {
      const folder = this.normalizeItemFolder(item);
      const itemType = (item.type || '').toLowerCase();
      const itemFormat = (item.format || '').toLowerCase();
      const tf = this.typeFilter.toLowerCase();

      if (tf === 'assignments') { if (folder !== 'Assignments') return false; }
      else if (tf === 'books') { if (folder !== 'Books') return false; }
      else if (tf === 'notes' || tf === 'lectures') { if (folder !== 'Lectures') return false; }
      else if (tf === 'others') { if (folder !== 'Others') return false; }
      else if (tf === 'pyq' || tf === 'pyqs') { if (folder !== 'PYQs') return false; }
      else if (tf === 'mst') { if (itemType !== 'mst') return false; }
      else if (tf === 'est') { if (itemType !== 'est') return false; }
      else if (tf === 'pdf') { if (itemFormat !== 'pdf' && itemType !== 'pdf') return false; }
      else if (tf === 'ppt') { if (itemFormat !== 'ppt' && itemType !== 'ppt') return false; }
      else if (tf === 'doc' || tf === 'word') { if (itemFormat !== 'doc' && itemType !== 'doc') return false; }
      else if (tf === 'link') { if (itemFormat !== 'link' && itemType !== 'video' && itemType !== 'playlist') return false; }
    }

    if (this.branchFilter !== 'all') {
      const itemBranch = (item.branch || '').toLowerCase();
      const bf = this.branchFilter.toLowerCase();
      if (bf === 'cs' && !itemBranch.includes('computer') && !itemBranch.includes('coe') && !itemBranch.includes('copc') && !itemBranch.includes('cobs') && !itemBranch.includes('aiml')) return false;
      if (bf === 'ec' && !itemBranch.includes('electronics') && !itemBranch.includes('ece') && !itemBranch.includes('enc') && !itemBranch.includes('ee') && !itemBranch.includes('eic')) return false;
      if (bf === 'me' && !itemBranch.includes('mech') && !itemBranch.includes('civil') && !itemBranch.includes('mechatronics')) return false;
      if (bf === 'che' && !itemBranch.includes('chem') && !itemBranch.includes('biotech') && !itemBranch.includes('bme')) return false;
      if (bf === 'common' && !itemBranch.includes('common') && !itemBranch.includes('1st') && !itemBranch.includes('2nd') && !itemBranch.includes('all')) return false;
    }

    if (this.searchQuery) {
      const subj = this.getSubjectTitle(item);
      const hay = `${item.courseCode || ''} ${item.title || ''} ${subj} ${item.pool || ''} ${item.category || ''} ${(item.tags || []).join(' ')}`.toLowerCase();
      const tokens = this.searchQuery.split(/\s+/).filter(Boolean);
      if (!tokens.every(tok => hay.includes(tok))) return false;
    }

    return true;
  },

  updatePoolButtons() {
    const counts = { all: this.vaultItems.length, 'Pool A': 0, 'Pool B': 0, '2nd Year': 0 };
    this.vaultItems.forEach(item => {
      if (item.pool && counts[item.pool] !== undefined) counts[item.pool]++;
    });
    const labels = {
      'all': { icon: '🌐', text: 'All Pools &amp; Years', dot: '' },
      'Pool A': { icon: '', text: 'Pool A · Sem 1', dot: 'is-blue' },
      'Pool B': { icon: '', text: 'Pool B · Sem 2', dot: 'is-red' },
      '2nd Year': { icon: '', text: '2nd Year · Sem 3/4', dot: 'is-green' }
    };
    document.querySelectorAll('.vault-pool-btn').forEach(btn => {
      const p = btn.dataset.pool;
      const meta = labels[p];
      if (!meta) return;
      const lead = meta.dot
        ? `<span class="vault-pill-dot ${meta.dot}" aria-hidden="true"></span>`
        : `<span aria-hidden="true">${meta.icon}</span>`;
      btn.innerHTML = `${lead}<span>${meta.text}</span><span class="vault-pill-count">${counts[p]}</span>`;
    });
  },

  toggleSubjectFolder(subject, category) {
    if (
      this.activeSubjectFolder &&
      this.activeSubjectFolder.subject === subject &&
      this.activeSubjectFolder.category === category
    ) {
      this.activeSubjectFolder = null;
    } else {
      this.activeSubjectFolder = { subject, category };
    }
    this.renderFolderGrid();
  },

  closeSubjectFolder() {
    this.activeSubjectFolder = null;
    this.renderFolderGrid();
  },

  toggleFlatGrid() {
    this.showFlatGrid = !this.showFlatGrid;
    this.render();
  },

  _renderFolderSvg() {
    return `
      <svg class="vault-win-folder-svg" viewBox="0 0 64 52" fill="none" aria-hidden="true">
        <path d="M4 11C4 7.68629 6.68629 5 10 5H22.8C24.75 5 26.57 5.95 27.68 7.54L30.2 11.15C30.57 11.68 31.18 12 31.83 12H54C57.3137 12 60 14.6863 60 18V20H4V11Z" fill="#EA9E0D"/>
        <rect class="vault-folder-flap" x="4" y="14" width="56" height="33" rx="6" fill="#FBBF24"/>
        <path class="vault-folder-sheen" d="M10 18H54" stroke="#FDE68A" stroke-width="1.6" stroke-linecap="round" opacity="0.72"/>
      </svg>
    `;
  },

  _renderResourceCard(item) {
    const format = (item.format || item.type || 'PDF').toUpperCase();
    const formatClass = format.toLowerCase();
    const folderCat = this.normalizeItemFolder(item);
    let badgeText = `${format} • ${folderCat}`;
    if (item.type && item.type.toUpperCase() !== format) {
      badgeText = `${item.type} (${format})`;
    }

    const actionLabel = item.url
      ? (format === 'LINK' ? '🎥 Open Link' : format === 'FOLDER' ? '📂 Open Drive' : format === 'ZIP' ? '📦 Download ZIP' : '📥 Open / PDF')
      : `📥 Download (${this._escapeHtml(item.fileSize || '3.2 MB')})`;

    return `
      <div class="paper-card">
        <div>
          <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.6rem; gap: 0.5rem;">
            <span class="subject-code">${this._escapeHtml(item.courseCode)}</span>
            <span class="paper-type-tag ${this._escapeHtml(formatClass)}">${this._escapeHtml(badgeText)}</span>
          </div>

          <h3 style="font-size: 1.02rem; font-weight: 700; margin-bottom: 0.35rem; line-height: 1.32;">${this._escapeHtml(item.shortTitle || item.title)}</h3>
          
          <p style="font-size: 0.75rem; color: var(--text-muted); margin-bottom: 0.45rem;">
            🏛️ ${this._escapeHtml(item.branch)} · ${this._escapeHtml(item.pool || 'TIET')}
          </p>

          <div style="display: flex; flex-wrap: wrap; gap: 0.35rem; margin: 0.5rem 0;">
            ${(item.tags || []).slice(0, 4).map(t => `<span style="font-size: 0.69rem; background: var(--bg-surface-elevated); border: 1px solid var(--border-subtle); padding: 0.14rem 0.45rem; border-radius: 4px; color: var(--text-secondary);">${this._escapeHtml(t)}</span>`).join('')}
          </div>
        </div>

        <div>
          <div style="display: flex; justify-content: space-between; font-size: 0.74rem; color: var(--text-muted); margin-bottom: 0.7rem; border-top: 1px solid var(--border-subtle); padding-top: 0.5rem;">
            <span>👤 ${this._escapeHtml(item.uploader || 'PrepX • TIET')}</span>
            <span>⭐ ${item.rating || 4.9}</span>
          </div>

          <div class="paper-actions">
            <button class="btn-download-pyq" onclick="AcademicModule.downloadItem('${this._escapeHtml(item.id)}')">
              ${actionLabel}
            </button>
            <button class="header-action-btn" onclick="AcademicModule.previewItem('${this._escapeHtml(item.id)}')" style="padding: 0.5rem 0.8rem; font-size: 0.82rem;">
              <span>👁️</span> Preview
            </button>
          </div>
        </div>
      </div>
    `;
  },

  renderFolderGrid() {
    const container = document.getElementById('vault-folders-grid');
    if (!container) return;

    const scopedItems = this.vaultItems.filter(item => this.matchesFilters(item));

    if (scopedItems.length === 0) {
      container.innerHTML = '';
      return;
    }

    // Group scoped items by Subject -> { Assignments, Books, Lectures, Others, PYQs }
    const bySubject = new Map();
    scopedItems.forEach(item => {
      const subj = this.getSubjectTitle(item);
      if (!bySubject.has(subj)) {
        bySubject.set(subj, {
          subject: subj,
          code: item.courseCode || '',
          pool: item.pool || '',
          semester: item.semester || 1,
          folders: { Assignments: [], Books: [], Lectures: [], Others: [], PYQs: [] }
        });
      }
      const bucket = bySubject.get(subj);
      const cat = this.normalizeItemFolder(item);
      bucket.folders[cat].push(item);
    });

    const rankOf = (subj) => {
      const i = this.SUBJECT_ORDER.indexOf(subj);
      return i === -1 ? 999 : i;
    };

    const sortedSubjects = Array.from(bySubject.values()).sort((a, b) => {
      const ra = rankOf(a.subject);
      const rb = rankOf(b.subject);
      if (ra !== rb) return ra - rb;
      return a.subject.localeCompare(b.subject);
    });

    // Preserve display style matching screenshot: first Pool A subject uppercased hero style cleanly, consistent clean bold headers
    container.innerHTML = sortedSubjects.map((group) => {
      const openHere = this.activeSubjectFolder && this.activeSubjectFolder.subject === group.subject
        ? this.activeSubjectFolder.category
        : null;
      const openItems = openHere ? (group.folders[openHere] || []) : [];

      return `
        <section class="vault-subject-block" data-subject="${this._escapeHtml(group.subject)}">
          <div class="vault-subject-head">
            <h3 class="vault-subject-title">${this._escapeHtml(group.subject)}</h3>
            <div class="vault-subject-badges">
              ${group.code ? `<span class="subject-code">${this._escapeHtml(group.code)}</span>` : ''}
              ${group.pool ? `<span class="vault-pool-tag">${this._escapeHtml(group.pool)}</span>` : ''}
            </div>
          </div>

          <div class="vault-five-folders-row" role="list" aria-label="${this._escapeHtml(group.subject)} folders">
            ${this.STANDARD_FOLDERS.map(folderName => {
              const items = group.folders[folderName] || [];
              const count = items.length;
              const isOpen = openHere === folderName;
              const isEmpty = count === 0;
              return `
                <button type="button"
                  class="vault-win-folder-btn ${isOpen ? 'is-open' : ''} ${isEmpty ? 'is-empty' : ''}"
                  onclick="AcademicModule.toggleSubjectFolder('${this._escapeHtml(group.subject).replace(/'/g, "\\'")}', '${folderName}')"
                  aria-expanded="${isOpen ? 'true' : 'false'}"
                  data-cursor="link">
                  <span class="vault-win-folder-icon-wrap">
                    ${this._renderFolderSvg()}
                    ${count > 0 ? `<span class="vault-win-folder-badge">${count}</span>` : ''}
                  </span>
                  <span class="vault-win-folder-label">${folderName}</span>
                </button>
              `;
            }).join('')}
          </div>

          ${openHere ? `
            <div class="vault-subject-drawer">
              <div class="vault-drawer-head">
                <div>
                  <span class="font-mono-label" style="color: var(--g-yellow-ink);">📁 ${this._escapeHtml(group.subject.toUpperCase())} / ${openHere.toUpperCase()}</span>
                  <span style="font-size: 0.78rem; color: var(--muted); margin-left: 0.65rem;">${openItems.length} resource${openItems.length === 1 ? '' : 's'}</span>
                </div>
                <button type="button" class="header-action-btn" style="padding: 0.28rem 0.68rem; font-size: 0.74rem;" onclick="AcademicModule.closeSubjectFolder()">
                  ✕ Close
                </button>
              </div>
              ${openItems.length > 0 ? `
                <div class="vault-grid vault-drawer-grid">
                  ${openItems.map(item => this._renderResourceCard(item)).join('')}
                </div>
              ` : `
                <div class="vault-drawer-empty">
                  <p>No files in <strong>${openHere}</strong> yet for ${this._escapeHtml(group.subject)}.</p>
                  <button type="button" class="header-action-btn primary" style="margin-top: 0.6rem; padding: 0.42rem 0.9rem; font-size: 0.78rem;" onclick="App.openModal('modal-contrib-pyq')">
                    + Contribute to ${openHere}
                  </button>
                </div>
              `}
            </div>
          ` : ''}
        </section>
      `;
    }).join('');
  },

  _escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  populateSubjectSelect() {
    const selectEl = document.getElementById('vault-subject-select');
    if (!selectEl) return;

    const subjects = new Set();
    this.vaultItems.forEach(item => {
      if (this.poolFilter !== 'all' && item.pool !== this.poolFilter) return;
      const s = this.getSubjectTitle(item);
      if (s) subjects.add(s);
    });

    const sorted = Array.from(subjects).sort((a, b) => {
      const ia = this.SUBJECT_ORDER.indexOf(a);
      const ib = this.SUBJECT_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });

    const prev = this.subjectFilter;
    selectEl.innerHTML = `<option value="all">📚 All Subjects (${sorted.length || 0})</option>` +
      sorted.map(sub => `<option value="${this._escapeHtml(sub)}">${this._escapeHtml(sub)}</option>`).join('');

    if (sorted.includes(prev)) {
      selectEl.value = prev;
    } else {
      this.subjectFilter = 'all';
      selectEl.value = 'all';
    }
  },

  setPoolFilter(pool) {
    this.poolFilter = pool;
    this.activeSubjectFolder = null;
    this.displayLimit = 12;
    document.querySelectorAll('.vault-pool-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.pool === pool);
    });
    this.populateSubjectSelect();
    this.renderFolderGrid();
    this.render();
  },

  setSubjectFilter(subject) {
    this.subjectFilter = subject;
    this.activeSubjectFolder = null;
    this.displayLimit = 12;
    this.renderFolderGrid();
    this.render();
  },

  setTypeFilter(type) {
    this.typeFilter = type;
    this.activeSubjectFolder = null;
    this.displayLimit = 12;
    document.querySelectorAll('.vault-type-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.type === type);
    });
    this.renderFolderGrid();
    this.render();
  },

  setBranchFilter(branch) {
    this.branchFilter = branch;
    this.activeSubjectFolder = null;
    this.displayLimit = 12;
    document.querySelectorAll('.vault-branch-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.branch === branch);
    });
    this.renderFolderGrid();
    this.render();
  },

  setSearchQuery(q) {
    this.searchQuery = q.toLowerCase().trim();
    this.displayLimit = 12;
    this.renderFolderGrid();
    this.render();
  },

  loadMore() {
    this.displayLimit += 24;
    this.render();
  },

  showAll() {
    this.displayLimit = this.vaultItems.length;
    this.render();
  },

  render() {
    const container = document.getElementById('academic-vault-grid');
    const paginationEl = document.getElementById('vault-pagination-bar');
    if (!container) return;

    const filtered = this.vaultItems.filter(item => this.matchesFilters(item));

    if (filtered.length === 0) {
      container.style.display = 'grid';
      container.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 3rem; background: var(--bg-surface-elevated); border-radius: var(--radius-lg);">
          <p style="font-size: 1.1rem; color: var(--text-primary); margin-bottom: 0.5rem;">📚 No study materials found</p>
          <p style="font-size: 0.85rem; color: var(--text-muted);">Try clearing filters or searching for <strong>UMA022</strong>, <strong>UCS301</strong>, <strong>UCB009</strong>, <strong>UES013</strong>, or <strong>UCS415</strong>.</p>
        </div>
      `;
      if (paginationEl) paginationEl.style.display = 'none';
      return;
    }

    const isDefaultFolderView = (
      !this.showFlatGrid &&
      !this.searchQuery &&
      this.typeFilter === 'all' &&
      this.branchFilter === 'all'
    );

    if (isDefaultFolderView) {
      container.style.display = 'none';
      container.innerHTML = '';
      if (paginationEl) {
        paginationEl.style.display = 'flex';
        paginationEl.innerHTML = `
          <span style="font-size: 0.82rem; color: var(--text-secondary); font-weight: 600;">
            Click any yellow folder (<strong style="color: var(--text-primary);">Assignments · Books · Lectures · Others · PYQs</strong>) above to browse <strong style="color: var(--text-primary);">${filtered.length}</strong> verified Pool A, Pool B &amp; 2nd-Year resources
          </span>
          <button type="button" class="header-action-btn" onclick="AcademicModule.toggleFlatGrid()" style="padding: 0.42rem 0.9rem; font-size: 0.8rem;">
            View All ${filtered.length} Items as Cards
          </button>
        `;
      }
      return;
    }

    container.style.display = 'grid';
    const visibleItems = filtered.slice(0, this.displayLimit);
    container.innerHTML = visibleItems.map(item => this._renderResourceCard(item)).join('');

    if (paginationEl) {
      paginationEl.style.display = 'flex';
      const remaining = filtered.length - visibleItems.length;
      paginationEl.innerHTML = `
        <span style="font-size: 0.82rem; color: var(--text-secondary); font-weight: 600;">
          Showing <strong style="color: var(--text-primary);">${visibleItems.length}</strong> of <strong style="color: var(--text-primary);">${filtered.length}</strong> study resources
        </span>
        <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
          ${this.showFlatGrid ? `
            <button type="button" class="header-action-btn" onclick="AcademicModule.toggleFlatGrid()" style="padding: 0.4rem 0.9rem; font-size: 0.8rem;">
              📁 Back to Subject Folders View
            </button>
          ` : ''}
          ${remaining > 0 ? `
            <button type="button" class="header-action-btn primary" onclick="AcademicModule.loadMore()" style="padding: 0.4rem 0.9rem; font-size: 0.8rem;">
              Load More (+${Math.min(24, remaining)})
            </button>
            <button type="button" class="header-action-btn" onclick="AcademicModule.showAll()" style="padding: 0.4rem 0.9rem; font-size: 0.8rem;">
              Show All (${filtered.length})
            </button>
          ` : ''}
        </div>
      `;
    }
  },

  getEmbedUrl(rawUrl) {
    if (!rawUrl) return null;
    try {
      const u = new URL(rawUrl);
      if (u.hostname.includes('youtube.com') || u.hostname.includes('youtu.be')) return null;
      if (u.hostname.includes('drive.google.com')) {
        const folderMatch = u.pathname.match(/\/drive\/folders\/([^/?]+)/);
        if (folderMatch) {
          return `https://drive.google.com/embeddedfolderview?id=${folderMatch[1]}#list`;
        }
        const fileMatch = u.pathname.match(/\/file\/d\/([^/?]+)/);
        if (fileMatch) {
          return `https://drive.google.com/file/d/${fileMatch[1]}/preview`;
        }
      }
      if (u.hostname.includes('docs.google.com')) {
        return rawUrl.replace(/\/(edit|view)(\?.*)?$/, '/preview');
      }
      return rawUrl;
    } catch (e) {
      return null;
    }
  },

  previewItem(id) {
    const item = this.vaultItems.find(i => i.id === id);
    if (!item) return;

    this.currentPreviewItem = item;
    this.currentPreviewPage = 0;

    const modal = document.getElementById('modal-preview-doc');
    const titleEl = document.getElementById('doc-viewer-title');
    const metaEl = document.getElementById('doc-viewer-meta');
    const badgeEl = document.getElementById('doc-viewer-format-badge');
    const downloadBtn = document.getElementById('doc-viewer-download-btn');

    const format = (item.format || item.type || 'PDF').toUpperCase();

    if (titleEl) titleEl.innerText = `${item.courseCode} — ${item.title}`;
    if (metaEl) metaEl.innerText = `${item.branch} • ${item.pool || 'TIET'} • ${item.fileSize || '3.2 MB'} • ${item.uploader}`;

    if (badgeEl) {
      badgeEl.innerText = format;
      badgeEl.className = `paper-type-tag ${format.toLowerCase()}`;
    }

    if (downloadBtn) {
      downloadBtn.innerText = item.url
        ? (format === 'LINK' ? '🎥 Open Link' : format === 'FOLDER' ? '📂 Open Drive' : format === 'ZIP' ? '📦 Download ZIP' : '📥 Open / PDF')
        : '📥 Download';
      downloadBtn.onclick = () => this.downloadItem(item.id);
    }

    this.renderPreviewPage();

    if (modal) modal.classList.add('active');
  },

  renderPreviewPage() {
    const item = this.currentPreviewItem;
    const bodyEl = document.getElementById('doc-viewer-body');
    const indicatorEl = document.getElementById('doc-viewer-page-indicator');
    const prevBtn = document.getElementById('doc-prev-page-btn');
    const nextBtn = document.getElementById('doc-next-page-btn');

    if (!item || !bodyEl) return;

    if (item.url) {
      if (indicatorEl) indicatorEl.innerText = 'Live Drive Viewer';
      if (prevBtn) prevBtn.disabled = true;
      if (nextBtn) nextBtn.disabled = true;

      const embedUrl = this.getEmbedUrl(item.url);
      const isFolder = (item.format || '').toUpperCase() === 'FOLDER';
      if (embedUrl) {
        bodyEl.innerHTML = `
          <div style="display: flex; flex-direction: column; gap: 0.75rem;">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem; padding: 0.6rem 0.85rem; background: var(--bg-surface-elevated); border: 1px solid var(--border-subtle); border-radius: var(--radius-md);">
              <span style="font-size: 0.8rem; color: var(--text-secondary);">
                ${isFolder ? '📂 Live Google Drive Folder Browser' : '📄 Embedded Document Viewer'} (${this._escapeHtml(item.pool || 'TIET Vault')})
              </span>
              <a href="${this._escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" class="header-action-btn primary" style="padding: 0.35rem 0.8rem; font-size: 0.78rem; text-decoration: none;">
                Open Full ${isFolder ? 'Folder' : 'File'} ↗
              </a>
            </div>
            <iframe src="${this._escapeHtml(embedUrl)}" title="${this._escapeHtml(item.title)}" style="width: 100%; height: 470px; border: 1px solid var(--border-subtle); border-radius: var(--radius-md); background: #fff;" loading="lazy"></iframe>
          </div>
        `;
      } else {
        bodyEl.innerHTML = `
          <div style="background: var(--bg-surface-elevated); border: 1px solid var(--border-medium); border-radius: var(--radius-lg); padding: 2.25rem; text-align: center;">
            <div style="font-size: 2.5rem; margin-bottom: 0.75rem;">🎥</div>
            <h3 style="font-size: 1.15rem; font-weight: 800; color: var(--text-primary); margin-bottom: 0.4rem;">${this._escapeHtml(item.title)}</h3>
            <p style="font-size: 0.85rem; color: var(--text-secondary); margin-bottom: 1.25rem;">
              ${this._escapeHtml(item.branch)} • ${this._escapeHtml(item.category || item.type)} • Curated Playlist / Link
            </p>
            <a href="${this._escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" class="header-action-btn primary" style="padding: 0.65rem 1.35rem; font-size: 0.9rem; text-decoration: none;">
              Open Resource in New Tab ↗
            </a>
          </div>
        `;
      }
      return;
    }

    const pages = item.pages && item.pages.length > 0 ? item.pages : [
      {
        heading: `${item.title} Overview`,
        content: `Document Summary & Highlights:\n\n• Course Code: ${item.courseCode}\n• Branch / Department: ${item.branch}\n• Academic Year: ${item.year || '2025-26'}\n• Semester: Semester ${item.semester || 4}\n• Key Topics: ${(item.tags || []).join(', ')}\n\nThis material contains verified questions, step-by-step mathematical proofs, solved numerical problems, and exam tips reviewed by TIET faculty toppers.`
      }
    ];

    const totalPages = pages.length;
    const currentPage = Math.min(this.currentPreviewPage, totalPages - 1);
    const pageData = pages[currentPage];
    const format = (item.format || item.type || 'PDF').toUpperCase();

    if (indicatorEl) {
      indicatorEl.innerText = format === 'PPT' ? `Slide ${currentPage + 1} of ${totalPages}` : `Page ${currentPage + 1} of ${totalPages}`;
    }

    if (prevBtn) prevBtn.disabled = currentPage === 0;
    if (nextBtn) nextBtn.disabled = currentPage === totalPages - 1;

    let visualLayout = '';
    if (format === 'PPT') {
      visualLayout = `
        <div style="background: var(--bg-surface-elevated); border: 2px solid rgba(249, 115, 22, 0.4); border-radius: var(--radius-lg); padding: 2rem; min-height: 380px; display: flex; flex-direction: column; justify-content: space-between; box-shadow: var(--shadow-md);">
          <div>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem; border-bottom: 1px solid var(--border-subtle); padding-bottom: 0.75rem;">
              <span style="font-size: 0.8rem; font-weight: 700; color: #ea580c; text-transform: uppercase; letter-spacing: 0.05em;">📊 PowerPoint Slide #${currentPage + 1}</span>
              <span style="font-size: 0.75rem; color: var(--text-muted);">${item.courseCode} TIET Lecture</span>
            </div>
            <h3 style="font-size: 1.4rem; font-weight: 800; color: var(--text-primary); margin-bottom: 1.25rem;">${pageData.heading}</h3>
            <div style="font-size: 1.02rem; line-height: 1.8; color: var(--text-secondary); white-space: pre-wrap; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">${pageData.content}</div>
          </div>
          <div style="margin-top: 1.5rem; font-size: 0.75rem; color: var(--text-muted); text-align: right;">
            Thapar Institute of Engineering & Technology • Academic Vault
          </div>
        </div>
      `;
    } else if (format === 'DOC' || format === 'WORD') {
      visualLayout = `
        <div style="background: #ffffff; color: #1e293b; border-radius: var(--radius-md); padding: 2.5rem 3rem; min-height: 420px; box-shadow: 0 8px 30px rgba(0,0,0,0.4); font-family: 'Segoe UI', Calibri, sans-serif;">
          <div style="border-bottom: 2px solid #2563eb; padding-bottom: 0.8rem; margin-bottom: 1.5rem; display: flex; justify-content: space-between; align-items: center;">
            <div>
              <h2 style="font-size: 1.3rem; font-weight: 800; color: #1e3a8a; margin: 0;">${item.title}</h2>
              <p style="font-size: 0.8rem; color: #64748b; margin: 0.2rem 0 0;">Department of ${item.branch} • Semester ${item.semester || 4}</p>
            </div>
            <span style="background: #dbeafe; color: #1d4ed8; font-weight: 700; font-size: 0.75rem; padding: 0.2rem 0.6rem; border-radius: 4px;">Word Document</span>
          </div>
          <h3 style="font-size: 1.15rem; font-weight: 700; color: #0f172a; margin-bottom: 1rem;">${pageData.heading}</h3>
          <div style="font-size: 0.95rem; line-height: 1.7; color: #334155; white-space: pre-wrap; background: #f8fafc; padding: 1.25rem; border-radius: 6px; border-left: 4px solid #3b82f6;">${pageData.content}</div>
        </div>
      `;
    } else {
      visualLayout = `
        <div style="background: var(--bg-surface-elevated); border: 1px solid var(--border-medium); border-radius: var(--radius-lg); padding: 2.5rem; min-height: 420px; box-shadow: var(--shadow-md);">
          <div style="border-bottom: 1px solid var(--border-subtle); padding-bottom: 1rem; margin-bottom: 1.5rem; display: flex; justify-content: space-between; align-items: center;">
            <div>
              <span style="font-size: 0.78rem; text-transform: uppercase; color: var(--tiet-gold); font-weight: 700;">TIET Examination Section & Academic Vault</span>
              <h2 style="font-size: 1.25rem; font-weight: 800; color: var(--text-primary); margin-top: 0.2rem;">${item.courseCode}: ${item.title}</h2>
            </div>
            <span class="paper-type-tag pdf" style="font-size: 0.8rem;">PDF • ${pageData.heading.split(':')[0] || 'Paper'}</span>
          </div>

          <h3 style="font-size: 1.1rem; font-weight: 700; color: var(--info-sky); margin-bottom: 1rem;">${pageData.heading}</h3>
          <div style="font-size: 0.95rem; line-height: 1.75; color: var(--text-secondary); white-space: pre-wrap; background: var(--bg-surface); padding: 1.25rem; border-radius: 8px; border-left: 4px solid var(--tiet-crimson);">${pageData.content}</div>
        </div>
      `;
    }

    bodyEl.innerHTML = visualLayout;
  },

  nextPreviewPage() {
    if (!this.currentPreviewItem) return;
    const pages = this.currentPreviewItem.pages || [];
    if (this.currentPreviewPage < pages.length - 1) {
      this.currentPreviewPage++;
      this.renderPreviewPage();
    }
  },

  prevPreviewPage() {
    if (this.currentPreviewPage > 0) {
      this.currentPreviewPage--;
      this.renderPreviewPage();
    }
  },

  closePreview() {
    const modal = document.getElementById('modal-preview-doc');
    const bodyEl = document.getElementById('doc-viewer-body');
    if (modal) modal.classList.remove('active');
    if (bodyEl) bodyEl.innerHTML = '';
    this.currentPreviewItem = null;
  },

  downloadItem(id) {
    const item = this.vaultItems.find(i => i.id === id);
    if (!item) return;

    item.downloads = (item.downloads || 0) + 1;

    if (item.url) {
      window.open(item.url, '_blank', 'noopener,noreferrer');
      window.App.showToast(`Opening: ${item.title}`, 'success');
      return;
    }

    const format = (item.format || item.type || 'PDF').toUpperCase();
    let ext = 'pdf';
    let mimeType = 'application/pdf';

    if (format === 'PPT') {
      ext = 'pptx';
      mimeType = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
    } else if (format === 'DOC' || format === 'WORD') {
      ext = 'docx';
      mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    }

    const documentContent = `
================================================================================
THAPAR INSTITUTE OF ENGINEERING & TECHNOLOGY (TIET), PATIALA
ACADEMIC VAULT — ${item.courseCode}
================================================================================
Document Title : ${item.title}
Material Type  : ${item.type || format} (${format})
Department     : ${item.branch}
Semester       : Semester ${item.semester || 4}
Academic Year  : ${item.year || '2025-26'}
File Size      : ${item.fileSize || '3.2 MB'}
Contributed by : ${item.uploader}
Rating         : ⭐ ${item.rating || 5.0}

--------------------------------------------------------------------------------
KEY SYLLABUS & TOPICS COVERED:
${(item.tags || []).map(t => `  • ${t}`).join('\n')}
--------------------------------------------------------------------------------

DETAILED DOCUMENT CONTENT / SOLUTIONS / LECTURE NOTES:

${(item.pages || []).map((p, idx) => `[SECTION / SLIDE ${idx + 1}]: ${p.heading}\n\n${p.content}\n\n--------------------------------------------------------------------------------\n`).join('\n')}

Verified by TIET Student Academic Community.
Downloaded from ThaparPulse Academic Portal.
================================================================================
`;

    const blob = new Blob([documentContent], { type: mimeType });
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    const cleanName = (item.courseCode + '_' + item.title).replace(/[^a-zA-Z0-9_-]/g, '_');
    link.download = `${cleanName}.${ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(blobUrl);

    window.App.showToast(`Downloaded: ${item.title} (${item.fileSize || '3.2 MB'}) 🎉`, 'success');
  },

  bindDropzone() {
    const dropzone = document.getElementById('pyq-dropzone');
    const fileInput = document.getElementById('pyq-file-input');

    if (!dropzone || !fileInput) return;

    fileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        this.handleFileSelected(e.target.files[0]);
      }
    });

    ['dragenter', 'dragover'].forEach(eventName => {
      dropzone.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropzone.classList.add('dragover');
      }, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
      dropzone.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropzone.classList.remove('dragover');
      }, false);
    });

    dropzone.addEventListener('drop', (e) => {
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        this.handleFileSelected(e.dataTransfer.files[0]);
      }
    });
  },

  handleFileSelected(file) {
    this.selectedUploadFile = file;

    const name = file.name;
    const sizeMB = (file.size / (1024 * 1024)).toFixed(1);
    const ext = name.split('.').pop().toLowerCase();

    let icon = '📄';
    let detectedFormat = 'PDF';

    if (ext === 'ppt' || ext === 'pptx') {
      icon = '📊';
      detectedFormat = 'PPT';
    } else if (ext === 'doc' || ext === 'docx') {
      icon = '📝';
      detectedFormat = 'DOC';
    } else if (ext === 'pdf') {
      icon = '📄';
      detectedFormat = 'PDF';
    }

    const previewContainer = document.getElementById('file-preview-container');
    const nameEl = document.getElementById('preview-file-name');
    const sizeEl = document.getElementById('preview-file-size');
    const iconEl = document.getElementById('preview-file-icon');
    const dropzoneText = document.getElementById('dropzone-text');
    const typeSelect = document.getElementById('pyq-type-input');
    const titleInput = document.getElementById('pyq-title-input');

    if (previewContainer) previewContainer.style.display = 'flex';
    if (nameEl) nameEl.innerText = name;
    if (sizeEl) sizeEl.innerText = `${sizeMB} MB • ${detectedFormat} Format`;
    if (iconEl) iconEl.innerText = icon;
    if (dropzoneText) dropzoneText.innerText = `File Selected: ${name}`;

    if (typeSelect && detectedFormat !== 'PDF') {
      typeSelect.value = detectedFormat;
    }

    if (titleInput && !titleInput.value) {
      titleInput.value = name.replace(/\.[^/.]+$/, "").replace(/[_-]/g, " ");
    }

    window.App.showToast(`File selected: ${name} (${sizeMB} MB)`, 'info');
  },

  clearSelectedFile() {
    this.selectedUploadFile = null;
    const fileInput = document.getElementById('pyq-file-input');
    const previewContainer = document.getElementById('file-preview-container');
    const dropzoneText = document.getElementById('dropzone-text');

    if (fileInput) fileInput.value = '';
    if (previewContainer) previewContainer.style.display = 'none';
    if (dropzoneText) dropzoneText.innerText = 'Click or drag & drop file to upload';
  },

  addContribution(newItem) {
    const entry = {
      id: 'pyq-' + Date.now(),
      rating: 5.0,
      downloads: 1,
      ...newItem
    };
    this.vaultItems.unshift(entry);
    const persisted = this._loadPersistedResources();
    persisted.unshift(entry);
    this._savePersistedResources(persisted);
    this._syncAcademicVaultRef();
    this.populateSubjectSelect();
    this.updatePoolButtons();
    this.updateSyncBadge('idle');
    this.renderFolderGrid();
    this.render();
    window.App.showToast('Thank you for contributing to TIET Academic Vault! 🎉', 'success');
  },

  bindEvents() {
    const searchInput = document.getElementById('vault-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.setSearchQuery(e.target.value);
      });
    }

    const subjectSelect = document.getElementById('vault-subject-select');
    if (subjectSelect) {
      subjectSelect.addEventListener('change', (e) => {
        this.setSubjectFilter(e.target.value);
      });
    }

    const prevBtn = document.getElementById('doc-prev-page-btn');
    const nextBtn = document.getElementById('doc-next-page-btn');
    if (prevBtn) prevBtn.addEventListener('click', () => this.prevPreviewPage());
    if (nextBtn) nextBtn.addEventListener('click', () => this.nextPreviewPage());

    const contribForm = document.getElementById('form-contrib-pyq');
    if (contribForm) {
      contribForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const code = document.getElementById('pyq-code-input').value.trim();
        const title = document.getElementById('pyq-title-input').value.trim();
        const type = document.getElementById('pyq-type-input').value;
        const branch = document.getElementById('pyq-branch-input').value;
        const semester = parseInt(document.getElementById('pyq-sem-input').value, 10) || 4;
        const tagsInput = document.getElementById('pyq-tags-input').value;
        const tags = tagsInput.split(',').map(s => s.trim()).filter(Boolean);

        if (!code || !title) {
          window.App.showToast('Please specify subject code and title', 'error');
          return;
        }

        let format = 'PDF';
        if (type === 'PPT') format = 'PPT';
        else if (type === 'DOC') format = 'DOC';
        else if (this.selectedUploadFile) {
          const ext = this.selectedUploadFile.name.split('.').pop().toLowerCase();
          if (ext === 'ppt' || ext === 'pptx') format = 'PPT';
          else if (ext === 'doc' || ext === 'docx') format = 'DOC';
        }

        const sizeStr = this.selectedUploadFile ? `${(this.selectedUploadFile.size / (1024 * 1024)).toFixed(1)} MB` : "3.1 MB";
        const catMap = { MST: 'PYQs', EST: 'PYQs', PYQ: 'PYQs', Notes: 'Lectures', PPT: 'Lectures', DOC: 'Lectures', Assignments: 'Assignments', Books: 'Books' };

        this.addContribution({
          courseCode: code.toUpperCase(),
          subject: `${code.toUpperCase()} — ${title.split(' ')[0]}`,
          pool: semester <= 2 ? (semester === 1 ? 'Pool A' : 'Pool B') : '2nd Year',
          category: catMap[type] || 'Others',
          title,
          type,
          format,
          branch,
          semester,
          year: "2026",
          fileSize: sizeStr,
          uploader: window.THAPAR_DATA.userProfile.name + ` (${window.THAPAR_DATA.userProfile.branch.split(' ')[0]})`,
          tags: tags.length > 0 ? tags : ["Uploaded Notes", "TIET Verified"],
          pages: [
            {
              heading: `${title} — Key Highlights & Contents`,
              content: `Uploaded Study Document for ${code.toUpperCase()} (${branch}):\n\n• Course: ${code.toUpperCase()}\n• Target Semester: Semester ${semester}\n• Material Category: ${type} (${format})\n• Topics: ${(tags.length > 0 ? tags : ["Lecture Notes", "Important Questions"]).join(', ')}\n\nThis document was contributed by ${window.THAPAR_DATA.userProfile.name} to help TIET peers prepare for MST/EST exams.`
            }
          ]
        });

        contribForm.reset();
        this.clearSelectedFile();
        window.App.closeModal('modal-contrib-pyq');
      });
    }
  }
};

window.AcademicModule = AcademicModule;
