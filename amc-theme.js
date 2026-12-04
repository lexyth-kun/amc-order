/* AMC Order — theme switch + unified silky blob motion */
(function () {
  'use strict';
  if (window.__amcThemeInit) return;
  window.__amcThemeInit = true;
  var KEY = 'amc_order_theme';
  var root = document.documentElement;
  var reduceMotionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function isReducedMotion() { return Boolean(reduceMotionQuery && reduceMotionQuery.matches); }

  /* ---------------- Theme ---------------- */
  function isDark() { return root.getAttribute('data-theme') === 'dark'; }

  function syncUi() {
    var dark = isDark();
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#0b1220' : '#38bdf8');
    var sw = document.querySelectorAll('.amc-theme-switch');
    for (var i = 0; i < sw.length; i++) {
      sw[i].setAttribute('aria-checked', dark ? 'true' : 'false');
      sw[i].setAttribute('aria-label', dark ? 'Mode terang' : 'Mode gelap');
      sw[i].setAttribute('title', dark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap');
      sw[i].classList.toggle('is-asleep', dark);
    }
  }

  function spawnSwitchSparkles(targetEl) {
    if (!targetEl || isReducedMotion()) return;
    var rect = targetEl.getBoundingClientRect();
    if (!rect.width && !rect.height) return;
    var count = 5;
    var cx = rect.left + rect.width / 2;
    var cy = rect.top + rect.height / 2;
    var burst = document.createElement('div');
    burst.className = 'amc-sparkle-burst is-sky';
    burst.style.left = Math.round(cx) + 'px';
    burst.style.top = Math.round(cy) + 'px';
    var halfW = Math.min(rect.width * 0.42, 46);
    var halfH = Math.min(rect.height * 0.42, 22);
    for (var i = 0; i < count; i++) {
      var star = document.createElement('i');
      var angle = (Math.PI * 2 * i) / count - Math.PI / 2 + (i % 2 === 0 ? 0.18 : -0.18);
      var dist = 14 + (i % 3) * 6;
      var ox = Math.cos(angle) * (halfW * 0.55);
      var oy = Math.sin(angle) * (halfH * 0.55);
      var tx = Math.cos(angle) * (halfW * 0.55 + dist);
      var ty = Math.sin(angle) * (halfH * 0.55 + dist) - 3;
      star.style.setProperty('--ox', ox.toFixed(1) + 'px');
      star.style.setProperty('--oy', oy.toFixed(1) + 'px');
      star.style.setProperty('--tx', tx.toFixed(1) + 'px');
      star.style.setProperty('--ty', ty.toFixed(1) + 'px');
      star.style.setProperty('--sdelay', (i * 32) + 'ms');
      star.style.setProperty('--ssize', (i % 2 === 0 ? 8 : 6) + 'px');
      burst.appendChild(star);
    }
    document.body.appendChild(burst);
    window.requestAnimationFrame(function () {
      window.setTimeout(function () { burst.remove(); }, 760);
    });
  }

  function triggerBlobRoll(btn) {
    if (!btn) return;
    btn.classList.add('is-rolling');
    window.clearTimeout(btn.__amcRollT);
    var ball = btn.querySelector('.blob-ball');
    if (ball && btn.__amcRollEnd) {
      ball.removeEventListener('animationend', btn.__amcRollEnd);
    }
    var finish = function () {
      btn.classList.remove('is-rolling');
      window.clearTimeout(btn.__amcRollT);
      if (ball && btn.__amcRollEnd) {
        ball.removeEventListener('animationend', btn.__amcRollEnd);
        btn.__amcRollEnd = null;
      }
    };
    if (ball) {
      btn.__amcRollEnd = function (ev) {
        if (ev.animationName === 'blob-squash') finish();
      };
      ball.addEventListener('animationend', btn.__amcRollEnd);
    }
    window.requestAnimationFrame(function () {
      btn.__amcRollT = window.setTimeout(finish, 760);
    });
  }

  function setTheme(dark, btn) {
    if (btn && btn.classList.contains('is-rolling')) {
      btn.classList.remove('is-rolling');
      void btn.offsetWidth;
    }
    root.setAttribute('data-theme-switching', '1');
    if (dark) root.setAttribute('data-theme', 'dark');
    else root.removeAttribute('data-theme');
    try { localStorage.setItem(KEY, dark ? 'dark' : 'light'); } catch (e) { /* storage blocked */ }
    if (btn) {
      triggerBlobRoll(btn);
      spawnSwitchSparkles(btn);
    }
    syncUi();
    void root.offsetHeight;
    window.requestAnimationFrame(function () {
      root.removeAttribute('data-theme-switching');
    });
  }

  function onSwitchClick(e) {
    setTheme(!isDark(), e.currentTarget);
  }

  /* ---------------- Single Sleepy Blob switch cleanly anchored to active bar ---------------- */
  var SWITCH_HTML =
    '<button type="button" class="amc-theme-switch blob-toggle interactable" role="switch" aria-checked="false" ' +
    'aria-label="Mode gelap" title="Ganti ke mode gelap">' +
    '<span class="blob-track" aria-hidden="true">' +
      '<span class="blob-sky-glow"></span>' +
      '<span class="blob-stars"><i></i><i></i><i></i><i></i><i></i><i></i></span>' +
      '<span class="blob-sparkles"><i></i><i></i><i></i></span>' +
    '</span>' +
    '<span class="blob-ball" aria-hidden="true">' +
      '<span class="blob-arm is-left"></span>' +
      '<span class="blob-arm is-right"></span>' +
      '<span class="blob-face">' +
        '<span class="blob-eye is-left"></span>' +
        '<span class="blob-eye is-right"></span>' +
        '<span class="blob-mouth"></span>' +
        '<span class="blob-cheek is-left"></span>' +
        '<span class="blob-cheek is-right"></span>' +
      '</span>' +
    '</span>' +
    '<span class="blob-zzz" aria-hidden="true"><i>z</i><i>z</i><i>Z</i></span>' +
    '</button>';

  /* Priority order: mobile header -> desktop dashboard top bar -> desktop sidebar brand (fallback on non-dashboard desktop pages) */
  var HOST_PRIORITY = [
    'header .header-actions',
    '.desktop-dashboard-top > .desktop-dashboard-actions',
    '.desktop-sidebar-brand'
  ];

  function dedupeSwitches() {
    var all = document.querySelectorAll('.amc-theme-switch');
    for (var i = 1; i < all.length; i++) all[i].remove();
  }

  function isVisibleBox(el) {
    if (!el || !el.isConnected) return false;
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function pickSwitchHost() {
    for (var i = 0; i < HOST_PRIORITY.length; i++) {
      var el = document.querySelector(HOST_PRIORITY[i]);
      if (isVisibleBox(el)) return { el: el, selector: HOST_PRIORITY[i] };
    }
    return null;
  }

  function injectSwitches() {
    dedupeSwitches();
    var sw = document.querySelector('.amc-theme-switch');
    if (!sw) {
      var tmp = document.createElement('div');
      tmp.innerHTML = SWITCH_HTML;
      sw = tmp.firstChild;
    }
    var picked = pickSwitchHost();
    if (!picked) return;
    var isSidebar = picked.selector === '.desktop-sidebar-brand';
    sw.classList.toggle('is-compact', isSidebar);
    sw.classList.toggle('is-sm', isSidebar);
    sw.classList.toggle('is-asleep', isDark());
    if (sw.parentNode !== picked.el) {
      if (isSidebar) picked.el.appendChild(sw);
      else picked.el.insertBefore(sw, picked.el.firstChild);
    }
  }

  function bindSwitches() {
    injectSwitches();
    var sw = document.querySelectorAll('.amc-theme-switch');
    for (var i = 0; i < sw.length; i++) {
      if (sw[i].__amcBound) continue;
      sw[i].__amcBound = true;
      sw[i].addEventListener('click', onSwitchClick);
    }
    syncUi();
  }

  window.addEventListener('resize', injectSwitches);

  window.addEventListener('storage', function (e) {
    if (e.key === KEY) {
      if (e.newValue === 'dark') root.setAttribute('data-theme', 'dark');
      else root.removeAttribute('data-theme');
      syncUi();
    }
  });

  /* ---------------- Unified Silky Blob Buttons ---------------- */
  var BLOB_SEL = [
    '.header-icon-btn', '.owner-login-icon', '.install-app-btn',
    '.cat-tab', '.page-tab', '.desktop-nav-btn', '.owner-tool-tab',
    '.amc-studio-pill', '.amc-muse-chip', '.quick-amount', '.amc-arcade-tab', '.user-filter-pill',
    '.order-type-pill', '.order-pay-pill', '.warranty-filter-btn', '.amc-auth-tab',
    '.amc-auth-submit-btn', '.deposit-tab-btn', '.mobile-order-choice-btn', '.amc-notif-scope-pill',
    '.amc-chime-pill', '.amc-crisp-nav-btn', '.amc-crisp-icon-btn',
    '.amc-auth-back-btn', '.amc-auth-gmail-secondary-btn', '.amc-member-gmail-btn',
    '.amc-member-secondary-btn', '.desktop-logout-btn', '.desktop-primary-btn', '.desktop-soft-btn',
    '.desktop-dashboard-actions button', '[class*="amc-member-"][class*="btn"]',
    '.amc-receipt-reprint-btn', '.amc-receipt-copy-btn',
    '#invoicePane button', '#invoicePane a',
    '#customAlertModal button', '#customConfirmModal button',
    '#paymentModal button', '#userOrderDetailModal button',
    '#interactiveGuideModal button', '#flashSaleLoginModal button', '#paymentPinModal button', '#amcPwaNotifPromptModal button', '#amcCrispQuickPill',
    '.var-btn:not(.unavailable)', '.payment-method-option',
    '.desktop-sidebar-link', '.drawer-link', '.drawer-sub-link', '.mobile-nav-item',
    'button[class*="bg-gradient-to-"]', 'a[class*="bg-gradient-to-"]'
  ].join(',');

  var ONBRAND_SEL = '.amc-auth-submit-btn,.desktop-primary-btn,.owner-login-icon,.install-app-btn,[class*="bg-gradient-to-"]';
  var SUBTLE_SEL = '.var-btn,.payment-method-option,.desktop-sidebar-link,.drawer-link,.drawer-sub-link,.mobile-nav-item,.mobile-order-choice-btn';

  function decorate(el) {
    if (!el || el.__amcBlob) return;
    if (el.classList.contains('amc-theme-switch') || el.classList.contains('amc-receipt-printer')) return;
    el.__amcBlob = true;
    el.classList.add('amc-blob');
    if (el.matches(ONBRAND_SEL)) el.classList.add('amc-blob-onbrand');
    if (el.matches(SUBTLE_SEL)) el.classList.add('amc-blob-subtle');
  }

  function decorateAll(scope) {
    var list = (scope || document).querySelectorAll(BLOB_SEL);
    for (var i = 0; i < list.length; i++) decorate(list[i]);
  }

  function track(e) {
    var el = e.target && e.target.closest ? e.target.closest('.amc-blob') : null;
    if (!el) return;
    var r = el.getBoundingClientRect();
    el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    el.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }

  function pop(e) {
    var el = e.target && e.target.closest ? e.target.closest(BLOB_SEL) : null;
    if (!el || el.disabled || el.classList.contains('unavailable')) return;
    decorate(el);
    track(e);
    if (isReducedMotion()) return;
    el.classList.remove('amc-blob-pop', 'amc-blob-jelly');
    void el.offsetWidth;
    el.classList.add('amc-blob-pop', 'amc-blob-jelly');
    window.clearTimeout(el.__amcT);
    el.__amcT = window.setTimeout(function () {
      el.classList.remove('amc-blob-pop', 'amc-blob-jelly');
    }, 540);
  }

  document.addEventListener('pointerover', function (e) {
    var el = e.target && e.target.closest ? e.target.closest(BLOB_SEL) : null;
    if (el) decorate(el);
  }, true);
  document.addEventListener('pointermove', track, { passive: true });
  document.addEventListener('pointerdown', pop, true);

  var raf = 0;
  function schedule() {
    if (raf) return;
    raf = requestAnimationFrame(function () { raf = 0; decorateAll(); bindSwitches(); });
  }

  function init() {
    decorateAll();
    bindSwitches();
    if (window.MutationObserver) {
      new MutationObserver(schedule).observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class']
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
