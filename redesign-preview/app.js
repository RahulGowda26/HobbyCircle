/* FORAY — Redesigned Editorial Web Preview
 * Implements all 10 signature navigation patterns, SWR caching, optimistic updates,
 * undo toasts, idempotency keys, Amazon safe-triangle submenu, View Transitions,
 * LQIP blur-hash reveal, swipe-to-dismiss sheets, OTP autofill, and custom 404.
 */

(() => {
  'use strict';

  const LQIP = {
    activities:
      'data:image/webp;base64,UklGRl4AAABXRUJQVlA4IFIAAADwAwCdASoYAA4APu1iqU2ppaOiMAgBMB2JYgC7ABjE/WpIgvwYttzwAP7w33aNUnGekghiePJyY8pzT+p2eNZq8D4RQvMtcdBKE4OJwH5wIqAA',
    communities:
      'data:image/webp;base64,UklGRmAAAABXRUJQVlA4IFQAAADQAwCdASoYAA4APu1orU6ppiSiMAgBMB2JY0wAU0ATi40pBB+0sAAA/u3lwS7m7wL+lwWHWOoMp+mlug+djmyrQcP6Zl5wuGlxAgihjV5SWdOAAAA=',
    people:
      'data:image/webp;base64,UklGRmIAAABXRUJQVlA4IFYAAADQAwCdASoYAA4APu1oqk6ppiQiMAgBMB2JYwC7ABovgVKTmy6/KAAA/uv+fIRdth2USTPL4AQOBaICgeFkJr/JCvCztm71DfVkwYtVxyAgeyCU4IgAAA==',
  };

  const TAB_ORDER = ['discover', 'activities', 'communities', 'people'];

  const PALETTE_THEME_COLOR = {
    'mineral-pine': '#EFECE4',
    'indigo-ochre': '#131B24',
    'sage-carmine': '#E9ECE3',
  };

  const ROUTE_META = {
    discover: {
      title: 'Discover',
      docTitle: 'FORAY — Discover Activities, Clubs, and People in Bengaluru',
      desc: 'Local sessions, hobby clubs, and people across Bengaluru.',
    },
    activities: {
      title: 'Activities',
      docTitle: 'Activities — FORAY Bengaluru',
      desc: 'Browse open pickup games, rides, walks, and workshops happening this week.',
    },
    communities: {
      title: 'Communities',
      docTitle: 'Communities — FORAY Bengaluru',
      desc: 'Join neighborhood clubs and regular hobby crews in Bengaluru.',
    },
    people: {
      title: 'People',
      docTitle: 'People — FORAY Bengaluru',
      desc: 'Meet local members who share your hobbies, pace, and schedule.',
    },
    account: {
      title: 'Account',
      docTitle: 'Account and Verification — FORAY',
      desc: 'Sign in with a one-time code, inspect saved items, and pick a Sanzo Wada palette.',
    },
    404: {
      title: 'Not found',
      docTitle: '404 Page Not Found — FORAY',
      desc: 'This FORAY page does not exist.',
    },
  };

  const SAFE_MENU_DATA = {
    sports: {
      title: 'Sports',
      note: 'Pickup games on turf, court, and track across north and central Bengaluru.',
      items: [
        { label: 'Badminton doubles', route: 'activities', filter: 'Sports' },
        { label: 'Evening 7v7 football', route: 'activities', filter: 'Sports' },
        { label: 'Morning box cricket', route: 'activities', filter: 'Sports' },
      ],
    },
    outdoors: {
      title: 'Outdoors',
      note: 'Early rides, lake loops, and sunrise trails before city traffic starts.',
      items: [
        { label: '30 km dawn ride', route: 'activities', filter: 'Outdoors' },
        { label: 'Lake sunrise walk', route: 'activities', filter: 'Outdoors' },
        { label: 'Trailblazers club', route: 'communities', filter: 'Outdoors' },
      ],
    },
    creative: {
      title: 'Creative',
      note: 'Sketch tables, film photowalks, and acoustic sessions.',
      items: [
        { label: 'Film photowalks', route: 'activities', filter: 'Creative' },
        { label: 'North Bengaluru Shutterbugs', route: 'communities', filter: 'Creative' },
        { label: 'Garden sketch circles', route: 'communities', filter: 'Creative' },
      ],
    },
    tech: {
      title: 'Technology',
      note: 'Weekend build tables, hardware tinkering, and small hack nights.',
      items: [
        { label: 'Open build tables', route: 'activities', filter: 'Tech' },
        { label: 'People shipping projects', route: 'people', filter: 'All' },
      ],
    },
    social: {
      title: 'Reading and games',
      note: 'Quiet reading mornings and long-table strategy games.',
      items: [
        { label: 'Silent reading meetup', route: 'activities', filter: 'Social' },
        { label: 'Strategy board games', route: 'activities', filter: 'Social' },
        { label: 'All clubs', route: 'communities', filter: 'All' },
      ],
    },
  };

  const TAB_SHORTCUTS = {
    discover: [
      { label: 'Open Activities', action: () => navigate('activities') },
      { label: 'Open Communities', action: () => navigate('communities') },
      { label: 'Search everywhere', action: () => openCmd() },
    ],
    activities: [
      { label: 'Show Sports only', action: () => { state.activityFilter = 'Sports'; navigate('activities'); } },
      { label: 'Show Outdoors only', action: () => { state.activityFilter = 'Outdoors'; navigate('activities'); } },
      { label: 'Host a new session', action: () => openSheet('host') },
    ],
    communities: [
      { label: 'Show joined clubs', action: () => { state.clubFilter = 'Joined'; navigate('communities'); } },
      { label: 'View saved items', action: () => openSheet('saved') },
    ],
    people: [
      { label: 'Show following', action: () => { state.peopleFilter = 'Following'; navigate('people'); } },
      { label: 'Open account', action: () => navigate('account') },
    ],
  };

  // Initial authentic Bengaluru data (zero placeholder text)
  const SEED_ACTIVITIES = [
    {
      id: 'act-1',
      title: 'Hebbal Park pickup badminton',
      category: 'Sports',
      day: 'Sat 26 Dec',
      time: '06:30',
      area: 'Hebbal Lake Park',
      distanceKm: 2.4,
      host: 'Karthik Gowda',
      spotsTaken: 6,
      spotsTotal: 8,
      fee: 'Free',
      summary: 'Casual doubles rotation on two outdoor grass courts. Spare nylon shuttles and one extra racket in the bag.',
    },
    {
      id: 'act-2',
      title: 'Yelahanka to Devanahalli 30 km ride',
      category: 'Outdoors',
      day: 'Sun 27 Dec',
      time: '05:45',
      area: 'Yelahanka New Town Gate',
      distanceKm: 4.1,
      host: 'Pranav Rao',
      spotsTaken: 9,
      spotsTotal: 14,
      fee: 'Free',
      summary: 'Steady 22 km/h pace with a filter coffee stop near the airport road. Helmet and front light required.',
    },
    {
      id: 'act-3',
      title: 'Garden table sketch and film walk',
      category: 'Creative',
      day: 'Sun 27 Dec',
      time: '16:30',
      area: 'Indiranagar 12th Main',
      distanceKm: 6.8,
      host: 'Ananya Reddy',
      spotsTaken: 7,
      spotsTotal: 10,
      fee: '₹150',
      summary: 'One hour walking side lanes with 35mm or phone cameras, then an hour sketching at the courtyard cafe. Fee covers one drink.',
    },
    {
      id: 'act-4',
      title: 'Jakkur 7v7 evening football',
      category: 'Sports',
      day: 'Tue 29 Dec',
      time: '19:30',
      area: 'Jakkur Turf Arena',
      distanceKm: 3.7,
      host: 'Vikramaditya S.',
      spotsTaken: 11,
      spotsTotal: 14,
      fee: '₹220',
      summary: 'Friendly turf match split into two 25-minute halves. Bibs provided; bring studs or turf shoes.',
    },
    {
      id: 'act-5',
      title: 'Silent reading morning',
      category: 'Social',
      day: 'Sat 02 Jan',
      time: '09:00',
      area: 'Cubbon Park Bandstand',
      distanceKm: 8.2,
      host: 'Meenakshi K.',
      spotsTaken: 12,
      spotsTotal: 20,
      fee: 'Free',
      summary: 'Bring any book you are reading. Forty-five minutes of quiet reading under the trees, optional chat after.',
    },
    {
      id: 'act-6',
      title: 'Weekend hardware and web build table',
      category: 'Tech',
      day: 'Sun 03 Jan',
      time: '14:00',
      area: 'Sahakara Nagar Co-op',
      distanceKm: 3.2,
      host: 'Siddharth Nair',
      spotsTaken: 5,
      spotsTotal: 12,
      fee: 'Free',
      summary: 'Bring a laptop or microcontroller project and work alongside other builders for three focused hours.',
    },
  ];

  const SEED_COMMUNITIES = [
    {
      id: 'club-1',
      name: 'North Bengaluru Shutterbugs',
      category: 'Creative',
      members: 148,
      cadence: 'Every Sunday morning',
      area: 'Hebbal and Jakkur',
      summary: 'Film and digital photography walks covering lakes, markets, and quiet morning light across north Bengaluru.',
    },
    {
      id: 'club-2',
      name: 'Yelahanka Dawn Peloton',
      category: 'Outdoors',
      members: 94,
      cadence: 'Wed and Sun at 05:45',
      area: 'Yelahanka',
      summary: 'No-drop group road rides from 25 km to 60 km, paced so beginners can learn draft etiquette safely.',
    },
    {
      id: 'club-3',
      name: 'Jakkur Turf Kickers',
      category: 'Sports',
      members: 112,
      cadence: 'Tue and Thu evenings',
      area: 'Jakkur',
      summary: 'Regular 7v7 football and weekend friendlies. Captains rotate weekly to keep teams balanced.',
    },
    {
      id: 'club-4',
      name: 'Sahakara Reading and Strategy Guild',
      category: 'Social',
      members: 68,
      cadence: 'Bi-weekly Saturdays',
      area: 'Sahakara Nagar',
      summary: 'Alternates between quiet reading sessions and long-table strategy games like Catan, Brass, and Cascadia.',
    },
    {
      id: 'club-5',
      name: 'Bengaluru Weekend Builders',
      category: 'Tech',
      members: 127,
      cadence: 'Alternate Sundays',
      area: 'Malleshwaram',
      summary: 'Designers, engineers, and students meeting to finish side projects instead of leaving them in drafts.',
    },
  ];

  const SEED_PEOPLE = [
    { id: 'p-1', name: 'Karthik Gowda', handle: '@karthikg', area: 'Hebbal', hobbies: 'Badminton, Box cricket', pace: 'Early morning', sessions: 19 },
    { id: 'p-2', name: 'Ananya Reddy', handle: '@ananyar', area: 'Indiranagar', hobbies: 'Film photography, Urban sketching', pace: 'Weekends', sessions: 14 },
    { id: 'p-3', name: 'Pranav Rao', handle: '@pranavrao', area: 'Yelahanka', hobbies: 'Road cycling, Trail runs', pace: 'Dawn', sessions: 27 },
    { id: 'p-4', name: 'Meenakshi K.', handle: '@meenakshi', area: 'Sadashivanagar', hobbies: 'Reading, Classical dance', pace: 'Mornings', sessions: 11 },
    { id: 'p-5', name: 'Siddharth Nair', handle: '@sidnair', area: 'Sahakara Nagar', hobbies: 'Web apps, Electronics, Chess', pace: 'Afternoons', sessions: 16 },
    { id: 'p-6', name: 'Kavya Menon', handle: '@kavyam', area: 'Jakkur', hobbies: 'Bouldering, Pour-over coffee', pace: 'Evenings', sessions: 9 },
  ];

  const persisted = loadState();
  const state = {
    route: parseHash(),
    activities: SEED_ACTIVITIES,
    communities: SEED_COMMUNITIES,
    people: SEED_PEOPLE,
    joinedActivities: new Set(persisted.joinedActivities || ['act-1']),
    joinedClubs: new Set(persisted.joinedClubs || ['club-1']),
    following: new Set(persisted.following || ['p-1']),
    saved: new Set(persisted.saved || ['act-3', 'club-2']),
    activityFilter: 'All',
    clubFilter: 'All',
    peopleFilter: 'All',
    palette: persisted.palette || 'mineral-pine',
    simulateError: false,
    loadingSkeleton: false,
    signedInEmail: persisted.signedInEmail || '',
    idempotencyLog: {},
    swrCacheTime: Date.now(),
    detailOpen: null,
    cmdIndex: 0,
    cmdItems: [],
  };

  function loadState() {
    try {
      return JSON.parse(localStorage.getItem('foray_redesign_v1') || '{}');
    } catch {
      return {};
    }
  }

  function persistState() {
    try {
      localStorage.setItem(
        'foray_redesign_v1',
        JSON.stringify({
          joinedActivities: [...state.joinedActivities],
          joinedClubs: [...state.joinedClubs],
          following: [...state.following],
          saved: [...state.saved],
          palette: state.palette,
          signedInEmail: state.signedInEmail,
        })
      );
    } catch {
      // ignore storage errors
    }
  }

  function makeIdempotencyKey(scope, id) {
    if (!state.idempotencyLog[scope + ':' + id]) {
      const rand = Math.random().toString(36).slice(2, 10);
      state.idempotencyLog[scope + ':' + id] = `idem_${scope}_${id}_${rand}`;
    }
    return state.idempotencyLog[scope + ':' + id];
  }

  function parseHash() {
    const raw = (location.hash || '#/discover').replace(/^#\/?/, '').trim();
    if (!raw || raw === 'discover') return 'discover';
    if (['activities', 'communities', 'people', 'account'].includes(raw)) return raw;
    return '404';
  }

  // ── DOM References ───────────────────────────────────────────────────────
  const stage = document.getElementById('tab-stage');
  const topBar = document.getElementById('top-bar');
  const compactTitle = document.getElementById('compact-page-title');
  const dockContainer = document.getElementById('dock-container');
  const growingMenu = document.getElementById('growing-menu');
  const growMenuBtn = document.getElementById('grow-menu-btn');
  const savedCountLabel = document.getElementById('saved-count-label');
  const swrIndicator = document.getElementById('swr-indicator');
  const swrLabel = document.getElementById('swr-label');
  const toastRegion = document.getElementById('toast-region');
  const detailLayer = document.getElementById('detail-layer');
  const detailPanel = document.getElementById('detail-panel');
  const detailBody = document.getElementById('detail-body');
  const cmdOverlay = document.getElementById('cmd-overlay');
  const cmdInput = document.getElementById('cmd-input');
  const cmdResults = document.getElementById('cmd-results');
  const sheetOverlay = document.getElementById('sheet-overlay');
  const sheetPanel = document.getElementById('sheet-panel');
  const sheetTitle = document.getElementById('sheet-title');
  const sheetBody = document.getElementById('sheet-body');
  const tabPopover = document.getElementById('tab-shortcuts-popover');

  // Set dynamic copyright year
  const yrEl = document.getElementById('copyright-year');
  if (yrEl) yrEl.textContent = String(new Date().getFullYear());

  // ── Palette Switcher (Sanzo Wada) ────────────────────────────────────────
  function applyPalette(paletteKey) {
    state.palette = paletteKey;
    document.documentElement.setAttribute('data-palette', paletteKey);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', PALETTE_THEME_COLOR[paletteKey] || '#EFECE4');
    document.querySelectorAll('[data-palette-btn]').forEach((btn) => {
      if (btn.hasAttribute('role')) {
        btn.setAttribute('aria-checked', String(btn.dataset.paletteBtn === paletteKey));
      }
    });
    persistState();
  }

  document.querySelectorAll('[data-palette-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyPalette(btn.dataset.paletteBtn);
      showToast('Palette updated', 'success');
    });
  });

  // ── Toast System (Success, Error, Undo) ──────────────────────────────────
  function showToast(message, kind = 'default', undoFn = null) {
    const el = document.createElement('div');
    el.className = `toast ${kind === 'error' ? 'is-error' : kind === 'success' ? 'is-success' : ''}`;
    const span = document.createElement('span');
    span.textContent = message;
    el.appendChild(span);

    if (typeof undoFn === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toast-undo';
      btn.textContent = 'Undo';
      btn.addEventListener('click', () => {
        undoFn();
        el.remove();
      });
      el.appendChild(btn);
    }

    toastRegion.appendChild(el);
    window.setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'opacity 180ms ease, transform 180ms ease';
      window.setTimeout(() => el.remove(), 190);
    }, undoFn ? 5200 : 3200);
  }

  // ── Stale-While-Revalidate (SWR) Simulation ──────────────────────────────
  function triggerSwrRefresh() {
    if (!swrIndicator || !swrLabel) return;
    swrIndicator.classList.add('is-syncing');
    swrLabel.textContent = 'Refreshing';
    window.setTimeout(() => {
      state.swrCacheTime = Date.now();
      swrIndicator.classList.remove('is-syncing');
      swrLabel.textContent = 'Up to date';
    }, 620);
  }

  // ── Navigation with View Transitions ─────────────────────────────────────
  function navigate(route, { pushHash = true, swipeDir = 0 } = {}) {
    const resolved = ['discover', 'activities', 'communities', 'people', 'account'].includes(route)
      ? route
      : '404';
    state.route = resolved;
    closeDrawer();
    closeGrowingMenu();
    closeTabPopover();
    closeDetail();

    if (pushHash && location.hash !== `#/${resolved === '404' ? 'missing-page' : resolved}`) {
      history.pushState(null, '', `#/${resolved === '404' ? 'missing-page' : resolved}`);
    }

    const meta = ROUTE_META[resolved] || ROUTE_META[404];
    document.title = meta.docTitle;
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta) descMeta.setAttribute('content', meta.desc);
    compactTitle.textContent = meta.title;

    updateActiveNav();
    triggerSwrRefresh();

    const doRender = () => {
      renderCurrentRoute();
      window.scrollTo({ top: 0, behavior: 'auto' });
      if (swipeDir !== 0 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        stage.animate(
          [
            { transform: `translateX(${swipeDir * 44}px)`, opacity: 0.72 },
            { transform: 'translateX(0)', opacity: 1 },
          ],
          { duration: 260, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }
        );
      }
    };

    if (document.startViewTransition && !swipeDir) {
      document.startViewTransition(doRender);
    } else {
      doRender();
    }
  }

  function updateActiveNav() {
    document.querySelectorAll('.dock-tab').forEach((el) => {
      const active = el.dataset.tab === state.route;
      el.classList.toggle('is-active', active);
      if (active) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    });
    document.querySelectorAll('[data-route]').forEach((el) => {
      const active = el.dataset.route === state.route;
      el.classList.toggle('is-active', active);
    });
    if (savedCountLabel) {
      savedCountLabel.textContent = `${state.saved.size} saved`;
    }
  }

  // ── Optimistic Mutations with Undo & Error Rollback ──────────────────────
  function toggleActivityJoin(id) {
    const act = state.activities.find((a) => a.id === id);
    if (!act) return;
    const key = makeIdempotencyKey('rsvp', id);
    const wasJoined = state.joinedActivities.has(id);

    if (wasJoined) state.joinedActivities.delete(id);
    else state.joinedActivities.add(id);
    persistState();
    renderCurrentRoute();
    if (state.detailOpen?.type === 'activity' && state.detailOpen.id === id) renderActivityDetail(id);

    if (state.simulateError) {
      window.setTimeout(() => {
        if (wasJoined) state.joinedActivities.add(id);
        else state.joinedActivities.delete(id);
        persistState();
        renderCurrentRoute();
        if (state.detailOpen?.type === 'activity' && state.detailOpen.id === id) renderActivityDetail(id);
        showToast(`Could not update RSVP. Rolled back (${key.slice(-6)}).`, 'error');
      }, 480);
      return;
    }

    showToast(
      wasJoined ? `Left ${act.title}` : `Spot reserved for ${act.title}`,
      wasJoined ? 'default' : 'success',
      () => {
        if (wasJoined) state.joinedActivities.add(id);
        else state.joinedActivities.delete(id);
        persistState();
        renderCurrentRoute();
        if (state.detailOpen?.type === 'activity' && state.detailOpen.id === id) renderActivityDetail(id);
      }
    );
  }

  function toggleClubJoin(id) {
    const club = state.communities.find((c) => c.id === id);
    if (!club) return;
    const wasJoined = state.joinedClubs.has(id);
    if (wasJoined) state.joinedClubs.delete(id);
    else state.joinedClubs.add(id);
    persistState();
    renderCurrentRoute();
    if (state.detailOpen?.type === 'community' && state.detailOpen.id === id) renderClubDetail(id);

    if (state.simulateError) {
      window.setTimeout(() => {
        if (wasJoined) state.joinedClubs.add(id);
        else state.joinedClubs.delete(id);
        persistState();
        renderCurrentRoute();
        showToast('Network error while updating club membership. Reverted.', 'error');
      }, 450);
      return;
    }

    showToast(
      wasJoined ? `Left ${club.name}` : `Joined ${club.name}`,
      wasJoined ? 'default' : 'success',
      () => {
        if (wasJoined) state.joinedClubs.add(id);
        else state.joinedClubs.delete(id);
        persistState();
        renderCurrentRoute();
      }
    );
  }

  function toggleFollow(id) {
    const p = state.people.find((x) => x.id === id);
    if (!p) return;
    const was = state.following.has(id);
    if (was) state.following.delete(id);
    else state.following.add(id);
    persistState();
    renderCurrentRoute();
    showToast(
      was ? `Unfollowed ${p.name}` : `Following ${p.name}`,
      was ? 'default' : 'success',
      () => {
        if (was) state.following.add(id);
        else state.following.delete(id);
        persistState();
        renderCurrentRoute();
      }
    );
  }

  function toggleSaved(id, label) {
    const was = state.saved.has(id);
    if (was) state.saved.delete(id);
    else state.saved.add(id);
    persistState();
    updateActiveNav();
    renderCurrentRoute();
    if (state.detailOpen?.id === id) {
      if (state.detailOpen.type === 'activity') renderActivityDetail(id);
      if (state.detailOpen.type === 'community') renderClubDetail(id);
    }
    showToast(
      was ? `Removed ${label} from saved` : `Saved ${label}`,
      was ? 'default' : 'success',
      () => {
        if (was) state.saved.add(id);
        else state.saved.delete(id);
        persistState();
        updateActiveNav();
        renderCurrentRoute();
      }
    );
  }

  // ── Route Renderers ──────────────────────────────────────────────────────
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderSkeleton() {
    stage.innerHTML = `
      <div class="page-hero">
        <div style="width:min(360px, 75vw)">
          <div class="skeleton" style="height:64px;width:70%"></div>
          <div class="skeleton" style="height:18px;width:95%;margin-top:14px"></div>
        </div>
      </div>
      <div class="ledger-list" style="padding:18px 0">
        ${[0, 1, 2, 3].map(() => `
          <div class="ledger-row">
            <div class="skeleton" style="height:36px;width:100px"></div>
            <div>
              <div class="skeleton" style="height:28px;width:62%"></div>
              <div class="skeleton" style="height:16px;width:44%;margin-top:8px"></div>
            </div>
            <div class="skeleton" style="height:18px;width:90px"></div>
            <div class="skeleton" style="height:40px;width:110px;border-radius:12px"></div>
          </div>
        `).join('')}
      </div>
    `;
  }

  function renderCurrentRoute() {
    if (state.loadingSkeleton) {
      renderSkeleton();
      return;
    }
    if (state.route === 'discover') renderDiscover();
    else if (state.route === 'activities') renderActivities();
    else if (state.route === 'communities') renderCommunities();
    else if (state.route === 'people') renderPeople();
    else if (state.route === 'account') renderAccount();
    else render404();

    // Hydrate LQIP blur-hash frames smoothly
    stage.querySelectorAll('.lqip-frame img').forEach((img) => {
      const done = () => img.closest('.lqip-frame')?.classList.add('is-loaded');
      if (img.complete && img.naturalWidth > 0) done();
      else img.addEventListener('load', done, { once: true });
    });
  }

  function renderDiscover() {
    const nextUp = state.activities.slice(0, 3);
    stage.innerHTML = `
      <div class="page-hero">
        <div>
          <h1 class="big-title">Discover Bengaluru</h1>
          <p class="hero-sub">Open games, morning rides, reading tables, and neighborhood clubs happening around you.</p>
        </div>
        <div class="hero-actions">
          <button type="button" class="btn-primary" data-action="open-host">Host a session</button>
          <button type="button" class="btn-secondary" data-action="open-cmd">Search <kbd>⌘K</kbd></button>
        </div>
      </div>

      <section class="discover-layout" aria-label="Main discovery sections">
        <div class="discover-lead">
          <button type="button" class="editorial-tile" data-nav="activities">
            <div class="lqip-frame" style="background-image:url('${LQIP.activities}')">
              <img src="./assets/activities.webp" alt="Young adults playing golden-hour pickup badminton in an urban park" width="1280" height="720" decoding="async" />
            </div>
            <div class="tile-meta">
              <h2>Activities</h2>
              <span class="tile-count">${state.activities.length} open this week</span>
            </div>
            <p class="tile-desc">Pickup badminton, dawn cycling loops, evening turf matches, and studio sessions.</p>
          </button>
        </div>

        <div class="discover-stack">
          <button type="button" class="editorial-tile" data-nav="communities">
            <div class="lqip-frame" style="background-image:url('${LQIP.communities}')">
              <img src="./assets/communities.webp" alt="Friends gathered at a dusk garden cafe table sketching and sharing coffee" width="1280" height="720" decoding="async" />
            </div>
            <div class="tile-meta">
              <h2>Communities</h2>
              <span class="tile-count">${state.communities.length} active clubs</span>
            </div>
            <p class="tile-desc">Local crews that meet on a steady weekly rhythm across neighborhoods.</p>
          </button>

          <button type="button" class="editorial-tile" data-nav="people">
            <div class="lqip-frame" style="background-image:url('${LQIP.people}')">
              <img src="./assets/people.webp" alt="Three smiling friends walking down a sunlit tree-lined street with a camera and iced coffee" width="1280" height="720" decoding="async" />
            </div>
            <div class="tile-meta">
              <h2>People</h2>
              <span class="tile-count">${state.people.length} nearby hosts</span>
            </div>
            <p class="tile-desc">Connect with regulars who match your pace and favorite mornings.</p>
          </button>
        </div>
      </section>

      <section class="section-band" aria-labelledby="next-up-heading">
        <div class="band-header">
          <h2 id="next-up-heading">Coming up next</h2>
          <button type="button" class="text-action" data-nav="activities">See all ${state.activities.length} sessions</button>
        </div>
        <div class="ledger-list">
          ${nextUp.map((act) => activityRowHtml(act)).join('')}
        </div>
      </section>
    `;
    bindStageActions();
  }

  function activityRowHtml(act) {
    const joined = state.joinedActivities.has(act.id);
    const saved = state.saved.has(act.id);
    const taken = act.spotsTaken + (joined ? 1 : 0);
    return `
      <article class="ledger-row">
        <div class="ledger-when">
          ${escapeHtml(act.day)}
          <span>${escapeHtml(act.time)} IST</span>
        </div>
        <button type="button" class="ledger-main" data-open-activity="${act.id}">
          <h3 class="ledger-title">${escapeHtml(act.title)}</h3>
          <p class="ledger-sub">${escapeHtml(act.area)} · Hosted by ${escapeHtml(act.host)}</p>
        </button>
        <div class="ledger-meta">
          ${taken}/${act.spotsTotal} spots · ${escapeHtml(act.fee)}
        </div>
        <div class="ledger-actions">
          <button type="button" class="btn-secondary" data-save-id="${act.id}" data-save-label="${escapeHtml(act.title)}" aria-label="${saved ? 'Remove bookmark' : 'Bookmark session'}">
            ${saved ? 'Saved' : 'Save'}
          </button>
          <button type="button" class="${joined ? 'btn-secondary' : 'btn-primary'}" data-join-act="${act.id}">
            ${joined ? 'Going' : 'Reserve'}
          </button>
        </div>
      </article>
    `;
  }

  function renderActivities() {
    const cats = ['All', 'Sports', 'Outdoors', 'Creative', 'Social', 'Tech'];
    const rows = state.activities.filter(
      (a) => state.activityFilter === 'All' || a.category === state.activityFilter
    );
    stage.innerHTML = `
      <div class="page-hero">
        <div>
          <h1 class="big-title">Activities</h1>
          <p class="hero-sub">Tap any session for full details or swipe right from anywhere to return. Every reservation stays protected against double-booking.</p>
        </div>
        <div class="hero-actions">
          <button type="button" class="btn-primary" data-action="open-host">Host a session</button>
        </div>
      </div>

      <div class="filter-strip" role="tablist" aria-label="Filter activities">
        ${cats
          .map(
            (c) =>
              `<button type="button" role="tab" aria-selected="${state.activityFilter === c}" class="filter-tab ${state.activityFilter === c ? 'is-active' : ''}" data-act-filter="${c}">${c}</button>`
          )
          .join('')}
      </div>

      <div class="ledger-list">
        ${
          rows.length
            ? rows.map((act) => activityRowHtml(act)).join('')
            : `<p style="padding:36px 0;color:var(--ink-muted)">No sessions match that filter right now. Host one to start the list.</p>`
        }
      </div>
    `;
    bindStageActions();
  }

  function renderCommunities() {
    const tabs = ['All', 'Joined', 'Sports', 'Outdoors', 'Creative', 'Social', 'Tech'];
    const rows = state.communities.filter((c) => {
      if (state.clubFilter === 'All') return true;
      if (state.clubFilter === 'Joined') return state.joinedClubs.has(c.id);
      return c.category === state.clubFilter;
    });

    stage.innerHTML = `
      <div class="page-hero">
        <div>
          <h1 class="big-title">Communities</h1>
          <p class="hero-sub">Steady weekly clubs where you see the same faces and build a routine.</p>
        </div>
      </div>

      <div class="filter-strip" role="tablist" aria-label="Filter communities">
        ${tabs
          .map(
            (c) =>
              `<button type="button" role="tab" aria-selected="${state.clubFilter === c}" class="filter-tab ${state.clubFilter === c ? 'is-active' : ''}" data-club-filter="${c}">${c}</button>`
          )
          .join('')}
      </div>

      <div class="ledger-list">
        ${
          rows.length
            ? rows
                .map((club) => {
                  const joined = state.joinedClubs.has(club.id);
                  const count = club.members + (joined ? 1 : 0);
                  return `
                    <article class="ledger-row">
                      <div class="ledger-when">
                        ${escapeHtml(club.category)}
                        <span>${escapeHtml(club.area)}</span>
                      </div>
                      <button type="button" class="ledger-main" data-open-club="${club.id}">
                        <h3 class="ledger-title">${escapeHtml(club.name)}</h3>
                        <p class="ledger-sub">${escapeHtml(club.cadence)}</p>
                      </button>
                      <div class="ledger-meta">${count} members</div>
                      <div class="ledger-actions">
                        <button type="button" class="${joined ? 'btn-secondary' : 'btn-primary'}" data-join-club="${club.id}">
                          ${joined ? 'Joined' : 'Join club'}
                        </button>
                      </div>
                    </article>
                  `;
                })
                .join('')
            : `<p style="padding:36px 0;color:var(--ink-muted)">You have not joined a club in this view yet.</p>`
        }
      </div>
    `;
    bindStageActions();
  }

  function renderPeople() {
    const tabs = ['All', 'Following'];
    const rows = state.people.filter((p) =>
      state.peopleFilter === 'Following' ? state.following.has(p.id) : true
    );
    stage.innerHTML = `
      <div class="page-hero">
        <div>
          <h1 class="big-title">People</h1>
          <p class="hero-sub">Regular hosts and hobbyists near your neighborhood.</p>
        </div>
      </div>

      <div class="filter-strip" role="tablist" aria-label="Filter people">
        ${tabs
          .map(
            (t) =>
              `<button type="button" role="tab" aria-selected="${state.peopleFilter === t}" class="filter-tab ${state.peopleFilter === t ? 'is-active' : ''}" data-people-filter="${t}">${t}</button>`
          )
          .join('')}
      </div>

      <div class="people-grid">
        ${rows
          .map((p) => {
            const isFollowing = state.following.has(p.id);
            const initials = p.name
              .split(' ')
              .slice(0, 2)
              .map((w) => w[0])
              .join('');
            return `
              <article class="person-row">
                <span class="monogram" aria-hidden="true">${escapeHtml(initials)}</span>
                <div class="person-info">
                  <h3>${escapeHtml(p.name)}</h3>
                  <p>${escapeHtml(p.hobbies)} · ${escapeHtml(p.area)}</p>
                  <p class="tabular">${p.sessions} sessions hosted · ${escapeHtml(p.pace)}</p>
                </div>
                <button type="button" class="${isFollowing ? 'btn-secondary' : 'btn-primary'}" data-follow-id="${p.id}">
                  ${isFollowing ? 'Following' : 'Follow'}
                </button>
              </article>
            `;
          })
          .join('')}
      </div>
    `;
    bindStageActions();
  }

  function renderAccount() {
    stage.innerHTML = `
      <div class="page-hero">
        <div>
          <h1 class="big-title">Account</h1>
          <p class="hero-sub">Verify with a six-digit one-time code, inspect saved items, and switch Sanzo Wada archival color combinations.</p>
        </div>
      </div>

      <div class="account-grid">
        <div>
          <h2 style="font-family:var(--font-serif);font-weight:400;font-size:32px;margin:0 0 8px">Sign in with one-time code</h2>
          <p style="margin:0 0 18px;color:var(--ink-muted)">Supports SMS/browser autofill (<code>autocomplete="one-time-code"</code>) and pasting all six digits at once.</p>

          <form id="otp-form" class="otp-form" novalidate>
            <label class="field-label" for="otp-email">Email address</label>
            <input
              id="otp-email"
              class="text-input"
              type="email"
              value="${escapeHtml(state.signedInEmail || '')}"
              placeholder="name@example.com"
              autocomplete="email"
              required
            />

            <label class="field-label" for="otp-digit-0">Six-digit code (try 123456)</label>
            <div class="otp-boxes">
              ${[0, 1, 2, 3, 4, 5]
                .map(
                  (i) =>
                    `<input id="otp-digit-${i}" class="otp-digit" type="text" inputmode="numeric" maxlength="${i === 0 ? 6 : 1}" ${i === 0 ? 'autocomplete="one-time-code"' : ''} aria-label="Digit ${i + 1}" />`
                )
                .join('')}
            </div>

            <div style="display:flex;gap:10px;flex-wrap:wrap">
              <button type="submit" class="btn-primary">Verify code</button>
              <button type="button" class="btn-secondary" id="otp-fill-demo">Fill 123456</button>
            </div>
            <p id="otp-msg" class="inline-msg" role="status" aria-live="polite"></p>
          </form>
        </div>

        <div style="display:flex;flex-direction:column;gap:22px">
          <div>
            <h2 style="font-family:var(--font-serif);font-weight:400;font-size:32px;margin:0 0 8px">Archival palettes</h2>
            <p style="margin:0 0 14px;color:var(--ink-muted)">Taken from Sanzo Wada's A Dictionary of Color Combinations.</p>
            <div class="palette-list" role="radiogroup" aria-label="Account palette switcher">
              <button type="button" class="palette-option" data-palette-inline="mineral-pine" role="radio" aria-checked="${state.palette === 'mineral-pine'}">
                <span class="swatches" aria-hidden="true"><i style="background:#EFECE4"></i><i style="background:#1A5350"></i><i style="background:#B83B28"></i></span>
                <span>Comb. 142 · Mineral paper and deep pine</span>
              </button>
              <button type="button" class="palette-option" data-palette-inline="indigo-ochre" role="radio" aria-checked="${state.palette === 'indigo-ochre'}">
                <span class="swatches" aria-hidden="true"><i style="background:#131B24"></i><i style="background:#4E8A8C"></i><i style="background:#D4893B"></i></span>
                <span>Comb. 187 · Indigo night and raw ochre</span>
              </button>
              <button type="button" class="palette-option" data-palette-inline="sage-carmine" role="radio" aria-checked="${state.palette === 'sage-carmine'}">
                <span class="swatches" aria-hidden="true"><i style="background:#E9ECE3"></i><i style="background:#2C5A44"></i><i style="background:#9C2F3A"></i></span>
                <span>Comb. 92 · Sage linen and carmine</span>
              </button>
            </div>
          </div>

          <div style="padding-top:18px;border-top:1px solid var(--rule)">
            <p class="drawer-label" style="margin-bottom:6px">Direct contact</p>
            <div style="display:flex;flex-direction:column;gap:4px">
              <a href="tel:+918041234567" class="contact-link">+91 80 4123 4567</a>
              <a href="mailto:hello@foray.club" class="contact-link">hello@foray.club</a>
            </div>
          </div>
        </div>
      </div>
    `;

    // Bind inline palette buttons
    stage.querySelectorAll('[data-palette-inline]').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyPalette(btn.dataset.paletteInline);
        renderAccount();
        showToast('Palette updated', 'success');
      });
    });

    // Bind OTP autofill / paste / auto-advance
    const digits = [...stage.querySelectorAll('.otp-digit')];
    const fillCode = (raw) => {
      const cleaned = raw.replace(/\D/g, '').slice(0, 6);
      digits.forEach((d, idx) => {
        d.value = cleaned[idx] || '';
      });
      const focusIdx = Math.min(cleaned.length, 5);
      digits[focusIdx]?.focus();
    };

    digits.forEach((input, idx) => {
      input.addEventListener('input', () => {
        const cleaned = input.value.replace(/\D/g, '');
        if (cleaned.length > 1) {
          fillCode(cleaned);
          return;
        }
        input.value = cleaned;
        if (cleaned && idx < 5) digits[idx + 1].focus();
      });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !input.value && idx > 0) {
          digits[idx - 1].focus();
        }
      });
      input.addEventListener('paste', (e) => {
        e.preventDefault();
        const text = (e.clipboardData || window.clipboardData).getData('text');
        fillCode(text);
      });
    });

    document.getElementById('otp-fill-demo')?.addEventListener('click', () => {
      fillCode('123456');
      const emailEl = document.getElementById('otp-email');
      if (emailEl && !emailEl.value) emailEl.value = 'member@foray.club';
    });

    document.getElementById('otp-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = document.getElementById('otp-email').value.trim();
      const code = digits.map((d) => d.value).join('');
      const msg = document.getElementById('otp-msg');

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        msg.className = 'inline-msg is-error';
        msg.textContent = 'Enter a valid email address before verifying.';
        return;
      }
      if (code.length !== 6) {
        msg.className = 'inline-msg is-error';
        msg.textContent = 'Enter all six digits from your message.';
        return;
      }
      state.signedInEmail = email;
      persistState();
      msg.className = 'inline-msg is-success';
      msg.textContent = `Verified for ${email}.`;
      showToast(`Signed in as ${email}`, 'success');
    });
  }

  function render404() {
    stage.innerHTML = `
      <div class="notfound-wrap">
        <p class="notfound-num">404</p>
        <h1 class="notfound-title">This trail ended early</h1>
        <p class="notfound-copy">The page you opened does not exist or has moved. Return to Discover or search for a session directly.</p>
        <div class="hero-actions">
          <button type="button" class="btn-primary" data-nav="discover">Back to Discover</button>
          <button type="button" class="btn-secondary" data-action="open-cmd">Search</button>
        </div>
      </div>
    `;
    bindStageActions();
  }

  function bindStageActions() {
    stage.querySelectorAll('[data-nav]').forEach((el) => {
      el.addEventListener('click', () => navigate(el.dataset.nav));
    });
    stage.querySelectorAll('[data-action="open-cmd"]').forEach((el) => {
      el.addEventListener('click', openCmd);
    });
    stage.querySelectorAll('[data-action="open-host"]').forEach((el) => {
      el.addEventListener('click', () => openSheet('host'));
    });
    stage.querySelectorAll('[data-act-filter]').forEach((el) => {
      el.addEventListener('click', () => {
        state.activityFilter = el.dataset.actFilter;
        renderActivities();
      });
    });
    stage.querySelectorAll('[data-club-filter]').forEach((el) => {
      el.addEventListener('click', () => {
        state.clubFilter = el.dataset.clubFilter;
        renderCommunities();
      });
    });
    stage.querySelectorAll('[data-people-filter]').forEach((el) => {
      el.addEventListener('click', () => {
        state.peopleFilter = el.dataset.peopleFilter;
        renderPeople();
      });
    });
    stage.querySelectorAll('[data-join-act]').forEach((el) => {
      el.addEventListener('click', () => toggleActivityJoin(el.dataset.joinAct));
    });
    stage.querySelectorAll('[data-join-club]').forEach((el) => {
      el.addEventListener('click', () => toggleClubJoin(el.dataset.joinClub));
    });
    stage.querySelectorAll('[data-follow-id]').forEach((el) => {
      el.addEventListener('click', () => toggleFollow(el.dataset.followId));
    });
    stage.querySelectorAll('[data-save-id]').forEach((el) => {
      el.addEventListener('click', () => toggleSaved(el.dataset.saveId, el.dataset.saveLabel));
    });
    stage.querySelectorAll('[data-open-activity]').forEach((el) => {
      el.addEventListener('click', () => openActivityDetail(el.dataset.openActivity));
    });
    stage.querySelectorAll('[data-open-club]').forEach((el) => {
      el.addEventListener('click', () => openClubDetail(el.dataset.openClub));
    });
  }

  // ── Detail View with Swipe Back from Anywhere (Predictive Back!) ─────────
  function openActivityDetail(id) {
    state.detailOpen = { type: 'activity', id };
    renderActivityDetail(id);
    detailLayer.classList.add('is-open');
    detailLayer.setAttribute('aria-hidden', 'false');
    detailPanel.style.transform = '';
    detailPanel.style.transition = '';
  }

  function renderActivityDetail(id) {
    const act = state.activities.find((a) => a.id === id);
    if (!act) return;
    const joined = state.joinedActivities.has(id);
    const saved = state.saved.has(id);
    const taken = act.spotsTaken + (joined ? 1 : 0);
    const idemp = makeIdempotencyKey('rsvp', id);

    detailBody.innerHTML = `
      <h2 id="detail-heading" class="detail-title">${escapeHtml(act.title)}</h2>
      <p style="margin:0;color:var(--ink-muted)">Hosted by ${escapeHtml(act.host)} · ${escapeHtml(act.category)}</p>
      <dl class="detail-facts">
        <div><dt>Date</dt><dd>${escapeHtml(act.day)}</dd></div>
        <div><dt>Start</dt><dd>${escapeHtml(act.time)} IST</dd></div>
        <div><dt>Distance</dt><dd>${act.distanceKm} km</dd></div>
        <div><dt>Spots</dt><dd>${taken}/${act.spotsTotal}</dd></div>
        <div><dt>Fee</dt><dd>${escapeHtml(act.fee)}</dd></div>
        <div><dt>Location</dt><dd>${escapeHtml(act.area)}</dd></div>
      </dl>
      <p style="font-size:16px;line-height:1.65;max-width:60ch">${escapeHtml(act.summary)}</p>
      <div class="hero-actions" style="margin-top:22px">
        <button type="button" class="${joined ? 'btn-secondary' : 'btn-signal'}" id="detail-rsvp-btn">
          ${joined ? 'Cancel RSVP' : 'Reserve a spot'}
        </button>
        <button type="button" class="btn-secondary" id="detail-save-btn">
          ${saved ? 'Saved' : 'Save session'}
        </button>
      </div>
      <p class="idemp-note">Idempotency-Key: ${escapeHtml(idemp)}</p>
    `;
    document.getElementById('detail-rsvp-btn')?.addEventListener('click', () => toggleActivityJoin(id));
    document.getElementById('detail-save-btn')?.addEventListener('click', () => toggleSaved(id, act.title));
  }

  function openClubDetail(id) {
    state.detailOpen = { type: 'community', id };
    renderClubDetail(id);
    detailLayer.classList.add('is-open');
    detailLayer.setAttribute('aria-hidden', 'false');
    detailPanel.style.transform = '';
    detailPanel.style.transition = '';
  }

  function renderClubDetail(id) {
    const club = state.communities.find((c) => c.id === id);
    if (!club) return;
    const joined = state.joinedClubs.has(id);
    const saved = state.saved.has(id);
    const count = club.members + (joined ? 1 : 0);

    detailBody.innerHTML = `
      <h2 id="detail-heading" class="detail-title">${escapeHtml(club.name)}</h2>
      <p style="margin:0;color:var(--ink-muted)">${escapeHtml(club.category)} · ${escapeHtml(club.area)}</p>
      <dl class="detail-facts">
        <div><dt>Members</dt><dd>${count}</dd></div>
        <div><dt>Schedule</dt><dd>${escapeHtml(club.cadence)}</dd></div>
      </dl>
      <p style="font-size:16px;line-height:1.65;max-width:60ch">${escapeHtml(club.summary)}</p>
      <div class="hero-actions" style="margin-top:22px">
        <button type="button" class="${joined ? 'btn-secondary' : 'btn-primary'}" id="detail-club-btn">
          ${joined ? 'Leave club' : 'Join club'}
        </button>
        <button type="button" class="btn-secondary" id="detail-club-save">
          ${saved ? 'Saved' : 'Save club'}
        </button>
      </div>
    `;
    document.getElementById('detail-club-btn')?.addEventListener('click', () => toggleClubJoin(id));
    document.getElementById('detail-club-save')?.addEventListener('click', () => toggleSaved(id, club.name));
  }

  function closeDetail() {
    state.detailOpen = null;
    detailLayer.classList.remove('is-open');
    detailLayer.setAttribute('aria-hidden', 'true');
    detailPanel.style.transform = '';
    detailPanel.style.transition = '';
    document.getElementById('app-shell').style.filter = '';
  }

  document.getElementById('detail-back-btn')?.addEventListener('click', closeDetail);
  document.getElementById('detail-backdrop')?.addEventListener('click', closeDetail);

  // Swipe back from ANYWHERE on detail panel with 1:1 tracking & velocity projection
  let detailDrag = null;
  detailPanel.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a, input, textarea')) return;
    detailDrag = { startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastT: performance.now(), committed: false };
  });
  detailPanel.addEventListener('pointermove', (e) => {
    if (!detailDrag) return;
    const dx = e.clientX - detailDrag.startX;
    const dy = e.clientY - detailDrag.startY;
    if (!detailDrag.committed) {
      if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
      if (Math.abs(dy) > Math.abs(dx)) { detailDrag = null; return; }
      if (dx < 0) return;
      detailDrag.committed = true;
      detailPanel.style.transition = 'none';
    }
    const clamped = Math.max(0, dx);
    detailPanel.style.transform = `translateX(${clamped}px)`;
    detailDrag.vx = (e.clientX - detailDrag.lastX) / Math.max(1, performance.now() - detailDrag.lastT);
    detailDrag.lastX = e.clientX;
    detailDrag.lastT = performance.now();
  });
  const endDetailDrag = (e) => {
    if (!detailDrag || !detailDrag.committed) { detailDrag = null; return; }
    const dx = e.clientX - detailDrag.startX;
    const projected = dx + (detailDrag.vx || 0) * 180;
    detailPanel.style.transition = 'transform 280ms cubic-bezier(0.32, 0.72, 0, 1)';
    if (projected > 140) closeDetail();
    else detailPanel.style.transform = 'translateX(0)';
    detailDrag = null;
  };
  detailPanel.addEventListener('pointerup', endDetailDrag);
  detailPanel.addEventListener('pointercancel', endDetailDrag);

  // ── Swipe Sideways Between Tabs ──────────────────────────────────────────
  let tabDrag = null;
  const mainEl = document.getElementById('main-content');
  mainEl.addEventListener('pointerdown', (e) => {
    if (state.detailOpen || !TAB_ORDER.includes(state.route)) return;
    if (e.target.closest('button, a, input, textarea, [role="tab"], .filter-strip')) return;
    tabDrag = { startX: e.clientX, startY: e.clientY, committed: false };
  });
  mainEl.addEventListener('pointermove', (e) => {
    if (!tabDrag) return;
    const dx = e.clientX - tabDrag.startX;
    const dy = e.clientY - tabDrag.startY;
    if (!tabDrag.committed) {
      if (Math.abs(dx) < 16 && Math.abs(dy) < 16) return;
      if (Math.abs(dy) > Math.abs(dx)) { tabDrag = null; return; }
      tabDrag.committed = true;
    }
    const idx = TAB_ORDER.indexOf(state.route);
    const atEdge = (idx === 0 && dx > 0) || (idx === TAB_ORDER.length - 1 && dx < 0);
    const offset = atEdge ? dx * 0.22 : dx * 0.55; // rubber-banding at ends
    stage.style.transition = 'none';
    stage.style.transform = `translateX(${offset}px)`;
  });
  const endTabDrag = (e) => {
    if (!tabDrag || !tabDrag.committed) { tabDrag = null; return; }
    const dx = e.clientX - tabDrag.startX;
    stage.style.transition = 'transform 220ms cubic-bezier(0.23, 1, 0.32, 1)';
    stage.style.transform = '';
    const idx = TAB_ORDER.indexOf(state.route);
    if (dx < -72 && idx < TAB_ORDER.length - 1) navigate(TAB_ORDER[idx + 1], { swipeDir: 1 });
    else if (dx > 72 && idx > 0) navigate(TAB_ORDER[idx - 1], { swipeDir: -1 });
    tabDrag = null;
  };
  mainEl.addEventListener('pointerup', endTabDrag);
  mainEl.addEventListener('pointercancel', endTabDrag);

  // ── Push Side Drawer ─────────────────────────────────────────────────────
  function openDrawer() {
    document.body.classList.add('drawer-open');
    document.getElementById('push-drawer').setAttribute('aria-hidden', 'false');
    document.getElementById('drawer-open-btn').setAttribute('aria-expanded', 'true');
  }
  function closeDrawer() {
    document.body.classList.remove('drawer-open');
    document.getElementById('push-drawer').setAttribute('aria-hidden', 'true');
    document.getElementById('drawer-open-btn').setAttribute('aria-expanded', 'false');
  }
  document.getElementById('drawer-open-btn')?.addEventListener('click', () => {
    if (document.body.classList.contains('drawer-open')) closeDrawer();
    else openDrawer();
  });
  document.getElementById('drawer-close-btn')?.addEventListener('click', closeDrawer);
  document.getElementById('app-shell')?.addEventListener('click', (e) => {
    if (document.body.classList.contains('drawer-open') && e.target === e.currentTarget) {
      closeDrawer();
    }
  });

  // ── Shrinking Big Title + Shrinking Floating Pill Tab Bar on Scroll ──────
  let lastY = 0;
  window.addEventListener(
    'scroll',
    () => {
      const y = window.scrollY;
      topBar.classList.toggle('is-scrolled', y > 72);
      const heroTitle = stage.querySelector('.big-title');
      if (heroTitle) {
        const ratio = Math.min(1, y / 120);
        heroTitle.style.opacity = String(1 - ratio * 0.65);
        heroTitle.style.transform = `scale(${1 - ratio * 0.14})`;
      }
      if (y > 90 && y > lastY + 4) {
        dockContainer.classList.add('is-shrunk');
      } else if (y < lastY - 4 || y < 50) {
        dockContainer.classList.remove('is-shrunk');
      }
      lastY = y;
    },
    { passive: true }
  );

  // ── Dock Tabs: Icon Tap Animation + Press-and-Hold Shortcuts ─────────────
  let pressTimer = null;
  let didLongPress = false;

  function openTabPopover(tabKey, anchorEl) {
    const items = TAB_SHORTCUTS[tabKey];
    if (!items) return;
    tabPopover.innerHTML = items
      .map(
        (it, idx) =>
          `<button type="button" class="tab-popover-item" role="menuitem" data-pop-idx="${idx}"><span>${escapeHtml(it.label)}</span></button>`
      )
      .join('');
    tabPopover.querySelectorAll('[data-pop-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        items[Number(btn.dataset.popIdx)].action();
        closeTabPopover();
      });
    });
    const dockRect = dockContainer.getBoundingClientRect();
    const tabRect = anchorEl.getBoundingClientRect();
    const left = Math.max(0, Math.min(dockRect.width - 210, tabRect.left - dockRect.left + tabRect.width / 2 - 105));
    tabPopover.style.left = `${left}px`;
    tabPopover.classList.add('is-open');
    tabPopover.setAttribute('aria-hidden', 'false');
  }
  function closeTabPopover() {
    tabPopover.classList.remove('is-open');
    tabPopover.setAttribute('aria-hidden', 'true');
  }

  document.querySelectorAll('.dock-tab').forEach((btn) => {
    const tabKey = btn.dataset.tab;
    btn.addEventListener('pointerdown', () => {
      didLongPress = false;
      pressTimer = window.setTimeout(() => {
        didLongPress = true;
        openTabPopover(tabKey, btn);
      }, 420);
    });
    const clearHold = () => {
      if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
    };
    btn.addEventListener('pointerup', clearHold);
    btn.addEventListener('pointerleave', clearHold);
    btn.addEventListener('pointercancel', clearHold);
    btn.addEventListener('click', () => {
      if (didLongPress) { didLongPress = false; return; }
      btn.classList.remove('is-popping');
      void btn.offsetWidth;
      btn.classList.add('is-popping');
      const curIdx = TAB_ORDER.indexOf(state.route);
      const nextIdx = TAB_ORDER.indexOf(tabKey);
      navigate(tabKey, { swipeDir: nextIdx > curIdx ? 1 : nextIdx < curIdx ? -1 : 0 });
    });
  });

  // ── Growing Menu Tray from Bottom Bar ────────────────────────────────────
  function closeGrowingMenu() {
    growingMenu.classList.remove('is-open');
    growingMenu.setAttribute('aria-hidden', 'true');
    growMenuBtn.setAttribute('aria-expanded', 'false');
  }
  growMenuBtn?.addEventListener('click', () => {
    const open = !growingMenu.classList.contains('is-open');
    closeTabPopover();
    growingMenu.classList.toggle('is-open', open);
    growingMenu.setAttribute('aria-hidden', String(!open));
    growMenuBtn.setAttribute('aria-expanded', String(open));
  });
  document.getElementById('close-growing-menu')?.addEventListener('click', closeGrowingMenu);

  // ── Amazon Safe Triangle on Desktop Explore Submenu ──────────────────────
  const menuAnchor = document.getElementById('explore-menu-anchor');
  const menuTrigger = document.getElementById('explore-menu-trigger');
  const menuPanel = document.getElementById('safe-menu-panel');
  const menuDetail = document.getElementById('safe-menu-detail');
  let activeCat = 'sports';
  let lastMouse = { x: 0, y: 0 };
  let safeTimeout = null;

  function renderSafeDetail(catKey) {
    activeCat = catKey;
    const data = SAFE_MENU_DATA[catKey];
    if (!data || !menuDetail) return;
    document.querySelectorAll('.safe-cat').forEach((el) => {
      el.classList.toggle('is-active', el.dataset.cat === catKey);
    });
    menuDetail.innerHTML = `
      <h4>${escapeHtml(data.title)}</h4>
      <p>${escapeHtml(data.note)}</p>
      <div class="safe-menu-links">
        ${data.items
          .map(
            (it) =>
              `<button type="button" class="safe-menu-item" data-safe-route="${it.route}" data-safe-filter="${it.filter}"><span>${escapeHtml(it.label)}</span></button>`
          )
          .join('')}
      </div>
    `;
    menuDetail.querySelectorAll('[data-safe-route]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.safeRoute === 'activities') state.activityFilter = btn.dataset.safeFilter;
        if (btn.dataset.safeRoute === 'communities') state.clubFilter = btn.dataset.safeFilter;
        menuAnchor.classList.remove('is-open');
        menuTrigger.setAttribute('aria-expanded', 'false');
        menuPanel.setAttribute('aria-hidden', 'true');
        navigate(btn.dataset.safeRoute);
      });
    });
  }

  function pointInTriangle(px, py, ax, ay, bx, by, cx, cy) {
    const sign = (x1, y1, x2, y2, x3, y3) => (x1 - x3) * (y2 - y3) - (x2 - x3) * (y1 - y3);
    const d1 = sign(px, py, ax, ay, bx, by);
    const d2 = sign(px, py, bx, by, cx, cy);
    const d3 = sign(px, py, cx, cy, ax, ay);
    const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
    const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
    return !(hasNeg && hasPos);
  }

  renderSafeDetail('sports');

  if (menuAnchor && menuPanel) {
    let menuCloseTimer = null;
    menuAnchor.addEventListener('mouseenter', () => {
      clearTimeout(menuCloseTimer);
      menuAnchor.classList.add('is-open');
      menuTrigger.setAttribute('aria-expanded', 'true');
      menuPanel.setAttribute('aria-hidden', 'false');
    });
    menuAnchor.addEventListener('mouseleave', () => {
      menuCloseTimer = window.setTimeout(() => {
        menuAnchor.classList.remove('is-open');
        menuTrigger.setAttribute('aria-expanded', 'false');
        menuPanel.setAttribute('aria-hidden', 'true');
      }, 160);
    });
    menuPanel.addEventListener('mousemove', (e) => {
      lastMouse = { x: e.clientX, y: e.clientY };
    });
    document.querySelectorAll('.safe-cat').forEach((catBtn) => {
      catBtn.addEventListener('mouseenter', () => {
        const key = catBtn.dataset.cat;
        const rect = menuDetail.getBoundingClientRect();
        const movingTowardDetail = pointInTriangle(
          lastMouse.x,
          lastMouse.y,
          rect.left - 180,
          lastMouse.y,
          rect.left,
          rect.top,
          rect.left,
          rect.bottom
        );
        clearTimeout(safeTimeout);
        if (movingTowardDetail && key !== activeCat) {
          safeTimeout = window.setTimeout(() => renderSafeDetail(key), 220);
        } else {
          renderSafeDetail(key);
        }
      });
    });
    menuTrigger.addEventListener('click', () => {
      const open = !menuAnchor.classList.contains('is-open');
      menuAnchor.classList.toggle('is-open', open);
      menuTrigger.setAttribute('aria-expanded', String(open));
      menuPanel.setAttribute('aria-hidden', String(!open));
    });
  }

  // ── Command Menu (⌘K / Ctrl+K) ───────────────────────────────────────────
  function buildCmdItems(q) {
    const query = q.trim().toLowerCase();
    const list = [
      { label: 'Discover', kind: 'Page', run: () => navigate('discover') },
      { label: 'Activities', kind: 'Page', run: () => navigate('activities') },
      { label: 'Communities', kind: 'Page', run: () => navigate('communities') },
      { label: 'People', kind: 'Page', run: () => navigate('people') },
      { label: 'Account and OTP sign-in', kind: 'Page', run: () => navigate('account') },
      { label: 'Host a new session', kind: 'Action', run: () => openSheet('host') },
      { label: 'Saved items', kind: 'Action', run: () => openSheet('saved') },
      { label: 'Replay skeleton loaders', kind: 'Preview', run: replaySkeleton },
      { label: 'Preview custom 404 page', kind: 'Page', run: () => navigate('404') },
      { label: 'Keyboard and gesture guide', kind: 'Help', run: () => openSheet('shortcuts') },
      ...state.activities.map((a) => ({
        label: a.title,
        kind: `${a.day} · ${a.area}`,
        run: () => openActivityDetail(a.id),
      })),
      ...state.communities.map((c) => ({
        label: c.name,
        kind: 'Club',
        run: () => openClubDetail(c.id),
      })),
    ];
    return query ? list.filter((it) => `${it.label} ${it.kind}`.toLowerCase().includes(query)) : list;
  }

  function renderCmdResults() {
    state.cmdItems = buildCmdItems(cmdInput.value);
    state.cmdIndex = Math.min(state.cmdIndex, Math.max(0, state.cmdItems.length - 1));
    cmdResults.innerHTML = state.cmdItems.length
      ? state.cmdItems
          .map(
            (it, idx) =>
              `<button type="button" class="cmd-item ${idx === state.cmdIndex ? 'is-selected' : ''}" role="option" data-cmd-idx="${idx}"><span>${escapeHtml(it.label)}</span><small>${escapeHtml(it.kind)}</small></button>`
          )
          .join('')
      : `<p style="padding:20px;color:var(--ink-muted);text-align:center;margin:0">No matching pages or sessions.</p>`;
    cmdResults.querySelectorAll('[data-cmd-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = state.cmdItems[Number(btn.dataset.cmdIdx)];
        closeCmd();
        item?.run();
      });
    });
  }

  function openCmd() {
    closeGrowingMenu();
    closeTabPopover();
    cmdOverlay.classList.add('is-open');
    cmdOverlay.setAttribute('aria-hidden', 'false');
    cmdInput.value = '';
    state.cmdIndex = 0;
    renderCmdResults();
    window.setTimeout(() => cmdInput.focus(), 20);
  }
  function closeCmd() {
    cmdOverlay.classList.remove('is-open');
    cmdOverlay.setAttribute('aria-hidden', 'true');
  }
  document.getElementById('top-cmd-btn')?.addEventListener('click', openCmd);
  document.getElementById('thumb-search-btn')?.addEventListener('click', openCmd);
  document.getElementById('cmd-close-btn')?.addEventListener('click', closeCmd);
  cmdOverlay?.addEventListener('click', (e) => { if (e.target === cmdOverlay) closeCmd(); });
  cmdInput?.addEventListener('input', () => { state.cmdIndex = 0; renderCmdResults(); });
  cmdInput?.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      state.cmdIndex = Math.min(state.cmdItems.length - 1, state.cmdIndex + 1);
      renderCmdResults();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      state.cmdIndex = Math.max(0, state.cmdIndex - 1);
      renderCmdResults();
    } else if (e.key === 'Enter' && state.cmdItems[state.cmdIndex]) {
      e.preventDefault();
      const item = state.cmdItems[state.cmdIndex];
      closeCmd();
      item.run();
    }
  });

  // ── Swipe-to-Dismiss Bottom Sheets ───────────────────────────────────────
  function openSheet(kind) {
    closeGrowingMenu();
    closeDrawer();
    sheetPanel.style.transform = '';
    sheetPanel.style.transition = '';

    if (kind === 'saved') {
      sheetTitle.textContent = 'Saved items';
      const items = [
        ...state.activities.filter((a) => state.saved.has(a.id)).map((a) => ({ label: a.title, sub: `${a.day} · ${a.area}`, open: () => { closeSheet(); openActivityDetail(a.id); } })),
        ...state.communities.filter((c) => state.saved.has(c.id)).map((c) => ({ label: c.name, sub: c.cadence, open: () => { closeSheet(); openClubDetail(c.id); } })),
      ];
      sheetBody.innerHTML = items.length
        ? items.map((it, i) => `<button type="button" class="ledger-main" style="padding:12px 0;border-bottom:1px solid var(--rule);width:100%" data-saved-open="${i}"><strong>${escapeHtml(it.label)}</strong><p class="ledger-sub">${escapeHtml(it.sub)}</p></button>`).join('')
        : `<p style="color:var(--ink-muted)">Nothing saved yet. Tap Save on any activity or club.</p>`;
      sheetBody.querySelectorAll('[data-saved-open]').forEach((el) => {
        el.addEventListener('click', () => items[Number(el.dataset.savedOpen)].open());
      });
    } else if (kind === 'host') {
      sheetTitle.textContent = 'Host a session';
      sheetBody.innerHTML = `
        <form id="host-form" class="otp-form" style="max-width:none">
          <label class="field-label" for="h-title">Session title</label>
          <input id="h-title" class="text-input" type="text" placeholder="Morning run at Sankey Tank" required />
          <label class="field-label" for="h-area">Neighborhood or venue</label>
          <input id="h-area" class="text-input" type="text" placeholder="Sadashivanagar" required />
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
            <div>
              <label class="field-label" for="h-day">Day</label>
              <input id="h-day" class="text-input" type="text" value="Sat 09 Jan" />
            </div>
            <div>
              <label class="field-label" for="h-time">Start time</label>
              <input id="h-time" class="text-input" type="text" value="06:30" />
            </div>
          </div>
          <p id="host-msg" class="inline-msg"></p>
          <button type="submit" class="btn-primary">Publish session</button>
        </form>
      `;
      document.getElementById('host-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = document.getElementById('h-title').value.trim();
        const area = document.getElementById('h-area').value.trim();
        const msg = document.getElementById('host-msg');
        if (title.length < 4 || area.length < 2) {
          msg.className = 'inline-msg is-error';
          msg.textContent = 'Add both a clear session title and neighborhood.';
          return;
        }
        const newId = `act-${Date.now()}`;
        state.activities.unshift({
          id: newId,
          title,
          category: 'Sports',
          day: document.getElementById('h-day').value.trim() || 'Sat 09 Jan',
          time: document.getElementById('h-time').value.trim() || '06:30',
          area,
          distanceKm: 1.5,
          host: 'You',
          spotsTaken: 1,
          spotsTotal: 12,
          fee: 'Free',
          summary: 'Newly published session ready for neighbors to join.',
        });
        state.joinedActivities.add(newId);
        persistState();
        closeSheet();
        navigate('activities');
        showToast(`Published "${title}"`, 'success');
      });
    } else if (kind === 'shortcuts') {
      sheetTitle.textContent = 'Navigation and gestures';
      sheetBody.innerHTML = `
        <table class="gesture-table">
          <tr><td>1. Shrinking tab bar</td><td>Scroll down on any page and watch the bottom pill compact.</td></tr>
          <tr><td>2. Floating pill tab bar</td><td>Anchored in the thumb zone with safe-area insets.</td></tr>
          <tr><td>3. Growing bottom menu</td><td>Tap + in the floating dock to morph the tray upward.</td></tr>
          <tr><td>4. Swipe between tabs</td><td>Drag left or right on main content (or press ← / →).</td></tr>
          <tr><td>5. Animated tab icons</td><td>Each custom SVG icon plays a spring tap animation.</td></tr>
          <tr><td>6. Thumb-zone search</td><td>Bottom search icon opens the ⌘K command menu.</td></tr>
          <tr><td>7. Push side drawer</td><td>Menu icon slides the entire screen over to reveal links.</td></tr>
          <tr><td>8. Press-and-hold tab</td><td>Hold any dock tab for 420ms to open quick shortcuts.</td></tr>
          <tr><td>9. Shrinking big title</td><td>Scroll down to collapse the display title into the top bar.</td></tr>
          <tr><td>10. Swipe back anywhere</td><td>Open any activity or club, then drag right from anywhere.</td></tr>
        </table>
      `;
    } else {
      const titles = {
        guidelines: 'Community rules',
        privacy: 'Privacy policy',
        terms: 'Terms of use',
      };
      const copy = {
        guidelines: 'Show up on time, cancel at least two hours early if plans change, and treat every host and venue with respect.',
        privacy: 'FORAY stores only the profile details you submit. Contact details remain hidden from public listings until you join a session.',
        terms: 'Participation in outdoor and sports sessions is voluntary. Check host notes for gear, pace, and safety requirements.',
      };
      sheetTitle.textContent = titles[kind] || 'Information';
      sheetBody.innerHTML = `
        <p style="margin:0;line-height:1.65">${copy[kind] || ''}</p>
        <div style="padding-top:12px;border-top:1px solid var(--rule);display:flex;flex-direction:column;gap:4px">
          <a href="tel:+918041234567" class="contact-link">+91 80 4123 4567</a>
          <a href="mailto:hello@foray.club" class="contact-link">hello@foray.club</a>
        </div>
      `;
    }

    sheetOverlay.classList.add('is-open');
    sheetOverlay.setAttribute('aria-hidden', 'false');
  }

  function closeSheet() {
    sheetOverlay.classList.remove('is-open');
    sheetOverlay.setAttribute('aria-hidden', 'true');
    sheetPanel.style.transform = '';
    sheetPanel.style.transition = '';
  }

  document.getElementById('sheet-close-btn')?.addEventListener('click', closeSheet);
  document.getElementById('sheet-backdrop')?.addEventListener('click', closeSheet);

  // Real drag-down swipe-to-dismiss on bottom sheet grabber
  const grabber = document.getElementById('sheet-grabber');
  let sheetDrag = null;
  grabber?.addEventListener('pointerdown', (e) => {
    sheetDrag = { startY: e.clientY };
    sheetPanel.style.transition = 'none';
    grabber.setPointerCapture(e.pointerId);
  });
  grabber?.addEventListener('pointermove', (e) => {
    if (!sheetDrag) return;
    const dy = e.clientY - sheetDrag.startY;
    const y = dy < 0 ? dy * 0.16 : dy; // subtle upward rubber-band
    sheetPanel.style.transform = `translate(-50%, ${y}px)`;
  });
  grabber?.addEventListener('pointerup', (e) => {
    if (!sheetDrag) return;
    const dy = e.clientY - sheetDrag.startY;
    sheetPanel.style.transition = 'transform 260ms cubic-bezier(0.32, 0.72, 0, 1)';
    if (dy > 90) closeSheet();
    else sheetPanel.style.transform = 'translate(-50%, 0)';
    sheetDrag = null;
  });

  // ── Preview controls ─────────────────────────────────────────────────────
  function replaySkeleton() {
    closeDrawer();
    state.loadingSkeleton = true;
    renderCurrentRoute();
    window.setTimeout(() => {
      state.loadingSkeleton = false;
      renderCurrentRoute();
      showToast('Loaded fresh content', 'success');
    }, 900);
  }
  document.getElementById('btn-test-skeleton')?.addEventListener('click', replaySkeleton);
  document.getElementById('btn-toggle-error-sim')?.addEventListener('click', () => {
    state.simulateError = !state.simulateError;
    document.getElementById('error-sim-state').textContent = state.simulateError ? 'On' : 'Off';
    showToast(
      state.simulateError
        ? 'Error simulation on. Next join or RSVP will roll back.'
        : 'Error simulation off.',
      state.simulateError ? 'error' : 'default'
    );
  });
  document.getElementById('btn-open-shortcuts')?.addEventListener('click', () => openSheet('shortcuts'));

  // Bind global links & sheet triggers
  document.querySelectorAll('a[data-route], button[data-route-jump]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      navigate(el.dataset.route || el.dataset.routeJump);
    });
  });
  document.querySelectorAll('[data-open-sheet]').forEach((el) => {
    el.addEventListener('click', () => openSheet(el.dataset.openSheet));
  });

  // Keyboard shortcuts (⌘K, Esc, G+letter, ←/→ tab switching)
  let gPending = false;
  window.addEventListener('keydown', (e) => {
    const inInput = ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName);
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (cmdOverlay.classList.contains('is-open')) closeCmd();
      else openCmd();
      return;
    }
    if (e.key === 'Escape') {
      closeCmd();
      closeSheet();
      closeDetail();
      closeDrawer();
      closeGrowingMenu();
      closeTabPopover();
      return;
    }
    if (inInput) return;

    if (e.key === '/') { e.preventDefault(); openCmd(); return; }
    if (e.key.toLowerCase() === 'g') {
      gPending = true;
      window.setTimeout(() => { gPending = false; }, 900);
      return;
    }
    if (gPending) {
      gPending = false;
      const map = { d: 'discover', a: 'activities', c: 'communities', p: 'people', u: 'account' };
      if (map[e.key.toLowerCase()]) navigate(map[e.key.toLowerCase()]);
      return;
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const idx = TAB_ORDER.indexOf(state.route);
      if (idx === -1) return;
      if (e.key === 'ArrowRight' && idx < TAB_ORDER.length - 1) navigate(TAB_ORDER[idx + 1], { swipeDir: 1 });
      if (e.key === 'ArrowLeft' && idx > 0) navigate(TAB_ORDER[idx - 1], { swipeDir: -1 });
    }
  });

  window.addEventListener('hashchange', () => {
    navigate(parseHash(), { pushHash: false });
  });

  // ── Init ─────────────────────────────────────────────────────────────────
  applyPalette(state.palette);
  navigate(state.route, { pushHash: false });
})();
