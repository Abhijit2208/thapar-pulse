/**
 * ThaparPulse - Core Application Controller
 * Handles routing, modals, toasts, global command palette, and profile state
 */

const App = {
  currentTab: 'dashboard',
  tickerInterval: null,

  init() {
    this.initImmersiveBackground();
    this.initAuth();
    this.initProfile();
    this.initNavigation();
    this.initCommandPalette();
    this.initModals();
    this.initTicker();
    this.initHeroSubline();
    this.initTheme();
    this.initPWA();

    this.initHeroTextPressure();
    this.initHeroWordRotator();
    this.initParticleMarkStage();
    this.initManifestoScene();
    this.initHorizontalShowcase();
    this.initStackingCards();
    this.syncRealStats();
    this.initStatsCounters();
    this.initCardSpotlightAndTilt();
    this.initMarqueeSkew();
    this.initMagneticButtons();
    this.initSplitReveal();
    this.initFooterWordmarkReveal();
    this.initCampusMap();
    this.initTeamSections();
    this.initCourseSGPACalculator();
    this.initTpEasterEgg();
    this.initGhostCursor();

    // Initialize all sub-modules
    if (window.AttendanceModule) window.AttendanceModule.init();
    if (window.RideshareModule) window.RideshareModule.init();
    if (window.MessModule) window.MessModule.init();
    if (window.AcademicModule) window.AcademicModule.init();
    if (window.MarketplaceModule) window.MarketplaceModule.init();
    if (window.SocietiesModule) window.SocietiesModule.init();
    if (window.FeedModule) window.FeedModule.init();

    // Initialize scroll-triggered pop-up animations across cards & sections
    this.initScrollReveal();

    // Show initial welcome toast, onboarding (if first time), or floating popups if authenticated
    if (localStorage.getItem('thapar_is_authenticated') === 'true') {
      const activeEmail = (window.THAPAR_DATA.userProfile.email || '').trim().toLowerCase();
      const needsFirstSetup = activeEmail && window.THAPAR_DATA.isThaparEmail(activeEmail) && !this.getAccountOnboarding(activeEmail);
      if (needsFirstSetup && window.AttendanceModule && typeof window.AttendanceModule.resetForFirstLogin === 'function' && !window.AttendanceModule.hasRecordedClasses()) {
        window.AttendanceModule.resetForFirstLogin(window.THAPAR_DATA.userProfile.group || '');
      }
      setTimeout(() => {
        this.playHeroEntrance();
        this.triggerLogoEntrance();
        this._initHeroParallax();
        if (needsFirstSetup) {
          this.openOnboardingModal(
            activeEmail,
            window.THAPAR_DATA.userProfile.name || '',
            window.THAPAR_DATA.userProfile.group || ''
          );
        } else {
          this.showToast(`Welcome back, ${window.THAPAR_DATA.userProfile.name} ⚡`, 'info');
        }
      }, 600);
      if (!needsFirstSetup) {
        this.initFloatingPopups();
      }
    }
  },

  // Immersive animated background: floating particles + mouse-tracking card glow
  initImmersiveBackground() {
    const canvas = document.getElementById('lock-particles-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animId = null;
    let particles = [];
    const isMobile = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
    const PARTICLE_COUNT = isMobile ? 25 : 60;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    // Create particles using the 4-color editorial palette
    const editorialPalette = ['66,133,244', '234,67,53', '251,188,4', '52,168,83'];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        radius: Math.random() * 2 + 0.5,
        vx: (Math.random() - 0.5) * (isMobile ? 0.25 : 0.4),
        vy: (Math.random() - 0.5) * (isMobile ? 0.2 : 0.3),
        alpha: Math.random() * 0.5 + 0.15,
        color: editorialPalette[i % editorialPalette.length]
      });
    }

    const drawParticles = () => {
      const ls = document.getElementById('lock-screen');
      if (ls && ls.classList.contains('unlocked')) {
        animId = null;
        return;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const isLight = document.documentElement.getAttribute('data-theme') === 'light';

      particles.forEach((p, i) => {
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;

        const dotColor = isLight
          ? (i % 3 === 0 ? p.color : '93,98,114')
          : p.color;
        const dotAlpha = isLight ? Math.min(0.48, p.alpha + 0.08) : p.alpha;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${dotColor},${dotAlpha})`;
        ctx.fill();

        // Draw connecting lines between nearby particles (skip on mobile for perf)
        if (!isMobile) {
          for (let j = i + 1; j < particles.length; j++) {
            const p2 = particles[j];
            const dx = p.x - p2.x;
            const dy = p.y - p2.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < 120) {
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(p2.x, p2.y);
              ctx.strokeStyle = isLight
                ? `rgba(12,14,19,${0.06 * (1 - dist / 120)})`
                : `rgba(238,240,245,${0.045 * (1 - dist / 120)})`;
              ctx.lineWidth = 0.5;
              ctx.stroke();
            }
          }
        }
      });

      animId = requestAnimationFrame(drawParticles);
    };

    drawParticles();

    // Mouse-tracking glow + 3D tilt on lock card + background parallax
    const lockCard = document.querySelector('.lock-card');
    const lockScreen = document.getElementById('lock-screen');
    const lockOrb = document.querySelector('.lock-orb-purple');
    const lockCanvas = document.getElementById('lock-particles-canvas');

    if (lockCard && lockScreen) {
      let bgRafId = null;
      let targetBgX = 0, targetBgY = 0;
      let currentBgX = 0, currentBgY = 0;

      // Shared handler for both mouse and touch
      const handleLockPointerMove = (clientX, clientY) => {
        const W = window.innerWidth;
        const H = window.innerHeight;

        // Normalized -0.5 to 0.5
        const nx = (clientX / W) - 0.5;
        const ny = (clientY / H) - 0.5;

        // Card tilt (uses card-relative coords) — refined subtlety on wide split card
        const rect = lockCard.getBoundingClientRect();
        const cardNx = (clientX - rect.left) / rect.width - 0.5;
        const cardNy = (clientY - rect.top) / rect.height - 0.5;
        const tiltStrength = isMobile ? 2 : 3.5;
        const tiltX = cardNy * -tiltStrength;
        const tiltY = cardNx * tiltStrength;
        lockCard.style.transform = `perspective(1200px) rotateX(${tiltX}deg) rotateY(${tiltY}deg) scale3d(1.005, 1.005, 1.005)`;
        lockCard.style.setProperty('--mouse-x', ((cardNx + 0.5) * 100) + '%');
        lockCard.style.setProperty('--mouse-y', ((cardNy + 0.5) * 100) + '%');

        // Background parallax target (opposite direction, slower)
        targetBgX = nx * (isMobile ? -14 : -28);
        targetBgY = ny * (isMobile ? -10 : -22);

        // Orb parallax: moves MORE than background for depth layering
        const orbFactor = isMobile ? 0.5 : 1;
        if (lockOrb) {
          lockOrb.style.transform = `translate(calc(-50% + ${nx * 55 * orbFactor}px), calc(-50% + ${ny * 42 * orbFactor}px))`;
        }
        if (lockCanvas) {
          lockCanvas.style.transform = `translate(${nx * 18 * orbFactor}px, ${ny * 14 * orbFactor}px)`;
        }

        if (!bgRafId) {
          const smoothBg = () => {
            currentBgX += (targetBgX - currentBgX) * 0.08;
            currentBgY += (targetBgY - currentBgY) * 0.08;
            lockScreen.style.backgroundPosition = `calc(50% + ${currentBgX}px) calc(50% + ${currentBgY}px)`;
            lockScreen.style.setProperty('--parallax-x', currentBgX + 'px');
            lockScreen.style.setProperty('--parallax-y', currentBgY + 'px');
            bgRafId = requestAnimationFrame(smoothBg);
          };
          bgRafId = requestAnimationFrame(smoothBg);
        }
      };

      const resetLockParallax = () => {
        if (bgRafId) { cancelAnimationFrame(bgRafId); bgRafId = null; }
        lockCard.style.transition = 'transform 0.6s cubic-bezier(0.16, 1, 0.3, 1)';
        lockCard.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)';
        if (lockOrb) lockOrb.style.transition = 'transform 0.7s cubic-bezier(0.16, 1, 0.3, 1)';
        if (lockOrb) lockOrb.style.transform = 'translate(-50%, -50%)';
        if (lockCanvas) lockCanvas.style.transition = 'transform 0.7s ease';
        if (lockCanvas) lockCanvas.style.transform = 'translate(0px, 0px)';
        lockScreen.style.setProperty('--parallax-x', '0px');
        lockScreen.style.setProperty('--parallax-y', '0px');
        setTimeout(() => {
          lockCard.style.transition = '';
          if (lockOrb) lockOrb.style.transition = '';
          if (lockCanvas) lockCanvas.style.transition = '';
        }, 700);
      };

      // Mouse events
      lockScreen.addEventListener('mousemove', (e) => {
        handleLockPointerMove(e.clientX, e.clientY);
      });
      lockScreen.addEventListener('mouseleave', resetLockParallax);

      // Touch events for mobile tilt/parallax
      lockScreen.addEventListener('touchmove', (e) => {
        const t = e.touches[0];
        if (t) handleLockPointerMove(t.clientX, t.clientY);
      }, { passive: true });
      lockScreen.addEventListener('touchend', resetLockParallax, { passive: true });

      // DeviceOrientation gyroscope for mobile (subtle parallax without touch)
      if (isMobile && window.DeviceOrientationEvent) {
        let gyroEnabled = false;
        const enableGyro = () => {
          if (gyroEnabled) return;
          gyroEnabled = true;

          const onOrientation = (e) => {
            if (!lockScreen || lockScreen.classList.contains('unlocked')) return;
            const gamma = (e.gamma || 0) / 45; // left-right tilt, normalized -1 to 1
            const beta = ((e.beta || 0) - 45) / 45; // front-back tilt, normalized
            const nx = Math.max(-0.5, Math.min(0.5, gamma * 0.5));
            const ny = Math.max(-0.5, Math.min(0.5, beta * 0.5));
            targetBgX = nx * -14;
            targetBgY = ny * -10;
            if (lockOrb) {
              lockOrb.style.transform = `translate(calc(-50% + ${nx * 28}px), calc(-50% + ${ny * 21}px))`;
            }
            if (!bgRafId) {
              const smoothBg = () => {
                currentBgX += (targetBgX - currentBgX) * 0.06;
                currentBgY += (targetBgY - currentBgY) * 0.06;
                lockScreen.style.setProperty('--parallax-x', currentBgX + 'px');
                lockScreen.style.setProperty('--parallax-y', currentBgY + 'px');
                bgRafId = requestAnimationFrame(smoothBg);
              };
              bgRafId = requestAnimationFrame(smoothBg);
            }
          };

          if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
            DeviceOrientationEvent.requestPermission()
              .then(res => { if (res === 'granted') window.addEventListener('deviceorientation', onOrientation, { passive: true }); })
              .catch(() => { });
          } else {
            window.addEventListener('deviceorientation', onOrientation, { passive: true });
          }
        };
        // Try to enable gyro on first interaction (iOS requires user gesture)
        lockScreen.addEventListener('touchstart', enableGyro, { once: true, passive: true });
      }
    }

    // Pause lock particles when hidden, restart if locked again
    const observer = new MutationObserver(() => {
      const ls = document.getElementById('lock-screen');
      if (!ls) return;
      if (ls.classList.contains('unlocked')) {
        if (animId) {
          cancelAnimationFrame(animId);
          animId = null;
        }
        this._initHeroParallax();
      } else if (!animId) {
        drawParticles();
      }
    });
    const lockScreenEl = document.getElementById('lock-screen');
    if (lockScreenEl) {
      observer.observe(lockScreenEl, { attributes: true, attributeFilter: ['class'] });
    }
  },

  // Hero background parallax — aura + dust shift with mouse AND touch
  _initHeroParallax() {
    if (this._heroParallaxBound) return;
    const hero = document.getElementById('hero-showcase-container');
    const aura = hero ? hero.querySelector('.hero-radial-aura') : null;
    const dust = hero ? hero.querySelector('.hero-dust-field') : null;
    if (!hero || !aura) return;
    this._heroParallaxBound = true;

    const isMobile = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
    let heroRafId = null;
    let hTargetX = 0, hTargetY = 0;
    let hCurrentX = 0, hCurrentY = 0;

    const stepAura = () => {
      hCurrentX += (hTargetX - hCurrentX) * 0.06;
      hCurrentY += (hTargetY - hCurrentY) * 0.06;
      aura.style.transform = `translate(${hCurrentX.toFixed(2)}px, calc(-50% + ${hCurrentY.toFixed(2)}px))`;
      if (Math.abs(hTargetX - hCurrentX) < 0.05 && Math.abs(hTargetY - hCurrentY) < 0.05) {
        heroRafId = null;
        return;
      }
      heroRafId = requestAnimationFrame(stepAura);
    };

    const handleHeroPointerMove = (clientX, clientY) => {
      const heroRect = hero.getBoundingClientRect();
      if (clientY < heroRect.top - 100 || clientY > heroRect.bottom + 100) return;

      const nx = (clientX / window.innerWidth) - 0.5;
      const ny = (clientY / window.innerHeight) - 0.5;

      // Aura shifts — reduced on mobile for subtlety
      const auraFactor = isMobile ? 0.5 : 1;
      hTargetX = nx * 40 * auraFactor;
      hTargetY = ny * 30 * auraFactor;

      if (dust) {
        dust.style.transform = `translate(${nx * -18 * auraFactor}px, ${ny * -14 * auraFactor}px)`;
      }

      if (!heroRafId) {
        heroRafId = requestAnimationFrame(stepAura);
      }
    };

    // Mouse parallax
    window.addEventListener('mousemove', (e) => {
      handleHeroPointerMove(e.clientX, e.clientY);
    }, { passive: true });

    // Touch parallax
    hero.addEventListener('touchmove', (e) => {
      const t = e.touches[0];
      if (t) handleHeroPointerMove(t.clientX, t.clientY);
    }, { passive: true });

    // Gyroscope parallax for mobile (works passively without touch)
    if (isMobile && window.DeviceOrientationEvent) {
      let gyroActive = false;
      const enableHeroGyro = () => {
        if (gyroActive) return;
        gyroActive = true;

        const onHeroOrientation = (e) => {
          const heroRect = hero.getBoundingClientRect();
          // Only apply when hero is roughly visible
          if (heroRect.bottom < -200 || heroRect.top > window.innerHeight + 200) return;
          const gamma = (e.gamma || 0) / 45;
          const beta = ((e.beta || 0) - 45) / 45;
          const nx = Math.max(-0.5, Math.min(0.5, gamma * 0.4));
          const ny = Math.max(-0.5, Math.min(0.5, beta * 0.4));
          hTargetX = nx * 22;
          hTargetY = ny * 16;
          if (dust) {
            dust.style.transform = `translate(${nx * -10}px, ${ny * -8}px)`;
          }
          if (!heroRafId) {
            heroRafId = requestAnimationFrame(stepAura);
          }
        };

        if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
          DeviceOrientationEvent.requestPermission()
            .then(res => { if (res === 'granted') window.addEventListener('deviceorientation', onHeroOrientation, { passive: true }); })
            .catch(() => { });
        } else {
          window.addEventListener('deviceorientation', onHeroOrientation, { passive: true });
        }
      };
      // iOS requires user gesture for DeviceOrientationEvent
      document.addEventListener('touchstart', enableHeroGyro, { once: true, passive: true });
    }
  },



  setLockView() {
    const googleView = document.getElementById('lock-view-google');
    const titleEl = document.getElementById('lock-card-title');
    const subtitleEl = document.getElementById('lock-card-subtitle');

    if (googleView) googleView.style.display = 'flex';

    if (titleEl && subtitleEl) {
      titleEl.innerHTML = 'Welcome <span class="font-serif-italic">back.</span>';
      subtitleEl.innerText = 'Sign in with your TIET Google ID to enter your campus workspace.';
    }

    this.clearLockAlert();
  },

  showLockAlert(message) {
    const alertEl = document.getElementById('lock-auth-alert');
    const alertText = document.getElementById('lock-auth-alert-text');
    if (!alertEl || !alertText) return;
    alertText.innerText = message;
    alertEl.style.display = 'none';
    void alertEl.offsetWidth;
    alertEl.style.display = 'flex';
  },

  clearLockAlert() {
    const alertEl = document.getElementById('lock-auth-alert');
    if (alertEl) alertEl.style.display = 'none';
  },

  getOnboardedAccounts() {
    try {
      return JSON.parse(localStorage.getItem('thapar_onboarded_accounts') || '{}') || {};
    } catch (e) {
      return {};
    }
  },

  getAccountOnboarding(email) {
    const clean = (email || '').trim().toLowerCase();
    if (!clean) return null;
    const map = this.getOnboardedAccounts();
    return map[clean] || null;
  },

  saveAccountOnboarding(email, name, group, extra = {}) {
    const clean = (email || '').trim().toLowerCase();
    if (!clean) return;
    const map = this.getOnboardedAccounts();
    const existing = map[clean] || {};
    map[clean] = {
      ...existing,
      ...(name !== undefined ? { name } : {}),
      ...(group !== undefined ? { group } : {}),
      ...extra,
      updatedAt: Date.now()
    };
    localStorage.setItem('thapar_onboarded_accounts', JSON.stringify(map));
  },

  populateBatchDatalist() {
    const dl = document.getElementById('onboard-group-list');
    if (!dl) return;
    const groups = (window.TimetableModule && Array.isArray(window.TimetableModule.allGroups))
      ? window.TimetableModule.allGroups
      : [];
    if (!groups.length || dl.children.length === groups.length) return;
    dl.innerHTML = groups.map(g => `<option value="${g}"></option>`).join('');
  },

  openOnboardingModal(email, defaultName = '', defaultGroup = '') {
    this.populateBatchDatalist();
    const emailText = document.getElementById('onboard-email-text');
    const nameInput = document.getElementById('onboard-name-input');
    const batchInput = document.getElementById('onboard-batch-input');
    if (emailText) emailText.textContent = email || 'Verified @thapar.edu';
    if (nameInput) nameInput.value = defaultName && defaultName !== 'TIET Student' ? defaultName : '';
    if (batchInput) batchInput.value = defaultGroup || '';
    this._onboardingEmail = (email || '').trim().toLowerCase();
    this.openModal('modal-onboarding');
    setTimeout(() => {
      if (nameInput) nameInput.focus();
    }, 180);
  },

  signInWithCampusEmail(email, googleName = '', fromGoogleOAuth = false) {
    if (!fromGoogleOAuth) {
      this.showLockAlert('Please sign in through Google using a verified @thapar.edu email ID.');
      this.showToast('❌ Google Sign-In with a @thapar.edu email ID is required.', 'error');
      return false;
    }

    const check = window.THAPAR_DATA.verifyThaparCampusLogin(email, googleName);

    if (!check.valid) {
      this.showLockAlert(check.reason);
      this.showToast(`❌ ${check.reason}`, 'error');
      return false;
    }

    this.clearLockAlert();
    const cs = window.THAPAR_DATA.counsellingStatus;
    const realGoogleName = googleName && googleName.trim() ? googleName.trim() : '';
    let name = realGoogleName || check.student?.name || 'TIET Student';
    let branch = check.student?.branch || 'BE / B.Tech (TIET Patiala)';
    let sem = check.student?.semester || 1;
    let group = check.student?.group || '';

    if (check.isCounsellingAccount) {
      if (!realGoogleName) {
        name = cs.applicantName.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
      }
      branch = cs.allottedBranch;
      sem = cs.semester;
      group = cs.classGroup;
    }

    let hostel = 'TIET Hostel';
    let targetAttendance = 75;

    const savedOnboard = this.getAccountOnboarding(check.email);
    const needsOnboarding = !savedOnboard;
    if (savedOnboard) {
      if (savedOnboard.name) name = savedOnboard.name;
      if (savedOnboard.group) group = savedOnboard.group;
      if (savedOnboard.rollNumber) check.roll = savedOnboard.rollNumber;
      if (savedOnboard.branch) branch = savedOnboard.branch;
      if (savedOnboard.hostel) hostel = savedOnboard.hostel;
      if (savedOnboard.semester) sem = savedOnboard.semester;
      if (savedOnboard.targetAttendance) targetAttendance = savedOnboard.targetAttendance;
    }

    // Preserve any semester already saved in AttendanceModule storage for returning accounts
    const suffix = '_' + check.email.replace(/[^a-z0-9]/g, '_');
    const savedSemRaw = localStorage.getItem(`thapar_current_semester${suffix}`);
    if (!needsOnboarding && savedSemRaw) {
      sem = parseInt(savedSemRaw, 10) || sem;
    }

    this.unlockPortal(name, check.roll || '', branch, hostel, sem, group, check.email, needsOnboarding, targetAttendance);
    return true;
  },

  googleClientId: '1003399788220-hcjf9d1uqrj042s8b9afivi354s78o0c.apps.googleusercontent.com',

  getGoogleClientId() {
    return window.THAPAR_GOOGLE_CLIENT_ID || this.googleClientId;
  },

  setGoogleBtnBusy(isBusy, label = 'Opening Google...') {
    const googleBtn = document.getElementById('btn-google-signin');
    if (!googleBtn) return;
    googleBtn.disabled = !!isBusy;
    googleBtn.style.opacity = isBusy ? '0.78' : '1';
    const labelSpan = googleBtn.querySelector('span');
    if (labelSpan) {
      labelSpan.textContent = isBusy ? label : 'Sign in with Google';
    }
  },

  getGoogleRedirectUri() {
    // Verified authorized OAuth redirect URI on Google Cloud Console (no trailing slash)
    if (window.location.origin === 'https://thapar-pulse.vercel.app') {
      return 'https://thapar-pulse.vercel.app';
    }
    return null;
  },

  _generateOAuthState() {
    try {
      if (window.crypto && window.crypto.getRandomValues) {
        const bytes = new Uint8Array(16);
        window.crypto.getRandomValues(bytes);
        return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (e) { }
    return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
  },

  _revokeGoogleAccessToken(accessToken) {
    if (!accessToken) return;
    try {
      if (window.google?.accounts?.oauth2?.revoke) {
        window.google.accounts.oauth2.revoke(accessToken, () => { });
      }
    } catch (e) { }
    try {
      fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(accessToken)}`, {
        method: 'POST',
        mode: 'no-cors'
      }).catch(() => { });
    } catch (e) { }
  },

  async _verifyGoogleAccessToken(accessToken) {
    if (!accessToken) {
      this.showLockAlert('Google sign-in did not return an access token. Please try again with your @thapar.edu account.');
      this.showToast('❌ Google sign-in failed. Please try again.', 'error');
      return false;
    }

    try {
      const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (!res.ok) throw new Error('UserInfo fetch failed');
      const profile = await res.json();
      const email = (profile.email || '').trim().toLowerCase();
      const emailVerified = profile.email_verified !== false && profile.verified_email !== false;

      if (!email || !emailVerified || !window.THAPAR_DATA.isThaparEmail(email)) {
        this._revokeGoogleAccessToken(accessToken);
        const errMsg = !emailVerified
          ? `Access Denied: '${email || 'selected account'}' is not verified by Google. Only verified @thapar.edu Google accounts are permitted.`
          : `Access Denied: '${email || 'selected account'}' does not end with @thapar.edu. Only @thapar.edu Google accounts are permitted.`;
        this.showLockAlert(errMsg);
        this.showToast('❌ Only @thapar.edu Google accounts are permitted.', 'error');
        return false;
      }

      const googleFullName = (profile.name || [profile.given_name, profile.family_name].filter(Boolean).join(' ') || '').trim();
      return this.signInWithCampusEmail(email, googleFullName, true);
    } catch (err) {
      this.showLockAlert('Unable to verify your Google account. Please try again.');
      this.showToast('❌ Unable to verify Google account', 'error');
      return false;
    }
  },

  startGoogleRedirectOAuth() {
    const clientId = this.getGoogleClientId();
    const redirectUri = this.getGoogleRedirectUri();
    if (!clientId || !redirectUri) return false;

    const state = this._generateOAuthState();
    try {
      sessionStorage.setItem('thapar_oauth_state', state);
    } catch (e) {
      return false;
    }

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'token',
      scope: 'openid email profile',
      include_granted_scopes: 'true',
      prompt: 'select_account',
      hd: 'thapar.edu',
      state
    });

    this.setGoogleBtnBusy(true, 'Redirecting to Google...');
    window.location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
    return true;
  },

  handleGoogleRedirectCallback() {
    const rawHash = window.location.hash ? window.location.hash.slice(1) : '';
    if (!rawHash || (!rawHash.includes('access_token=') && !rawHash.includes('error='))) {
      return 'none';
    }

    const hashParams = new URLSearchParams(rawHash);
    const accessToken = hashParams.get('access_token') || '';
    const oauthError = hashParams.get('error') || '';
    const returnedState = hashParams.get('state') || '';

    let expectedState = '';
    try {
      expectedState = sessionStorage.getItem('thapar_oauth_state') || '';
      sessionStorage.removeItem('thapar_oauth_state');
    } catch (e) { }

    // Always strip OAuth tokens/errors from URL bar immediately
    try {
      window.history.replaceState(null, document.title, window.location.pathname + window.location.search);
    } catch (e) { }

    if (!expectedState || returnedState !== expectedState) {
      this.showLockAlert('Sign-in session expired or did not match. Please tap Sign in with Google again using your @thapar.edu email.');
      this.showToast('⚠ Sign-in session expired. Please try again.', 'info');
      return 'error';
    }

    if (oauthError) {
      const msg = oauthError === 'access_denied'
        ? 'Google sign-in was cancelled. Please select a @thapar.edu account.'
        : 'Google sign-in failed. Only @thapar.edu Google accounts are permitted.';
      this.showLockAlert(msg);
      this.showToast(`❌ ${msg}`, 'error');
      return 'error';
    }

    if (accessToken) {
      this.clearLockAlert();
      this.setGoogleBtnBusy(true, 'Verifying @thapar.edu...');
      this._verifyGoogleAccessToken(accessToken).finally(() => {
        if (localStorage.getItem('thapar_is_authenticated') !== 'true') {
          this.setGoogleBtnBusy(false);
        }
      });
      return 'pending';
    }

    return 'none';
  },

  decodeJwtPayload(token) {
    const part = (token || '').split('.')[1] || '';
    let base64 = part.replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) base64 += '=';
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = typeof TextDecoder !== 'undefined'
      ? new TextDecoder().decode(bytes)
      : decodeURIComponent(escape(binary));
    return JSON.parse(json);
  },

  _handleGoogleCredentialResponse(response) {
    this.setGoogleBtnBusy(false);
    try {
      const payload = this.decodeJwtPayload(response?.credential || '');
      const email = (payload.email || '').trim().toLowerCase();
      const emailVerified = payload.email_verified !== false;
      if (!email || !emailVerified || !window.THAPAR_DATA.isThaparEmail(email)) {
        try {
          if (window.google?.accounts?.id?.disableAutoSelect) {
            window.google.accounts.id.disableAutoSelect();
          }
          if (window.google?.accounts?.id?.revoke && payload.sub) {
            window.google.accounts.id.revoke(payload.sub, () => { });
          }
        } catch (e) { }
        const errMsg = !emailVerified
          ? `Access Denied: '${email || 'selected account'}' is not a verified Google email. Only verified @thapar.edu Google accounts are permitted.`
          : `Access Denied: '${email || 'selected account'}' does not end with @thapar.edu. Only @thapar.edu Google accounts are permitted.`;
        this.showLockAlert(errMsg);
        this.showToast('❌ Only @thapar.edu Google accounts are permitted.', 'error');
        return;
      }
      const googleFullName = (payload.name || [payload.given_name, payload.family_name].filter(Boolean).join(' ') || '').trim();
      this.signInWithCampusEmail(email, googleFullName, true);
    } catch (err) {
      this.showLockAlert('Google sign-in failed. Only verified @thapar.edu Google accounts are permitted.');
      this.showToast('❌ Google sign-in failed. Only @thapar.edu accounts are permitted.', 'error');
    }
  },

  renderGoogleSignInButton() {
    const customBtn = document.getElementById('btn-google-signin');
    if (customBtn) customBtn.style.display = 'inline-flex';
    return true;
  },

  triggerGooglePopup() {
    this.clearLockAlert();

    // Primary on production: direct same-tab accounts.google.com OAuth2 chooser
    // (works even when popup blockers or ad-blockers block accounts.google.com/gsi/client)
    if (this.getGoogleRedirectUri() && this.startGoogleRedirectOAuth()) {
      return;
    }

    // Secondary (localhost / preview origins): Google OAuth2 Token Client popup
    if (window.google && window.google.accounts && window.google.accounts.oauth2 && !this._googleTokenClient) {
      this.initGoogleAuthIntegration(this.getGoogleClientId());
    }

    if (this._googleTokenClient) {
      try {
        this.setGoogleBtnBusy(true, 'Opening Google...');
        if (this._googleBusySafetyTimer) clearTimeout(this._googleBusySafetyTimer);
        this._googleBusySafetyTimer = setTimeout(() => {
          const btn = document.getElementById('btn-google-signin');
          if (btn && btn.disabled) this.setGoogleBtnBusy(false);
        }, 45000);
        this._googleTokenClient.requestAccessToken({ prompt: 'select_account' });
        return;
      } catch (e) {
        if (this._googleBusySafetyTimer) clearTimeout(this._googleBusySafetyTimer);
        this.setGoogleBtnBusy(false);
        this.showLockAlert(`Google Sign-In could not open (${e && e.message ? e.message : 'browser restriction'}). Please allow accounts.google.com popups and try again using your @thapar.edu email.`);
        this.showToast('⚠ Google Sign-In could not open. Please try again.', 'info');
        return;
      }
    }

    // Retry loading GIS script if it previously failed or hasn't finished yet
    if (this._gsiLoadFailed) {
      this._gsiLoadFailed = false;
      this.initGoogleAuthIntegration(this.getGoogleClientId(), true);
      this.showLockAlert('Google Sign-In script was blocked or failed to load. Please disable ad-blockers for accounts.google.com, allow popups, and tap Sign in with Google again using your @thapar.edu email.');
      this.showToast('⚠ Retrying Google Sign-In SDK...', 'info');
      return;
    }

    this.initGoogleAuthIntegration(this.getGoogleClientId());
    this.showLockAlert('Google Sign-In is still loading or blocked. Please wait a second, allow accounts.google.com popups, and tap Sign in with Google again using your @thapar.edu email.');
    this.showToast('⚠ Please wait a moment and tap Sign in with Google again.', 'info');
  },

  initGoogleAuthIntegration(clientId, forceReload = false) {
    if (!clientId) return;
    const scriptId = 'google-gsi-sdk';

    const setupGsi = () => {
      if (!window.google || !window.google.accounts || !window.google.accounts.oauth2) return false;

      if (!this._googleTokenClient) {
        try {
          this._googleTokenClient = window.google.accounts.oauth2.initTokenClient({
            client_id: clientId,
            scope: 'openid email profile',
            hd: 'thapar.edu',
            callback: async (tokenResponse) => {
              if (this._googleBusySafetyTimer) clearTimeout(this._googleBusySafetyTimer);
              this.setGoogleBtnBusy(false);
              if (!tokenResponse || tokenResponse.error) {
                const msg = tokenResponse?.error === 'access_denied'
                  ? 'Google sign-in was cancelled. Please select a @thapar.edu account.'
                  : 'Google sign-in failed. Only @thapar.edu Google accounts are permitted.';
                this.showLockAlert(msg);
                this.showToast(`❌ ${msg}`, 'error');
                return;
              }
              await this._verifyGoogleAccessToken(tokenResponse.access_token);
            },
            error_callback: (err) => {
              if (this._googleBusySafetyTimer) clearTimeout(this._googleBusySafetyTimer);
              this.setGoogleBtnBusy(false);
              if (err && err.type === 'popup_closed') return;
              if (err && err.type === 'popup_failed_to_open') {
                if (this.getGoogleRedirectUri() && this.startGoogleRedirectOAuth()) return;
                this.showLockAlert('Popup blocked by browser. Please allow popups for this site and click Sign in with Google again using your @thapar.edu ID.');
                this.showToast('⚠ Browser blocked popup — allow popups for accounts.google.com', 'info');
                return;
              }
              this.showLockAlert('Google Sign-In window could not open. Only verified @thapar.edu Google accounts are permitted.');
            }
          });
        } catch (e) {
          this._googleTokenClient = null;
          return false;
        }
      }

      this._gsiLoadFailed = false;
      return !!this._googleTokenClient;
    };

    if (setupGsi()) {
      return;
    }

    const scheduleGsiPoll = () => {
      if (this._gsiPollTimer) return;
      let attempts = 0;
      this._gsiPollTimer = setInterval(() => {
        attempts++;
        if (setupGsi() || attempts >= 40) {
          clearInterval(this._gsiPollTimer);
          this._gsiPollTimer = null;
        }
      }, 250);
    };

    const existingScript = document.getElementById(scriptId);
    if (existingScript && !forceReload) {
      existingScript.addEventListener('load', setupGsi, { once: true });
      existingScript.addEventListener('error', () => { this._gsiLoadFailed = true; }, { once: true });
      scheduleGsiPoll();
      return;
    }

    const existingGlobalGsi = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
    if (existingGlobalGsi && !forceReload) {
      existingGlobalGsi.addEventListener('load', setupGsi, { once: true });
      existingGlobalGsi.addEventListener('error', () => { this._gsiLoadFailed = true; }, { once: true });
      window.addEventListener('load', setupGsi, { once: true });
      scheduleGsiPoll();
      return;
    }

    if (forceReload && existingScript) {
      existingScript.remove();
    }

    const s = document.createElement('script');
    s.id = scriptId;
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = setupGsi;
    s.onerror = () => { this._gsiLoadFailed = true; };
    document.head.appendChild(s);
    scheduleGsiPoll();
  },

  initAuth() {
    let isAuth = localStorage.getItem('thapar_is_authenticated');
    const lockScreen = document.getElementById('lock-screen');
    const googleBtn = document.getElementById('btn-google-signin');

    // Reset button state when navigating back via browser bfcache
    if (!this._pageshowAuthBound) {
      this._pageshowAuthBound = true;
      window.addEventListener('pageshow', (e) => {
        if (e.persisted) {
          if (this._googleBusySafetyTimer) clearTimeout(this._googleBusySafetyTimer);
          this.setGoogleBtnBusy(false);
        }
      });
    }

    // Ensure lock view is set before redirect callback so OAuth alerts are never cleared
    this.setLockView('google');

    // Handle direct accounts.google.com OAuth redirect return (#access_token=... or #error=...)
    const redirectResult = this.handleGoogleRedirectCallback();
    if (redirectResult === 'pending' || redirectResult === 'error') {
      isAuth = 'false';
      localStorage.setItem('thapar_is_authenticated', 'false');
    }

    // Enforce strict @thapar.edu Google session & auto-heal any stale legacy profile mismatches
    const savedProfileRaw = localStorage.getItem('thapar_user_profile');
    if (savedProfileRaw) {
      try {
        let parsed = JSON.parse(savedProfileRaw);
        if (!parsed.email || !window.THAPAR_DATA.isThaparEmail(parsed.email)) {
          isAuth = 'false';
          localStorage.setItem('thapar_is_authenticated', 'false');
          localStorage.removeItem('thapar_user_profile');
        } else {
          const cleanEmail = parsed.email.trim().toLowerCase();
          const counsEmails = window.THAPAR_DATA.studentRegistry['1026020074']?.emails || [];
          const isCounsEmail = counsEmails.some(e => e.toLowerCase() === cleanEmail);
          const hasOnboarded = !!this.getAccountOnboarding(cleanEmail);
          if (!hasOnboarded && !isCounsEmail && parsed.rollNumber === '1026020074') {
            const healed = window.THAPAR_DATA.verifyThaparCampusLogin(cleanEmail);
            if (healed.valid) {
              parsed = {
                ...parsed,
                name: healed.student.name,
                email: healed.email,
                rollNumber: healed.roll || '',
                branch: healed.student.branch,
                semester: healed.student.semester,
                group: healed.student.group || ''
              };
              localStorage.setItem('thapar_user_profile', JSON.stringify(parsed));
            }
          }
          window.THAPAR_DATA.userProfile = { ...window.THAPAR_DATA.userProfile, ...parsed };
        }
      } catch (e) {
        isAuth = 'false';
        localStorage.setItem('thapar_is_authenticated', 'false');
      }
    } else if (isAuth === 'true') {
      isAuth = 'false';
      localStorage.setItem('thapar_is_authenticated', 'false');
    }

    // Live Google Identity Services OAuth Client ID (Web application)
    const configuredClientId = this.getGoogleClientId();
    if (configuredClientId) {
      this.initGoogleAuthIntegration(configuredClientId);
    }

    // Google Sign-In Entry (fallback click if GSI iframe has not mounted yet)
    if (googleBtn) {
      googleBtn.addEventListener('click', () => {
        this.triggerGooglePopup();
      });
    }

    if (isAuth === 'true' && lockScreen) {
      lockScreen.classList.add('unlocked');
    } else if (lockScreen) {
      lockScreen.classList.remove('unlocked');
    }
  },

  unlockPortal(name, roll, branch, hostel, semester = 1, group = '', email = '', needsOnboarding = false, targetAttendance = 75) {
    const lockScreen = document.getElementById('lock-screen');
    const countdownOverlay = document.getElementById('countdown-overlay');

    // Store pending data and set exact active semester key before loadState runs
    this._pendingUnlock = { name, roll, branch, hostel, semester, group, email, needsOnboarding, targetAttendance };
    const cleanSem = parseInt(semester, 10) || 1;
    if (email && !needsOnboarding) {
      const unlockSuffix = '_' + email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
      if (!localStorage.getItem(`thapar_current_semester${unlockSuffix}`)) {
        localStorage.setItem(`thapar_current_semester${unlockSuffix}`, String(cleanSem));
      }
    }
    window.THAPAR_DATA.userProfile = {
      ...window.THAPAR_DATA.userProfile,
      name,
      rollNumber: roll,
      branch,
      hostel,
      semester,
      group,
      targetAttendance,
      ...(email ? { email } : {})
    };
    this.updateProfileUI();

    // Hide lock screen first
    if (lockScreen) {
      lockScreen.classList.add('unlocked');
    }

    // Show luxury minimalist countdown overlay
    if (countdownOverlay) {
      countdownOverlay.classList.remove('curtain-exit');
      countdownOverlay.classList.add('active');
      const centerContent = document.getElementById('loading-center-content');
      if (centerContent) centerContent.classList.remove('fade-out');
      this._startCountdown();
    } else {
      // Fallback: no overlay, just unlock directly
      this._finalizeUnlock();
    }
  },

  _startCountdown() {
    const numberEl = document.getElementById('countdown-number');
    const fillEl = document.getElementById('countdown-bar-fill');
    const centerContent = document.getElementById('loading-center-content');
    const overlay = document.getElementById('countdown-overlay');

    if (fillEl) fillEl.style.transform = 'scaleX(0)';
    if (numberEl) numberEl.textContent = '1';

    // Cinematic duration ~2.6 seconds (fluid, responsive, luxury feel)
    const duration = 2600;
    let startTime = null;

    const animate = (timestamp) => {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(1, elapsed / duration);

      // Smooth cubic easing (power2.inOut)
      const easedProgress = progress < 0.5
        ? 2 * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 2) / 2;

      // Count up from 1 -> 100
      const currentNumber = Math.min(100, Math.max(1, Math.round(1 + 99 * easedProgress)));

      if (numberEl) {
        numberEl.textContent = String(currentNumber);
      }

      if (fillEl) {
        fillEl.style.transform = `scaleX(${easedProgress})`;
      }

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        // Process complete at 100!
        if (numberEl) numberEl.textContent = '100';
        if (fillEl) fillEl.style.transform = 'scaleX(1)';

        // 1. Text elements translate slightly up & fade out
        setTimeout(() => {
          if (centerContent) centerContent.classList.add('fade-out');

          // 2. Stage curtain wipe lifts upward
          setTimeout(() => {
            if (overlay) {
              overlay.classList.add('curtain-exit');
            }

            // 3. Finalize unlock underneath the lifting curtain
            setTimeout(() => {
              this._finalizeUnlock();

              // Reset overlay after curtain exit transition finishes
              setTimeout(() => {
                if (overlay) {
                  overlay.classList.remove('active', 'curtain-exit');
                }
                if (centerContent) {
                  centerContent.classList.remove('fade-out');
                }
                if (fillEl) {
                  fillEl.style.transform = 'scaleX(0)';
                }
              }, 1200);
            }, 300);
          }, 300);
        }, 200);
      }
    };

    // Begin countdown
    requestAnimationFrame(animate);
  },

  _finalizeUnlock() {
    const data = this._pendingUnlock;
    if (!data) return;

    const { name, roll, branch, hostel, semester, group, email, needsOnboarding, targetAttendance } = data;

    // Create and attach dynamic shockwave ripple for cinematic unlock
    const shockwave = document.createElement('div');
    shockwave.className = 'unlock-shockwave';
    document.body.appendChild(shockwave);
    setTimeout(() => shockwave.remove(), 1000);

    // Save to user profile without resetting/switching attendance before loadState runs
    this.saveProfile({
      name,
      rollNumber: roll,
      branch,
      hostel,
      semester,
      group,
      targetAttendance,
      ...(email ? { email } : {})
    }, true, true);

    // First login sets attendance to 0; returning users restore their exact saved attendance record
    if (window.AttendanceModule) {
      if (needsOnboarding && typeof window.AttendanceModule.resetForFirstLogin === 'function' && !window.AttendanceModule.hasRecordedClasses()) {
        window.AttendanceModule.resetForFirstLogin(group);
      } else {
        window.AttendanceModule.loadState();
        window.AttendanceModule.render();
      }
    }

    // Auto-select Class Group in Timetable
    if (window.TimetableModule && group) {
      setTimeout(() => {
        window.TimetableModule.selectGroup(group);
      }, 250);
    }

    localStorage.setItem('thapar_is_authenticated', 'true');

    // Trigger dashboard cascade entrance animations
    const dashboard = document.getElementById('tab-dashboard');
    if (dashboard) {
      dashboard.classList.remove('active');
      void dashboard.offsetWidth; // trigger DOM reflow
      dashboard.classList.add('active');
    }

    // Animate overall attendance metric strictly from current user's real aggregate (0% on first login)
    if (window.AttendanceModule) {
      const metrics = window.AttendanceModule.getOverallMetrics();
      if (metrics.totalClasses > 0) {
        this.animateNumberCounter('metric-overall-pct', 0, metrics.overallPct, '%', 900);
      }
    }

    this._pendingUnlock = null;

    // Trigger elastic wave entrance across the Text Pressure hero logo + particle assembly
    this.playHeroEntrance(true);
    setTimeout(() => {
      this.triggerLogoEntrance();
    }, 250);

    // First-time login: ask for display name & batch no. before showing corner popups
    if (needsOnboarding) {
      setTimeout(() => {
        this.openOnboardingModal(email, name, group);
      }, 350);
    } else {
      this.showToast(`Welcome, ${name}! ThaparPulse is unlocked ⚡`, 'success');
      this.initFloatingPopups();
    }
  },

  initHeroDust() {
    const field = document.getElementById('hero-dust-field');
    if (!field || field.children.length > 0) return;

    // Generate floating dust particles inspired by the Instagram reel
    const DUST_COUNT = 22;
    for (let i = 0; i < DUST_COUNT; i++) {
      const p = document.createElement('div');
      p.className = 'hero-dust';
      const size = (Math.random() * 2.2 + 1.2).toFixed(1);
      const isCrimson = Math.random() > 0.45;
      const top = Math.random() * 90 + 5;
      const left = Math.random() * 92 + 4;
      const duration = (Math.random() * 3.5 + 5.5).toFixed(1);
      const delay = (Math.random() * 4).toFixed(1);

      p.style.width = `${size}px`;
      p.style.height = `${size}px`;
      p.dataset.tone = isCrimson ? 'crimson' : (i % 3 === 0 ? 'teal' : 'neutral');
      p.style.top = `${top}%`;
      p.style.left = `${left}%`;
      p.style.animationDuration = `${duration}s`;
      p.style.animationDelay = `${delay}s`;
      field.appendChild(p);
    }

    this.syncHeroDustTheme();
  },

  syncHeroDustTheme() {
    const field = document.getElementById('hero-dust-field');
    if (!field) return;
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const lightColors = [
      'rgba(66, 133, 244, 0.55)',
      'rgba(234, 67, 53, 0.52)',
      'rgba(52, 168, 83, 0.52)'
    ];
    const darkColors = [
      'rgba(66, 133, 244, 0.55)',
      'rgba(234, 67, 53, 0.55)',
      'rgba(238, 240, 245, 0.35)'
    ];
    field.querySelectorAll('.hero-dust').forEach((p, idx) => {
      const palette = isLight ? lightColors : darkColors;
      p.style.background = palette[idx % palette.length];
    });
  },

  // ============================================================
  // 4-COLOR CONIC SPINNING CURSOR (GDG IIITA STYLE)
  // ============================================================
  initGhostCursor() {
    if (window.matchMedia('(hover: none)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const container = document.getElementById('custom-cursor-container');
    const ring = document.getElementById('custom-cursor-ring');
    const labelEl = document.getElementById('gdg-cursor-label');
    if (!container || !ring) return;

    document.body.classList.add('custom-cursor-enabled');

    let mouseX = window.innerWidth / 2;
    let mouseY = window.innerHeight / 2;
    let curX = mouseX;
    let curY = mouseY;
    let lastRenderedX = NaN;
    let lastRenderedY = NaN;
    let cursorVisible = false;

    const HOVER_SELECTORS = 'a, button, [role="button"], [data-cursor], .nav-item, .header-action-btn, .bar-icon-btn, .gdg-wing-card, .hero-scroll-trigger, .mobile-nav-btn, label[for], select';
    const TEXT_SELECTORS = 'input:not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable]';

    const updateCursorTarget = (el) => {
      if (!el || typeof el.closest !== 'function') return;
      const textTarget = el.closest(TEXT_SELECTORS);
      if (textTarget) {
        ring.classList.add('cursor-text-hover');
        ring.classList.remove('cursor-hover', 'cursor-label');
        if (labelEl) labelEl.textContent = '';
        return;
      }
      const interactive = el.closest(HOVER_SELECTORS);
      if (interactive) {
        const customLabel = interactive.dataset?.cursorLabel || '';
        if (customLabel && labelEl) {
          labelEl.textContent = customLabel;
          ring.classList.add('cursor-label');
          ring.classList.remove('cursor-hover', 'cursor-text-hover');
        } else {
          if (labelEl) labelEl.textContent = '';
          ring.classList.add('cursor-hover');
          ring.classList.remove('cursor-label', 'cursor-text-hover');
        }
      } else {
        if (labelEl) labelEl.textContent = '';
        ring.classList.remove('cursor-hover', 'cursor-label', 'cursor-text-hover');
      }
    };

    window.addEventListener('mousemove', (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (!cursorVisible) {
        cursorVisible = true;
        curX = mouseX;
        curY = mouseY;
        container.classList.add('cursor-active');
      }
      updateCursorTarget(e.target);
    }, { passive: true });

    document.addEventListener('mousedown', () => {
      ring.classList.add('cursor-click');
    });
    document.addEventListener('mouseup', () => {
      ring.classList.remove('cursor-click');
    });
    document.addEventListener('mouseleave', () => {
      container.classList.remove('cursor-active');
      cursorVisible = false;
    });

    const loop = () => {
      const dx = mouseX - curX;
      const dy = mouseY - curY;
      if (Math.abs(dx) < 0.08 && Math.abs(dy) < 0.08) {
        curX = mouseX;
        curY = mouseY;
      } else {
        curX += dx * 0.32;
        curY += dy * 0.32;
      }
      const rx = Math.round(curX * 100) / 100;
      const ry = Math.round(curY * 100) / 100;
      if (rx !== lastRenderedX || ry !== lastRenderedY) {
        lastRenderedX = rx;
        lastRenderedY = ry;
        container.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  },

  initHeroWordRotator() {
    const el = document.getElementById('hero-rotating-word');
    if (!el) return;
    const phrases = [
      { word: 'attendance', color: 'var(--g-blue)' },
      { word: 'cab pools', color: 'var(--g-green)' },
      { word: 'mess menus', color: 'var(--g-red)' },
      { word: 'past papers', color: 'var(--g-yellow-ink)' },
      { word: 'timetables', color: 'var(--g-green)' },
      { word: 'campus life', color: 'var(--g-red)' }
    ];
    let idx = 0;
    if (this._wordRotateTimer) clearInterval(this._wordRotateTimer);
    this._wordRotateTimer = setInterval(() => {
      const parent = el.parentElement;
      if (parent) {
        const ghost = el.cloneNode(true);
        ghost.removeAttribute('id');
        ghost.setAttribute('aria-hidden', 'true');
        parent.appendChild(ghost);
        void ghost.offsetWidth;
        ghost.classList.add('is-exiting');
        setTimeout(() => ghost.remove(), 580);
      }
      idx = (idx + 1) % phrases.length;
      const next = phrases[idx];
      el.textContent = next.word;
      el.style.color = next.color;
      el.classList.remove('is-exiting');
      el.classList.add('is-entering');
      void el.offsetWidth;
      el.classList.remove('is-entering');
    }, 2800);
  },

  initParticleMarkStage() {
    const canvas = document.getElementById('gdg-particle-canvas');
    if (!canvas) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    const COLORS = ['#EA4335', '#4285F4', '#34A853', '#FBBC04'];
    const WAVE_COLORS = ['#4285F4', '#EA4335', '#FBBC04', '#34A853'];

    // Exact GDG IIITA 4-capsule <> geometry coordinates
    const CAPSULES = [
      { x1: -2.2, y1: 0, x2: -1.02, y2: 1.18, color: COLORS[0] },   // Red top-left
      { x1: -2.2, y1: 0, x2: -1.02, y2: -1.18, color: COLORS[1] },  // Blue bottom-left
      { x1: 1.02, y1: 1.18, x2: 2.2, y2: 0, color: COLORS[2] },     // Green top-right
      { x1: 2.2, y1: 0, x2: 1.02, y2: -1.18, color: COLORS[3] }     // Yellow bottom-right
    ];

    // Deterministic PRNG for consistent crisp particle layouts
    let seed = 42854;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const sampleIconPixels = (drawFn) => {
      const size = 400;
      const off = document.createElement('canvas');
      off.width = size;
      off.height = size;
      const octx = off.getContext('2d', { willReadFrequently: true });
      octx.fillStyle = '#fff';
      octx.strokeStyle = '#fff';
      octx.lineCap = 'round';
      octx.lineJoin = 'round';
      drawFn(octx);
      const data = octx.getImageData(0, 0, size, size).data;
      const pts = [];
      for (let y = 0; y < size; y += 2) {
        for (let x = 0; x < size; x += 2) {
          if (data[(y * size + x) * 4 + 3] > 128) pts.push([x, y]);
        }
      }
      return pts;
    };

    const iconDrawers = [
      // 0: Open Book
      (c) => {
        c.lineWidth = 14;
        for (const s of [-1, 1]) {
          c.beginPath();
          c.moveTo(200, 120);
          c.lineTo(200 + s * 124, 108);
          c.lineTo(200 + s * 124, 306);
          c.lineTo(200, 318);
          c.stroke();
          for (let r = 0; r < 3; r++) {
            const yy = 162 + r * 42;
            c.beginPath();
            c.moveTo(200 + s * 32, yy);
            c.lineTo(200 + s * (r === 2 ? 78 : 98), yy - 4);
            c.stroke();
          }
        }
        c.beginPath(); c.moveTo(200, 120); c.lineTo(200, 318); c.stroke();
      },
      // 1: Git Branch
      (c) => {
        c.lineWidth = 18;
        c.beginPath(); c.moveTo(140, 95); c.lineTo(140, 305); c.stroke();
        c.beginPath(); c.moveTo(140, 255); c.bezierCurveTo(140, 175, 270, 215, 270, 130); c.stroke();
        c.lineWidth = 20;
        for (const [cx, cy] of [[140, 90], [140, 315], [270, 112]]) {
          c.beginPath(); c.arc(cx, cy, 32, 0, Math.PI * 2); c.stroke();
        }
      },
      // 2: Trophy
      (c) => {
        c.beginPath();
        c.moveTo(118, 80); c.lineTo(282, 80); c.lineTo(274, 175);
        c.quadraticCurveTo(262, 245, 200, 250);
        c.quadraticCurveTo(138, 245, 126, 175);
        c.closePath(); c.fill();
        c.lineWidth = 18;
        for (const s of [-1, 1]) {
          c.beginPath();
          c.arc(200 + 92 * s, 135, 38, s < 0 ? 0.5 * Math.PI : -0.5 * Math.PI, s < 0 ? 1.5 * Math.PI : 0.5 * Math.PI);
          c.stroke();
        }
        c.fillRect(186, 248, 28, 48);
        c.beginPath(); c.roundRect(128, 292, 144, 36, 10); c.fill();
      },
      // 3: Bezier Pen & Control Handles
      (c) => {
        c.lineWidth = 22;
        c.beginPath(); c.moveTo(60, 310); c.bezierCurveTo(90, 120, 220, 330, 340, 90); c.stroke();
        c.lineWidth = 8;
        c.beginPath(); c.moveTo(60, 310); c.lineTo(110, 150); c.moveTo(340, 90); c.lineTo(250, 250); c.stroke();
        for (const [cx, cy] of [[60, 310], [340, 90]]) c.fillRect(cx - 20, cy - 20, 40, 40);
        for (const [cx, cy] of [[110, 150], [250, 250]]) {
          c.beginPath(); c.arc(cx, cy, 18, 0, Math.PI * 2); c.fill();
        }
      },
      // 4: Rocket (Smooth flared ogive silhouette matching fine volumetric particle reference)
      (c) => {
        c.beginPath();
        c.moveTo(200, 34);
        c.bezierCurveTo(252, 82, 266, 148, 268, 200);
        c.bezierCurveTo(270, 236, 294, 268, 316, 294);
        c.quadraticCurveTo(258, 278, 200, 280);
        c.quadraticCurveTo(142, 278, 84, 294);
        c.bezierCurveTo(106, 268, 130, 236, 132, 200);
        c.bezierCurveTo(134, 148, 148, 82, 200, 34);
        c.closePath();
        c.fill();

        c.globalCompositeOperation = 'destination-out';
        c.beginPath();
        c.ellipse(200, 148, 26, 31, 0, 0, Math.PI * 2);
        c.fill();

        c.globalCompositeOperation = 'source-over';
        c.beginPath();
        c.moveTo(164, 302);
        c.quadraticCurveTo(200, 296, 236, 302);
        c.bezierCurveTo(234, 336, 214, 372, 200, 388);
        c.bezierCurveTo(186, 372, 166, 336, 164, 302);
        c.closePath();
        c.fill();
      }
    ];

    const sampleTextPixels = (text1, text2) => {
      const w = 720, h = 260;
      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const octx = off.getContext('2d', { willReadFrequently: true });
      octx.fillStyle = '#fff';
      octx.font = `700 108px ${getComputedStyle(document.body).fontFamily || 'sans-serif'}`;
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      octx.fillText(text1, w / 2, 74);
      octx.fillText(text2, w / 2, 184);
      const data = octx.getImageData(0, 0, w, h).data;
      const pts = [];
      for (let y = 0; y < h; y += 3) {
        for (let x = 0; x < w; x += 3) {
          if (data[(y * w + x) * 4 + 3] > 128) {
            pts.push([(x - w / 2) / 145, (y - h / 2) / 145]);
          }
        }
      }
      return pts;
    };

    const iconClouds = iconDrawers.map(sampleIconPixels);
    const helloCloud = sampleTextPixels('hello,', 'pulse');
    const TOTAL = window.innerWidth >= 1024 ? 4800 : 2100;
    const DUST_RATIO = 0.14;

    // Rich high-chroma jewel palettes so dark 'lighter' blend stays vivid instead of pastel/milky
    const DARK_COLOR_SHADES = [
      // 0: Red (Electric Scarlet)
      [[255, 30, 20], [244, 18, 12], [216, 10, 10]],
      // 1: Blue (Cobalt Electric)
      [[34, 130, 255], [20, 102, 255], [12, 74, 232]],
      // 2: Green (Vibrant Emerald)
      [[28, 228, 94], [14, 196, 70], [8, 162, 54]],
      // 3: Yellow / Amber Gold
      [[255, 194, 18], [255, 166, 8], [234, 136, 4]]
    ];
    const LIGHT_COLOR_SHADES = [
      // 0: Red
      [[232, 22, 18], [208, 14, 12], [178, 10, 10]],
      // 1: Blue
      [[22, 102, 240], [16, 84, 212], [12, 66, 182]],
      // 2: Green
      [[14, 168, 64], [10, 144, 52], [8, 118, 42]],
      // 3: Amber Gold
      [[232, 144, 0], [206, 120, 0], [178, 98, 0]]
    ];

    // Map manifesto icon index -> color index in DARK/LIGHT_COLOR_SHADES:
    // 0: archive (Blue=1), 1: sync (Green=2), 2: split (Red=0), 3: map (Yellow=3), 4: build (4-color gradient)
    const ICON_COLOR_MAP = [1, 2, 0, 3];
    // Wave gradient order matching GDG IIITA silk ribbon: Red(0) -> Blue(1) -> Green(2) -> Yellow(3)
    const WAVE_COLOR_MAP = [0, 1, 2, 3];

    // Layered vibrant red palette for assets/tp-mark.png (high chroma, zero salmon washout)
    const TP_LOGO_DARK_RGB = [
      [255, 32, 20],
      [248, 20, 14],
      [234, 14, 12],
      [214, 10, 10],
      [188, 8, 10]
    ];
    const TP_LOGO_LIGHT_RGB = [
      [236, 24, 18],
      [220, 16, 14],
      [198, 12, 12],
      [174, 10, 10],
      [148, 8, 10]
    ];

    // Crisp pinpoint bokeh glow sprite matching GDG IIITA luminous particle fidelity
    const makeGlowSprite = (r, g, b) => {
      const s = 32;
      const off = document.createElement('canvas');
      off.width = s;
      off.height = s;
      const octx = off.getContext('2d');
      const half = s / 2;
      const grad = octx.createRadialGradient(half, half, 0, half, half, half);
      grad.addColorStop(0, `rgba(${r},${g},${b},1)`);
      grad.addColorStop(0.22, `rgba(${r},${g},${b},0.94)`);
      grad.addColorStop(0.48, `rgba(${r},${g},${b},0.28)`);
      grad.addColorStop(0.78, `rgba(${r},${g},${b},0.04)`);
      grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
      octx.fillStyle = grad;
      octx.fillRect(0, 0, s, s);
      return off;
    };

    const DARK_SHADE_SPRITES = DARK_COLOR_SHADES.map((shades) => shades.map(([r, g, b]) => makeGlowSprite(r, g, b)));
    const LIGHT_SHADE_SPRITES = LIGHT_COLOR_SHADES.map((shades) => shades.map(([r, g, b]) => makeGlowSprite(r, g, b)));
    const TP_SPRITES_DARK = TP_LOGO_DARK_RGB.map(([r, g, b]) => makeGlowSprite(r, g, b));
    const TP_SPRITES_LIGHT = TP_LOGO_LIGHT_RGB.map(([r, g, b]) => makeGlowSprite(r, g, b));
    const DUST_SPRITE_DARK = makeGlowSprite(216, 228, 250);
    const DUST_SPRITE_LIGHT = makeGlowSprite(82, 87, 102);

    // Fallback bold lowercase 'tp' cloud rendered synchronously on frame 0 until tp-mark.png decodes
    const sampleFallbackTp = () => {
      const w = 360, h = 320;
      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const octx = off.getContext('2d', { willReadFrequently: true });
      octx.fillStyle = '#d4161a';
      octx.font = `800 260px ${getComputedStyle(document.body).fontFamily || 'sans-serif'}`;
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      octx.fillText('tp', w / 2, h / 2 + 10);
      const data = octx.getImageData(0, 0, w, h).data;
      const pts = [];
      let minX = w, maxX = 0, minY = h, maxY = 0;
      for (let y = 0; y < h; y += 3) {
        for (let x = 0; x < w; x += 3) {
          if (data[(y * w + x) * 4 + 3] > 90) {
            if (x < minX) minX = x; if (x > maxX) maxX = x;
            if (y < minY) minY = y; if (y > maxY) maxY = y;
            pts.push([x, y, (x % 9 < 4 ? 1 : 2)]);
          }
        }
      }
      const midX = (minX + maxX) * 0.5;
      const midY = (minY + maxY) * 0.5;
      const scale = 3.1 / Math.max(1, maxX - minX, maxY - minY);
      return pts.map(([x, y, sIdx]) => [(x - midX) * scale, (y - midY) * scale, sIdx]);
    };

    const ROCKET_PALETTE_WEIGHTS = [0, 0, 0, 3, 3, 3, 1, 1, 2];
    const tpFallbackPts = sampleFallbackTp();
    const particles = [];
    for (let i = 0; i < TOTAL; i++) {
      const isDust = rand() < DUST_RATIO;
      const capIdx = i % 4;
      const rocketCapIdx = ROCKET_PALETTE_WEIGHTS[Math.floor(rand() * ROCKET_PALETTE_WEIGHTS.length)];
      const fb = tpFallbackPts.length ? tpFallbackPts[Math.floor(rand() * tpFallbackPts.length)] : [0, 0, 1];
      const lx = isDust
        ? (rand() - 0.5) * 9.5
        : fb[0] + (rand() - 0.5) * 0.035;
      const ly = isDust
        ? (rand() - 0.5) * 6.5
        : fb[1] + (rand() - 0.5) * 0.035;
      const lz = (rand() - 0.5) * (isDust ? 1.8 : 0.48) + Math.sin(lx * 2.2) * 0.14;

      const icons = iconClouds.map((pts, idx) => {
        const pick = pts[Math.floor(rand() * pts.length)] || [200, 200];
        const jit = idx === 4 ? 0.045 : 0.034;
        return {
          x: ((pick[0] - 200) / 130) + (rand() - 0.5) * jit,
          y: ((pick[1] - 200) / 130) + (rand() - 0.5) * jit
        };
      });

      const hPick = helloCloud.length ? helloCloud[Math.floor(rand() * helloCloud.length)] : [0, 0];
      const sTheta = rand() * Math.PI * 2;
      const sPhi = Math.acos(2 * rand() - 1);
      const sRad = 6 + rand() * 5;

      const wFrac = i / TOTAL;
      // Soft stardust cross-fade across Red -> Blue -> Green -> Yellow boundaries (no sharp vertical seam)
      const wColorFrac = Math.max(0, Math.min(0.999, wFrac + (rand() - 0.5) * 0.14));
      const wIdx = Math.min(3, Math.floor(wColorFrac * 4));
      // Cluster ~32% near +-1 for bright silk ribbon contours, ~68% inside translucent twisted veil
      const wv = rand() < 0.32
        ? (rand() < 0.5 ? -1 : 1) * (0.86 + rand() * 0.14)
        : (rand() * 2 - 1) * 0.86;
      particles.push({
        isDust,
        capIdx,
        rocketCapIdx,
        shadeIdx: Math.min(2, Math.floor(rand() * 3)),
        tpSpriteIdx: fb[2] ?? (i % TP_SPRITES_DARK.length),
        wIdx,
        wu: (wFrac - 0.5) * 2.34,
        wv,
        lx,
        ly,
        lz,
        sx0: Math.sin(sPhi) * Math.cos(sTheta) * sRad,
        sy0: Math.sin(sPhi) * Math.sin(sTheta) * sRad,
        icons,
        hx: hPick[0],
        hy: hPick[1],
        wx: (wFrac - 0.5) * 2.34,
        wy: (rand() - 0.5) * 0.055,
        wz: (rand() - 0.5) * 0.6,
        randVal: rand(),
        phase: rand() * Math.PI * 2,
        size: isDust ? (1.45 + rand() * 1.15) : (1.55 + rand() * 1.35),
        ox: 0,
        oy: 0
      });
    }

    // Load exact transparent crimson tp ribbon image (assets/tp-mark.png) and map particles + luminance folds
    const tpImg = new Image();
    tpImg.onload = () => {
      try {
        const w = 360, h = 320;
        const off = document.createElement('canvas');
        off.width = w;
        off.height = h;
        const octx = off.getContext('2d', { willReadFrequently: true });
        const pad = 20;
        const ratio = Math.min((w - pad * 2) / tpImg.naturalWidth, (h - pad * 2) / tpImg.naturalHeight);
        const dw = tpImg.naturalWidth * ratio;
        const dh = tpImg.naturalHeight * ratio;
        octx.drawImage(tpImg, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
        const data = octx.getImageData(0, 0, w, h).data;
        const pts = [];
        let minX = w, maxX = 0, minY = h, maxY = 0;
        for (let y = 0; y < h; y += 2) {
          for (let x = 0; x < w; x += 2) {
            const idx = (y * w + x) * 4;
            const a = data[idx + 3];
            if (a > 95) {
              const r = data[idx];
              if (x < minX) minX = x; if (x > maxX) maxX = x;
              if (y < minY) minY = y; if (y > maxY) maxY = y;
              // Map red channel brightness (from 3D ribbon highlights to deep folds) to TP_SPRITES[0..4]
              const shadeIdx = r > 228 ? 0 : r > 205 ? 1 : r > 180 ? 2 : r > 145 ? 3 : 4;
              pts.push([x, y, shadeIdx]);
            }
          }
        }
        if (pts.length > 100) {
          const midX = (minX + maxX) * 0.5;
          const midY = (minY + maxY) * 0.5;
          const normScale = 3.25 / Math.max(1, maxX - minX, maxY - minY);
          particles.forEach((p, idx) => {
            if (p.isDust) return;
            const pick = pts[Math.floor((idx / TOTAL) * pts.length * 0.999) % pts.length] || pts[0];
            p.lx = (pick[0] - midX) * normScale + (p.randVal - 0.5) * 0.028;
            p.ly = (pick[1] - midY) * normScale + (Math.cos(p.phase) - 0.5) * 0.028;
            p.tpSpriteIdx = pick[2];
          });
          if (typeof kickLoop === 'function') kickLoop();
        }
      } catch (e) { }
    };
    tpImg.src = 'assets/tp-mark.png';

    const state = {
      mode: 'logo',
      morph: 0,
      targetMorph: 0,
      opacity: 1,
      targetOpacity: 1,
      icon: 0,
      targetIcon: 0,
      launch: 0,
      targetLaunch: 0,
      intro: localStorage.getItem('thapar_is_authenticated') === 'true' ? 0.15 : 1,
      eggTimer: -1,
      eggForm: 0,
      eggBurst: 0,
      pointerX: 0,
      pointerY: 0,
      smoothPtrX: 0,
      smoothPtrY: 0,
      mouseScreenX: -9999,
      mouseScreenY: -9999,
      pointerActive: false,
      mouseStrength: 0
    };
    this._gdgSceneState = state;

    let W = 0, H = 0, dpr = 1;
    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    window.addEventListener('pointermove', (e) => {
      state.mouseScreenX = e.clientX;
      state.mouseScreenY = e.clientY;
      state.pointerX = (e.clientX / Math.max(1, W)) * 2 - 1;
      state.pointerY = -(e.clientY / Math.max(1, H)) * 2 + 1;
      state.pointerActive = e.pointerType !== 'touch';
    }, { passive: true });

    document.addEventListener('pointerleave', () => {
      state.pointerActive = false;
      state.mouseScreenX = -9999;
      state.mouseScreenY = -9999;
    });

    const scanSceneMode = () => {
      if (document.body.dataset.view === 'workspace') {
        state.mode = 'off';
        state.targetOpacity = 0;
        if (state.eggTimer < 0) {
          state.opacity = 0;
          ctx.clearRect(0, 0, W, H);
          rafRunning = false;
        }
        return;
      }
      const midY = (window.innerHeight || 900) * 0.5;
      let matched = 'off';
      document.querySelectorAll('[data-scene]').forEach((sec) => {
        const rect = sec.getBoundingClientRect();
        if (rect.top <= midY && rect.bottom >= midY) {
          matched = sec.dataset.scene || 'off';
        }
      });
      state.mode = matched;
      if (matched === 'logo') {
        state.targetMorph = 0;
        state.targetOpacity = 1;
      } else if (matched === 'icons') {
        state.targetMorph = 1;
        state.targetOpacity = W >= 1024 ? 0.94 : 0.42;
      } else if (matched === 'wave') {
        state.targetMorph = 2;
        state.targetOpacity = W >= 1024 ? 0.96 : 0.65;
      } else {
        state.targetOpacity = 0;
      }
      if (state.targetOpacity > 0.01 && !rafRunning) {
        rafRunning = true;
        lastTime = performance.now();
        requestAnimationFrame(loop);
      }
    };

    let rafRunning = true;
    let lastTime = performance.now();
    const kickLoop = () => {
      if (document.body.dataset.view === 'workspace' && state.eggTimer < 0) {
        state.mode = 'off';
        state.targetOpacity = 0;
        state.opacity = 0;
        ctx.clearRect(0, 0, W, H);
        rafRunning = false;
        return;
      }
      if (!rafRunning) {
        rafRunning = true;
        lastTime = performance.now();
        requestAnimationFrame(loop);
      }
    };
    this._kickParticleLoop = kickLoop;
    this._scanParticleScene = scanSceneMode;
    window.addEventListener('scroll', scanSceneMode, { passive: true });
    scanSceneMode();

    const clamp01 = (v) => Math.max(0, Math.min(1, v));
    const smoothstep = (e0, e1, x) => {
      const t = clamp01((x - e0) / (e1 - e0));
      return t * t * (3 - 2 * t);
    };

    const loop = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;
      const t = now * 0.001;

      const kMorph = 1 - Math.exp(-3.2 * dt);
      const kFade = 1 - Math.exp(-5.0 * dt);
      state.morph += (state.targetMorph - state.morph) * kMorph;
      state.opacity += (state.targetOpacity - state.opacity) * kFade;
      state.icon += (state.targetIcon - state.icon) * (1 - Math.exp(-3.4 * dt));
      state.launch += (state.targetLaunch - state.launch) * (1 - Math.exp(-5.0 * dt));
      if (state.intro < 1) {
        state.intro = Math.min(1, state.intro + dt / 2.0);
      }

      if (state.eggTimer >= 0) {
        state.eggTimer += dt;
        const et = state.eggTimer;
        state.eggForm = smoothstep(0.35, 1.3, et) * (1 - smoothstep(4.4, 5.6, et));
        state.eggBurst = Math.sin(Math.min(1, et / 0.75) * Math.PI) * (1 - state.eggForm);
        state.opacity = Math.max(state.opacity, Math.min(1, et * 3) * (1 - smoothstep(5.0, 5.9, et)));
        if (et > 5.9) {
          state.eggTimer = -1;
          state.eggForm = 0;
          state.eggBurst = 0;
        }
      }

      const targetMouse = state.pointerActive ? 1 : 0;
      state.mouseStrength += (targetMouse - state.mouseStrength) * (1 - Math.exp(-7 * dt));
      const kPtr = 1 - Math.exp(-7.5 * dt);
      state.smoothPtrX += ((state.pointerActive ? state.pointerX : 0) - state.smoothPtrX) * kPtr;
      state.smoothPtrY += ((state.pointerActive ? state.pointerY : 0) - state.smoothPtrY) * kPtr;

      ctx.clearRect(0, 0, W, H);

      if (document.body.dataset.view === 'workspace' && state.eggTimer < 0) {
        state.mode = 'off';
        state.opacity = 0;
        state.targetOpacity = 0;
        rafRunning = false;
        return;
      }

      if (state.opacity <= 0.01 && state.targetOpacity <= 0.01 && state.eggTimer < 0) {
        rafRunning = false;
        return;
      }

      const isLight = document.documentElement.getAttribute('data-theme') === 'light';
      const desktop = W >= 1024;

      const m1 = clamp01(state.morph);
      const m2 = clamp01(state.morph - 1);

      const logoX = (desktop ? W * 0.74 : W * 0.5) + state.pointerX * (desktop ? 22 : 8) * (1 - m1);
      const logoY = (desktop ? H * 0.40 : Math.min(H * 0.25, 195)) - state.pointerY * (desktop ? 14 : 6) * (1 - m1);
      const logoScale = desktop ? Math.min(W * 0.088, H * 0.145) : Math.min(W * 0.105, 52);

      const iconX = desktop ? W * 0.75 : W * 0.5;
      const iconY = desktop ? H * 0.50 : H * 0.34;
      const iconScale = desktop ? Math.min(W * 0.125, H * 0.175) : Math.min(W * 0.19, 95);

      const waveX = W * 0.5 + state.smoothPtrX * (desktop ? 52 : 18);
      const waveY = H * 0.54 - state.smoothPtrY * (desktop ? 38 : 14);
      const waveScaleX = W * 0.53;
      const waveScaleY = Math.min(H * 0.36, 260);

      let cx = (logoX * (1 - m1) + iconX * m1) * (1 - m2) + waveX * m2;
      let cy = (logoY * (1 - m1) + iconY * m1) * (1 - m2) + waveY * m2;
      if (state.eggTimer >= 0) {
        cx = cx * (1 - state.eggForm) + (W * 0.5) * state.eggForm;
        cy = cy * (1 - state.eggForm) + (H * 0.48) * state.eggForm;
      }

      const yaw = state.smoothPtrX * (0.36 - 0.12 * m2) + (m1 * (1 - m2) * Math.sin(t * 0.55) * 0.25);
      const pitch = -state.smoothPtrY * (0.22 + 0.16 * m2);
      const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
      const cosX = Math.cos(pitch), sinX = Math.sin(pitch);

      // Active theme sprite set & exact active Manifesto icon color synchronized with word
      const shadeSprites = isLight ? LIGHT_SHADE_SPRITES : DARK_SHADE_SPRITES;
      const tpSprites = isLight ? TP_SPRITES_LIGHT : TP_SPRITES_DARK;
      const activeIconIdx = Math.max(0, Math.min(4, Math.round(state.icon)));
      const iconAmt = m1 * (1 - m2) * (1 - state.eggForm);

      ctx.globalCompositeOperation = isLight ? 'source-over' : 'lighter';

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const stagger = p.randVal * 0.32;
        const pM1 = smoothstep(0, 1, (state.morph - stagger) / 0.68);
        const pM2 = smoothstep(0, 1, (state.morph - 1 - stagger) / 0.68);

        // Logo world pos
        const lx = p.lx * logoScale;
        const ly = p.ly * logoScale;

        // Icons morph (0 -> 4) + Rocket launch lift-off
        const s2 = p.randVal * 0.35;
        const it1 = smoothstep(0, 1, (state.icon - 0 - s2) / 0.65);
        const it2 = smoothstep(0, 1, (state.icon - 1 - s2) / 0.65);
        const it3 = smoothstep(0, 1, (state.icon - 2 - s2) / 0.65);
        const it4 = smoothstep(0, 1, (state.icon - 3 - s2) / 0.65);
        const i0 = p.icons[0], i1 = p.icons[1], i2 = p.icons[2], i3 = p.icons[3], i4 = p.icons[4];
        const ixNorm = (((i0.x * (1 - it1) + i1.x * it1) * (1 - it2) + i2.x * it2) * (1 - it3) + i3.x * it3) * (1 - it4) + i4.x * it4;
        const iyNorm = (((i0.y * (1 - it1) + i1.y * it1) * (1 - it2) + i2.y * it2) * (1 - it3) + i3.y * it3) * (1 - it4) + i4.y * it4;
        const lift = p.isDust ? 0 : (state.launch * state.launch * 420 * it4);
        const ix = p.isDust ? (p.lx * logoScale * 0.9) : (ixNorm * iconScale + lift * (p.randVal - 0.5) * 0.16);
        const iy = p.isDust ? (p.ly * logoScale * 0.9) : (iyNorm * iconScale - lift * (1 + p.randVal * 0.25));

        // 3D twisted silk ribbon wave that swells, bends & flows dynamically along the cursor
        let wx, wy, wz = 0;
        if (p.isDust) {
          wx = p.lx * logoScale * 1.1;
          wy = p.ly * logoScale * 0.7;
          wz = p.lz * 48;
        } else {
          const u = p.wu;
          const v = p.wv;
          const du = u - state.smoothPtrX * 1.15;
          const cursorWave = Math.exp(-du * du * 2.2) * state.mouseStrength;
          const spineY = Math.sin(u * 2.05 - t * 0.38 + state.smoothPtrX * 0.45 * state.mouseStrength) * 0.24
            + Math.cos(u * 1.1 + t * 0.26) * 0.12
            - state.smoothPtrY * 0.34 * cursorWave;
          const twist = u * 2.35 - t * 0.56 + state.smoothPtrX * 1.1 * state.mouseStrength + cursorWave * 0.5;
          const ribbonHalfW = 0.27 + 0.12 * Math.sin(u * 1.55 + t * 0.34) + 0.13 * cursorWave;
          wx = u * waveScaleX;
          wy = (spineY + v * ribbonHalfW * Math.sin(twist + v * 0.22) + p.wy) * waveScaleY;
          wz = v * ribbonHalfW * Math.cos(twist) * 155;
        }

        let rx = (lx * (1 - pM1) + ix * pM1) * (1 - pM2) + wx * pM2;
        let ry = (ly * (1 - pM1) + iy * pM1) * (1 - pM2) + wy * pM2;
        const rz = (p.lz * 48) * (1 - pM2) + wz * pM2;

        // Easter egg target text morph
        if (state.eggForm > 0.01 && !p.isDust) {
          const ef = smoothstep(0, 1, clamp01(state.eggForm * 1.4 - p.randVal * 0.4));
          const eggScale = desktop ? Math.min(W * 0.16, 175) : Math.min(W * 0.22, 95);
          rx = rx * (1 - ef) + (p.hx * eggScale) * ef;
          ry = ry * (1 - ef) + (p.hy * eggScale) * ef;
        }

        // Intro sphere-to-logo ease out
        const itIntro = clamp01(state.intro * 1.7 - p.randVal * 0.7);
        const easeIntro = 1 - Math.pow(1 - itIntro, 4);
        if (easeIntro < 0.999) {
          const sxStart = p.sx0 * logoScale * 0.95;
          const syStart = p.sy0 * logoScale * 0.95;
          rx = sxStart + (rx - sxStart) * easeIntro;
          ry = syStart + (ry - syStart) * easeIntro;
        }

        const rx1 = rx * cosY - rz * sinY;
        const rz1 = rx * sinY + rz * cosY;
        const ry1 = ry * cosX - rz1 * sinX;

        const driftAmp = p.isDust ? 12 : 2.8;
        let sx = cx + rx1 + Math.sin(t * 0.85 + p.phase) * driftAmp;
        let sy = cy + ry1 + Math.cos(t * 0.72 + p.phase) * driftAmp;

        if (state.eggBurst > 0.01 && !p.isDust) {
          const bDist = state.eggBurst * (140 + p.randVal * 260);
          sx += Math.cos(p.phase) * bDist;
          sy += Math.sin(p.phase) * bDist;
        }

        let glowBoost = 0;
        if (state.mouseStrength > 0.01) {
          const dx = sx - state.mouseScreenX;
          const dy = sy - state.mouseScreenY;
          const dist = Math.hypot(dx, dy);
          const repR = 132 + 46 * pM2;
          if (dist < repR && dist > 0.5) {
            const f = smoothstep(repR, 0, dist) * state.mouseStrength * (p.isDust ? 0.45 : 1.0);
            const push = f * (54 + 22 * pM2 + p.randVal * 26);
            sx += (dx / dist) * push + (-dy / dist) * f * 16 * (p.randVal - 0.5);
            sy += (dy / dist) * push + (dx / dist) * f * 16 * (p.randVal - 0.5);
            glowBoost = f * (0.55 + 0.2 * pM2);
          }
        }

        let sprite = tpSprites[p.tpSpriteIdx] || shadeSprites[0][p.shadeIdx];
        let isRocketSpark = false;
        if (p.isDust) {
          sprite = isLight ? DUST_SPRITE_LIGHT : DUST_SPRITE_DARK;
        } else if (pM2 > 0.45) {
          sprite = shadeSprites[WAVE_COLOR_MAP[p.wIdx]][p.shadeIdx];
        } else if (iconAmt > 0.35 && (pM1 > 0.38 || activeIconIdx > 0)) {
          if (activeIconIdx === 4) {
            // 'build' word uses 4-color Google gradient -> match with fine multi-color Rocket
            sprite = shadeSprites[p.rocketCapIdx][p.shadeIdx];
            isRocketSpark = true;
          } else {
            // Align icon color strictly with highlighted manifesto verb (Blue, Green, Red, Amber)
            sprite = shadeSprites[ICON_COLOR_MAP[activeIconIdx]][p.shadeIdx];
          }
        }

        const twinkle = p.isDust ? (0.65 + 0.35 * Math.sin(t * 2.0 + p.randVal * 40.0)) : 1;
        const darkSparkAlpha = isRocketSpark ? 0.64 : 0.86;
        const baseAlpha = p.isDust ? (isLight ? 0.34 : 0.40) * twinkle : (isLight ? 0.90 : darkSparkAlpha);
        const ribbonContour = pM2 > 0.25 && !p.isDust
          ? (Math.abs(p.wv) > 0.82 ? 1.0 : 0.60)
          : 1;
        const waveFade = pM2 > 0.25 && !p.isDust
          ? (0.72 + 0.28 * smoothstep(W * 0.06, W * 0.30, Math.abs(sx - cx))) * ribbonContour
          : 1;
        const alpha = clamp01((baseAlpha * waveFade + glowBoost) * state.opacity * smoothstep(0, 0.25, itIntro));
        if (alpha <= 0.015) continue;
        const drawSize = (p.size + glowBoost * 3.8) * 2;
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, sx - drawSize * 0.5, sy - drawSize * 0.5, drawSize, drawSize);
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      requestAnimationFrame(loop);
    };

    requestAnimationFrame(loop);
  },

  triggerParticleIntro() {
    if (this._gdgSceneState) {
      this._gdgSceneState.intro = 0;
      if (this._kickParticleLoop) this._kickParticleLoop();
    }
  },

  playHeroEntrance(replayParticles = false) {
    const hero = document.getElementById('hero-showcase-container');
    if (!hero) return;
    if (replayParticles) this.triggerParticleIntro();
    hero.classList.add('hero-anim-init');
    hero.classList.remove('hero-entered');
    void hero.offsetWidth;
    requestAnimationFrame(() => {
      hero.classList.add('hero-entered');
    });
  },

  initWaveParticles() {
    // Unified into global #gdg-particle-canvas scene engine
  },

  initManifestoScene() {
    const section = document.getElementById('campus-manifesto');
    const textEl = document.getElementById('gdg-manifesto-text');
    if (!section || !textEl) return;

    const words = Array.from(textEl.querySelectorAll('.m-word'));
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      words.forEach(w => w.classList.add('is-lit'));
      return;
    }

    let hoveredIcon = null;
    let lastScrollIcon = 0;

    const updateWords = () => {
      const rect = section.getBoundingClientRect();
      const vh = window.innerHeight || 860;
      const isSticky = window.innerWidth >= 1024;
      let progress = 0;
      let launch = 0;
      let litCount = 0;
      if (isSticky && rect.height > vh * 1.2) {
        const travel = Math.max(1, rect.height - vh);
        if (rect.top <= 0) {
          const raw = Math.max(0, Math.min(1, -rect.top / travel));
          progress = Math.min(1, raw / 0.84);
          launch = Math.max(0, Math.min(1, (raw - 0.78) / 0.22));
          litCount = Math.min(words.length, Math.max(1, Math.round(progress * words.length)));
        }
      } else {
        const textRect = textEl.getBoundingClientRect();
        const startY = vh * 0.62;
        const endY = vh * 0.14;
        if (rect.top <= 0 || textRect.top <= startY) {
          progress = Math.max(0, Math.min(1, (startY - textRect.top) / Math.max(120, startY - endY)));
          litCount = Math.min(words.length, Math.round(progress * words.length));
        }
      }
      let activeIcon = 0;
      words.forEach((w, idx) => {
        const lit = idx < litCount;
        w.classList.toggle('is-lit', lit);
        if (lit && w.dataset.icon !== undefined) {
          activeIcon = parseInt(w.dataset.icon, 10) || 0;
        }
      });
      lastScrollIcon = activeIcon;
      if (this._gdgSceneState) {
        this._gdgSceneState.targetIcon = hoveredIcon !== null ? hoveredIcon : activeIcon;
        this._gdgSceneState.targetLaunch = launch;
      }
    };

    updateWords();
    window.addEventListener('scroll', updateWords, { passive: true });

    words.forEach((w) => {
      if (w.dataset.icon === undefined) return;
      w.addEventListener('mouseenter', () => {
        const idx = parseInt(w.dataset.icon, 10) || 0;
        hoveredIcon = idx;
        w.classList.add('is-active-verb');
        if (this._gdgSceneState) {
          this._gdgSceneState.targetIcon = idx;
          if (this._kickParticleLoop) this._kickParticleLoop();
        }
      });
      w.addEventListener('mouseleave', () => {
        hoveredIcon = null;
        w.classList.remove('is-active-verb');
        if (this._gdgSceneState) {
          this._gdgSceneState.targetIcon = lastScrollIcon;
        }
      });
    });
  },

  initMagneticButtons() {
    if (window.matchMedia('(hover: none)').matches) return;
    document.querySelectorAll('.gdg-cta-primary, .gdg-wave-actions .gdg-cta-secondary').forEach((btn) => {
      if (btn.dataset.magBound) return;
      btn.dataset.magBound = '1';
      btn.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const r = btn.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) * 0.3;
        const dy = (e.clientY - (r.top + r.height / 2)) * 0.3;
        btn.style.transition = 'transform 0.14s cubic-bezier(0.22, 1, 0.36, 1)';
        btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(1.02)`;
      });
      btn.addEventListener('pointerleave', () => {
        btn.style.transition = 'transform 0.45s cubic-bezier(0.22, 1.3, 0.36, 1)';
        btn.style.transform = '';
      });
    });

    const waveSec = document.getElementById('join-campus-cta');
    const waveInner = waveSec ? waveSec.querySelector('.gdg-wave-inner') : null;
    if (waveSec && waveInner && !waveSec.dataset.waveMagBound) {
      waveSec.dataset.waveMagBound = '1';
      waveSec.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const r = waveSec.getBoundingClientRect();
        const nx = (e.clientX - (r.left + r.width / 2)) / Math.max(1, r.width / 2);
        const ny = (e.clientY - (r.top + r.height / 2)) / Math.max(1, r.height / 2);
        waveInner.style.transition = 'transform 0.25s cubic-bezier(0.22, 1, 0.36, 1)';
        waveInner.style.transform = `translate3d(${(nx * 10).toFixed(1)}px, ${(ny * 7).toFixed(1)}px, 0)`;
      }, { passive: true });
      waveSec.addEventListener('pointerleave', () => {
        waveInner.style.transition = 'transform 0.6s cubic-bezier(0.22, 1, 0.36, 1)';
        waveInner.style.transform = '';
      });
    }
  },

  initSplitReveal() {
    if (typeof IntersectionObserver === 'undefined') return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const titles = document.querySelectorAll('.gdg-section-title, .gdg-wave-title');
    if (!titles.length) return;

    const wrapTextNodes = (node, stateObj, inGrad = false) => {
      const hasGrad = inGrad || (node.classList && node.classList.contains('text-gradient-google'));
      if (node.classList && node.classList.contains('text-gradient-google')) {
        node.classList.remove('text-gradient-google');
      }
      const children = Array.from(node.childNodes);
      children.forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
          const text = child.textContent;
          if (!text || !text.trim()) return;
          const frag = document.createDocumentFragment();
          const parts = text.split(/(\s+)/);
          parts.forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) {
              frag.appendChild(document.createTextNode(part));
            } else {
              const mask = document.createElement('span');
              mask.className = 'tp-split-mask';
              const inner = document.createElement('span');
              inner.className = (reduced ? 'tp-split-inner is-revealed' : 'tp-split-inner') + (hasGrad ? ' text-gradient-google' : '');
              inner.style.transitionDelay = `${(stateObj.idx++ * 0.055).toFixed(3)}s`;
              if (hasGrad) inner.style.paddingRight = '0.06em';
              inner.textContent = part;
              mask.appendChild(inner);
              frag.appendChild(mask);
            }
          });
          node.replaceChild(frag, child);
        } else if (child.nodeType === Node.ELEMENT_NODE && child.tagName !== 'BR') {
          wrapTextNodes(child, stateObj, hasGrad);
        }
      });
    };

    const obs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.querySelectorAll('.tp-split-inner').forEach((s) => s.classList.add('is-revealed'));
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });

    titles.forEach((t) => {
      if (t.dataset.splitDone) return;
      t.dataset.splitDone = '1';
      wrapTextNodes(t, { idx: 0 });
      if (!reduced) obs.observe(t);
    });
  },

  initFooterWordmarkReveal() {
    const wordmark = document.getElementById('gdg-footer-wordmark');
    if (!wordmark || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const footer = wordmark.closest('.gdg-footer');
    const chars = Array.from(wordmark.querySelectorAll('.tp-wm-ch'));
    const submark = wordmark.querySelector('.gdg-footer-submark');
    const subdot = wordmark.querySelector('.gdg-footer-subdot');
    if (!footer || !chars.length) return;

    const update = () => {
      const rect = footer.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const span = Math.max(220, Math.min(rect.height * 0.78, vh * 0.68));
      const p = Math.max(0, Math.min(1, (vh - rect.top) / span));

      wordmark.style.transform = `translate3d(0, ${((1 - p) * 38).toFixed(1)}%, 0)`;

      chars.forEach((ch, idx) => {
        const start = idx * 0.085;
        const cp = Math.max(0, Math.min(1, (p - start) / 0.44));
        const eased = 1 - Math.pow(1 - cp, 3);
        const topInset = ((1 - eased) * 100).toFixed(1);
        const yOff = ((1 - eased) * 38).toFixed(1);
        ch.style.clipPath = `inset(${topInset}% 0% 0% 0%)`;
        ch.style.transform = `translate3d(0, ${yOff}%, 0)`;
      });

      if (submark) {
        const sp = Math.max(0, Math.min(1, (p - 0.32) / 0.46));
        const sEased = 1 - Math.pow(1 - sp, 3);
        const sTop = ((1 - sEased) * 100).toFixed(1);
        const sY = ((1 - sEased) * 48).toFixed(1);
        submark.style.clipPath = `inset(${sTop}% -45% -25% 0%)`;
        submark.style.transform = `translate3d(0, ${sY}%, 0)`;
        submark.style.opacity = sEased.toFixed(3);
      }

      if (subdot) {
        const dp = Math.max(0, Math.min(1, (p - 0.62) / 0.34));
        const dEased = 1 - Math.pow(1 - dp, 3);
        const dY = ((1 - dEased) * 140).toFixed(1);
        subdot.style.transform = `translate3d(0, ${dY}%, 0) scale(${(0.35 + dEased * 0.65).toFixed(3)})`;
        subdot.style.opacity = dEased.toFixed(3);
      }
    };

    this._updateFooterWordmark = update;
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update, { passive: true });
  },

  syncRealStats() {
    const td = window.THAPAR_DATA || {};
    const resourcesCount = Array.isArray(td.academicVault) ? td.academicVault.length : 216;
    const mapCount = Array.isArray(td.campusMapNodes) ? td.campusMapNodes.length : 58;
    const semCount = td.semesterPresets ? Object.keys(td.semesterPresets).length : 8;
    const ttGroups = (window.TimetableModule && Array.isArray(window.TimetableModule.allGroups) && window.TimetableModule.allGroups.length)
      ? window.TimetableModule.allGroups.length
      : 373;
    const systemsCount = 10;

    document.querySelectorAll('[data-stat="resources"]').forEach((el) => {
      el.dataset.countTarget = String(resourcesCount);
      el.textContent = String(resourcesCount);
    });
    document.querySelectorAll('[data-stat="resources-label"]').forEach((el) => {
      el.textContent = `${resourcesCount} PYQs`;
    });
    document.querySelectorAll('[data-stat="batches"]').forEach((el) => {
      el.dataset.countTarget = String(ttGroups);
      el.textContent = String(ttGroups);
    });
    document.querySelectorAll('[data-stat="batches-groups"]').forEach((el) => {
      el.textContent = `${ttGroups} Groups`;
    });
    document.querySelectorAll('[data-stat="batches-live"]').forEach((el) => {
      el.textContent = `${ttGroups} groups · Live`;
    });
    document.querySelectorAll('[data-stat="map-nodes"]').forEach((el) => {
      el.dataset.countTarget = String(mapCount);
      el.textContent = String(mapCount);
    });
    document.querySelectorAll('[data-stat="semesters"]').forEach((el) => {
      el.dataset.countTarget = String(semCount);
      el.textContent = String(semCount);
    });
    document.querySelectorAll('[data-stat="systems"]').forEach((el) => {
      el.dataset.countTarget = String(systemsCount);
      el.textContent = String(systemsCount);
    });
  },

  initStatsCounters() {
    const strip = document.querySelector('.gdg-stats-strip');
    const targets = document.querySelectorAll('.gdg-stat-num[data-count-target]');
    if (!strip || !targets.length) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let animated = false;
    const animateAll = () => {
      if (animated) return;
      animated = true;
      targets.forEach((el) => {
        const end = parseInt(el.dataset.countTarget, 10);
        if (isNaN(end)) return;
        const suffix = el.textContent.trim().endsWith('+') ? '+' : '';
        const start = performance.now();
        const dur = 850;
        const step = (now) => {
          const p = Math.min(1, (now - start) / dur);
          const ease = 1 - Math.pow(1 - p, 3);
          el.textContent = `${Math.round(end * ease)}${suffix}`;
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    };

    if (typeof IntersectionObserver === 'undefined') {
      animateAll();
      return;
    }

    const obs = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) {
        animateAll();
        obs.disconnect();
      }
    }, { threshold: 0.2 });
    obs.observe(strip);
  },

  initCardSpotlightAndTilt() {
    if (window.matchMedia('(hover: none)').matches) return;
    document.querySelectorAll('.gdg-wing-card').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        card.style.setProperty('--mx', `${x}px`);
        card.style.setProperty('--my', `${y}px`);
        const nx = (x / rect.width - 0.5) * 6;
        const ny = (y / rect.height - 0.5) * -6;
        card.style.transform = `perspective(900px) rotateX(${ny}deg) rotateY(${nx}deg) translateY(-2px)`;
      });
      card.addEventListener('pointerleave', () => {
        card.style.transform = '';
      });
    });
  },

  initMarqueeSkew() {
    const mask = document.getElementById('gdg-marquee-mask');
    if (!mask) return;
    const mover = document.getElementById('gdg-marquee-mover') || mask;
    let tracks = Array.from(mover.querySelectorAll('.gdg-marquee-track'));
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !tracks.length) return;

    // Clone a third seamless track so ultra-wide screens never show a trailing edge during wrap
    if (tracks.length === 2) {
      const extraTrack = tracks[0].cloneNode(true);
      extraTrack.setAttribute('aria-hidden', 'true');
      mover.appendChild(extraTrack);
      tracks = Array.from(mover.querySelectorAll('.gdg-marquee-track'));
    }

    tracks.forEach((tr) => { tr.style.animation = 'none'; });

    let lastY = window.scrollY;
    let dir = -1; // -1 moves Right -> Left (scrolling down); +1 moves Left -> Right (scrolling up)
    let boost = 0;
    let skew = 0;
    let posX = 0;
    let lastTime = performance.now();

    window.addEventListener('scroll', () => {
      const y = window.scrollY;
      const dy = y - lastY;
      lastY = y;
      if (dy > 0.5) dir = -1;
      else if (dy < -0.5) dir = 1;
      boost = Math.min(480, boost + Math.abs(dy) * 7.5);
      skew = Math.max(-5.5, Math.min(5.5, dy * -0.14));
    }, { passive: true });

    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;
      const baseSpeed = 62;
      const speed = (baseSpeed + boost) * dir;
      boost *= 0.9;
      skew *= 0.88;

      const measured = tracks[0].getBoundingClientRect().width;
      if (measured > 100) {
        posX += speed * dt;
        while (posX <= -measured) posX += measured;
        while (posX > 0) posX -= measured;
        mover.style.transform = `translate3d(${posX.toFixed(2)}px, 0, 0) skewX(${skew.toFixed(2)}deg)`;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  },

  triggerTpEasterEgg() {
    const colors = ['#4285F4', '#EA4335', '#FBBC04', '#34A853'];
    for (let i = 0; i < 85; i++) {
      const piece = document.createElement('span');
      const size = 6 + Math.random() * 8;
      piece.style.cssText = `
        position: fixed; top: -24px; left: ${Math.random() * 100}vw;
        width: ${size}px; height: ${i % 3 === 2 ? size * 0.42 : size}px;
        background: ${colors[i % 4]}; border-radius: ${i % 3 === 0 ? '50%' : '2px'};
        pointer-events: none; z-index: 99999;
        transition: transform ${1.6 + Math.random() * 1.5}s cubic-bezier(.2,.6,.4,1), opacity 1.9s ease;
      `;
      document.body.appendChild(piece);
      requestAnimationFrame(() => {
        piece.style.transform = `translateY(110vh) rotate(${(Math.random() - 0.5) * 720}deg)`;
        piece.style.opacity = '0.9';
      });
      setTimeout(() => piece.remove(), 3400);
    }
    if (this._gdgSceneState) {
      this._gdgSceneState.eggTimer = 0;
      if (this._kickParticleLoop) this._kickParticleLoop();
    }
    const pill = document.getElementById('tp-easter-pill');
    if (pill) {
      pill.classList.add('visible');
      pill.setAttribute('aria-hidden', 'false');
      clearTimeout(this._easterPillTimer);
      this._easterPillTimer = setTimeout(() => {
        pill.classList.remove('visible');
        pill.setAttribute('aria-hidden', 'true');
      }, 5200);
    }
  },

  initTpEasterEgg() {
    const triggerBtn = document.getElementById('tp-easter-trigger');
    if (triggerBtn) {
      triggerBtn.addEventListener('click', () => this.triggerTpEasterEgg());
    }
    let buffer = '';
    window.addEventListener('keydown', (e) => {
      const target = e.target;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1) return;
      buffer = (buffer + e.key.toLowerCase()).slice(-3);
      if (buffer.endsWith('tp') || buffer === 'gdg') {
        buffer = '';
        this.triggerTpEasterEgg();
      }
    });
  },

  initHeroTextPressure() {
    const wrap = document.getElementById('hero-logo-pressure');
    const title = document.getElementById('text-pressure-title');
    if (!wrap || !title) return;

    const spans = title.querySelectorAll('span[data-char]');
    if (!spans.length) return;

    const isMobile = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
    let rafId = null;

    const applyPressure = (pointerX, pointerY) => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        spans.forEach(span => {
          span.style.transition = 'none';
          const rect = span.getBoundingClientRect();
          const centerX = rect.left + rect.width / 2;
          const centerY = rect.top + rect.height / 2;
          const dist = Math.hypot(pointerX - centerX, pointerY - centerY);
          const maxDist = isMobile ? 180 : 230;
          const factor = Math.max(0, 1 - dist / maxDist);
          const ease = factor * factor * (3 - 2 * factor);

          const wght = Math.round(380 + ease * 620);
          const wdth = Math.round(100 + ease * 46);
          const opsz = Math.round(144 - ease * 108);
          span.style.fontVariationSettings = `'wght' ${wght}, 'wdth' ${wdth}, 'opsz' ${opsz}`;
        });
      });
    };

    const resetPressure = () => {
      spans.forEach(span => {
        span.style.transition = 'font-variation-settings 0.4s ease';
        span.style.fontVariationSettings = "'wght' 380, 'wdth' 100, 'opsz' 144";
      });
    };

    wrap.addEventListener('mousemove', (e) => applyPressure(e.clientX, e.clientY));
    wrap.addEventListener('mouseleave', resetPressure);
    wrap.addEventListener('click', () => {
      if (!isMobile) this.triggerLogoEntrance();
    });
  },

  triggerLogoEntrance() {
    const title = document.getElementById('text-pressure-title');
    if (!title) return;
    const spans = title.querySelectorAll('span[data-char]');
    if (!spans.length) return;

    spans.forEach((span, i) => {
      setTimeout(() => {
        span.style.transition = 'font-variation-settings 0.22s ease';
        span.style.fontVariationSettings = "'wght' 1000, 'wdth' 144, 'opsz' 36";
        setTimeout(() => {
          span.style.fontVariationSettings = "'wght' 380, 'wdth' 100, 'opsz' 144";
        }, 180);
      }, i * 22);
    });
  },


  animateNumberCounter(elementId, startVal, endVal, suffix = '', duration = 1000) {
    const el = document.getElementById(elementId);
    if (!el) return;
    const startTime = performance.now();
    const isFloat = endVal % 1 !== 0;

    const update = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      const current = startVal + (endVal - startVal) * ease;
      el.innerText = (isFloat ? current.toFixed(1) : Math.round(current)) + suffix;
      if (progress < 1) {
        requestAnimationFrame(update);
      }
    };
    requestAnimationFrame(update);
  },

  openUserMenu() {
    const wrap = document.getElementById('user-menu-wrap');
    const trigger = document.getElementById('user-pill-trigger');
    const dropdown = document.getElementById('user-profile-dropdown');
    if (!wrap) return;
    wrap.classList.add('is-open');
    if (trigger) trigger.setAttribute('aria-expanded', 'true');
    if (dropdown) dropdown.setAttribute('aria-hidden', 'false');
  },

  closeUserMenu() {
    const wrap = document.getElementById('user-menu-wrap');
    const trigger = document.getElementById('user-pill-trigger');
    const dropdown = document.getElementById('user-profile-dropdown');
    if (!wrap) return;
    wrap.classList.remove('is-open');
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
    if (dropdown) dropdown.setAttribute('aria-hidden', 'true');
  },

  toggleUserMenu(ev) {
    if (ev && typeof ev.stopPropagation === 'function') {
      ev.stopPropagation();
    }
    const wrap = document.getElementById('user-menu-wrap');
    if (!wrap) return;
    if (wrap.classList.contains('is-open')) {
      this.closeUserMenu();
    } else {
      this.openUserMenu();
    }
  },

  initUserMenu() {
    if (this._userMenuBound) return;
    this._userMenuBound = true;
    document.addEventListener('click', (e) => {
      const wrap = document.getElementById('user-menu-wrap');
      if (wrap && wrap.classList.contains('is-open') && !wrap.contains(e.target)) {
        this.closeUserMenu();
      }
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.closeUserMenu();
      }
    });
  },

  lockPortal() {
    const lockScreen = document.getElementById('lock-screen');
    localStorage.setItem('thapar_is_authenticated', 'false');
    if (this._googleBusySafetyTimer) clearTimeout(this._googleBusySafetyTimer);
    this.setGoogleBtnBusy(false);
    this.closeUserMenu();
    this.setLockView('google');
    this.hideAllFloatingPopups();
    this.closeModal('modal-onboarding');

    if (lockScreen) {
      lockScreen.classList.remove('unlocked');
    }

    this.showToast('Signed out. Please sign in with your @thapar.edu ID.', 'info');
  },

  initProfile() {
    const savedProfile = localStorage.getItem('thapar_user_profile');
    if (savedProfile) {
      try {
        const parsed = JSON.parse(savedProfile);
        if (parsed.email && window.THAPAR_DATA.isThaparEmail(parsed.email)) {
          window.THAPAR_DATA.userProfile = { ...window.THAPAR_DATA.userProfile, ...parsed };
        }
      } catch (e) { }
    }

    this.initUserMenu();
    this.updateProfileUI();
  },

  updateProfileUI() {
    const p = window.THAPAR_DATA.userProfile;
    const nameEls = document.querySelectorAll('.profile-name-val');
    const emailEls = document.querySelectorAll('.profile-email-val');
    const rollEls = document.querySelectorAll('.profile-roll-val');
    const hostelEls = document.querySelectorAll('.profile-hostel-val');
    const avatarEl = document.getElementById('sidebar-avatar');
    const heroGroupBadge = document.getElementById('hero-group-badge');

    const cleanName = (p.name && p.name.trim()) ? p.name.trim() : 'TIET Student';
    const hasNumericRoll = !!(p.rollNumber && /^\d{6,}$/.test(String(p.rollNumber).trim()));
    const decoded = hasNumericRoll ? window.THAPAR_DATA.decodeRollNumber(p.rollNumber) : null;
    const branchDisplay = decoded ? decoded.branchShort : (p.branch ? p.branch.split(' ')[0] : 'TIET');
    const rollText = hasNumericRoll ? `${p.rollNumber} • ${branchDisplay}` : (p.email || 'Verified @thapar.edu');

    nameEls.forEach(el => { el.innerText = cleanName; });
    emailEls.forEach(el => { el.innerText = p.email || 'Verified @thapar.edu'; });
    rollEls.forEach(el => { el.innerText = rollText; });
    hostelEls.forEach(el => { el.innerText = p.hostel || 'TIET Hostel'; });

    if (avatarEl) {
      const words = cleanName.split(/\s+/).filter(Boolean);
      const initials = words.length > 1
        ? (words[0][0] + words[words.length - 1][0]).toUpperCase()
        : cleanName.slice(0, 2).toUpperCase();
      avatarEl.innerText = initials || 'TP';
    }

    if (heroGroupBadge) {
      const semLabel = `Sem ${p.semester || 1}`;
      heroGroupBadge.innerText = p.group
        ? `TIET Patiala · Group ${p.group} · ${semLabel}`
        : `TIET Patiala · ${hasNumericRoll ? p.rollNumber + ' · ' : (p.email ? p.email + ' · ' : '')}${semLabel}`;
    }

    const contribBadge = document.getElementById('contrib-user-badge');
    if (contribBadge) {
      const firstWord = (cleanName.split(/\s+/)[0] || 'STUDENT').toUpperCase();
      contribBadge.textContent = firstWord.slice(0, 14);
    }

    const heroTtBtn = document.getElementById('hero-timetable-btn');
    if (heroTtBtn) {
      heroTtBtn.textContent = p.group
        ? `Group ${p.group} Timetable`
        : 'Live Timetable';
    }

    this.initHeroSubline();

    const heroAllotBtn = document.getElementById('hero-allotment-btn');
    if (heroAllotBtn) {
      heroAllotBtn.innerHTML = p.group
        ? `<span>🏛️</span> Allotment Status (${p.group})`
        : `<span>🏛️</span> Allotment Status`;
    }

    const mobileSheetBadge = document.getElementById('mobile-sheet-badge');
    if (mobileSheetBadge) {
      mobileSheetBadge.textContent = p.group ? `${p.group} · TIET` : 'TIET · CAMPUS';
    }

    const counsLink = document.getElementById('couns-card-group-link');
    if (counsLink) {
      counsLink.textContent = p.group
        ? `📅 View Timetable UG & PG (2026-27 Even) for Group ${p.group} ➔`
        : '📅 View Timetable UG & PG (2026-27 Even) ➔';
    }

    // Sync profile form values if modal open
    this.populateBatchDatalist();
    const nameInput = document.getElementById('profile-name-input');
    const rollInput = document.getElementById('profile-roll-input');
    const branchInput = document.getElementById('profile-branch-input');
    const hostelInput = document.getElementById('profile-hostel-input');
    const groupInput = document.getElementById('profile-group-input');
    const semInput = document.getElementById('profile-sem-input');
    const targetInput = document.getElementById('profile-target-input');

    if (nameInput) nameInput.value = cleanName;
    if (rollInput) rollInput.value = p.rollNumber || '';
    if (branchInput) branchInput.value = p.branch || '';
    if (hostelInput) hostelInput.value = p.hostel || '';
    if (groupInput) groupInput.value = p.group || '';
    if (semInput) semInput.value = p.semester || 1;
    if (targetInput) targetInput.value = p.targetAttendance || 75;

    // Sync Counselling Status modal strictly to filled fields of the active signed-in student
    const cs = window.THAPAR_DATA.counsellingStatus || {};
    const isCounsStudent = hasNumericRoll && String(p.rollNumber) === String(cs.enrollmentNumber);
    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };
    const setShow = (id, show, displayType = '') => {
      const el = document.getElementById(id);
      if (el) el.style.display = show ? displayType : 'none';
    };

    setEl('couns-card-roll', p.rollNumber || p.email || 'CAMPUS ID');
    setEl('couns-card-name', cleanName.toUpperCase());
    setEl('couns-card-group', p.group || 'VERIFIED');
    setEl('couns-card-branch', p.branch || 'BE / B.Tech (TIET Patiala)');
    setEl('couns-card-sem', p.semester || 1);

    const nameCell = document.getElementById('couns-card-name');
    if (nameCell) nameCell.colSpan = isCounsStudent ? 1 : 3;
    setShow('couns-card-father-label', isCounsStudent);
    setShow('couns-card-father', isCounsStudent);
    setShow('couns-row-pcm', isCounsStudent);
    setShow('couns-row-jee', isCounsStudent);

    if (isCounsStudent) {
      setEl('couns-card-father', cs.fatherName);
      setEl('couns-card-pcm', cs.pcmPercent);
      setEl('couns-card-tietno', cs.tietNo);
      setEl('couns-card-jee', cs.jeePercentile);
      setEl('couns-card-rank', cs.jeeRank);
    }

    const appnoVal = isCounsStudent ? cs.applicationNo : (p.email || '');
    setEl('couns-card-appno-label', isCounsStudent ? 'Application No. :' : 'Campus Email :');
    setEl('couns-card-appno', appnoVal || 'VERIFIED');
    setEl('couns-card-cat', isCounsStudent ? cs.categoryDescription : 'THAPAR CAMPUS ID');
    setEl('couns-card-seatcat', isCounsStudent ? cs.seatAllottedCategory : '@THAPAR.EDU AUTHENTICATED');
    setShow('couns-row-appno', true);
  },

  _refreshSublineAfterUnlock() {
    this.initHeroSubline();
  },

  saveProfile(updated, silent = false, skipAttendanceSync = false) {
    const decoded = window.THAPAR_DATA.decodeRollNumber(updated.rollNumber || window.THAPAR_DATA.userProfile.rollNumber);

    const semParsed = parseInt(updated.semester, 10);
    const prevSem = parseInt(window.THAPAR_DATA.userProfile.semester, 10);

    window.THAPAR_DATA.userProfile = {
      ...window.THAPAR_DATA.userProfile,
      ...updated,
      ...(semParsed >= 1 && semParsed <= 8 ? { semester: semParsed } : {}),
      branch: (decoded && (!updated.branch || updated.branch.includes('COE (Computer Engg)'))) ? decoded.branchName : (updated.branch || window.THAPAR_DATA.userProfile.branch)
    };

    localStorage.setItem('thapar_user_profile', JSON.stringify(window.THAPAR_DATA.userProfile));
    this.updateProfileUI();
    if (typeof this.syncProfileView === 'function') {
      this.syncProfileView();
    }

    if (!skipAttendanceSync && window.AttendanceModule) {
      if (updated.rollNumber) {
        window.AttendanceModule.detectBatchFromRoll(updated.rollNumber, true);
      }
      if (updated.group) {
        window.AttendanceModule.syncBatchYearFromGroup(updated.group, true);
      }

      const targetSem = semParsed >= 1 && semParsed <= 8 ? semParsed : prevSem;
      if (targetSem >= 1 && targetSem <= 8 && targetSem !== window.AttendanceModule.currentSemester) {
        window.AttendanceModule.switchSemester(targetSem, true);
      } else {
        if (updated.group && typeof window.AttendanceModule.syncFromTimetableIfFresh === 'function') {
          window.AttendanceModule.syncFromTimetableIfFresh(updated.group);
        }
        window.AttendanceModule.render();
      }

      if (updated.targetAttendance && parseInt(updated.targetAttendance, 10) !== window.AttendanceModule.targetPercentage) {
        window.AttendanceModule.setTarget(parseInt(updated.targetAttendance, 10));
      }
    }

    if (!silent) {
      this.showToast('Profile updated successfully!', 'success');
    }
  },

  initNavigation() {
    document.querySelectorAll('[data-tab-target]').forEach(el => {
      el.addEventListener('click', () => {
        const target = el.dataset.tabTarget;
        this.openView(target);
      });
    });

    this.initScrollSpy();
    this.goHome(false);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => this.updateNavPill());
    }
    window.addEventListener('resize', () => this.updateNavPill());
    let lastScrollY = window.scrollY;
    let navHidden = false;
    window.addEventListener('scroll', () => {
      const y = window.scrollY;
      const bar = document.getElementById('unified-top-bar');
      if (!bar) return;
      bar.classList.toggle('is-scrolled', y > 24);
      if (y > 160 && y > lastScrollY + 6) {
        navHidden = true;
      } else if (y < lastScrollY - 4 || y <= 120) {
        navHidden = false;
      }
      bar.classList.toggle('is-nav-hidden', navHidden);
      lastScrollY = y;
    }, { passive: true });
  },

  updateNavPill() {
    const menu = document.getElementById('bar-nav-menu');
    const pill = document.getElementById('nav-active-pill');
    if (!menu || !pill) return;

    const activeItem = menu.querySelector('.nav-item.active');
    if (!activeItem) {
      pill.style.opacity = '0';
      return;
    }

    pill.style.width = `${activeItem.offsetWidth}px`;
    pill.style.transform = `translateX(${activeItem.offsetLeft}px)`;
    pill.style.opacity = '1';

    // Gently keep active item visible if horizontal scroll is needed on narrow screens
    const targetScrollLeft = activeItem.offsetLeft - (menu.clientWidth - activeItem.offsetWidth) / 2;
    if (menu.scrollWidth > menu.clientWidth) {
      menu.scrollTo({ left: Math.max(0, targetScrollLeft), behavior: 'smooth' });
    }
  },

  setActiveNavTab(tabId) {
    this.currentTab = tabId;
    const RESOURCE_TABS = ['resources', 'dashboard', 'rideshare', 'mess', 'vault', 'bazaar', 'societies', 'feed'];
    const navMatch = RESOURCE_TABS.includes(tabId) ? 'resources' : tabId;
    document.querySelectorAll('.nav-item').forEach(item => {
      item.classList.toggle('active', item.dataset.tabTarget === navMatch);
    });
    const moreTabs = ['about', 'team', 'profile', 'cgpa', 'bazaar', 'societies', 'feed', 'rideshare', 'mess', 'vault'];
    const isMoreTab = moreTabs.includes(tabId);
    document.querySelectorAll('.mobile-nav-btn').forEach(btn => {
      if (btn.id === 'mobile-more-btn') {
        btn.classList.toggle('active', isMoreTab);
      } else {
        btn.classList.toggle('active', btn.dataset.tabTarget === navMatch || btn.dataset.tabTarget === tabId);
      }
    });
    document.querySelectorAll('.mobile-sheet-item[data-tab-target]').forEach(item => {
      item.classList.toggle('active', item.dataset.tabTarget === tabId || item.dataset.tabTarget === navMatch);
    });
    this.updateNavPill();
    this.updateMobileNavPill();
  },

  updateMobileNavPill() {
    const bar = document.getElementById('mobile-bottom-bar');
    const pill = document.getElementById('mobile-nav-active-pill');
    if (!bar || !pill) return;

    if (!this._mobilePillBound) {
      this._mobilePillBound = true;
      window.addEventListener('resize', () => this.updateMobileNavPill());
      window.addEventListener('orientationchange', () => setTimeout(() => this.updateMobileNavPill(), 120));
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => this.updateMobileNavPill());
      }
      document.addEventListener('keydown', e => {
        if (e.key === 'Escape') this.toggleMobileMoreSheet(true);
      });
      bar.querySelectorAll('.mobile-nav-btn[data-tab-target]').forEach(btn => {
        btn.addEventListener('click', () => this.toggleMobileMoreSheet(true));
      });
    }

    if (window.getComputedStyle(bar).display === 'none') return;
    const activeBtn = bar.querySelector('.mobile-nav-btn.active');
    if (!activeBtn || !activeBtn.offsetWidth) {
      pill.style.opacity = '0';
      return;
    }

    bar.classList.add('pill-ready');
    pill.style.width = `${activeBtn.offsetWidth}px`;
    pill.style.transform = `translate3d(${activeBtn.offsetLeft}px, 0, 0)`;
    pill.style.opacity = '1';
  },

  toggleMobileMoreSheet(forceClose = false) {
    const sheet = document.getElementById('mobile-more-sheet');
    const backdrop = document.getElementById('mobile-more-backdrop');
    const moreBtn = document.getElementById('mobile-more-btn');
    if (!sheet || !backdrop) return;

    const shouldOpen = forceClose === true ? false : !sheet.classList.contains('open');
    sheet.classList.toggle('open', shouldOpen);
    backdrop.classList.toggle('open', shouldOpen);
    sheet.setAttribute('aria-hidden', String(!shouldOpen));
    backdrop.setAttribute('aria-hidden', String(!shouldOpen));
    if (moreBtn) {
      moreBtn.classList.toggle('sheet-open', shouldOpen);
      moreBtn.setAttribute('aria-expanded', String(shouldOpen));
    }
  },

  selectMobileSheetTab(tabId) {
    this.toggleMobileMoreSheet(true);
    this.openView(tabId);
  },

  goHome(scrollToTop = true) {
    const wasWorkspace = document.body.dataset.view === 'workspace';
    delete document.body.dataset.view;
    delete document.body.dataset.workspaceGroup;
    document.querySelectorAll('.workspace-tab-view').forEach(v => v.classList.remove('is-active-view', 'page-entering'));
    this.setActiveNavTab('home');
    if (scrollToTop) {
      if (wasWorkspace) {
        window.scrollTo(0, 0);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
    this.triggerPageEnter(document.querySelector('.hero-split-grid'));
    requestAnimationFrame(() => {
      this.replayPanelItemsDownToUp(document.getElementById('main'));
      if (typeof this._updateFooterWordmark === 'function') this._updateFooterWordmark();
    });
    if (this._scanParticleScene) {
      this._scanParticleScene();
    }
    if (this._kickParticleLoop) {
      setTimeout(() => this._kickParticleLoop(), 60);
    }
    setTimeout(() => window.dispatchEvent(new Event('scroll')), 100);
  },

  triggerPageEnter(el) {
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (el._pageEnterTimer) {
      clearTimeout(el._pageEnterTimer);
      el._pageEnterTimer = null;
    }
    el.classList.remove('page-entering');
    void el.offsetWidth;
    el.classList.add('page-entering');
    if (!el.dataset.pageEnterBound) {
      el.dataset.pageEnterBound = '1';
      el.addEventListener('animationend', (e) => {
        if (e.animationName === 'tpPageSlideUp') {
          el.classList.remove('page-entering');
          if (el._pageEnterTimer) {
            clearTimeout(el._pageEnterTimer);
            el._pageEnterTimer = null;
          }
        }
      });
    }
    el._pageEnterTimer = setTimeout(() => {
      el.classList.remove('page-entering');
      el._pageEnterTimer = null;
    }, 560);
  },

  openView(targetId, subResource = null) {
    if (typeof this.closeUserMenu === 'function') this.closeUserMenu();
    const clean = String(targetId || 'home').replace(/^tab-/, '');
    const RESOURCE_SUBS = ['dashboard', 'rideshare', 'mess', 'vault', 'bazaar', 'societies', 'feed'];
    const HOME_SECTIONS = {
      'home': 0,
      'campus-manifesto': 'campus-manifesto',
      'campus-suite-section': 'campus-suite-section',
      'home-roadmap-section': 'home-roadmap-section'
    };

    if (clean === 'home') {
      this.goHome(true);
      return;
    }

    if (HOME_SECTIONS[clean]) {
      this._homeNavLock = clean;
      if (this._homeNavLockTimer) clearTimeout(this._homeNavLockTimer);
      this._homeNavLockTimer = setTimeout(() => { this._homeNavLock = null; }, 850);
      this.goHome(false);
      this.setActiveNavTab(clean);
      const secId = HOME_SECTIONS[clean];
      requestAnimationFrame(() => {
        const el = document.getElementById(secId);
        if (el) {
          const offset = (secId === 'campus-manifesto' && window.innerWidth >= 1024) ? 12 : -84;
          const y = el.getBoundingClientRect().top + window.pageYOffset + offset;
          window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
        }
        this.setActiveNavTab(clean);
      });
      return;
    }

    document.body.dataset.view = 'workspace';
    if (this._scanParticleScene) {
      this._scanParticleScene();
    }
    const isResourceView = clean === 'resources' || RESOURCE_SUBS.includes(clean);
    const activeTabId = clean === 'resources' ? (subResource || 'resources') : clean;

    if (RESOURCE_SUBS.includes(activeTabId)) {
      document.body.dataset.workspaceGroup = 'resource-sub';
      this.activeResourceTab = activeTabId;
    } else {
      delete document.body.dataset.workspaceGroup;
    }

    let matchedView = null;
    document.querySelectorAll('.workspace-tab-view').forEach(v => {
      const match = v.id === `tab-${activeTabId}`;
      v.classList.toggle('is-active-view', match);
      if (match) {
        matchedView = v;
        this.triggerPageEnter(v);
        v.querySelectorAll('.tp-split-inner').forEach(s => s.classList.add('is-revealed'));
      } else {
        v.classList.remove('page-entering');
      }
    });

    const labelMap = {
      about: 'ABOUT THAPARPULSE',
      resources: 'RESOURCES HUB',
      dashboard: 'RESOURCES · ATTENDANCE ENGINE',
      rideshare: 'RESOURCES · CAB POOL & SPLIT FARE',
      mess: 'RESOURCES · HOSTEL MESS & HANGOUTS',
      vault: 'RESOURCES · PYQS & FOLDER ARCHIVE',
      bazaar: 'RESOURCES · BAZAAR & LOST/FOUND',
      societies: 'RESOURCES · SOCIETIES & FEST CORE',
      feed: 'RESOURCES · SENIOR FEED & POLLS',
      timetable: 'LIVE BATCH TIMETABLE',
      team: 'TEAM & CONTRIBUTORS',
      profile: 'STUDENT PROFILE & ALLOTMENT',
      map: 'TIET DIGITAL CAMPUS MAP',
      cgpa: 'CGPA & SGPA SIMULATOR'
    };
    const crumb = document.getElementById('workspace-active-label');
    if (crumb) crumb.textContent = labelMap[activeTabId] || 'CAMPUS WORKSPACE';

    this.setActiveNavTab(isResourceView ? 'resources' : activeTabId);

    if (activeTabId === 'dashboard' && window.AttendanceModule && typeof window.AttendanceModule.syncWithProfile === 'function') {
      window.AttendanceModule.syncWithProfile();
    }
    if (activeTabId === 'profile') this.syncProfileView();
    if (activeTabId === 'team') this.renderFullTeamGrid();
    if (activeTabId === 'map') {
      this.renderCampusMap();
      if (window.CampusMapModule) {
        requestAnimationFrame(() => window.CampusMapModule.kickLoop());
      }
    }
    if (activeTabId === 'cgpa') {
      this.renderSGPACourses();
      this.computeCourseSGPA();
    }
    if (activeTabId === 'timetable' && window.TimetableModule) {
      if (typeof window.TimetableModule.render === 'function') window.TimetableModule.render();
      if (typeof window.TimetableModule.syncFromPrepX === 'function') window.TimetableModule.syncFromPrepX({ silent: true });
    }
    if (activeTabId === 'vault' && window.AcademicModule) {
      if (typeof window.AcademicModule.updatePoolButtons === 'function') window.AcademicModule.updatePoolButtons();
      if (typeof window.AcademicModule.renderFolderGrid === 'function') window.AcademicModule.renderFolderGrid();
      if (typeof window.AcademicModule.render === 'function') window.AcademicModule.render();
      if (typeof window.AcademicModule.syncFromPrepX === 'function') window.AcademicModule.syncFromPrepX({ silent: true });
    }

    window.scrollTo(0, 0);

    if (matchedView) {
      requestAnimationFrame(() => this.replayPanelItemsDownToUp(matchedView));
    }
    const footerEl = document.querySelector('.gdg-footer');
    if (footerEl) {
      requestAnimationFrame(() => {
        this.replayPanelItemsDownToUp(footerEl);
        if (typeof this._updateFooterWordmark === 'function') this._updateFooterWordmark();
      });
    }
  },

  scrollToSection(targetId) {
    this.openView(targetId);
  },

  initScrollSpy() {
    const sections = document.querySelectorAll('[data-home-nav]');
    if (!sections.length) return;

    const observer = new IntersectionObserver((entries) => {
      if (document.body.dataset.view === 'workspace') return;
      if (this._homeNavLock) return;
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const navTarget = entry.target.dataset.homeNav;
          if (navTarget) this.setActiveNavTab(navTarget);
        }
      });
    }, {
      rootMargin: '-25% 0px -60% 0px',
      threshold: 0.05
    });

    sections.forEach(sec => observer.observe(sec));
  },

  triggerPanelUp(el) {
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (el._panelUpTimer) {
      clearTimeout(el._panelUpTimer);
      el._panelUpTimer = null;
    }
    el.classList.remove('panel-up-entering');
    void el.offsetWidth;
    el.classList.add('panel-up-entering');
    if (!el.dataset.panelUpBound) {
      el.dataset.panelUpBound = '1';
      el.addEventListener('animationend', (e) => {
        if (e.animationName === 'tpPanelSlideUp') {
          el.classList.remove('panel-up-entering');
          if (el._panelUpTimer) {
            clearTimeout(el._panelUpTimer);
            el._panelUpTimer = null;
          }
        }
      });
    }
    el._panelUpTimer = setTimeout(() => {
      el.classList.remove('panel-up-entering');
      el._panelUpTimer = null;
    }, 560);
  },

  initScrollReveal() {
    if (typeof IntersectionObserver === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const POP_SELECTORS = [
      // Home sections & panels
      '.home-only-band .gdg-section-head',
      '.gdg-wing-card',
      '.gdg-stat-cell',
      '.tp-stack-left',
      '.tp-team-card',
      '.tp-lead-feature-panel',
      '.tp-contrib-marquee-wrap',
      '.tp-roadmap-card',
      '#join-campus-cta .gdg-wave-inner > *',
      // About page panels
      '.tp-about-hero',
      '.tp-about-intro-grid',
      '.tp-about-stats-band',
      '.tp-verb-card',
      '.tp-story-item',
      '.tp-ledger-row',
      '.tp-org-head',
      '.tp-org-node',
      '.tp-org-leaf',
      '.tp-mentor-card',
      // Resources Hub studio panels
      '.tp-wing-studio-card',
      // Shared workspace headers, filters & cards
      '.content-body .workspace-tab-view .gdg-section-head',
      '.content-body .workspace-tab-view .filter-pills',
      '.content-body .workspace-tab-view .hostel-tabs',
      '.content-body .tab-view > .card',
      '.content-body .tab-view > .dashboard-hero > .card',
      '.content-body .workspace-tab-view > .card',
      // Attendance panel items
      '.stat-overview-card',
      '.metric-box',
      '.bunk-visualizer-card',
      '.subject-card',
      // Rideshare, Mess, Academic Vault & Timetable panels
      '.ride-card',
      '.meal-card',
      '#tab-mess .card-header',
      '.spot-card',
      '.vault-search-box',
      '.vault-subject-head',
      '.vault-win-folder-btn',
      '.paper-card',
      '.vault-pagination-bar',
      '#tt-grid-container',
      '#tt-native-table tr',
      // Bazaar, Societies, Feed & Polls panels
      '.item-card',
      '#lostfound-items-grid > .card',
      '.society-card',
      '.tp-polls-head',
      '#campus-polls-grid > .card',
      '#create-poll-form',
      '.create-post-card',
      '.feed-post-card',
      // Profile, Map & CGPA panels
      '#tab-profile .tp-profile-grid > .card',
      '#tab-profile .tp-pf-box',
      '.tp-map-toolbar',
      '.tp-map-cat-row',
      '.tp-map-stage',
      '#tab-map .card',
      '#map-inspector-card .tp-map-metric',
      '.tp-map-quick-chip',
      '#cgpa-target-panel .form-row',
      '#cgpa-target-panel button[type="submit"]',
      '.sgpa-course-row',
      // Footer brand, socials, links & bottom bar
      '.gdg-footer-grid > div:first-child > div:first-child',
      '.gdg-footer-grid > div:first-child > p',
      '.tp-footer-socials > *',
      '.gdg-footer-cols .gdg-footer-heading',
      '.gdg-footer-cols address',
      '.gdg-footer-links li',
      '.gdg-footer-bottom > *'
    ].join(', ');
    this._revealPopSelectors = POP_SELECTORS;

    const settleElement = (el) => {
      if (el._popTimer) {
        clearTimeout(el._popTimer);
        el._popTimer = null;
      }
      el.classList.remove('pop-animating');
      el.classList.add('in-view');
    };

    const revealElement = (el, delayMs) => {
      if (el.classList.contains('in-view') || el.classList.contains('pop-animating')) return;
      if (el._popTimer) clearTimeout(el._popTimer);
      el.style.setProperty('--pop-delay', `${delayMs}ms`);
      el.classList.add('pop-animating');
      if (!el.dataset.popBound) {
        el.dataset.popBound = '1';
        el.addEventListener('animationend', (e) => {
          if (e.animationName === 'scrollPopUp' && el.classList.contains('pop-animating')) {
            settleElement(el);
          }
        });
      }
      el._popTimer = setTimeout(() => {
        if (el.classList.contains('pop-animating')) {
          settleElement(el);
        }
      }, 720 + delayMs);
    };

    const isElementInActiveView = (el) => {
      const hiddenTab = el.closest('.workspace-tab-view:not(.is-active-view)');
      if (hiddenTab) return false;
      const inWorkspace = document.body.dataset.view === 'workspace';
      if (inWorkspace && el.closest('.home-only-band')) return false;
      if (!inWorkspace && el.closest('.workspace-tab-view')) return false;
      return el.offsetParent !== null;
    };

    this._settleRevealElement = settleElement;
    this._revealElement = revealElement;
    this._isElementInActiveView = isElementInActiveView;

    const observer = new IntersectionObserver((entries) => {
      let batchIndex = 0;
      entries.forEach((entry) => {
        const el = entry.target;
        if (!isElementInActiveView(el)) return;
        if (entry.isIntersecting) {
          const delayMs = Math.min(batchIndex, 10) * 55;
          batchIndex++;
          revealElement(el, delayMs);
        } else if (entry.boundingClientRect.bottom < 0 && !el.classList.contains('in-view') && !el.classList.contains('pop-animating')) {
          settleElement(el);
        }
      });
    }, {
      rootMargin: '40px 0px -18px 0px',
      threshold: 0.02
    });
    this._revealObserver = observer;

    const sweepVisibleTargets = () => {
      const vh = window.innerHeight || 900;
      let sweepIdx = 0;
      document.querySelectorAll('.scroll-pop:not(.in-view):not(.pop-animating)').forEach((el) => {
        if (!isElementInActiveView(el)) return;
        const rect = el.getBoundingClientRect();
        if (rect.height <= 0) return;
        if (rect.bottom < -40) {
          settleElement(el);
        } else if (rect.top <= vh - 10) {
          const delayMs = Math.min(sweepIdx, 10) * 55;
          sweepIdx++;
          revealElement(el, delayMs);
        }
      });
    };

    if (!this._scrollRevealSweepBound) {
      this._scrollRevealSweepBound = true;
      window.addEventListener('scroll', sweepVisibleTargets, { passive: true });
    }

    const registerTargets = (isDynamicUpdate = false, rootEl = document) => {
      const vh = window.innerHeight || 900;
      let dynamicIdx = 0;
      rootEl.querySelectorAll(POP_SELECTORS).forEach((el, idx) => {
        if (el.dataset.scrollPopReady) return;
        el.dataset.scrollPopReady = '1';
        el.classList.add('scroll-pop');
        observer.observe(el);

        if (isDynamicUpdate && isElementInActiveView(el)) {
          const rect = el.getBoundingClientRect();
          if (rect.height > 0 && rect.top <= vh - 10 && rect.bottom >= 0) {
            const delayMs = Math.min(dynamicIdx, 10) * 55;
            dynamicIdx++;
            revealElement(el, delayMs);
          } else if (rect.height > 0 && rect.bottom < 0) {
            settleElement(el);
          }
          return;
        }

        const siblingIndex = el.parentElement
          ? Array.from(el.parentElement.children).indexOf(el)
          : idx;
        el.style.setProperty('--pop-delay', `${Math.min(Math.max(siblingIndex, 0), 8) * 55}ms`);
      });
    };
    this._registerRevealTargets = registerTargets;

    registerTargets(false, document);

    const observeRoot = document.getElementById('main') || document.querySelector('.content-body');
    if (observeRoot && typeof MutationObserver !== 'undefined') {
      const mutObserver = new MutationObserver(() => {
        registerTargets(true, observeRoot);
      });
      mutObserver.observe(observeRoot, { childList: true, subtree: true });
    }
  },

  replayPanelItemsDownToUp(root) {
    if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (typeof this._registerRevealTargets === 'function') {
      this._registerRevealTargets(false, root);
    }
    const candidates = [
      ...(root.matches && root.matches('.scroll-pop') ? [root] : []),
      ...root.querySelectorAll('.scroll-pop')
    ];
    const items = candidates.filter((el) => (
      typeof this._isElementInActiveView === 'function' ? this._isElementInActiveView(el) : true
    ));
    if (!items.length) return;

    items.forEach((el) => {
      if (el._popTimer) {
        clearTimeout(el._popTimer);
        el._popTimer = null;
      }
      el.classList.remove('in-view', 'pop-animating');
    });
    void root.offsetWidth;

    const vh = window.innerHeight || 900;
    let visIdx = 0;
    items.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.height <= 0) return;
      if (rect.bottom < -40) {
        if (typeof this._settleRevealElement === 'function') this._settleRevealElement(el);
      } else if (rect.top <= vh + 50) {
        const delayMs = Math.min(visIdx, 12) * 55;
        visIdx++;
        if (typeof this._revealElement === 'function') this._revealElement(el, delayMs);
      } else if (this._revealObserver) {
        this._revealObserver.observe(el);
      }
    });
  },

  switchTab(tabId) {
    this.scrollToSection(`tab-${tabId}`);
  },

  _escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  openCommandPalette() {
    this.openModal('modal-command-palette');
    const input = document.getElementById('cmd-search-input');
    if (input) {
      input.value = '';
      this.filterCommandPalette('');
      setTimeout(() => input.focus(), 100);
    } else {
      this.filterCommandPalette('');
    }
  },

  initCommandPalette() {
    // Listen for Ctrl+K or Cmd+K
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        this.openCommandPalette();
      }
    });

    const cmdInput = document.getElementById('cmd-search-input');
    if (cmdInput) {
      cmdInput.addEventListener('input', (e) => {
        this.filterCommandPalette(e.target.value);
      });
      cmdInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && this._filteredCommands && this._filteredCommands.length > 0) {
          e.preventDefault();
          this.executeCommand(this._filteredCommands[0]);
        }
      });
    }

    const headerSearchTrigger = document.getElementById('global-search-trigger');
    if (headerSearchTrigger) {
      headerSearchTrigger.addEventListener('click', () => {
        this.openCommandPalette();
      });
    }

    const resultsList = document.getElementById('cmd-results-list');
    if (resultsList) {
      resultsList.addEventListener('click', (e) => {
        const itemEl = e.target.closest('[data-cmd-index]');
        if (!itemEl || !this._filteredCommands) return;
        const idx = parseInt(itemEl.dataset.cmdIndex, 10);
        const cmd = this._filteredCommands[idx];
        if (cmd) this.executeCommand(cmd);
      });
    }
  },

  getSearchableCommands() {
    const coreActions = [
      { name: "Attendance & Safe Bunk Forecaster", tab: "dashboard", icon: "📊", desc: "Check if you can bunk tomorrow's 8 AM lab" },
      { name: "Find / Post Cab to Rajpura Station", tab: "rideshare", icon: "🚗", desc: "Split taxi fare for Vande Bharat / Shatabdi" },
      { name: "Find Cab to Chandigarh / Airport", tab: "rideshare", icon: "✈️", desc: "Weekend trips to Elante Mall or IXC Airport" },
      { name: "Hostel J / M / H / E Mess Menu", tab: "mess", icon: "🍛", desc: "Check today's lunch/dinner & vote if it's edible" },
      { name: "COS / Nirvana Food Kiosks Numbers", tab: "mess", icon: "🍔", desc: "Late night Maggi, Rolls Nation & Frappe" },
      { name: "Download MST / EST PYQs", tab: "vault", icon: "📚", desc: "UCS415, UMA010, UTA018 question papers" },
      { name: "Buy / Sell Cycles (Hero Sprint)", tab: "bazaar", icon: "🚲", desc: "Campus bicycle resale & ED drafters" },
      { name: "Lost & Found Items Board", tab: "bazaar", icon: "🔍", desc: "Report or claim lost earphones / Casio calculators" },
      { name: "CCS / OWASP / MLSC Recruitments", tab: "societies", icon: "⚡", desc: "Society test rounds & Saturnalia volunteer drive" },
      { name: "Senior Advice on Placements", tab: "feed", icon: "💡", desc: "Placement & DSA interview roadmaps" },
      { name: "Target CGPA Simulator", tab: "cgpa", icon: "🎯", desc: "Calculate MST/EST marks for 8.5+ CGPA" },
      { name: "Install Thapar Pulse App", action: "install", icon: "📲", desc: "Install as an app on Android, iPhone, or Desktop" }
    ];

    const data = window.THAPAR_DATA;
    if (!data) return { coreActions, allItems: coreActions };

    const extraItems = [];
    const mealLabels = { breakfast: "Breakfast", lunch: "Lunch", snacks: "Snacks", dinner: "Dinner" };

    // Mess menus by hostel, day, and dish
    if (data.messMenus) {
      Object.entries(data.messMenus).forEach(([hostel, days]) => {
        Object.entries(days).forEach(([day, meals]) => {
          Object.entries(meals).forEach(([mealKey, dishes]) => {
            if (!Array.isArray(dishes)) return;
            const mealLabel = mealLabels[mealKey] || mealKey;
            dishes.forEach(dish => {
              extraItems.push({
                name: dish,
                tab: "mess",
                hostel,
                day,
                icon: "🍽️",
                desc: `${hostel} • ${day} ${mealLabel}`,
                searchText: `${dish} ${hostel} ${day} ${mealLabel} mess menu`.toLowerCase()
              });
            });
          });
        });
      });
    }

    // Campus food spots
    if (Array.isArray(data.foodSpots)) {
      data.foodSpots.forEach(spot => {
        extraItems.push({
          name: spot.name,
          tab: "mess",
          icon: "🍔",
          desc: `${spot.location} • ${spot.famousFor}`,
          searchText: `${spot.name} ${spot.location} ${spot.famousFor} food`.toLowerCase()
        });
      });
    }

    // Academic Vault PYQs & Notes
    if (Array.isArray(data.academicVault)) {
      data.academicVault.forEach(doc => {
        extraItems.push({
          name: `${doc.courseCode}: ${doc.title}`,
          tab: "vault",
          icon: "📄",
          desc: `${doc.type} • Sem ${doc.semester} • ${(doc.tags || []).join(', ')}`,
          searchText: `${doc.courseCode} ${doc.title} ${doc.type} ${doc.branch} ${(doc.tags || []).join(' ')}`.toLowerCase()
        });
      });
    }

    // Marketplace & Lost and Found
    if (Array.isArray(data.marketplaceItems)) {
      data.marketplaceItems.forEach(item => {
        extraItems.push({
          name: item.title,
          tab: "bazaar",
          icon: item.iconEmoji || "🛍️",
          desc: `₹${item.price} • ${item.category} (${item.sellerHostel})`,
          searchText: `${item.title} ${item.category} ${item.description} ${item.sellerHostel}`.toLowerCase()
        });
      });
    }

    if (Array.isArray(data.lostAndFound)) {
      data.lostAndFound.forEach(entry => {
        extraItems.push({
          name: `${entry.type}: ${entry.title}`,
          tab: "bazaar",
          icon: "🔍",
          desc: `${entry.location} • ${entry.status}`,
          searchText: `${entry.type} ${entry.title} ${entry.location} ${entry.details}`.toLowerCase()
        });
      });
    }

    // Societies
    if (Array.isArray(data.societies)) {
      data.societies.forEach(soc => {
        extraItems.push({
          name: `${soc.name} (${soc.shortName})`,
          tab: "societies",
          icon: soc.logoEmoji || "⚡",
          desc: `${soc.category} • ${soc.recruitmentStatus}`,
          searchText: `${soc.name} ${soc.shortName} ${soc.category} ${(soc.roles || []).join(' ')}`.toLowerCase()
        });
      });
    }

    // 3D TIET Campus Map Buildings & Hostels
    if (Array.isArray(data.campusMapNodes)) {
      data.campusMapNodes.forEach(node => {
        extraItems.push({
          name: `${node.short} — ${node.name}`,
          tab: "map",
          mapNodeId: node.id,
          icon: "🗺️",
          desc: `${node.category} • ${node.walkFromGate1} from Main Gate`,
          searchText: `${node.short} ${node.name} ${node.aliases || ''} ${node.category} ${node.desc} map block`.toLowerCase()
        });
      });
    }

    return {
      coreActions,
      allItems: [...coreActions, ...extraItems]
    };
  },

  filterCommandPalette(query) {
    const list = document.getElementById('cmd-results-list');
    if (!list) return;

    const q = (query || '').toLowerCase().trim();
    const { coreActions, allItems } = this.getSearchableCommands();

    let filtered;
    if (!q) {
      filtered = coreActions;
    } else {
      const tokens = q.split(/\s+/).filter(Boolean);
      filtered = allItems.filter(item => {
        const haystack = item.searchText || `${item.name} ${item.desc}`.toLowerCase();
        return tokens.every(tok => haystack.includes(tok));
      }).slice(0, 20);
    }

    this._filteredCommands = filtered;

    if (filtered.length === 0) {
      list.innerHTML = `
        <div style="padding: 1.25rem; text-align: center; color: var(--text-muted); font-size: 0.85rem;">
          No matching items found for "<strong>${this._escapeHtml(query)}</strong>".
        </div>
      `;
      return;
    }

    list.innerHTML = filtered.map((a, idx) => `
      <div class="user-quick-profile" data-cmd-index="${idx}" style="margin-bottom: 0.5rem; justify-content: space-between; cursor: pointer;">
        <div style="display: flex; align-items: center; gap: 0.75rem;">
          <span style="font-size: 1.25rem;">${this._escapeHtml(a.icon)}</span>
          <div>
            <h4 style="font-size: 0.9rem; font-weight: 700;">${this._escapeHtml(a.name)}</h4>
            <p style="font-size: 0.75rem; color: var(--text-muted);">${this._escapeHtml(a.desc)}</p>
          </div>
        </div>
        <span class="search-kbd">Enter ➔</span>
      </div>
    `).join('');
  },

  executeCommand(cmdOrTabId) {
    this.closeModal('modal-command-palette');
    if (typeof cmdOrTabId === 'string') {
      this.switchTab(cmdOrTabId);
      return;
    }
    if (!cmdOrTabId) return;

    if (cmdOrTabId.action === 'install') {
      this.triggerInstall();
      return;
    }

    if (cmdOrTabId.tab === 'mess' && window.MessModule) {
      if (cmdOrTabId.hostel) window.MessModule.setHostel(cmdOrTabId.hostel);
      if (cmdOrTabId.day) window.MessModule.setDay(cmdOrTabId.day);
    }
    this.switchTab(cmdOrTabId.tab);
    if (cmdOrTabId.tab === 'map' && cmdOrTabId.mapNodeId) {
      requestAnimationFrame(() => this.goToMapBlock(cmdOrTabId.mapNodeId));
    }
  },

  initModals() {
    // Backdrop click close (skip locked onboarding modal)
    document.querySelectorAll('.modal-backdrop').forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal && modal.dataset.lockedModal !== 'true') {
          modal.classList.remove('active');
        }
      });
    });

    // Close buttons
    document.querySelectorAll('.modal-close-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const modal = btn.closest('.modal-backdrop');
        if (modal) modal.classList.remove('active');
      });
    });

    // Escape key (skip locked onboarding modal)
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop.active').forEach(m => {
          if (m.dataset.lockedModal !== 'true') m.classList.remove('active');
        });
      }
    });

    // First-time onboarding form listener (Username & Batch No.)
    const onboardForm = document.getElementById('form-onboarding');
    if (onboardForm) {
      onboardForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const nameVal = (document.getElementById('onboard-name-input')?.value || '').trim();
        const rawBatch = (document.getElementById('onboard-batch-input')?.value || '').trim().toUpperCase();
        if (!nameVal || !rawBatch) {
          this.showToast('Please enter both your username and batch number.', 'error');
          return;
        }
        const batchVal = (window.TimetableModule && typeof window.TimetableModule.resolveGroup === 'function'
          ? window.TimetableModule.resolveGroup(rawBatch)
          : '') || rawBatch;
        const activeEmail = this._onboardingEmail || window.THAPAR_DATA.userProfile.email || '';

        if (window.TimetableModule && batchVal) {
          window.TimetableModule.selectGroup(batchVal);
        }

        if (window.AttendanceModule && typeof window.AttendanceModule.resetForFirstLogin === 'function' && !window.AttendanceModule.hasRecordedClasses()) {
          window.AttendanceModule.resetForFirstLogin(batchVal);
        }

        this.saveAccountOnboarding(activeEmail, nameVal, batchVal, {
          semester: window.AttendanceModule ? window.AttendanceModule.currentSemester : window.THAPAR_DATA.userProfile.semester
        });

        this.saveProfile({
          name: nameVal,
          group: batchVal,
          ...(activeEmail ? { email: activeEmail } : {})
        }, true, true);

        this.closeModal('modal-onboarding');
        this.showToast(`Welcome, ${nameVal} (Batch ${batchVal})! Attendance set to 0% & timetable synced ⚡`, 'success');
        this.initFloatingPopups();
      });
    }

    // Profile form listener
    const profileForm = document.getElementById('form-user-profile');
    if (profileForm) {
      profileForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const semEl = document.getElementById('profile-sem-input');
        const nameVal = document.getElementById('profile-name-input').value.trim();
        const rollVal = document.getElementById('profile-roll-input').value.trim();
        const branchVal = document.getElementById('profile-branch-input').value.trim();
        const hostelVal = document.getElementById('profile-hostel-input').value.trim();
        const semVal = semEl ? parseInt(semEl.value, 10) : 1;
        const targetVal = parseInt(document.getElementById('profile-target-input').value, 10) || 75;
        const rawGroup = (document.getElementById('profile-group-input')?.value || '').trim().toUpperCase();
        const groupVal = (window.TimetableModule && typeof window.TimetableModule.resolveGroup === 'function' && rawGroup
          ? window.TimetableModule.resolveGroup(rawGroup)
          : '') || rawGroup;
        const activeEmail = window.THAPAR_DATA.userProfile.email || '';
        if (activeEmail) {
          this.saveAccountOnboarding(activeEmail, nameVal, groupVal || window.THAPAR_DATA.userProfile.group || '', {
            rollNumber: rollVal,
            branch: branchVal,
            hostel: hostelVal,
            semester: semVal,
            targetAttendance: targetVal
          });
        }
        if (window.TimetableModule && groupVal) {
          window.TimetableModule.selectGroup(groupVal);
        }
        this.saveProfile({
          name: nameVal,
          rollNumber: rollVal,
          branch: branchVal,
          hostel: hostelVal,
          ...(groupVal ? { group: groupVal } : {}),
          semester: semVal,
          targetAttendance: targetVal
        });
        this.closeModal('modal-user-profile');
      });
    }

    // Live-sync Active Semester dropdown in #tab-profile immediately on selection
    const pvSemSelect = document.getElementById('pv-input-sem');
    if (pvSemSelect && !pvSemSelect.dataset.boundSemSync) {
      pvSemSelect.dataset.boundSemSync = '1';
      pvSemSelect.addEventListener('change', () => {
        const semVal = parseInt(pvSemSelect.value, 10);
        if (!semVal || semVal < 1 || semVal > 8) return;
        const activeEmail = window.THAPAR_DATA.userProfile.email || '';
        if (activeEmail) {
          this.saveAccountOnboarding(activeEmail, undefined, undefined, { semester: semVal });
        }
        this.saveProfile({ semester: semVal }, true);
        this.showToast(`Active semester set to Semester ${semVal} ⚡`, 'info');
      });
    }

    // Apply to Contribute form listener (routes all requests to WhatsApp +91 7341177550)
    const applyContribForm = document.getElementById('form-apply-contribute');
    if (applyContribForm) {
      applyContribForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.submitContributeApplication();
      });
    }
  },

  submitContributeApplication() {
    const topicEl = document.getElementById('contrib-topic-select');
    const phoneEl = document.getElementById('contrib-whatsapp-input');
    const commentsEl = document.getElementById('contrib-comments-input');
    const sentBanner = document.getElementById('contrib-sent-banner');
    const waFallback = document.getElementById('contrib-wa-fallback-link');

    const rawPhone = (phoneEl?.value || '').replace(/\D/g, '');
    const normalizedPhone = rawPhone.length > 10 && rawPhone.startsWith('91')
      ? rawPhone.slice(-10)
      : rawPhone;

    if (normalizedPhone.length !== 10) {
      this.showToast('Please enter a valid 10-digit WhatsApp number.', 'error');
      if (phoneEl) phoneEl.focus();
      return;
    }

    const profile = window.THAPAR_DATA?.userProfile || {};
    const senderName = (profile.name || 'TIET Student').trim();
    const senderEmail = (profile.email || '').trim();
    const senderBatch = (profile.group || '').trim();
    const helpTopic = (topicEl?.value || 'Resources & Notes').trim();
    const comments = (commentsEl?.value || '').trim();

    const lines = [
      '*ThaparPulse — Apply to Contribute*',
      `Name: ${senderName}`,
      ...(senderEmail ? [`Email: ${senderEmail}`] : []),
      ...(senderBatch ? [`Batch: ${senderBatch}`] : []),
      `Help Area: ${helpTopic}`,
      `WhatsApp: +91 ${normalizedPhone}`,
      `Comments: ${comments || 'Hello! I would like to contribute.'}`
    ];

    const targetNumber = '917341177550';
    const waUrl = `https://wa.me/${targetNumber}?text=${encodeURIComponent(lines.join('\n'))}`;

    try {
      const history = JSON.parse(localStorage.getItem('thapar_contrib_requests') || '[]');
      history.unshift({
        name: senderName,
        email: senderEmail,
        batch: senderBatch,
        topic: helpTopic,
        whatsapp: `+91${normalizedPhone}`,
        comments,
        target: '+917341177550',
        submittedAt: Date.now()
      });
      localStorage.setItem('thapar_contrib_requests', JSON.stringify(history.slice(0, 20)));
    } catch (e) { }

    if (waFallback) waFallback.href = waUrl;
    if (sentBanner) sentBanner.style.display = 'block';

    window.open(waUrl, '_blank', 'noopener,noreferrer');
    this.showToast('Opening WhatsApp to send application to +91 7341177550 🚀', 'success');
  },

  openModal(modalId) {
    if (typeof this.closeUserMenu === 'function') this.closeUserMenu();
    if (modalId === 'modal-user-profile' || modalId === 'modal-contrib-pyq') {
      this.updateProfileUI();
    }
    if (modalId === 'modal-contrib-pyq') {
      const sentBanner = document.getElementById('contrib-sent-banner');
      if (sentBanner) sentBanner.style.display = 'none';
      setTimeout(() => {
        const waInput = document.getElementById('contrib-whatsapp-input');
        if (waInput) waInput.focus();
      }, 150);
    }
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.add('active');
  },

  closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.remove('active');
  },

  closeAllModals() {
    document.querySelectorAll('.modal-backdrop.active').forEach((m) => {
      if (m.dataset.lockedModal !== 'true') {
        m.classList.remove('active');
      }
    });
  },

  showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.setAttribute('role', 'status');

    let iconSvg = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 8h.01"></path><path d="M11 12h1v4h1"></path></svg>';
    if (type === 'success') {
      iconSvg = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7"></path></svg>';
    } else if (type === 'error') {
      iconSvg = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="m15 9-6 6"></path><path d="m9 9 6 6"></path></svg>';
    }

    toast.innerHTML = `
      <span class="toast-icon" aria-hidden="true">${iconSvg}</span>
      <span class="toast-text">${message}</span>
      <button type="button" class="toast-close" aria-label="Dismiss notification">
        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>
      </button>
      <span class="toast-progress" aria-hidden="true"></span>
    `;

    let closed = false;
    let removeTimer = null;
    const dismiss = () => {
      if (closed) return;
      closed = true;
      if (removeTimer) clearTimeout(removeTimer);
      toast.classList.add('is-leaving');
      setTimeout(() => toast.remove(), 290);
    };

    const closeBtn = toast.querySelector('.toast-close');
    if (closeBtn) closeBtn.addEventListener('click', dismiss);

    container.appendChild(toast);
    removeTimer = setTimeout(dismiss, 3800);
  },

  _runTypewriter(timerKey, el, items, { cursorClass = 'ticker-cursor', typeMs = 40, deleteMs = 20, pauseMs = 2200, gapMs = 350 } = {}) {
    if (!el || !Array.isArray(items) || items.length === 0) return;

    this._typewriterTimers = this._typewriterTimers || {};
    if (this._typewriterTimers[timerKey]) {
      clearTimeout(this._typewriterTimers[timerKey]);
      clearInterval(this._typewriterTimers[timerKey]);
    }

    const renderParts = (item, count, showCursor) => {
      const prefixChars = Array.from(item.prefix || '');
      const bodyChars = Array.from(item.body || '');
      const typedPrefix = prefixChars.length
        ? `<strong>${this._escapeHtml(prefixChars.slice(0, Math.min(count, prefixChars.length)).join(''))}</strong>`
        : '';
      const typedBody = count > prefixChars.length
        ? this._escapeHtml(bodyChars.slice(0, count - prefixChars.length).join(''))
        : '';
      const cursor = showCursor ? `<span class="${cursorClass}" aria-hidden="true">|</span>` : '';
      el.innerHTML = `${typedPrefix}${typedBody}${cursor}`;
    };

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      let idx = 0;
      const showStatic = () => {
        const item = items[idx];
        const total = Array.from(item.prefix || '').length + Array.from(item.body || '').length;
        renderParts(item, total, false);
      };
      showStatic();
      this._typewriterTimers[timerKey] = setInterval(() => {
        idx = (idx + 1) % items.length;
        showStatic();
      }, 6000);
      return;
    }

    let itemIdx = 0;
    let charCount = 0;
    let isDeleting = false;

    const tick = () => {
      const item = items[itemIdx];
      const totalChars = Array.from(item.prefix || '').length + Array.from(item.body || '').length;

      charCount = isDeleting ? Math.max(0, charCount - 1) : Math.min(totalChars, charCount + 1);
      renderParts(item, charCount, true);

      let nextDelay = isDeleting ? deleteMs : typeMs;
      if (!isDeleting && charCount >= totalChars) {
        isDeleting = true;
        nextDelay = pauseMs;
      } else if (isDeleting && charCount <= 0) {
        isDeleting = false;
        itemIdx = (itemIdx + 1) % items.length;
        nextDelay = gapMs;
      }

      this._typewriterTimers[timerKey] = setTimeout(tick, nextDelay);
    };

    tick();
  },

  initTicker() {
    const tickerEl = document.getElementById('campus-ticker-content');
    const alerts = [
      { prefix: "🔥 CCS HackTU Registrations", body: " are now live for 2026!" },
      { prefix: "🚨 Webkiosk Attendance Warning:", body: " Ensure all subjects are >=75% before MST-1 hall tickets release." },
      { prefix: "🚗 Cab Pool Alert:", body: " 3 seats open for Rajpura Junction (Sunday Vande Bharat connection)." },
      { prefix: "🍛 Hostel J Mess Special:", body: " Friday slow-cooked Dal Makhani & Gulab Jamun tonight!" },
      { prefix: "📚 Academic Vault:", body: " Added Pool A & Pool B notes, books, and solved PYQs." }
    ];
    this._runTypewriter('ticker', tickerEl, alerts, { cursorClass: 'ticker-cursor' });
  },

  initHeroSubline() {
    const sublineEl = document.getElementById('hero-subline-text');
    if (!sublineEl) return;
    const p = window.THAPAR_DATA?.userProfile;
    const groupText = p?.group ? `synced to Group ${p.group}` : 'verified with @thapar.edu';
    sublineEl.textContent = `We're the student workspace of TIET Patiala — tracking 75% attendance, Rajpura cab pools, hostel mess menus, and PYQs ${groupText}.`;
  },

  syncThemeUI(theme) {
    const isLight = theme === 'light';
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', isLight ? '#f6f5f1' : '#06070b');

    const titleText = isLight ? 'Switch to dark theme' : 'Switch to light theme';
    const lockBtn = document.getElementById('lock-theme-toggle-btn');
    if (lockBtn) lockBtn.title = titleText;

    const headerBtn = document.getElementById('theme-toggle-btn');
    if (headerBtn) headerBtn.title = titleText;

    const mobileIcon = document.getElementById('mobile-theme-icon');
    const mobileLabel = document.getElementById('mobile-theme-label');
    if (mobileIcon) {
      mobileIcon.innerHTML = isLight
        ? '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>'
        : '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
    }
    if (mobileLabel) mobileLabel.textContent = isLight ? 'Dark Mode' : 'Light Mode';

    this.syncHeroDustTheme();
    if (typeof this.renderGoogleSignInButton === 'function') {
      this.renderGoogleSignInButton();
    }
  },

  toggleTheme(ev) {
    const curr = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = curr === 'light' ? 'dark' : 'light';
    const apply = () => {
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('thapar_theme', next);
      this.syncThemeUI(next);
    };

    const headerBtn = document.getElementById('theme-toggle-btn');
    const lockBtn = document.getElementById('lock-theme-toggle-btn');
    const activeBtn = (ev && ev.currentTarget && ev.currentTarget.getBoundingClientRect)
      ? ev.currentTarget
      : ((lockBtn && lockBtn.offsetParent !== null) ? lockBtn : headerBtn);

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!document.startViewTransition || reduced) {
      apply();
    } else {
      const rect = activeBtn ? activeBtn.getBoundingClientRect() : null;
      const x = (ev && typeof ev.clientX === 'number' && ev.clientX > 0)
        ? ev.clientX
        : (rect ? rect.left + rect.width / 2 : window.innerWidth - 40);
      const y = (ev && typeof ev.clientY === 'number' && ev.clientY > 0)
        ? ev.clientY
        : (rect ? rect.top + rect.height / 2 : 40);
      const maxR = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
      const transition = document.startViewTransition(apply);
      if (transition && transition.ready) {
        transition.ready.then(() => {
          document.documentElement.animate(
            { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${maxR}px at ${x}px ${y}px)`] },
            { duration: 750, easing: 'cubic-bezier(0.76, 0, 0.24, 1)', pseudoElement: '::view-transition-new(root)' }
          );
        }).catch(() => { });
      }
    }

    [headerBtn, lockBtn].forEach((b) => {
      if (!b) return;
      b.classList.remove('spinning');
      void b.offsetWidth;
      b.classList.add('spinning');
    });

    this.showToast(`Switched to ${next} mode`, 'info');
  },

  initTheme() {
    const savedTheme = localStorage.getItem('thapar_theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
    this.syncThemeUI(savedTheme);

    const toggleBtn = document.getElementById('theme-toggle-btn');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', (e) => {
        this.toggleTheme(e);
      });
    }
  },

  _deferredInstallPrompt: null,

  isAppInstalled() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  },

  updateInstallButtons() {
    const installed = this.isAppInstalled();
    document.querySelectorAll('[data-install-trigger]').forEach(btn => {
      btn.style.display = installed ? 'none' : '';
    });
  },

  initPWA() {
    this.updateInstallButtons();

    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.protocol === 'http:')) {
      const hadController = !!navigator.serviceWorker.controller;
      let swReloading = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (hadController && !swReloading) {
          swReloading = true;
          window.location.reload();
        }
      });
      const registerSW = () => {
        navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
          if (reg && typeof reg.update === 'function') {
            reg.update().catch(() => { });
          }
        }).catch(() => {
          // Service worker registration skipped if blocked by environment
        });
      };
      if (document.readyState === 'complete') {
        registerSW();
      } else {
        window.addEventListener('load', registerSW);
      }
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this._deferredInstallPrompt = e;
      this.updateInstallButtons();
    });

    window.addEventListener('appinstalled', () => {
      this._deferredInstallPrompt = null;
      this.updateInstallButtons();
      this.dismissInstallPopup(true);
      this.closeModal('modal-pwa-install');
      this.showToast('Thapar Pulse installed on your device! 🎉', 'success');
    });
  },

  async triggerInstall() {
    if (this.isAppInstalled()) {
      this.showToast('Thapar Pulse is already installed.', 'info');
      return;
    }

    if (this._deferredInstallPrompt) {
      this._deferredInstallPrompt.prompt();
      try {
        const choice = await this._deferredInstallPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          this._deferredInstallPrompt = null;
          this.updateInstallButtons();
          return;
        }
      } catch (err) {
        // Fall through to manual install steps if prompt fails
      }
      return;
    }

    this.showInstallHelpModal();
  },

  showInstallHelpModal() {
    const stepsEl = document.getElementById('pwa-install-steps');
    if (stepsEl) {
      const ua = navigator.userAgent || '';
      const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      const isAndroid = /Android/i.test(ua);

      if (isIOS) {
        stepsEl.innerHTML = `
          <p style="margin-bottom: 0.6rem; font-weight: 700; color: var(--text-primary);">Install on iPhone / iPad (Safari):</p>
          <ol style="padding-left: 1.2rem; display: flex; flex-direction: column; gap: 0.4rem;">
            <li>Tap the <strong>Share</strong> icon (square with upward arrow) in Safari's toolbar.</li>
            <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
            <li>Tap <strong>Add</strong> in the top-right corner.</li>
          </ol>
        `;
      } else if (isAndroid) {
        stepsEl.innerHTML = `
          <p style="margin-bottom: 0.6rem; font-weight: 700; color: var(--text-primary);">Install on Android (Chrome / Edge):</p>
          <ol style="padding-left: 1.2rem; display: flex; flex-direction: column; gap: 0.4rem;">
            <li>Tap the browser menu (<strong>⋮</strong>) in the top-right corner.</li>
            <li>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
            <li>Confirm <strong>Install</strong> to add the <strong>TP</strong> icon to your phone.</li>
          </ol>
        `;
      } else {
        stepsEl.innerHTML = `
          <p style="margin-bottom: 0.6rem; font-weight: 700; color: var(--text-primary);">Install on Desktop (Chrome / Edge):</p>
          <ol style="padding-left: 1.2rem; display: flex; flex-direction: column; gap: 0.4rem;">
            <li>Click the <strong>Install</strong> icon in the right side of your browser's address bar (or open menu <strong>⋮</strong> → <strong>Save and share / Apps → Install Thapar Pulse</strong>).</li>
            <li>Confirm <strong>Install</strong> to launch Thapar Pulse in its own app window.</li>
          </ol>
        `;
      }
    }
    this.openModal('modal-pwa-install');
  },

  _popupTimers: [],

  _clearPopupTimers() {
    if (Array.isArray(this._popupTimers)) {
      this._popupTimers.forEach(t => clearTimeout(t));
    }
    this._popupTimers = [];
    if (this._popupScrollHandler) {
      window.removeEventListener('scroll', this._popupScrollHandler);
      this._popupScrollHandler = null;
    }
  },

  initFloatingPopups() {
    this._clearPopupTimers();
    this.dismissInstallPopup();
    this.dismissGrowPopup();
  },

  showInstallPopup() {
    const el = document.getElementById('tp-install-popup');
    if (!el || this.isAppInstalled()) return;
    if (window.innerWidth <= 900) this.dismissGrowPopup();
    el.classList.add('visible');
    el.setAttribute('aria-hidden', 'false');
  },

  dismissInstallPopup() {
    const el = document.getElementById('tp-install-popup');
    if (el) {
      el.classList.remove('visible');
      el.setAttribute('aria-hidden', 'true');
    }
  },

  showGrowPopup() {
    const el = document.getElementById('tp-grow-popup');
    if (!el) return;
    if (window.innerWidth <= 900) this.dismissInstallPopup();
    el.classList.add('visible');
    el.setAttribute('aria-hidden', 'false');
  },

  dismissGrowPopup() {
    const el = document.getElementById('tp-grow-popup');
    if (el) {
      el.classList.remove('visible');
      el.setAttribute('aria-hidden', 'true');
    }
  },

  hideAllFloatingPopups() {
    this._clearPopupTimers();
    this.dismissInstallPopup();
    this.dismissGrowPopup();
  },

  async triggerInstallFromPopup() {
    await this.triggerInstall();
    if (this.isAppInstalled()) {
      this.dismissInstallPopup();
    }
  },

  openContributeFromPopup() {
    this.dismissGrowPopup();
    this.openModal('modal-contrib-pyq');
  },

  openAboutFromPopup() {
    this.dismissGrowPopup();
    this.openModal('modal-about-tp');
  },

  openDiscordConnect() {
    this.openModal('modal-discord-connect');
  },

  async copyDiscordHandleAndOpen() {
    const handle = 'abhii_228';
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(handle);
      }
      this.showToast(`Copied Discord username '${handle}' — paste in Add Friend!`, 'success');
    } catch (e) {
      this.showToast(`Add '${handle}' on Discord!`, 'info');
    }
    window.open('https://discord.com/channels/@me', '_blank', 'noopener,noreferrer');
  },

  // =========================================================================
  // STICKY HORIZONTAL RESOURCES SHOWCASE, STACKING CARDS, MAP, TEAM & PROFILE
  // =========================================================================
  initHorizontalShowcase() {
    const wrap = document.getElementById('suite-horizontal-wrap');
    const sticky = document.getElementById('suite-horizontal-sticky');
    const track = document.getElementById('suite-horizontal-track');
    const progressEl = document.getElementById('suite-scroll-progress');
    if (!wrap || !sticky || !track) return;

    const recalc = () => {
      const desktop = window.innerWidth >= 1024;
      if (!desktop || document.body.dataset.view === 'workspace') {
        wrap.style.height = '';
        track.style.transform = '';
        if (progressEl) progressEl.style.width = '100%';
        return;
      }
      const overflowW = Math.max(0, track.scrollWidth - sticky.clientWidth + 64);
      wrap.dataset.overflow = String(overflowW);
      wrap.style.height = `${window.innerHeight + overflowW}px`;
      update();
    };

    const update = () => {
      if (window.innerWidth < 1024 || document.body.dataset.view === 'workspace') return;
      const overflowW = parseFloat(wrap.dataset.overflow || '0');
      if (overflowW <= 0) return;
      const rect = wrap.getBoundingClientRect();
      const travel = Math.max(1, wrap.offsetHeight - window.innerHeight);
      const raw = -rect.top / travel;
      const p = Math.max(0, Math.min(1, raw));
      track.style.transform = `translate3d(${(-p * overflowW).toFixed(1)}px, 0, 0)`;
      if (progressEl) progressEl.style.width = `${Math.round(p * 100)}%`;
    };

    recalc();
    window.addEventListener('resize', recalc);
    window.addEventListener('scroll', update, { passive: true });
  },

  initStackingCards() {
    const cards = Array.from(document.querySelectorAll('.tp-stack-card-inner'));
    if (!cards.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const update = () => {
      if (window.innerWidth < 900 || document.body.dataset.view === 'workspace') {
        cards.forEach((c) => {
          c.style.transform = '';
          const dim = c.querySelector('.tp-stack-dim');
          if (dim) dim.style.opacity = '0';
        });
        return;
      }
      cards.forEach((card, idx) => {
        const nextWrap = cards[idx + 1]?.closest('.tp-stack-card-wrap');
        if (!nextWrap) return;
        const nRect = nextWrap.getBoundingClientRect();
        const vh = window.innerHeight || 900;
        const cover = Math.max(0, Math.min(1, (vh - nRect.top) / (vh * 0.8)));
        const maxScaleDrop = (cards.length - 1 - idx) * 0.032;
        const sc = 1 - cover * maxScaleDrop;
        card.style.transform = `scale(${sc.toFixed(4)})`;
        const dim = card.querySelector('.tp-stack-dim');
        if (dim) dim.style.opacity = (cover * 0.32).toFixed(3);
      });
    };

    window.addEventListener('scroll', update, { passive: true });
    update();
  },

  initCampusMap() {
    if (window.CampusMapModule) {
      window.CampusMapModule.init();
    }
  },

  setMapCategory(cat) {
    if (window.CampusMapModule) {
      window.CampusMapModule.setCategory(cat);
    }
  },

  selectMapNode(nodeId) {
    if (window.CampusMapModule) {
      window.CampusMapModule.selectNode(nodeId);
    }
  },

  goToMapBlock(nodeId) {
    if (window.CampusMapModule) {
      window.CampusMapModule.goToBlock(nodeId);
    }
  },

  locateMapUser() {
    if (window.CampusMapModule) {
      window.CampusMapModule.locateUser(true);
    }
  },

  focusRouteView() {
    if (window.CampusMapModule) {
      window.CampusMapModule.focusRouteView();
    }
  },

  renderCampusMap() {
    if (window.CampusMapModule) {
      if (typeof window.CampusMapModule.onOpenView === 'function') {
        window.CampusMapModule.onOpenView();
      } else {
        window.CampusMapModule.bindCanvasInteractions();
        window.CampusMapModule.renderInspector();
        window.CampusMapModule.renderQuickList();
        window.CampusMapModule.kickLoop();
      }
    }
  },

  teamFilter: 'all',

  initTeamSections() {
    this.renderHomeTeamPreview();
    this.renderFullTeamGrid();
  },

  setTeamFilter() {
    this.renderFullTeamGrid();
  },

  _renderBauhausPortraitCard(opts) {
    const initials = this._escapeHtml(opts.initials || 'AT');
    const name = this._escapeHtml(opts.name || 'Abhijit Tathgir');
    const sub = this._escapeHtml(opts.subtitle || 'LEAD');
    const color = opts.color || '#4285F4';
    const variant = opts.variant || 'gold-blue';
    const cursorLabel = this._escapeHtml(opts.cursorLabel || 'Lead');
    const onClick = opts.onClick || "App.openView('team')";

    return `
      <div class="tp-team-card" onclick="${onClick}" data-cursor="link" data-cursor-label="${cursorLabel}">
        <div class="tp-bauhaus-art" data-variant="${variant}">
          <div class="tp-bauhaus-bars" aria-hidden="true"></div>
          <span class="tp-bauhaus-shape tp-shape-a" aria-hidden="true"></span>
          <span class="tp-bauhaus-shape tp-shape-b" aria-hidden="true"></span>
          <span class="tp-bauhaus-initials">${initials}</span>
        </div>
        <div class="tp-team-card-foot">
          <div>
            <h4>${name}</h4>
            <span class="tp-team-role-sub">${sub}</span>
          </div>
          <span class="tp-team-foot-diamond" style="background: ${color};" aria-hidden="true"></span>
        </div>
      </div>
    `;
  },

  renderHomeTeamPreview() {
    const grid = document.getElementById('home-team-preview-grid');
    const marquee1 = document.getElementById('home-team-marquee-1');
    const marquee2 = document.getElementById('home-team-marquee-2');
    const roadGrid = document.getElementById('home-roadmap-grid');
    const members = (window.THAPAR_DATA && window.THAPAR_DATA.teamMembers) || [];
    const lead = members[0] || {
      name: 'Abhijit Tathgir',
      role: 'LEAD',
      color: '#4285F4',
      variant: 'gold-blue',
      rollHint: 'TIET Patiala · CSE',
      contrib: "Creator & Lead of ThaparPulse — built the @thapar.edu Google OAuth gateway, 373-batch timetable engine, Pool A/B & PrepX resources, 75% attendance protection, and interactive particle UI."
    };
    const roadmaps = (window.THAPAR_DATA && window.THAPAR_DATA.roadmapItems) || [];
    const ttGroups = (window.TimetableModule && Array.isArray(window.TimetableModule.allGroups) && window.TimetableModule.allGroups.length)
      ? window.TimetableModule.allGroups.length
      : 373;
    const vaultCount = (window.THAPAR_DATA && Array.isArray(window.THAPAR_DATA.academicVault))
      ? window.THAPAR_DATA.academicVault.length
      : 216;

    if (grid) {
      const initials = lead.name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
      const leadCardHtml = this._renderBauhausPortraitCard({
        initials,
        name: lead.name,
        subtitle: 'LEAD',
        color: lead.color || '#4285F4',
        variant: lead.variant || 'gold-blue',
        cursorLabel: 'Lead',
        onClick: "App.openView('team')"
      });

      grid.innerHTML = `
        ${leadCardHtml}
        <div class="tp-lead-feature-panel">
          <div class="tp-lead-panel-geo" aria-hidden="true">
            <div class="tp-bauhaus-bars"></div>
            <span class="tp-lead-geo-wedge"></span>
            <span class="tp-lead-geo-orb"></span>
          </div>
          <div class="tp-lead-panel-inner">
            <div>
              <div class="gdg-eyebrow">
                <span class="gdg-diamond" style="background: var(--g-blue);"></span>${this._escapeHtml(lead.rollHint || 'TIET PATIALA · LEAD')}
              </div>
              <h3 class="tp-lead-bio-title">${this._escapeHtml(lead.name)}</h3>
              <p class="tp-lead-bio-copy" style="margin-top: 0.75rem;">${this._escapeHtml(lead.contrib)}</p>
            </div>

            <div class="tp-lead-specs-row">
              <span class="tp-lead-spec-chip" data-stat="batches-groups">${ttGroups} Groups</span>
              <span class="tp-lead-spec-chip">${vaultCount} Pool A/B &amp; PrepX</span>
              <span class="tp-lead-spec-chip">@thapar.edu Google Auth</span>
              <span class="tp-lead-spec-chip">75% Bunk Shield</span>
            </div>

            <div class="tp-lead-actions-row">
              <button type="button" class="gdg-cta-primary" onclick="App.openModal('modal-contrib-pyq')" data-cursor="link">
                <span>Apply to Contribute</span>
                <span class="gdg-cta-arrow" aria-hidden="true">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M7 17 17 7" />
                    <path d="M7 7h10v10" />
                  </svg>
                </span>
              </button>
              <a href="https://www.linkedin.com/in/abhijit-tathgir-172379321/" target="_blank" rel="noopener noreferrer" class="gdg-cta-secondary" data-cursor="link">LinkedIn ↗</a>
              <a href="https://www.instagram.com/abhii._228/" target="_blank" rel="noopener noreferrer" class="gdg-cta-secondary" data-cursor="link">Instagram ↗</a>
              <button type="button" class="gdg-cta-secondary" onclick="App.openDiscordConnect()" data-cursor="link">Discord (@abhii_228)</button>
            </div>
          </div>
        </div>
      `;
    }

    const marqueeItems = [
      { label: lead.name, tag: 'Project Lead', color: '#4285F4', action: "App.openView('team')" },
      { label: lead.name, tag: 'Systems & Particle UI', color: '#EA4335', action: "App.openView('about')" },
      { label: 'Pool A/B & PrepX Vault', tag: `${vaultCount} Study Resources`, color: '#FBBC04', action: "App.openView('resources', 'vault')" },
      { label: 'prepx.fun/timetable', tag: `${ttGroups} Batch Timetables`, color: '#34A853', action: "App.openView('timetable')" },
      { label: 'Webkiosk 75% Rules', tag: 'Attendance Shield', color: '#4285F4', action: "App.openView('resources', 'dashboard')" },
      { label: 'Apply to Contribute', tag: 'WhatsApp +91 7341177550', color: '#34A853', action: "App.openModal('modal-contrib-pyq')" }
    ];

    const buildChips = (list) => list.map(item => `
      <span class="tp-contrib-pill" onclick="${item.action}">
        <span class="tp-contrib-dot" style="background: ${item.color};"></span>
        <strong>${this._escapeHtml(item.label)}</strong>
        <span style="color: var(--muted);">${this._escapeHtml(item.tag)}</span>
      </span>
    `).join('');

    if (marquee1) {
      const row = buildChips(marqueeItems);
      marquee1.innerHTML = row + row;
    }
    if (marquee2) {
      const rev = buildChips([...marqueeItems].reverse());
      marquee2.innerHTML = rev + rev;
    }

    if (roadGrid && roadmaps.length) {
      roadGrid.innerHTML = roadmaps.map((r, i) => `
        <article class="tp-roadmap-card" data-cursor="link" onclick="App.openView('about')">
          <div class="tp-roadmap-visual" style="--rm-color: ${r.color};">
            <span class="font-mono-label" style="font-size: 0.7rem; color: ${r.color};">${this._escapeHtml(r.phase)}</span>
            <div class="tp-roadmap-num">0${i + 1}</div>
          </div>
          <div class="tp-roadmap-meta">
            <span class="font-mono-label">${this._escapeHtml(r.tag)}</span>
          </div>
          <h3 class="tp-roadmap-title">${this._escapeHtml(r.title)}</h3>
          <p class="tp-roadmap-desc">${this._escapeHtml(r.desc)}</p>
        </article>
      `).join('');
    }

    if (typeof this.initMagneticButtons === 'function') {
      this.initMagneticButtons();
    }
  },

  renderFullTeamGrid() {
    const grid = document.getElementById('team-full-grid');
    if (!grid) return;
    const members = (window.THAPAR_DATA && window.THAPAR_DATA.teamMembers) || [];
    const lead = members[0] || {
      name: 'Abhijit Tathgir',
      color: '#4285F4',
      variant: 'gold-blue'
    };
    const slots = (window.THAPAR_DATA && window.THAPAR_DATA.openContributorSlots) || [];

    const initials = lead.name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
    const cards = [
      this._renderBauhausPortraitCard({
        initials,
        name: lead.name,
        subtitle: 'LEAD',
        color: lead.color || '#4285F4',
        variant: lead.variant || 'gold-blue',
        cursorLabel: 'Connect',
        onClick: "window.open('https://www.linkedin.com/in/abhijit-tathgir-172379321/', '_blank', 'noopener,noreferrer')"
      }),
      ...slots.map(s => this._renderBauhausPortraitCard({
        initials: s.initials,
        name: s.title,
        subtitle: s.subtitle,
        color: s.color,
        variant: s.variant,
        cursorLabel: 'Apply',
        onClick: `App.openContributeTopic('${this._escapeHtml(s.topic)}')`
      }))
    ];

    grid.innerHTML = cards.join('');
  },

  openContributeTopic(topic) {
    this.openModal('modal-contrib-pyq');
    const select = document.getElementById('contrib-topic-select');
    if (select && topic) {
      select.value = topic;
    }
  },

  syncProfileView() {
    const p = window.THAPAR_DATA.userProfile || {};
    const semNum = parseInt(p.semester, 10) || (window.AttendanceModule ? window.AttendanceModule.currentSemester : 1) || 1;
    const initials = (p.name || 'TP').split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase() || 'TP';
    const normalizeHostel = (h) => {
      const s = String(h || '').trim().toUpperCase();
      if (s === 'J' || s === 'HOSTEL J') return 'Hostel J';
      if (s === 'M' || s === 'HOSTEL M') return 'Hostel M';
      if (s === 'H' || s === 'HOSTEL H') return 'Hostel H';
      if (s === 'E' || s.includes('GIRLS') || s === 'HOSTEL E') return 'Hostel E (Girls)';
      if (s.includes('DAY')) return 'Day Scholar';
      return 'Hostel J';
    };
    const hostelVal = normalizeHostel(p.hostel);
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };

    set('pv-avatar-initials', initials);
    set('pv-name-display', p.name || 'TIET Student');
    set('pv-email-display', p.email || 'student@thapar.edu');
    set('pv-email-display-2', p.email || 'student@thapar.edu');
    set('pv-roll-display', p.rollNumber || 'Not Assigned');
    set('pv-batch-display', p.group || 'Auto / General');
    set('pv-branch-display', p.branch || 'BE / B.Tech (TIET Patiala)');
    set('pv-sem-display', `Semester ${semNum}`);
    set('pv-hostel-display', hostelVal);

    setVal('pv-input-name', p.name || '');
    setVal('pv-input-roll', p.rollNumber || '');
    setVal('pv-input-email', p.email || '');
    setVal('pv-input-group', p.group || '');
    setVal('pv-input-branch', p.branch || '');
    setVal('pv-input-hostel', hostelVal);
    setVal('pv-input-sem', String(semNum));
  },

  saveProfilePageForm() {
    const g = (id) => (document.getElementById(id)?.value || '').trim();
    const rawGroup = g('pv-input-group').toUpperCase();
    const resolvedGroup = (window.TimetableModule && typeof window.TimetableModule.resolveGroup === 'function' && rawGroup
      ? window.TimetableModule.resolveGroup(rawGroup)
      : '') || rawGroup;
    const semVal = parseInt(g('pv-input-sem'), 10) || window.THAPAR_DATA.userProfile.semester || 1;
    const updated = {
      name: g('pv-input-name') || window.THAPAR_DATA.userProfile.name,
      rollNumber: g('pv-input-roll') || window.THAPAR_DATA.userProfile.rollNumber,
      ...(resolvedGroup ? { group: resolvedGroup } : {}),
      branch: g('pv-input-branch') || window.THAPAR_DATA.userProfile.branch,
      hostel: g('pv-input-hostel') || window.THAPAR_DATA.userProfile.hostel,
      semester: semVal
    };
    const activeEmail = window.THAPAR_DATA.userProfile.email || '';
    if (activeEmail) {
      this.saveAccountOnboarding(activeEmail, updated.name, resolvedGroup || window.THAPAR_DATA.userProfile.group || '', {
        rollNumber: updated.rollNumber,
        branch: updated.branch,
        hostel: updated.hostel,
        semester: semVal
      });
    }
    if (window.TimetableModule && resolvedGroup) {
      window.TimetableModule.selectGroup(resolvedGroup);
    }
    this.saveProfile(updated);
    this.syncProfileView();
  },

  sgpaCourses: [
    { name: 'Mathematics-I / DSA', credits: 4.0, grade: 9 },
    { name: 'Programming / OOPS', credits: 4.0, grade: 10 },
    { name: 'Applied Physics / OS', credits: 3.5, grade: 8 },
    { name: 'Electrical / Networks', credits: 3.5, grade: 8 },
    { name: 'Prof. Communication', credits: 2.0, grade: 9 }
  ],

  switchCgpaMode(mode) {
    document.querySelectorAll('.cgpa-mode-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.cgpaMode === mode);
    });
    const targetBox = document.getElementById('cgpa-target-panel');
    const sgpaBox = document.getElementById('cgpa-course-panel');
    if (targetBox) targetBox.style.display = mode === 'target' ? '' : 'none';
    if (sgpaBox) sgpaBox.style.display = mode === 'sgpa' ? '' : 'none';
    const activePanel = mode === 'target' ? targetBox : sgpaBox;
    if (activePanel) {
      requestAnimationFrame(() => this.replayPanelItemsDownToUp(activePanel));
    }
  },

  initCourseSGPACalculator() {
    this.renderSGPACourses();
    this.computeCourseSGPA();
  },

  addSGPACourse() {
    this.sgpaCourses.push({ name: `Elective / Lab ${this.sgpaCourses.length + 1}`, credits: 3.5, grade: 9 });
    this.renderSGPACourses();
    this.computeCourseSGPA();
  },

  removeSGPACourse(idx) {
    if (this.sgpaCourses.length <= 1) return;
    this.sgpaCourses.splice(idx, 1);
    this.renderSGPACourses();
    this.computeCourseSGPA();
  },

  updateSGPACourse(idx, field, val) {
    if (!this.sgpaCourses[idx]) return;
    if (field === 'name') this.sgpaCourses[idx].name = val;
    else this.sgpaCourses[idx][field] = parseFloat(val) || 0;
    this.computeCourseSGPA();
  },

  renderSGPACourses() {
    const list = document.getElementById('sgpa-course-rows');
    if (!list) return;
    const grades = [
      [10, 'A+ (10)'], [10, 'A (10)'], [9, 'A- (9)'], [8, 'B (8)'],
      [7, 'B- (7)'], [6, 'C (6)'], [5, 'C- (5)'], [2, 'E (2)'], [0, 'F (0)']
    ];
    list.innerHTML = this.sgpaCourses.map((c, i) => `
      <div class="sgpa-course-row">
        <input type="text" class="form-control" value="${this._escapeHtml(c.name)}"
          oninput="App.updateSGPACourse(${i}, 'name', this.value)" aria-label="Course name">
        <input type="number" class="form-control" step="0.5" min="1" max="16" value="${c.credits}"
          oninput="App.updateSGPACourse(${i}, 'credits', this.value)" aria-label="Credits">
        <select class="form-control" onchange="App.updateSGPACourse(${i}, 'grade', this.value)" aria-label="Expected Grade">
          ${grades.map(([pts, lbl]) => `<option value="${pts}" ${c.grade === pts ? 'selected' : ''}>${lbl}</option>`).join('')}
        </select>
        <button type="button" class="bar-icon-btn" onclick="App.removeSGPACourse(${i})" title="Remove course">✕</button>
      </div>
    `).join('');
  },

  computeCourseSGPA() {
    const out = document.getElementById('sgpa-course-output');
    if (!out) return;
    let totalCr = 0, weighted = 0;
    this.sgpaCourses.forEach(c => {
      const cr = Math.max(0, parseFloat(c.credits) || 0);
      const gr = Math.max(0, parseFloat(c.grade) || 0);
      totalCr += cr;
      weighted += cr * gr;
    });
    const sgpa = totalCr > 0 ? (weighted / totalCr) : 0;
    out.innerHTML = `
      <div class="sgpa-summary-pill">
        <div>
          <span class="font-mono-label" style="font-size: 0.72rem; color: var(--muted);">ESTIMATED SEMESTER SGPA</span>
          <div style="font-size: 2rem; font-weight: 700; color: var(--g-green);">${sgpa.toFixed(2)}</div>
        </div>
        <div style="text-align: right;">
          <span class="font-mono-label" style="font-size: 0.72rem; color: var(--muted);">TOTAL CREDITS</span>
          <div style="font-size: 1.25rem; font-weight: 600;">${totalCr.toFixed(1)} Cr</div>
        </div>
      </div>
    `;
  },

  // CGPA & Target Grade Simulator Logic
  calculateTargetCGPA() {
    const currCgpa = parseFloat(document.getElementById('cgpa-curr-input').value) || 7.5;
    const completedCredits = parseFloat(document.getElementById('cgpa-credits-input').value) || 60;
    const semCredits = parseFloat(document.getElementById('cgpa-sem-credits-input').value) || 20;
    const targetCgpa = parseFloat(document.getElementById('cgpa-target-input').value) || 8.5;

    // Formula: Required SGPA = (TargetCGPA * (completed + sem) - (CurrCGPA * completed)) / sem
    const requiredSgpa = ((targetCgpa * (completedCredits + semCredits)) - (currCgpa * completedCredits)) / semCredits;
    const resultBox = document.getElementById('cgpa-result-display');

    if (!resultBox) return;

    if (requiredSgpa > 10.0) {
      resultBox.innerHTML = `
        <div style="background: rgba(234, 67, 53, 0.14); border: 1px solid var(--danger-rose); border-radius: var(--radius-md); padding: 1.25rem; text-align: center;">
          <h3 style="color: var(--danger-rose); font-size: 1.2rem;">Mathematically Impossible in 1 Semester</h3>
          <p style="font-size: 0.85rem; color: var(--text-secondary); margin-top: 0.35rem;">You need a SGPA of <strong>${requiredSgpa.toFixed(2)}</strong> (Max is 10.0). Try spreading your target CGPA over 2-3 semesters!</p>
        </div>
      `;
    } else if (requiredSgpa <= 0) {
      resultBox.innerHTML = `
        <div style="background: rgba(52, 168, 83, 0.14); border: 1px solid var(--safe-emerald); border-radius: var(--radius-md); padding: 1.25rem; text-align: center;">
          <h3 style="color: var(--safe-emerald); font-size: 1.2rem;">You're Already Above Target! 🎉</h3>
          <p style="font-size: 0.85rem; color: var(--text-secondary); margin-top: 0.35rem;">Keep steady and you'll easily graduate above ${targetCgpa} CGPA.</p>
        </div>
      `;
    } else {
      resultBox.innerHTML = `
        <div style="background: rgba(52, 168, 83, 0.14); border: 1px solid var(--safe-emerald); border-radius: var(--radius-md); padding: 1.25rem; text-align: center;">
          <span style="font-size: 0.8rem; color: var(--text-muted); text-transform: uppercase; font-weight: 700;">Required Semester SGPA</span>
          <h2 style="font-size: 2.2rem; color: var(--safe-emerald); font-family: var(--font-heading); margin: 0.25rem 0;">${requiredSgpa.toFixed(2)} SGPA</h2>
          <p style="font-size: 0.85rem; color: var(--text-secondary);">To elevate your cumulative CGPA from <strong>${currCgpa}</strong> to <strong>${targetCgpa}</strong> this semester.</p>
          <div style="margin-top: 0.75rem; font-size: 0.78rem; color: var(--tiet-gold);">
            💡 Target at least ${Math.ceil(requiredSgpa >= 9.0 ? semCredits * 0.7 : semCredits * 0.5)} credits in 'A' / 'A+' grades in EST examinations.
          </div>
        </div>
      `;
    }
    this.triggerPanelUp(resultBox);
  }
};

window.App = App;

// Bootstrap on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
