(function () {
  'use strict';

  // Transaksi Terbaru dan Top Sultan. Datanya pesanan asli yang sudah lunas,
  // dan nama sudah disensor oleh server.
  const feed = document.getElementById('latestBuyersScroll');
  const board = document.getElementById('dashboardLeaderboardList');
  if (!feed || !board) return;

  const URL_DATA = (window.AMC_HOSTS?.api || 'https://api.amc.web.id') + '/api/public/showcase';
  const CACHE_KEY = 'amc_showcase_v2';
  const POLL = 60000;
  const SLIDE = 6500;
  const TIMEOUT = 10000;
  const status = document.getElementById('latestBuyersStatus');
  const title = document.getElementById('dashboardLeaderboardTitle');
  const subtitle = document.getElementById('dashboardLeaderboardSubtitle');
  const popular = document.getElementById('latestBuyersPopular');
  const tabs = [...document.querySelectorAll('[data-sultan]')];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const zone = 'Asia/Jakarta';
  const clock = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: zone });
  const day = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: zone });
  const monthName = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const monthKey = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', timeZone: zone });
  const rupiah = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID');
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');

  const KINDS = [
    [/followers|likes|views|buzzer|shopee|komentar/, 'Buzzer', 'lb-t-indigo', 'trending-up'],
    [/mobile legends|diamond|mlbb|wdp|honor of kings|valorant/, 'Top Up Game', 'lb-t-violet', 'swords'],
    [/roblox|robux|free fire|pubg|genshin/, 'Top Up Game', 'lb-t-violet', 'gamepad-2'],
    [/canva|picsart|meitu/, 'Desain', 'lb-t-pink', 'palette'],
    [/chatgpt|gemini|claude|grok|leonardo|kiro/, 'AI', 'lb-t-emerald', 'bot'],
    [/netflix|vidio|viu|prime|hbo|wetv/, 'Streaming', 'lb-t-rose', 'tv'],
    [/spotify|music/, 'Musik', 'lb-t-green', 'music-2'],
    [/youtube/, 'Video', 'lb-t-red', 'play-square'],
    [/capcut|alight motion|wink/, 'Edit Video', 'lb-t-amber', 'scissors'],
    [/adobe/, 'Kreatif', 'lb-t-orange', 'pen-tool'],
    [/./, 'Aplikasi', 'lb-t-sky', 'shopping-bag']
  ];
  const RANKS = [
    ['border-amber-400', '#fbbf24', '#b45309'],
    ['border-slate-300', '#94a3b8', '#334155'],
    ['border-amber-700', '#d97706', '#78350f'],
    ['border-sky-300', '#38bdf8', '#0369a1'],
    ['border-sky-200', '#7dd3fc', '#0369a1']
  ];

  let shown = '';
  let latest = null;
  let period = 'month';
  let popularIndex = 0;
  let busy = false;
  let lastTry = 0;
  let visible = !('IntersectionObserver' in window);
  let paused = false;

  function product(item) {
    const service = item.service || 'Layanan AMC';
    const pack = item.package || '';
    return pack.toLowerCase().startsWith(service.toLowerCase()) ? pack : (service + ' ' + pack).trim();
  }

  function ago(seconds) {
    const minutes = Math.floor((Date.now() / 1000 - seconds) / 60);
    if (minutes < 1) return 'Baru saja';
    if (minutes < 60) return minutes + ' menit yang lalu';
    if (minutes < 1440) return Math.floor(minutes / 60) + ' jam yang lalu';
    if (minutes < 10080) return Math.floor(minutes / 1440) + ' hari yang lalu';
    return day.format(seconds * 1000);
  }

  const note = (text, retry) =>
    '<div class="text-sm text-slate-500 py-4 px-2 text-center w-full">' + esc(text) +
    (retry ? '<br><button type="button" data-showcase-retry class="interactable mt-2 text-xs font-extrabold text-sky-700 bg-sky-50 border border-sky-200 px-4 py-2 rounded-full">Coba lagi</button>' : '') +
    '</div>';

  function card(item) {
    const name = product(item);
    const [, label, tone, icon] = KINDS.find(([test]) => test.test(name.toLowerCase()));
    return '<article class="latest-buyer-card ' + tone + '">' +
      '<div class="lb-top"><span class="lb-avatar" aria-hidden="true">' + esc(item.name.charAt(0).toUpperCase()) + '</span>' +
      '<div class="min-w-0 flex-1"><p class="font-black text-slate-900 text-sm leading-tight truncate">' + esc(item.name) + '</p>' +
      '<p class="lb-done">Lunas</p></div>' +
      '<span class="latest-buyer-icon lb-ico" aria-hidden="true"><i data-lucide="' + icon + '" class="w-4 h-4"></i></span></div>' +
      '<p class="lb-service">' + esc(name) + '</p>' +
      '<div class="lb-foot"><span class="lb-chip">' + label + '</span>' +
      '<span class="lb-time" data-at="' + Number(item.at) + '"><span class="lb-tt">' + ago(item.at) + '</span></span></div></article>';
  }

  function row(person, index) {
    const [border, from, to] = RANKS[index] || RANKS[3];
    const fill = 'background:linear-gradient(135deg,' + from + ' 0%,' + to + ' 100%)';
    const initials = person.name.replace(/\*/g, '').slice(0, 2).toUpperCase();
    return '<li class="layanan-favorit-item amc-lb-row-enter" style="--amc-stagger:' + index + '">' +
      '<div class="relative w-11 h-11 flex-shrink-0" aria-hidden="true">' +
      '<div class="w-11 h-11 rounded-2xl text-white font-black text-xs flex items-center justify-center border-2 ' + border + ' shadow-sm" style="' + fill + '">' + esc(initials) + '</div>' +
      '<span class="absolute -bottom-1 -right-1 w-5 h-5 rounded-full text-white font-black text-[10px] flex items-center justify-center shadow border-2 border-white" style="background:' + to + '">' + (index + 1) + '</span></div>' +
      '<div class="flex-1 min-w-0"><p class="font-extrabold text-slate-900 text-sm leading-tight truncate">' + esc(person.name) + '</p>' +
      '<p class="text-xs text-slate-500 mt-0.5">' + (person.estimated ? 'Pelanggan lama' : Number(person.orders) + ' pesanan') + '</p></div>' +
      '<p class="text-sky-700 font-extrabold text-sm flex-shrink-0">' + rupiah(person.spent_rp) + '</p></li>';
  }

  const isCurrent = () => latest.month === monthKey.format(Date.now()).slice(0, 7);
  const monthLabel = () => monthName.format(Date.parse(latest.month + '-01T00:00:00Z'));

  function showBoard() {
    const all = period === 'all';
    const people = all ? latest.all_time : latest.top;
    const month = isCurrent() ? 'Bulan Ini' : monthLabel();
    title.textContent = 'Top Sultan ' + (all ? 'Sepanjang Masa' : month);
    subtitle.textContent = all
      ? 'Termasuk pesanan manual sebelum ada bot, nilainya perkiraan. Nama disamarkan.'
      : 'Belanja terbanyak di website, Telegram, dan WhatsApp. Nama disamarkan.';
    tabs.forEach((tab) => {
      tab.setAttribute('aria-pressed', String(tab.dataset.sultan === period));
      if (tab.dataset.sultan === 'month') tab.textContent = month;
    });
    board.innerHTML = people.length
      ? '<ol class="space-y-1" style="list-style:none;margin:0;padding:0">' + people.map(row).join('') + '</ol>'
      : note('Belum ada pesanan bulan ini. Jadilah sultan pertama.');
  }

  function showPopular() {
    const items = latest?.popular || [];
    popular.hidden = !items.length;
    if (!items.length) return;
    const item = items[popularIndex++ % items.length];
    popular.textContent = 'Laris ' + (isCurrent() ? 'bulan ini' : monthLabel()) + ': ' + product(item) + ', ' + Number(item.sold) + ' pesanan lunas';
  }

  function show(data) {
    status.hidden = !data.updated_at;
    status.textContent = 'Diperbarui ' + clock.format(data.updated_at * 1000) + ' WIB';
    const key = JSON.stringify([data.month, data.recent, data.top, data.all_time, data.popular]);
    if (key === shown) return times();
    shown = key;
    latest = data;
    feed.setAttribute('aria-busy', 'false');
    feed.innerHTML = data.recent.length ? data.recent.map(card).join('') : note('Belum ada transaksi.');
    showPopular();
    showBoard();
    if (typeof window.renderOrderIcons === 'function') window.renderOrderIcons();
  }

  function times() {
    feed.querySelectorAll('.lb-time').forEach((el) => {
      const text = ago(Number(el.dataset.at));
      if (el.textContent !== text) el.firstElementChild.textContent = text;
    });
  }

  const valid = (d) => d && Array.isArray(d.recent) && Array.isArray(d.top) &&
    Array.isArray(d.all_time) && Array.isArray(d.popular) && /^\d{4}-\d{2}$/.test(d.month) &&
    d.recent.concat(d.top, d.all_time).every((x) => x && typeof x.name === 'string');

  async function load() {
    if (busy) return;
    busy = true;
    lastTry = Date.now();
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), TIMEOUT);
    try {
      const response = await fetch(URL_DATA, { credentials: 'omit', signal: abort.signal });
      const data = response.ok ? await response.json() : null;
      if (!valid(data)) throw new Error('showcase_unavailable');
      try { sessionStorage.setItem(CACHE_KEY, JSON.stringify(data)); } catch (_) {}
      show(data);
    } catch (_) {
      if (!shown) {
        feed.setAttribute('aria-busy', 'false');
        feed.innerHTML = note('Transaksi terbaru belum bisa dimuat.', true);
        board.innerHTML = note('Daftar belum bisa dimuat.', true);
      }
    } finally {
      clearTimeout(timer);
      busy = false;
    }
  }

  function refresh() {
    if (!visible || document.hidden) return;
    times();
    if (Date.now() - lastTry >= POLL) load();
  }

  function slide() {
    if (paused || !visible || document.hidden || reduceMotion.matches || document.documentElement.dataset.amcSeasonalFx === 'off') return;
    showPopular();
    const first = feed.querySelector('.latest-buyer-card');
    const end = feed.scrollWidth - feed.clientWidth;
    if (!first || end < 5) return;
    const next = feed.scrollLeft + first.offsetWidth + 12;
    feed.scrollTo({ left: feed.scrollLeft >= end - 4 ? 0 : Math.min(end, next), behavior: 'smooth' });
  }

  feed.tabIndex = 0;
  feed.setAttribute('role', 'region');
  feed.setAttribute('aria-labelledby', 'latestBuyersTitle');
  for (const name of ['pointerenter', 'focusin', 'touchstart']) feed.addEventListener(name, () => { paused = true; }, { passive: true });
  for (const name of ['pointerleave', 'focusout']) feed.addEventListener(name, () => { paused = false; }, { passive: true });
  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-showcase-retry]')) load();
    const tab = event.target.closest('[data-sultan]');
    if (tab && latest) {
      period = tab.dataset.sultan;
      showBoard();
    }
  });

  try {
    const saved = JSON.parse(sessionStorage.getItem(CACHE_KEY));
    if (valid(saved)) show(saved);
  } catch (_) {}
  if ('IntersectionObserver' in window) {
    const seen = new Set();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) seen[entry.isIntersecting ? 'add' : 'delete'](entry.target);
      visible = seen.size > 0;
      refresh();
    }, { rootMargin: '200px' });
    observer.observe(feed);
    observer.observe(board);
  } else refresh();
  document.addEventListener('visibilitychange', refresh);
  setInterval(refresh, 30000);
  setInterval(slide, SLIDE);
})();
