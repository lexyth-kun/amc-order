/*
 * AMC Reseller dashboard for order.amc.web.id.
 * Talks to the central reseller service with the signed-in Firebase ID token.
 * Never stores API keys or prices in the browser: every amount shown comes from the server,
 * and a full API key exists only inside the one dialog that reveals it.
 */
(function () {
  'use strict';
  const script = document.currentScript;
  const API = window.AMC_HOSTS?.api || 'https://api.amc.web.id';
  const DOCS = window.AMC_HOSTS?.docs || 'https://docs.amc.web.id';
  const state = { uid: null, config: null, me: null, orders: null, book: null, timer: 0 };

  const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const when = (s) => (s ? new Date(s * 1000).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''));
  const icon = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const I = {
    plus: icon('<path d="M12 5v14M5 12h14"/>'),
    copy: icon('<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'),
    key: icon('<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>'),
    book: icon('<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>'),
    refresh: icon('<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>'),
    link: icon('<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>'),
    wallet: icon('<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>'),
    users: icon('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m16 11 2 2 4-4"/>'),
    home: icon('<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'),
    tag: icon('<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z"/><circle cx="7.5" cy="7.5" r="1.5"/>'),
    receipt: icon('<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z"/><path d="M16 8H8M16 12H8M12 16H8"/>'),
    crown: icon('<path d="m2 7 4.5 4L12 4l5.5 7L22 7l-2 12H4z"/>'),
    code: icon('<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>'),
    qr: icon('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>'),
    trend: icon('<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>'),
    external: icon('<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>'),
  };
  const TONE = { completed: 'ok', paid: 'ok', refunded: 'bad', failed: 'bad', expired: 'bad', cancelled: 'bad', pending_review: 'warn', review: 'warn', pending: 'warn' };
  // Card header used everywhere: sky-50 icon tile, bold title, muted description (same as Owner Tools cards).
  const head = (ic, title, desc, side) => '<div class="rsl-card-head"><span class="rsl-ico">' + ic + '</span><div><h3 class="rsl-title">' + title + '</h3>' + (desc ? '<p class="rsl-desc">' + desc + '</p>' : '') + '</div>' + (side || '') + '</div>';
  const panel = (ic, title, desc, body, side) => '<section class="rsl-panel">' + head(ic, title, desc, side) + body + '</section>';
  const TYPE = { deposit: 'Deposit', membership_lifetime: 'Daftar Mitra lifetime', membership_deposit: 'Daftar Mitra + deposit', purchase: 'Pembelian' };
  const STATUS = { processing: 'Diproses', completed: 'Selesai', pending_review: 'Dicek admin', refunded: 'Refund', pending: 'Menunggu bayar', paid: 'Lunas', expired: 'Kedaluwarsa', cancelled: 'Dibatalkan', review: 'Dicek admin', failed: 'Gagal' };
  const ENTRY = { DEPOSIT: 'Deposit', PURCHASE: 'Pembelian', REFUND: 'Pengembalian dana', REVERSAL: 'Koreksi', ADJUSTMENT: 'Penyesuaian admin', MIGRATION: 'Pindahan saldo' };

  function user() {
    return window.AMCFirebaseAccount && window.AMCFirebaseAccount.currentUser;
  }

  class ApiError extends Error {
    constructor(status, code, message, details) {
      super(message || code);
      this.status = status;
      this.code = code;
      this.details = details;
    }
  }

  async function call(path, opts) {
    opts = opts || {};
    const u = user();
    const headers = { Accept: 'application/json' };
    if (u && typeof u.getIdToken === 'function') headers.Authorization = 'Bearer ' + (await u.getIdToken(Boolean(opts.fresh)));
    if (opts.body) headers['Content-Type'] = 'application/json';
    if (opts.idem) headers['Idempotency-Key'] = opts.idem;
    let res;
    try {
      res = await fetch(API + (opts.base || '/api/web/reseller/') + path, { method: opts.body ? 'POST' : 'GET', headers, body: opts.body ? JSON.stringify(opts.body) : undefined, credentials: 'omit', cache: 'no-store' });
    } catch (_) {
      throw new ApiError(0, 'network', 'Koneksi ke server AMC terputus. Periksa internet lalu coba lagi.');
    }
    const json = await res.json().catch(() => null);
    if (path !== 'config' && u?.uid !== user()?.uid) throw new Error('Sesi berubah. Silakan muat ulang.');
    if (!res.ok || !json || json.success === false) {
      const err = (json && json.error) || {};
      throw new ApiError(res.status, err.code || 'error', err.message || 'Permintaan gagal (' + res.status + ')', err.details);
    }
    return json.data;
  }

  // Sensitive actions need a sign-in from the last few minutes.
  async function withReauth(fn) {
    try {
      return await fn();
    } catch (err) {
      if (!(err instanceof ApiError) || err.code !== 'reauth_required') throw err;
      const ok = await reauth();
      if (!ok) throw new ApiError(401, 'reauth_cancelled', 'Konfirmasi login dibatalkan.');
      return fn();
    }
  }

  async function reauth() {
    const u = user();
    const acc = window.AMCFirebaseAccount;
    if (!u || !acc) return false;
    const google = (u.providerData || []).some((p) => p.providerId === 'google.com');
    const ok = await confirmSheet('Masuk ulang untuk konfirmasi', '<p class="rsl-note">Demi keamanan, tindakan ini perlu login ulang. ' + (google ? 'Jendela login Google akan terbuka.' : 'Masukkan password akun ' + esc(u.email || '') + '.') + '</p>' + (google ? '' : '<label class="rsl-field">Password<input class="rsl-input" type="password" name="pw" autocomplete="current-password" required></label>'), google ? 'Login dengan Google' : 'Konfirmasi');
    if (!ok) return false;
    try {
      if (google) await acc.login();
      else await acc.loginWithEmail({ identifier: u.email, password: ok.pw });
      await user().getIdToken(true);
      return true;
    } catch (_) {
      toast('Login ulang gagal. Coba lagi.', 'bad');
      return false;
    }
  }

  // ---------- small UI primitives ----------
  function dialog(html, onMount) {
    const d = document.createElement('dialog');
    d.className = 'rsl rsl-dialog';
    d.innerHTML = '<form method="dialog" class="rsl-dialog-body">' + html + '</form>';
    document.body.appendChild(d);
    d.addEventListener('close', () => setTimeout(() => d.remove(), 50));
    if (onMount) onMount(d);
    d.showModal();
    return d;
  }

  function confirmSheet(title, bodyHtml, confirmLabel, danger) {
    return new Promise((resolve) => {
      dialog('<h2>' + esc(title) + '</h2>' + bodyHtml + '<div class="rsl-actions"><button class="rsl-btn ' + (danger ? 'rsl-btn-danger' : 'rsl-btn-primary') + '" value="ok">' + esc(confirmLabel) + '</button><button class="rsl-btn" value="cancel" formnovalidate>Batal</button></div>', (d) => {
        d.addEventListener('close', () => {
          if (d.returnValue !== 'ok') return resolve(null);
          resolve(Object.fromEntries(new FormData(d.querySelector('form'))) || {});
        });
      });
    });
  }

  function toast(msg, kind) {
    if (typeof window.showCustomAlert === 'function' && kind === 'bad') return window.showCustomAlert('Reseller AMC', msg);
    const t = document.createElement('div');
    t.className = 'rsl rsl-toast';
    t.setAttribute('role', 'status');
    t.innerHTML = '<div class="rsl-alert"' + (kind ? ' data-kind="' + kind + '"' : '') + '>' + esc(msg) + '</div>';
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 3600);
  }

  async function copy(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      toast((label || 'Teks') + ' disalin');
    } catch (_) {
      toast('Salin manual: pilih teks lalu salin.', 'warn');
    }
  }

  // ---------- data ----------
  async function loadConfig() {
    if (state.config) return state.config;
    try {
      state.config = { join_deposit_min: 100000, ...await call('config') };
    } catch (_) {
      state.config = { enabled: false };
    }
    return state.config;
  }

  const el = id => document.getElementById(id);
  const isMember = () => Boolean(user()?.uid && state.uid === user().uid && state.me?.status === 'ACTIVE' && ['MITRA', 'KELUARGA'].includes(state.me.tier));
  const locked = () => Boolean(user() && (state.uid !== user().uid || !state.me || isMember()));
  const tier = () => isMember() ? tierName(state.me.tier) : 'Reguler';
  const balance = () => isMember() ? Number(state.me.balance) : null;

  async function loadMe() {
    if (!user()) return null;
    if (state.loading) return state.loading;
    const request = call('me').then(me => {
      if (state.loading !== request) throw Error('Sesi berubah.');
      const changed = me.tier !== state.me?.tier || me.status !== state.me?.status;
      const previous = state.me;
      state.me = me;
      state.error = null;
      if (changed || isMember()) syncPayMethod();
      renderDeposit();
      window.refreshWalletDisplay?.();
      if (changed) {
        window.updateMobileBuyBar?.();
        if (previous) window.loadOwnUserLevel?.();
      }
      if (changed || previous?.balance !== me.balance) {
        clearSummary();
        window.updateSummary?.();
      }
      return me;
    }).catch(err => {
      if (state.loading === request) {
        state.error = err.message;
        syncPayMethod();
        renderDeposit();
      }
      throw err;
    }).finally(() => {
      if (state.loading === request) state.loading = null;
    });
    state.loading = request;
    return request;
  }

  async function catalog() {
    const me = state.me || await loadMe();
    if (!isMember()) return { tier: 'REGULER', prices: {} };
    // Firebase projects Mitra only. Never substitute this price for Keluarga.
    const data = await call('catalog').catch(async err => {
      if (me.tier !== 'MITRA' || !window.AMCFirebaseAccount.readPartnerPrices) throw err;
      return { tier: me.tier, prices: await window.AMCFirebaseAccount.readPartnerPrices() };
    });
    if (data.tier !== me.tier) {
      await loadMe();
      if (data.tier !== state.me?.tier) throw Error('Tier berubah. Muat ulang katalog.');
    }
    return data;
  }

  // ---------- rendering ----------
  const pane = () => document.getElementById('resellerPane');

  async function render() {
    const root = pane();
    if (!root) return;
    root.classList.add('rsl');
    const cfg = await loadConfig();
    if (!cfg.enabled) {
      if (window.AMCOwnerLoggedIn && user()) {
        root.innerHTML = '<div class="rsl-stack">' + panel(I.tag, 'Persiapan harga reseller', 'Program masih ditutup untuk pelanggan. Atur harga Mitra dan Keluarga sebelum peluncuran.', '') + '<div id="setupPrices"></div></div>';
        return loadOwner(root.querySelector('#setupPrices'), true);
      }
      root.innerHTML = panel(I.users, 'Reseller &amp; API AMC', 'Program reseller sedang disiapkan. Pantau pengumuman di channel AMC untuk tanggal pembukaannya.', '');
      return;
    }
    if (!user()) {
      root.innerHTML = '<div class="rsl-stack">' + panel(I.users, 'Reseller &amp; API AMC', 'Belanja pakai saldo dengan harga Mitra atau Keluarga di website, Bot Telegram, Bot WA, dan API.',
        '<div class="rsl-grid rsl-grid-2">' + tierCard('Mitra', joinCopy()) + tierCard('Keluarga', keluargaCopy()) + '</div>' +
        '<div class="rsl-actions rsl-mt-lg"><button class="rsl-btn rsl-btn-primary" data-act="login">Masuk untuk lihat saldo</button><a class="rsl-btn" href="' + esc(DOCS) + '" target="_blank" rel="noopener">' + I.book + 'Dokumentasi API</a></div>') + '</div>';
      return;
    }
    if (!state.me) {
      root.innerHTML = '<section class="rsl-panel rsl-stack" aria-busy="true"><div class="rsl-skeleton w40"></div><div class="rsl-skeleton w60"></div></section>';
      try {
        await loadMe();
      } catch (err) {
        root.innerHTML = panel(I.users, 'Reseller &amp; API AMC', '', '<div class="rsl-alert" data-kind="bad">' + esc(err.message) + '</div><div class="rsl-actions rsl-mt"><button class="rsl-btn" data-act="reload">' + I.refresh + 'Muat ulang</button></div>');
        return;
      }
    }
    const me = state.me;
    const p = me.keluarga_progress || {spend: me.total_spend || 0, spend_target: 1500000};
    const linked = me.linked || [];
    const progress = me.tier === 'KELUARGA'
      ? '<p class="rsl-note rsl-mt">Kamu sudah mencapai tier Keluarga.</p>'
      : meter('Menuju Keluarga', rp(p.spend) + ' dari ' + rp(p.spend_target), p.spend / p.spend_target) +
        '<p class="rsl-note">Dihitung dari belanja selesai setelah refund.</p>';
    const shortcuts = [['order-aplikasi', 'Katalog', I.tag], ['deposit', 'Menu Deposit', I.wallet], ['history', 'Riwayat Pesanan', I.receipt]];
    root.innerHTML = '<div class="rsl-stack"><section class="rsl-panel rsl-hero">' +
      head(I.crown, 'Status Membership', esc(me.name || 'Akun AMC'), '<span class="rsl-tier">' +
        (me.status === 'SUSPENDED' ? 'Ditangguhkan' : esc(tierName(me.tier))) + '</span>') +
      '<div class="rsl-balance-row"><div><p class="rsl-label">Saldo Reseller</p><p class="rsl-balance">' + rp(me.balance) + '</p></div>' +
      '<div class="rsl-actions">' + shortcuts.map(([target,label,ic]) =>
        '<button type="button" class="rsl-btn" data-act="goto" data-view="' + target + '">' + ic + label + '</button>').join('') + '</div></div>' +
      progress + '<div id="rslJoin"></div></section><div id="rslApi"></div>' +
      panel(I.link, 'Hubungkan Bot', isMember() ? 'Buat kode sekali pakai untuk menggunakan saldo yang sama di bot. Kode berlaku 10 menit.' : 'Tersedia untuk Mitra dan Keluarga aktif.',
        isMember() ? '<div class="rsl-actions">' + [['telegram','Telegram'],['whatsapp','WhatsApp']].map(([provider,name]) =>
          '<button class="rsl-btn" data-act="link" data-provider="' + provider + '"' + (linked.includes(provider) ? ' disabled' : '') + '>' +
          (linked.includes(provider) ? name + ' terhubung' : 'Hubungkan ' + name) + '</button>').join('') +
          (linked.includes('telegram') ? '<button class="rsl-btn" data-act="movewallet">Pindahkan saldo lama Telegram</button>' : '') +
          '</div><div id="rslLink"></div>' : '') + '</div>';
    if (!isMember() && me.status === 'ACTIVE') renderMembership(el('rslJoin'));
    renderApi(el('rslApi'));
    if (state.topup?.status === 'pending' && !isMember()) showQr(state.topup);
  }

  const joinCopy = () => 'Daftar gratis dengan deposit awal minimal <b>Rp100.000</b> yang seluruhnya menjadi saldo belanja, atau bayar <b>Rp25.000</b> sekali untuk akses seumur hidup.';
  const keluargaCopy = () => 'Berlaku saat total belanja selesai mencapai <b>Rp1.500.000</b> setelah refund dari website, bot, WhatsApp, atau pesanan manual terverifikasi. Isi saldo dan biaya daftar tidak dihitung. Owner juga dapat menaikkan tier secara manual.';
  const tierCard = (name, copy) => '<div class="rsl-box"><span class="rsl-pill"' + (name === 'Keluarga' ? ' data-tone="brand"' : '') + '>' + name + '</span><p class="rsl-note rsl-mt">' + copy + '</p></div>';

  const tierName = (t) => ({ REGULER: 'Reguler', MITRA: 'Mitra', KELUARGA: 'Keluarga' }[t] || t);

  function meter(label, value, ratio) {
    const r = Math.max(0, Math.min(1, Number(ratio) || 0));
    return '<div class="rsl-meter"><div class="rsl-meter-top"><span>' + label + '</span><span>' + value + '</span></div><div class="rsl-meter-bar" role="progressbar" aria-label="' + esc(label) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(r * 100) + '"><span style="transform:scaleX(' + r + ')"></span></div></div>';
  }

  // Keep central data out of legacy warranty, notification and leaderboard processing.
  async function history(deposits) {
    if (!user()) return;
    try {
      const me = await loadMe();
      if (!me || me.status !== 'ACTIVE') return;
      const [orders, book] = await Promise.allSettled([call('orders'), deposits ? call('mutations') : null]);
      if (me.account_id !== state.me?.account_id) return;
      if (orders.status === 'fulfilled') state.orders = orders.value;
      if (deposits && book.status === 'fulfilled') state.book = book.value;
      if (orders.status === 'rejected' || book.status === 'rejected') throw Error();
    } catch (_) {
      if (user()) toast('Riwayat pusat belum lengkap. Tekan refresh untuk mencoba lagi.', 'warn');
    } finally {
      if (deposits) window.renderMyDepositList?.(window.AMCUserDeposits);
      else window.renderUserOrderList?.(window.AMCUserOrders || []);
    }
  }

  function mergeHistory(legacy, deposits) {
    if (!user() || state.uid !== user().uid) return legacy;
    const orders = state.orders || state.me?.recent_orders || [];
    const rows = orders.filter(o => deposits ? o.type !== 'purchase' : o.type === 'purchase');
    const ids = new Set(rows.map(o => o.transaction_id));
    const combined = legacy.filter(item => !ids.has(item.orderId || item.id));
    const entries = deposits ? state.book || [] : [];
    const credits = new Map(entries.filter(m => m.entry_type === 'DEPOSIT').map(m => [m.reference, m]));
    for (const o of rows) {
      const credit = credits.get(o.transaction_id);
      combined.push({ central: { ...o, credit }, createdAt: (credit?.created_at || o.created_at) * 1000 });
    }
    for (const m of entries) {
      if (m.entry_type === 'DEPOSIT' && ids.has(m.reference)) continue;
      combined.push({ central: m, createdAt: m.created_at * 1000 });
    }
    const time = row => new Date(row.createdAt || row.updatedAt || 0).getTime() || 0;
    return combined.sort((a,b) => time(b) - time(a));
  }

  function historyRow(o) {
    const purchase = o.type === 'purchase';
    const entry = o.entry_type;
    const source = String(o.source).toLowerCase();
    const channel = source === 'api' ? 'API' : source === 'web' ? 'Web' : 'Bot';
    const title = entry ? ENTRY[entry] || entry : purchase ? o.product + ' · ' + o.variation : TYPE[o.type] || o.type;
    const amount = entry ? (o.amount > 0 ? '+' : '−') + rp(Math.abs(o.amount)) : rp(o.total ?? o.amount);
    const ledger = entry ? o : o.credit;
    const id = esc(o.transaction_id || o.reference);
    const action = purchase && o.status === 'completed' ? 'delivery' : o.status === 'pending' && o.qris_image_url ? 'showqr' : '';
    return '<article class="rsl rsl-panel rsl-record"><div><div class="rsl-actions">' +
      (purchase ? '<span class="rsl-pill">' + channel + '</span>' : '') +
      (entry ? '' : '<span class="rsl-status" data-tone="' + (TONE[o.status] || '') + '">' + esc(STATUS[o.status] || o.status) + '</span>') +
      '<b>' + amount + '</b></div><h3 class="rsl-title">' + esc(title) + '</h3>' +
      '<p class="rsl-note">' + id + ' · ' + when(ledger?.created_at || o.created_at) + '</p>' +
      (ledger ? '<p class="rsl-note">Saldo akhir ' + rp(ledger.balance_after) + '</p>' : '') + '</div>' +
      (action ? '<button type="button" class="rsl-btn" data-act="' + action + '" data-id="' + id + '">' + (purchase ? 'Lihat akun' : 'Lihat QRIS') + '</button>' : '') +
      '</article>';
  }

  const TOPUP_MIN = 10000;
  const TOPUP_MAX = 10000000;

  function renderDeposit() {
    const root = el('resellerDeposit');
    const central = locked();
    root.hidden = !central;
    el('regularDeposit').hidden = central;
    el('regularDepositColumns').hidden = central;
    if (!central) return root.replaceChildren();
    if (!isMember()) {
      root.innerHTML = state.error ? retry('Saldo belum bisa dimuat.') : '<p role="status">Memuat saldo…</p>';
      return;
    }
    // A wallet refresh must not erase a typed amount, an invoice or input focus.
    if (!el('rslDepositBalance') || Boolean(el('rslTopup')) !== Boolean(state.me.features.topup)) {
      root.innerHTML = panel(I.wallet, 'Saldo Reseller', 'Isi saldo lewat QRIS AMC Pay.',
        '<p id="rslDepositBalance" class="rsl-balance" aria-live="polite"></p>' +
        (state.me.features.topup ? '<form id="rslTopup" class="rsl-grid rsl-mt-lg" aria-label="Isi Saldo Reseller" novalidate>' +
        '<fieldset><legend class="rsl-label">Nominal cepat</legend><div class="rsl-chips rsl-mt">' +
        [10000,25000,50000,100000,250000,500000].map(n => '<button type="button" class="rsl-chip" data-act="amount" data-n="' + n + '" aria-pressed="false">' + rp(n) + '</button>').join('') +
        '</div></fieldset><div class="rsl-field"><label for="rslAmount">Nominal deposit</label>' +
        '<span class="rsl-money"><input class="rsl-input clean-input" id="rslAmount" name="amount" type="text" inputmode="numeric" pattern="[0-9]+" autocomplete="off" required aria-describedby="rslLimits rslAmountError" placeholder="Contoh 12000"></span>' +
        '<p class="rsl-note" id="rslLimits">Rp10.000 sampai Rp10.000.000. Masukkan angka tanpa titik atau koma.</p>' +
        '<p id="rslAmountError" role="alert"></p></div>' +
        '<button type="submit" class="rsl-btn rsl-btn-primary rsl-btn-block">' + I.qr + 'Buat QRIS deposit</button>' +
        '<p class="rsl-note">Total pembayaran bisa bertambah beberapa rupiah untuk kode unik.</p></form>'
        : '<p class="rsl-note">Deposit sementara ditutup admin.</p>') + '<div id="rslDepositQr"></div>');
    }
    el('rslDepositBalance').textContent = rp(balance());
  }

  function setAmount(value) {
    const input = el('rslAmount');
    if (!input) return;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function openDeposit() {
    renderDeposit();
    if (user()) loadMe().catch(() => toast('Gagal memperbarui saldo.', 'warn'));
    if (!el('depositTabRiwayatContent').classList.contains('hidden')) history(true);
  }

  function goDeposit(amount) {
    window.setOrderTab('deposit', { skipScroll: true });
    window.switchDepositTab('baru');
    if (amount) setAmount(amount);
    const input = el('rslAmount');
    input?.focus({ preventScroll: true });
    (input || el('depositPane')).scrollIntoView({ block: 'center' });
  }

  function shortfall(total, available) {
    const lack = Math.ceil(Math.max(0, total - available));
    if (!lack) return '';
    const amount = Math.max(TOPUP_MIN, lack);
    const small = lack < TOPUP_MIN;
    const note = small ? ' Minimal topup Rp10.000 — sisa ' + rp(amount - lack) + ' tetap masuk ke saldo kamu.' : '';
    const label = small ? 'Isi Saldo ' + rp(amount) : 'Isi Saldo Kekurangan (' + rp(amount) + ')';
    return '<div class="rsl-alert" data-kind="warn">Saldo kurang ' + rp(lack) + '.' + note + '</div>' +
      (state.me.features.topup && amount <= TOPUP_MAX
        ? '<button type="button" class="rsl-btn rsl-btn-primary rsl-btn-block rsl-mt" data-act="fund" data-n="' + amount + '">' + label + ' via QRIS</button>'
        : '<p class="rsl-note">' + (amount > TOPUP_MAX ? 'Maksimal Rp10.000.000 per topup. Isi saldo bertahap di menu Deposit.' : 'Deposit sementara ditutup.') + '</p>');
  }

  function showQr(o) {
    const box = el(isMember() ? 'rslDepositQr' : 'rslQr');
    if (!box) return;
    clearInterval(state.timer);
    if (!o.qris_image_url) {
      box.innerHTML = '<div class="rsl-alert rsl-mt" data-kind="warn">QRIS belum terbentuk. Tekan Buat QRIS deposit lagi untuk mencoba ulang dengan pesanan yang sama.</div>';
      return;
    }
    box.innerHTML = '<div class="rsl-qr"><img src="' + esc(o.qris_image_url) + '" alt="Kode QRIS untuk membayar ' + esc(rp(o.total_payment)) + '" width="260" height="260">' +
      '<p>Bayar tepat <b>' + rp(o.total_payment) + '</b></p><p class="rsl-countdown" id="rslCount" aria-live="off"></p>' +
      '<p class="rsl-note">' + esc(o.transaction_id) + '</p><button type="button" class="rsl-btn" data-act="checktopup">' + I.refresh + 'Cek status pembayaran</button></div>';
    const tick = () => {
      const left = (o.expires_at || 0) - Math.floor(Date.now() / 1000);
      const el = document.getElementById('rslCount');
      if (!el) return clearInterval(state.timer);
      if (left <= 0) {
        state.topupKey = state.joinKey = null;
        el.textContent = 'Waktu bayar habis. Buat QRIS baru bila belum membayar.';
        clearInterval(state.timer);
        return;
      }
      el.textContent = 'Sisa waktu ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
    };
    tick();
    state.timer = setInterval(tick, 1000);
  }

  async function submitTopup(form) {
    if (!isMember() || !state.me.features.topup) return;
    const input = form.elements.amount;
    const amount = Number(input.value);
    if (!/^[0-9]+$/.test(input.value) || !Number.isSafeInteger(amount) || amount < TOPUP_MIN || amount > TOPUP_MAX) {
      input.setAttribute('aria-invalid', 'true');
      el('rslAmountError').textContent = 'Masukkan angka rupiah bulat, minimal Rp10.000 dan maksimal Rp10.000.000.';
      input.focus();
      return;
    }
    const btn = form.querySelector('button.rsl-btn-primary');
    if (btn.disabled) return;
    btn.disabled = true;
    // Same key while the amount stays the same, so a retry never opens a second invoice.
    if (!state.topupKey || state.topupKey.amount !== amount) state.topupKey = { amount, key: uuid() };
    try {
      state.topup = await call('topup', { body: { amount }, idem: state.topupKey.key });
      if (state.topup.status !== 'pending') {
        state.topupKey = null;
        await checkTopup();
        return;
      }
      window.AMCActivity?.log('buat_deposit', state.topup.transaction_id, 'Saldo Reseller · ' + rp(amount));
      showQr(state.topup);
      el('rslDepositQr').scrollIntoView({block:'center'});
      history(true);
    } catch (err) {
      toast(err.message, 'bad');
    } finally {
      btn.disabled = false;
    }
  }

  async function checkTopup(id) {
    try {
      const o = await call('orders/' + (id || (state.topup && state.topup.transaction_id)));
      if (o.status === 'paid') {
        state.topup = null;
        state.topupKey = null;
        clearInterval(state.timer);
        state.joinKey = null;
        el('rslDepositQr')?.replaceChildren();
        toast('Pembayaran diterima. Status akun diperbarui.');
        history(true);
        await loadMe();
        render();
      } else if (['expired','cancelled','failed'].includes(o.status)) {
        state.topupKey = state.joinKey = state.topup = null;
        clearInterval(state.timer);
        el('rslDepositQr')?.replaceChildren();
        el('rslQr')?.replaceChildren();
        toast(STATUS[o.status] + '. Buat QRIS baru.', 'warn');
      } else if (o.status === 'review') toast('Pembayaran sedang dicek admin. Saldo masuk setelah dicocokkan.', 'warn');
      else toast('Status: ' + (STATUS[o.status] || o.status) + '.');
    } catch (err) {
      toast(err.message, 'bad');
    }
  }

  // Confirmation before spending saldo: price, quantity, total and the balance left over.
  async function checkout(selection) {
    const {query} = selection;
    let qty = 1;
    let quote;
    let email = el('inputEmail')?.value || user()?.email || '';
    const idem = uuid();
    const load = async () => {
      const next = await call('quote?' + new URLSearchParams({ ...query, quantity: String(qty) }));
      if (state.selection !== selection) throw Error('Pilihan paket berubah.');
      if (next.tier !== state.me?.tier || next.unit_price !== selection.quote.unit_price) {
        clearSummary();
        await loadMe();
        window.updateSummary?.();
        throw Error('Harga berubah. Periksa kembali ringkasan.');
      }
      quote = next;
      state.me.balance = quote.balance;
      if (qty === 1) {
        selection.quote = quote;
        el('rslShortfall').innerHTML = shortfall(quote.total, quote.balance);
      }
      renderDeposit();
      syncPayMethod();
      window.refreshWalletDisplay?.();
    };
    try {
      await load();
    } catch (err) {
      return toast(err.message, 'bad');
    }
    if (selection !== state.selection || !quote.sufficient) return;
    const body = () =>
      '<h2>Bayar dengan Saldo Reseller</h2><dl class="rsl-sum">' +
      '<dt>Produk</dt><dd>' + esc(quote.product) + '<br><small class="rsl-note">' + esc(quote.variation) + '</small></dd>' +
      '<dt>Harga ' + esc(tierName(quote.tier)) + '</dt><dd>' + rp(quote.unit_price) + ' <small class="rsl-note"><s>' + rp(quote.normal_price) + '</s></small></dd>' +
      '<dt>Jumlah</dt><dd><span class="rsl-stepper"><button type="button" data-step="-1" aria-label="Kurangi">−</button><output aria-live="polite">' + qty + '</output><button type="button" data-step="1" aria-label="Tambah">+</button></span></dd>' +
      '<dt>Saldo sekarang</dt><dd>' + rp(quote.balance) + '</dd>' +
      '<dt class="total">Total</dt><dd class="total">' + rp(quote.total) + '</dd>' +
      '<dt>Sisa saldo</dt><dd' + (quote.sufficient ? '' : ' class="bad"') + '>' + rp(quote.remaining) + '</dd></dl>' +
      (quote.requires_email ? '<label class="rsl-field">Email penerima invite<input class="rsl-input clean-input" type="email" name="email" autocomplete="email" required value="' + esc(email) + '"></label>' : '') +
      shortfall(quote.total, quote.balance) +
      '<div class="rsl-actions"><button class="rsl-btn rsl-btn-primary" value="pay"' + (quote.sufficient ? '' : ' disabled') + '>Bayar ' + rp(quote.total) + '</button><button class="rsl-btn" value="cancel" formnovalidate>Batal</button></div>';
    const d = dialog(body());
    const form = d.querySelector('form');
    let busy = false;
    d.addEventListener('cancel', ev => { if (busy) ev.preventDefault(); });
    form.addEventListener('click', async (ev) => {
      const step = ev.target.closest('[data-step]');
      if (!step || busy) return;
      const next = Math.min(100, Math.max(1, qty + Number(step.dataset.step)));
      if (form.email) email = form.email.value;
      if (next === qty) return;
      busy = true;
      qty = next;
      try {
        await load();
        form.innerHTML = body();
      } catch (err) {
        qty = quote.quantity;
        if (state.selection !== selection) d.close();
        toast(err.message, 'bad');
      } finally { busy = false; }
    });
    form.addEventListener('submit', async (ev) => {
      if (busy) return ev.preventDefault();
      if (ev.submitter && ev.submitter.value !== 'pay') return;
      ev.preventDefault();
      if (busy || !quote.sufficient || !isMember() || selection !== state.selection || !ev.submitter) return;
      busy = true;
      const btn = ev.submitter;
      btn.disabled = true;
      btn.textContent = 'Memproses…';
      try {
        const order = { ...query, quantity: qty, expected_unit_price: quote.unit_price };
        const note = el('inputOrderNote')?.value.trim();
        if (note) order.note = note;
        if (form.email) order.email = form.email.value.trim();
        const res = await call('order', { body: order, idem: idem });
        window.AMCActivity?.log('buat_pesanan', res.transaction_id, [quote.product, quote.variation, qty + 'x', rp(quote.total), 'Saldo Reseller'].join(' · '));
        d.close();
        clearSummary();
        window.finishResellerCartItem(query.service_id, selection.optionId);
        window.setOrderTab('history');
        showDelivery(res);
      } catch (err) {
        busy = false;
        btn.disabled = false;
        btn.textContent = 'Bayar ' + rp(quote.total);
        if (err.code === 'quote_changed' || err.code === 'price_changed' || err.code === 'insufficient_balance') {
          d.close();
          clearSummary();
          window.updateSummary?.();
          toast('Periksa harga dan saldo terbaru sebelum membayar.', 'warn');
        } else toast(err.message, 'bad');
      }
    });
  }

  function showDelivery(res) {
    const items = res.delivery || [];
    dialog('<h2>' + (res.status === 'completed' ? 'Pesanan selesai' : 'Pesanan diterima') + '</h2><p class="rsl-note">' + esc(res.product) + ' · ' + esc(res.variation) + ' · ' + esc(res.transaction_id) + '</p>' +
      (items.length
        ? items.map((it, i) => '<div class="rsl-cred" id="rslCred' + i + '">' + esc(it.credential) + (it.notes ? '\n\n' + esc(it.notes) : '') + '</div><button type="button" class="rsl-btn" data-copy="' + i + '">' + I.copy + 'Salin akun ' + (items.length > 1 ? i + 1 : '') + '</button>').join('')
        : '<p class="rsl-note">' + (res.status === 'pending_review' ? 'Pesanan sedang dicek admin. Jika gagal, saldo dikembalikan otomatis.' : 'Admin akan mengirim akun. Pantau status di Riwayat Pesanan.') + '</p>') +
      '<div class="rsl-actions"><button class="rsl-btn rsl-btn-primary" value="ok">Tutup</button></div>', (d) => {
      d.addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-copy]');
        if (b) copy(items[Number(b.dataset.copy)].credential, 'Akun');
      });
    });
  }

  function renderMembership(v) {
    const me = state.me;
    const cfg = state.config;
    if (!me.features.join) {
      v.innerHTML = panel(I.crown, 'Membership', '', '<p class="rsl-empty">Pendaftaran Mitra sedang ditutup. Hubungi admin AMC untuk informasi pembukaan berikutnya.</p>');
      return;
    }
    v.innerHTML = '<h3 class="rsl-title rsl-mt-lg">Gabung Mitra</h3><div class="rsl-grid rsl-grid-2 rsl-mt">' +
      panel(I.wallet, 'Deposit awal mulai ' + rp(cfg.join_deposit_min), 'Gratis daftar. Seluruh deposit masuk jadi saldo belanja dan akun langsung jadi Mitra.', '<span class="rsl-pill" data-tone="ok">Direkomendasikan</span><form id="rslJoinDeposit" class="rsl-grid rsl-mt"><label class="rsl-field">Nominal deposit<span class="rsl-money"><input class="rsl-input clean-input" name="amount" inputmode="numeric" pattern="[0-9]*" required value="' + cfg.join_deposit_min + '"></span></label><button class="rsl-btn rsl-btn-primary rsl-btn-block">' + I.qr + 'Buat QRIS deposit awal</button></form>') +
      panel(I.crown, 'Daftar lifetime ' + rp(cfg.join_lifetime_amount), 'Sekali bayar, jadi Mitra selamanya. Biaya daftar tidak menjadi saldo.', '<span class="rsl-pill">Sekali bayar</span><button class="rsl-btn rsl-btn-block rsl-mt" data-act="join" data-path="lifetime">Bayar ' + rp(cfg.join_lifetime_amount) + '</button>') +
      '</div><div id="rslQr"></div>';
  }

  async function join(path, amount) {
    const key = 'join:' + path + ':' + amount;
    if (!state.joinKey || state.joinKey.id !== key) state.joinKey = { id: key, key: uuid() };
    try {
      state.topup = await call('join', { body: { path, amount }, idem: state.joinKey.key });
      window.AMCActivity?.log('buat_deposit', state.topup.transaction_id, path === 'lifetime' ? 'Daftar Mitra lifetime' : 'Daftar Mitra · ' + rp(amount));
      showQr(state.topup);
      document.getElementById('rslQr').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    } catch (err) {
      toast(err.message, 'bad');
    }
  }

  async function linkCode(provider) {
    try {
      const r = await call('link-code', { body: { provider } });
      document.getElementById('rslLink').innerHTML = '<section class="rsl-panel rsl-mt-lg">' + head(I.link, 'Kode ' + (provider === 'telegram' ? 'Telegram' : 'WhatsApp'), '') + '<div class="rsl-key">' + esc(r.code) + '<button type="button" class="rsl-btn rsl-btn-sm" data-act="copytext" data-text="' + esc(r.instruction) + '">' + I.copy + 'Salin perintah</button></div><p class="rsl-note rsl-mt">' + esc(r.instruction) + '. Berlaku sampai ' + when(r.expires_at) + '.</p></section>';
    } catch (err) {
      toast(err.message, 'bad');
    }
  }

  // ----- API key -----
  function renderApi(v) {
    const me = state.me;
    if (!isMember()) {
      v.innerHTML = panel(I.key, 'API key', '', '<p class="rsl-empty">API tersedia untuk Mitra dan Keluarga yang aktif.</p>' + docsRow());
      return;
    }
    if (!me.features.api) {
      v.innerHTML = panel(I.key, 'API key', '', '<p class="rsl-empty">Akses API sedang dijeda. Dokumentasi tersedia di ' + esc(DOCS.replace(/^https?:\/\//, '')) + '.</p>' + docsRow());
      return;
    }
    const k = me.api_key || { status: 'none' };
    v.innerHTML = '<div class="rsl-stack"><section class="rsl-panel">' + head(I.key, 'API key', 'Hubungkan toko atau bot kamu ke saldo dan harga ' + esc(tierName(me.tier)) + '.', '<span class="rsl-pill" data-tone="' + (k.status === 'active' ? 'ok' : k.status === 'revoked' ? 'bad' : 'warn') + '">' + (k.status === 'active' ? 'Aktif' : k.status === 'revoked' ? 'Dicabut' : 'Belum ada') + '</span>') +
      (k.status === 'active'
        ? '<div class="rsl-key">' + I.key + '<span>' + esc(k.masked) + '</span></div><p class="rsl-note rsl-mt">Dibuat ' + when(k.created_at) + (k.last_used_at ? ', terakhir dipakai ' + when(k.last_used_at) : ', belum pernah dipakai') + '. Key lengkap hanya ditampilkan sekali saat dibuat.</p>'
        : '<p class="rsl-note">' + (k.status === 'revoked' ? 'Key sebelumnya sudah dicabut. ' : '') + 'Buat key untuk menghubungkan toko atau bot kamu ke AMC.</p>') +
      '<div class="rsl-actions rsl-mt-lg"><button class="rsl-btn rsl-btn-primary" data-act="rotate">' + I.key + (k.status === 'active' ? 'Buat key baru' : 'Buat API key') + '</button>' +
      (k.status === 'active' ? '<button class="rsl-btn rsl-btn-danger" data-act="revoke">Cabut key</button>' : '') + '</div>' +
      '<div class="rsl-box rsl-mt-lg"><p class="rsl-note">Kirim key lewat header <b>x-api-key</b> atau <b>Authorization: Bearer</b>, jangan di URL. Simpan di server kamu, bukan di aplikasi browser.</p></div>' + docsRow() + '</section></div>';
  }

  function docsRow() {
    return '<div class="rsl-docs rsl-mt"><div class="rsl-card-head"><span class="rsl-ico">' + I.book + '</span><div><h3 class="rsl-title">Dokumentasi Reseller API</h3><p class="rsl-desc"><a href="https://api.amc.web.id/api/v1" target="_blank" rel="noopener">https://api.amc.web.id/api/v1</a></p></div></div><a class="rsl-btn" href="' + esc(DOCS) + '" target="_blank" rel="noopener">' + I.external + 'Buka docs</a></div>';
  }

  async function rotate() {
    const had = state.me.api_key?.status === 'active';
    const ok = await confirmSheet(had ? 'Buat API key baru?' : 'Buat API key?', '<p class="rsl-note">' + (had ? 'Key lama langsung berhenti bekerja. Perbarui key di semua sistem yang memakainya.' : 'Key lengkap hanya muncul sekali. Siapkan tempat penyimpanan yang aman.') + '</p>', had ? 'Ganti key' : 'Buat key');
    if (!ok) return;
    try {
      const r = await withReauth(() => call('api-key/rotate', { body: {} }));
      let shown = r.api_key;
      const d = dialog('<h2>API key baru</h2><div class="rsl-alert" data-kind="warn">Salin sekarang. Setelah ditutup, key tidak bisa dilihat lagi.</div><div class="rsl-key" id="rslNewKey">' + esc(shown) + '</div><div class="rsl-actions"><button type="button" class="rsl-btn rsl-btn-primary" data-act="copykey">' + I.copy + 'Salin key</button><button class="rsl-btn" value="ok">Sudah saya simpan</button></div>', (dl) => {
        dl.addEventListener('click', (ev) => {
          if (ev.target.closest('[data-act="copykey"]')) copy(shown, 'API key');
        });
        dl.addEventListener('close', () => {
          const el = dl.querySelector('#rslNewKey');
          if (el) el.textContent = '';
          shown = '';
        });
      });
      r.api_key = '';
      void d;
      await loadMe();
      render();
    } catch (err) {
      toast(err.message, 'bad');
    }
  }

  async function revoke() {
    const ok = await confirmSheet('Cabut API key?', '<p class="rsl-note">Semua permintaan dengan key ini langsung ditolak. Kamu bisa membuat key baru kapan saja.</p>', 'Cabut key', true);
    if (!ok) return;
    try {
      await withReauth(() => call('api-key/revoke', { body: {} }));
      toast('API key dicabut');
      await loadMe();
      render();
    } catch (err) {
      toast(err.message, 'bad');
    }
  }

  async function moveWallet() {
    const ok = await confirmSheet('Pindahkan saldo Telegram?', '<p class="rsl-note">Seluruh saldo lama di Bot Telegram dipindahkan sekali ke saldo reseller ini. Setelah pindah, belanja di website, bot, dan API memakai saldo yang sama.</p>', 'Pindahkan');
    if (!ok) return;
    try {
      const r = await withReauth(() => call('legacy-wallet/move', { body: {} }));
      toast(r.moved ? 'Saldo ' + rp(r.moved) + ' sudah dipindahkan' : 'Tidak ada saldo Telegram untuk dipindahkan');
      await loadMe();
      render();
    } catch (err) {
      toast(err.message, 'bad');
    }
  }

  // Owner tools load from a separate file only for owner accounts (the server still checks).
  async function loadOwner(v, setupOnly = false) {
    if (!window.AMCResellerOwner) {
      v.innerHTML = '<div class="rsl-skeleton w40"></div>';
      await new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = (script && script.src ? new URL('amc-reseller-owner.js?v=20261225a', script.src).href : './amc-reseller-owner.js?v=20261225a');
        s.onload = resolve;
        s.onerror = reject;
        document.head.appendChild(s);
      }).catch(() => (v.innerHTML = '<div class="rsl-alert" data-kind="bad">Panel owner gagal dimuat.</div>'));
    }
    if (window.AMCResellerOwner) window.AMCResellerOwner.mount(v, { setupOnly, call, callOwner: (p, o) => call(p, Object.assign({ base: '/api/owner/reseller/' }, o)), esc, rp, when, toast, confirmSheet, dialog, withReauth, uuid });
  }

  // ---------- events ----------
  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('.rsl [data-act]');
    if (!el) return;
    const act = el.dataset.act;
    if (act === 'goto') {
      if (el.dataset.view === 'deposit') goDeposit();
      else {
        if (el.dataset.view === 'order-aplikasi' && window.getCurrentOption?.()) window.closeVariant({skipScroll:true});
        window.setOrderTab(el.dataset.view);
      }
    } else if (act === 'fund') {
      el.closest('dialog')?.close();
      goDeposit(el.dataset.n);
    } else if (act === 'retry') {
      clearSummary();
      window.AMCReseller.refresh().then(() => window.updateSummary?.()).catch(() => toast('Gagal memuat akun.', 'warn'));
    } else if (act === 'login') {
      if (typeof window.openAmcAuthGate === 'function') window.openAmcAuthGate('login');
    } else if (act === 'reload') {
      state.me = null;
      render();
    } else if (act === 'amount') {
      setAmount(el.dataset.n);
    } else if (act === 'checktopup') checkTopup();
    else if (act === 'delivery') openDelivery(el.dataset.id);
    else if (act === 'showqr') {
      const o = (state.orders || state.me.recent_orders || []).find((x) => x.transaction_id === el.dataset.id);
      if (o) {
        state.topup = o;
        if (isMember()) goDeposit(o.amount);
        else window.setOrderTab('reseller');
        showQr(o);
      }
    } else if (act === 'join') join(el.dataset.path, state.config.join_lifetime_amount);
    else if (act === 'link') linkCode(el.dataset.provider);
    else if (act === 'copytext') copy(el.dataset.text, 'Perintah');
    else if (act === 'rotate') rotate();
    else if (act === 'revoke') revoke();
    else if (act === 'movewallet') moveWallet();
  });

  document.addEventListener('submit', (ev) => {
    const f = ev.target;
    if (f.id === 'rslTopup') {
      ev.preventDefault();
      submitTopup(f);
    } else if (f.id === 'rslJoinDeposit') {
      ev.preventDefault();
      const amount = Number(f.amount.value);
      if (amount < state.config.join_deposit_min) return toast('Deposit awal minimal ' + rp(state.config.join_deposit_min) + '.', 'warn');
      join('deposit', amount);
    }
  });

  document.addEventListener('input', (ev) => {
    if (ev.target.id !== 'rslAmount') return;
    if (state.topup && Number(ev.target.value) !== state.topup.amount) {
      clearInterval(state.timer);
      el('rslDepositQr')?.replaceChildren();
    }
    ev.target.removeAttribute('aria-invalid');
    el('rslAmountError').textContent = '';
    ev.target.form.querySelectorAll('.rsl-chip').forEach(c => c.setAttribute('aria-pressed', String(c.dataset.n === ev.target.value)));
  });

  async function openDelivery(id) {
    try {
      const o = await call('orders/' + encodeURIComponent(id));
      if (o.status !== 'completed') return toast('Pesanan belum selesai.', 'warn');
      const r = await call('orders/' + encodeURIComponent(id) + '/delivery');
      showDelivery(Object.assign({}, o, { delivery: r.delivery }));
    } catch (err) {
      toast(err.message, 'bad');
    }
  }

  function retry(message) {
    return '<p class="rsl-note">' + esc(message) + '</p><button type="button" class="rsl-btn" data-act="retry">Coba lagi</button>';
  }

  function syncPayMethod() {
    const lock = locked();
    document.documentElement.classList.toggle('rsl-locked', lock);
    el('rslPayMethod').hidden = !isMember();
    el('rslMethodNote').hidden = !isMember();
    if (lock) {
      el('summaryMethod').textContent = isMember() ? 'Saldo Reseller' : 'Memeriksa akun…';
      el('inputPaymentMethod').value = isMember() ? 'Saldo Reseller' : '';
      el('rslPayHint').textContent = 'Saldo tersedia ' + rp(balance());
      if (!isMember()) {
        el('checkoutPayBtn').disabled = true;
        el('rslShortfall').innerHTML = state.error ? retry('Status akun belum bisa dimuat.') : '';
      }
    } else {
      el('checkoutPayBtn').disabled = false;
      el('rslShortfall').replaceChildren();
      window.setPaymentMethod?.(window.isCurrentFlashSale?.() ? 'saldo' : 'qris');
    }
  }

  function clearSummary() {
    state.selection = null;
    el('summaryResellerRow').classList.add('hidden');
    el('rslShortfall').replaceChildren();
    el('checkoutPayBtn').disabled = locked();
  }

  async function summary(service, opt) {
    if (!isMember()) return syncPayMethod();
    const query = { service_id: String(service.id), option_id: String(opt.baseOptionId || opt.id) };
    const key = JSON.stringify([query, opt.id, opt.price, opt.resellerPrice, tier()]);
    if (state.selection?.key === key) return;
    clearSummary();
    const selection = state.selection = { key, query, optionId: opt.id };
    const price = opt.isFlashSale ? opt.price : opt.resellerPrice;
    el('summaryPrice').textContent = price ? rp(price) : '—';
    el('summaryDiskonInfo').classList.add('hidden');
    el('checkoutPayBtnLabel').textContent = 'Bayar dengan Saldo Reseller';
    syncPayMethod();
    if (!price || !state.me.features.wallet_checkout) {
      el('rslShortfall').textContent = !price ? 'Paket ini belum tersedia untuk Saldo Reseller. Pilih paket dengan label harga reseller.' : 'Pembayaran saldo sedang ditutup.';
      return;
    }
    el('rslShortfall').textContent = 'Memeriksa harga dan saldo…';
    try {
      const q = await call('quote?' + new URLSearchParams({ ...query, quantity: '1' }));
      if (selection !== state.selection) return;
      if (q.tier !== state.me.tier) {
        await loadMe();
        return;
      }
      if (!Number.isSafeInteger(q.total) || q.total <= 0 || !Number.isSafeInteger(q.balance)) throw Error();
      state.me.balance = q.balance;
      renderDeposit();
      window.refreshWalletDisplay?.();
      syncPayMethod();
      if (opt.isFlashSale && q.total > price) {
        el('rslShortfall').textContent = 'Promo ini belum tersedia untuk Saldo Reseller. Pilih paket reguler.';
        return;
      }
      selection.quote = q;
      el('summaryResellerRow').classList.remove('hidden');
      el('summaryResellerLabel').textContent = 'Harga Reseller (' + tier() + ')';
      el('summaryResellerDiscount').innerHTML = '<s>' + rp(q.normal_price) + '</s>';
      el('summaryPrice').textContent = rp(q.total);
      if (q.total < price || opt.isFlashSale) {
        el('summaryDiskonInfo').textContent = 'Harga terbaik sudah berlaku. Promo tidak digabung.';
        el('summaryDiskonInfo').classList.remove('hidden');
      }
      el('rslShortfall').innerHTML = shortfall(q.total, q.balance);
      el('checkoutPayBtn').disabled = q.total > q.balance;
    } catch (err) {
      if (selection !== state.selection) return;
      el('rslShortfall').innerHTML = err.code === 'product_unavailable' ? 'Paket ini belum tersedia untuk Saldo Reseller.' : retry('Harga dan saldo belum bisa dikonfirmasi.');
    }
  }

  async function checkoutCurrent() {
    const selection = state.selection;
    if (!isMember() || !selection?.quote || el('checkoutPayBtn').disabled) return;
    if (selection.optionId !== window.getCurrentOption()?.id || !el('variantPanel').classList.contains('open')) return;
    el('checkoutPayBtn').disabled = true;
    try {
      await checkout(selection);
    } finally {
      if (selection === state.selection) el('checkoutPayBtn').disabled = selection.quote.total > selection.quote.balance;
    }
  }

  function accountChanged() {
    const uid = user()?.uid || null;
    if (uid === state.uid) return;
    clearInterval(state.timer);
    Object.assign(state, { uid, me: null, orders: null, book: null, loading: null, error: null, topup: null, topupKey: null, joinKey: null });
    document.querySelectorAll('dialog.rsl[open]').forEach(d => d.close());
    el('owner-tab-reseller')?.replaceChildren();
    pane()?.replaceChildren();
    el('resellerDeposit').replaceChildren();
    el('userOrderList').replaceChildren();
    el('myDepositList').replaceChildren();
    clearSummary();
    syncPayMethod();
    renderDeposit();
    if (uid) loadMe().catch(() => {});
    if (!pane().classList.contains('hidden')) render();
    if (uid && !el('historyPane').classList.contains('hidden')) history(false);
    if (uid && !el('depositPane').classList.contains('hidden')) history(true);
  }

  window.AMCReseller = {
    openOwner: loadOwner, catalog, isMember, locked, tier, balance, summary, clearSummary, accountChanged,
    history, mergeHistory, historyRow, openDeposit, checkoutCurrent, syncPayMethod,
    spend: () => state.me?.total_spend || 0,
    show: async () => {
      if (user() && state.me) await loadMe().catch(() => toast('Status belum bisa diperbarui.', 'warn'));
      render();
    },
    refresh: async () => {
      accountChanged();
      if (user()) await loadMe();
      await window.loadOwnUserLevel?.();
      if (!pane().classList.contains('hidden')) render();
    },
  };
  accountChanged();
})();
