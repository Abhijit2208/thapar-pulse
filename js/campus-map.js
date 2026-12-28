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
    yaw: -0.22,
    targetYaw: -0.22,
    pitch: 0.88,      // ~50 deg 3D tilt (0 = top-down 2D)
    targetPitch: 0.88,
    zoom: 1.06,
    targetZoom: 1.06,
    panX: 0,
    panY: 0,
    targetPanX: 0,
    targetPanY: 0,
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
    this.camera.targetPitch = this.camera.is3D ? 0.88 : 0.0;
    const btn = document.getElementById('btn-map-3d-toggle');
    if (btn) btn.textContent = this.camera.is3D ? '3D' : '2D';
    this.kickLoop();
  },

  resetView() {
    this.camera.targetYaw = -0.22;
    this.camera.targetPitch = this.camera.is3D ? 0.88 : 0.0;
    this.camera.targetZoom = 1.06;
    this.camera.targetPanX = 0;
    this.camera.targetPanY = 0;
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

  draw3DScene(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = canvas.clientWidth || 760;
    const H = canvas.clientHeight || 520;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const nowSec = performance.now() * 0.001;

    // 1. Background sky/ground backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    if (isLight) {
      bgGrad.addColorStop(0, '#dfe9f3');
      bgGrad.addColorStop(1, '#eef3f7');
    } else {
      bgGrad.addColorStop(0, '#090d14');
      bgGrad.addColorStop(1, '#101824');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 2. Surrounding road apron + 3D Campus emerald ground slab
    const campusSlab = [[2.5, 2.2], [93.5, 2.2], [91.5, 97.2], [2.5, 97.2]];

    // Outer perimeter highway (East vertical Patiala Rd + South Bhadson Rd)
    const eastRoadPts = [[92, 0], [98.5, 0], [97, 100], [90.5, 100]].map(([x, y]) => this._project(x, y, 0, W, H));
    this._drawPoly(ctx, eastRoadPts, isLight ? '#ece7c8' : '#2b323f');
    const southRoadPts = [[0, 96.5], [99, 96.5], [99, 100], [0, 100]].map(([x, y]) => this._project(x, y, 0, W, H));
    this._drawPoly(ctx, southRoadPts, isLight ? '#ece7c8' : '#2b323f');

    // Extruded Campus Ground Slab
    const slabCol = isLight ? '#48cb8c' : '#1b4735';
    const slabSide = isLight ? '#2a8f5e' : '#102b20';
    this._drawExtrudedPrism(ctx, campusSlab, 4, slabCol, slabSide, W, H, isLight ? '#36aa73' : '#28644c', false);

    // 3. Landscape Fields matching official TIET map
    // Fete Area & Football Ground (green lawns)
    this._drawPoly(ctx, this._rectFootprint(32.5, 50.5, 7, 11).map(([x, y]) => this._project(x, y, 4.4, W, H)), isLight ? '#3bb85d' : '#1f5e3b', 'rgba(255,255,255,0.2)', 1);
    this._drawPoly(ctx, this._rectFootprint(38.2, 50.5, 5.2, 11).map(([x, y]) => this._project(x, y, 4.4, W, H)), isLight ? '#5dd446' : '#276b37', 'rgba(255,255,255,0.2)', 1);

    // Cricket Field circular ground
    const cricketPts = this._ellipseFootprint(35.2, 26, 6.2, 9.2, 24).map(([x, y]) => this._project(x, y, 4.5, W, H));
    this._drawPoly(ctx, cricketPts, isLight ? '#40be6e' : '#1f613d', 'rgba(255,255,255,0.22)', 1.2);
    const pitchPts = this._rectFootprint(35.2, 26, 1.1, 3.2).map(([x, y]) => this._project(x, y, 4.7, W, H));
    this._drawPoly(ctx, pitchPts, isLight ? '#d8c78a' : '#736844');

    // Sports Complex & Tennis Courts
    const tennisPts = this._rectFootprint(46, 39.5, 4.8, 9.5).map(([x, y]) => this._project(x, y, 4.6, W, H));
    this._drawPoly(ctx, tennisPts, isLight ? '#38b59c' : '#1a5751', 'rgba(255,255,255,0.28)', 1);

    // Synthetic Athletics Track (crimson outer oval + green infield)
    const trackOuter = this._ellipseFootprint(19.2, 43.5, 4.1, 9.8, 24).map(([x, y]) => this._project(x, y, 4.8, W, H));
    this._drawPoly(ctx, trackOuter, '#d93b58', '#f5c0cb', 1.2);
    const trackInner = this._ellipseFootprint(19.2, 43.5, 2.3, 6.6, 20).map(([x, y]) => this._project(x, y, 5.1, W, H));
    this._drawPoly(ctx, trackInner, isLight ? '#46cf79' : '#1d5939');

    // Nirvana Park Lawn + Blue Pond + Winding Walkways
    const nirvanaLawn = this._ellipseFootprint(50.8, 77, 7.6, 9.5, 24).map(([x, y]) => this._project(x, y, 4.6, W, H));
    this._drawPoly(ctx, nirvanaLawn, isLight ? '#32ad6d' : '#184b36', isLight ? '#258753' : '#2a7554', 1.2);
    const nirvanaPond = this._ellipseFootprint(50.5, 78, 2.4, 3.6, 18).map(([x, y]) => this._project(x, y, 5.0, W, H));
    this._drawPoly(ctx, nirvanaPond, isLight ? '#61c8f5' : '#1f709c', '#9be0ff', 1);

    // SBOP Lawns
    const sbopPts = this._rectFootprint(70.5, 90, 4.8, 7).map(([x, y]) => this._project(x, y, 4.5, W, H));
    this._drawPoly(ctx, sbopPts, isLight ? '#3ec46d' : '#1d5a3b');

    // 4. Campus Road Network (on surface z=5)
    const rNodes = (window.THAPAR_DATA && window.THAPAR_DATA.campusRoadNodes) || [];
    const rEdges = (window.THAPAR_DATA && window.THAPAR_DATA.campusRoadEdges) || [];
    const rMap = new Map(rNodes.map(r => [r.id, r]));

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = isLight ? '#f4f0cc' : '#313d4d';
    ctx.lineWidth = Math.max(4, 7 * this.camera.zoom);
    rEdges.forEach(([a, b]) => {
      const ra = rMap.get(a);
      const rb = rMap.get(b);
      if (!ra || !rb) return;
      const pa = this._project(ra.x, ra.y, 4.6, W, H);
      const pb = this._project(rb.x, rb.y, 4.6, W, H);
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    });

    // Library Roundabout
    const libRb = this._project(73, 60, 4.8, W, H);
    ctx.beginPath();
    ctx.arc(libRb.x, libRb.y, 6 * this.camera.zoom, 0, Math.PI * 2);
    ctx.fillStyle = isLight ? '#48cb8c' : '#1b4735';
    ctx.fill();
    ctx.strokeStyle = isLight ? '#f4f0cc' : '#313d4d';
    ctx.lineWidth = 3 * this.camera.zoom;
    ctx.stroke();

    // 5. Animated Google Maps Route Polyline along Roads
    const rd = this._routeData;
    if (rd && rd.points && rd.points.length > 1) {
      const routeScreenPts = rd.points.map(pt => this._project(pt.x, pt.y, 6.2, W, H));
      // Outer glow
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(routeScreenPts[0].x, routeScreenPts[0].y);
      routeScreenPts.slice(1).forEach(p => ctx.lineTo(p.x, p.y));
      ctx.strokeStyle = 'rgba(26, 115, 232, 0.34)';
      ctx.lineWidth = Math.max(8, 12 * this.camera.zoom);
      ctx.stroke();

      // Core Google Maps blue route line
      ctx.beginPath();
      ctx.moveTo(routeScreenPts[0].x, routeScreenPts[0].y);
      routeScreenPts.slice(1).forEach(p => ctx.lineTo(p.x, p.y));
      ctx.strokeStyle = '#1a73e8';
      ctx.lineWidth = Math.max(4, 6 * this.camera.zoom);
      ctx.stroke();

      // Animated dashed chevrons along path
      ctx.setLineDash([8, 12]);
      ctx.lineDashOffset = -nowSec * 36;
      ctx.strokeStyle = '#e8f0fe';
      ctx.lineWidth = Math.max(2, 2.5 * this.camera.zoom);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Depth-sorted 3D Extruded Buildings (Skip flat parks/fields already drawn)
    const nodes = this.getNodes();
    const sorted = nodes
      .filter(n => n.shape !== 'park' && n.shape !== 'circle' && n.id !== 'map-track')
      .map(n => {
        const proj = this._project(n.x, n.y, 0, W, H);
        return { node: n, depth: proj.depth };
      })
      .sort((a, b) => a.depth - b.depth);

    this._hitBoxes = [];

    // Include interactive flat zones (Nirvana, Track, Cricket) in hitboxes too
    nodes.filter(n => n.shape === 'park' || n.shape === 'circle' || n.id === 'map-track').forEach(n => {
      const c = this._project(n.x, n.y, 5, W, H);
      const pad = 28 * this.camera.zoom;
      this._hitBoxes.push({ id: n.id, minX: c.x - pad, maxX: c.x + pad, minY: c.y - pad, maxY: c.y + pad, node: n, roofCenter: c });
    });

    sorted.forEach(({ node }) => {
      const isSelected = node.id === this.selectedId;
      const isStart = rd && rd.start && rd.start.id === node.id;
      const matchesCat = this.category === 'all' || node.category === this.category;
      const dim = !matchesCat && !isSelected && !isStart;
      const baseAlpha = dim ? 0.36 : 1.0;

      ctx.save();
      ctx.globalAlpha = baseAlpha;

      const outline = isSelected ? '#ffffff' : (isStart ? '#4285F4' : null);
      const hBoost = isSelected ? node.h + 5 : node.h;
      let roofCenter = this._project(node.x, node.y, hBoost + 5, W, H);
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

      const collectBounds = (res) => {
        if (!res) return;
        [...res.basePts, ...res.topPts].forEach(p => {
          minX = Math.min(minX, p.x);
          maxX = Math.max(maxX, p.x);
          minY = Math.min(minY, p.y);
          maxY = Math.max(maxY, p.y);
        });
      };

      const drawSubParts = (parts) => {
        parts
          .map(pt => ({ ...pt, depth: this._project(pt.cx, pt.cy, 0, W, H).depth }))
          .sort((a, b) => a.depth - b.depth)
          .forEach(pt => {
            const fp = pt.oval
              ? this._ellipseFootprint(pt.cx, pt.cy, pt.w, pt.d, 14)
              : this._rectFootprint(pt.cx, pt.cy, pt.w, pt.d);
            collectBounds(this._drawExtrudedPrism(ctx, fp, pt.h, pt.top || node.color, pt.side || node.roofColor, W, H, outline));
          });
      };

      if (node.id === 'map-hostel-j') {
        drawSubParts([
          { cx: node.x, cy: node.y, w: 2.2, d: 13, h: hBoost },
          { cx: node.x - 1.9, cy: node.y - 3.6, w: 2.5, d: 4.2, h: hBoost * 0.85 },
          { cx: node.x + 1.9, cy: node.y + 3.6, w: 2.5, d: 4.2, h: hBoost * 0.85 }
        ]);
      } else if (node.id === 'map-hostel-m') {
        drawSubParts([
          { cx: node.x - 2.4, cy: node.y - 2.5, w: 3.6, d: 4.2, h: isSelected ? 40 : 36 },
          { cx: node.x + 2.4, cy: node.y - 2.5, w: 3.6, d: 4.2, h: isSelected ? 36 : 32 },
          { cx: node.x - 2.2, cy: node.y + 2.8, w: 3.6, d: 4.2, h: isSelected ? 38 : 34 },
          { cx: node.x + 2.3, cy: node.y + 2.6, w: 3.6, d: 4.2, h: isSelected ? 32 : 28 }
        ]);
      } else if (node.id === 'map-hostel-e') {
        drawSubParts([
          { cx: 52.8, cy: 45, w: 3.5, d: 11.5, h: hBoost },
          { cx: 58.5, cy: 41, w: 3.2, d: 4.4, h: hBoost * 0.9 },
          { cx: 57.8, cy: 50.5, w: 3.2, d: 4.8, h: hBoost * 0.9 }
        ]);
      } else if (node.id === 'map-cos') {
        drawSubParts([
          { cx: node.x, cy: node.y - 1.2, w: 3.0, d: 4.8, h: hBoost, oval: true },
          { cx: node.x + 1.2, cy: node.y + 3.2, w: 2.2, d: 2.6, h: hBoost * 0.72, top: '#e8a838', side: '#bf821d', oval: true }
        ]);
      } else if (node.id === 'map-library') {
        // Central Library stepped glass skylight pyramid feel
        collectBounds(this._drawExtrudedPrism(ctx, this._rectFootprint(node.x, node.y, node.w, node.d), hBoost, node.color, node.roofColor, W, H, outline));
        collectBounds(this._drawExtrudedPrism(ctx, this._rectFootprint(node.x, node.y, node.w * 0.55, node.d * 0.55), hBoost + 8, '#7ad0f5', '#4285F4', W, H, null, false));
        roofCenter = this._project(node.x, node.y, hBoost + 12, W, H);
      } else if (node.shape === 'lshape') {
        collectBounds(this._drawExtrudedPrism(ctx, this._rectFootprint(node.x - 1.2, node.y, node.w * 0.65, node.d), hBoost, node.color, node.roofColor, W, H, outline));
        collectBounds(this._drawExtrudedPrism(ctx, this._rectFootprint(node.x + 1.6, node.y + 2.0, node.w * 0.7, node.d * 0.45), hBoost * 0.88, node.color, node.roofColor, W, H, outline));
      } else {
        collectBounds(this._drawExtrudedPrism(ctx, this._rectFootprint(node.x, node.y, node.w, node.d), hBoost, node.color, node.roofColor, W, H, outline));
      }

      // Red Cross emblem on Health Centre rooftop
      if (node.id === 'map-medical') {
        const mc = this._project(node.x, node.y, hBoost + 5, W, H);
        ctx.fillStyle = '#EA4335';
        ctx.fillRect(mc.x - 5, mc.y - 1.5, 10, 3);
        ctx.fillRect(mc.x - 1.5, mc.y - 5, 3, 10);
      }

      if (minX < Infinity) {
        this._hitBoxes.push({
          id: node.id,
          minX: minX - 4,
          maxX: maxX + 4,
          minY: minY - 10,
          maxY: maxY + 4,
          node,
          roofCenter
        });
      }

      ctx.restore();
    });

    // 7. Rooftop Labels (Smart Zoom-aware visibility)
    const importantIds = new Set(['map-lp', 'map-library', 'map-csed', 'map-tan', 'map-cos', 'map-hostel-j', 'map-hostel-m', 'map-hostel-e', 'map-nirvana', 'map-auditorium', 'map-gate1', 'map-track', 'map-cricket', 'map-tslas', 'map-bblock', 'map-hostel-q']);
    ctx.font = `600 ${Math.max(10, Math.round(10.5 * Math.min(1.2, this.camera.zoom)))}px "Roboto Flex", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    this._hitBoxes.forEach(({ node, roofCenter }) => {
      const isSelected = node.id === this.selectedId;
      const show = isSelected || this.camera.zoom >= 1.25 || importantIds.has(node.id);
      if (!show) return;

      const label = node.short;
      const tw = ctx.measureText(label).width;
      const lx = roofCenter.x;
      const ly = roofCenter.y - (isSelected ? 22 : 10);

      ctx.fillStyle = isSelected
        ? '#1a73e8'
        : (isLight ? 'rgba(255, 255, 255, 0.88)' : 'rgba(13, 18, 28, 0.84)');
      const px = 6;
      const rh = 17;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(lx - tw * 0.5 - px, ly - rh * 0.5, tw + px * 2, rh, 9);
      } else {
        ctx.rect(lx - tw * 0.5 - px, ly - rh * 0.5, tw + px * 2, rh);
      }
      ctx.fill();
      if (!isSelected) {
        ctx.strokeStyle = isLight ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.fillStyle = isSelected ? '#ffffff' : (isLight ? '#141720' : '#f1f5f9');
      ctx.fillText(label, lx, ly);
    });

    // 8. Destination Floating Pin (Google Maps Red Teardrop)
    const destNode = nodes.find(n => n.id === this.selectedId);
    if (destNode) {
      const bounce = Math.sin(nowSec * 3.8) * 3;
      const dp = this._project(destNode.x, destNode.y, (destNode.h || 16) + 12, W, H);
      const pinY = dp.y - 26 + bounce;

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

    // 9. Start / Live Google Maps Blue GPS Dot + Expanding Pulse Ring
    const startPt = this.getStartPoint();
    if (startPt) {
      const gp = this._project(startPt.x, startPt.y, 7, W, H);
      const pulsePhase = (nowSec * 0.9) % 1;
      const pulseR = 8 + pulsePhase * 20;

      ctx.save();
      ctx.beginPath();
      ctx.arc(gp.x, gp.y, pulseR, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(26, 115, 232, ${(1 - pulsePhase) * 0.32})`;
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
