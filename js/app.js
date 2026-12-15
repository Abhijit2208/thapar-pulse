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
    this.initHeroDust();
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

    // Show initial welcome toast & floating popups if authenticated
    if (localStorage.getItem('thapar_is_authenticated') === 'true') {
      setTimeout(() => {
        this.showToast(`Welcome back, ${window.THAPAR_DATA.userProfile.name} ⚡`, 'info');
        this.triggerLogoEntrance();
        this._initHeroParallax();
      }, 600);
      this.initFloatingPopups();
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

    // Create particles
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        radius: Math.random() * 2 + 0.5,
        vx: (Math.random() - 0.5) * (isMobile ? 0.25 : 0.4),
        vy: (Math.random() - 0.5) * (isMobile ? 0.2 : 0.3),
        alpha: Math.random() * 0.5 + 0.15,
        color: Math.random() > 0.6 ? '225,29,72' : Math.random() > 0.3 ? '245,158,11' : '139,92,246'
      });
    }

    const drawParticles = () => {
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
          ? (i % 5 === 0 ? '225,29,72' : i % 4 === 0 ? '13,148,136' : '100,116,139')
          : p.color;
        const dotAlpha = isLight ? Math.min(0.55, p.alpha + 0.1) : p.alpha;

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
                ? `rgba(15,23,42,${0.05 * (1 - dist / 120)})`
                : `rgba(255,255,255,${0.04 * (1 - dist / 120)})`;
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

        // Card tilt (uses card-relative coords) — gentler on mobile
        const rect = lockCard.getBoundingClientRect();
        const cardNx = (clientX - rect.left) / rect.width - 0.5;
        const cardNy = (clientY - rect.top) / rect.height - 0.5;
        const tiltStrength = isMobile ? 6 : 14;
        const tiltX = cardNy * -tiltStrength;
        const tiltY = cardNx * tiltStrength;
        lockCard.style.transform = `perspective(900px) rotateX(${tiltX}deg) rotateY(${tiltY}deg) scale3d(1.015, 1.015, 1.015)`;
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
              .catch(() => {});
          } else {
            window.addEventListener('deviceorientation', onOrientation, { passive: true });
          }
        };
        // Try to enable gyro on first interaction (iOS requires user gesture)
        lockScreen.addEventListener('touchstart', enableGyro, { once: true, passive: true });
      }
    }

    // Stop background animation when lock screen is hidden
    const observer = new MutationObserver(() => {
      const ls = document.getElementById('lock-screen');
      if (ls && ls.classList.contains('unlocked')) {
        if (animId) cancelAnimationFrame(animId);
        // Also kick off hero home parallax once visible
        this._initHeroParallax();
      }
    });
    const lockScreenEl = document.getElementById('lock-screen');
    if (lockScreenEl) {
      observer.observe(lockScreenEl, { attributes: true, attributeFilter: ['class'] });
    }
  },

  // Hero background parallax — aura + dust shift with mouse AND touch
  _initHeroParallax() {
    const hero = document.getElementById('hero-showcase-container');
    const aura = hero ? hero.querySelector('.hero-radial-aura') : null;
    const dust = hero ? hero.querySelector('.hero-dust-field') : null;
    if (!hero || !aura) return;

    const isMobile = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
    let heroRafId = null;
    let hTargetX = 0, hTargetY = 0;
    let hCurrentX = 0, hCurrentY = 0;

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
        const smoothHero = () => {
          hCurrentX += (hTargetX - hCurrentX) * 0.06;
          hCurrentY += (hTargetY - hCurrentY) * 0.06;
          aura.style.transform = `translate(calc(-50% + ${hCurrentX}px), calc(-50% + ${hCurrentY}px))`;
          heroRafId = requestAnimationFrame(smoothHero);
        };
        heroRafId = requestAnimationFrame(smoothHero);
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
            const smoothHero = () => {
              hCurrentX += (hTargetX - hCurrentX) * 0.05;
              hCurrentY += (hTargetY - hCurrentY) * 0.05;
              aura.style.transform = `translate(calc(-50% + ${hCurrentX}px), calc(-50% + ${hCurrentY}px))`;
              heroRafId = requestAnimationFrame(smoothHero);
            };
            heroRafId = requestAnimationFrame(smoothHero);
          }
        };

        if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
          DeviceOrientationEvent.requestPermission()
            .then(res => { if (res === 'granted') window.addEventListener('deviceorientation', onHeroOrientation, { passive: true }); })
            .catch(() => {});
        } else {
          window.addEventListener('deviceorientation', onHeroOrientation, { passive: true });
        }
      };
      // iOS requires user gesture for DeviceOrientationEvent
      document.addEventListener('touchstart', enableHeroGyro, { once: true, passive: true });
    }
  },



  setLockView(view = 'google') {
    const googleView = document.getElementById('lock-view-google');
    const pickerView = document.getElementById('lock-view-google-picker');
    const lockForm = document.getElementById('form-lock-login');
    const otpForm = document.getElementById('form-lock-otp');
    const titleEl = document.getElementById('lock-card-title');
    const subtitleEl = document.getElementById('lock-card-subtitle');

    if (googleView) googleView.style.display = view === 'google' ? 'flex' : 'none';
    if (pickerView) pickerView.style.display = view === 'picker' ? 'flex' : 'none';
    if (lockForm) lockForm.style.display = view === 'otp-creds' ? 'flex' : 'none';
    if (otpForm) otpForm.style.display = view === 'otp-verify' ? 'flex' : 'none';

    if (titleEl && subtitleEl) {
      if (view === 'google') {
        titleEl.innerText = 'Welcome Back';
        subtitleEl.innerText = 'Sign in with your campus Google ID to continue';
      } else if (view === 'picker') {
        titleEl.innerText = 'Campus Google ID';
        subtitleEl.innerText = 'Sign in only with an email ending with @thapar.edu';
      } else if (view === 'otp-creds') {
        titleEl.innerText = 'Campus 2FA Login';
        subtitleEl.innerText = 'Enter your @thapar.edu Email & Roll Number Password';
      } else if (view === 'otp-verify') {
        titleEl.innerText = 'Verify Live OTP';
        subtitleEl.innerText = 'Enter the 6-digit verification code to unlock';
      }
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

  signInWithCampusEmail(email, googleName = '') {
    const check = window.THAPAR_DATA.verifyThaparCampusLogin(email, googleName);
    const googleHint = document.getElementById('google-email-hint');
    const googleInput = document.getElementById('google-email-input');

    if (!check.valid) {
      this.showLockAlert(check.reason);
      this.showToast(`❌ ${check.reason}`, 'error');
      if (googleHint) {
        googleHint.innerText = `⚠ ${check.reason}`;
        googleHint.style.color = 'var(--danger-rose)';
        googleHint.style.display = 'block';
      }
      if (googleInput) googleInput.focus();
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

    this.unlockPortal(name, check.roll || '', branch, 'TIET Hostel', sem, group, check.email);
    return true;
  },

  googleClientId: '1003399788220-hcjf9d1uqrj042s8b9afivi354s78o0c.apps.googleusercontent.com',

  getGoogleClientId() {
    return window.THAPAR_GOOGLE_CLIENT_ID || this.googleClientId;
  },

  setGoogleBtnBusy(isBusy) {
    const googleBtn = document.getElementById('btn-google-signin');
    if (!googleBtn) return;
    googleBtn.disabled = !!isBusy;
    googleBtn.style.opacity = isBusy ? '0.78' : '1';
    const labelSpan = googleBtn.querySelector('span');
    if (labelSpan) {
      labelSpan.textContent = isBusy ? 'Opening Google...' : 'Sign in with Google';
    }
  },

  triggerGooglePopup() {
    this.clearLockAlert();
    if (this._googleTokenClient) {
      this.setGoogleBtnBusy(true);
      this._googleTokenClient.requestAccessToken({ prompt: 'select_account' });
      return;
    }

    this._googlePendingClick = true;
    this.setGoogleBtnBusy(true);
    this.initGoogleAuthIntegration(this.getGoogleClientId());

    setTimeout(() => {
      if (this._googlePendingClick && !this._googleTokenClient) {
        this._googlePendingClick = false;
        this.setGoogleBtnBusy(false);
        this.showLockAlert('Google Sign-In could not load (offline or blocked). Enter your @thapar.edu email below.');
        this.setLockView('picker');
        const googleEmailInput = document.getElementById('google-email-input');
        if (googleEmailInput) googleEmailInput.focus();
      }
    }, 4500);
  },

  initGoogleAuthIntegration(clientId) {
    if (!clientId) return;
    const scriptId = 'google-gsi-sdk';
    const setupGsi = () => {
      if (!window.google || !window.google.accounts || !window.google.accounts.oauth2) return;

      this._googleTokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: 'openid email profile',
        hd: 'thapar.edu',
        callback: async (tokenResponse) => {
          this.setGoogleBtnBusy(false);
          if (!tokenResponse || tokenResponse.error) {
            const msg = tokenResponse?.error === 'access_denied'
              ? 'Google sign-in was cancelled. Please select a @thapar.edu account.'
              : 'Google sign-in failed. Only @thapar.edu accounts are permitted.';
            this.showLockAlert(msg);
            this.showToast(`❌ ${msg}`, 'error');
            return;
          }

          try {
            const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
              headers: { Authorization: `Bearer ${tokenResponse.access_token}` }
            });
            if (!res.ok) throw new Error('UserInfo fetch failed');
            const profile = await res.json();
            const email = (profile.email || '').trim().toLowerCase();

            if (!email || !window.THAPAR_DATA.isThaparEmail(email)) {
              try {
                if (window.google?.accounts?.oauth2?.revoke) {
                  window.google.accounts.oauth2.revoke(tokenResponse.access_token, () => {});
                }
              } catch (e) {}
              const errMsg = `Access Denied: '${email || 'selected account'}' does not end with @thapar.edu. Only @thapar.edu accounts are permitted.`;
              this.showLockAlert(errMsg);
              this.showToast('❌ Only @thapar.edu Google accounts are permitted.', 'error');
              return;
            }

            const googleFullName = (profile.name || [profile.given_name, profile.family_name].filter(Boolean).join(' ') || '').trim();
            this.signInWithCampusEmail(email, googleFullName);
          } catch (err) {
            this.showLockAlert('Unable to verify your Google account. Please try again.');
            this.showToast('❌ Unable to verify Google account', 'error');
          }
        },
        error_callback: (err) => {
          this.setGoogleBtnBusy(false);
          if (err && err.type === 'popup_closed') return;
          if (err && err.type === 'popup_failed_to_open') {
            this.showLockAlert('Popup blocked by browser. Please allow popups for this site and click again.');
            this.showToast('⚠ Please allow popups to choose your Google account', 'error');
            return;
          }
          this.showLockAlert('Google Sign-In popup error. Confirm Authorized JavaScript origins includes this site.');
        }
      });

      if (this._googlePendingClick) {
        this._googlePendingClick = false;
        this._googleTokenClient.requestAccessToken({ prompt: 'select_account' });
      }
    };

    if (window.google && window.google.accounts && window.google.accounts.oauth2) {
      setupGsi();
      return;
    }

    const existingScript = document.getElementById(scriptId);
    if (existingScript) {
      existingScript.addEventListener('load', setupGsi, { once: true });
      return;
    }

    const existingGlobalGsi = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
    if (existingGlobalGsi) {
      existingGlobalGsi.addEventListener('load', setupGsi, { once: true });
      return;
    }

    const s = document.createElement('script');
    s.id = scriptId;
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.defer = true;
    s.onload = setupGsi;
    document.head.appendChild(s);
  },

  initAuth() {
    let isAuth = localStorage.getItem('thapar_is_authenticated');
    const lockScreen = document.getElementById('lock-screen');
    const lockForm = document.getElementById('form-lock-login');
    const otpForm = document.getElementById('form-lock-otp');
    const demoBtn = document.getElementById('btn-quick-demo');
    const googleBtn = document.getElementById('btn-google-signin');
    const switchOtpBtn = document.getElementById('btn-switch-otp-mode');
    const backToGoogleBtn = document.getElementById('btn-back-to-google');
    const backToGoogleOtpBtn = document.getElementById('btn-back-to-google-from-otp');
    const googleEmailForm = document.getElementById('form-google-email');
    const googleEmailInput = document.getElementById('google-email-input');
    const googleEmailHint = document.getElementById('google-email-hint');

    // Enforce strict @thapar.edu session & auto-heal any stale legacy profile mismatches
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
          if (!isCounsEmail && (parsed.rollNumber === '1026020074' || parsed.name === 'Abhijit Tathgir')) {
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
      } catch (e) {}
    }

    // Populate lock screen inputs only if a verified @thapar.edu session already exists
    const p = window.THAPAR_DATA.userProfile;
    const presetCard = document.getElementById('btn-preset-thapar-account');
    if (presetCard && p.email && window.THAPAR_DATA.isThaparEmail(p.email)) {
      const displayName = p.name || window.THAPAR_DATA._formatNameFromEmail(p.email);
      const words = displayName.trim().split(/\s+/).filter(Boolean);
      const initials = words.length > 1
        ? (words[0][0] + words[words.length - 1][0]).toUpperCase()
        : displayName.slice(0, 2).toUpperCase();
      const avatarEl = document.getElementById('picker-preset-avatar');
      const nameEl = document.getElementById('picker-preset-name');
      const mailEl = document.getElementById('picker-preset-email');
      if (avatarEl) avatarEl.textContent = initials || 'TP';
      if (nameEl) nameEl.textContent = displayName;
      if (mailEl) mailEl.textContent = p.email;
      presetCard.style.display = 'flex';
      presetCard.onclick = () => this.signInWithCampusEmail(p.email, displayName);
    }
    const emailInput = document.getElementById('lock-email-input');
    const pwdInput = document.getElementById('lock-password-input');
    const otpInput = document.getElementById('lock-otp-input');
    const batchHint = document.getElementById('lock-batch-hint');
    const matchHint = document.getElementById('lock-match-hint');
    const emailHint = document.getElementById('lock-email-hint');
    const togglePwdBtn = document.getElementById('toggle-pwd-btn');
    const autofillBtn = document.getElementById('btn-autofill-otp');
    const resendOtpBtn = document.getElementById('btn-resend-otp');
    const backToCredsBtn = document.getElementById('btn-back-to-creds');

    if (emailInput && p.email && window.THAPAR_DATA.isThaparEmail(p.email)) {
      emailInput.value = p.email;
    }
    if (pwdInput && p.rollNumber) pwdInput.value = p.rollNumber;

    // Live Google Identity Services OAuth Client ID (Web application)
    const configuredClientId = this.getGoogleClientId();
    if (configuredClientId) {
      this.initGoogleAuthIntegration(configuredClientId);
    }

    // Google Sign-In Entry & Navigation Toggles
    if (googleBtn) {
      googleBtn.addEventListener('click', () => {
        this.triggerGooglePopup();
      });
    }

    if (switchOtpBtn) {
      switchOtpBtn.addEventListener('click', () => {
        this.setLockView('otp-creds');
        setTimeout(() => {
          if (emailInput) emailInput.focus();
        }, 120);
      });
    }

    if (backToGoogleBtn) {
      backToGoogleBtn.addEventListener('click', () => this.setLockView('google'));
    }

    if (backToGoogleOtpBtn) {
      backToGoogleOtpBtn.addEventListener('click', () => this.setLockView('google'));
    }

    if (googleEmailInput && googleEmailHint) {
      googleEmailInput.addEventListener('input', () => {
        const val = googleEmailInput.value.trim();
        this.clearLockAlert();
        if (!val) {
          googleEmailHint.style.display = 'none';
          return;
        }
        if (window.THAPAR_DATA.isThaparEmail(val)) {
          googleEmailHint.innerText = '✓ Valid @thapar.edu campus Google ID';
          googleEmailHint.style.color = 'var(--safe-emerald)';
          googleEmailHint.style.display = 'block';
        } else if (val.includes('@')) {
          googleEmailHint.innerText = '⚠ Must end with @thapar.edu (personal emails rejected)';
          googleEmailHint.style.color = 'var(--danger-rose)';
          googleEmailHint.style.display = 'block';
        } else {
          googleEmailHint.innerText = 'Type your full ID ending in @thapar.edu';
          googleEmailHint.style.color = 'var(--text-muted)';
          googleEmailHint.style.display = 'block';
        }
      });
    }

    if (googleEmailForm && googleEmailInput) {
      googleEmailForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.signInWithCampusEmail(googleEmailInput.value.trim());
      });
    }

    // Show / Hide Password Toggle
    if (togglePwdBtn && pwdInput) {
      togglePwdBtn.addEventListener('click', () => {
        if (pwdInput.type === 'password') {
          pwdInput.type = 'text';
          togglePwdBtn.innerText = '🔒 Hide';
        } else {
          pwdInput.type = 'password';
          togglePwdBtn.innerText = '👁️ Show';
        }
      });
    }

    // Real-time @thapar.edu check, batch decoding & Email-Roll binding validation
    const updateRealtimeValidation = () => {
      const email = emailInput ? emailInput.value.trim() : '';
      const roll = pwdInput ? pwdInput.value.trim() : '';

      if (emailHint) {
        if (!email) {
          emailHint.style.display = 'none';
        } else if (window.THAPAR_DATA.isThaparEmail(email)) {
          emailHint.innerText = '✓ Official @thapar.edu ID';
          emailHint.style.color = 'var(--safe-emerald)';
          emailHint.style.display = 'block';
        } else {
          emailHint.innerText = '⚠ Only @thapar.edu emails are allowed';
          emailHint.style.color = 'var(--danger-rose)';
          emailHint.style.display = 'block';
        }
      }

      // 1. Batch & Branch decoder on roll
      if (pwdInput && batchHint) {
        const decoded = window.THAPAR_DATA.decodeRollNumber(roll);
        if (decoded && roll.length >= 6) {
          batchHint.innerText = `✓ Verified TIET: ${decoded.batchString} (${decoded.yearName}) • ${decoded.branchCode} (${decoded.branchName}) • Sem ${decoded.semester}`;
          batchHint.style.display = 'block';
        } else {
          batchHint.innerText = '';
          batchHint.style.display = 'none';
        }
      }

      // 2. Strict Email (@thapar.edu) <-> Roll connection check
      if (email && roll.length >= 6 && matchHint) {
        const check = window.THAPAR_DATA.verifyEmailRollMatch(email, roll);
        if (check.valid) {
          matchHint.innerText = `✓ Verified Match: @thapar.edu ID verified for Roll ${check.roll} (${check.student.name || 'Student'})`;
          matchHint.style.color = 'var(--safe-emerald)';
          matchHint.style.display = 'block';
        } else {
          matchHint.innerText = `⚠ ${check.reason}`;
          matchHint.style.color = 'var(--danger-rose)';
          matchHint.style.display = 'block';
        }
      } else if (matchHint) {
        matchHint.style.display = 'none';
      }
    };

    if (pwdInput) pwdInput.addEventListener('input', updateRealtimeValidation);
    if (emailInput) emailInput.addEventListener('input', updateRealtimeValidation);
    updateRealtimeValidation();

    let generatedOtp = null;
    let otpTimerInterval = null;
    let pendingUserData = null;

    const startOtpTimer = () => {
      let secondsLeft = 60;
      const countEl = document.getElementById('otp-timer-count');
      const timerText = document.getElementById('otp-timer-text');
      if (resendOtpBtn) resendOtpBtn.style.display = 'none';
      if (timerText) timerText.style.display = 'inline';

      if (otpTimerInterval) clearInterval(otpTimerInterval);
      otpTimerInterval = setInterval(() => {
        secondsLeft--;
        if (countEl) countEl.innerText = `${secondsLeft}s`;
        if (secondsLeft <= 0) {
          clearInterval(otpTimerInterval);
          if (timerText) timerText.style.display = 'none';
          if (resendOtpBtn) resendOtpBtn.style.display = 'inline';
        }
      }, 1000);
    };

    const sendOtp = (email, roll, studentData = null) => {
      generatedOtp = Math.floor(100000 + Math.random() * 900000).toString();
      const cs = window.THAPAR_DATA.counsellingStatus;

      let name = studentData?.name || "TIET Student";
      let branch = studentData?.branch || "BE / B.Tech (TIET Patiala)";
      let sem = studentData?.semester || 1;
      let group = studentData?.group || "";

      if (roll === cs.enrollmentNumber || roll === '1026020074') {
        name = cs.applicantName.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
        branch = cs.allottedBranch;
        sem = cs.semester;
        group = cs.classGroup;
      }

      pendingUserData = {
        name,
        email,
        roll,
        group,
        branch,
        semester: sem,
        hostel: "TIET Hostel"
      };

      this.setLockView('otp-verify');

      const targetEmailEl = document.getElementById('otp-target-email');
      const displayCodeEl = document.getElementById('otp-display-code');
      if (targetEmailEl) targetEmailEl.innerText = email;
      if (displayCodeEl) displayCodeEl.innerText = generatedOtp;

      startOtpTimer();
      this.showToast(`📩 Live OTP sent to ${email}: [ ${generatedOtp} ]`, 'success');

      if (otpInput) {
        otpInput.value = '';
        setTimeout(() => otpInput.focus(), 200);
      }
    };

    // Step 1: Request OTP Form (Strict @thapar.edu Verification)
    if (lockForm) {
      lockForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = emailInput ? emailInput.value.trim() : '';
        const roll = pwdInput ? pwdInput.value.trim() : '';

        if (!email || !roll) {
          this.showLockAlert('Please enter both @thapar.edu Email and Roll Number.');
          this.showToast('Please enter both @thapar.edu Email and Roll Number', 'error');
          return;
        }

        if (roll.length < 6) {
          this.showLockAlert('Roll Number must be at least 6 digits.');
          this.showToast('Roll Number must be at least 6 digits', 'error');
          return;
        }

        // STRICT VERIFICATION: Must end with @thapar.edu & match Roll Number
        const check = window.THAPAR_DATA.verifyEmailRollMatch(email, roll);
        if (!check.valid) {
          this.showLockAlert(check.reason);
          this.showToast(`❌ Access Declined: ${check.reason}`, 'error');
          if (matchHint) {
            matchHint.innerText = `❌ ${check.reason}`;
            matchHint.style.color = 'var(--danger-rose)';
            matchHint.style.display = 'block';
          }
          return;
        }

        this.clearLockAlert();
        sendOtp(check.email, check.roll, check.student);
      });
    }

    // Step 2: Auto-Fill OTP Button
    if (autofillBtn && otpInput) {
      autofillBtn.addEventListener('click', () => {
        if (generatedOtp) {
          otpInput.value = generatedOtp;
          this.showToast('✓ OTP Auto-filled', 'info');
          otpInput.focus();
        }
      });
    }

    // Step 2: Resend OTP
    if (resendOtpBtn) {
      resendOtpBtn.addEventListener('click', () => {
        if (pendingUserData) {
          sendOtp(pendingUserData.email, pendingUserData.roll);
          this.showToast('🔄 New Live OTP Generated', 'info');
        }
      });
    }

    // Step 2: Back to Credentials
    if (backToCredsBtn) {
      backToCredsBtn.addEventListener('click', () => {
        if (otpTimerInterval) clearInterval(otpTimerInterval);
        this.setLockView('otp-creds');
      });
    }

    // Step 2: Verify OTP and Unlock
    if (otpForm) {
      otpForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const enteredOtp = otpInput ? otpInput.value.trim() : '';

        if (!enteredOtp) {
          this.showLockAlert('Please enter the 6-digit verification code.');
          this.showToast('Please enter the 6-digit verification code', 'error');
          return;
        }

        if (enteredOtp !== generatedOtp) {
          this.showLockAlert('Invalid OTP Code. Please check the code above.');
          this.showToast('❌ Invalid OTP Code. Please check the code above.', 'error');
          return;
        }

        if (pendingUserData) {
          this.unlockPortal(
            pendingUserData.name,
            pendingUserData.roll,
            pendingUserData.branch,
            pendingUserData.hostel,
            pendingUserData.semester,
            pendingUserData.group,
            pendingUserData.email
          );
        }
      });
    }

    if (isAuth === 'true' && lockScreen) {
      lockScreen.classList.add('unlocked');
    } else if (lockScreen) {
      lockScreen.classList.remove('unlocked');
    }

    this.setLockView('google');

    // Demo Login Preset (@thapar.edu)
    if (demoBtn) {
      demoBtn.addEventListener('click', () => {
        if (emailInput) emailInput.value = 'abhijit.tathgir@thapar.edu';
        if (pwdInput) pwdInput.value = '1026020074';
        updateRealtimeValidation();
        sendOtp('abhijit.tathgir@thapar.edu', '1026020074');
        setTimeout(() => {
          if (otpInput && generatedOtp) {
            otpInput.value = generatedOtp;
          }
        }, 300);
      });
    }
  },

  unlockPortal(name, roll, branch, hostel, semester = 1, group = '', email = '') {
    const lockScreen = document.getElementById('lock-screen');
    const countdownOverlay = document.getElementById('countdown-overlay');

    // Store pending data and immediately update visible profile UI for the signed-in account
    this._pendingUnlock = { name, roll, branch, hostel, semester, group, email };
    window.THAPAR_DATA.userProfile = {
      ...window.THAPAR_DATA.userProfile,
      name,
      rollNumber: roll,
      branch,
      hostel,
      semester,
      group,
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

    const { name, roll, branch, hostel, semester, group, email } = data;

    // Create and attach dynamic shockwave ripple for cinematic unlock
    const shockwave = document.createElement('div');
    shockwave.className = 'unlock-shockwave';
    document.body.appendChild(shockwave);
    setTimeout(() => shockwave.remove(), 1000);

    // Save to user profile
    this.saveProfile({
      name,
      rollNumber: roll,
      branch,
      hostel,
      semester,
      group,
      ...(email ? { email } : {})
    });

    // Detect and switch attendance courses according to batch
    if (window.AttendanceModule) {
      window.AttendanceModule.detectBatchFromRoll(roll);
      window.AttendanceModule.switchSemester(semester);
    }

    // Auto-select Class Group in Timetable
    if (window.TimetableModule && group) {
      setTimeout(() => {
        window.TimetableModule.selectGroup(group);
      }, 500);
    }

    localStorage.setItem('thapar_is_authenticated', 'true');

    // Trigger dashboard cascade entrance animations
    const dashboard = document.getElementById('tab-dashboard');
    if (dashboard) {
      dashboard.classList.remove('active');
      void dashboard.offsetWidth; // trigger DOM reflow
      dashboard.classList.add('active');
    }

    // Animate overall attendance percentage counter
    this.animateNumberCounter('metric-overall-pct', 0, 82.4, '%', 1200);

    this.showToast(`Welcome, ${name}! ThaparPulse is unlocked for Semester ${semester} ⚡`, 'success');
    this._pendingUnlock = null;

    // Trigger elastic wave entrance across the Text Pressure hero logo
    setTimeout(() => {
      this.triggerLogoEntrance();
    }, 250);

    // Schedule Install & Help Us Grow floating popups after unlock
    this.initFloatingPopups();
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
    field.querySelectorAll('.hero-dust').forEach((p) => {
      const tone = p.dataset.tone;
      if (isLight) {
        p.style.background = tone === 'crimson'
          ? 'rgba(225, 29, 72, 0.55)'
          : tone === 'teal'
            ? 'rgba(13, 148, 136, 0.55)'
            : 'rgba(100, 116, 139, 0.45)';
      } else {
        p.style.background = tone === 'crimson'
          ? 'rgba(225, 29, 72, 0.7)'
          : 'rgba(255, 255, 255, 0.35)';
      }
    });
  },

  // ============================================================
  // GHOST CURSOR SYSTEM — glowing dot + lagging ring + canvas trail
  // Active on BOTH lock screen and home page
  // ============================================================
  initGhostCursor() {
    // Only on non-touch devices
    if (window.matchMedia('(hover: none)').matches) return;

    const container = document.getElementById('custom-cursor-container');
    const canvas = document.getElementById('cursor-ghost-canvas');
    const ring = document.getElementById('custom-cursor-ring');
    const dot = document.getElementById('custom-cursor-dot');
    if (!container || !canvas || !ring || !dot) return;

    document.body.classList.add('custom-cursor-enabled');

    const ctx = canvas.getContext('2d');
    let W = window.innerWidth, H = window.innerHeight;

    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = W;
      canvas.height = H;
    };
    resize();
    window.addEventListener('resize', resize);

    // ---- Trail particles ----
    const MAX_TRAIL = 30;
    const trail = [];

    // ---- Cursor state ----
    let mouseX = W / 2, mouseY = H / 2;
    let ringX = mouseX, ringY = mouseY;
    let isHovering = false;
    let isTextHovering = false;
    let isClicking = false;
    let cursorVisible = false;

    // Show cursor once mouse moves
    window.addEventListener('mousemove', (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;

      if (!cursorVisible) {
        cursorVisible = true;
        container.classList.add('cursor-active');
      }

      // Spawn trail particle
      trail.push({
        x: mouseX,
        y: mouseY,
        alpha: 0.75,
        radius: Math.random() * 2.8 + 1.2,
        color: Math.random() > 0.55 ? '225,29,72' : '245,158,11'
      });
      if (trail.length > MAX_TRAIL) trail.shift();

      // Position dot instantly
      dot.style.left = mouseX + 'px';
      dot.style.top = mouseY + 'px';
    }, { passive: true });

    // Hover detection
    const HOVER_SELECTORS = 'a, button, [role="button"], .nav-item, .header-action-btn, .bar-icon-btn, .hero-scroll-indicator, .hero-actions-row button, .lock-card .btn-unlock-portal, .lock-card .btn-quick-demo, .tab-view, .mobile-nav-btn, label[for]';
    const TEXT_SELECTORS = 'input, textarea, [contenteditable]';

    document.addEventListener('mouseover', (e) => {
      const target = e.target.closest(HOVER_SELECTORS);
      const textTarget = e.target.closest(TEXT_SELECTORS);
      if (textTarget) {
        isTextHovering = true;
        isHovering = false;
        ring.classList.add('cursor-text-hover');
        ring.classList.remove('cursor-hover');
        dot.classList.remove('cursor-hover');
      } else if (target) {
        isHovering = true;
        isTextHovering = false;
        ring.classList.add('cursor-hover');
        ring.classList.remove('cursor-text-hover');
        dot.classList.add('cursor-hover');
      }
    });

    document.addEventListener('mouseout', (e) => {
      const target = e.target.closest(HOVER_SELECTORS + ', ' + TEXT_SELECTORS);
      if (!e.relatedTarget || !e.relatedTarget.closest(HOVER_SELECTORS + ', ' + TEXT_SELECTORS)) {
        isHovering = false;
        isTextHovering = false;
        ring.classList.remove('cursor-hover', 'cursor-text-hover');
        dot.classList.remove('cursor-hover');
      }
    });

    // Click pulse
    document.addEventListener('mousedown', () => {
      isClicking = true;
      ring.classList.add('cursor-click');
    });
    document.addEventListener('mouseup', () => {
      isClicking = false;
      ring.classList.remove('cursor-click');
    });

    // Hide cursor when leaving window
    document.addEventListener('mouseleave', () => {
      container.classList.remove('cursor-active');
      cursorVisible = false;
    });
    document.addEventListener('mouseenter', () => {
      if (mouseX !== W / 2 || mouseY !== H / 2) {
        container.classList.add('cursor-active');
        cursorVisible = true;
      }
    });

    // ---- RAF loop: ring lerp + canvas trail ----
    const LERP = 0.115;
    const animate = () => {
      // Lerp ring position (magnetic lag)
      ringX += (mouseX - ringX) * LERP;
      ringY += (mouseY - ringY) * LERP;
      ring.style.left = ringX + 'px';
      ring.style.top = ringY + 'px';

      // Draw trail on canvas
      ctx.clearRect(0, 0, W, H);
      for (let i = 0; i < trail.length; i++) {
        const p = trail[i];
        p.alpha -= 0.03;
        p.radius *= 0.96;
        if (p.alpha <= 0) continue;

        ctx.beginPath();
        const grd = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius * 3);
        grd.addColorStop(0, `rgba(${p.color}, ${p.alpha})`);
        grd.addColorStop(1, `rgba(${p.color}, 0)`);
        ctx.arc(p.x, p.y, p.radius * 3, 0, Math.PI * 2);
        ctx.fillStyle = grd;
        ctx.fill();
      }
      // Remove fully faded particles
      for (let i = trail.length - 1; i >= 0; i--) {
        if (trail[i].alpha <= 0) trail.splice(i, 1);
      }

      requestAnimationFrame(animate);
    };
    animate();
  },

  initHeroTextPressure() {
    const wrap = document.getElementById('hero-logo-pressure');
    const title = document.getElementById('text-pressure-title');
    if (!wrap || !title) return;

    const spans = title.querySelectorAll('span[data-char]');
    if (!spans.length) return;

    const isMobile = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
    let rafId = null;
    let breatheTimer = null;
    let isInteracting = false;
    let touchStartX = 0, touchStartY = 0;
    let touchStartTime = 0;

    // Direct tracking with zero transition lag during active movement
    const applyPressure = (pointerX, pointerY) => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        spans.forEach(span => {
          span.style.transition = 'none'; // Ensure 0-lag tracking!
          const rect = span.getBoundingClientRect();
          const centerX = rect.left + rect.width / 2;
          const centerY = rect.top + rect.height / 2;
          const dist = Math.hypot(pointerX - centerX, pointerY - centerY);
          const maxDist = isMobile ? Math.min(220, window.innerWidth * 0.45) : 280;
          const factor = Math.max(0, 1 - dist / maxDist);

          const wght = Math.round(300 + factor * 700);
          const wdth = Math.round(80 + factor * 71);
          const scaleMult = isMobile ? 0.22 : 0.16;
          const scale = (1 + factor * scaleMult).toFixed(3);
          const liftY = isMobile ? (factor * -5).toFixed(1) : '0';

          span.style.fontVariationSettings = `'wght' ${wght}, 'wdth' ${wdth}`;
          span.style.transform = `scale(${scale}) translateY(${liftY}px)`;
        });
      });
    };

    // Smooth return to resting state
    const resetPressure = (delay = 0) => {
      setTimeout(() => {
        if (isInteracting) return;
        spans.forEach(span => {
          span.style.transition = 'transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1), font-variation-settings 0.4s ease';
          span.style.fontVariationSettings = "'wght' 800, 'wdth' 115";
          span.style.transform = 'scale(1) translateY(0)';
          setTimeout(() => {
            if (!isInteracting) span.style.transition = '';
          }, 450);
        });
        scheduleBreathe();
      }, delay);
    };

    // Radial ripple wave triggered when a mobile user taps a specific letter
    const triggerTapRipple = (tapX, tapY) => {
      let closestIdx = 0;
      let minDist = Infinity;
      spans.forEach((span, idx) => {
        const rect = span.getBoundingClientRect();
        const dist = Math.abs(tapX - (rect.left + rect.width / 2));
        if (dist < minDist) {
          minDist = dist;
          closestIdx = idx;
        }
      });

      spans.forEach((span, idx) => {
        const distFromCenter = Math.abs(idx - closestIdx);
        const delay = distFromCenter * 55;
        setTimeout(() => {
          span.style.transition = 'transform 0.38s cubic-bezier(0.34, 1.56, 0.64, 1), font-variation-settings 0.3s ease';
          span.style.transform = isMobile ? 'scale(1.22) translateY(-7px)' : 'scale(1.28) translateY(-12px)';
          span.style.fontVariationSettings = "'wght' 1000, 'wdth' 151";

          setTimeout(() => {
            span.style.transform = 'scale(1) translateY(0)';
            span.style.fontVariationSettings = "'wght' 800, 'wdth' 115";
            setTimeout(() => { span.style.transition = ''; }, 400);
          }, 300);
        }, delay);
      });

      scheduleBreathe(3500);
    };

    // Ambient breathing loop on mobile when idle
    const runBreatheWave = () => {
      if (isInteracting) return;
      spans.forEach((span, i) => {
        setTimeout(() => {
          if (isInteracting) return;
          span.style.transition = 'transform 0.48s ease-in-out, font-variation-settings 0.48s ease-in-out';
          span.style.fontVariationSettings = "'wght' 950, 'wdth' 140";
          span.style.transform = isMobile ? 'scale(1.08) translateY(-3px)' : 'scale(1.08)';
          setTimeout(() => {
            if (isInteracting) return;
            span.style.fontVariationSettings = "'wght' 800, 'wdth' 115";
            span.style.transform = 'scale(1) translateY(0)';
            setTimeout(() => { span.style.transition = ''; }, 480);
          }, 380);
        }, i * 75);
      });
      scheduleBreathe(5200);
    };

    const scheduleBreathe = (delay = 4000) => {
      if (!isMobile) return;
      if (breatheTimer) clearTimeout(breatheTimer);
      breatheTimer = setTimeout(runBreatheWave, delay);
    };

    // Mouse events (desktop)
    wrap.addEventListener('mousemove', (e) => {
      isInteracting = true;
      applyPressure(e.clientX, e.clientY);
    });
    wrap.addEventListener('mouseleave', () => {
      isInteracting = false;
      resetPressure(0);
    });
    wrap.addEventListener('click', () => {
      if (!isMobile) this.triggerLogoEntrance();
    });

    // Touch events for mobile
    wrap.addEventListener('touchstart', (e) => {
      const t = e.touches[0];
      if (!t) return;
      isInteracting = true;
      if (breatheTimer) clearTimeout(breatheTimer);
      touchStartX = t.clientX;
      touchStartY = t.clientY;
      touchStartTime = performance.now();
      applyPressure(t.clientX, t.clientY);
    }, { passive: true });

    wrap.addEventListener('touchmove', (e) => {
      const t = e.touches[0];
      if (!t) return;
      isInteracting = true;
      applyPressure(t.clientX, t.clientY);
    }, { passive: true });

    wrap.addEventListener('touchend', (e) => {
      isInteracting = false;
      const duration = performance.now() - touchStartTime;
      const t = e.changedTouches[0];
      const movedDist = t ? Math.hypot(t.clientX - touchStartX, t.clientY - touchStartY) : 999;

      // If user tapped cleanly (< 280ms and moved < 15px), trigger tactile radial ripple
      if (duration < 280 && movedDist < 15 && t) {
        triggerTapRipple(t.clientX, t.clientY);
      } else {
        resetPressure(180);
      }
    }, { passive: true });

    wrap.addEventListener('touchcancel', () => {
      isInteracting = false;
      resetPressure(0);
    }, { passive: true });

    // Start ambient breathing animation on mobile
    if (isMobile) {
      scheduleBreathe(2200);
    }
  },

  triggerLogoEntrance() {
    const title = document.getElementById('text-pressure-title');
    if (!title) return;
    const spans = title.querySelectorAll('span[data-char]');
    if (!spans.length) return;
    const isMobile = window.matchMedia('(hover: none) and (pointer: coarse)').matches;

    // Sequential ripple wave cascade across characters: T-H-A-P-A-R P-U-L-S-E
    spans.forEach((span, i) => {
      setTimeout(() => {
        span.style.transition = 'transform 0.42s cubic-bezier(0.34, 1.56, 0.64, 1), font-variation-settings 0.35s ease';
        span.style.transform = isMobile ? 'scale(1.18) translateY(-6px)' : 'scale(1.28) translateY(-12px)';
        span.style.fontVariationSettings = "'wght' 1000, 'wdth' 151";

        setTimeout(() => {
          span.style.transform = 'scale(1) translateY(0)';
          span.style.fontVariationSettings = "'wght' 800, 'wdth' 115";
          setTimeout(() => {
            span.style.transition = '';
          }, 450);
        }, 360);
      }, i * 65);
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

  lockPortal() {
    const lockScreen = document.getElementById('lock-screen');
    localStorage.setItem('thapar_is_authenticated', 'false');
    this.setLockView('google');
    this.hideAllFloatingPopups();

    if (lockScreen) {
      lockScreen.classList.remove('unlocked');
    }

    this.showToast('Campus portal locked. Please sign in with your @thapar.edu ID.', 'info');
  },

  initProfile() {
    const savedProfile = localStorage.getItem('thapar_user_profile');
    if (savedProfile) {
      try {
        const parsed = JSON.parse(savedProfile);
        if (parsed.email && window.THAPAR_DATA.isThaparEmail(parsed.email)) {
          window.THAPAR_DATA.userProfile = { ...window.THAPAR_DATA.userProfile, ...parsed };
        }
      } catch (e) {}
    }

    this.updateProfileUI();
  },

  updateProfileUI() {
    const p = window.THAPAR_DATA.userProfile;
    const nameEls = document.querySelectorAll('.profile-name-val');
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
      heroGroupBadge.innerText = p.group
        ? `Allotted Group: ${p.group}`
        : `Campus ID: ${hasNumericRoll ? p.rollNumber : (p.email || '@thapar.edu')}`;
    }

    // Sync profile form values if modal open
    const nameInput = document.getElementById('profile-name-input');
    const rollInput = document.getElementById('profile-roll-input');
    const branchInput = document.getElementById('profile-branch-input');
    const hostelInput = document.getElementById('profile-hostel-input');
    const semInput = document.getElementById('profile-sem-input');
    const targetInput = document.getElementById('profile-target-input');

    if (nameInput) nameInput.value = cleanName;
    if (rollInput) rollInput.value = p.rollNumber || '';
    if (branchInput) branchInput.value = p.branch || '';
    if (hostelInput) hostelInput.value = p.hostel || '';
    if (semInput) semInput.value = p.semester || 1;
    if (targetInput) targetInput.value = p.targetAttendance || 75;

    // Sync Counselling Status modal strictly to the active signed-in student
    const cs = window.THAPAR_DATA.counsellingStatus || {};
    const isCounsStudent = hasNumericRoll && String(p.rollNumber) === String(cs.enrollmentNumber);
    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };

    setEl('couns-card-roll', p.rollNumber || p.email || 'CAMPUS ID');
    setEl('couns-card-name', cleanName.toUpperCase());
    setEl('couns-card-group', p.group || 'VERIFIED');
    setEl('couns-card-branch', p.branch || 'BE / B.Tech (TIET Patiala)');
    setEl('couns-card-sem', p.semester || 1);
    setEl('couns-card-father', isCounsStudent ? cs.fatherName : '—');
    setEl('couns-card-pcm', isCounsStudent ? cs.pcmPercent : '—');
    setEl('couns-card-tietno', isCounsStudent ? cs.tietNo : '—');
    setEl('couns-card-jee', isCounsStudent ? cs.jeePercentile : '—');
    setEl('couns-card-rank', isCounsStudent ? cs.jeeRank : '—');
    setEl('couns-card-appno', isCounsStudent ? cs.applicationNo : (p.email || '—'));
    setEl('couns-card-cat', isCounsStudent ? cs.categoryDescription : 'THAPAR CAMPUS ID');
    setEl('couns-card-seatcat', isCounsStudent ? cs.seatAllottedCategory : '@THAPAR.EDU AUTHENTICATED');
  },

  saveProfile(updated) {
    const decoded = window.THAPAR_DATA.decodeRollNumber(updated.rollNumber || window.THAPAR_DATA.userProfile.rollNumber);
    
    window.THAPAR_DATA.userProfile = {
      ...window.THAPAR_DATA.userProfile,
      ...updated,
      branch: (decoded && (!updated.branch || updated.branch.includes('COE (Computer Engg)'))) ? decoded.branchName : (updated.branch || window.THAPAR_DATA.userProfile.branch)
    };
    
    localStorage.setItem('thapar_user_profile', JSON.stringify(window.THAPAR_DATA.userProfile));
    this.updateProfileUI();

    if (updated.semester && window.AttendanceModule) {
      window.AttendanceModule.switchSemester(parseInt(updated.semester, 10));
    } else if (updated.rollNumber && window.AttendanceModule) {
      window.AttendanceModule.detectBatchFromRoll(updated.rollNumber);
      window.AttendanceModule.render();
    }

    if (updated.targetAttendance && window.AttendanceModule) {
      window.AttendanceModule.setTarget(parseInt(updated.targetAttendance, 10));
    }

    this.showToast('Profile updated successfully!', 'success');
  },

  initNavigation() {
    // Top Bar Click-to-Scroll handlers
    document.querySelectorAll('[data-tab-target]').forEach(el => {
      el.addEventListener('click', () => {
        const target = el.dataset.tabTarget;
        const targetId = `tab-${target}`;
        this.scrollToSection(targetId);
      });
    });

    // Initialize ScrollSpy and floating nav pill
    this.initScrollSpy();
    this.setActiveNavTab(this.currentTab);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => this.updateNavPill());
    }
    window.addEventListener('resize', () => this.updateNavPill());
    window.addEventListener('scroll', () => {
      const bar = document.getElementById('unified-top-bar');
      if (bar) bar.classList.toggle('is-scrolled', window.scrollY > 18);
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
    document.querySelectorAll('.nav-item').forEach(item => {
      item.classList.toggle('active', item.dataset.tabTarget === tabId);
    });
    const moreTabs = ['timetable', 'cgpa', 'bazaar', 'societies', 'feed'];
    const isMoreTab = moreTabs.includes(tabId);
    document.querySelectorAll('.mobile-nav-btn').forEach(btn => {
      if (btn.id === 'mobile-more-btn') {
        btn.classList.toggle('active', isMoreTab);
      } else {
        btn.classList.toggle('active', btn.dataset.tabTarget === tabId);
      }
    });
    document.querySelectorAll('.mobile-sheet-item[data-tab-target]').forEach(item => {
      item.classList.toggle('active', item.dataset.tabTarget === tabId);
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
    const section = document.getElementById(`tab-${tabId}`);
    if (section) {
      const topBar = document.getElementById('unified-top-bar');
      const offset = (topBar ? topBar.offsetHeight : 56) + 12;
      const y = section.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      this.setActiveNavTab(tabId);
    } else if (typeof this.scrollToSection === 'function') {
      this.scrollToSection(tabId);
    }
  },

  scrollToSection(targetId) {
    const el = document.getElementById(targetId);
    if (!el) return;
    const yOffset = -85;
    const y = el.getBoundingClientRect().top + window.pageYOffset + yOffset;
    window.scrollTo({ top: y, behavior: 'smooth' });

    const tabId = targetId.replace('tab-', '');
    this.setActiveNavTab(tabId);
  },

  initScrollSpy() {
    const sections = document.querySelectorAll('.tab-view');
    if (!sections.length) return;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const tabId = entry.target.id.replace('tab-', '');
          this.setActiveNavTab(tabId);
        }
      });
    }, {
      rootMargin: '-15% 0px -65% 0px',
      threshold: 0.05
    });

    sections.forEach(sec => observer.observe(sec));
  },

  initScrollReveal() {
    if (typeof IntersectionObserver === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const POP_SELECTORS = [
      '.content-body .tab-view > .card',
      '.content-body .tab-view > .dashboard-hero > .card',
      '.stat-overview-card',
      '.bunk-visualizer-card',
      '.metric-box',
      '.subject-card',
      '.ride-card',
      '.meal-card',
      '.spot-card',
      '.paper-card',
      '.item-card',
      '.society-card',
      '.feed-post-card',
      '.create-post-card',
      '#lostfound-items-grid > .card',
      '#tt-grid-container',
      '.hostel-tabs',
      '.vault-search-box'
    ].join(', ');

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
      }, 750 + delayMs);
    };

    const observer = new IntersectionObserver((entries) => {
      let batchIndex = 0;
      entries.forEach((entry) => {
        const el = entry.target;
        if (entry.isIntersecting) {
          const delayMs = Math.min(batchIndex, 6) * 65;
          el.style.setProperty('--pop-delay', `${delayMs}ms`);
          batchIndex++;
          revealElement(el, delayMs);
        } else if (entry.boundingClientRect.top > window.innerHeight * 0.98) {
          // Reset only when below viewport so scrolling back down replays the pop-up
          if (el._popTimer) {
            clearTimeout(el._popTimer);
            el._popTimer = null;
          }
          el.classList.remove('in-view', 'pop-animating');
        } else if (entry.boundingClientRect.top < 0 && !el.classList.contains('in-view')) {
          // Ensure elements already scrolled past above never get stuck hidden
          settleElement(el);
        }
      });
    }, {
      rootMargin: '0px 0px -45px 0px',
      threshold: 0.04
    });

    const registerTargets = () => {
      document.querySelectorAll(POP_SELECTORS).forEach((el, idx) => {
        if (el.dataset.scrollPopReady) return;
        el.dataset.scrollPopReady = '1';
        const siblingIndex = el.parentElement
          ? Array.from(el.parentElement.children).indexOf(el)
          : idx;
        el.style.setProperty('--pop-delay', `${Math.min(Math.max(siblingIndex, 0), 6) * 60}ms`);
        el.classList.add('scroll-pop');
        observer.observe(el);
      });
    };

    registerTargets();

    const contentBody = document.querySelector('.content-body');
    if (contentBody && typeof MutationObserver !== 'undefined') {
      const mutObserver = new MutationObserver(() => {
        registerTargets();
      });
      mutObserver.observe(contentBody, { childList: true, subtree: true });
    }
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
  },

  initModals() {
    // Backdrop click close
    document.querySelectorAll('.modal-backdrop').forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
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

    // Escape key
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop.active').forEach(m => m.classList.remove('active'));
      }
    });

    // Profile form listener
    const profileForm = document.getElementById('form-user-profile');
    if (profileForm) {
      profileForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const semEl = document.getElementById('profile-sem-input');
        this.saveProfile({
          name: document.getElementById('profile-name-input').value,
          rollNumber: document.getElementById('profile-roll-input').value,
          branch: document.getElementById('profile-branch-input').value,
          hostel: document.getElementById('profile-hostel-input').value,
          semester: semEl ? parseInt(semEl.value, 10) : 4,
          targetAttendance: parseInt(document.getElementById('profile-target-input').value, 10) || 75
        });
        this.closeModal('modal-user-profile');
      });
    }
  },

  openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.add('active');
  },

  closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.remove('active');
  },

  showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    let icon = 'ℹ️';
    if (type === 'success') icon = '✅';
    if (type === 'error') icon = '🚨';

    toast.innerHTML = `
      <span>${icon}</span>
      <span>${message}</span>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100%)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 3800);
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
    const lines = [
      { body: "Crafting Seamless Campus Experiences For TIET Patiala" },
      { body: "One Stop Solution For Academic Needs" },
      { body: "One Stop Solution For MST & EST Preparation" },
      { body: "One Stop Solution For Real-Time Campus Info" }
    ];
    this._runTypewriter('heroSubline', sublineEl, lines, {
      cursorClass: 'hero-subline-cursor',
      typeMs: 42,
      deleteMs: 22,
      pauseMs: 2400,
      gapMs: 320
    });
  },

  syncThemeUI(theme) {
    const isLight = theme === 'light';
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', isLight ? '#f8fafc' : '#050810');

    const lockIcon = document.getElementById('lock-theme-icon');
    const lockLabel = document.getElementById('lock-theme-label');
    if (lockIcon) lockIcon.textContent = isLight ? '🌙' : '☀️';
    if (lockLabel) lockLabel.textContent = isLight ? 'Dark' : 'Light';

    const headerBtn = document.getElementById('theme-toggle-btn');
    if (headerBtn) {
      const span = headerBtn.querySelector('span');
      if (span) span.textContent = isLight ? '🌙' : '☀️';
      headerBtn.title = isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode';
    }

    this.syncHeroDustTheme();
  },

  toggleTheme() {
    const curr = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = curr === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('thapar_theme', next);
    this.syncThemeUI(next);
    this.triggerLogoEntrance();

    const headerBtn = document.getElementById('theme-toggle-btn');
    if (headerBtn) {
      headerBtn.classList.remove('spinning');
      void headerBtn.offsetWidth;
      headerBtn.classList.add('spinning');
    }

    this.showToast(`Switched to ${next} mode`, 'info');
  },

  initTheme() {
    const savedTheme = localStorage.getItem('thapar_theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
    this.syncThemeUI(savedTheme);

    const toggleBtn = document.getElementById('theme-toggle-btn');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        this.toggleTheme();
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
      const registerSW = () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {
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
  },

  initFloatingPopups() {
    this._clearPopupTimers();
    if (localStorage.getItem('thapar_is_authenticated') !== 'true') return;

    const isMobile = window.matchMedia('(max-width: 900px)').matches;
    const installDismissed = localStorage.getItem('tp_install_popup_dismissed') === '1' || this.isAppInstalled();
    const growDismissed = localStorage.getItem('tp_grow_popup_dismissed') === '1';

    if (!installDismissed) {
      const t1 = setTimeout(() => {
        if (localStorage.getItem('thapar_is_authenticated') === 'true' && !this.isAppInstalled()) {
          this.showInstallPopup();
        }
      }, 2000);
      this._popupTimers.push(t1);
    }

    if (!growDismissed && (!isMobile || installDismissed)) {
      const t2 = setTimeout(() => {
        if (localStorage.getItem('thapar_is_authenticated') === 'true') {
          this.showGrowPopup();
        }
      }, isMobile ? 3500 : 3800);
      this._popupTimers.push(t2);
    }
  },

  showInstallPopup() {
    const el = document.getElementById('tp-install-popup');
    if (!el || this.isAppInstalled()) return;
    el.classList.add('visible');
    el.setAttribute('aria-hidden', 'false');
  },

  dismissInstallPopup(persist = true) {
    const el = document.getElementById('tp-install-popup');
    if (el) {
      el.classList.remove('visible');
      el.setAttribute('aria-hidden', 'true');
    }
    if (persist) {
      localStorage.setItem('tp_install_popup_dismissed', '1');
      const isMobile = window.matchMedia('(max-width: 900px)').matches;
      const growDismissed = localStorage.getItem('tp_grow_popup_dismissed') === '1';
      if (isMobile && !growDismissed && localStorage.getItem('thapar_is_authenticated') === 'true') {
        const t = setTimeout(() => {
          if (localStorage.getItem('thapar_is_authenticated') === 'true') this.showGrowPopup();
        }, 1100);
        this._popupTimers.push(t);
      }
    }
  },

  showGrowPopup() {
    const el = document.getElementById('tp-grow-popup');
    if (!el) return;
    el.classList.add('visible');
    el.setAttribute('aria-hidden', 'false');
  },

  dismissGrowPopup(persist = true) {
    const el = document.getElementById('tp-grow-popup');
    if (el) {
      el.classList.remove('visible');
      el.setAttribute('aria-hidden', 'true');
    }
    if (persist) {
      localStorage.setItem('tp_grow_popup_dismissed', '1');
    }
  },

  hideAllFloatingPopups() {
    this._clearPopupTimers();
    this.dismissInstallPopup(false);
    this.dismissGrowPopup(false);
  },

  async triggerInstallFromPopup() {
    await this.triggerInstall();
    if (this.isAppInstalled()) {
      this.dismissInstallPopup(true);
    }
  },

  openContributeFromPopup() {
    this.dismissGrowPopup(true);
    this.openModal('modal-contrib-pyq');
  },

  openAboutFromPopup() {
    this.dismissGrowPopup(true);
    this.openModal('modal-about-tp');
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
        <div style="background: rgba(244, 63, 94, 0.15); border: 1px solid var(--danger-rose); border-radius: var(--radius-md); padding: 1.25rem; text-align: center;">
          <h3 style="color: #fb7185; font-size: 1.2rem;">Mathematically Impossible in 1 Semester</h3>
          <p style="font-size: 0.85rem; color: var(--text-secondary); margin-top: 0.35rem;">You need a SGPA of <strong>${requiredSgpa.toFixed(2)}</strong> (Max is 10.0). Try spreading your target CGPA over 2-3 semesters!</p>
        </div>
      `;
    } else if (requiredSgpa <= 0) {
      resultBox.innerHTML = `
        <div style="background: rgba(16, 185, 129, 0.15); border: 1px solid var(--safe-emerald); border-radius: var(--radius-md); padding: 1.25rem; text-align: center;">
          <h3 style="color: #34d399; font-size: 1.2rem;">You're Already Above Target! 🎉</h3>
          <p style="font-size: 0.85rem; color: var(--text-secondary); margin-top: 0.35rem;">Keep steady and you'll easily graduate above ${targetCgpa} CGPA.</p>
        </div>
      `;
    } else {
      resultBox.innerHTML = `
        <div style="background: rgba(16, 185, 129, 0.15); border: 1px solid var(--safe-emerald); border-radius: var(--radius-md); padding: 1.25rem; text-align: center;">
          <span style="font-size: 0.8rem; color: var(--text-muted); text-transform: uppercase; font-weight: 700;">Required Semester SGPA</span>
          <h2 style="font-size: 2.2rem; color: #34d399; font-family: var(--font-heading); margin: 0.25rem 0;">${requiredSgpa.toFixed(2)} SGPA</h2>
          <p style="font-size: 0.85rem; color: var(--text-secondary);">To elevate your cumulative CGPA from <strong>${currCgpa}</strong> to <strong>${targetCgpa}</strong> this semester.</p>
          <div style="margin-top: 0.75rem; font-size: 0.78rem; color: var(--tiet-gold);">
            💡 Target at least ${Math.ceil(requiredSgpa >= 9.0 ? semCredits * 0.7 : semCredits * 0.5)} credits in 'A' / 'A+' grades in EST examinations.
          </div>
        </div>
      `;
    }
  }
};

window.App = App;

// Bootstrap on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
