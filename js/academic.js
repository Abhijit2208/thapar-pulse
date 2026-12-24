/**
 * ThaparPulse - Academic PYQ & Notes Vault
 * Handles branch/semester filtered previous year papers, topper notes, lecture PPTs, and Word docs
 */

const AcademicModule = {
  vaultItems: [],
  poolFilter: 'all',
  subjectFilter: 'all',
  typeFilter: 'all',
  branchFilter: 'all',
  searchQuery: '',
  displayLimit: 12,
  currentPreviewItem: null,
  currentPreviewPage: 0,
  selectedUploadFile: null,

  init() {
    this.vaultItems = [...window.THAPAR_DATA.academicVault];
    this.populateSubjectSelect();
    this.renderFolderGrid();
    this.render();
    this.bindEvents();
    this.bindDropzone();
  },

  renderFolderGrid() {
    const grid = document.getElementById('vault-folders-grid');
    if (!grid) return;

    const poolScoped = this.vaultItems.filter(item => {
      if (this.poolFilter !== 'all' && item.pool !== this.poolFilter) return false;
      if (this.subjectFilter !== 'all' && item.subject !== this.subjectFilter) return false;
      return true;
    });

    const matchesFolder = (item, key) => {
      if (key === 'all') return true;
      const t = (item.type || '').toLowerCase();
      const f = (item.format || '').toLowerCase();
      const c = (item.category || '').toLowerCase();
      if (key === 'PPT') return f === 'ppt' || t === 'ppt';
      if (key === 'Notes') return t === 'notes' || c === 'lectures';
      if (key === 'Assignments') return t === 'assignments' || c === 'assignments' || c.includes('quiz') || c.includes('tut');
      if (key === 'MST') return t === 'mst';
      if (key === 'EST') return t === 'est';
      if (key === 'PYQ') return t === 'pyq' || c === 'pyqs' || t === 'aux';
      if (key === 'Books') return t === 'books' || c === 'books';
      return false;
    };

    const folders = [
      { key: 'all', label: 'All Resources', sub: 'Full archive', icon: '🗂️', accent: 'var(--g-blue)' },
      { key: 'PPT', label: 'PPTs', sub: 'Slide decks', icon: '📊', accent: '#f97316' },
      { key: 'Notes', label: 'Lectures & Notes', sub: 'Topper PDFs & boards', icon: '📓', accent: 'var(--g-green)' },
      { key: 'Assignments', label: 'Quizzes & Tuts', sub: 'Tuts, quizzes & labs', icon: '🧩', accent: 'var(--g-yellow)' },
      { key: 'MST', label: 'MST Papers', sub: 'Mid-semester PYQs', icon: '📄', accent: 'var(--g-red)' },
      { key: 'EST', label: 'EST Papers', sub: 'End-semester PYQs', icon: '🎓', accent: 'var(--g-blue)' },
      { key: 'PYQ', label: 'Aux & Bank', sub: 'Past question sets', icon: '📑', accent: '#8b5cf6' },
      { key: 'Books', label: 'Books', sub: 'Textbooks & manuals', icon: '📕', accent: 'var(--g-green)' }
    ];

    grid.innerHTML = folders.map(fd => {
      const count = poolScoped.filter(item => matchesFolder(item, fd.key)).length;
      const isActive = this.typeFilter.toLowerCase() === fd.key.toLowerCase();
      return `
        <button type="button" class="vault-folder-card ${isActive ? 'active' : ''}"
          style="--folder-accent: ${fd.accent};"
          onclick="AcademicModule.setTypeFilter('${fd.key}')">
          <div class="vault-folder-top">
            <span class="vault-folder-icon" aria-hidden="true">${fd.icon}</span>
            <span class="vault-folder-count font-mono-label">${count}</span>
          </div>
          <div class="vault-folder-name">${this._escapeHtml(fd.label)}</div>
          <div class="vault-folder-sub">${this._escapeHtml(fd.sub)}</div>
        </button>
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
      if (item.subject) subjects.add(item.subject);
    });

    const sorted = Array.from(subjects).sort();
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
    this.displayLimit = 12;
    this.renderFolderGrid();
    this.render();
  },

  setTypeFilter(type) {
    this.typeFilter = type;
    this.displayLimit = 12;
    document.querySelectorAll('.vault-type-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.type === type);
    });
    this.renderFolderGrid();
    this.render();
  },

  setBranchFilter(branch) {
    this.branchFilter = branch;
    this.displayLimit = 12;
    document.querySelectorAll('.vault-branch-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.branch === branch);
    });
    this.render();
  },

  setSearchQuery(q) {
    this.searchQuery = q.toLowerCase().trim();
    this.displayLimit = 12;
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

    const filtered = this.vaultItems.filter(item => {
      // Pool Filter
      if (this.poolFilter !== 'all' && item.pool !== this.poolFilter) return false;

      // Subject Filter
      if (this.subjectFilter !== 'all' && item.subject !== this.subjectFilter) return false;

      // Format / Type Filter
      if (this.typeFilter !== 'all') {
        const itemType = (item.type || '').toLowerCase();
        const itemFormat = (item.format || '').toLowerCase();
        const itemCategory = (item.category || '').toLowerCase();
        const tf = this.typeFilter.toLowerCase();
        if (tf === 'pdf' && itemFormat !== 'pdf' && itemType !== 'pdf') return false;
        if (tf === 'ppt' && itemFormat !== 'ppt' && itemType !== 'ppt') return false;
        if ((tf === 'doc' || tf === 'word') && itemFormat !== 'doc' && itemType !== 'doc') return false;
        if (tf === 'link' && itemFormat !== 'link' && itemType !== 'video' && itemType !== 'playlist') return false;
        if (tf === 'mst' && itemType !== 'mst') return false;
        if (tf === 'est' && itemType !== 'est') return false;
        if (tf === 'pyq' && itemCategory !== 'pyqs' && itemType !== 'pyq' && itemType !== 'aux' && itemType !== 'mst' && itemType !== 'est') return false;
        if (tf === 'notes' && itemType !== 'notes' && itemCategory !== 'lectures') return false;
        if (tf === 'assignments' && itemType !== 'assignments' && itemCategory !== 'assignments') return false;
        if (tf === 'books' && itemType !== 'books' && itemCategory !== 'books') return false;
      }

      // Branch Filter
      if (this.branchFilter !== 'all') {
        const itemBranch = (item.branch || '').toLowerCase();
        const bf = this.branchFilter.toLowerCase();
        if (bf === 'cs' && !itemBranch.includes('computer') && !itemBranch.includes('coe') && !itemBranch.includes('copc') && !itemBranch.includes('cobs') && !itemBranch.includes('aiml')) return false;
        if (bf === 'ec' && !itemBranch.includes('electronics') && !itemBranch.includes('ece') && !itemBranch.includes('enc') && !itemBranch.includes('ee') && !itemBranch.includes('eic')) return false;
        if (bf === 'me' && !itemBranch.includes('mech') && !itemBranch.includes('civil') && !itemBranch.includes('mechatronics')) return false;
        if (bf === 'che' && !itemBranch.includes('chem') && !itemBranch.includes('biotech') && !itemBranch.includes('bme')) return false;
        if (bf === 'common' && !itemBranch.includes('common') && !itemBranch.includes('1st') && !itemBranch.includes('all')) return false;
      }

      // Search Query
      if (this.searchQuery) {
        const matchesCode = (item.courseCode || '').toLowerCase().includes(this.searchQuery);
        const matchesTitle = (item.title || '').toLowerCase().includes(this.searchQuery);
        const matchesSubject = (item.subject || '').toLowerCase().includes(this.searchQuery);
        const matchesPool = (item.pool || '').toLowerCase().includes(this.searchQuery);
        const matchesTag = (item.tags || []).some(t => t.toLowerCase().includes(this.searchQuery));
        if (!matchesCode && !matchesTitle && !matchesSubject && !matchesPool && !matchesTag) return false;
      }

      return true;
    });

    if (filtered.length === 0) {
      container.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 3rem; background: var(--bg-surface-elevated); border-radius: var(--radius-lg);">
          <p style="font-size: 1.1rem; color: var(--text-primary); margin-bottom: 0.5rem;">📚 No study materials found</p>
          <p style="font-size: 0.85rem; color: var(--text-muted);">Try clearing the filters or searching for course codes like <strong>UMA010</strong>, <strong>UCB008</strong>, <strong>UEE001</strong>, <strong>UPH004</strong>, or <strong>UCS415</strong>.</p>
        </div>
      `;
      if (paginationEl) paginationEl.style.display = 'none';
      return;
    }

    const visibleItems = filtered.slice(0, this.displayLimit);

    container.innerHTML = visibleItems.map(item => {
      const format = (item.format || item.type || 'PDF').toUpperCase();
      const formatClass = format.toLowerCase();
      let formatBadgeText = `${format} • Sem ${item.semester || 1}`;
      if (item.type && item.type.toUpperCase() !== format) {
        formatBadgeText = `${item.type} (${format}) • Sem ${item.semester || 1}`;
      }

      const actionLabel = item.url
        ? (format === 'LINK' ? '🎥 Open Link' : '📥 Open / PDF')
        : `📥 Download (${this._escapeHtml(item.fileSize || '3.2 MB')})`;

      return `
        <div class="paper-card">
          <div>
            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.6rem; gap: 0.5rem;">
              <span class="subject-code">${this._escapeHtml(item.courseCode)}</span>
              <span class="paper-type-tag ${this._escapeHtml(formatClass)}">${this._escapeHtml(formatBadgeText)}</span>
            </div>

            <h3 style="font-size: 1.05rem; font-weight: 700; margin-bottom: 0.4rem; line-height: 1.3;">${this._escapeHtml(item.title)}</h3>
            
            <p style="font-size: 0.76rem; color: var(--text-muted); margin-bottom: 0.5rem;">
              🏛️ ${this._escapeHtml(item.branch)}
            </p>

            <div style="display: flex; flex-wrap: wrap; gap: 0.35rem; margin: 0.6rem 0;">
              ${(item.tags || []).map(t => `<span style="font-size: 0.7rem; background: var(--bg-surface-elevated); border: 1px solid var(--border-subtle); padding: 0.15rem 0.45rem; border-radius: 4px; color: var(--text-secondary);">${this._escapeHtml(t)}</span>`).join('')}
            </div>
          </div>

          <div>
            <div style="display: flex; justify-content: space-between; font-size: 0.75rem; color: var(--text-muted); margin-bottom: 0.75rem; border-top: 1px solid var(--border-subtle); padding-top: 0.5rem;">
              <span>👤 ${this._escapeHtml(item.uploader)}</span>
              <span>⭐ ${item.rating || 5.0} (${item.downloads || 0} dl)</span>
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
    }).join('');

    if (paginationEl) {
      paginationEl.style.display = 'flex';
      const remaining = filtered.length - visibleItems.length;
      paginationEl.innerHTML = `
        <span style="font-size: 0.82rem; color: var(--text-secondary); font-weight: 600;">
          Showing <strong style="color: var(--text-primary);">${visibleItems.length}</strong> of <strong style="color: var(--text-primary);">${filtered.length}</strong> study resources
        </span>
        <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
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
        if (u.pathname.includes('/drive/folders/')) return null;
        const match = u.pathname.match(/\/file\/d\/([^/]+)/);
        if (match) return `https://drive.google.com/file/d/${match[1]}/preview`;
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
    if (metaEl) metaEl.innerText = `${item.branch} • Sem ${item.semester || 4} • ${item.fileSize || '3.2 MB'} • Uploaded by ${item.uploader}`;
    
    if (badgeEl) {
      badgeEl.innerText = format;
      badgeEl.className = `paper-type-tag ${format.toLowerCase()}`;
    }

    if (downloadBtn) {
      downloadBtn.innerText = item.url
        ? (format === 'LINK' ? '🎥 Open Link' : '📥 Open / PDF')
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
      if (indicatorEl) indicatorEl.innerText = 'Page 1 of 1';
      if (prevBtn) prevBtn.disabled = true;
      if (nextBtn) nextBtn.disabled = true;

      const embedUrl = this.getEmbedUrl(item.url);
      if (embedUrl) {
        bodyEl.innerHTML = `
          <div style="display: flex; flex-direction: column; gap: 0.75rem;">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem; padding: 0.6rem 0.85rem; background: var(--bg-surface-elevated); border: 1px solid var(--border-subtle); border-radius: var(--radius-md);">
              <span style="font-size: 0.8rem; color: var(--text-secondary);">📄 Embedded Document Viewer (${this._escapeHtml(item.pool || 'TIET Vault')})</span>
              <a href="${this._escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" class="header-action-btn primary" style="padding: 0.35rem 0.8rem; font-size: 0.78rem; text-decoration: none;">
                Open Full File ↗
              </a>
            </div>
            <iframe src="${this._escapeHtml(embedUrl)}" title="${this._escapeHtml(item.title)}" style="width: 100%; height: 460px; border: 1px solid var(--border-subtle); border-radius: var(--radius-md); background: #fff;" loading="lazy"></iframe>
          </div>
        `;
      } else {
        bodyEl.innerHTML = `
          <div style="background: var(--bg-surface-elevated); border: 1px solid var(--border-medium); border-radius: var(--radius-lg); padding: 2.25rem; text-align: center;">
            <div style="font-size: 2.5rem; margin-bottom: 0.75rem;">🎥</div>
            <h3 style="font-size: 1.15rem; font-weight: 800; color: var(--text-primary); margin-bottom: 0.4rem;">${this._escapeHtml(item.title)}</h3>
            <p style="font-size: 0.85rem; color: var(--text-secondary); margin-bottom: 1.25rem;">
              ${this._escapeHtml(item.branch)} • ${this._escapeHtml(item.category || item.type)} • Curated Playlist / Folder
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
      // PDF Exam / Notes Format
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
    this.render();

    if (item.url) {
      window.open(item.url, '_blank', 'noopener,noreferrer');
      window.App.showToast(`Opening: ${item.title}`, 'success');
      return;
    }

    // Determine extension and mime type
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

    // Build real text/markdown document content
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

    // File input change
    fileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        this.handleFileSelected(e.target.files[0]);
      }
    });

    // Drag and Drop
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
    this.vaultItems.unshift({
      id: 'pyq-' + Date.now(),
      rating: 5.0,
      downloads: 1,
      ...newItem
    });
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

    // Modal preview page buttons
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

        this.addContribution({
          courseCode: code.toUpperCase(),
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
