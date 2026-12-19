/* ==========================================================================
   AMC Seasonal Overlay Engine (Christmas / Ramadhan Ready / Off)
   --------------------------------------------------------------------------
   Layer dekorasi musiman non-destruktif untuk seluruh website Al Muthi
   Creative (amc.web.id, order.amc.web.id, tempmail.amc.web.id).

   CARA MENGGANTI TEMA MUSIMAN NANTI (cukup ubah 1 baris `active` di bawah):
     - 'christmas' : Salju menumpuk di card, butiran hujan salju, & snowman
     - 'ramadhan'  : Slot siap pakai saat Ramadhan (tinggal isi renderer-nya)
     - 'none'      : Nonaktifkan semua dekorasi musiman (100% tampilan asli)

   Preview cepat lewat URL tanpa ubah kode:
     ?season=christmas  |  ?season=none
   ========================================================================== */
(function () {
  'use strict';
  if (window.__amcSeasonalLoaded) return;
  window.__amcSeasonalLoaded = true;

  var SEASON_CONFIG = {
    active: 'christmas',
    allowUrlPreview: true,
    allowMinimize: true,
    minimizeStorageKey: 'amc_seasonal_snowman_min_v1'
  };

  var root = document.documentElement;
  var currentScript = document.currentScript;
  var reduceMotionQuery = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

  function isReducedMotion() {
    return Boolean(reduceMotionQuery && reduceMotionQuery.matches);
  }

  function detectSite() {
    var fromAttr = currentScript && currentScript.getAttribute('data-amc-site');
    if (fromAttr) return fromAttr;
    var host = (window.location && window.location.hostname || '').toLowerCase();
    if (host.indexOf('order.') === 0) return 'amc-order';
    if (host.indexOf('mail') !== -1 || document.getElementById('mail-workspace')) return 'amcmail';
    if (document.getElementById('waLiveSwitcherWrap') || document.getElementById('bannerSlider')) return 'amc-order';
    return 'amc';
  }

  var SITE_ID = detectSite();

  /* Card & surface selectors tailored cleanly per AMC website */
  var SITE_CARD_SELECTORS = {
    'amc': [
      '[data-product-card]',
      '[data-stagger-card]',
      '[data-blog-card]',
      '.rounded-card',
      '#hero .rounded-2xl'
    ].join(','),
    'amc-order': [
      '.prod-card',
      '.flash-sale-shell',
      '.flash-sale-card',
      '.tracking-card',
      '.desktop-welcome-card',
      '.desktop-level-card',
      '.desktop-stat-card',
      '.latest-buyer-card',
      '.summary-card',
      '.game-profile-card',
      '.owner-panel',
      '.referral-stat-item',
      '.referral-stat-card',
      '.desktop-sidebar-user',
      '.banner-inner',
      '.modal-card',
      '.alert-card',
      '.amc-auth-gate-card',
      '.amc-member-overlay-card',
      '.amc-muse-card'
    ].join(','),
    'amcmail': [
      '.desktop-welcome-card',
      '.mail-workspace',
      '.admin-card',
      '.desktop-stat-card',
      '.settings-card',
      '.sidebar-user-card',
      '.outbound-provider-panel',
      '.ms-device-card',
      '.modal-panel'
    ].join(',')
  };

  /* Exclude containers that should never get snow caps */
  var EXCLUDE_ANCESTOR_SELECTOR = [
    '[data-amc-seasonal]',
    '#menu-overlay',
    '#dunia-baru',
    '#amc-preloader',
    '.amc-receipt-card',
    '.amc-receipt-printer',
    '.marquee-wrap'
  ].join(',');

  /* ------------------------------------------------------------------------
     4 Sculpted Perched Snowdrift SVG Variants (overflow: visible cards)
     viewBox 0 0 320 26 — organic billowy mounds + glacial underside + glints
     ------------------------------------------------------------------------ */
  var PERCHED_SVGS = [
    /* Variant 0: Twin fluffy mounds with gentle center dip & overhanging drips */
    '<svg viewBox="0 0 320 26" preserveAspectRatio="none" focusable="false" aria-hidden="true">' +
      '<path class="snow-ice-base" d="M3 16 C12 7 34 3 62 5 C86 7 104 11 128 9 C154 7 174 2 206 4 C238 6 254 11 278 8 C296 6 310 10 317 16 C313 21 301 21 290 18 C279 15 273 24 261 23 C248 22 243 16 226 17 C209 18 202 25 186 24 C170 23 164 17 144 17 C124 17 116 24 98 23 C81 22 76 16 58 17 C42 18 35 23 23 22 C12 21 6 19 3 16 Z"/>' +
      '<path class="snow-main-body" d="M5 14 C15 5 36 2 62 4 C86 6 105 10 129 8 C155 6 175 1.5 206 3.5 C237 5.5 254 10 278 7 C295 5 308 9 315 14 C310 18 299 18 289 15.5 C278 13 272 21 261 20 C249 19 244 14 226 15 C209 16 202 22 186 21 C171 20 165 14.5 144 14.5 C124 14.5 117 21 98 20 C82 19 77 14 58 15 C42 16 36 20 24 19 C14 18 8 16.5 5 14 Z"/>' +
      '<path class="snow-crest-top" d="M16 10 C28 4 46 3 66 5 C82 6.5 96 9 112 9 C90 10.5 72 9.5 54 9 C36 8.5 24 10.5 16 10 Z M158 7 C176 2.5 198 2.5 218 5 C232 6.8 242 9 254 9 C232 9.5 212 8.2 194 7.8 C178 7.5 168 8.5 158 7 Z"/>' +
      '<ellipse class="snow-glint" cx="56" cy="6.2" rx="4.5" ry="1.3"/>' +
      '<ellipse class="snow-glint is-delay" cx="204" cy="5.6" rx="5.5" ry="1.3"/>' +
    '</svg>',

    /* Variant 1: Cozy left-heavy drift tapering smoothly toward right */
    '<svg viewBox="0 0 320 26" preserveAspectRatio="none" focusable="false" aria-hidden="true">' +
      '<path class="snow-ice-base" d="M3 16 C12 4 38 1.5 74 3.5 C106 5.2 126 10 156 9.5 C182 9 202 5 232 6.5 C262 8 278 11 296 9 C308 8 314 11 317 16 C311 20 300 20 288 18 C275 16 266 23 250 22 C234 21 226 16 204 17 C184 18 175 23 158 22 C141 21 134 16 112 17 C92 18 84 25 65 24 C46 23 39 17 22 19 C11 20 6 19 3 16 Z"/>' +
      '<path class="snow-main-body" d="M5 14 C15 3.5 40 1 74 3 C106 4.8 126 9 156 8.5 C182 8 202 4.5 232 6 C261 7.5 278 10 296 8.5 C307 7.5 312 10 315 14 C309 17.5 299 17.5 288 15.5 C275 13.5 266 20 250 19 C235 18 226 13.8 204 14.8 C184 15.6 175 20 158 19 C142 18 134 13.8 112 14.8 C92 15.8 84 22 65 21 C47 20 40 14.5 22 16.5 C13 17.5 8 16.5 5 14 Z"/>' +
      '<path class="snow-crest-top" d="M18 9 C34 3 58 2.2 84 4.5 C98 5.8 108 7.6 118 8.4 C94 8.8 70 7.6 48 8 C34 8.2 24 9.6 18 9 Z M202 8.2 C218 5.2 238 5.5 256 7.8 C240 8.5 220 8.2 202 8.2 Z"/>' +
      '<ellipse class="snow-glint" cx="68" cy="5.4" rx="5.5" ry="1.3"/>' +
      '<ellipse class="snow-glint is-delay" cx="232" cy="7.6" rx="4.5" ry="1.2"/>' +
    '</svg>',

    /* Variant 2: Right-heavy pillowy snowbank with triple scallop drops */
    '<svg viewBox="0 0 320 26" preserveAspectRatio="none" focusable="false" aria-hidden="true">' +
      '<path class="snow-ice-base" d="M3 16 C10 10 24 7 44 8.5 C66 10 82 6 108 6.5 C134 7 152 11 178 9 C206 6.5 232 2 266 4 C292 5.5 308 10 317 16 C314 21 302 22 288 19 C274 16 266 25 248 24 C230 23 224 16.5 204 17.5 C186 18.5 178 24 162 23 C146 22 140 16.5 120 17 C100 17.5 92 23 76 22 C60 21 54 16.5 36 18 C20 19.5 8 19 3 16 Z"/>' +
      '<path class="snow-main-body" d="M5 14 C12 9 26 6.5 44 7.8 C66 9.2 82 5.5 108 6 C134 6.5 152 10 178 8 C206 5.5 232 1.5 266 3.5 C291 5 306 9 315 14 C311 18 300 19 288 16.5 C274 13.8 266 21.5 248 20.5 C231 19.5 224 14.2 204 15.2 C186 16 178 21 162 20 C146 19 140 14.2 120 14.8 C100 15.2 92 20 76 19 C60 18 54 14.2 36 15.6 C22 16.8 10 16.5 5 14 Z"/>' +
      '<path class="snow-crest-top" d="M84 8 C100 5.5 118 5.8 134 8 C118 8.6 100 8.4 84 8 Z M212 7.5 C232 2.8 258 2.6 280 5.5 C292 7 300 8.8 304 10 C282 9 258 7.5 236 7.8 C224 8 218 8.4 212 7.5 Z"/>' +
      '<ellipse class="snow-glint" cx="256" cy="5.4" rx="5.5" ry="1.3"/>' +
      '<ellipse class="snow-glint is-delay" cx="108" cy="7.4" rx="4.2" ry="1.2"/>' +
    '</svg>',

    /* Variant 3: Festive triple-crest ridge with delicate mini icicle drops */
    '<svg viewBox="0 0 320 26" preserveAspectRatio="none" focusable="false" aria-hidden="true">' +
      '<path class="snow-icicle" d="M52 17 L55.5 25 L59 17 Z M162 16 L165 25.5 L168 16 Z M264 17 L267.5 24.5 L271 17 Z"/>' +
      '<path class="snow-ice-base" d="M3 15.5 C14 6.5 34 3.5 58 5 C82 6.5 96 10.5 118 8.5 C140 6.5 154 3 176 4.5 C198 6 212 10.5 234 8.5 C256 6.5 276 3.5 296 6.5 C307 8.2 314 11.5 317 15.5 C312 19.5 301 19.5 289 17.5 C276 15.2 269 21.5 255 20.5 C241 19.5 234 15.5 216 16.5 C198 17.5 190 22 174 21 C158 20 151 15.5 132 16.5 C113 17.5 104 22 88 21 C72 20 65 15.5 46 16.8 C28 18 12 19 3 15.5 Z"/>' +
      '<path class="snow-main-body" d="M5 13.8 C16 5.5 35 2.8 58 4.2 C82 5.8 96 9.5 118 7.5 C140 5.5 154 2.4 176 3.8 C198 5.2 212 9.5 234 7.5 C256 5.5 276 2.8 296 5.8 C306 7.4 312 10.4 315 13.8 C310 17.2 300 17.2 289 15.2 C276 13.2 269 18.8 255 18 C241 17.2 234 13.5 216 14.5 C198 15.5 190 19.2 174 18.4 C158 17.6 151 13.5 132 14.5 C113 15.5 104 19.2 88 18.4 C72 17.6 65 13.5 46 14.8 C29 15.8 14 16.5 5 13.8 Z"/>' +
      '<path class="snow-crest-top" d="M20 8.5 C34 3.8 52 3.4 70 5.6 C54 7.4 36 7.6 20 8.5 Z M142 6.8 C158 3 176 3.2 192 5.8 C176 7.2 158 7 142 6.8 Z M254 7.4 C270 3.8 286 4 300 6.8 C286 7.8 270 7.6 254 7.4 Z"/>' +
      '<ellipse class="snow-glint" cx="168" cy="5.2" rx="4.8" ry="1.2"/>' +
      '<ellipse class="snow-glint is-delay" cx="280" cy="6.0" rx="4.2" ry="1.2"/>' +
    '</svg>'
  ];

  /* ------------------------------------------------------------------------
     3 Sculpted Inset Snowdrift SVG Variants (overflow: hidden/clip/auto cards)
     Flush across y=0..320 with pillowy draping overhangs & subtle icicles
     ------------------------------------------------------------------------ */
  var INSET_SVGS = [
    '<svg viewBox="0 0 320 22" preserveAspectRatio="none" focusable="false" aria-hidden="true">' +
      '<path class="snow-icicle" d="M62 11 L65 20.5 L68 11 Z M234 11 L237 19.5 L240 11 Z"/>' +
      '<path class="snow-ice-base" d="M0 0 L320 0 L320 10 C306 15 292 14 278 11 C262 7.5 252 17.5 234 16.5 C216 15.5 206 9.5 186 11 C166 12.5 156 18 136 16.5 C116 15 108 9 86 10.5 C66 12 56 17.5 38 15.5 C22 13.8 12 10 0 11 Z"/>' +
      '<path class="snow-main-body" d="M0 0 L320 0 L320 7.5 C306 12 292 11.2 278 8.5 C262 5.2 252 14.2 234 13.4 C216 12.6 206 7.2 186 8.5 C166 9.8 156 14.8 136 13.4 C116 12 108 6.8 86 8.2 C66 9.4 56 14.2 38 12.5 C22 11 12 7.5 0 8.5 Z"/>' +
      '<path class="snow-crest-top" d="M0 0 L320 0 L320 3.2 C284 5.2 246 4.2 204 3.8 C156 3.4 116 5.2 72 4.2 C42 3.5 18 4.4 0 3.5 Z"/>' +
      '<ellipse class="snow-glint" cx="142" cy="5.5" rx="5" ry="1.1"/>' +
      '<ellipse class="snow-glint is-delay" cx="252" cy="5.2" rx="4.5" ry="1.1"/>' +
    '</svg>',

    '<svg viewBox="0 0 320 22" preserveAspectRatio="none" focusable="false" aria-hidden="true">' +
      '<path class="snow-icicle" d="M114 11 L117 20 L120 11 Z M272 10 L275 18.5 L278 10 Z"/>' +
      '<path class="snow-ice-base" d="M0 0 L320 0 L320 12 C302 16 286 10 266 11.5 C246 13 236 18 214 16.5 C192 15 182 9 160 10.5 C138 12 128 17.5 106 16 C84 14.5 76 9.5 54 11 C34 12.4 18 16.5 0 12.5 Z"/>' +
      '<path class="snow-main-body" d="M0 0 L320 0 L320 9.2 C302 13 286 7.5 266 9 C246 10.4 236 14.8 214 13.5 C192 12.2 182 6.8 160 8.2 C138 9.6 128 14.5 106 13 C84 11.5 76 7.2 54 8.5 C34 9.8 18 13.2 0 9.8 Z"/>' +
      '<path class="snow-crest-top" d="M0 0 L320 0 L320 3.5 C270 5.5 224 3.8 176 4.4 C122 5.2 76 3.5 0 4 Z"/>' +
      '<ellipse class="snow-glint" cx="84" cy="5.0" rx="4.8" ry="1.1"/>' +
      '<ellipse class="snow-glint is-delay" cx="218" cy="5.6" rx="5.2" ry="1.1"/>' +
    '</svg>',

    '<svg viewBox="0 0 320 22" preserveAspectRatio="none" focusable="false" aria-hidden="true">' +
      '<path class="snow-icicle" d="M44 10 L47 19 L50 10 Z M178 11 L181 20.5 L184 11 Z"/>' +
      '<path class="snow-ice-base" d="M0 0 L320 0 L320 11 C304 16.5 290 12 270 11 C250 10 238 17.5 218 16 C198 14.5 188 9.5 166 11.5 C144 13.5 132 17.5 112 15.5 C92 13.5 82 9 62 11 C42 13 26 16.5 0 11.5 Z"/>' +
      '<path class="snow-main-body" d="M0 0 L320 0 L320 8.5 C304 13.2 290 9.4 270 8.5 C250 7.6 238 14.2 218 13 C198 11.8 188 7.2 166 9 C144 10.8 132 14.2 112 12.6 C92 11 82 6.8 62 8.5 C42 10.2 26 13.2 0 9 Z"/>' +
      '<path class="snow-crest-top" d="M0 0 L320 0 L320 3.2 C276 4.8 232 4 188 3.6 C140 3.2 94 5.2 44 4 C26 3.5 12 4.2 0 3.4 Z"/>' +
      '<ellipse class="snow-glint" cx="176" cy="5.4" rx="4.6" ry="1.1"/>' +
    '</svg>'
  ];

  /* ------------------------------------------------------------------------
     Bespoke Animated AMC Christmas Snowman SVG (Plump, Cozy, Festive)
     ------------------------------------------------------------------------ */
  var SNOWMAN_SVG =
    '<svg class="amc-snowman-svg" viewBox="0 0 132 150" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<defs>' +
        '<radialGradient id="amc-sm-snow" cx="34%" cy="28%" r="72%">' +
          '<stop offset="0%" stop-color="#ffffff"/>' +
          '<stop offset="62%" stop-color="#f2f9ff"/>' +
          '<stop offset="100%" stop-color="#c9e6fc"/>' +
        '</radialGradient>' +
        '<radialGradient id="amc-sm-mound" cx="50%" cy="25%" r="75%">' +
          '<stop offset="0%" stop-color="#ffffff"/>' +
          '<stop offset="65%" stop-color="#e8f5ff"/>' +
          '<stop offset="100%" stop-color="#bae6fd"/>' +
        '</radialGradient>' +
        '<linearGradient id="amc-sm-hat" x1="42" y1="14" x2="96" y2="48" gradientUnits="userSpaceOnUse">' +
          '<stop offset="0%" stop-color="#f43f5e"/>' +
          '<stop offset="55%" stop-color="#e11d48"/>' +
          '<stop offset="100%" stop-color="#be123c"/>' +
        '</linearGradient>' +
        '<linearGradient id="amc-sm-scarf" x1="42" y1="74" x2="92" y2="112" gradientUnits="userSpaceOnUse">' +
          '<stop offset="0%" stop-color="#f43f5e"/>' +
          '<stop offset="100%" stop-color="#be123c"/>' +
        '</linearGradient>' +
        '<linearGradient id="amc-sm-carrot" x1="65" y1="62" x2="86" y2="66" gradientUnits="userSpaceOnUse">' +
          '<stop offset="0%" stop-color="#fb923c"/>' +
          '<stop offset="100%" stop-color="#ea580c"/>' +
        '</linearGradient>' +
      '</defs>' +

      /* Cozy snowdrift hillock under snowman */
      '<ellipse cx="66" cy="141" rx="50" ry="7.5" fill="rgba(2,132,199,0.16)"/>' +
      '<path d="M12 140 C26 125 46 122 66 123 C88 122 108 126 120 140 C104 146 86 147 66 147 C46 147 28 146 12 140 Z" fill="url(#amc-sm-mound)" stroke="#93c5fd" stroke-width="1.1"/>' +
      '<path d="M24 136 C40 127 56 125 74 127 C86 128 96 131 106 136 C92 134 78 132 64 132 C48 132 34 134 24 136 Z" fill="#ffffff" opacity="0.88"/>' +

      /* Animated body group */
      '<g class="amc-snowman-body-group">' +

        /* Left twig arm */
        '<g stroke="#784421" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M40 93 L18 79" stroke-width="3.4"/>' +
          '<path d="M24 83 L14 72" stroke-width="2.2"/>' +
          '<path d="M22 82 L13 85" stroke-width="2.1"/>' +
        '</g>' +

        /* Right waving twig arm */
        '<g class="amc-snowman-arm-right" stroke="#784421" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M90 92 L112 68" stroke-width="3.4"/>' +
          '<path d="M106 74 L117 62" stroke-width="2.2"/>' +
          '<path d="M107 73 L112 58" stroke-width="2.1"/>' +
          '<path d="M108 73 L120 71" stroke-width="2"/>' +
        '</g>' +

        /* Bottom plump snowball */
        '<ellipse cx="66" cy="107" rx="31" ry="26" fill="url(#amc-sm-snow)" stroke="#93c5fd" stroke-width="1.35"/>' +
        /* Subtle belly highlight */
        '<ellipse cx="55" cy="96" rx="11" ry="7" fill="#ffffff" opacity="0.82" transform="rotate(-18 55 96)"/>' +

        /* 3 glossy coal buttons */
        '<circle cx="65" cy="98" r="3.1" fill="#0f172a"/>' +
        '<circle cx="64" cy="97" r="0.95" fill="#ffffff" opacity="0.8"/>' +
        '<circle cx="65" cy="109" r="3.2" fill="#0f172a"/>' +
        '<circle cx="64" cy="108" r="0.95" fill="#ffffff" opacity="0.8"/>' +
        '<circle cx="65" cy="120" r="3.1" fill="#0f172a"/>' +
        '<circle cx="64" cy="119" r="0.95" fill="#ffffff" opacity="0.8"/>' +

        /* Swaying scarf tail (Festive Red + AMC Sky Blue stripes) */
        '<g class="amc-snowman-scarf-tail">' +
          '<path d="M74 83 C80 86 87 95 89 109 C84 111 78 111 75 108 C74 99 71 91 69 85 Z" fill="url(#amc-sm-scarf)" stroke="#9f1239" stroke-width="1"/>' +
          '<path d="M73.5 92 L85.2 91.5 L86.5 96.2 L74.5 96.8 Z" fill="#38bdf8"/>' +
          '<path d="M75 101.5 L87.8 101 L88.4 104.2 L75.2 104.8 Z" fill="#ffffff" opacity="0.92"/>' +
          /* Scarf fringe */
          '<path d="M77 109 L76 114 M81 110 L81 115 M85.5 109.5 L87 114.5" stroke="#e11d48" stroke-width="1.6" stroke-linecap="round"/>' +
        '</g>' +

        /* Head snowball */
        '<ellipse cx="66" cy="61" rx="22.5" ry="20.5" fill="url(#amc-sm-snow)" stroke="#93c5fd" stroke-width="1.35"/>' +
        '<ellipse cx="57" cy="52" rx="8.5" ry="5.5" fill="#ffffff" opacity="0.85" transform="rotate(-16 57 52)"/>' +

        /* Cozy scarf wrap around neck */
        '<path d="M44 75 C53 81 79 81 88 75 C90 79 89 85 85 87 C74 91 58 91 47 87 C43 85 42 79 44 75 Z" fill="url(#amc-sm-scarf)" stroke="#9f1239" stroke-width="1"/>' +
        '<path d="M53 79.4 C57 80.5 61 81 64 81.2 L63 88.2 C59 88 55 87.4 51.5 86.4 Z" fill="#38bdf8"/>' +
        '<path d="M72 80.8 C76 80.2 79.5 79.2 82.5 78 L83.5 84.8 C80 86.2 76.5 87.2 72.5 87.8 Z" fill="#38bdf8"/>' +
        '<circle cx="77" cy="83.5" r="4.2" fill="#e11d48" stroke="#9f1239" stroke-width="0.9"/>' +

        /* Rosy winter cheeks */
        '<ellipse cx="51" cy="66.5" rx="4.6" ry="2.8" fill="#fda4af" opacity="0.68"/>' +
        '<ellipse cx="80.5" cy="66.5" rx="4.6" ry="2.8" fill="#fda4af" opacity="0.68"/>' +

        /* Expressive blinking eyes */
        '<g class="amc-snowman-eyes">' +
          '<circle cx="57.5" cy="57.5" r="2.9" fill="#0f172a"/>' +
          '<circle cx="56.6" cy="56.5" r="1.0" fill="#ffffff"/>' +
          '<circle cx="74.5" cy="57.5" r="2.9" fill="#0f172a"/>' +
          '<circle cx="73.6" cy="56.5" r="1.0" fill="#ffffff"/>' +
        '</g>' +

        /* Cheerful coal-dot smile */
        '<circle cx="57.5" cy="70.2" r="1.35" fill="#0f172a"/>' +
        '<circle cx="61.5" cy="72.4" r="1.4" fill="#0f172a"/>' +
        '<circle cx="66" cy="73.1" r="1.45" fill="#0f172a"/>' +
        '<circle cx="70.5" cy="72.4" r="1.4" fill="#0f172a"/>' +
        '<circle cx="74.5" cy="70.2" r="1.35" fill="#0f172a"/>' +

        /* Sculpted orange carrot nose */
        '<path d="M65.5 60.5 L85.5 65.2 C86.8 65.5 86.8 67 85.4 67.3 L65.5 67.8 C63.6 67.8 63.2 60.5 65.5 60.5 Z" fill="url(#amc-sm-carrot)" stroke="#c2410c" stroke-width="0.9"/>' +
        '<path d="M71 62.5 L70.4 66.8 M76.5 63.6 L76 66.8" stroke="#fed7aa" stroke-width="0.85" stroke-linecap="round" opacity="0.75"/>' +

        /* Festive tilted Christmas Santa Hat */
        '<path d="M44 43 C47 24 62 12 78 17 C89 20.5 96 29 101 38 C93 38 86 35 81 30 C76 34 62 39 44 43 Z" fill="url(#amc-sm-hat)" stroke="#9f1239" stroke-width="1.15" stroke-linejoin="round"/>' +
        /* Hat top sheen */
        '<path d="M52 34 C56 23 66 18 75 20" stroke="#fda4af" stroke-width="2" stroke-linecap="round" opacity="0.55"/>' +
        /* Fluffy white snow-fur brim */
        '<path d="M40 44 C41 38 49 36 58 37.5 C66 36 76 36.5 84 38.5 C90 40 93 44 90 47.5 C86 50.5 76 48.5 66 48 C55 48.5 45 50.5 41 47.5 C39.5 46.2 39.5 45 40 44 Z" fill="#ffffff" stroke="#bae6fd" stroke-width="1.2"/>' +
        /* Bouncy white pom-pom */
        '<g class="amc-snowman-pom">' +
          '<circle cx="102" cy="39" r="7.2" fill="#ffffff" stroke="#bae6fd" stroke-width="1.2"/>' +
          '<circle cx="100" cy="37" r="2.2" fill="#ffffff"/>' +
        '</g>' +

        /* Christmas Holly Sprig pinned on hat brim */
        '<path d="M48 43 C44 37 47 31 53 33 C51 37 51 40 48 43 Z" fill="#16a34a" stroke="#166534" stroke-width="0.8"/>' +
        '<path d="M50 43 C54 36 60 35 62 40 C57 42 54 43 50 43 Z" fill="#22c55e" stroke="#166534" stroke-width="0.8"/>' +
        '<circle cx="49" cy="42.5" r="2.3" fill="#dc2626"/>' +
        '<circle cx="52.6" cy="43.8" r="2.2" fill="#ef4444"/>' +
        '<circle cx="51.4" cy="40.4" r="2.0" fill="#b91c1c"/>' +
        '<circle cx="48.5" cy="41.8" r="0.6" fill="#ffffff"/>' +
      '</g>' +

      /* Tiny festive winter sparkles */
      '<path d="M22 46 L23.5 50 L27.5 51.5 L23.5 53 L22 57 L20.5 53 L16.5 51.5 L20.5 50 Z" fill="#38bdf8" opacity="0.72"/>' +
      '<path d="M115 96 L116.2 99.2 L119.4 100.4 L116.2 101.6 L115 104.8 L113.8 101.6 L110.6 100.4 L113.8 99.2 Z" fill="#7dd3fc" opacity="0.82"/>' +
    '</svg>';

  var SNOWFLAKE_ICON_SVG =
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<line x1="12" y1="2" x2="12" y2="22"/>' +
      '<line x1="2" y1="12" x2="22" y2="12"/>' +
      '<line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>' +
      '<line x1="19.07" y1="4.93" x2="4.93" y2="19.07"/>' +
    '</svg>';

  /* Zero em dashes (clean AMC anti-slop compliant) */
  var GREETINGS = [
    'Selamat Natal! 🎄',
    'Merry Christmas! ⛄',
    'Musim Salju AMC ✨',
    'Hangat di Hari Natal 🧣'
  ];

  /* Active runtime state for clean teardown/switching */
  var state = {
    season: 'none',
    rafId: 0,
    canvas: null,
    dock: null,
    observer: null,
    cleanups: [],
    greetingIdx: 0,
    speakTimer: 0,
    cheerTimer: 0,
    scanRaf: 0,
    puffTimers: new Set(),
    paused: false
  };

  function resolveSeason() {
    if (SEASON_CONFIG.allowUrlPreview && window.location && window.location.search) {
      try {
        var params = new URLSearchParams(window.location.search);
        var override = (params.get('season') || '').trim().toLowerCase();
        if (override === 'christmas' || override === 'ramadhan' || override === 'none') {
          return override;
        }
      } catch (e) {}
    }
    return SEASON_CONFIG.active;
  }

  function isDarkMode() {
    return root.getAttribute('data-theme') === 'dark';
  }

  /* ------------------------------------------------------------------------
     Module A: Multi-Depth Snowfall Canvas
     ------------------------------------------------------------------------ */
  function mountSnowfall() {
    var canvas = document.createElement('canvas');
    canvas.id = 'amc-seasonal-snow-canvas';
    canvas.className = 'amc-seasonal-snow-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.setAttribute('data-amc-seasonal', '1');
    document.body.appendChild(canvas);
    state.canvas = canvas;

    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var width = 0;
    var height = 0;
    var dpr = 1;
    var flakes = [];
    var pointerWind = 0;
    var targetWind = 0;
    var clock = 0;
    var lastTs = 0;

    var constrained = false;
    function computeCount() {
      constrained = width < 768 || navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 2;
      return constrained ? 22 : (width < 1024 ? 34 : 48);
    }

    function makeFlake(randomY) {
      var roll = Math.random();
      var layer = roll < 0.45 ? 0 : (roll < 0.86 ? 1 : 2);
      var radius =
        layer === 0
          ? 1.3 + Math.random() * 1.1
          : layer === 1
            ? 2.4 + Math.random() * 2.1
            : 5.2 + Math.random() * 3.6;

      return {
        layer: layer,
        x: Math.random() * (width || window.innerWidth),
        y: randomY ? Math.random() * (height || window.innerHeight) : -12 - Math.random() * 28,
        r: radius,
        vy: layer === 0 ? 18 + Math.random() * 14 : layer === 1 ? 30 + Math.random() * 22 : 24 + Math.random() * 16,
        vx: (Math.random() - 0.5) * 14,
        phase: Math.random() * Math.PI * 2,
        swayAmp: layer === 0 ? 8 + Math.random() * 10 : 14 + Math.random() * 18,
        swayFreq: 0.45 + Math.random() * 0.65,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.85,
        alpha: layer === 0 ? 0.46 + Math.random() * 0.25 : layer === 1 ? 0.72 + Math.random() * 0.24 : 0.78 + Math.random() * 0.18
      };
    }

    function resize() {
      width = window.innerWidth || 1280;
      height = window.innerHeight || 800;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var desired = computeCount();
      while (flakes.length < desired) flakes.push(makeFlake(true));
      if (flakes.length > desired) flakes.length = desired;
    }

    function drawCrystal(x, y, r, rot, alpha, dark) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';

      /* Subtle outer halo so white crystals stay crisp on pure white AMC light mode */
      ctx.strokeStyle = dark ? 'rgba(186, 230, 253, 0.34)' : 'rgba(2, 132, 199, 0.42)';
      ctx.lineWidth = Math.max(2.2, r * 0.36);
      for (var i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-r, 0);
        ctx.lineTo(r, 0);
        ctx.stroke();
        ctx.rotate(Math.PI / 3);
      }

      ctx.strokeStyle = dark ? '#f8fafc' : '#ffffff';
      ctx.lineWidth = Math.max(1.1, r * 0.17);
      for (var j = 0; j < 6; j++) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(r, 0);
        ctx.moveTo(r * 0.58, 0);
        ctx.lineTo(r * 0.8, -r * 0.22);
        ctx.moveTo(r * 0.58, 0);
        ctx.lineTo(r * 0.8, r * 0.22);
        ctx.stroke();
        ctx.rotate(Math.PI / 3);
      }
      ctx.restore();
    }

    function drawFrame(dt) {
      ctx.clearRect(0, 0, width, height);
      var dark = isDarkMode();
      var gust = Math.sin(clock * 0.32) * 14;
      pointerWind += (targetWind - pointerWind) * Math.min(1, dt * 3.5);

      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        if (dt > 0) {
          var sway = Math.sin(clock * f.swayFreq + f.phase) * f.swayAmp;
          var depthMul = f.layer === 0 ? 0.45 : f.layer === 1 ? 0.85 : 1.15;
          f.x += (f.vx + sway + (gust + pointerWind) * depthMul) * dt;
          f.y += f.vy * dt;
          f.rot += f.vRot * dt;

          if (f.y > height + 16) {
            f.y = -12 - Math.random() * 14;
            f.x = Math.random() * width;
          }
          if (f.x > width + 18) f.x = -14;
          if (f.x < -18) f.x = width + 14;
        }

        if (f.layer === 2) {
          drawCrystal(f.x, f.y, f.r, f.rot, f.alpha, dark);
        } else {
          /* Soft glacial rim + snowy white core for legibility on both white and dark themes */
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r + (dark ? 0.7 : 1.0), 0, Math.PI * 2);
          ctx.globalAlpha = f.alpha * (dark ? 0.28 : 0.46);
          ctx.fillStyle = dark ? '#bae6fd' : '#0ea5e9';
          ctx.fill();

          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.globalAlpha = dark ? f.alpha : Math.min(1, f.alpha + 0.14);
          ctx.fillStyle = '#fff';
          ctx.fill();
        }
      }
    }

    function tick(ts) {
      state.rafId = 0;
      if (state.season !== 'christmas' || state.paused || document.hidden) return;
      if (!lastTs || ts - lastTs >= (constrained ? 32 : 16)) {
        var dt = lastTs ? Math.min(0.06, (ts - lastTs) / 1000) : 0.016;
        lastTs = ts;
        clock += dt;
        drawFrame(dt);
      }
      state.rafId = window.requestAnimationFrame(tick);
    }

    // Watch only actual panels. Never measure the catalog on each animation frame.
    var panels = '#variantPanel,#trackingPane,#historyPane,#invoicePane,#paymentModal,#paymentPinModal,' +
      '#userOrderDetailModal,#admin-view-compose,#co-stage-payment,.modal-backdrop,[aria-modal="true"]';
    function syncPause() {
      var paused = document.hidden || !!document.querySelector('dialog[open]') ||
        Array.from(document.querySelectorAll(panels)).some(function (el) {
          return !el.hidden && !el.classList.contains('hidden') && el.getClientRects().length > 0;
        });
      state.paused = paused;
      root.toggleAttribute('data-amc-fx-paused', paused);
      if (paused || isReducedMotion()) {
        window.cancelAnimationFrame(state.rafId);
        state.rafId = lastTs = 0;
        if (!paused) drawFrame(0);
      } else if (!state.rafId) {
        state.rafId = window.requestAnimationFrame(tick);
      }
    }
    var panelObserver = new MutationObserver(syncPause);
    document.querySelectorAll(panels + ',dialog,#orderPane,#orderAplikasiView').forEach(function (node) {
      panelObserver.observe(node, { attributes: true, attributeFilter: ['class', 'hidden', 'open'] });
    });
    document.addEventListener('visibilitychange', syncPause);
    document.addEventListener('toggle', syncPause, true);
    document.addEventListener('close', syncPause, true);
    state.syncPause = syncPause;
    state.cleanups.push(function () {
      panelObserver.disconnect();
      document.removeEventListener('visibilitychange', syncPause);
      document.removeEventListener('toggle', syncPause, true);
      document.removeEventListener('close', syncPause, true);
      state.syncPause = null;
    });

    function onPointerMove(e) {
      if (e.pointerType === 'touch') return;
      var norm = ((e.clientX || 0) / Math.max(1, width)) * 2 - 1;
      targetWind = norm * 24;
    }

    function onResize() {
      resize();
      if (isReducedMotion()) drawFrame(0);
    }

    resize();

    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    state.cleanups.push(function () {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
    });

    syncPause();
  }

  /* ------------------------------------------------------------------------
     Module B: Accumulated Snowdrifts on Cards & Key Surfaces
     ------------------------------------------------------------------------ */
  function hashIndex(el, fallback) {
    var txt = (el.id || '') + '|' + (el.className || '');
    var h = fallback || 0;
    for (var i = 0; i < txt.length; i++) {
      h = (h * 31 + txt.charCodeAt(i)) | 0;
    }
    return Math.abs(h);
  }

  function needsInsetCap(el, cs) {
    var ov = cs.overflow || '';
    var ovx = cs.overflowX || '';
    var ovy = cs.overflowY || '';
    if (
      ov === 'hidden' || ov === 'clip' || ov === 'auto' || ov === 'scroll' ||
      ovx === 'hidden' || ovx === 'clip' ||
      ovy === 'hidden' || ovy === 'clip' || ovy === 'auto' || ovy === 'scroll'
    ) {
      return true;
    }
    /* Explicit inset-preferred containers */
    if (
      el.classList.contains('mail-workspace') ||
      el.classList.contains('banner-inner') ||
      el.classList.contains('prod-card') ||
      el.classList.contains('modal-panel')
    ) {
      return true;
    }
    return false;
  }

  function applyCapToCard(el, index) {
    if (!el || el.nodeType !== 1) return;
    if (el.getAttribute('data-amc-snow-capped') === '1') return;
    if (el.closest && el.closest(EXCLUDE_ANCESTOR_SELECTOR)) return;

    var rect = el.getBoundingClientRect();
    if (rect.width < 110 || rect.height < 44) return;

    var cs = window.getComputedStyle(el);
    if (!cs || cs.display === 'none' || cs.visibility === 'hidden') return;

    if (cs.position === 'static') {
      el.setAttribute('data-amc-snow-host', '1');
    }

    var inset = needsInsetCap(el, cs);
    var compact = rect.width < 250;
    var variantIdx = hashIndex(el, index);

    var cap = document.createElement('span');
    cap.className = 'amc-snow-cap' + (inset ? ' is-inset' : '') + (compact ? ' is-compact' : '');
    cap.setAttribute('aria-hidden', 'true');
    cap.setAttribute('data-amc-seasonal', '1');
    cap.innerHTML = inset
      ? INSET_SVGS[variantIdx % INSET_SVGS.length]
      : PERCHED_SVGS[variantIdx % PERCHED_SVGS.length];

    el.setAttribute('data-amc-snow-capped', '1');
    el.appendChild(cap);
  }

  // Observe newly inserted subtrees only. Cap near-viewport cards in small batches.
  function setupCardObserver() {
    var selector = SITE_CARD_SELECTORS[SITE_ID] || SITE_CARD_SELECTORS.amc;
    var pending = new Set();
    var visible = new Set();
    var scanTimer = 0;
    var limit = window.innerWidth < 768 ? 18 : 36;
    function flush() {
      state.scanRaf = 0;
      var capacity = limit - document.getElementsByClassName('amc-snow-cap').length;
      var budget = Math.min(4, capacity);
      for (var card of visible) {
        if (budget <= 0) break;
        visible.delete(card);
        if (card.isConnected) applyCapToCard(card, --budget);
      }
      if (capacity <= 0) visible.clear();
      if (visible.size) state.scanRaf = requestAnimationFrame(flush);
    }
    var near = new IntersectionObserver(function (entries) {
      if (state.observer !== observer) return;
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return visible.delete(entry.target);
        near.unobserve(entry.target);
        visible.add(entry.target);
      });
      if (visible.size && !state.scanRaf) state.scanRaf = requestAnimationFrame(flush);
    }, {rootMargin: '120px'});
    function observe(card) {
      if (card.dataset.amcSnowCapped !== '1') near.observe(card);
    }
    function scan(scope) {
      if (!scope.isConnected || scope.closest('[data-amc-seasonal]')) return;
      if (scope.matches(selector)) observe(scope);
      if (scope.childElementCount) scope.querySelectorAll(selector).forEach(observe);
    }
    function discover() {
      pending.forEach(scan);
      pending.clear();
    }
    var observer = new MutationObserver(function (records) {
      var added = false, dialogs = false;
      for (var record of records) {
        for (var node of record.addedNodes) {
          if (node.nodeType !== 1 || node.hasAttribute('data-amc-seasonal')) continue;
          if (node.nodeName === 'DIALOG') dialogs = true;
          if (pending.size < 96) pending.add(node);
          added = true;
        }
        for (var old of record.removedNodes) {
          if (old.nodeName === 'DIALOG') dialogs = true;
        }
      }
      if (dialogs && state.syncPause) state.syncPause();
      if (added) {
        clearTimeout(scanTimer);
        scanTimer = setTimeout(discover, 340);
      }
    });
    state.observer = observer;
    observer.observe(document.body, {childList: true, subtree: true});
    state.refresh = function () { scan(document.body); };
    state.refresh();
    state.cleanups.push(function () {
      clearTimeout(scanTimer);
      near.disconnect();
      pending.clear();
      visible.clear();
      state.refresh = null;
    });
  }

  /* ------------------------------------------------------------------------
     Module C: Interactive Animated Christmas Snowman
     ------------------------------------------------------------------------ */
  function spawnSnowPuff(originEl) {
    if (!originEl || isReducedMotion()) return;
    var rect = originEl.getBoundingClientRect();
    if (!rect.width) return;

    var puff = document.createElement('div');
    puff.className = 'amc-snow-puff';
    puff.setAttribute('aria-hidden', 'true');
    puff.setAttribute('data-amc-seasonal', '1');
    puff.style.left = Math.round(rect.left + rect.width * 0.52) + 'px';
    puff.style.top = Math.round(rect.top + rect.height * 0.34) + 'px';

    for (var i = 0; i < 10; i++) {
      var flake = document.createElement('i');
      var angle = (-Math.PI * 0.92) + (Math.PI * 0.84 * (i / 9)) + (Math.random() - 0.5) * 0.2;
      var dist = 28 + Math.random() * 34;
      flake.style.setProperty('--tx', (Math.cos(angle) * dist).toFixed(1) + 'px');
      flake.style.setProperty('--ty', (Math.sin(angle) * dist - 10).toFixed(1) + 'px');
      flake.style.setProperty('--sz', (5 + Math.random() * 4).toFixed(1) + 'px');
      flake.style.setProperty('--d', Math.round(i * 22) + 'ms');
      puff.appendChild(flake);
    }

    document.body.appendChild(puff);
    var timer = window.setTimeout(function () {
      state.puffTimers.delete(timer);
      if (puff.parentNode) puff.parentNode.removeChild(puff);
    }, 920);
    state.puffTimers.add(timer);
  }

  function mountSnowman() {
    var dock = document.createElement('div');
    dock.id = 'amc-seasonal-snowman';
    dock.className = 'amc-snowman-dock';
    dock.setAttribute('data-amc-seasonal', '1');

    var minimized = false;
    if (SEASON_CONFIG.allowMinimize) {
      try {
        minimized = window.sessionStorage.getItem(SEASON_CONFIG.minimizeStorageKey) === '1';
      } catch (e) {}
    }
    if (minimized) dock.classList.add('is-minimized');

    var bubble = document.createElement('div');
    bubble.className = 'amc-snowman-bubble';
    bubble.setAttribute('aria-live', 'polite');
    bubble.textContent = GREETINGS[0];

    var stage = document.createElement('div');
    stage.className = 'amc-snowman-stage';

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'amc-snowman-btn';
    btn.setAttribute('aria-label', 'Snowman Natal AMC, klik untuk menyapa');
    btn.setAttribute('title', 'Selamat Natal dari AMC! Klik snowman');
    btn.innerHTML = SNOWMAN_SVG;

    stage.appendChild(btn);

    if (SEASON_CONFIG.allowMinimize) {
      var hideBtn = document.createElement('button');
      hideBtn.type = 'button';
      hideBtn.className = 'amc-snowman-hide-btn';
      hideBtn.setAttribute('aria-label', 'Kecilkan snowman');
      hideBtn.setAttribute('title', 'Kecilkan snowman');
      hideBtn.textContent = '−';
      hideBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        dock.classList.add('is-minimized');
        dock.classList.remove('is-speaking');
        try {
          window.sessionStorage.setItem(SEASON_CONFIG.minimizeStorageKey, '1');
        } catch (err) {}
      });
      stage.appendChild(hideBtn);
    }

    var off = document.createElement('button');
    off.type = 'button';
    off.className = 'amc-snowman-off';
    off.title = 'Matikan semua efek musiman';
    off.setAttribute('aria-label', off.title);
    off.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 2v10 M6 5a9 9 0 1 0 12 0"/></svg>';
    off.addEventListener('click', function () {
      window.AMCSeasonal.setEnabled(false);
      var button = Array.from(document.querySelectorAll('[data-amc-fx]')).find(function (el) {
        return el.getClientRects().length;
      });
      if (button) button.focus({preventScroll: true});
    });
    stage.appendChild(off);

    var restoreBtn = document.createElement('button');
    restoreBtn.type = 'button';
    restoreBtn.className = 'amc-snowman-restore-btn';
    restoreBtn.setAttribute('aria-label', 'Tampilkan snowman Natal');
    restoreBtn.setAttribute('title', 'Tampilkan snowman Natal');
    restoreBtn.innerHTML = SNOWFLAKE_ICON_SVG;
    restoreBtn.addEventListener('click', function () {
      dock.classList.remove('is-minimized');
      try {
        window.sessionStorage.removeItem(SEASON_CONFIG.minimizeStorageKey);
      } catch (err) {}
      cheerSnowman();
    });

    function cheerSnowman() {
      bubble.textContent = GREETINGS[state.greetingIdx % GREETINGS.length];
      state.greetingIdx += 1;

      dock.classList.remove('is-cheering');
      void dock.offsetWidth;
      dock.classList.add('is-cheering', 'is-speaking');
      spawnSnowPuff(btn);

      window.clearTimeout(state.cheerTimer);
      state.cheerTimer = window.setTimeout(function () {
        dock.classList.remove('is-cheering');
      }, 720);

      window.clearTimeout(state.speakTimer);
      state.speakTimer = window.setTimeout(function () {
        dock.classList.remove('is-speaking');
      }, 3400);
    }

    btn.addEventListener('click', cheerSnowman);

    dock.appendChild(bubble);
    dock.appendChild(stage);
    dock.appendChild(restoreBtn);
    document.body.appendChild(dock);
    state.dock = dock;
  }

  /* ------------------------------------------------------------------------
     Module D: Lightweight Periodic Santa & Reindeer Sleigh Carrying Gifts
     Pure GPU transform animation (zero per-frame JS, zero SVG filters)
     ------------------------------------------------------------------------ */
  var SANTA_SLEIGH_SVG =
    '<svg class="amc-santa-svg" viewBox="0 0 280 86" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      /* Subtle baked stardust trail (zero extra DOM nodes) */
      '<circle class="amc-santa-sparkle" cx="12" cy="54" r="3.2" fill="#fbbf24" opacity="0.45"/>' +
      '<circle class="amc-santa-sparkle" cx="12" cy="54" r="1.4" fill="#fef08a"/>' +
      '<circle class="amc-santa-sparkle is-b" cx="25" cy="45" r="3.8" fill="#38bdf8" opacity="0.38"/>' +
      '<circle class="amc-santa-sparkle is-b" cx="25" cy="45" r="1.6" fill="#e0f2fe"/>' +
      '<path class="amc-santa-sparkle" d="M35 58 L36.3 61.2 L39.5 62.5 L36.3 63.8 L35 67 L33.7 63.8 L30.5 62.5 L33.7 61.2 Z" fill="#f59e0b"/>' +
      '<path class="amc-santa-sparkle is-b" d="M22 65 L23 67.4 L25.4 68.4 L23 69.4 L22 71.8 L21 69.4 L18.6 68.4 L21 67.4 Z" fill="#38bdf8"/>' +
      '<circle class="amc-santa-sparkle" cx="41" cy="48" r="1.8" fill="#fbbf24"/>' +

      /* Golden reins connecting Santa to both reindeer */
      '<path d="M122 39 C144 45 170 43 196 36 C214 31 232 34 252 30" stroke="#f59e0b" stroke-width="1.35" stroke-linecap="round" opacity="0.9"/>' +
      '<path d="M122 41 C146 50 174 49 200 42" stroke="#fbbf24" stroke-width="1.1" stroke-linecap="round" opacity="0.78"/>' +

      /* Cozy red gift sack peeking behind gift boxes */
      '<ellipse cx="64" cy="45" rx="15" ry="13" fill="#b91c1c" stroke="#7f1d1d" stroke-width="1"/>' +

      /* Wrapped Christmas Gift Box #3 (Top Gold Box with Red Ribbon) */
      '<g transform="rotate(-11 66 26)">' +
        '<rect x="59" y="19" width="14" height="14" rx="2.2" fill="#f59e0b" stroke="#b45309" stroke-width="1"/>' +
        '<rect x="64.5" y="19" width="3" height="14" fill="#e11d48"/>' +
        '<rect x="59" y="24.5" width="14" height="3" fill="#e11d48"/>' +
        '<path d="M66 19 C63 15 60 17 62.5 19 M66 19 C69 15 72 17 69.5 19" stroke="#e11d48" stroke-width="1.5" stroke-linecap="round"/>' +
      '</g>' +

      /* Wrapped Christmas Gift Box #1 (AMC Sky-Blue Box with White Ribbon) */
      '<rect x="50" y="34" width="18" height="17" rx="2.4" fill="#38bdf8" stroke="#0284c7" stroke-width="1"/>' +
      '<rect x="57.4" y="34" width="3.2" height="17" fill="#ffffff"/>' +
      '<rect x="50" y="40.8" width="18" height="3.2" fill="#ffffff"/>' +
      '<path d="M59 34 C56 30 53 32 55.5 34 M59 34 C62 30 65 32 62.5 34" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round"/>' +

      /* Wrapped Christmas Gift Box #2 (Festive Emerald Box with Gold Ribbon) */
      '<rect x="69" y="31" width="19" height="20" rx="2.4" fill="#10b981" stroke="#047857" stroke-width="1"/>' +
      '<rect x="76.8" y="31" width="3.4" height="20" fill="#fde047"/>' +
      '<rect x="69" y="39" width="19" height="3.4" fill="#fde047"/>' +
      '<path d="M78.5 31 C75.2 26.8 72 28.8 74.8 31 M78.5 31 C81.8 26.8 85 28.8 82.2 31" stroke="#f59e0b" stroke-width="1.6" stroke-linecap="round"/>' +

      /* Jolly Santa Claus seated at front of sleigh */
      '<g>' +
        /* Santa red coat torso & arm */
        '<path d="M92 52 C92 38 99 31 110 31 C118 31 122 36 123 43 L118 52 Z" fill="#e11d48" stroke="#9f1239" stroke-width="1"/>' +
        '<path d="M111 38 L123 39" stroke="#e11d48" stroke-width="5.2" stroke-linecap="round"/>' +
        '<circle cx="124" cy="39" r="3" fill="#0f172a"/>' +
        /* White cuff & coat fur trim */
        '<circle cx="120.5" cy="39" r="2.6" fill="#ffffff"/>' +
        /* Santa head & rosy face */
        '<circle cx="109" cy="24.5" r="7.8" fill="#fed7aa" stroke="#ea580c" stroke-width="0.7"/>' +
        '<circle cx="112.5" cy="23.2" r="1.2" fill="#0f172a"/>' +
        '<circle cx="114.2" cy="25.6" r="1.8" fill="#fda4af" opacity="0.75"/>' +
        /* Fluffy snowy white beard */
        '<path d="M103 27 C103 33 107 38 112.5 37 C116.5 36.2 118.5 31.5 117 27 C114.5 29 107.5 29 103 27 Z" fill="#ffffff" stroke="#bae6fd" stroke-width="0.9"/>' +
        /* Santa flying hat & pom-pom */
        '<path d="M101 21 C100 13 94 11 89 15 C94 17 97 19 101 21 Z" fill="#e11d48" stroke="#9f1239" stroke-width="0.9"/>' +
        '<path d="M101 21 C103 14 111 13 116 19.5 Z" fill="#e11d48" stroke="#9f1239" stroke-width="0.9"/>' +
        '<rect x="100" y="18.5" width="17" height="4.2" rx="2.1" fill="#ffffff" stroke="#bae6fd" stroke-width="0.8"/>' +
        '<circle cx="88.5" cy="15.5" r="3.4" fill="#ffffff" stroke="#bae6fd" stroke-width="0.85"/>' +
      '</g>' +

      /* Ornate Crimson Christmas Sleigh Body & Golden Runners */
      '<path d="M46 47 C48 61 60 66 84 66 L124 66 C133 66 138 59 138 51 C134 51 130 53 126 53 C121 53 119 47 113 47 L93 47 C89 47 88 51 82 51 L55 51 C50 51 48 48 46 47 Z" fill="#e11d48" stroke="#9f1239" stroke-width="1.2" stroke-linejoin="round"/>' +
      /* Gold ornamental top rail & sleigh accent swirl */
      '<path d="M46 47 C48 49 51 51 55 51 L82 51 C88 51 89 47 93 47 L113 47 C119 47 121 53 126 53 C130 53 134 51 138 51" stroke="#fde047" stroke-width="2.1" stroke-linecap="round"/>' +
      '<path d="M62 59 C76 62 96 62 116 58" stroke="#fcd34d" stroke-width="1.4" stroke-linecap="round" opacity="0.85"/>' +
      /* Golden sled runners & struts */
      '<path d="M66 66 L64 73 M114 66 L116 73" stroke="#d97706" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M45 73 L130 73 C140 73 145 68 144 62 C143.5 59.5 140.5 59 139 61" stroke="#f59e0b" stroke-width="3" stroke-linecap="round" fill="none"/>' +
      '<path d="M46 73 L130 73 C139 73 143.5 68.5 143 63" stroke="#fef08a" stroke-width="1" stroke-linecap="round" fill="none"/>' +

      /* Rear Galloping Reindeer (x=156..214) */
      '<g>' +
        /* Back & front legs in mid-air gallop */
        '<path d="M167 52 L156 64 L152 67 M173 53 L165 66" stroke="#78350f" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M192 50 L204 58 L209 55 M188 52 L198 63" stroke="#78350f" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/>' +
        /* Reindeer torso & belly */
        '<ellipse cx="180" cy="48" rx="15" ry="7.8" fill="#a15524" stroke="#78350f" stroke-width="1" transform="rotate(-7 180 48)"/>' +
        '<ellipse cx="180" cy="51.5" rx="10" ry="3.2" fill="#e7bc8e" opacity="0.75" transform="rotate(-7 180 51.5)"/>' +
        /* Tail */
        '<path d="M165 46 L160 42" stroke="#e7bc8e" stroke-width="2.6" stroke-linecap="round"/>' +
        /* Neck & head */
        '<path d="M191 44 L199 31 L209 32 C211.5 32.5 212 35.5 209.5 36.8 L201 38 L196 47 Z" fill="#a15524" stroke="#78350f" stroke-width="0.95" stroke-linejoin="round"/>' +
        /* Festive red harness & gold bell */
        '<path d="M190 42 L198 44" stroke="#e11d48" stroke-width="3.2" stroke-linecap="round"/>' +
        '<circle cx="197.5" cy="45" r="2.1" fill="#fbbf24" stroke="#b45309" stroke-width="0.6"/>' +
        /* Antlers & eye/nose */
        '<path d="M198 31 L195 21 M196 25 L191 22 M197 24 L201 21" stroke="#6b3410" stroke-width="1.6" stroke-linecap="round"/>' +
        '<circle cx="204.2" cy="33.4" r="1.1" fill="#0f172a"/>' +
        '<circle cx="210.5" cy="34.2" r="1.6" fill="#451a03"/>' +
      '</g>' +

      /* Lead Galloping Reindeer — Rudolph with glowing red nose! (x=214..274) */
      '<g>' +
        /* Legs in dynamic forward leap */
        '<path d="M225 46 L214 58 L209 60 M231 47 L223 60" stroke="#78350f" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M250 44 L263 51 L269 47 M246 46 L257 57" stroke="#78350f" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/>' +
        /* Torso & cream belly */
        '<ellipse cx="238" cy="42" rx="15.5" ry="8" fill="#b45d24" stroke="#78350f" stroke-width="1" transform="rotate(-8 238 42)"/>' +
        '<ellipse cx="238" cy="45.6" rx="10.2" ry="3.3" fill="#f1cba0" opacity="0.8" transform="rotate(-8 238 45.6)"/>' +
        /* Tail */
        '<path d="M223 40 L218 35.5" stroke="#f1cba0" stroke-width="2.7" stroke-linecap="round"/>' +
        /* Neck & proud head */
        '<path d="M249 38 L257 24 L268 25 C270.6 25.5 271 28.8 268.4 30 L259.5 31.4 L254 41 Z" fill="#b45d24" stroke="#78350f" stroke-width="0.95" stroke-linejoin="round"/>' +
        /* Festive red harness & gold bell */
        '<path d="M248 36 L256 38.2" stroke="#e11d48" stroke-width="3.4" stroke-linecap="round"/>' +
        '<circle cx="255.8" cy="39.2" r="2.2" fill="#fbbf24" stroke="#b45309" stroke-width="0.6"/>' +
        /* Branched antlers */
        '<path d="M256 24 L253 13 M254 18 L248.5 15 M255 17 L260 13.5 M259 23.5 L263 15.5" stroke="#6b3410" stroke-width="1.65" stroke-linecap="round"/>' +
        '<circle cx="262.6" cy="26.4" r="1.15" fill="#0f172a"/>' +
        /* Glowing red Rudolph nose with baked soft light halo (zero CSS filter lag) */
        '<circle cx="270" cy="27.2" r="7.5" fill="#ef4444" opacity="0.22"/>' +
        '<circle cx="270" cy="27.2" r="4.5" fill="#f87171" opacity="0.42"/>' +
        '<circle cx="269.6" cy="27.2" r="2.6" fill="#ef4444"/>' +
        '<circle cx="268.9" cy="26.4" r="0.8" fill="#ffffff" opacity="0.9"/>' +
      '</g>' +
    '</svg>';

  function mountSantaFlyby() {
    if (isReducedMotion()) return;

    var sky = document.createElement('div');
    sky.id = 'amc-seasonal-santa-sky';
    sky.className = 'amc-santa-sky';
    sky.setAttribute('aria-hidden', 'true');
    sky.setAttribute('data-amc-seasonal', '1');

    var flyer = document.createElement('div');
    flyer.id = 'amc-seasonal-santa';
    flyer.className = 'amc-santa-flyer';
    flyer.innerHTML =
      '<div class="amc-santa-bob">' +
        '<div class="amc-santa-flip">' + SANTA_SLEIGH_SVG + '</div>' +
      '</div>';

    sky.appendChild(flyer);
    document.body.appendChild(sky);
    state.santaSky = sky;
    state.santaFlyer = flyer;
    state.santaPass = 0;

    function launchPass() {
      if (state.season !== 'christmas' || !state.santaFlyer) return;
      if (document.hidden || state.paused) {
        scheduleNextPass(5000);
        return;
      }

      var isMobile = (window.innerWidth || 1280) < 768;
      var dirClass = state.santaPass % 2 === 0 ? 'is-flying-ltr' : 'is-flying-rtl';
      var altitudes = isMobile ? [74, 112, 148] : [86, 132, 178, 108];
      var topPx = altitudes[state.santaPass % altitudes.length];
      var durSec = isMobile ? 7.2 : 8.8;
      state.santaPass += 1;

      flyer.classList.remove('is-flying-ltr', 'is-flying-rtl');
      flyer.style.setProperty('--santa-top', topPx + 'px');
      flyer.style.setProperty('--santa-dur', durSec + 's');
      void flyer.offsetWidth;
      flyer.classList.add(dirClass);

      window.clearTimeout(state.santaEndTimer);
      state.santaEndTimer = window.setTimeout(function () {
        if (!state.santaFlyer) return;
        flyer.classList.remove('is-flying-ltr', 'is-flying-rtl');
        /* Rest 13-18 seconds off-screen before the next pass so GPU stays idle */
        scheduleNextPass(13000 + Math.round(Math.random() * 5000));
      }, Math.round(durSec * 1000) + 180);
    }

    function scheduleNextPass(delayMs) {
      window.clearTimeout(state.santaTimer);
      state.santaTimer = window.setTimeout(launchPass, delayMs);
    }

    state.launchSanta = function () {
      window.clearTimeout(state.santaTimer);
      window.clearTimeout(state.santaEndTimer);
      launchPass();
    };

    /* First graceful flyby starts 3 seconds after load */
    scheduleNextPass(3000);
  }

  /* ------------------------------------------------------------------------
     Theme Registry (Christmas active now; Ramadhan slot ready for swap)
     ------------------------------------------------------------------------ */
  var THEMES = {
    christmas: {
      mount: function () {
        root.setAttribute('data-amc-site', SITE_ID);
        root.setAttribute('data-amc-season', 'christmas');
        mountSnowfall();
        setupCardObserver();
        mountSnowman();
        mountSantaFlyby();
      }
    },
    ramadhan: {
      /* Placeholder slot: nanti cukup isi efek lentera/bulan sabit/ketupat di sini */
      mount: function () {
        root.setAttribute('data-amc-site', SITE_ID);
        root.setAttribute('data-amc-season', 'ramadhan');
      }
    }
  };

  function destroy() {
    if (state.rafId) {
      window.cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    }
    if (state.scanRaf) {
      window.cancelAnimationFrame(state.scanRaf);
      state.scanRaf = 0;
    }
    window.clearTimeout(state.speakTimer);
    window.clearTimeout(state.cheerTimer);
    window.clearTimeout(state.santaTimer);
    window.clearTimeout(state.santaEndTimer);

    state.puffTimers.forEach(function (timer) { window.clearTimeout(timer); });
    state.puffTimers.clear();
    state.paused = false;
    root.removeAttribute('data-amc-fx-paused');
    root.removeAttribute('data-amc-site');
    if (state.observer) {
      state.observer.disconnect();
      state.observer = null;
    }
    while (state.cleanups.length) {
      try { state.cleanups.pop()(); } catch (e) {}
    }

    var injected = document.querySelectorAll('[data-amc-seasonal]');
    for (var i = 0; i < injected.length; i++) {
      if (injected[i].parentNode) injected[i].parentNode.removeChild(injected[i]);
    }
    var capped = document.querySelectorAll('[data-amc-snow-capped], [data-amc-snow-host]');
    for (var j = 0; j < capped.length; j++) {
      capped[j].removeAttribute('data-amc-snow-capped');
      capped[j].removeAttribute('data-amc-snow-host');
    }

    state.canvas = null;
    state.dock = null;
    state.santaSky = null;
    state.santaFlyer = null;
    state.launchSanta = null;
    state.season = 'none';
    root.removeAttribute('data-amc-season');
  }

  function applySeason(name) {
    if (state.season === name) return;
    destroy();
    var normalized = String(name || 'none').toLowerCase();
    if (normalized === 'none' || !THEMES[normalized]) {
      return;
    }
    state.season = normalized;
    THEMES[normalized].mount();
  }

  function boot() {
    var api = window.AMCSeasonal;
    api.getSite = function () { return SITE_ID; };
    api.refresh = function () { if (state.refresh) state.refresh(); };
    api.flySanta = function () { if (state.launchSanta) state.launchSanta(); };
    api.attach(resolveSeason(), applySeason);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();

