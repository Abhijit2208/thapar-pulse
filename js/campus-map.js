/**
 * ThaparPulse - 3D TIET Patiala Campus Map & Google Maps-style Live Navigator
 * Interactive extruded 3D campus model, Dijkstra road routing, search autocomplete & HTML5 GPS tracking
 */

const CampusMapModule = {
  category: 'all',
  query: '',
  selectedId: 'map-lp',
  startMode: 'gate', // 'gps' | 'node:<id>' | 'gate'
  gmapsMode: 'place', // 'place' | 'satellite' | 'directions'
  _gmapsLastEmbedUrl: '',
  _lastGpsIframeLat: null,
  _lastGpsIframeLng: null,
  _permChecked: false,
  gpsState: {
    active: false,
    watching: false,
    watchId: null,
    onCampus: false,
    lat: null,
    lng: null,
    accuracy: null,
    x: null,
    y: null,
    distFromCampusKm: null,
    statusText: 'Tap 📍 to use real-time GPS'
  },
  camera: {
    yaw: -0.14,
    targetYaw: -0.14,
    pitch: 0.72,      // crisp isometric 3D angle showing full campus clearly
    targetPitch: 0.72,
    zoom: 1.0,
    targetZoom: 1.0,
    panX: 0,
    panY: 6,
    targetPanX: 0,
    targetPanY: 6,
    is3D: true
  },
  _rafId: null,
  _hitBoxes: [],
  _drag: null,
  _routeData: null,

  init() {
    this.populateStartSelect();
    this.bindUI();
    this.bindCanvasInteractions();
    this.computeRoute();
    this.renderInspector();
    this.renderEmbeddedGoogleMap();
    this.renderQuickList();
    this.startLoop();
  },

  onOpenView() {
    this.bindCanvasInteractions();
    this.renderInspector();
    this.renderEmbeddedGoogleMap();
    this.renderQuickList();
    this.kickLoop();

    // Auto-start live GPS stream if permission was already granted by the user
    if (!this._permChecked && navigator.permissions && typeof navigator.permissions.query === 'function') {
      this._permChecked = true;
      navigator.permissions.query({ name: 'geolocation' })
        .then((res) => {
          if (res && res.state === 'granted' && !this.gpsState.watching) {
            this.locateUser(false);
          }
        })
        .catch(() => { });
    }
  },

  getNodes() {
    return (window.THAPAR_DATA && window.THAPAR_DATA.campusMapNodes) || [];
  },

  getGeoBounds() {
    return (window.THAPAR_DATA && window.THAPAR_DATA.campusMapGeoBounds) || {
      north: 30.3580, south: 30.3502, west: 76.3586, east: 76.3738,
      centerLat: 30.3541, centerLng: 76.3662
    };
  },

  nodeToLatLng(node) {
    const b = this.getGeoBounds();
    const lat = b.north - (node.y / 100) * (b.north - b.south);
    const lng = b.west + (node.x / 100) * (b.east - b.west);
    return { lat, lng };
  },

  latLngToMapCoords(lat, lng) {
    const b = this.getGeoBounds();
    const x = ((lng - b.west) / (b.east - b.west)) * 100;
    const y = ((b.north - lat) / (b.north - b.south)) * 100;
    return { x, y };
  },

  haversineMeters(lat1, lng1, lat2, lng2) {
    const R = 6371000;
    const toRad = d => (d * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  },

  mapDistMeters(x1, y1, x2, y2) {
    // TIET Patiala campus dimensions: ~1500m E-W, ~870m N-S
    const dx = ((x2 - x1) / 100) * 1500;
    const dy = ((y2 - y1) / 100) * 870;
    return Math.hypot(dx, dy);
  },

  _esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  populateStartSelect() {
    const sel = document.getElementById('map-start-select');
    if (!sel) return;
    const nodes = this.getNodes();
    const priorityIds = ['map-gate1', 'map-cos', 'map-hostel-j', 'map-hostel-m', 'map-hostel-h', 'map-hostel-e', 'map-library', 'map-lp', 'map-csed', 'map-tan'];
    const ordered = [
      ...priorityIds.map(id => nodes.find(n => n.id === id)).filter(Boolean),
      ...nodes.filter(n => !priorityIds.includes(n.id))
    ];
    sel.innerHTML = `<option value="gps">📍 My Live Location (GPS)</option>` +
      ordered.map(n => `<option value="${this._esc(n.id)}">Start: ${this._esc(n.short)} — ${this._esc(n.name)}</option>`).join('');
    sel.value = (this.gpsState.onCampus && this.startMode === 'gps') ? 'gps' : (this.startMode === 'gps' ? 'gps' : 'map-gate1');
    if (this.startMode === 'gate') sel.value = 'map-gate1';
  },

  bindUI() {
    const searchInput = document.getElementById('map-search-input');
    const clearBtn = document.getElementById('map-search-clear');
    const dropdown = document.getElementById('map-search-dropdown');
    const startSel = document.getElementById('map-start-select');

    if (searchInput && !searchInput.dataset.bound3d) {
      searchInput.dataset.bound3d = '1';
      searchInput.addEventListener('input', () => {
        this.query = searchInput.value.trim().toLowerCase();
        if (clearBtn) clearBtn.style.display = this.query ? 'inline-flex' : 'none';
        this.renderSearchDropdown(this.query);
        this.renderQuickList();
      });
      searchInput.addEventListener('focus', () => {
        this.renderSearchDropdown(searchInput.value.trim().toLowerCase());
      });
      searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const matches = this.getFilteredNodes(searchInput.value.trim().toLowerCase());
          if (matches.length > 0) {
            this.goToBlock(matches[0].id);
            if (dropdown) dropdown.style.display = 'none';
          }
        } else if (e.key === 'Escape' && dropdown) {
          dropdown.style.display = 'none';
        }
      });
    }

    if (clearBtn && !clearBtn.dataset.bound3d) {
      clearBtn.dataset.bound3d = '1';
      clearBtn.addEventListener('click', () => {
        if (searchInput) searchInput.value = '';
        this.query = '';
        clearBtn.style.display = 'none';
        if (dropdown) dropdown.style.display = 'none';
        this.renderQuickList();
        if (searchInput) searchInput.focus();
      });
    }

    if (startSel && !startSel.dataset.bound3d) {
      startSel.dataset.bound3d = '1';
      startSel.addEventListener('change', () => {
        const val = startSel.value;
        if (val === 'gps') {
          this.startMode = 'gps';
          this.locateUser(true);
        } else {
          this.startMode = val;
          this.computeRoute();
          this.renderInspector();
          this.renderEmbeddedGoogleMap(true);
          this.kickLoop();
        }
      });
    }

    if (!this._docClickBound) {
      this._docClickBound = true;
      document.addEventListener('click', (e) => {
        if (!e.target.closest('.tp-gmaps-search-wrap') && dropdown) {
          dropdown.style.display = 'none';
        }
      });
    }
  },

  getFilteredNodes(queryStr = this.query) {
    const nodes = this.getNodes();
    const q = (queryStr || '').trim().toLowerCase();
    return nodes.filter(n => {
      if (!q && this.category !== 'all' && n.category !== this.category) return false;
      if (q) {
        const hay = `${n.name} ${n.short} ${n.aliases || ''} ${n.category} ${n.desc}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  },

  renderSearchDropdown(q) {
    const dropdown = document.getElementById('map-search-dropdown');
    if (!dropdown) return;
    const nodes = this.getFilteredNodes(q);
    if (!nodes.length) {
      dropdown.innerHTML = `<div class="tp-gmaps-dd-empty">No matching campus block found. Try <strong>LP</strong>, <strong>CSED</strong>, <strong>TAN</strong>, <strong>Library</strong>, <strong>J-Hostel</strong>, or <strong>COS</strong>.</div>`;
      dropdown.style.display = 'block';
      return;
    }

    const limit = q ? 8 : 6;
    const origin = this.getStartPoint();
    dropdown.innerHTML = nodes.slice(0, limit).map(n => {
      const m = Math.round(this.mapDistMeters(origin.x, origin.y, n.x, n.y));
      const mins = Math.max(1, Math.round(m / 78));
      return `
        <button type="button" class="tp-gmaps-dd-item" onclick="App.goToMapBlock('${this._esc(n.id)}')">
          <span class="tp-gmaps-dd-dot" style="background: ${n.color};"></span>
          <span class="tp-gmaps-dd-copy">
            <strong>${this._esc(n.short)}</strong>
            <span>${this._esc(n.name)} · ${this._esc(n.category)}</span>
          </span>
          <span class="tp-gmaps-dd-meta">${mins} min · Go ↗</span>
        </button>
      `;
    }).join('');
    dropdown.style.display = 'block';
  },

  goToBlock(nodeId) {
    const node = this.getNodes().find(n => n.id === nodeId);
    if (!node) return;
    this.selectedId = node.id;
    const searchInput = document.getElementById('map-search-input');
    const clearBtn = document.getElementById('map-search-clear');
    const dropdown = document.getElementById('map-search-dropdown');
    if (searchInput) searchInput.value = node.short;
    if (clearBtn) clearBtn.style.display = 'inline-flex';
    if (dropdown) dropdown.style.display = 'none';

    this.focusCameraOn(node.x, node.y, Math.max(this.camera.targetZoom, 1.38));
    this.computeRoute();
    this.renderInspector();
    this.renderEmbeddedGoogleMap(true);
    this.renderQuickList();
    this.kickLoop();
  },

  setCategory(cat) {
    this.category = cat;
    document.querySelectorAll('.map-cat-pill').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mapCat === cat);
    });
    this.renderQuickList();
    this.kickLoop();
  },

  selectNode(nodeId, panTo = true) {
    const node = this.getNodes().find(n => n.id === nodeId);
    if (!node) return;
    this.selectedId = node.id;
    if (panTo) {
      this.focusCameraOn(node.x, node.y, Math.max(this.camera.targetZoom, 1.2));
    }
    this.computeRoute();
    this.renderInspector();
    this.renderEmbeddedGoogleMap(true);
    this.renderQuickList();
    this.kickLoop();
  },

  focusCameraOn(xPct, yPct, zoomLevel = null) {
    const wx = (xPct - 50) * 11.2;
    const wy = (yPct - 50) * 6.5;
    const cosY = Math.cos(this.camera.targetYaw);
    const sinY = Math.sin(this.camera.targetYaw);
    const rx = wx * cosY - wy * sinY;
    const ry = wx * sinY + wy * cosY;
    const z = zoomLevel || this.camera.targetZoom;
    this.camera.targetZoom = Math.max(0.65, Math.min(3.0, z));
    this.camera.targetPanX = -rx * this.camera.targetZoom;
    this.camera.targetPanY = -ry * Math.cos(this.camera.targetPitch) * this.camera.targetZoom;
    this.kickLoop();
  },

  zoomBy(factor) {
    this.camera.targetZoom = Math.max(0.6, Math.min(3.1, this.camera.targetZoom * factor));
    this.kickLoop();
  },

  rotateBy(deg) {
    this.camera.targetYaw += (deg * Math.PI) / 180;
    this.kickLoop();
  },

  toggle3DMode() {
    this.camera.is3D = !this.camera.is3D;
    this.camera.targetPitch = this.camera.is3D ? 0.72 : 0.0;
    this.camera.targetYaw = this.camera.is3D ? -0.14 : 0.0;
    const btn = document.getElementById('btn-map-3d-toggle');
    if (btn) btn.textContent = this.camera.is3D ? '3D' : '2D';
    this.kickLoop();
  },

  resetView() {
    this.camera.targetYaw = this.camera.is3D ? -0.14 : 0.0;
    this.camera.targetPitch = this.camera.is3D ? 0.72 : 0.0;
    this.camera.targetZoom = 1.0;
    this.camera.targetPanX = 0;
    this.camera.targetPanY = 6;
    this.kickLoop();
  },

  locateUser(fromUserGesture = true) {
    const statusEl = document.getElementById('map-gps-status');
    const gpsBtn = document.getElementById('btn-map-gps');
    if (!navigator.geolocation) {
      this.gpsState.statusText = 'GPS unsupported in browser — using campus start';
      if (statusEl) statusEl.textContent = this.gpsState.statusText;
      if (window.App) window.App.showToast('Browser geolocation not supported.', 'error');
      return;
    }

    if (gpsBtn) gpsBtn.classList.add('is-locating');
    if (statusEl) statusEl.textContent = '📡 Acquiring live GPS fix...';

    const handlePosition = (pos, isManualTrigger) => {
      if (gpsBtn) gpsBtn.classList.remove('is-locating');
      const { latitude, longitude, accuracy } = pos.coords;
      const b = this.getGeoBounds();
      const coords = this.latLngToMapCoords(latitude, longitude);
      const distKm = this.haversineMeters(latitude, longitude, b.centerLat, b.centerLng) / 1000;
      const onCampus = coords.x >= -10 && coords.x <= 110 && coords.y >= -10 && coords.y <= 110;
      const wasActive = this.gpsState.active;

      this.gpsState.active = true;
      this.gpsState.lat = latitude;
      this.gpsState.lng = longitude;
      this.gpsState.accuracy = Math.round(accuracy || 25);
      this.gpsState.onCampus = onCampus;
      this.gpsState.distFromCampusKm = distKm;

      if (onCampus) {
        this.gpsState.x = Math.max(2, Math.min(98, coords.x));
        this.gpsState.y = Math.max(2, Math.min(98, coords.y));
        const nearest = this.findNearestBlock(this.gpsState.x, this.gpsState.y);
        this.gpsState.statusText = `● LIVE GPS (${latitude.toFixed(4)}°N, ${longitude.toFixed(4)}°E) · Near ${nearest ? nearest.short : 'TIET'} (±${this.gpsState.accuracy}m)`;
        this.startMode = 'gps';
        const startSel = document.getElementById('map-start-select');
        if (startSel) startSel.value = 'gps';
        if (isManualTrigger || !wasActive) {
          this.focusCameraOn(this.gpsState.x, this.gpsState.y, Math.max(1.35, this.camera.targetZoom));
          if (fromUserGesture && window.App) {
            window.App.showToast(`📍 Live GPS centered near ${nearest ? nearest.short : 'TIET'} (±${this.gpsState.accuracy}m)`, 'success');
          }
        }
      } else {
        this.gpsState.x = null;
        this.gpsState.y = null;
        this.gpsState.statusText = `● LIVE GPS (${latitude.toFixed(4)}°N, ${longitude.toFixed(4)}°E) · ${distKm.toFixed(1)} km from TIET`;
        if (this.startMode === 'gps') this.startMode = 'map-gate1';
        const startSel = document.getElementById('map-start-select');
        if (startSel && this.startMode !== 'gps') startSel.value = this.startMode;
        if (isManualTrigger && window.App) {
          window.App.showToast(`Live GPS active (${distKm.toFixed(1)} km from TIET). Mini Google Maps shows route from your GPS!`, 'info');
        }
      }

      if (isManualTrigger) {
        this.gmapsMode = 'directions';
      }

      if (statusEl) statusEl.textContent = this.gpsState.statusText;
      this.computeRoute();
      this.renderInspector();

      const movedEnough = this._lastGpsIframeLat === null ||
        Math.hypot(latitude - this._lastGpsIframeLat, longitude - this._lastGpsIframeLng) > 0.00018;
      if (isManualTrigger || !wasActive || movedEnough) {
        this._lastGpsIframeLat = latitude;
        this._lastGpsIframeLng = longitude;
        this.renderEmbeddedGoogleMap(isManualTrigger);
      }
      this.kickLoop();
    };

    const onError = (err) => {
      if (gpsBtn) gpsBtn.classList.remove('is-locating');
      const reason = err && err.code === 1
        ? 'Location permission denied — pick a Start block'
        : 'GPS signal unavailable — pick a Start block';
      this.gpsState.statusText = reason;
      if (statusEl) statusEl.textContent = reason;
      if (this.startMode === 'gps') {
        this.startMode = 'map-gate1';
        const startSel = document.getElementById('map-start-select');
        if (startSel) startSel.value = 'map-gate1';
      }
      if (fromUserGesture && window.App) window.App.showToast(reason, 'info');
      this.computeRoute();
      this.renderInspector();
    };

    navigator.geolocation.getCurrentPosition(
      (pos) => handlePosition(pos, fromUserGesture),
      onError,
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    );

    if (!this.gpsState.watching) {
      this.gpsState.watching = true;
      this.gpsState.watchId = navigator.geolocation.watchPosition(
        (pos) => handlePosition(pos, false),
        () => {},
        { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 }
      );
    }
  },

  findNearestBlock(x, y) {
    const nodes = this.getNodes();
    let best = null;
    let bestD = Infinity;
    nodes.forEach(n => {
      const d = Math.hypot(n.x - x, n.y - y);
      if (d < bestD) { bestD = d; best = n; }
    });
    return best;
  },

  findNearestRoadNode(x, y) {
    const rNodes = (window.THAPAR_DATA && window.THAPAR_DATA.campusRoadNodes) || [];
    let best = rNodes[0] || null;
    let bestD = Infinity;
    rNodes.forEach(r => {
      const d = Math.hypot(r.x - x, r.y - y);
      if (d < bestD) { bestD = d; best = r; }
    });
    return best;
  },

  getStartPoint() {
    const nodes = this.getNodes();
    if (this.startMode === 'gps' && this.gpsState.onCampus && this.gpsState.x !== null) {
      const r = this.findNearestRoadNode(this.gpsState.x, this.gpsState.y);
      return {
        label: 'Your GPS Location',
        x: this.gpsState.x,
        y: this.gpsState.y,
        roadNode: r ? r.id : 'r-parking',
        isGps: true
      };
    }
    const id = this.startMode === 'gate' || this.startMode === 'gps' ? 'map-gate1' : this.startMode;
    const node = nodes.find(n => n.id === id) || nodes.find(n => n.id === 'map-gate1') || nodes[0];
    return {
      label: node ? node.short : 'Main Gate',
      id: node ? node.id : 'map-gate1',
      x: node ? node.x : 86,
      y: node ? node.y : 90,
      roadNode: node ? node.roadNode : 'r-parking',
      isGps: false
    };
  },

  computeRoute() {
    const nodes = this.getNodes();
    const rNodes = (window.THAPAR_DATA && window.THAPAR_DATA.campusRoadNodes) || [];
    const rEdges = (window.THAPAR_DATA && window.THAPAR_DATA.campusRoadEdges) || [];
    const dest = nodes.find(n => n.id === this.selectedId) || nodes[0];
    if (!dest) {
      this._routeData = null;
      return;
    }

    const start = this.getStartPoint();
    if (start.id && start.id === dest.id) {
      this._routeData = {
        start,
        dest,
        points: [{ x: start.x, y: start.y }],
        distanceM: 0,
        walkMins: 0,
        cycleMins: 0,
        steps: [`You are already at ${dest.name}.`]
      };
      this.updateRouteBanner();
      return;
    }

    const roadById = new Map(rNodes.map(r => [r.id, r]));
    const adj = new Map(rNodes.map(r => [r.id, []]));
    rEdges.forEach(([a, b]) => {
      const ra = roadById.get(a);
      const rb = roadById.get(b);
      if (!ra || !rb) return;
      const w = this.mapDistMeters(ra.x, ra.y, rb.x, rb.y);
      adj.get(a).push({ id: b, w });
      adj.get(b).push({ id: a, w });
    });

    const startR = roadById.get(start.roadNode) ? start.roadNode : (this.findNearestRoadNode(start.x, start.y)?.id);
    const destR = roadById.get(dest.roadNode) ? dest.roadNode : (this.findNearestRoadNode(dest.x, dest.y)?.id);

    // Dijkstra shortest path over campus road intersections
    const dist = new Map();
    const prev = new Map();
    const unvisited = new Set(rNodes.map(r => r.id));
    rNodes.forEach(r => dist.set(r.id, Infinity));
    if (startR) dist.set(startR, 0);

    while (unvisited.size) {
      let u = null;
      let minD = Infinity;
      unvisited.forEach(id => {
        const d = dist.get(id);
        if (d < minD) { minD = d; u = id; }
      });
      if (!u || minD === Infinity || u === destR) break;
      unvisited.delete(u);
      (adj.get(u) || []).forEach(({ id: v, w }) => {
        if (!unvisited.has(v)) return;
        const alt = minD + w;
        if (alt < dist.get(v)) {
          dist.set(v, alt);
          prev.set(v, u);
        }
      });
    }

    const roadPathIds = [];
    let cur = destR;
    while (cur) {
      roadPathIds.unshift(cur);
      if (cur === startR) break;
      cur = prev.get(cur);
    }

    const points = [{ x: start.x, y: start.y }];
    roadPathIds.forEach(id => {
      const r = roadById.get(id);
      if (r) points.push({ x: r.x, y: r.y, label: r.label });
    });
    points.push({ x: dest.x, y: dest.y });

    let totalM = 0;
    for (let i = 1; i < points.length; i++) {
      totalM += this.mapDistMeters(points[i - 1].x, points[i - 1].y, points[i].x, points[i].y);
    }
    const distanceM = Math.max(20, Math.round(totalM));
    const walkMins = Math.max(1, Math.round(distanceM / 78));
    const cycleMins = Math.max(1, Math.round(distanceM / 220));

    const steps = [`Start at ${start.label}`];
    roadPathIds.forEach((id, idx) => {
      const r = roadById.get(id);
      if (!r) return;
      if (idx === 0 || idx === roadPathIds.length - 1 || idx % 2 === 1) {
        steps.push(`Head along ${r.label}`);
      }
    });
    steps.push(`Arrive at ${dest.name}`);

    this._routeData = { start, dest, points, distanceM, walkMins, cycleMins, steps };
    this.updateRouteBanner();
  },

  updateRouteBanner() {
    const banner = document.getElementById('map-route-banner');
    if (!banner) return;
    const rd = this._routeData;
    if (!rd) {
      banner.style.display = 'none';
      return;
    }
    banner.style.display = 'flex';
    banner.innerHTML = `
      <div class="tp-gmaps-route-badge">
        <span class="tp-gmaps-route-pill">${rd.walkMins} min</span>
        <div>
          <strong>${this._esc(rd.start.label)} → ${this._esc(rd.dest.short)}</strong>
          <span>${rd.distanceM} m · 🚲 ${rd.cycleMins} min · Via Campus Roads</span>
        </div>
      </div>
      <button type="button" class="tp-gmaps-recenter-btn" onclick="App.focusRouteView()">Fit Route</button>
    `;
  },

  focusRouteView() {
    if (!this._routeData) return;
    const { start, dest } = this._routeData;
    const midX = (start.x + dest.x) * 0.5;
    const midY = (start.y + dest.y) * 0.5;
    const span = Math.max(Math.abs(start.x - dest.x), Math.abs(start.y - dest.y));
    const z = span > 50 ? 0.95 : (span > 25 ? 1.25 : 1.55);
    this.focusCameraOn(midX, midY, z);
  },

  renderQuickList() {
    const quickList = document.getElementById('map-quick-list');
    if (!quickList) return;
    const filtered = this.getFilteredNodes();
    quickList.innerHTML = filtered.map(n => `
      <button type="button" class="tp-map-chip ${n.id === this.selectedId ? 'active' : ''}"
        onclick="App.goToMapBlock('${this._esc(n.id)}')">
        <span class="tp-map-chip-dot" style="background: ${n.color};"></span>
        <span>${this._esc(n.short)}</span>
      </button>
    `).join('');
  },

  setGoogleMapsMode(mode, focusMini = false) {
    this.gmapsMode = mode || 'place';
    document.querySelectorAll('.tp-gmaps-mini-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.gmapsMode === this.gmapsMode);
    });
    this.renderEmbeddedGoogleMap(true);
    if (focusMini) {
      const miniCard = document.getElementById('map-gmaps-mini-card');
      if (miniCard) {
        miniCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        miniCard.classList.remove('is-pulse-focus');
        void miniCard.offsetWidth;
        miniCard.classList.add('is-pulse-focus');
      }
    }
  },

  buildGoogleMapsEmbedAndLink(activeNode) {
    const destQuery = `${activeNode.name}, Thapar Institute of Engineering and Technology, Patiala`;
    const geo = this.nodeToLatLng(activeNode);
    const hasLiveGps = !!(this.gpsState.active && this.gpsState.lat !== null && this.gpsState.lng !== null);
    const startPt = this.getStartPoint();
    const startQuery = hasLiveGps
      ? `${this.gpsState.lat.toFixed(6)},${this.gpsState.lng.toFixed(6)}`
      : `${startPt.label}, Thapar Institute of Engineering and Technology, Patiala`;

    let embedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(destQuery)}&z=17&output=embed`;
    if (this.gmapsMode === 'satellite') {
      embedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(destQuery)}&t=k&z=17&output=embed`;
    } else if (this.gmapsMode === 'directions') {
      embedUrl = `https://maps.google.com/maps?saddr=${encodeURIComponent(startQuery)}&daddr=${encodeURIComponent(destQuery)}&dirflg=w&output=embed`;
    }

    const externalUrl = hasLiveGps
      ? `https://www.google.com/maps/dir/?api=1&origin=${this.gpsState.lat.toFixed(6)},${this.gpsState.lng.toFixed(6)}&destination=${encodeURIComponent(destQuery)}&travelmode=walking`
      : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destQuery)}&travelmode=walking`;

    return { embedUrl, externalUrl, geo, hasLiveGps, destQuery };
  },

  renderEmbeddedGoogleMap(forceRefresh = false) {
    const iframe = document.getElementById('map-gmaps-iframe');
    const extLink = document.getElementById('map-gmaps-ext-link');
    const badgeEl = document.getElementById('map-gmaps-mini-subtitle');
    if (!iframe) return;

    const nodes = this.getNodes();
    const activeNode = nodes.find(n => n.id === this.selectedId) || nodes[0];
    if (!activeNode) return;

    document.querySelectorAll('.tp-gmaps-mini-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.gmapsMode === this.gmapsMode);
    });

    const { embedUrl, externalUrl, hasLiveGps } = this.buildGoogleMapsEmbedAndLink(activeNode);
    if (extLink) extLink.href = externalUrl;
    if (badgeEl) {
      badgeEl.textContent = this.gmapsMode === 'directions'
        ? (hasLiveGps ? `Live GPS → ${activeNode.short}` : `${this.getStartPoint().label} → ${activeNode.short}`)
        : `${activeNode.short} · TIET Patiala`;
    }

    if (forceRefresh || this._gmapsLastEmbedUrl !== embedUrl) {
      if (this._gmapsLastEmbedUrl !== embedUrl) {
        this._gmapsLastEmbedUrl = embedUrl;
        iframe.src = embedUrl;
      }
    }
  },

  renderInspector() {
    const detailCard = document.getElementById('map-inspector-card');
    if (!detailCard) return;
    const nodes = this.getNodes();
    const activeNode = nodes.find(n => n.id === this.selectedId) || nodes[0];
    if (!activeNode) return;

    const rd = this._routeData;
    const { geo, hasLiveGps } = this.buildGoogleMapsEmbedAndLink(activeNode);
    const stepsHtml = rd && rd.steps
      ? rd.steps.map((s, idx) => `<li><span class="tp-step-idx">${idx + 1}</span><span>${this._esc(s)}</span></li>`).join('')
      : '';

    detailCard.innerHTML = `
      <div class="tp-map-inspector-top">
        <span class="font-mono-label" style="color: ${activeNode.color};">● ${this._esc(activeNode.category.toUpperCase())}</span>
        <span class="font-mono-label" style="opacity: 0.72;">${geo.lat.toFixed(4)}°N, ${geo.lng.toFixed(4)}°E</span>
      </div>
      <h3 class="tp-map-inspector-title">${this._esc(activeNode.name)}</h3>
      <p class="tp-map-inspector-desc">${this._esc(activeNode.desc)}</p>

      <div class="tp-map-metrics">
        <div class="tp-map-metric">
          <span class="tp-map-m-label">LIVE ROUTE</span>
          <strong class="tp-map-m-val" style="color: #4285F4;">${rd ? `${rd.walkMins} min (${rd.distanceM}m)` : activeNode.walkFromGate1}</strong>
        </div>
        <div class="tp-map-metric">
          <span class="tp-map-m-label">${hasLiveGps ? 'YOUR GPS' : 'FROM COS'}</span>
          <strong class="tp-map-m-val">${hasLiveGps ? `±${this.gpsState.accuracy}m Live` : this._esc(activeNode.walkFromCos)}</strong>
        </div>
        <div class="tp-map-metric">
          <span class="tp-map-m-label">TIMINGS</span>
          <strong class="tp-map-m-val">${this._esc(activeNode.timings)}</strong>
        </div>
      </div>

      ${stepsHtml ? `
        <div class="tp-gmaps-steps-box">
          <span class="font-mono-label" style="font-size: 0.65rem; color: var(--muted);">CAMPUS DIRECTIONS</span>
          <ol class="tp-gmaps-steps-list">${stepsHtml}</ol>
        </div>
      ` : ''}

      <div class="tp-map-actions">
        <button type="button" class="gdg-cta-primary" style="padding: 0.55rem 0.95rem; font-size: 0.8rem;" onclick="App.locateMapUser()" data-cursor="link">
          📍 Use Live GPS
        </button>
        <button type="button" class="gdg-cta-secondary" style="padding: 0.5rem 0.85rem; font-size: 0.78rem;" onclick="CampusMapModule.setGoogleMapsMode('directions', true)" data-cursor="link">
          🗺️ Route in Google Maps ↓
        </button>
        <button type="button" class="gdg-cta-secondary" style="padding: 0.5rem 0.85rem; font-size: 0.78rem;" onclick="App.openView('timetable')" data-cursor="link">
          Timetable ↗
        </button>
      </div>
    `;
  },

  bindCanvasInteractions() {
    const canvas = document.getElementById('campus-3d-canvas');
    if (!canvas || canvas.dataset.bound3d) return;
    canvas.dataset.bound3d = '1';

    if (!this._resizeBound) {
      this._resizeBound = true;
      window.addEventListener('resize', () => this.kickLoop());
    }

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      const orbitMode = e.button === 2 || e.shiftKey || e.altKey;
      this._drag = {
        id: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        moved: 0,
        orbitMode
      };
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!this._drag || this._drag.id !== e.pointerId) {
        const rect = canvas.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const hit = this._hitBoxes.some(hb => px >= hb.minX && px <= hb.maxX && py >= hb.minY && py <= hb.maxY);
        canvas.style.cursor = hit ? 'pointer' : 'grab';
        return;
      }
      const dx = e.clientX - this._drag.lastX;
      const dy = e.clientY - this._drag.lastY;
      this._drag.lastX = e.clientX;
      this._drag.lastY = e.clientY;
      this._drag.moved += Math.hypot(dx, dy);

      if (this._drag.orbitMode) {
        this.camera.targetYaw += dx * 0.008;
        this.camera.targetPitch = Math.max(0.0, Math.min(1.15, this.camera.targetPitch + dy * 0.006));
        this.camera.is3D = this.camera.targetPitch > 0.12;
        const btn = document.getElementById('btn-map-3d-toggle');
        if (btn) btn.textContent = this.camera.is3D ? '3D' : '2D';
      } else {
        this.camera.targetPanX = Math.max(-720, Math.min(720, this.camera.targetPanX + dx));
        this.camera.targetPanY = Math.max(-480, Math.min(480, this.camera.targetPanY + dy));
      }
      this.kickLoop();
    });

    const endPointer = (e) => {
      if (!this._drag || this._drag.id !== e.pointerId) return;
      const wasClick = this._drag.moved < 7 && !this._drag.orbitMode;
      this._drag = null;
      if (wasClick) {
        const rect = canvas.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        this.handleCanvasClick(px, py);
      }
    };

    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      this.zoomBy(factor);
    }, { passive: false });
  },

  handleCanvasClick(px, py) {
    // Check projected 3D hit boxes from front to back
    for (let i = this._hitBoxes.length - 1; i >= 0; i--) {
      const hb = this._hitBoxes[i];
      if (px >= hb.minX && px <= hb.maxX && py >= hb.minY && py <= hb.maxY) {
        this.selectNode(hb.id, false);
        return;
      }
    }
  },

  kickLoop() {
    if (!this._rafId) {
      this.startLoop();
    }
  },

  startLoop() {
    const step = () => {
      this._rafId = null;
      const canvas = document.getElementById('campus-3d-canvas');
      if (!canvas) return;

      const tab = document.getElementById('tab-map');
      const visible = tab && tab.classList.contains('is-active-view');
      if (!visible) return;

      const cam = this.camera;
      cam.yaw += (cam.targetYaw - cam.yaw) * 0.16;
      cam.pitch += (cam.targetPitch - cam.pitch) * 0.16;
      cam.zoom += (cam.targetZoom - cam.zoom) * 0.16;
      cam.panX += (cam.targetPanX - cam.panX) * 0.18;
      cam.panY += (cam.targetPanY - cam.panY) * 0.18;

      this.draw3DScene(canvas);
      this._rafId = requestAnimationFrame(step);
    };
    this._rafId = requestAnimationFrame(step);
  },

  _shadeHex(hex, factor) {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return hex;
    const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
    const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
    const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
    return `rgb(${r}, ${g}, ${b})`;
  },

  _project(xPct, yPct, zHeight, W, H) {
    const cam = this.camera;
    const scaleBase = Math.min(W / 1180, H / 660) * cam.zoom;
    const wx = (xPct - 50) * 11.2;
    const wy = (yPct - 50) * 6.5;
    const cosY = Math.cos(cam.yaw);
    const sinY = Math.sin(cam.yaw);
    const rx = wx * cosY - wy * sinY;
    const ry = wx * sinY + wy * cosY;
    const pitchCos = Math.cos(cam.pitch);
    const pitchSin = Math.sin(cam.pitch);
    const sx = W * 0.5 + cam.panX + rx * scaleBase;
    const sy = H * 0.52 + cam.panY + ry * pitchCos * scaleBase - zHeight * pitchSin * scaleBase;
    return { x: sx, y: sy, depth: ry, scale: scaleBase };
  },

  _drawPoly(ctx, pts, fill, stroke = null, lineW = 1) {
    if (!pts.length) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineW;
      ctx.stroke();
    }
  },

  _drawExtrudedPrism(ctx, footprintPct, hPx, topCol, sideBaseCol, W, H, outlineCol = null, shadow = true) {
    const basePts = footprintPct.map(([x, y]) => this._project(x, y, 0, W, H));
    const topPts = footprintPct.map(([x, y]) => this._project(x, y, hPx, W, H));

    if (shadow && hPx > 2) {
      const shPts = footprintPct.map(([x, y]) => this._project(x + hPx * 0.055, y + hPx * 0.055, 0, W, H));
      this._drawPoly(ctx, shPts, 'rgba(6, 15, 12, 0.24)');
    }

    // Determine polygon winding in screen space so visible walls work at any 360° yaw angle
    let area2 = 0;
    for (let i = 0; i < basePts.length; i++) {
      const a = basePts[i];
      const b = basePts[(i + 1) % basePts.length];
      area2 += (b.x - a.x) * (b.y + a.y);
    }
    const cw = area2 > 0;

    for (let i = 0; i < basePts.length; i++) {
      const j = (i + 1) % basePts.length;
      const a = basePts[i];
      const b = basePts[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      // Outward screen normal Y component (visible if facing toward viewer = +Y on screen)
      const outY = cw ? -dx : dx;
      if (outY > 0.2 || this.camera.pitch < 0.05) {
        const len = Math.max(1, Math.hypot(dx, dy));
        const outX = (cw ? dy : -dy) / len;
        const sunDot = outX * -0.6 + (outY / len) * 0.7;
        const shade = Math.max(0.55, Math.min(0.95, 0.72 + sunDot * 0.18));
        this._drawPoly(ctx, [a, b, topPts[j], topPts[i]], this._shadeHex(sideBaseCol, shade), 'rgba(0,0,0,0.14)', 0.7);
      }
    }

    this._drawPoly(ctx, topPts, topCol, outlineCol || this._shadeHex(topCol, 0.8), outlineCol ? 2 : 0.9);
    return { basePts, topPts };
  },

  _ellipseFootprint(cx, cy, rx, ry, segs = 20) {
    const pts = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
    }
    return pts;
  },

  _rectFootprint(cx, cy, w, d) {
    return [
      [cx - w * 0.5, cy - d * 0.5],
      [cx + w * 0.5, cy - d * 0.5],
      [cx + w * 0.5, cy + d * 0.5],
      [cx - w * 0.5, cy + d * 0.5]
    ];
  },

  _rotatedRect(cx, cy, w, d, deg) {
    const r = (deg * Math.PI) / 180;
    const cos = Math.cos(r);
    const sin = Math.sin(r);
    const hw = w * 0.5;
    const hd = d * 0.5;
    return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([dx, dy]) => [
      cx + dx * cos - dy * sin,
      cy + dx * sin + dy * cos
    ]);
  },

  draw3DScene(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = canvas.clientWidth || 760;
    const H = canvas.clientHeight || 560;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const nowSec = performance.now() * 0.001;

    // 1. Ambient Backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    if (isLight) {
      bgGrad.addColorStop(0, '#dde7ef');
      bgGrad.addColorStop(1, '#edf2f7');
    } else {
      bgGrad.addColorStop(0, '#070b11');
      bgGrad.addColorStop(1, '#0e1622');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const P = (x, y, z = 0) => this._project(x, y, z, W, H);
    const roadCol = isLight ? '#faf5d7' : '#354152';
    const roadEdge = isLight ? '#d8cf9e' : '#4a5a70';
    const grassMain = isLight ? '#4fd196' : '#1b4f3a';
    const grassDark = isLight ? '#38b56c' : '#15422e';
    const grassSide = isLight ? '#2a8f5e' : '#0d281d';
    const staffTop = isLight ? '#f4b566' : '#c9883a';
    const staffSide = isLight ? '#d19245' : '#946125';

    // 2. Outer City Street Context (West Residential Grid + East Parking + Highways)
    const westApron = [[0.2, 2.0], [5.2, 2.0], [5.2, 98.5], [0.2, 98.5]].map(([x, y]) => P(x, y, -1));
    this._drawPoly(ctx, westApron, isLight ? '#ece8dc' : '#161d28');
    ctx.strokeStyle = isLight ? '#f9f4cd' : '#263040';
    ctx.lineWidth = Math.max(2, 3.6 * this.camera.zoom);
    [[[0.4, 24], [4.8, 22]], [[0.4, 34], [4.8, 37]], [[0.4, 48], [4.8, 50]], [[0.4, 62], [4.8, 60]], [[0.4, 78], [4.8, 76]], [[2.4, 4], [2.4, 96]]].forEach(([a, b]) => {
      const pa = P(a[0], a[1], -0.4);
      const pb = P(b[0], b[1], -0.4);
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    });

    // East outer parking bay across Bhadson Road
    const eastLot = [[94.5, 22], [99.6, 22], [99.6, 46], [94.5, 46]].map(([x, y]) => P(x, y, -0.5));
    this._drawPoly(ctx, eastLot, isLight ? '#d9dde2' : '#1c2430', isLight ? '#b4bcc6' : '#323f52', 1);

    // Bhadson Road (East Dual Highway) + South & North Perimeter Roads
    this._drawPoly(ctx, [[90.5, 0], [96.8, 0], [94.5, 99.5], [88.5, 99.5]].map(([x, y]) => P(x, y, 0)), roadCol, roadEdge, 0.8);
    this._drawPoly(ctx, [[0, 96.2], [99.5, 96.2], [99.5, 99.6], [0, 99.6]].map(([x, y]) => P(x, y, 0)), roadCol, roadEdge, 0.8);
    this._drawPoly(ctx, [[4.5, 0.8], [96.5, 0.8], [96.5, 2.8], [4.5, 2.8]].map(([x, y]) => P(x, y, 0)), roadCol, roadEdge, 0.6);

    // East Highway directional arrows
    ctx.strokeStyle = isLight ? 'rgba(60,65,50,0.45)' : 'rgba(220,230,245,0.38)';
    ctx.lineWidth = Math.max(1.2, 1.5 * this.camera.zoom);
    [18, 36, 54, 72, 86].forEach(ry => {
      const a = P(92.4, ry + 2.2, 0.5);
      const b = P(92.6, ry - 2.2, 0.5);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - Math.cos(ang - 0.55) * 4.5, b.y - Math.sin(ang - 0.55) * 4.5);
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - Math.cos(ang + 0.55) * 4.5, b.y - Math.sin(ang + 0.55) * 4.5);
      ctx.stroke();
    });

    // 3. Extruded Campus Ground Slab
    const campusSlab = [[4.8, 2.4], [93.2, 2.4], [91.2, 97.6], [4.8, 97.6]];
    this._drawExtrudedPrism(ctx, campusSlab, 4, grassMain, grassSide, W, H, isLight ? '#32a86e' : '#25664b', false);

    // Upper-west white compound pad
    this._drawPoly(ctx, this._rectFootprint(10.5, 7.6, 3.0, 7.5).map(([x, y]) => P(x, y, 4.3)), isLight ? '#e9e4ee' : '#2a2f3d', isLight ? '#c5bed0' : '#40485e', 0.8);

    // 4. All Sports Fields, Grounds, Lawns & Nirvana Park
    // NW Playing Field
    this._drawPoly(ctx, this._rectFootprint(22.0, 24.8, 17.5, 16.5).map(([x, y]) => P(x, y, 4.3)), isLight ? '#39b86c' : '#1e5c3b', 'rgba(255,255,255,0.16)', 1);

    // Cricket Field (large circular turf + central pitch)
    this._drawPoly(ctx, this._ellipseFootprint(35.0, 26.5, 6.2, 9.4, 28).map(([x, y]) => P(x, y, 4.4)), isLight ? '#46c878' : '#226541', 'rgba(255,255,255,0.22)', 1.2);
    this._drawPoly(ctx, this._rectFootprint(35.0, 26.5, 0.9, 3.0).map(([x, y]) => P(x, y, 4.6)), isLight ? '#e5d495' : '#786c45');

    // Ground & bright lime Fete Area
    this._drawPoly(ctx, this._rectFootprint(31.8, 50.5, 5.7, 11.4).map(([x, y]) => P(x, y, 4.4)), isLight ? '#3cc169' : '#1e5e38', 'rgba(255,255,255,0.2)', 1);
    this._drawPoly(ctx, this._rectFootprint(37.5, 50.5, 5.6, 11.4).map(([x, y]) => P(x, y, 4.4)), isLight ? '#74e050' : '#2f7234', 'rgba(255,255,255,0.24)', 1);

    // 3 Tennis Courts along Tennis Court Avenue
    [34.5, 38.8, 43.0].forEach(ty => {
      this._drawPoly(ctx, this._rectFootprint(39.8, ty, 2.7, 3.2).map(([x, y]) => P(x, y, 4.6)), isLight ? '#33be98' : '#1b6153', 'rgba(255,255,255,0.34)', 0.9);
    });

    // Sports Complex turquoise courts + blue swimming pool
    this._drawPoly(ctx, this._rectFootprint(45.8, 38.0, 4.8, 6.2).map(([x, y]) => P(x, y, 4.6)), isLight ? '#33c0a5' : '#1a5f58', 'rgba(255,255,255,0.32)', 0.9);
    this._drawPoly(ctx, this._rectFootprint(47.2, 47.0, 3.0, 4.8).map(([x, y]) => P(x, y, 4.7)), isLight ? '#48c3f2' : '#1c6d99', '#a5e4ff', 1);
    this._drawPoly(ctx, this._rectFootprint(44.2, 48.0, 2.4, 5.5).map(([x, y]) => P(x, y, 4.6)), isLight ? '#33c0a5' : '#1a5f58', 'rgba(255,255,255,0.28)', 0.8);

    // Synthetic Athletics Track (crimson outer oval + white lane line + green infield)
    this._drawPoly(ctx, this._ellipseFootprint(19.2, 46.2, 3.9, 10.6, 28).map(([x, y]) => P(x, y, 4.6)), '#de3f5e', '#f7c6cf', 1.1);
    this._drawPoly(ctx, this._ellipseFootprint(19.2, 46.2, 3.1, 8.6, 24).map(([x, y]) => P(x, y, 4.75)), null, 'rgba(255,255,255,0.45)', 0.8);
    this._drawPoly(ctx, this._ellipseFootprint(19.2, 46.2, 2.1, 6.2, 22).map(([x, y]) => P(x, y, 4.85)), isLight ? '#46cf79' : '#1d5939');

    // Nirvana Park organic shape + curved tan walkways + duck pond
    const nirvanaPoly = [[43.2, 63.2], [54.5, 62.6], [60.2, 69.0], [60.4, 79.8], [55.2, 84.0], [43.2, 82.8]].map(([x, y]) => P(x, y, 4.4));
    this._drawPoly(ctx, nirvanaPoly, grassDark, isLight ? '#2a8f54' : '#28724e', 1.1);
    // Curved walking trail inside Nirvana Park
    ctx.save();
    ctx.strokeStyle = isLight ? '#e9d3ad' : '#574e40';
    ctx.lineWidth = Math.max(1.8, 2.6 * this.camera.zoom);
    ctx.beginPath();
    [[44.2, 66.0], [48.5, 64.2], [52.8, 67.2], [55.4, 74.0], [52.2, 81.2], [47.2, 80.5], [44.2, 74.2], [44.2, 66.0]].forEach(([tx, ty], i) => {
      const pt = P(tx, ty, 4.7);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();
    ctx.restore();
    // Winding blue duck pond
    const pondPoly = [[48.6, 73.8], [51.2, 72.8], [52.6, 76.2], [51.4, 80.0], [48.8, 79.2], [49.4, 76.4]].map(([x, y]) => P(x, y, 4.85));
    this._drawPoly(ctx, pondPoly, isLight ? '#64ccf7' : '#2277a8', '#b5ecff', 1);

    // SBOP Lawns
    this._drawPoly(ctx, this._rectFootprint(70.6, 90.0, 5.0, 9.6).map(([x, y]) => P(x, y, 4.4)), isLight ? '#3cc46d' : '#1d5a3b', 'rgba(255,255,255,0.16)', 0.9);

    // Diagonal Main Parking Strip with lane stripes
    const parkPoly = this._rotatedRect(85.8, 87.2, 3.2, 8.6, 16);
    this._drawPoly(ctx, parkPoly.map(([x, y]) => P(x, y, 4.6)), isLight ? '#f4f6f8' : '#2e3846', isLight ? '#aeb7c2' : '#586980', 1);
    ctx.strokeStyle = isLight ? 'rgba(60,70,85,0.28)' : 'rgba(220,230,245,0.25)';
    ctx.lineWidth = 0.8;
    [-2.5, -0.8, 0.8, 2.5].forEach(off => {
      const a = P(84.6 - off * 0.25, 87.2 + off, 4.8);
      const b = P(87.0 - off * 0.25, 87.2 + off, 4.8);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    });

    // 5. Complete Campus Road Network
    const rNodes = (window.THAPAR_DATA && window.THAPAR_DATA.campusRoadNodes) || [];
    const rEdges = (window.THAPAR_DATA && window.THAPAR_DATA.campusRoadEdges) || [];
    const rMap = new Map(rNodes.map(r => [r.id, r]));

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = roadCol;
    ctx.lineWidth = Math.max(3.2, 5.8 * this.camera.zoom);
    rEdges.forEach(([a, b]) => {
      const ra = rMap.get(a);
      const rb = rMap.get(b);
      if (!ra || !rb) return;
      const pa = P(ra.x, ra.y, 4.65);
      const pb = P(rb.x, rb.y, 4.65);
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    });

    // Winding Staff Quarters northern roads & Cul-de-sac
    ctx.strokeStyle = roadCol;
    ctx.lineWidth = Math.max(2.2, 3.6 * this.camera.zoom);
    const staffLoop = [[69, 32], [75, 27], [79, 21], [77, 11], [69, 12], [65, 21], [62, 28]];
    ctx.beginPath();
    staffLoop.forEach(([sx, sy], i) => {
      const pt = P(sx, sy, 4.65);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();
    const culPt = P(59.8, 14.5, 4.75);
    ctx.beginPath();
    ctx.arc(culPt.x, culPt.y, Math.max(4, 5.2 * this.camera.zoom), 0, Math.PI * 2);
    ctx.fillStyle = grassMain;
    ctx.fill();
    ctx.strokeStyle = roadCol;
    ctx.lineWidth = 2.6 * this.camera.zoom;
    ctx.stroke();

    // Library Roundabout
    const libRb = P(72.2, 60.5, 4.8);
    ctx.beginPath();
    ctx.arc(libRb.x, libRb.y, Math.max(4, 5.8 * this.camera.zoom), 0, Math.PI * 2);
    ctx.fillStyle = grassMain;
    ctx.fill();
    ctx.strokeStyle = roadCol;
    ctx.lineWidth = 2.8 * this.camera.zoom;
    ctx.stroke();

    // Decorative yellow/orange Staff Quarters blocks across northern belt (matching full map!)
    const staffBlocks = [
      // NW 4 orange bars
      [15.4, 5.8, 2.8, 1.4, 10], [15.4, 7.6, 2.8, 1.4, 10], [15.4, 9.4, 2.8, 1.4, 10], [15.4, 11.2, 2.8, 1.4, 10],
      // Staff rows left of E&G
      [42.5, 16.5, 1.0, 2.8, 10], [42.5, 22.0, 1.0, 2.8, 10], [44.2, 24.5, 2.6, 1.2, 10], [47.2, 24.5, 2.6, 1.2, 10],
      [46.5, 19.5, 2.4, 1.2, 10], [49.4, 19.5, 2.4, 1.2, 10], [52.8, 19.5, 2.4, 1.2, 10],
      [56.0, 21.5, 2.4, 1.2, 10], [56.0, 24.5, 2.4, 1.2, 10],
      // Center-north row near Polytechnic
      [67.0, 8.2, 2.2, 1.4, 10], [70.2, 8.2, 2.2, 1.4, 10], [73.4, 8.2, 2.2, 1.4, 10],
      [76.8, 6.2, 3.0, 1.5, 10], [82.0, 7.2, 2.6, 1.8, 12],
      // NE faculty housing cluster
      [81.8, 13.8, 2.2, 1.3, 10], [84.6, 13.8, 2.2, 1.3, 10], [87.4, 13.8, 2.2, 1.3, 10],
      [81.8, 16.6, 2.2, 1.3, 10], [84.6, 16.6, 2.2, 1.3, 10], [87.4, 16.6, 2.2, 1.3, 10],
      [71.8, 17.5, 1.6, 2.8, 10], [74.4, 19.0, 1.6, 2.8, 10],
      // Lower academic admin side cottages near staff road
      [62.2, 33.8, 1.8, 1.4, 10], [65.2, 33.5, 1.5, 1.8, 10]
    ];
    staffBlocks.forEach(([sx, sy, sw, sd, sh]) => {
      this._drawExtrudedPrism(ctx, this._rectFootprint(sx, sy, sw, sd), sh, staffTop, staffSide, W, H, null, false);
    });

    // Vertical connecting corridor spine joining B/C/D Blocks and Directorate
    this._drawExtrudedPrism(ctx, this._rectFootprint(81.0, 73.5, 1.2, 19.0), 16, isLight ? '#c2cbc5' : '#85988b', isLight ? '#98a39c' : '#5e7064', W, H, null, false);

    // 6. Animated Google Maps Route Polyline along Roads
    const rd = this._routeData;
    if (rd && rd.points && rd.points.length > 1) {
      const routeScreenPts = rd.points.map(pt => P(pt.x, pt.y, 6.2));
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(routeScreenPts[0].x, routeScreenPts[0].y);
      routeScreenPts.slice(1).forEach(p => ctx.lineTo(p.x, p.y));
      ctx.strokeStyle = 'rgba(26, 115, 232, 0.36)';
      ctx.lineWidth = Math.max(8, 12 * this.camera.zoom);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(routeScreenPts[0].x, routeScreenPts[0].y);
      routeScreenPts.slice(1).forEach(p => ctx.lineTo(p.x, p.y));
      ctx.strokeStyle = '#1a73e8';
      ctx.lineWidth = Math.max(4, 5.8 * this.camera.zoom);
      ctx.stroke();

      ctx.setLineDash([8, 12]);
      ctx.lineDashOffset = -nowSec * 36;
      ctx.strokeStyle = '#e8f0fe';
      ctx.lineWidth = Math.max(2, 2.4 * this.camera.zoom);
      ctx.stroke();
      ctx.restore();
    }

    // 7. Depth-Sorted 3D Extruded Buildings (Every Single Reference Landmark!)
    const flatIds = new Set(['map-nw-ground', 'map-track', 'map-ground', 'map-fete', 'map-cricket', 'map-tennis', 'map-nirvana', 'map-sbop', 'map-parking']);
    const nodes = this.getNodes();
    const sorted = nodes
      .filter(n => !flatIds.has(n.id))
      .map(n => ({ node: n, depth: P(n.x, n.y, 0).depth }))
      .sort((a, b) => a.depth - b.depth);

    this._hitBoxes = [];

    // Register clickable flat grounds & parks
    nodes.filter(n => flatIds.has(n.id)).forEach(n => {
      const c = P(n.x, n.y, 5);
      const pad = Math.max(16, 22 * this.camera.zoom);
      this._hitBoxes.push({ id: n.id, minX: c.x - pad, maxX: c.x + pad, minY: c.y - pad, maxY: c.y + pad, node: n, roofCenter: c });
    });

    sorted.forEach(({ node }) => {
      const isSelected = node.id === this.selectedId;
      const isStart = rd && rd.start && rd.start.id === node.id;
      const matchesCat = this.category === 'all' || node.category === this.category;
      const dim = !matchesCat && !isSelected && !isStart;
      ctx.save();
      ctx.globalAlpha = dim ? 0.34 : 1.0;

      const outline = isSelected ? '#ffffff' : (isStart ? '#4285F4' : null);
      const hBoost = isSelected ? node.h + 6 : node.h;
      let roofCenter = P(node.x, node.y, hBoost + 5);
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

      const collect = (res) => {
        if (!res) return;
        [...res.basePts, ...res.topPts].forEach(p => {
          minX = Math.min(minX, p.x);
          maxX = Math.max(maxX, p.x);
          minY = Math.min(minY, p.y);
          maxY = Math.max(maxY, p.y);
        });
      };

      const drawParts = (parts) => {
        parts
          .map(pt => ({ ...pt, depth: P(pt.cx, pt.cy, 0).depth }))
          .sort((a, b) => a.depth - b.depth)
          .forEach(pt => {
            const fp = pt.poly
              ? pt.poly
              : pt.rot
                ? this._rotatedRect(pt.cx, pt.cy, pt.w, pt.d, pt.rot)
                : pt.oval
                  ? this._ellipseFootprint(pt.cx, pt.cy, pt.w, pt.d, 16)
                  : this._rectFootprint(pt.cx, pt.cy, pt.w, pt.d);
            collect(this._drawExtrudedPrism(ctx, fp, pt.h, pt.top || node.color, pt.side || node.roofColor, W, H, outline));
          });
      };

      // Accurate architectural silhouettes matching reference map!
      if (node.shape === 'csed') {
        collect(this._drawExtrudedPrism(ctx, [[65.4, 41.2], [72.6, 42.6], [71.5, 50.8], [67.8, 54.8], [65.2, 52.8]], hBoost, node.color, node.roofColor, W, H, outline));
      } else if (node.shape === 'dean') {
        collect(this._drawExtrudedPrism(ctx, [[73.4, 42.4], [80.4, 45.2], [80.2, 48.2], [74.0, 48.0]], hBoost, node.color, node.roofColor, W, H, outline));
      } else if (node.shape === 'lp') {
        collect(this._drawExtrudedPrism(ctx, [[64.6, 56.2], [68.8, 53.8], [71.2, 57.6], [68.0, 59.5]], hBoost, node.color, node.roofColor, W, H, outline));
      } else if (node.shape === 'library') {
        collect(this._drawExtrudedPrism(ctx, [[69.6, 54.2], [74.8, 53.2], [75.6, 58.6], [70.6, 59.6]], hBoost, node.color, node.roofColor, W, H, outline));
        collect(this._drawExtrudedPrism(ctx, this._rectFootprint(72.6, 56.4, 2.7, 2.5), hBoost + 8, '#7ad0f5', '#2e7eff', W, H, null, false));
        roofCenter = P(72.6, 56.4, hBoost + 12);
      } else if (node.shape === 'jhostel') {
        drawParts([
          { cx: node.x - 1.3, cy: node.y, w: 1.3, d: 14.2, h: hBoost },
          { cx: node.x + 1.3, cy: node.y, w: 1.3, d: 14.2, h: hBoost },
          { cx: node.x - 2.6, cy: node.y - 4.5, w: 1.8, d: 2.8, h: hBoost * 0.85 },
          { cx: node.x + 2.6, cy: node.y - 4.5, w: 1.8, d: 2.8, h: hBoost * 0.85 },
          { cx: node.x - 2.6, cy: node.y + 4.5, w: 1.8, d: 2.8, h: hBoost * 0.85 },
          { cx: node.x + 2.6, cy: node.y + 4.5, w: 1.8, d: 2.8, h: hBoost * 0.85 }
        ]);
      } else if (node.shape === 'hhostel') {
        drawParts([
          { cx: node.x, cy: node.y, w: 2.6, d: 9.0, h: hBoost },
          { cx: node.x, cy: node.y - 5.2, w: 5.8, d: 3.0, h: hBoost * 0.92 },
          { cx: node.x, cy: node.y + 5.2, w: 5.8, d: 3.0, h: hBoost * 0.92 }
        ]);
      } else if (node.shape === 'mhostel') {
        drawParts([
          { cx: 15.8, cy: 65.8, w: 4.4, d: 4.4, h: hBoost, rot: -20 },
          { cx: 18.6, cy: 71.8, w: 2.8, d: 5.2, h: hBoost * 0.9, rot: -10 },
          { cx: 15.8, cy: 77.6, w: 3.6, d: 3.2, h: hBoost * 0.85 },
          { cx: 11.4, cy: 71.6, w: 2.8, d: 5.2, h: hBoost * 0.92, rot: 12 }
        ]);
      } else if (node.shape === 'eg-twin') {
        drawParts([
          { cx: 52.0, cy: 42.6, w: 4.4, d: 5.4, h: hBoost },
          { cx: 52.0, cy: 52.4, w: 4.4, d: 5.6, h: hBoost }
        ]);
        // Inner courtyard accents
        this._drawPoly(ctx, this._rectFootprint(52.0, 42.6, 2.0, 2.2).map(([x, y]) => P(x, y, hBoost + 0.4)), isLight ? '#48cb8c' : '#1b4f3a');
        this._drawPoly(ctx, this._rectFootprint(52.0, 52.4, 2.0, 2.2).map(([x, y]) => P(x, y, hBoost + 0.4)), isLight ? '#48cb8c' : '#1b4f3a');
      } else if (node.shape === 'u-quad' || node.shape === 'courtyard') {
        collect(this._drawExtrudedPrism(ctx, this._rectFootprint(node.x, node.y, node.w, node.d), hBoost, node.color, node.roofColor, W, H, outline));
        this._drawPoly(ctx, this._rectFootprint(node.x, node.y, node.w * 0.46, node.d * 0.48).map(([x, y]) => P(x, y, hBoost + 0.5)), isLight ? '#48cb8c' : '#1b4f3a');
      } else if (node.shape === 'quad-double') {
        drawParts([
          { cx: node.x - 1.9, cy: node.y, w: 3.6, d: node.d, h: hBoost },
          { cx: node.x + 1.9, cy: node.y, w: 3.6, d: node.d, h: hBoost }
        ]);
        this._drawPoly(ctx, this._rectFootprint(node.x - 1.9, node.y, 1.6, 4.4).map(([x, y]) => P(x, y, hBoost + 0.5)), isLight ? '#48cb8c' : '#1b4f3a');
        this._drawPoly(ctx, this._rectFootprint(node.x + 1.9, node.y, 1.6, 4.4).map(([x, y]) => P(x, y, hBoost + 0.5)), isLight ? '#48cb8c' : '#1b4f3a');
      } else if (node.shape === 'quad-grid') {
        collect(this._drawExtrudedPrism(ctx, this._rectFootprint(node.x, node.y, node.w, node.d), hBoost, node.color, node.roofColor, W, H, outline));
        [[-1.6, -2.5], [1.6, -2.5], [-1.6, 2.5], [1.6, 2.5]].forEach(([dx, dy]) => {
          this._drawPoly(ctx, this._rectFootprint(node.x + dx, node.y + dy, 1.8, 2.4).map(([x, y]) => P(x, y, hBoost + 0.5)), isLight ? '#48cb8c' : '#1b4f3a');
        });
      } else if (node.shape === 'tslas') {
        drawParts([
          { cx: 86.2, cy: 25.0, w: 3.0, d: 6.2, h: hBoost },
          { cx: 86.8, cy: 31.8, w: 6.8, d: 4.0, h: hBoost * 0.92 },
          { cx: 87.8, cy: 28.4, w: 3.2, d: 2.2, h: hBoost * 0.85 }
        ]);
      } else if (node.shape === 'tan') {
        drawParts([
          { cx: node.x, cy: node.y - 2.0, w: 4.8, d: 2.6, h: hBoost },
          { cx: node.x, cy: node.y + 1.2, w: 2.4, d: 4.2, h: hBoost * 0.92 }
        ]);
      } else if (node.shape === 'gblock') {
        drawParts([
          { cx: node.x, cy: node.y - 1.6, w: 5.2, d: 1.9, h: hBoost },
          { cx: node.x - 1.5, cy: node.y + 1.0, w: 1.9, d: 3.6, h: hBoost * 0.9 },
          { cx: node.x + 1.5, cy: node.y + 1.0, w: 1.9, d: 3.6, h: hBoost * 0.9 }
        ]);
      } else if (node.shape === 'oval') {
        collect(this._drawExtrudedPrism(ctx, this._ellipseFootprint(node.x, node.y, node.w * 0.5, node.d * 0.5, 18), hBoost, node.color, node.roofColor, W, H, outline));
      } else if (node.shape === 'medical') {
        collect(this._drawExtrudedPrism(ctx, this._rectFootprint(node.x, node.y, node.w, node.d), hBoost, node.color, node.roofColor, W, H, outline));
        const mc = P(node.x, node.y, hBoost + 3);
        ctx.beginPath();
        ctx.arc(mc.x, mc.y, 7.5, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#d93025';
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.fillStyle = '#d93025';
        ctx.fillRect(mc.x - 4.2, mc.y - 1.4, 8.4, 2.8);
        ctx.fillRect(mc.x - 1.4, mc.y - 4.2, 2.8, 8.4);
      } else {
        collect(this._drawExtrudedPrism(ctx, this._rectFootprint(node.x, node.y, node.w, node.d), hBoost, node.color, node.roofColor, W, H, outline));
      }

      if (minX < Infinity) {
        this._hitBoxes.push({ id: node.id, minX: minX - 4, maxX: maxX + 4, minY: minY - 10, maxY: maxY + 4, node, roofCenter });
      }
      ctx.restore();
    });

    // 8. Collision-Free Rooftop Labels (Smart Priority + Zoom Scaling!)
    const priorityOrder = [
      'map-lp', 'map-csed', 'map-library', 'map-tan', 'map-cos', 'map-oat',
      'map-hostel-j', 'map-hostel-h', 'map-hostel-m', 'map-nirvana',
      'map-track', 'map-cricket', 'map-sports-complex', 'map-tslas',
      'map-hostel-k', 'map-hostel-l', 'map-hostel-e', 'map-hostel-q', 'map-hostel-pg',
      'map-hostel-a', 'map-hostel-b', 'map-hostel-c', 'map-hostel-d', 'map-hostel-o',
      'map-auditorium', 'map-jaggi', 'map-gate1', 'map-workshop', 'map-dean',
      'map-bblock', 'map-cblock', 'map-dblock', 'map-eblock', 'map-fblock', 'map-directorate',
      'map-polytechnic', 'map-staff', 'map-medical', 'map-fete', 'map-ground',
      'map-kravings', 'map-gurudwara', 'map-mandir', 'map-hostel-i', 'map-hostel-n',
      'map-tennis', 'map-sbop', 'map-parking', 'map-hblock', 'map-gblock',
      'map-fr-g', 'map-fr-f', 'map-fr-e', 'map-fr-d', 'map-fr-c', 'map-fr-b', 'map-fr-a',
      'map-nw-ground'
    ];
    const prioMap = new Map(priorityOrder.map((id, i) => [id, i]));
    const labelCandidates = [...this._hitBoxes].sort((a, b) => {
      if (a.id === this.selectedId) return -1;
      if (b.id === this.selectedId) return 1;
      return (prioMap.get(a.id) ?? 999) - (prioMap.get(b.id) ?? 999);
    });

    const placedBoxes = [];
    const fontSize = Math.max(9.5, Math.min(12, 9.8 + (this.camera.zoom - 1) * 1.4));
    ctx.font = `600 ${fontSize.toFixed(1)}px "Roboto Flex", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    labelCandidates.forEach(({ node, roofCenter }) => {
      const isSelected = node.id === this.selectedId;
      const rank = prioMap.get(node.id) ?? 999;
      if (!isSelected && this.camera.zoom < 1.15 && rank > 32) return;

      const label = node.short;
      const tw = ctx.measureText(label).width;
      const px = 5.5;
      const rh = 16;
      const lx = roofCenter.x;
      const ly = roofCenter.y - (isSelected ? 22 : 9);
      const box = {
        x1: lx - tw * 0.5 - px,
        y1: ly - rh * 0.5,
        x2: lx + tw * 0.5 + px,
        y2: ly + rh * 0.5
      };

      // Never draw offscreen or overlapping another placed label!
      if (box.x1 < 4 || box.x2 > W - 4 || box.y1 < 44 || box.y2 > H - 28) return;
      const collides = !isSelected && placedBoxes.some(b =>
        !(box.x2 + 3 < b.x1 || box.x1 - 3 > b.x2 || box.y2 + 2 < b.y1 || box.y1 - 2 > b.y2)
      );
      if (collides) return;
      placedBoxes.push(box);

      ctx.fillStyle = isSelected
        ? '#1a73e8'
        : (isLight ? 'rgba(255, 255, 255, 0.92)' : 'rgba(11, 16, 25, 0.86)');
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(box.x1, box.y1, box.x2 - box.x1, box.y2 - box.y1, 8);
      } else {
        ctx.rect(box.x1, box.y1, box.x2 - box.x1, box.y2 - box.y1);
      }
      ctx.fill();
      if (!isSelected) {
        ctx.strokeStyle = isLight ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
      ctx.fillStyle = isSelected ? '#ffffff' : (isLight ? '#141720' : '#f1f5f9');
      ctx.fillText(label, lx, ly);
    });

    // 9. Destination Floating Pin (Google Maps Red Teardrop)
    const destNode = nodes.find(n => n.id === this.selectedId);
    if (destNode) {
      const bounce = Math.sin(nowSec * 3.8) * 3;
      const dp = P(destNode.x, destNode.y, (destNode.h || 16) + 12);
      const pinY = dp.y - 28 + bounce;

      ctx.save();
      ctx.beginPath();
      ctx.arc(dp.x, pinY - 6, 9, Math.PI * 0.85, Math.PI * 0.15, false);
      ctx.lineTo(dp.x, pinY + 9);
      ctx.closePath();
      ctx.fillStyle = '#EA4335';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(dp.x, pinY - 6, 3.3, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();
    }

    // 10. Start / Live Google Maps Blue GPS Dot + Expanding Pulse Ring
    const startPt = this.getStartPoint();
    if (startPt) {
      const gp = P(startPt.x, startPt.y, 7);
      const pulsePhase = (nowSec * 0.9) % 1;
      const pulseR = 8 + pulsePhase * 20;

      ctx.save();
      ctx.beginPath();
      ctx.arc(gp.x, gp.y, pulseR, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(26, 115, 232, ${(1 - pulsePhase) * 0.34})`;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(gp.x, gp.y, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(gp.x, gp.y, 5.2, 0, Math.PI * 2);
      ctx.fillStyle = startPt.isGps ? '#1a73e8' : '#34A853';
      ctx.fill();
      ctx.restore();
    }
  }
};

window.CampusMapModule = CampusMapModule;
