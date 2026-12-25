(function () {
  'use strict';

  const root = document.getElementById('amcEcosystemStats');
  if (!root) return;

  const URL_STATS = (window.AMC_HOSTS?.api || 'https://api.amc.web.id') + '/api/public/stats';
  const CACHE_KEY = 'amc_ecosystem_stats_v1';
  const TTL = 60000;
  const TIMEOUT = 10000;
  // The API may serve an older snapshot while it recounts. Do not call that live.
  const LIVE_AGE = 30 * 60000;
  const EMPTY = '–';
  const CHANNELS = ['website', 'telegram', 'whatsapp', 'manual_legacy'];
  const FIELDS = ['users', 'orders_sold', 'revenue_rp'];

  const live = root.querySelector('.eco-live');
  const status = root.querySelector('.eco-status-text');
  const retry = root.querySelector('.eco-retry');
  const toggle = root.querySelector('.eco-toggle');
  const cells = Array.from(root.querySelectorAll('[data-eco]'));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const number = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
  const clock = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Jakarta'
  });

  let shown = {};
  let current = null;
  let fetchedAt = 0;
  let attemptedAt = 0;
  let loading = false;
  let visible = false;
  let frame = 0;

  const count = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);

  // Flat map such as { 'totals.users': 12 }. Null means the payload is unusable.
  function normalize(data) {
    if (!data || typeof data !== 'object' || !data.totals) return null;
    const values = {};
    for (const field of FIELDS) {
      const total = count(data.totals[field]);
      if (total === null) return null;
      values['totals.' + field] = total;
      for (const name of CHANNELS) {
        values[name + '.' + field] = count(((data.channels || {})[name] || {})[field]);
      }
    }
    // The API sends Unix seconds.
    const updated = count(data.updated_at);
    return { values, updatedAt: updated ? updated * 1000 : 0 };
  }

  function format(key, value) {
    if (value === null || value === undefined) return EMPTY;
    return (key.endsWith('revenue_rp') ? 'Rp\u00a0' : '') + number.format(value);
  }

  function still() {
    return reduceMotion.matches || document.documentElement.dataset.amcSeasonalFx === 'off';
  }

  function paint(values) {
    cancelAnimationFrame(frame);
    const from = shown;
    const start = performance.now();
    const duration = still() ? 0 : 900;
    const step = (time) => {
      const t = duration ? Math.min(1, Math.max(0, (time - start) / duration)) : 1;
      const eased = 1 - Math.pow(1 - t, 3);
      const next = {};
      for (const cell of cells) {
        const key = cell.dataset.eco;
        const to = values[key];
        next[key] = to === null || to === undefined
          ? null
          : t === 1 ? to : Math.round((from[key] || 0) + (to - (from[key] || 0)) * eased);
        cell.textContent = format(key, next[key]);
      }
      shown = next;
      if (t < 1) frame = requestAnimationFrame(step);
    };
    step(start);
  }

  function showStats(stats) {
    current = stats;
    root.dataset.state = 'ready';
    root.setAttribute('aria-busy', 'false');
    retry.hidden = true;
    paint(stats.values);
    showStatus(true);
  }

  function showStatus(fresh) {
    live.hidden = !fresh || !current.updatedAt || Date.now() - current.updatedAt > LIVE_AGE;
    const at = current && current.updatedAt ? clock.format(current.updatedAt) + ' WIB' : '';
    status.textContent = fresh
      ? (at ? 'Diperbarui ' + at : '')
      : (at ? 'Data terakhir ' + at : 'Data terakhir yang tersimpan');
  }

  function showFailure() {
    if (current) return showStatus(false);
    root.dataset.state = 'error';
    root.setAttribute('aria-busy', 'false');
    live.hidden = true;
    for (const cell of cells) cell.textContent = EMPTY;
    status.textContent = 'Statistik belum bisa dimuat';
    retry.hidden = false;
  }

  function readCache() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(CACHE_KEY));
      const stats = saved && normalize(saved.data);
      const age = saved ? Date.now() - saved.at : -1;
      if (!stats || !(age >= 0)) return;
      if (age < TTL) {
        fetchedAt = saved.at;
        showStats(stats);
      } else {
        showStats(stats);
        showStatus(false);
      }
    } catch (_) {}
  }

  async function load() {
    if (loading) return;
    loading = true;
    attemptedAt = Date.now();
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), TIMEOUT);
    try {
      const response = await fetch(URL_STATS, { credentials: 'omit', signal: abort.signal });
      const data = response.ok ? await response.json() : null;
      const stats = normalize(data);
      if (!stats) throw new Error('stats_unavailable');
      fetchedAt = Date.now();
      try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: fetchedAt, data })); } catch (_) {}
      showStats(stats);
    } catch (_) {
      showFailure();
    } finally {
      clearTimeout(timer);
      loading = false;
    }
  }

  function refresh() {
    if (!visible || document.hidden) return;
    if (Date.now() - Math.max(fetchedAt, attemptedAt) >= TTL) load();
  }

  toggle.addEventListener('click', () => {
    toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true'));
  });
  retry.addEventListener('click', () => {
    root.dataset.state = 'loading';
    root.setAttribute('aria-busy', 'true');
    status.textContent = 'Memuat data';
    retry.hidden = true;
    load();
  });

  // The dashboard is hidden while another tab is open, so this also pauses polling there.
  let started = false;
  const onVisible = (entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible && !started) {
      started = true;
      readCache();
    }
    refresh();
  };
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(onVisible, { rootMargin: '120px' }).observe(root);
  } else {
    onVisible([{ isIntersecting: true }]);
  }
  document.addEventListener('visibilitychange', refresh);
  setInterval(refresh, TTL);
})();
