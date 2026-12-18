const sb = window.SL ? SL.sb : null;

function escapeHtml(str) {
  return (window.SL && window.SL.escapeHtml)
    ? window.SL.escapeHtml(str)
    : String(str == null ? '' : str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// aperture blades
  const iris = document.getElementById('iris');
  const bladeCount = 8;
  for(let i=0;i<bladeCount;i++){
    const b = document.createElement('div');
    b.className='blade';
    const rot = (360/bladeCount)*i;
    b.style.setProperty('--r', rot+'deg');
    b.style.clipPath = 'polygon(50% 50%, 100% 0%, 100% 30%)';
    b.style.animationDelay = (i*0.03)+'s';
    iris.appendChild(b);
  }
  setTimeout(()=>{ iris.style.display='none'; }, 2000);

  // scroll reveal
  const els = document.querySelectorAll('.reveal');
  const io = new IntersectionObserver((entries)=>{
    entries.forEach(e=>{ if(e.isIntersecting){ e.target.classList.add('in'); } });
  }, {threshold:0.15});
  els.forEach(el=>io.observe(el));

// ── SynapseLens interactive layer ──────────────────────────────────
// Studios, saved lists and quote requests live in Supabase (see js/common.js).

(function () {
  const overlay = document.getElementById('modalOverlay');
  const modals = {
    quote: document.getElementById('modal-quote'),
    success: document.getElementById('modal-success'),
  };

  function makeEventRowHtml() {
    return `<div class="event-row">
      <input type="text" name="eventName" placeholder="Event name (e.g. Wedding Ceremony)" required>
      <input type="date" name="eventDate" required>
      <button type="button" class="remove-event-btn" aria-label="Remove event">&times;</button>
    </div>`;
  }

  function resetEventsList() {
    const list = document.getElementById('eventsList');
    if (!list) return;
    list.innerHTML = `<div class="event-row">
      <input type="text" name="eventName" placeholder="Event name (e.g. Wedding Ceremony)" required>
      <input type="date" name="eventDate" required>
    </div>`;
  }

  const eventsListEl = document.getElementById('eventsList');
  const addEventBtn = document.querySelector('[data-add-event]');
  if (addEventBtn && eventsListEl) {
    addEventBtn.addEventListener('click', () => {
      eventsListEl.insertAdjacentHTML('beforeend', makeEventRowHtml());
    });
    eventsListEl.addEventListener('click', (e) => {
      if (e.target.classList.contains('remove-event-btn')) {
        e.target.closest('.event-row').remove();
      }
    });
  }

  function prefillQuoteForm() {
    const form = modals.quote.querySelector('[data-form="quote"]');
    const user = SL.cachedUser();
    const meta = (user && user.user_metadata) || {};
    if (meta.full_name && !form.name.value) form.name.value = meta.full_name;
    if (meta.phone && !form.phone.value) form.phone.value = String(meta.phone).replace(/\D/g, '').slice(-10);
    const searchDate = document.querySelector('#searchForm [name="eventDate"]');
    const firstDate = form.querySelector('[name="eventDate"]');
    if (searchDate && searchDate.value && firstDate && !firstDate.value) firstDate.value = searchDate.value;
    const searchCity = document.getElementById('searchCity');
    if (searchCity && searchCity.value && !form.city.value) form.city.value = searchCity.value;
    // Shoots can't be booked for a past date
    const today = new Date().toISOString().slice(0, 10);
    form.querySelectorAll('[name="eventDate"]').forEach((d) => { d.min = today; });
  }

  function openModal(name) {
    Object.values(modals).forEach((m) => m.hidden = true);
    modals[name].hidden = false;
    overlay.classList.add('open');
    if (name === 'quote') { resetEventsList(); prefillQuoteForm(); }
    const firstInput = modals[name].querySelector('input, select, textarea');
    if (firstInput) setTimeout(() => firstInput.focus(), 50);
  }
  function closeModal() {
    overlay.classList.remove('open');
  }
  function showSuccess(title, body) {
    modals.success.querySelector('[data-success-title]').textContent = title;
    modals.success.querySelector('[data-success-body]').textContent = body;
    openModal('success');
  }

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeModal();
  });
  document.querySelectorAll('[data-close]').forEach((btn) =>
    btn.addEventListener('click', closeModal)
  );
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });
  document.querySelectorAll('[data-switch]').forEach((btn) =>
    btn.addEventListener('click', () => openModal(btn.dataset.switch))
  );

  function openQuoteFor(partnerId, company) {
    modals.quote.querySelector('[data-quote-company]').textContent = company;
    modals.quote.dataset.company = company;
    modals.quote.dataset.partnerId = partnerId;
    openModal('quote');
  }

  function attachQuoteButtonHandler(btn) {
    btn.addEventListener('click', () => {
      const pending = JSON.stringify({ id: btn.dataset.partnerId, name: btn.dataset.company });
      const user = getSession();
      if (!user) {
        sessionStorage.setItem('lc_open_quote_for', pending);
        window.location.href = 'login.html?redirect=' + encodeURIComponent('index.html#browse');
        return;
      }
      if ((user.user_metadata || {}).role === 'partner') {
        alert('You are logged in with a studio (partner) account. Log in with a client account to request quotes.');
        return;
      }
      openQuoteFor(btn.dataset.partnerId, btn.dataset.company);
    });
  }

  // ── Nav + session (shared helper in common.js) ──
  if (window.SL) SL.initNav();

  function getSession() {
    return window.SL ? SL.cachedUser() : null;
  }

  function setError(form, message) {
    const err = form.querySelector('[data-error]');
    if (message) {
      err.textContent = message;
      err.hidden = false;
    } else {
      err.hidden = true;
    }
  }

  // ── Quote request form ──
  document.querySelector('[data-form="quote"]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    const eventNames = formData.getAll('eventName');
    const eventDates = formData.getAll('eventDate');
    const events = eventNames.map((name, i) => ({ name: String(name).trim(), date: eventDates[i] }));
    const company = modals.quote.dataset.company;
    const submitBtn = form.querySelector('button[type="submit"]');
    setError(form, '');
    submitBtn.disabled = true;
    const label = submitBtn.textContent;
    submitBtn.textContent = 'Sending…';
    const { error } = await sb.rpc('create_quote', {
      p_partner: modals.quote.dataset.partnerId,
      p_events: events,
      p_address: formData.get('address') || '',
      p_city: formData.get('city') || '',
      p_state: formData.get('state') || '',
      p_drone: formData.get('droneCoverage') === 'Yes',
      p_message: formData.get('message') || '',
      p_name: formData.get('name') || '',
      p_phone: String(formData.get('phone') || '').replace(/\D/g, ''),
    });
    submitBtn.disabled = false;
    submitBtn.textContent = label;
    if (error) {
      setError(form, /log in/i.test(error.message) || /jwt/i.test(error.message)
        ? 'Please log in with your client account to request a quote.'
        : SL.errMsg(error));
      return;
    }
    closeModal();
    showSuccess('Request sent to ' + company,
      "They'll reply with a quotation in your dashboard (we'll email you too). Your phone number is shared only after you confirm the booking.");
    form.reset();
  });

  // ── Search form & reset helper ──
  const searchFormEl = document.getElementById('searchForm');
  const searchStatusEl = document.getElementById('searchStatus');

  function showSearchStatus(text) {
    searchStatusEl.hidden = false;
    searchStatusEl.innerHTML = escapeHtml(text) + ' <button type="button" class="btn-reset-filter" id="resetFilterBtn">Show all</button>';
    const resetBtn = document.getElementById('resetFilterBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        searchFormEl.reset();
        document.querySelectorAll('.company-card').forEach((card) => { card.style.display = ''; });
        searchStatusEl.hidden = true;
      });
    }
  }

  searchFormEl.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    const cards = document.querySelectorAll('.company-card');
    let visibleCount = 0;

    cards.forEach((card) => {
      const city = card.dataset.city || '';
      const category = card.dataset.category || '';
      const priceFrom = Number(card.dataset.priceMin || 0);
      let matches = true;

      if (data.city && !city.toLowerCase().includes(data.city.toLowerCase())) matches = false;
      if (data.category && category.toLowerCase() !== data.category.toLowerCase()) matches = false;

      if (data.budget) {
        const [, max] = data.budget.split('-').map(Number);
        // priceFrom is a starting price: exclude studios whose starting price exceeds the budget ceiling
        if (priceFrom > max) matches = false;
      }

      card.style.display = matches ? '' : 'none';
      if (matches) visibleCount++;
    });

    document.getElementById('browse').scrollIntoView({ behavior: 'smooth', block: 'start' });
    const dateNote = data.eventDate ? ' (for ' + data.eventDate + ')' : '';
    showSearchStatus(visibleCount + ' compan' + (visibleCount === 1 ? 'y matches' : 'ies match') + ' your search' + dateNote + '.');
  });

  // ── Save / unsave company (clients only) ──
  let savedIds = new Set();
  async function loadSaved() {
    const user = getSession();
    if (!user || (user.user_metadata || {}).role === 'partner') { savedIds = new Set(); return; }
    const { data } = await sb.from('saved_partners').select('partner_id');
    savedIds = new Set((data || []).map((r) => r.partner_id));
  }
  function renderSaveButtons() {
    document.querySelectorAll('.save-btn').forEach((btn) => {
      const isSaved = savedIds.has(btn.dataset.partnerId);
      btn.classList.toggle('saved', isSaved);
      btn.innerHTML = isSaved ? '&#9829;' : '&#9825;';
    });
  }
  function attachSaveButtonHandler(btn) {
    btn.addEventListener('click', async () => {
      const user = getSession();
      if (!user) { window.location.href = 'login.html?redirect=' + encodeURIComponent('index.html#browse'); return; }
      const id = btn.dataset.partnerId;
      const wasSaved = savedIds.has(id);
      if (wasSaved) savedIds.delete(id); else savedIds.add(id);
      renderSaveButtons();
      const { error } = wasSaved
        ? await sb.from('saved_partners').delete().eq('partner_id', id).eq('client_id', user.id)
        : await sb.from('saved_partners').insert({ client_id: user.id, partner_id: id });
      if (error) {
        if (wasSaved) savedIds.add(id); else savedIds.delete(id);
        renderSaveButtons();
        alert('Only client accounts can save studios.');
      }
    });
  }

  // ── Dynamic company + category rendering + live stats ──
  const companyContainer = document.getElementById('companyScrollContainer');

  const PAID_OR_LATER = ['Paid','ShootDone','RawUploaded','SelectionSubmitted','SampleAlbumReady','FinalAlbumReady','Approved','Completed'];

  function populateDynamicSearchOptions(partners) {
    const citySelect = document.getElementById('searchCity');
    const catSelect = document.getElementById('searchCategory');
    if (citySelect) {
      const existing = Array.from(citySelect.options).map(o => o.value.toLowerCase());
      partners.forEach((p) => {
        const c = (p.city || '').trim();
        if (c && !existing.includes(c.toLowerCase())) {
          existing.push(c.toLowerCase());
          const opt = document.createElement('option');
          opt.value = c;
          opt.textContent = c;
          citySelect.appendChild(opt);
        }
      });
    }
    if (catSelect) {
      const existingCats = Array.from(catSelect.options).map(o => o.value.toLowerCase());
      partners.forEach((p) => {
        const cat = (p.category || '').trim();
        if (cat && !existingCats.includes(cat.toLowerCase())) {
          existingCats.push(cat.toLowerCase());
          const opt = document.createElement('option');
          opt.value = cat;
          opt.textContent = cat;
          catSelect.appendChild(opt);
        }
      });
    }
  }

  let partnersCache = [];
  async function fetchPartners() {
    if (!sb) return [];
    const [{ data: partners, error }, { data: ratings }] = await Promise.all([
      sb.from('partners')
        .select('id, company_name, slug, city, category, experience, price_from, logo_url, approved_at, portfolio_items(image_url, created_at)')
        .eq('status', 'approved')
        .order('approved_at', { ascending: true })
        .order('created_at', { foreignTable: 'portfolio_items', ascending: true })
        .limit(1, { foreignTable: 'portfolio_items' }),
      sb.from('partner_ratings').select('*'),
    ]);
    if (error) throw error;
    const byId = {};
    (ratings || []).forEach((r) => { byId[r.partner_id] = r; });
    return (partners || []).map((p) => ({
      id: p.id, companyName: p.company_name, slug: p.slug, city: p.city, category: p.category,
      experience: p.experience, priceFrom: p.price_from, logo: p.logo_url,
      cover: p.portfolio_items && p.portfolio_items[0] ? p.portfolio_items[0].image_url : '',
      rating: byId[p.id] || null,
    }));
  }

  async function renderCompanies() {
    companyContainer.innerHTML = '<div class="dash-empty" style="grid-column:1/-1;">Loading verified studios…</div>';
    let partners = [];
    try {
      [partners] = await Promise.all([fetchPartners(), loadSaved()]);
    } catch (err) {
      companyContainer.innerHTML = '<div class="dash-empty" style="grid-column:1/-1;">Could not load studios right now. Please refresh the page.</div>';
      return;
    }
    partnersCache = partners;
    populateDynamicSearchOptions(partners);

    if (!partners.length) {
      companyContainer.innerHTML = `
        <div class="founding-empty" style="grid-column:1/-1;">
          <div class="fe-badge mono">Founding Partner slots open</div>
          <h3>Our first verified studios are being onboarded right now.</h3>
          <p>We're carefully verifying photography companies in Durgapur, Asansol and Kolkata before they go live. Run a studio? Join as a Founding Partner — zero upfront fee and priority placement.</p>
          <div class="fe-actions">
            <a href="partner-login.html?mode=register" class="btn-cta-primary">List your studio</a>
            <a href="contact.html" class="btn-outline">Need a photographer now? Tell us</a>
          </div>
        </div>`;
    } else {
      companyContainer.innerHTML = partners.map((p) => {
        const safeName = escapeHtml(p.companyName);
        const safeCity = escapeHtml(p.city || '');
        const safeCat = escapeHtml(p.category || 'Photography');
        const slug = p.slug;
        const price = p.priceFrom ? 'from ₹' + Number(p.priceFrom).toLocaleString('en-IN') : 'Contact for pricing';
        const priceMin = p.priceFrom ? Number(p.priceFrom) : 0;
        const ratingHtml = p.rating
          ? `<span class="gold-star">★</span> ${Number(p.rating.avg_rating).toFixed(1)} (${p.rating.review_count}) · ${safeCat}`
          : safeCat;
        const cover = p.cover;
        const logoHtml = p.logo
          ? `<img src="${escapeHtml(p.logo)}" alt="${safeName} logo">`
          : cover
          ? `<img src="${escapeHtml(cover)}" alt="${safeName} portfolio" class="cover-photo">`
          : `<div style="display:flex;align-items:center;justify-content:center;width:100%;height:100%;font-family:'Space Grotesk';font-size:32px;color:var(--warm-gray);">${escapeHtml(p.companyName.charAt(0))}</div>`;
        return `<div class="company-card" data-price-min="${priceMin}" data-price-max="${priceMin || 999999999}" data-category="${safeCat}" data-city="${safeCity}">
          <div class="company-img ${!p.logo && cover ? '' : 'logo-display'}">${logoHtml}<span class="company-badge">Verified Partner</span><button type="button" class="save-btn" data-partner-id="${escapeHtml(p.id)}" data-company="${safeName}" aria-label="Save ${safeName}">&#9825;</button></div>
          <div class="company-body">
            <div class="name">${safeName}</div>
            <div class="city">${safeCity}${p.experience ? ' · ' + escapeHtml(p.experience) + '+ yrs exp' : ''}</div>
            <div class="company-meta">
              <div class="rating">${ratingHtml}</div>
              <div class="price">${price}</div>
            </div>
            <div class="company-btn-row"><a href="portfolio.html?company=${encodeURIComponent(slug)}" class="btn-portfolio">View Portfolio</a><button class="btn-quote" data-partner-id="${escapeHtml(p.id)}" data-company="${safeName}">Request Quote</button></div>
          </div>
        </div>`;
      }).join('');
    }

    companyContainer.querySelectorAll('.btn-quote').forEach(attachQuoteButtonHandler);
    companyContainer.querySelectorAll('.save-btn').forEach(attachSaveButtonHandler);
    renderSaveButtons();

    // Re-check for a pending "open quote modal" request now that buttons exist.
    const pendingRaw = sessionStorage.getItem('lc_open_quote_for');
    if (pendingRaw && getSession()) {
      sessionStorage.removeItem('lc_open_quote_for');
      try {
        const pending = JSON.parse(pendingRaw);
        if (pending && pending.id && partners.some((p) => p.id === pending.id)) openQuoteFor(pending.id, pending.name);
      } catch {}
    }
  }

  const CATEGORY_TILES = {
    personal: [
      { label: 'Weddings', match: 'Wedding Photography', note: 'Ceremony, reception & candid' },
      { label: 'Pre-Wedding & Engagement', match: 'Pre-Wedding & Engagement', note: 'Couple shoots & rings' },
      { label: 'Birthday & Baby Shoot', match: 'Birthday & Baby Shoot', note: 'First birthdays to newborns' },
      { label: 'Maternity & Family', match: 'Maternity & Family Portraits', note: 'Portraits & anniversaries' },
    ],
    business: [
      { label: 'Corporate & Events', match: 'Corporate Photography', note: 'Conferences, offices, schools' },
      { label: 'Product & E-commerce', match: 'Product Photography', note: 'Catalogue & launch shoots' },
      { label: 'Real Estate & Hotels', match: 'Real Estate Photography', note: 'Interiors & properties' },
      { label: 'Food & Restaurant', match: 'Food & Restaurant', note: 'Menus & ambience' },
      { label: 'Fashion & Jewellery', match: 'Fashion & Jewellery', note: 'Lookbooks & campaigns' },
      { label: 'Drone & Cinematography', match: 'Drone & Cinematography', note: 'Aerial & films*' },
    ],
  };

  function renderCategories() {
    const partners = partnersCache;
    const counts = {};
    partners.forEach((p) => {
      const cat = (p.category || 'Other').toLowerCase();
      counts[cat] = (counts[cat] || 0) + 1;
    });

    const tileHtml = (t, i) => {
      const n = counts[t.match.toLowerCase()] || 0;
      return `<button type="button" class="cat-tile" data-filter-category="${escapeHtml(t.match)}">
        <span class="cat-idx mono">${String(i + 1).padStart(2, '0')}</span>
        <span class="cat-name">${escapeHtml(t.label)}</span>
        <span class="cat-note">${escapeHtml(t.note)}</span>
        <span class="cat-count mono">${n ? n + ' studio' + (n > 1 ? 's' : '') : 'Coming soon'}</span>
      </button>`;
    };
    const personalEl = document.getElementById('catGridPersonal');
    const businessEl = document.getElementById('catGridBusiness');
    if (personalEl) personalEl.innerHTML = CATEGORY_TILES.personal.map(tileHtml).join('');
    if (businessEl) businessEl.innerHTML = CATEGORY_TILES.business.map((t, i) => tileHtml(t, i + CATEGORY_TILES.personal.length)).join('');

    document.querySelectorAll('.cat-tile').forEach((tile) => {
      tile.addEventListener('click', () => {
        const cat = tile.dataset.filterCategory;
        let shown = 0;
        document.querySelectorAll('.company-card').forEach((card) => {
          const match = (card.dataset.category || '').toLowerCase() === cat.toLowerCase();
          card.style.display = match ? '' : 'none';
          if (match) shown++;
        });
        const catSelect = document.getElementById('searchCategory');
        if (catSelect) catSelect.value = cat;
        document.getElementById('browse').scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (document.querySelector('.company-card')) {
          showSearchStatus(shown ? 'Showing ' + cat + ' studios below.' : 'No verified ' + cat + ' studios yet — new partners are being onboarded.');
        }
      });
    });
  }

  renderCategories();
  renderCompanies().then(renderCategories);

})();
