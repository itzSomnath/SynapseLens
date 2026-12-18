// Shared helpers for SynapseLens pages.
// Load order on a page: js/vendor/supabase-*.js → js/config.js → js/common.js
(function () {
  const cfg = window.SL_CONFIG || {};
  const sb = (window.supabase && cfg.supabaseUrl)
    ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
      })
    : null;
  const AUTH_KEY = cfg.supabaseUrl
    ? 'sb-' + new URL(cfg.supabaseUrl).hostname.split('.')[0] + '-auth-token'
    : '';

  const CATEGORIES = [
    'Wedding Photography', 'Pre-Wedding & Engagement', 'Birthday & Baby Shoot', 'Maternity & Family Portraits',
    'Corporate Photography', 'Product Photography', 'Real Estate Photography', 'Food & Restaurant',
    'Fashion & Jewellery', 'Drone & Cinematography',
  ];

  const ERROR_TEXT = [
    [/invalid login credentials/i, 'Email or password is incorrect.'],
    [/email not confirmed/i, 'Please verify your email first — check your inbox for the 6-digit code.'],
    [/token has expired|otp.*(expired|invalid)|invalid.*otp/i, 'That code is wrong or has expired. Request a new code and try again.'],
    [/user already registered/i, 'An account with this email already exists — try signing in instead.'],
    [/signups not allowed for otp|user not found/i, 'No account found with that email.'],
    [/rate limit|too many|security purposes/i, 'Too many attempts. Please wait a minute and try again.'],
    [/password should be|weak password|at least/i, 'Password must be at least 8 characters and include letters and numbers.'],
    [/failed to fetch|network/i, 'Could not reach the server. Check your internet connection and try again.'],
    [/jwt|not authenticated|session/i, 'Your session expired. Please log in again.'],
  ];

  window.SL = {
    sb,
    CATEGORIES,

    escapeHtml(str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    },

    slugify(name) {
      return String(name || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    },

    money(n) { return '₹' + Number(n || 0).toLocaleString('en-IN'); },

    errMsg(err) {
      const raw = (err && (err.message || err.error_description || err.msg)) || String(err || 'Something went wrong');
      for (const [re, text] of ERROR_TEXT) if (re.test(raw)) return text;
      return raw;
    },

    // Synchronous peek at the stored login (for nav rendering only — the
    // server decides what a user may do).
    cachedUser() {
      try {
        const s = JSON.parse(localStorage.getItem(AUTH_KEY) || 'null');
        return s && s.user ? s.user : null;
      } catch { return null; }
    },

    async getUser() {
      if (!sb) return null;
      const { data } = await sb.auth.getSession();
      return data.session ? data.session.user : null;
    },

    async getProfile() {
      const user = await this.getUser();
      if (!user) return null;
      const { data, error } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
      if (error) {
        // Stored login belongs to a deleted/expired account → forget it
        if (/jwt|token|not.*exist|sub claim/i.test(error.message || '')) await this.signOut();
        throw error;
      }
      if (!data) await this.signOut();   // account was removed
      return data;
    },

    // Redirects away unless a user with one of the roles is logged in.
    async requireRole(roles, loginUrl) {
      const profile = await this.getProfile().catch(() => null);
      if (!profile) { window.location.replace(loginUrl); return null; }
      if (!roles.includes(profile.role)) {
        window.location.replace(this.homeFor(profile.role));
        return null;
      }
      return profile;
    },

    homeFor(role) {
      return role === 'partner' ? 'partner-dashboard.html' : role === 'admin' ? 'admin.html' : 'dashboard.html';
    },

    async signOut() {
      if (sb) await sb.auth.signOut().catch(() => {});
      try { localStorage.removeItem(AUTH_KEY); } catch {}
    },

    // Resize an image file to a JPEG Blob (longest side = maxSize).
    imageToJpeg(file, maxSize, quality) {
      return new Promise((resolve, reject) => {
        if (!file) { resolve(null); return; }
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          let { width, height } = img;
          const scale = Math.min(1, maxSize / Math.max(width, height));
          width = Math.round(width * scale); height = Math.round(height * scale);
          const canvas = document.createElement('canvas');
          canvas.width = width; canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          URL.revokeObjectURL(url);
          canvas.toBlob((b) => b ? resolve(b) : reject(new Error('Could not process ' + file.name)), 'image/jpeg', quality || 0.85);
        };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read ' + file.name + ' — use JPG, PNG or WebP.')); };
        img.src = url;
      });
    },

    // UPI deep link (works in GPay, PhonePe, Paytm, BHIM and bank apps)
    upiLink(upiId, name, amount, ref) {
      // pa stays unencoded: some UPI apps reject "%40" in place of "@"
      const pa = String(upiId).replace(/[^a-zA-Z0-9._@-]/g, '');
      return 'upi://pay?pa=' + pa + '&pn=' + encodeURIComponent(name || 'SynapseLens') +
        '&am=' + Number(amount).toFixed(2) + '&cu=INR&tn=' + encodeURIComponent(ref || 'SynapseLens');
    },
    // QR code as inline SVG (needs js/vendor/qrcode-1.4.4.js on the page)
    qrSvg(text) {
      if (typeof window.qrcode !== 'function') return '<div class="dash-empty">QR unavailable — use the UPI ID below.</div>';
      const qr = window.qrcode(0, 'M');
      qr.addData(text);
      qr.make();
      return qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
    },
    randomId() {
      return (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
    },

    safeFileName(name) {
      return String(name || 'photo').replace(/[^a-zA-Z0-9._-]+/g, '_').slice(-80);
    },

    // Upload to the public bucket under the user's own folder; returns public URL + path.
    async uploadPublicImage(userId, folder, file, maxSize) {
      const blob = await this.imageToJpeg(file, maxSize || 1600, 0.85);
      const path = userId + '/' + folder + '/' + this.randomId() + '.jpg';
      const { error } = await sb.storage.from('public-media').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
      if (error) throw error;
      return { path, url: sb.storage.from('public-media').getPublicUrl(path).data.publicUrl };
    },

    showTransition(title, subtitle, duration) {
      return new Promise((resolve) => {
        let overlay = document.getElementById('transitionOverlay');
        if (!overlay) {
          overlay = document.createElement('div');
          overlay.id = 'transitionOverlay';
          overlay.className = 'transition-overlay';
          overlay.innerHTML = '<img class="t-icon" src="media/photos/synapselens-icon.png" alt="">' +
            '<div class="t-title"></div><div class="t-subtitle"></div>';
          document.body.appendChild(overlay);
        }
        overlay.querySelector('.t-title').textContent = title;
        overlay.querySelector('.t-subtitle').textContent = subtitle || '';
        requestAnimationFrame(() => overlay.classList.add('show'));
        setTimeout(resolve, duration || 1600);
      });
    },

    initNav() {
      const navEl = document.querySelector('nav');
      if (navEl) {
        const onScroll = () => navEl.classList.toggle('scrolled', window.scrollY > 10);
        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();
      }
      const hamburger = document.getElementById('hamburgerBtn');
      const mobileMenu = document.getElementById('mobileMenu');
      if (hamburger && mobileMenu) {
        hamburger.addEventListener('click', () => {
          const isOpen = mobileMenu.classList.toggle('open');
          hamburger.setAttribute('aria-expanded', String(isOpen));
        });
        mobileMenu.querySelectorAll('a').forEach((a) => {
          a.addEventListener('click', () => mobileMenu.classList.remove('open'));
        });
      }

      const render = (user) => {
        const meta = (user && user.user_metadata) || {};
        const isPartner = meta.role === 'partner';
        const active = user ? {
          name: (isPartner ? meta.company_name : meta.full_name) || (user.email || '').split('@')[0],
          dashboardUrl: isPartner ? 'partner-dashboard.html' : 'dashboard.html',
          label: isPartner ? 'Partner Dashboard' : 'Dashboard',
        } : null;
        const loggedIn = !!active;

        const $ = (id) => document.getElementById(id);
        const greeting = $('userGreeting'), greetingMobile = $('userGreetingMobile');
        const loginBtn = $('openLogin'), registerBtn = $('openRegister'), dashboardLink = $('dashboardLink');
        const loginBtnMobile = $('openLoginMobile'), registerBtnMobile = $('openRegisterMobile'), dashboardLinkMobile = $('dashboardLinkMobile');

        if (greeting && greetingMobile && dashboardLink && loginBtn && registerBtn) {
          greeting.hidden = !loggedIn;
          greetingMobile.hidden = !loggedIn;
          if (loggedIn) {
            const hi = 'Hi, ' + String(active.name).split(' ')[0];
            greeting.textContent = hi;
            greetingMobile.textContent = hi;
            dashboardLink.href = active.dashboardUrl;
            dashboardLink.textContent = active.label;
            if (dashboardLinkMobile) {
              dashboardLinkMobile.href = active.dashboardUrl;
              dashboardLinkMobile.textContent = active.label;
            }
          }
          loginBtn.hidden = loggedIn;
          registerBtn.hidden = loggedIn;
          dashboardLink.hidden = !loggedIn;
          if (loginBtnMobile) loginBtnMobile.hidden = loggedIn;
          if (registerBtnMobile) registerBtnMobile.hidden = loggedIn;
          if (dashboardLinkMobile) dashboardLinkMobile.hidden = !loggedIn;
        }
      };
      const cached = this.cachedUser();
      render(cached);
      // A stored login can outlive its account (deleted or expired) — check with the server
      if (cached && this.sb) {
        this.sb.auth.getUser().then(({ data, error }) => {
          // Only on a definite "this login is invalid" answer — never because of a network hiccup
          const invalid = error ? ([401, 403].includes(error.status) || /jwt|sub claim|not.*exist|session/i.test(error.message || '')) : !(data && data.user);
          if (invalid) this.signOut().catch(() => {}).finally(() => render(null));
        });
      }
    },
  };
})();
