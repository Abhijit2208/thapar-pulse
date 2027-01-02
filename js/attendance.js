/**
 * ThaparPulse - Smart Attendance & Bunk Predictor
 * Implements TIET 75% attendance rule logic & safe bunks algorithm
 */

const AttendanceModule = {
  subjects: [],
  targetPercentage: 75,
  currentSemester: 4,
  batchYear: 2024,
  batchGradYear: 2028,
  yearString: "2nd Year",

  init() {
    this.loadState();
    this.render();
    this.bindEvents();
  },

  getAccountKeySuffix() {
    const email = (window.THAPAR_DATA?.userProfile?.email || '').trim().toLowerCase();
    return email ? '_' + email.replace(/[^a-z0-9]/g, '_') : '';
  },

  hasSavedAttendanceState() {
    const suffix = this.getAccountKeySuffix();
    if (!suffix) return false;
    if (localStorage.getItem(`thapar_attendance_subjects${suffix}_sem_${this.currentSemester}`) !== null) {
      return true;
    }
    const savedSem = localStorage.getItem(`thapar_current_semester${suffix}`);
    if (savedSem && localStorage.getItem(`thapar_attendance_subjects${suffix}_sem_${savedSem}`) !== null) {
      return true;
    }
    return false;
  },

  hasRecordedClasses() {
    return Array.isArray(this.subjects) && this.subjects.some(s => (s.totalClasses || 0) > 0 || (s.attendedClasses || 0) > 0);
  },

  getYearMetaForSemester(sem) {
    const s = Math.max(1, Math.min(8, parseInt(sem, 10) || 1));
    const yearNum = Math.ceil(s / 2);
    const names = {
      1: '1st Year (Freshers)',
      2: '2nd Year (Sophomores)',
      3: '3rd Year (Juniors)',
      4: '4th Year (Final Year)'
    };
    return {
      yearNum,
      yearString: names[yearNum] || '1st Year (Freshers)',
      estAdmYear: 2027 - yearNum
    };
  },

  isStaleDemoSem4Leak(subjects, sem) {
    if (parseInt(sem, 10) === 4) return false;
    if (!Array.isArray(subjects) || subjects.length !== 6) return false;
    const demoCodes = ['UCS415', 'UCS303', 'UCS405', 'UTA018', 'UHU003', 'UCS414'];
    const demoPairs = [
      [28, 32],
      [22, 30],
      [20, 28],
      [31, 36],
      [17, 24],
      [18, 26]
    ];
    return subjects.every((sub, idx) =>
      sub &&
      sub.id === `sub-${idx + 1}` &&
      sub.code === demoCodes[idx] &&
      Number(sub.attendedClasses) === demoPairs[idx][0] &&
      Number(sub.totalClasses) === demoPairs[idx][1]
    );
  },

  groupMatchesSemester(group, sem) {
    const clean = (group || '').trim().toUpperCase();
    if (!clean) return false;
    const semNum = parseInt(sem, 10) || 1;
    const groupYear = parseInt(clean.charAt(0), 10);
    if (!groupYear || groupYear < 1 || groupYear > 4) return false;
    // PrepX schedule (Jan-May 2027) holds Even semesters (Sem 2, 4, 6, 8) + 1st-year Pool A/B batches
    if (groupYear === 1) return semNum === 1 || semNum === 2;
    if (semNum % 2 !== 0) return false;
    return groupYear === Math.ceil(semNum / 2);
  },

  syncBatchYearFromGroup(group, preserveSemester = false) {
    const clean = (group || '').trim().toUpperCase();
    if (!clean) return;
    const digit = clean.charAt(0);
    const map = {
      '1': { sem: 2, adm: 2026, year: '1st Year (Freshers)' },
      '2': { sem: 4, adm: 2025, year: '2nd Year (Sophomores)' },
      '3': { sem: 6, adm: 2024, year: '3rd Year (Juniors)' },
      '4': { sem: 8, adm: 2023, year: '4th Year (Final Year)' }
    };
    if (map[digit]) {
      this.batchYear = map[digit].adm;
      this.batchGradYear = map[digit].adm + 4;
      this.yearString = map[digit].year;
      if (!preserveSemester && (!window.THAPAR_DATA?.userProfile?.rollNumber || !/^\d{6,}$/.test(window.THAPAR_DATA.userProfile.rollNumber))) {
        this.currentSemester = map[digit].sem;
        if (window.THAPAR_DATA?.userProfile) {
          window.THAPAR_DATA.userProfile.semester = this.currentSemester;
        }
      }
    }
  },

  detectBatchFromRoll(rollNumber, preserveSemester = false) {
    if (!rollNumber) return;
    const decoded = window.THAPAR_DATA.decodeRollNumber(rollNumber);
    if (!decoded) return;

    this.batchYear = decoded.admissionYear;
    this.batchGradYear = decoded.graduationYear;
    this.yearString = decoded.yearName;

    if (!preserveSemester) {
      this.currentSemester = decoded.semester;
    }

    if (window.THAPAR_DATA && window.THAPAR_DATA.userProfile) {
      if (!preserveSemester) {
        window.THAPAR_DATA.userProfile.semester = this.currentSemester;
      }
      if (!window.THAPAR_DATA.userProfile.branch || window.THAPAR_DATA.userProfile.branch.includes('TIET Patiala')) {
        window.THAPAR_DATA.userProfile.branch = decoded.branchName;
      }
    }
  },

  loadState() {
    const suffix = this.getAccountKeySuffix();
    const semKey = `thapar_current_semester${suffix}`;
    const savedSem = localStorage.getItem(semKey);
    const hasSavedSem = savedSem !== null && savedSem !== '' && !isNaN(parseInt(savedSem, 10));
    const profileSemRaw = parseInt(window.THAPAR_DATA?.userProfile?.semester, 10);
    const hasProfileSem = !isNaN(profileSemRaw) && profileSemRaw >= 1 && profileSemRaw <= 8;
    const preserveSem = hasSavedSem || hasProfileSem;

    this.detectBatchFromRoll(window.THAPAR_DATA.userProfile.rollNumber, preserveSem);
    this.syncBatchYearFromGroup(window.THAPAR_DATA.userProfile.group, preserveSem);

    if (hasProfileSem) {
      this.currentSemester = profileSemRaw;
    } else if (hasSavedSem) {
      this.currentSemester = parseInt(savedSem, 10) || this.currentSemester;
    }

    if (window.THAPAR_DATA?.userProfile) {
      window.THAPAR_DATA.userProfile.semester = this.currentSemester;
    }
    if (suffix && String(this.currentSemester) !== savedSem) {
      localStorage.setItem(semKey, this.currentSemester.toString());
    }

    const subjKey = `thapar_attendance_subjects${suffix}_sem_${this.currentSemester}`;
    const saved = localStorage.getItem(subjKey);
    if (saved) {
      try {
        const parsedSubjects = JSON.parse(saved);
        if (this.isStaleDemoSem4Leak(parsedSubjects, this.currentSemester)) {
          this.loadZeroPresets(this.currentSemester, window.THAPAR_DATA?.userProfile?.group);
          this.saveState();
        } else {
          this.subjects = parsedSubjects;
        }
      } catch (e) {
        this.loadZeroPresets(this.currentSemester, window.THAPAR_DATA?.userProfile?.group);
      }
    } else {
      this.loadZeroPresets(this.currentSemester, window.THAPAR_DATA?.userProfile?.group);
    }

    const savedTarget = localStorage.getItem(`thapar_attendance_target${suffix}`);
    if (savedTarget) {
      this.targetPercentage = parseInt(savedTarget, 10) || 75;
    }
  },

  loadZeroPresets(sem, group = '') {
    const semNum = parseInt(sem, 10) || 1;
    const canUseGroupTimetable = this.groupMatchesSemester(group, semNum);
    const ttSubjects = (canUseGroupTimetable && window.TimetableModule && typeof window.TimetableModule.getSubjectsForGroup === 'function')
      ? window.TimetableModule.getSubjectsForGroup(group)
      : [];
    if (ttSubjects.length > 0) {
      this.subjects = ttSubjects;
      return;
    }
    const base = (window.THAPAR_DATA.semesterPresets && window.THAPAR_DATA.semesterPresets[semNum])
      ? window.THAPAR_DATA.semesterPresets[semNum]
      : (window.THAPAR_DATA.semesterPresets?.[1] || []);
    this.subjects = JSON.parse(JSON.stringify(base)).map(sub => ({
      ...sub,
      attendedClasses: 0,
      totalClasses: 0
    }));
  },

  loadSemesterPresets(sem) {
    this.loadZeroPresets(sem, window.THAPAR_DATA?.userProfile?.group || '');
  },

  resetForFirstLogin(group = '') {
    const suffix = this.getAccountKeySuffix();
    this.syncBatchYearFromGroup(group, false);
    this.loadZeroPresets(this.currentSemester, group);
    if (suffix) {
      localStorage.removeItem(`thapar_attendance_customized${suffix}`);
      if (group && window.TimetableModule && typeof window.TimetableModule.resolveGroup === 'function') {
        const resolved = window.TimetableModule.resolveGroup(group);
        if (resolved) {
          localStorage.setItem(`thapar_attendance_tt_synced_group${suffix}`, resolved);
        } else {
          localStorage.removeItem(`thapar_attendance_tt_synced_group${suffix}`);
        }
      }
    }
    this.saveState();
    this.render();
  },

  syncFromTimetableIfFresh(group = '') {
    if (!group) return;
    const suffix = this.getAccountKeySuffix();
    const resolved = (window.TimetableModule && typeof window.TimetableModule.resolveGroup === 'function')
      ? window.TimetableModule.resolveGroup(group)
      : group.trim().toUpperCase();
    if (!resolved) return;

    // Never overwrite if the user already has recorded classes, customized subjects, or is viewing a different semester year
    if (!this.groupMatchesSemester(resolved, this.currentSemester)) return;
    if (this.hasRecordedClasses()) return;
    if (suffix && localStorage.getItem(`thapar_attendance_customized${suffix}`) === '1') return;
    if (suffix && localStorage.getItem(`thapar_attendance_tt_synced_group${suffix}`) === resolved) return;

    const ttSubjects = window.TimetableModule?.getSubjectsForGroup(resolved) || [];
    if (ttSubjects.length > 0) {
      const hasSavedSem = suffix && localStorage.getItem(`thapar_current_semester${suffix}`) !== null;
      this.syncBatchYearFromGroup(resolved, hasSavedSem);
      this.subjects = ttSubjects;
      if (suffix) {
        localStorage.setItem(`thapar_attendance_tt_synced_group${suffix}`, resolved);
      }
      this.saveState();
      this.render();
    }
  },

  syncWithProfile() {
    const profileSem = parseInt(window.THAPAR_DATA?.userProfile?.semester, 10);
    if (profileSem >= 1 && profileSem <= 8 && profileSem !== this.currentSemester) {
      this.switchSemester(profileSem, true);
      return;
    }
    this.render();
  },

  switchSemester(semNumber, silent = false) {
    const parsedSem = parseInt(semNumber, 10);
    this.currentSemester = (!isNaN(parsedSem) && parsedSem >= 1 && parsedSem <= 8) ? parsedSem : 1;
    const suffix = this.getAccountKeySuffix();
    localStorage.setItem(`thapar_current_semester${suffix}`, this.currentSemester.toString());

    // Update user profile semester & persisted account preferences
    if (window.THAPAR_DATA.userProfile) {
      window.THAPAR_DATA.userProfile.semester = this.currentSemester;
      try {
        localStorage.setItem('thapar_user_profile', JSON.stringify(window.THAPAR_DATA.userProfile));
      } catch (e) { }
      if (window.App && typeof window.App.saveAccountOnboarding === 'function' && window.THAPAR_DATA.userProfile.email) {
        window.App.saveAccountOnboarding(window.THAPAR_DATA.userProfile.email, undefined, undefined, {
          semester: this.currentSemester
        });
      }
    }

    // Check if customized subjects exist for this account & sem, else start cleanly at 0
    const saved = localStorage.getItem(`thapar_attendance_subjects${suffix}_sem_${this.currentSemester}`);
    if (saved) {
      try {
        const parsedSubjects = JSON.parse(saved);
        if (this.isStaleDemoSem4Leak(parsedSubjects, this.currentSemester)) {
          this.loadZeroPresets(this.currentSemester, window.THAPAR_DATA?.userProfile?.group);
          this.saveState();
        } else {
          this.subjects = parsedSubjects;
        }
      } catch (e) {
        this.loadZeroPresets(this.currentSemester, window.THAPAR_DATA?.userProfile?.group);
      }
    } else {
      this.loadZeroPresets(this.currentSemester, window.THAPAR_DATA?.userProfile?.group);
    }

    this.render();
    if (window.App) {
      if (typeof window.App.updateProfileUI === 'function') window.App.updateProfileUI();
      if (typeof window.App.syncProfileView === 'function') window.App.syncProfileView();
      if (!silent) window.App.showToast(`Switched to Semester ${this.currentSemester} courses`, 'info');
    }
  },

  saveState() {
    const suffix = this.getAccountKeySuffix();
    localStorage.setItem(`thapar_attendance_subjects${suffix}_sem_${this.currentSemester}`, JSON.stringify(this.subjects));
    localStorage.setItem(`thapar_attendance_target${suffix}`, this.targetPercentage.toString());
    localStorage.setItem(`thapar_current_semester${suffix}`, this.currentSemester.toString());
  },

  calculateBunkMetrics(attended, total, targetPct = this.targetPercentage) {
    if (!total || total <= 0) {
      return {
        currentPct: '0.0',
        safeBunks: 0,
        requiredClasses: 0,
        status: 'neutral'
      };
    }

    const currentPct = (attended / total) * 100;
    
    // Formula for safe bunks: floor((attended - (targetPct/100)*total) / (targetPct/100))
    // Formula for required streak to reach targetPct: ceil(((targetPct/100)*total - attended) / (1 - (targetPct/100)))
    const targetDecimal = targetPct / 100;
    
    let safeBunks = 0;
    let requiredClasses = 0;
    let status = 'safe'; // 'safe' | 'warning' | 'danger' | 'neutral'

    if (currentPct >= targetPct) {
      safeBunks = Math.floor((attended - targetDecimal * total) / targetDecimal);
      if (safeBunks < 0) safeBunks = 0;
      status = currentPct < targetPct + 5 ? 'warning' : 'safe';
    } else {
      requiredClasses = Math.ceil((targetDecimal * total - attended) / (1 - targetDecimal));
      status = 'danger';
    }

    return {
      currentPct: currentPct.toFixed(1),
      safeBunks,
      requiredClasses,
      status
    };
  },

  getOverallMetrics() {
    let totalClasses = 0;
    let attendedClasses = 0;

    this.subjects.forEach(sub => {
      totalClasses += sub.totalClasses;
      attendedClasses += sub.attendedClasses;
    });

    if (totalClasses <= 0) {
      return {
        totalClasses: 0,
        attendedClasses: 0,
        overallPct: 0,
        status: 'neutral',
        safeSubjectsCount: 0,
        criticalSubjectsCount: 0
      };
    }

    const overallPct = ((attendedClasses / totalClasses) * 100).toFixed(1);
    const status = overallPct >= this.targetPercentage ? (overallPct < this.targetPercentage + 5 ? 'warning' : 'safe') : 'danger';

    let safeSubjectsCount = 0;
    let criticalSubjectsCount = 0;

    this.subjects.forEach(sub => {
      if (sub.totalClasses <= 0) return;
      const metric = this.calculateBunkMetrics(sub.attendedClasses, sub.totalClasses);
      if (metric.status === 'safe' || metric.status === 'warning') safeSubjectsCount++;
      else criticalSubjectsCount++;
    });

    return {
      totalClasses,
      attendedClasses,
      overallPct: parseFloat(overallPct),
      status,
      safeSubjectsCount,
      criticalSubjectsCount
    };
  },

  render() {
    this.renderOverview();
    this.renderSubjectCards();
  },

  renderOverview() {
    const metrics = this.getOverallMetrics();
    
    // Update summary metrics in DOM
    const overallPctEl = document.getElementById('metric-overall-pct');
    const attendedFractionEl = document.getElementById('metric-attended-fraction');
    const safeCountEl = document.getElementById('metric-safe-count');
    const criticalCountEl = document.getElementById('metric-critical-count');
    const ringCircle = document.getElementById('attendance-ring-progress');
    const ringText = document.getElementById('attendance-ring-text');

    // Dynamic Semester & Batch headings
    const semHeadingEl = document.getElementById('dashboard-semester-heading');
    const batchTagEl = document.getElementById('dashboard-batch-tag');
    const bunkHeadingEl = document.getElementById('bunk-forecast-heading');

    if (semHeadingEl) {
      semHeadingEl.innerText = `Semester ${this.currentSemester} Attendance Forecast`;
    }

    if (batchTagEl) {
      const semMeta = this.getYearMetaForSemester(this.currentSemester);
      const hasRollOrGroup = !!(
        (window.THAPAR_DATA?.userProfile?.rollNumber && /^\d{6,}$/.test(window.THAPAR_DATA.userProfile.rollNumber)) ||
        (window.THAPAR_DATA?.userProfile?.group && /^[1-4]/.test(window.THAPAR_DATA.userProfile.group.trim()))
      );
      const batchStart = hasRollOrGroup ? this.batchYear : semMeta.estAdmYear;
      const batchEnd = String(batchStart + 4).slice(2);
      batchTagEl.innerText = `Batch of ${batchStart}-${batchEnd} • ${semMeta.yearString}`;
    }

    if (bunkHeadingEl) {
      bunkHeadingEl.innerText = `Course Bunk Forecast — Semester ${this.currentSemester}`;
    }

    // Update active state of semester and target pills
    document.querySelectorAll('.sem-pill-btn').forEach(pill => {
      pill.classList.toggle('active', parseInt(pill.dataset.sem, 10) === this.currentSemester);
    });
    document.querySelectorAll('.att-target-pill').forEach(pill => {
      pill.classList.toggle('active', parseInt(pill.dataset.target, 10) === this.targetPercentage);
    });

    if (overallPctEl) {
      overallPctEl.innerText = metrics.totalClasses === 0 ? '0%' : `${metrics.overallPct}%`;
      overallPctEl.className = `metric-value ${metrics.status}`;
    }

    if (attendedFractionEl) {
      attendedFractionEl.innerText = `${metrics.attendedClasses} / ${metrics.totalClasses}`;
    }

    if (safeCountEl) {
      safeCountEl.innerText = metrics.safeSubjectsCount;
    }

    if (criticalCountEl) {
      criticalCountEl.innerText = metrics.criticalSubjectsCount;
      criticalCountEl.className = `metric-value ${metrics.criticalSubjectsCount > 0 ? 'danger' : 'safe'}`;
    }

    if (ringCircle && ringText) {
      const radius = 50;
      const circumference = 2 * Math.PI * radius;
      ringCircle.style.strokeDasharray = `${circumference} ${circumference}`;
      
      const offset = circumference - (metrics.overallPct / 100) * circumference;
      ringCircle.style.strokeDashoffset = offset;
      
      const strokeColor = metrics.status === 'safe'
        ? 'var(--safe-emerald)'
        : (metrics.status === 'warning' ? 'var(--warning-amber)' : (metrics.status === 'neutral' ? 'rgba(148, 163, 184, 0.35)' : 'var(--danger-rose)'));
      const textColor = metrics.status === 'safe'
        ? 'var(--safe-emerald)'
        : (metrics.status === 'warning' ? 'var(--warning-amber)' : (metrics.status === 'neutral' ? 'var(--text-primary)' : 'var(--danger-rose)'));
      ringCircle.style.stroke = strokeColor;
      ringText.innerText = metrics.totalClasses === 0 ? '0%' : `${metrics.overallPct}%`;
      ringText.style.color = textColor;
    }

    const zoneLabel = document.getElementById('attendance-zone-label');
    const zoneBar = document.getElementById('attendance-zone-bar');
    if (zoneLabel && zoneBar) {
      if (metrics.totalClasses === 0) {
        zoneLabel.innerText = 'Start tracking (0%)';
        zoneLabel.style.color = 'var(--text-muted)';
        zoneBar.style.width = '0%';
      } else {
        const diff = (metrics.overallPct - this.targetPercentage).toFixed(1);
        if (metrics.overallPct >= this.targetPercentage) {
          zoneLabel.innerText = `Safe Zone (+${diff}%)`;
          zoneLabel.style.color = 'var(--safe-emerald)';
        } else {
          zoneLabel.innerText = `Shortage (${diff}%)`;
          zoneLabel.style.color = 'var(--danger-rose)';
        }
        zoneBar.style.width = `${Math.min(100, Math.max(0, metrics.overallPct))}%`;
      }
    }
  },

  renderSubjectCards() {
    const grid = document.getElementById('attendance-subjects-grid');
    if (!grid) return;

    if (this.subjects.length === 0) {
      grid.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 3rem; background: var(--bg-surface-elevated); border-radius: var(--radius-lg);">
          <p>No subjects tracked yet. Click <strong>+ Add Subject</strong> to start forecasting!</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = this.subjects.map(sub => {
      const metric = this.calculateBunkMetrics(sub.attendedClasses, sub.totalClasses);
      let statusBadge = '';

      if (metric.status === 'neutral') {
        statusBadge = `
          <div class="bunk-status-badge neutral">
            <span>🆕</span>
            <span>No classes marked yet — tap <strong>Attended (+1)</strong> or <strong>Missed (+0)</strong></span>
          </div>
        `;
      } else if (metric.status === 'safe') {
        statusBadge = `
          <div class="bunk-status-badge safe">
            <span>🛡️</span>
            <span>You can safely bunk <strong>${metric.safeBunks}</strong> class${metric.safeBunks === 1 ? '' : 'es'}</span>
          </div>
        `;
      } else if (metric.status === 'warning') {
        statusBadge = `
          <div class="bunk-status-badge warning">
            <span>⚠️</span>
            <span>Borderline! <strong>${metric.safeBunks}</strong> bunk left before falling below ${this.targetPercentage}%</span>
          </div>
        `;
      } else {
        statusBadge = `
          <div class="bunk-status-badge danger">
            <span>🚨</span>
            <span>Need <strong>${metric.requiredClasses}</strong> consecutive classes to reach ${this.targetPercentage}%</span>
          </div>
        `;
      }

      const pctColor = metric.status === 'safe'
        ? 'var(--safe-emerald)'
        : (metric.status === 'warning' ? 'var(--warning-amber)' : (metric.status === 'neutral' ? 'var(--text-primary)' : 'var(--danger-rose)'));

      return `
        <div class="subject-card is-${metric.status}" data-id="${sub.id}">
          <div class="subject-head">
            <div>
              <span class="subject-code">${sub.code}</span>
              <h3 class="subject-name">${sub.name}</h3>
              <p style="font-size: 0.75rem; color: var(--text-muted); margin-top: 0.15rem;">👨‍🏫 ${sub.faculty || 'TIET Faculty'}</p>
            </div>
            <button class="header-action-btn" onclick="AttendanceModule.deleteSubject('${sub.id}')" title="Remove Subject" style="padding: 0.3rem 0.6rem; font-size: 0.75rem; background: transparent; border: none; color: var(--text-muted);">✕</button>
          </div>

          <div class="subject-stats-bar">
            <div>
              <span class="subject-pct" style="color: ${pctColor};">
                ${sub.totalClasses === 0 ? '0%' : `${metric.currentPct}%`}
              </span>
            </div>
            <span class="subject-fraction">${sub.attendedClasses} / ${sub.totalClasses} Classes</span>
          </div>

          ${statusBadge}

          <div class="attendance-actions">
            <button class="btn-attend" onclick="AttendanceModule.markClass('${sub.id}', true)">
              <span>✓</span> Attended (+1)
            </button>
            <button class="btn-miss" onclick="AttendanceModule.markClass('${sub.id}', false)">
              <span>✕</span> Missed (+0)
            </button>
          </div>
        </div>
      `;
    }).join('');
  },

  markClass(subjectId, attended) {
    const sub = this.subjects.find(s => s.id === subjectId);
    if (!sub) return;

    const suffix = this.getAccountKeySuffix();
    if (suffix) localStorage.setItem(`thapar_attendance_customized${suffix}`, '1');

    sub.totalClasses += 1;
    if (attended) {
      sub.attendedClasses += 1;
      window.App.showToast(`Marked attended for ${sub.code}`, 'success');
    } else {
      window.App.showToast(`Marked missed for ${sub.code}`, 'error');
    }

    this.saveState();
    this.render();
  },

  addSubject(code, name, faculty, attended, total, credits = 3.5) {
    const suffix = this.getAccountKeySuffix();
    if (suffix) localStorage.setItem(`thapar_attendance_customized${suffix}`, '1');

    const newSubject = {
      id: 'sub-' + Date.now(),
      code: code.toUpperCase().trim(),
      name: name.trim(),
      faculty: faculty.trim() || 'TIET Faculty',
      attendedClasses: parseInt(attended, 10) || 0,
      totalClasses: parseInt(total, 10) || 0,
      credits: parseFloat(credits) || 3.5
    };

    this.subjects.push(newSubject);
    this.saveState();
    this.render();
    window.App.showToast(`Subject ${newSubject.code} added successfully!`, 'success');
  },

  deleteSubject(id) {
    const suffix = this.getAccountKeySuffix();
    if (suffix) localStorage.setItem(`thapar_attendance_customized${suffix}`, '1');

    this.subjects = this.subjects.filter(s => s.id !== id);
    this.saveState();
    this.render();
    window.App.showToast('Subject removed', 'info');
  },

  setTarget(newTarget) {
    this.targetPercentage = newTarget;
    this.saveState();
    this.render();
    window.App.showToast(`Target attendance set to ${newTarget}%`, 'info');
  },

  resetDefaults() {
    this.resetForFirstLogin(window.THAPAR_DATA?.userProfile?.group || '');
    window.App.showToast(`Attendance reset to 0% for Semester ${this.currentSemester}`, 'info');
  },

  bindEvents() {
    // Add subject modal submit
    const addSubForm = document.getElementById('form-add-subject');
    if (addSubForm) {
      addSubForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const code = document.getElementById('sub-code-input').value;
        const name = document.getElementById('sub-name-input').value;
        const faculty = document.getElementById('sub-faculty-input').value;
        const attended = document.getElementById('sub-attended-input').value;
        const total = document.getElementById('sub-total-input').value;
        
        if (!code || !name) {
          window.App.showToast('Please fill course code and name', 'error');
          return;
        }

        this.addSubject(code, name, faculty, attended, total);
        addSubForm.reset();
        window.App.closeModal('modal-add-subject');
      });
    }
  }
};

window.AttendanceModule = AttendanceModule;
