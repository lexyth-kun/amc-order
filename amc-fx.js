// Shared by AMC, Order, Mail and S&K. Load synchronously in <head>, before CSS.
(() => {
  'use strict';
  if (window.AMCSeasonal) return;
  const root = document.documentElement;
  const cookie = 'amc_seasonal_fx';
  const key = 'amc_seasonal_fx_v1';
  const shared = /(^|\.)amc\.web\.id$/i.test(location.hostname);
  const query = new URLSearchParams(location.search);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const valid = value => value === 'on' || value === 'off';
  const preview = query.get('season') === 'none' ? 'off'
    : valid(query.get('fx')) ? query.get('fx')
    : query.get('seasonal') === '0' ? 'off' : query.get('seasonal') === '1' ? 'on' : null;

  function resolve() {
    try {
      const value = document.cookie.match(/(?:^|;\s*)amc_seasonal_fx=(on|off)(?:;|$)/)?.[1];
      if (value) return value;
    } catch {}
    try {
      const value = localStorage.getItem(key);
      if (valid(value)) return value;
    } catch {}
    return motion.matches || navigator.connection?.saveData || navigator.deviceMemory <= 2 ? 'off' : 'on';
  }
  let enabled = (preview || resolve()) === 'on';
  root.dataset.amcSeasonalFx = enabled ? 'on' : 'off';
  let season = 'none';
  let renderer;
  const icons = {
    christmas: 'M12 2v20 M9 4l3 3 3-3 M9 20l3-3 3 3 M3.34 7l17.32 10 M3.6 10.6l4.1-1.1-1.1-4.1 M17.4 18.6l-1.1-4.1 4.1-1.1 M3.34 17L20.66 7 M3.6 13.4l4.1 1.1-1.1 4.1 M17.4 5.4l-1.1 4.1 4.1 1.1',
    ramadhan: 'M20.7 14a9.5 9.5 0 0 1-10.8-11A9.5 9.5 0 1 0 20.7 14Z M17 2v7 M13.5 5.5h7',
    none: 'M10 4c1.2 6.8 2.2 7.8 9 9-6.8 1.2-7.8 2.2-9 9-1.2-6.8-2.2-7.8-9-9 6.8-1.2 7.8-2.2 9-9Z M19 2v6 M16 5h6'
  };
  function syncButtons() {
    const label = season === 'none' ? 'Efek animasi' : 'Efek musiman';
    for (const button of document.querySelectorAll('[data-amc-fx]')) {
      button.setAttribute('role', 'switch');
      button.setAttribute('aria-checked', String(enabled));
      button.setAttribute('aria-label', label);
      button.title = label + (enabled ? ' aktif. Matikan agar lebih ringan' : ' mati. Klik untuk aktifkan');
      const icon = '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
        icons[season] + '"/>' + (enabled ? '' : '<path class="fx-cut" d="M3 3l18 18"/><path d="M3 3l18 18"/>') + '</svg>';
      button.innerHTML = button.dataset.amcFx === 'row'
        ? '<span class="sidebar-theme-copy"><span class="sidebar-theme-title">' + label +
          '</span><span class="sidebar-theme-sub">' + (enabled ? 'Aktif' : 'Mati · Hemat animasi') + '</span></span>' + icon
        : icon;
    }
  }
  function apply(next, force = false) {
    if (!force && enabled === next) return;
    enabled = next;
    root.dataset.amcSeasonalFx = enabled ? 'on' : 'off';
    renderer?.(enabled ? season : 'none');
    syncButtons();
    window.dispatchEvent(new CustomEvent('amc:seasonal-change', {
      detail: {enabled, season: enabled ? season : 'none'}
    }));
  }
  function setEnabled(next) {
    const value = next ? 'on' : 'off';
    // URL previews last only for this page, even when testing the switch.
    if (!preview) {
      try {
        document.cookie = cookie + '=' + value + '; Path=/; Max-Age=31536000; SameSite=Lax' +
          (shared ? '; Domain=.amc.web.id' : '') + (location.protocol === 'https:' ? '; Secure' : '');
      } catch {}
      try { localStorage.setItem(key, value); } catch {}
    }
    apply(Boolean(next));
    return enabled;
  }
  function setSeason(name) {
    season = Object.hasOwn(icons, name) ? name : 'none';
    apply(enabled, true);
  }
  window.AMCSeasonal = {
    isEnabled: () => enabled,
    setEnabled,
    toggle: () => setEnabled(!enabled),
    getSeason: () => enabled ? season : 'none',
    setSeason,
    destroy: () => apply(false),
    syncButtons,
    attach(name, render) {
      renderer = render;
      setSeason(name);
    }
  };
  document.addEventListener('click', event => {
    if (event.target.closest?.('[data-amc-fx]')) window.AMCSeasonal.toggle();
  });
  document.addEventListener('DOMContentLoaded', syncButtons, {once: true});

  // No polling. Re-read the domain cookie on return from another origin or bfcache.
  function refresh() {
    if (!preview) apply(resolve() === 'on');
  }
  window.addEventListener('pageshow', refresh);
  window.addEventListener('focus', refresh);
  window.addEventListener('storage', event => { if (event.key === key) refresh(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  motion.addEventListener?.('change', refresh);
  navigator.connection?.addEventListener?.('change', refresh);
  window.cookieStore?.addEventListener('change', event => {
    if ([...event.changed, ...event.deleted].some(item => item.name === cookie)) refresh();
  });
})();
