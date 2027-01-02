/**
 * ThaparPulse - Cab Sharing & Travel Pooler
 * Handles rideshare listings, WhatsApp direct connections, and fare splitting
 */

const RideshareModule = {
  rides: [],
  currentFilter: 'all',
  femaleOnlyFilter: false,
  EXAMPLE_IDS: new Set(['ride-1', 'ride-2', 'ride-3', 'ride-4']),

  init() {
    this.loadState();
    this.render();
    this.bindEvents();
  },

  _escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  _isExampleRide(ride) {
    return Boolean(ride && (ride.isExample || this.EXAMPLE_IDS.has(ride.id)));
  },

  openPostFromExample(rideId) {
    const ride = this.rides.find(r => r.id === rideId);
    const fromEl = document.getElementById('ride-from-input');
    const toEl = document.getElementById('ride-to-input');
    const dateEl = document.getElementById('ride-date-input');
    const timeEl = document.getElementById('ride-time-input');
    const seatsEl = document.getElementById('ride-seats-input');
    const availEl = document.getElementById('ride-avail-seats-input');
    const fareEl = document.getElementById('ride-fare-input');
    const phoneEl = document.getElementById('ride-phone-input');
    const luggageEl = document.getElementById('ride-luggage-input');
    const femaleEl = document.getElementById('ride-female-only-input');
    const notesEl = document.getElementById('ride-notes-input');

    if (ride) {
      if (fromEl) fromEl.value = ride.fromLocation || 'Hostel J / Gate 1';
      if (toEl) toEl.value = ride.toLocation || '';
      if (dateEl) dateEl.value = new Date().toISOString().split('T')[0];
      if (timeEl) timeEl.value = ride.departureTime || '';
      if (seatsEl) seatsEl.value = ride.totalSeats || 4;
      if (availEl) availEl.value = ride.seatsAvailable || 2;
      if (fareEl) fareEl.value = ride.estimatedFareTotal || (ride.farePerHead ? ride.farePerHead * (ride.totalSeats || 4) : 700);
      if (phoneEl) phoneEl.value = '';
      if (luggageEl) luggageEl.value = ride.luggageAllowed || '';
      if (femaleEl) femaleEl.checked = Boolean(ride.femaleOnly);
      if (notesEl) notesEl.value = ride.notes || '';
    }

    if (window.App && typeof window.App.openModal === 'function') {
      window.App.openModal('modal-post-ride');
      window.App.showToast('Example loaded — update your details & WhatsApp number to post!', 'info');
    }
    setTimeout(() => { if (phoneEl) phoneEl.focus(); }, 220);
  },

  loadState() {
    const saved = localStorage.getItem('thapar_rideshare_listings');
    if (saved) {
      try {
        this.rides = JSON.parse(saved);
      } catch (e) {
        this.rides = [...window.THAPAR_DATA.rideshares];
      }
    } else {
      this.rides = [...window.THAPAR_DATA.rideshares];
    }
  },

  saveState() {
    localStorage.setItem('thapar_rideshare_listings', JSON.stringify(this.rides));
  },

  setFilter(filter) {
    this.currentFilter = filter;
    document.querySelectorAll('.ride-filter-pill').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.filter === filter);
    });
    this.render();
  },

  toggleFemaleOnly(active) {
    this.femaleOnlyFilter = active;
    this.render();
  },

  render() {
    const container = document.getElementById('rideshare-listings-grid');
    if (!container) return;

    let filtered = this.rides.filter(ride => {
      // Destination filter
      if (this.currentFilter !== 'all') {
        const destLower = String(ride.toLocation || '').toLowerCase();
        if (this.currentFilter === 'rajpura' && !destLower.includes('rajpura')) return false;
        if (this.currentFilter === 'chandigarh' && !destLower.includes('chandigarh') && !destLower.includes('elante') && !destLower.includes('airport')) return false;
        if (this.currentFilter === 'delhi' && !destLower.includes('delhi') && !destLower.includes('kashmere')) return false;
        if (this.currentFilter === 'patiala' && !destLower.includes('patiala')) return false;
      }

      // Female only filter
      if (this.femaleOnlyFilter && !ride.femaleOnly) {
        return false;
      }

      return true;
    });

    if (filtered.length === 0) {
      container.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 3rem; background: var(--bg-surface-elevated); border-radius: var(--radius-lg);">
          <p style="font-size: 1.1rem; color: var(--text-primary); margin-bottom: 0.5rem;">🚗 No cab pools found for this route</p>
          <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 1.25rem;">Be the first to post a cab pool and split the travel cost with fellow Thaparians!</p>
          <button class="header-action-btn primary" onclick="App.openModal('modal-post-ride')">+ Post a Cab Pool</button>
        </div>
      `;
      return;
    }

    const hasExamples = filtered.some(r => this._isExampleRide(r));
    const bannerHtml = hasExamples ? `
      <div class="tp-example-banner">
        <span>✨ Cards marked <strong>EXAMPLE</strong> are sample templates — click any example or <strong>+ Post a Cab Pool</strong> to post your own real ride.</span>
        <button type="button" class="tp-example-banner-cta" onclick="App.openModal('modal-post-ride')">+ Post a Cab Pool</button>
      </div>
    ` : '';

    container.innerHTML = bannerHtml + filtered.map(ride => {
      const isExample = this._isExampleRide(ride);
      const safeId = this._escapeHtml(ride.id).replace(/'/g, "\\'");
      const whatsappMsg = encodeURIComponent(
        `Hi ${ride.creatorName}, I saw your ThaparPulse ride listing from ${ride.fromLocation} to ${ride.toLocation} on ${ride.date} (${ride.departureTime}). Are seats still available?`
      );
      const whatsappUrl = `https://api.whatsapp.com/send?phone=+91${String(ride.creatorPhone || '').replace(/\D/g, '')}&text=${whatsappMsg}`;

      return `
        <div class="ride-card${isExample ? ' is-example-card' : ''}"${isExample ? ` role="button" tabindex="0" onclick="RideshareModule.openPostFromExample('${safeId}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();RideshareModule.openPostFromExample('${safeId}');}" title="Click to post a cab pool using this example"` : ''}>
          <div>
            ${isExample ? `
              <div class="tp-example-row">
                <span class="tp-example-badge">EXAMPLE</span>
                <span class="tp-example-hint">Click to post yours →</span>
              </div>
            ` : ''}
            <div class="ride-route-header">
              <div class="route-dest">
                <span>📍 ${this._escapeHtml(ride.fromLocation)}</span>
                <span class="arrow">➔</span>
                <span style="color: var(--text-primary);">${this._escapeHtml(ride.toLocation)}</span>
              </div>
              ${ride.femaleOnly ? '<span class="ride-tag-female">👩 Female Co-passengers Only</span>' : ''}
            </div>

            <div class="ride-details-list" style="margin-top: 1rem;">
              <div class="ride-detail-item">
                <span class="ride-detail-label">📅 Date</span>
                <span class="ride-detail-val">${this._escapeHtml(ride.date)}</span>
              </div>
              <div class="ride-detail-item">
                <span class="ride-detail-label">⏰ Departure</span>
                <span class="ride-detail-val">${this._escapeHtml(ride.departureTime)}</span>
              </div>
              <div class="ride-detail-item">
                <span class="ride-detail-label">💺 Open Seats</span>
                <span class="ride-detail-val" style="color: var(--safe-emerald); font-weight: 700;">${this._escapeHtml(ride.seatsAvailable)} of ${this._escapeHtml(ride.totalSeats)} left</span>
              </div>
              <div class="ride-detail-item">
                <span class="ride-detail-label">🧳 Luggage</span>
                <span class="ride-detail-val">${this._escapeHtml(ride.luggageAllowed)}</span>
              </div>
            </div>

            ${ride.notes ? `<p style="font-size: 0.8rem; color: var(--text-secondary); margin-top: 0.75rem; background: var(--bg-surface-elevated); padding: 0.5rem 0.75rem; border-radius: var(--radius-sm); border-left: 2px solid var(--tiet-crimson);">💬 "${this._escapeHtml(ride.notes)}"</p>` : ''}
          </div>

          <div class="ride-footer">
            <div class="fare-split-box">
              <span class="ride-detail-label">Approx Split / Seat</span>
              <span class="fare-amount">₹${this._escapeHtml(ride.farePerHead)}</span>
            </div>

            <div style="display: flex; gap: 0.5rem; align-items: center;">
              ${isExample
                ? `<button type="button" class="btn-post-example" onclick="event.stopPropagation(); RideshareModule.openPostFromExample('${safeId}')"><span>+</span> Post Ride</button>`
                : `<a href="${whatsappUrl}" target="_blank" rel="noopener noreferrer" class="btn-whatsapp-join" title="Chat on WhatsApp"><span>💬</span> Join Pool</a>`
              }
            </div>
          </div>
        </div>
      `;
    }).join('');
  },

  addRide(newRide) {
    this.rides.unshift({
      id: 'ride-' + Date.now(),
      isExample: false,
      ...newRide
    });
    this.saveState();
    this.render();
    window.App.showToast('Cab pool published to ThaparPulse community!', 'success');
  },

  bindEvents() {
    const postRideForm = document.getElementById('form-post-ride');
    if (postRideForm) {
      postRideForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fromLocation = document.getElementById('ride-from-input').value;
        const toLocation = document.getElementById('ride-to-input').value;
        const date = document.getElementById('ride-date-input').value;
        const departureTime = document.getElementById('ride-time-input').value;
        const totalSeats = parseInt(document.getElementById('ride-seats-input').value, 10) || 4;
        const seatsAvailable = parseInt(document.getElementById('ride-avail-seats-input').value, 10) || 2;
        const totalFare = parseInt(document.getElementById('ride-fare-input').value, 10) || 600;
        const phone = document.getElementById('ride-phone-input').value;
        const luggage = document.getElementById('ride-luggage-input').value;
        const femaleOnly = document.getElementById('ride-female-only-input').checked;
        const notes = document.getElementById('ride-notes-input').value;

        if (!toLocation || !date || !departureTime || !phone) {
          window.App.showToast('Please fill all required travel fields', 'error');
          return;
        }

        const farePerHead = Math.round(totalFare / totalSeats);

        this.addRide({
          creatorName: window.THAPAR_DATA.userProfile.name,
          creatorRoll: window.THAPAR_DATA.userProfile.rollNumber,
          creatorPhone: phone,
          fromLocation,
          toLocation,
          date,
          departureTime,
          totalSeats,
          seatsAvailable,
          estimatedFareTotal: totalFare,
          farePerHead,
          luggageAllowed: luggage || 'Medium Bag',
          femaleOnly,
          notes
        });

        postRideForm.reset();
        window.App.closeModal('modal-post-ride');
      });
    }
  }
};

window.RideshareModule = RideshareModule;
