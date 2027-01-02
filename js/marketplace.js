/**
 * ThaparPulse - Campus Bazaar & Lost-Found
 * Buy/sell cycles, dorm appliances, drafters + campus lost item tracker
 */

const MarketplaceModule = {
  items: [],
  lostFoundItems: [],
  currentTab: 'market', // 'market' | 'lostfound'
  categoryFilter: 'all',
  EXAMPLE_ITEM_IDS: new Set(['item-1', 'item-2', 'item-3', 'item-4', 'item-5']),
  EXAMPLE_LF_IDS: new Set(['lf-1', 'lf-2', 'lf-3']),

  init() {
    this.loadState();
    this.render();
    this.bindEvents();
  },

  _isExampleItem(item) {
    return Boolean(item && (item.isExample || this.EXAMPLE_ITEM_IDS.has(item.id)));
  },

  _isExampleLF(item) {
    return Boolean(item && (item.isExample || this.EXAMPLE_LF_IDS.has(item.id)));
  },

  openSellFromExample(itemId) {
    const item = this.items.find(i => i.id === itemId);
    const titleEl = document.getElementById('bazaar-title-input');
    const catEl = document.getElementById('bazaar-cat-input');
    const priceEl = document.getElementById('bazaar-price-input');
    const condEl = document.getElementById('bazaar-cond-input');
    const hostelEl = document.getElementById('bazaar-hostel-input');
    const phoneEl = document.getElementById('bazaar-phone-input');
    const descEl = document.getElementById('bazaar-desc-input');

    if (item) {
      if (titleEl) titleEl.value = item.title || '';
      if (catEl) catEl.value = item.category || '';
      if (priceEl) priceEl.value = item.price || '';
      if (condEl) condEl.value = item.condition || 'Like New';
      if (hostelEl) hostelEl.value = window.THAPAR_DATA?.userProfile?.hostel || item.sellerHostel || '';
      if (phoneEl) phoneEl.value = '';
      if (descEl) descEl.value = item.description || '';
    }

    if (window.App && typeof window.App.openModal === 'function') {
      window.App.openModal('modal-post-bazaar');
      window.App.showToast('Example loaded — edit details & enter your WhatsApp to sell!', 'info');
    }
    setTimeout(() => { if (titleEl) titleEl.focus(); }, 220);
  },

  openLostFoundFromExample(lfId) {
    const item = this.lostFoundItems.find(i => i.id === lfId);
    const typeEl = document.getElementById('lf-type-input');
    const titleEl = document.getElementById('lf-title-input');
    const locEl = document.getElementById('lf-loc-input');
    const detailsEl = document.getElementById('lf-details-input');
    const contactEl = document.getElementById('lf-contact-input');

    if (item) {
      if (typeEl) typeEl.value = item.type || 'Lost';
      if (titleEl) titleEl.value = item.title || '';
      if (locEl) locEl.value = item.location || '';
      if (detailsEl) detailsEl.value = item.details || '';
      if (contactEl) contactEl.value = '';
    }

    if (window.App && typeof window.App.openModal === 'function') {
      window.App.openModal('modal-post-lostfound');
      window.App.showToast('Example loaded — update details & contact info to post!', 'info');
    }
    setTimeout(() => { if (contactEl) contactEl.focus(); }, 220);
  },

  loadState() {
    const savedMarket = localStorage.getItem('thapar_bazaar_items');
    if (savedMarket) {
      try { this.items = JSON.parse(savedMarket); } catch (e) { this.items = [...window.THAPAR_DATA.marketplaceItems]; }
    } else {
      this.items = [...window.THAPAR_DATA.marketplaceItems];
    }

    const savedLF = localStorage.getItem('thapar_lostfound_items');
    if (savedLF) {
      try { this.lostFoundItems = JSON.parse(savedLF); } catch (e) { this.lostFoundItems = [...window.THAPAR_DATA.lostAndFound]; }
    } else {
      this.lostFoundItems = [...window.THAPAR_DATA.lostAndFound];
    }
  },

  saveState() {
    localStorage.setItem('thapar_bazaar_items', JSON.stringify(this.items));
    localStorage.setItem('thapar_lostfound_items', JSON.stringify(this.lostFoundItems));
  },

  setTab(tab) {
    this.currentTab = tab;
    document.querySelectorAll('.bazaar-main-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    
    document.getElementById('bazaar-market-view').style.display = tab === 'market' ? 'block' : 'none';
    document.getElementById('bazaar-lostfound-view').style.display = tab === 'lostfound' ? 'block' : 'none';
    
    this.render();
    if (window.App && typeof window.App.replayPanelItemsDownToUp === 'function') {
      requestAnimationFrame(() => window.App.replayPanelItemsDownToUp(document.getElementById('tab-bazaar')));
    }
  },

  _escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  _pickEmoji(category = '', title = '') {
    const hay = `${category} ${title}`.toLowerCase();
    if (/bicycle|cycle|bike|mtb/.test(hay)) return '🚲';
    if (/tool|drafter|calc|casio|compass|instrument/.test(hay)) return '📐';
    if (/kettle|cooler|fan|iron|fridge|microwave|heater|appliance/.test(hay)) return '🫖';
    if (/laptop|macbook|pc|monitor|tablet|ipad|phone|mobile|charger|mouse|keyboard|earbud|headphone|speaker|electronic|gadget|usb/.test(hay)) return '💻';
    if (/book|note|pyq|novel|textbook|coat|lab coat|stationery|pen/.test(hay)) return '📚';
    if (/chair|table|lamp|desk|mattress|pillow|bed|curtain|shelf|furniture/.test(hay)) return '🪑';
    if (/guitar|piano|ukulele|violin|drum|music/.test(hay)) return '🎸';
    if (/shoe|sneaker|jacket|hoodie|shirt|watch|bag|fashion|cloth|apparel/.test(hay)) return '👕';
    if (/racket|badminton|cricket|bat|football|gym|dumbbell|sport|fitness/.test(hay)) return '🏸';
    if (/game|ps4|ps5|xbox|controller|gaming/.test(hay)) return '🎮';
    if (/ticket|pass|concert|fest|voucher/.test(hay)) return '🎟️';
    return '🛍️';
  },

  _renderCategoryPills() {
    const wrap = document.getElementById('bazaar-filter-pills');
    if (!wrap) return;
    const baseLabels = {
      'Bicycles': '🚲 Bicycles',
      'Engineering Tools': '📐 Drafters & Tools',
      'Room Appliances': '🫖 Kettles & Coolers',
      'Apparel & Books': '🥼 Lab Coats & Books'
    };
    const seen = new Set();
    const cats = [];
    Object.keys(baseLabels).forEach(c => { seen.add(c.toLowerCase()); cats.push(c); });
    this.items.forEach(item => {
      const c = String(item.category || '').trim();
      if (!c || seen.has(c.toLowerCase())) return;
      seen.add(c.toLowerCase());
      cats.push(c);
    });
    if (this.categoryFilter !== 'all' && !seen.has(this.categoryFilter.toLowerCase())) {
      this.categoryFilter = 'all';
    }

    wrap.innerHTML = '';
    const allBtn = document.createElement('button');
    allBtn.className = `filter-pill bazaar-cat-btn${this.categoryFilter === 'all' ? ' active' : ''}`;
    allBtn.dataset.cat = 'all';
    allBtn.textContent = 'All Items';
    allBtn.addEventListener('click', () => this.setCategory('all'));
    wrap.appendChild(allBtn);

    cats.forEach(cat => {
      const btn = document.createElement('button');
      btn.className = `filter-pill bazaar-cat-btn${this.categoryFilter.toLowerCase() === cat.toLowerCase() ? ' active' : ''}`;
      btn.dataset.cat = cat;
      btn.textContent = baseLabels[cat] || `${this._pickEmoji(cat)} ${cat}`;
      btn.addEventListener('click', () => this.setCategory(cat));
      wrap.appendChild(btn);
    });
  },

  setCategory(category) {
    this.categoryFilter = category;
    document.querySelectorAll('.bazaar-cat-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.cat === category);
    });
    this.render();
  },

  render() {
    this._renderCategoryPills();
    if (this.currentTab === 'market') {
      this.renderMarket();
    } else {
      this.renderLostFound();
    }
  },

  renderMarket() {
    const container = document.getElementById('bazaar-items-grid');
    if (!container) return;

    let filtered = this.items.filter(item => {
      if (this.categoryFilter !== 'all' && String(item.category || '').toLowerCase() !== this.categoryFilter.toLowerCase()) {
        return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      container.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 3rem; background: var(--bg-surface-elevated); border-radius: var(--radius-lg);">
          <p style="font-size: 1.1rem; color: var(--text-primary); margin-bottom: 0.5rem;">🛍️ No items found in this category</p>
          <button class="header-action-btn primary" onclick="App.openModal('modal-post-bazaar')">+ List an Item for Sale</button>
        </div>
      `;
      return;
    }

    const hasExamples = filtered.some(i => this._isExampleItem(i));
    const bannerHtml = hasExamples ? `
      <div class="tp-example-banner">
        <span>✨ Cards marked <strong>EXAMPLE</strong> are sample listings — click any example or <strong>+ Sell Item</strong> to post your own item.</span>
        <button type="button" class="tp-example-banner-cta" onclick="App.openModal('modal-post-bazaar')">+ Sell Item</button>
      </div>
    ` : '';

    container.innerHTML = bannerHtml + filtered.map(item => {
      const isExample = this._isExampleItem(item);
      const safeId = this._escapeHtml(item.id).replace(/'/g, "\\'");
      const whatsappMsg = encodeURIComponent(
        `Hi ${item.sellerName}, I am interested in buying your "${item.title}" listed on ThaparPulse for ₹${item.price}. Is it still available for pickup at ${item.sellerHostel}?`
      );
      const whatsappUrl = `https://api.whatsapp.com/send?phone=+91${String(item.sellerPhone || '').replace(/\D/g, '')}&text=${whatsappMsg}`;

      return `
        <div class="item-card${isExample ? ' is-example-card' : ''}"${isExample ? ` role="button" tabindex="0" onclick="MarketplaceModule.openSellFromExample('${safeId}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();MarketplaceModule.openSellFromExample('${safeId}');}" title="Click to sell an item using this example"` : ''}>
          <div class="item-img-placeholder">
            ${isExample ? `<span class="tp-example-badge tp-example-badge-float">EXAMPLE</span>` : ''}
            <span>${this._escapeHtml(item.iconEmoji || this._pickEmoji(item.category, item.title))}</span>
            <span class="item-price-tag">₹${this._escapeHtml(item.price)}</span>
          </div>

          <div class="item-body">
            <div>
              <div style="display: flex; justify-content: space-between; font-size: 0.72rem; color: var(--text-muted); margin-bottom: 0.25rem; gap: 0.5rem;">
                <span>${this._escapeHtml(item.category || 'General')}</span>
                <span>${isExample ? 'Click to post yours →' : this._escapeHtml(item.postedDate)}</span>
              </div>
              <h3 class="item-title">${this._escapeHtml(item.title)}</h3>
              <p style="font-size: 0.78rem; color: var(--safe-emerald); font-weight: 600; margin-top: 0.2rem;">✨ Condition: ${this._escapeHtml(item.condition)}</p>
            </div>

            <p style="font-size: 0.82rem; color: var(--text-secondary); line-height: 1.4; margin: 0.35rem 0;">
              ${this._escapeHtml(item.description)}
            </p>

            <div style="margin-top: auto; border-top: 1px solid var(--border-subtle); padding-top: 0.75rem;">
              <div class="item-seller-info">
                <span>📍 ${this._escapeHtml(item.sellerHostel)}</span>
                <span>•</span>
                <span>👤 ${this._escapeHtml(item.sellerName)}</span>
              </div>

              <div style="margin-top: 0.75rem;">
                ${isExample
                  ? `<button type="button" class="btn-post-example" style="width: 100%; justify-content: center;" onclick="event.stopPropagation(); MarketplaceModule.openSellFromExample('${safeId}')"><span>+</span> Post Your Item Like This</button>`
                  : `<a href="${whatsappUrl}" target="_blank" rel="noopener noreferrer" class="btn-whatsapp-join" style="width: 100%; justify-content: center;"><span>💬</span> Contact Seller on WhatsApp</a>`
                }
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('');
  },

  renderLostFound() {
    const container = document.getElementById('lostfound-items-grid');
    if (!container) return;

    if (this.lostFoundItems.length === 0) {
      container.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 3rem; background: var(--bg-surface-elevated); border-radius: var(--radius-lg);">
          <p>No lost or found items reported right now.</p>
        </div>
      `;
      return;
    }

    const hasExamples = this.lostFoundItems.some(i => this._isExampleLF(i));
    const bannerHtml = hasExamples ? `
      <div class="tp-example-banner">
        <span>✨ Cards marked <strong>EXAMPLE</strong> show sample reports — click any example or <strong>Report Lost/Found</strong> to post yours.</span>
        <button type="button" class="tp-example-banner-cta" onclick="App.openModal('modal-post-lostfound')">+ Report Item</button>
      </div>
    ` : '';

    container.innerHTML = bannerHtml + this.lostFoundItems.map(item => {
      const isExample = this._isExampleLF(item);
      const safeId = this._escapeHtml(item.id).replace(/'/g, "\\'");
      return `
      <div class="card${isExample ? ' is-example-card' : ''}"${isExample ? ` role="button" tabindex="0" onclick="MarketplaceModule.openLostFoundFromExample('${safeId}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();MarketplaceModule.openLostFoundFromExample('${safeId}');}" title="Click to report a lost/found item using this example"` : ''} style="display: flex; flex-direction: column; justify-content: space-between; gap: 0.75rem;">
        <div>
          ${isExample ? `
            <div class="tp-example-row">
              <span class="tp-example-badge">EXAMPLE</span>
              <span class="tp-example-hint">Click to post yours →</span>
            </div>
          ` : ''}
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
            <span class="spot-status ${item.type === 'Found' ? 'open' : 'crowded'}" style="font-size: 0.75rem;">
              ${item.type === 'Found' ? '🟢 Found Item' : '🚨 Lost Item'}
            </span>
            <span style="font-size: 0.75rem; color: var(--text-muted);">${this._escapeHtml(item.date)}</span>
          </div>

          <h3 style="font-size: 1.1rem; font-weight: 700; margin-bottom: 0.4rem;">${this._escapeHtml(item.title)}</h3>
          <p style="font-size: 0.8rem; color: var(--tiet-gold); font-weight: 600;">📍 Location: ${this._escapeHtml(item.location)}</p>
          <p style="font-size: 0.84rem; color: var(--text-secondary); margin-top: 0.5rem; line-height: 1.4;">${this._escapeHtml(item.details)}</p>
        </div>

        <div style="border-top: 1px solid var(--border-subtle); padding-top: 0.75rem; display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; flex-wrap: wrap;">
          <span style="font-size: 0.78rem; color: var(--text-muted);">Contact: <strong>${this._escapeHtml(item.contactPerson)}</strong></span>
          ${isExample
            ? `<button type="button" class="btn-post-example" onclick="event.stopPropagation(); MarketplaceModule.openLostFoundFromExample('${safeId}')"><span>+</span> Post Report</button>`
            : `<button class="header-action-btn" onclick="MarketplaceModule.claimLostItem('${safeId}')" style="padding: 0.35rem 0.75rem; font-size: 0.78rem;"><span>🛡️</span> ${item.type === 'Found' ? 'Claim This' : 'Found It?'}</button>`
          }
        </div>
      </div>
    `;
    }).join('');
  },

  claimLostItem(id) {
    const item = this.lostFoundItems.find(i => i.id === id);
    if (!item) return;
    alert(`Please reach out to ${item.contactPerson} to verify ownership and collect your item!`);
  },

  addItem(newItem) {
    this.items.unshift({
      id: 'item-' + Date.now(),
      isExample: false,
      postedDate: 'Just now',
      ...newItem
    });
    this.saveState();
    this.render();
    window.App.showToast('Item listed on Campus Bazaar!', 'success');
  },

  addLostFound(newLF) {
    this.lostFoundItems.unshift({
      id: 'lf-' + Date.now(),
      isExample: false,
      status: 'Active',
      ...newLF
    });
    this.saveState();
    this.render();
    window.App.showToast('Lost & Found notice published!', 'success');
  },

  bindEvents() {
    const bazaarForm = document.getElementById('form-post-bazaar');
    if (bazaarForm) {
      bazaarForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = document.getElementById('bazaar-title-input').value.trim();
        const rawCategory = document.getElementById('bazaar-cat-input').value.trim();
        const category = rawCategory || 'Other';
        const price = parseInt(document.getElementById('bazaar-price-input').value, 10) || 500;
        const condition = document.getElementById('bazaar-cond-input').value.trim() || 'Good';
        const hostel = document.getElementById('bazaar-hostel-input').value.trim();
        const phone = document.getElementById('bazaar-phone-input').value.trim();
        const desc = document.getElementById('bazaar-desc-input').value.trim();

        if (!title || !price || !phone) {
          window.App.showToast('Please fill all required item details', 'error');
          return;
        }

        const iconEmoji = this._pickEmoji(category, title);

        this.addItem({
          title,
          category,
          price,
          originalPrice: price * 2,
          condition,
          sellerName: window.THAPAR_DATA.userProfile.name,
          sellerHostel: hostel || 'Hostel J',
          sellerPhone: phone,
          description: desc || 'Available for immediate campus pickup.',
          iconEmoji
        });

        bazaarForm.reset();
        window.App.closeModal('modal-post-bazaar');
      });
    }

    const lfForm = document.getElementById('form-post-lostfound');
    if (lfForm) {
      lfForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const type = document.getElementById('lf-type-input').value;
        const title = document.getElementById('lf-title-input').value;
        const location = document.getElementById('lf-loc-input').value;
        const details = document.getElementById('lf-details-input').value;
        const contact = document.getElementById('lf-contact-input').value;

        if (!title || !location) {
          window.App.showToast('Please fill title and location', 'error');
          return;
        }

        this.addLostFound({
          type,
          title,
          location,
          date: new Date().toISOString().split('T')[0],
          contactPerson: contact || window.THAPAR_DATA.userProfile.name,
          details: details || 'Please get in touch to collect.'
        });

        lfForm.reset();
        window.App.closeModal('modal-post-lostfound');
      });
    }
  }
};

window.MarketplaceModule = MarketplaceModule;
