/*
 * AMC Reseller dashboard for order.amc.web.id.
 * Talks to the central reseller service with the signed-in Firebase ID token.
 * Never stores API keys or prices in the browser: every amount shown comes from the server,
 * and a full API key exists only inside the one dialog that reveals it.
 */
(function () {
  'use strict';
  const script = document.currentScript;
  const API = (script && script.dataset.apiBase) || 'https://api.amc.web.id';
  const DOCS = (script && script.dataset.docsUrl) || 'https://docs.amc.web.id';
  const state = { config: null, me: null, view: 'ringkasan', loading: false, error: null, products: null, orders: null, book: null, topup: null, timer: 0 };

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
  };
  const TYPE = { deposit: 'Deposit', membership_lifetime: 'Daftar Mitra lifetime', membership_initial_deposit: 'Daftar Mitra + deposit', purchase: 'Pembelian' };
  const STATUS = { processing: 'Diproses', completed: 'Selesai', pending_review: 'Dicek admin', refunded: 'Dikembalikan', pending: 'Menunggu bayar', paid: 'Lunas', expired: 'Kedaluwarsa', cancelled: 'Dibatalkan', review: 'Dicek admin', failed: 'Gagal' };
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
    t.className = 'rsl';
    t.setAttribute('role', 'status');
    t.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9999;max-width:min(420px,92vw)';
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
      state.config = await call('config');
    } catch (_) {
      state.config = { enabled: false };
    }
    return state.config;
  }

  async function loadMe() {
    const uid=user()?.uid;
    const me=await call('me');
    if(!uid || uid!==user()?.uid) throw new Error('Sesi berubah. Silakan muat ulang.');
    state.me = me;
    window.loadOwnUserLevel?.();
    return state.me;
  }

  const isMember = () => state.me && state.me.tier !== 'REGULER' && state.me.status === 'ACTIVE';

  // ---------- rendering ----------
  const pane = () => document.getElementById('resellerPane');

  async function render() {
    const root = pane();
    if (!root) return;
    root.classList.add('rsl');
    const cfg = await loadConfig();
    if (!cfg.enabled) {
      if (window.AMCOwnerLoggedIn && user()) {
        root.innerHTML = '<h2>Persiapan harga reseller</h2><p>Program masih ditutup untuk pelanggan.</p><div id="setupPrices"></div>';
        return loadOwner(root.querySelector('#setupPrices'), true);
      }
      root.innerHTML = '<div class="rsl-head"><h2 class="rsl-balance" style="font-size:1.6rem">Reseller AMC</h2><p class="rsl-note">Program reseller sedang disiapkan. Pantau pengumuman di channel AMC untuk tanggal pembukaannya.</p></div>';
      return;
    }
    if (!user()) {
      root.innerHTML = '<div class="rsl-head"><h2 class="rsl-balance" style="font-size:1.6rem">Reseller AMC</h2><p class="rsl-note">Mitra bisa daftar gratis dengan deposit awal minimal Rp50.000 yang seluruhnya menjadi saldo belanja, atau bayar Rp25.000 sekali untuk akses seumur hidup. Keluarga berlaku saat total belanja selesai mencapai Rp500.000 setelah refund dari website, bot, WhatsApp, atau pesanan manual terverifikasi. Isi saldo dan biaya daftar tidak dihitung. Owner juga dapat menaikkan tier secara manual. Masuk untuk melihat saldo dan akses API.</p><div class="rsl-actions"><button class="rsl-btn rsl-btn-primary" data-act="login">Masuk</button></div></div>';
      return;
    }
    if (!state.me) {
      root.innerHTML = '<div class="rsl-head" aria-busy="true"><div class="rsl-skeleton" style="width:40%"></div><div class="rsl-skeleton" style="width:60%;height:2.4rem"></div></div>';
      try {
        await loadMe();
      } catch (err) {
        root.innerHTML = '<div class="rsl-head"><div class="rsl-alert" data-kind="bad">' + esc(err.message) + '</div><div class="rsl-actions"><button class="rsl-btn" data-act="reload">' + I.refresh + 'Muat ulang</button></div></div>';
        return;
      }
    }
    const me = state.me;
    const tabs = [['ringkasan', 'Ringkasan'], ['saldo', 'Saldo & deposit'], ['produk', 'Harga saya'], ['pesanan', 'Pesanan'], ['membership', 'Membership'], ['api', 'API']];

    root.innerHTML =
      '<header class="rsl-head">' +
      '<p class="rsl-hello">Saldo ' + esc(me.name || 'kamu') + '</p>' +
      '<div class="rsl-head-row"><p class="rsl-balance" aria-live="polite">' + rp(me.balance) + '</p>' +
      '<span class="rsl-tier" data-tier="' + esc(me.tier) + '" data-status="' + esc(me.status) + '">' + (me.status === 'SUSPENDED' ? 'Ditangguhkan' : esc(tierName(me.tier))) + '</span></div>' +
      '<div class="rsl-actions">' +
      (isMember() && me.features.topup ? '<button class="rsl-btn rsl-btn-primary" data-act="goto" data-view="saldo">' + I.plus + 'Isi saldo</button>' : '') +
      (!isMember() && me.features.join && me.status === 'ACTIVE' ? '<button class="rsl-btn rsl-btn-primary" data-act="goto" data-view="membership">Gabung Mitra</button>' : '') +
      '<a class="rsl-btn" href="' + esc(DOCS) + '" target="_blank" rel="noopener">' + I.book + 'Dokumentasi API</a>' +
      '</div></header>' +
      '<nav class="rsl-tabs" role="tablist" aria-label="Bagian reseller">' +
      tabs.map(([id, label]) => '<button class="rsl-tab" role="tab" data-act="goto" data-view="' + id + '" aria-selected="' + (state.view === id) + '">' + label + '</button>').join('') +
      '</nav><div id="rslView" role="tabpanel"></div>';
    renderView();
  }

  const tierName = (t) => ({ REGULER: 'Reguler', MITRA: 'Mitra', KELUARGA: 'Keluarga' }[t] || t);

  async function renderView() {
    const v = document.getElementById('rslView');
    if (!v) return;
    const me = state.me;
    const view = state.view;
    if (view === 'ringkasan') {
      const p = me.keluarga_progress;
      v.innerHTML =
        '<div class="rsl-grid rsl-grid-2">' +
        '<section class="rsl-panel"><h3>Pesanan terakhir</h3>' + orderList(me.recent_orders, 'Belum ada pesanan. Pilih produk di tab Harga saya untuk belanja pakai saldo.') + '</section>' +
        '<section class="rsl-panel"><h3>' + (me.tier === 'KELUARGA' ? 'Kamu sudah Keluarga' : 'Menuju Keluarga') + '</h3>' +
        (me.tier === 'KELUARGA'
          ? '<p class="rsl-note">Harga Keluarga berlaku di website, bot, dan API.</p>'
          : '<p class="rsl-note">Mitra bisa daftar gratis dengan deposit awal minimal Rp50.000 yang seluruhnya menjadi saldo belanja, atau bayar Rp25.000 sekali untuk akses seumur hidup. Keluarga berlaku saat total belanja selesai mencapai Rp500.000 setelah refund dari website, bot, WhatsApp, atau pesanan manual terverifikasi. Isi saldo dan biaya daftar tidak dihitung. Owner juga dapat menaikkan tier secara manual.</p>' +
            meter('Belanja produk', rp(p.spend) + ' dari ' + rp(p.spend_target), p.spend / p.spend_target)) +
        '<p class="rsl-note" style="margin-top:1rem">Total belanja sejak bergabung: <b>' + rp(me.total_spend) + '</b> dari ' + me.completed_orders + ' pesanan.</p></section>' +
        '</div>';
      return;
    }
    if (view === 'saldo') return renderSaldo(v);
    if (view === 'produk') return renderProducts(v);
    if (view === 'pesanan') return renderOrders(v);
    if (view === 'membership') return renderMembership(v);
    if (view === 'api') return renderApi(v);

  }

  function meter(label, value, ratio) {
    const r = Math.max(0, Math.min(1, Number(ratio) || 0));
    return '<div class="rsl-meter"><div class="rsl-meter-top"><span>' + label + '</span><span>' + value + '</span></div><div class="rsl-meter-bar" role="progressbar" aria-label="' + esc(label) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(r * 100) + '"><span style="transform:scaleX(' + r + ')"></span></div></div>';
  }

  function orderList(list, empty) {
    if (!list || !list.length) return '<p class="rsl-empty">' + esc(empty) + '</p>';
    return '<ul class="rsl-list">' + list.map((o) =>
      '<li><span><b>' + esc(o.type === 'purchase' ? o.product + ' · ' + o.variation : TYPE[o.type] || o.type) + '</b><br><small class="rsl-note">' + esc(o.transaction_id) + ' · ' + when(o.created_at) + '</small></span>' +
      '<span style="text-align:right"><b>' + rp(o.total != null ? o.total : o.amount) + '</b><br><span class="rsl-status" data-s="' + esc(o.status) + '">' + esc(STATUS[o.status] || o.status) + '</span>' +
      (o.type === 'purchase' && o.status === 'completed' ? '<br><button class="rsl-btn" style="min-height:36px;margin-top:.35rem" data-act="delivery" data-id="' + esc(o.transaction_id) + '">Lihat akun</button>' : '') +
      (o.qris ? '<br><button class="rsl-btn" style="min-height:36px;margin-top:.35rem" data-act="showqr" data-id="' + esc(o.transaction_id) + '">Lihat QRIS</button>' : '') +
      '</span></li>').join('') + '</ul>';
  }

  // ----- saldo & deposit -----
  async function renderSaldo(v) {
    const me = state.me;
    const cfg = state.config;
    v.innerHTML =
      '<div class="rsl-grid rsl-grid-2">' +
      '<section class="rsl-panel"><h3>Isi saldo lewat QRIS</h3>' +
      (!isMember()
        ? '<p class="rsl-note">Deposit saldo tersedia untuk Mitra dan Keluarga. Gabung Mitra dulu di tab Membership.</p>'
        : !me.features.topup
          ? '<p class="rsl-note">Deposit sementara ditutup admin.</p>'
          : '<form id="rslTopup" class="rsl-grid" style="margin-top:.6rem"><div class="rsl-chips" role="group" aria-label="Nominal cepat">' +
            [50000, 100000, 250000, 500000].map((n) => '<button type="button" class="rsl-chip" data-act="amount" data-n="' + n + '" aria-pressed="false">' + rp(n) + '</button>').join('') +
            '</div><label class="rsl-field">Nominal deposit<input class="rsl-input" name="amount" inputmode="numeric" pattern="[0-9]*" required placeholder="Minimal ' + rp(cfg.topup_min) + '"></label>' +
            '<p class="rsl-note">Saldo masuk otomatis setelah pembayaran terkonfirmasi. Total bayar bisa bertambah beberapa rupiah sebagai kode unik.</p>' +
            '<button class="rsl-btn rsl-btn-primary">Buat QRIS deposit</button></form><div id="rslQr"></div>') +
      '</section><section class="rsl-panel"><table class="rsl-book" id="rslBook"><caption>Buku mutasi</caption><tbody><tr><td><div class="rsl-skeleton"></div></td></tr></tbody></table></section></div>';
    if (state.topup && state.topup.status === 'pending') showQr(state.topup);
    try {
      state.book = await call('mutations');
      drawBook();
    } catch (err) {
      document.getElementById('rslBook').innerHTML = '<caption>Buku mutasi</caption><tbody><tr><td class="rsl-alert" data-kind="bad">' + esc(err.message) + '</td></tr></tbody>';
    }
  }

  function drawBook() {
    const t = document.getElementById('rslBook');
    if (!t) return;
    const rows = state.book || [];
    t.innerHTML = '<caption>Buku mutasi</caption><thead><tr><th scope="col">Tanggal</th><th scope="col">Keterangan</th><th scope="col" class="num">Mutasi</th><th scope="col" class="num">Saldo</th></tr></thead><tbody>' +
      (rows.length
        ? rows.map((m) =>
            '<tr><td data-col="date">' + when(m.created_at) + '</td><td data-col="desc">' + esc(ENTRY[m.entry_type] || m.entry_type) + '<small>' + esc(m.reference) + (m.note ? ' · ' + esc(m.note) : '') + '</small></td>' +
            '<td data-col="amt" class="num ' + (m.amount > 0 ? 'in' : 'out') + '">' + (m.amount > 0 ? '+' : '−') + rp(Math.abs(m.amount)) + '</td><td data-col="bal" class="num bal">' + rp(m.balance_after) + '</td></tr>').join('')
        : '<tr><td colspan="4" class="rsl-empty">Belum ada mutasi. Deposit pertama akan tercatat di sini.</td></tr>') +
      '</tbody>';
  }

  function showQr(o) {
    const box = document.getElementById('rslQr');
    if (!box) return;
    clearInterval(state.timer);
    if (!o.qris_image_url) {
      box.innerHTML = '<div class="rsl-alert" data-kind="warn" style="margin-top:1rem">QRIS belum terbentuk. Tekan Buat QRIS deposit lagi untuk mencoba ulang dengan pesanan yang sama.</div>';
      return;
    }
    box.innerHTML = '<div class="rsl-qr" style="margin-top:1rem"><img src="' + esc(o.qris_image_url) + '" alt="Kode QRIS untuk membayar ' + esc(rp(o.total_payment)) + '" width="260" height="260">' +
      '<p>Bayar tepat <b>' + rp(o.total_payment) + '</b></p><p class="rsl-countdown" id="rslCount" aria-live="off"></p>' +
      '<p class="rsl-note" style="text-align:center">' + esc(o.transaction_id) + '</p><button type="button" class="rsl-btn" data-act="checktopup">' + I.refresh + 'Cek status pembayaran</button></div>';
    const tick = () => {
      const left = (o.expires_at || 0) - Math.floor(Date.now() / 1000);
      const el = document.getElementById('rslCount');
      if (!el) return clearInterval(state.timer);
      if (left <= 0) {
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
    const amount = Number(String(form.amount.value).replace(/\D/g, ''));
    const cfg = state.config;
    if (!amount || amount < cfg.topup_min || amount > cfg.topup_max) return toast('Nominal deposit ' + rp(cfg.topup_min) + ' sampai ' + rp(cfg.topup_max) + '.', 'warn');
    const btn = form.querySelector('button.rsl-btn-primary');
    btn.disabled = true;
    // Same key while the amount stays the same, so a retry never opens a second invoice.
    if (!state.topupKey || state.topupKey.amount !== amount) state.topupKey = { amount, key: uuid() };
    try {
      state.topup = await call('topup', { body: { amount }, idem: state.topupKey.key });
      showQr(state.topup);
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
        toast('Pembayaran diterima. Saldo sudah bertambah.');
        await loadMe();
        render();
      } else if (o.status === 'review') toast('Pembayaran sedang dicek admin. Saldo masuk setelah dicocokkan.', 'warn');
      else toast('Status: ' + (STATUS[o.status] || o.status) + '.');
    } catch (err) {
      toast(err.message, 'bad');
    }
  }

  // ----- products & checkout -----
  async function renderProducts(v) {
    if (!isMember()) {
      v.innerHTML = '<p class="rsl-empty">Harga Mitra dan Keluarga muncul di sini setelah kamu bergabung sebagai Mitra.</p>';
      return;
    }
    v.innerHTML = '<div class="rsl-skeleton" style="width:50%"></div>';
    try {
      state.products = await call('products');
    } catch (err) {
      v.innerHTML = '<div class="rsl-alert" data-kind="bad">' + esc(err.message) + '</div>';
      return;
    }
    if (!state.products.length) {
      v.innerHTML = '<p class="rsl-empty">Belum ada produk dengan harga ' + esc(tierName(state.me.tier)) + '. Admin sedang menyiapkan daftarnya.</p>';
      return;
    }
    v.innerHTML = '<label class="rsl-field" style="max-width:420px;margin-bottom:1rem">Cari produk<input class="rsl-input" type="search" id="rslSearch" placeholder="Contoh: CapCut, Canva"></label><div id="rslProducts" class="rsl-grid rsl-grid-2"></div>';
    drawProducts('');
  }

  function drawProducts(q) {
    const box = document.getElementById('rslProducts');
    if (!box) return;
    const needle = q.trim().toLowerCase();
    const list = state.products.filter((p) => !needle || p.name.toLowerCase().includes(needle) || p.variations.some((x) => x.name.toLowerCase().includes(needle)));
    box.innerHTML = list.length
      ? list.map((p) =>
          '<section class="rsl-panel"><h3>' + esc(p.name) + '</h3><ul class="rsl-list">' + p.variations.map((x) =>
            '<li><span>' + esc(x.name) + '<br><small class="rsl-note"><s>' + rp(x.normal_price) + '</s>' + (x.promo ? ' · promo' : '') + (x.available ? '' : ' · habis') + '</small></span>' +
            '<span style="text-align:right"><b>' + rp(x.price) + '</b><br><button class="rsl-btn" style="min-height:36px;margin-top:.35rem" data-act="buy" data-sku="' + esc(x.sku) + '"' + (x.available ? '' : ' disabled') + '>Beli</button></span></li>').join('') +
          '</ul></section>').join('')
      : '<p class="rsl-empty">Tidak ada produk yang cocok dengan "' + esc(q) + '".</p>';
  }

  // Confirmation before spending saldo: price, quantity, total and the balance left over.
  async function checkout(query) {
    if (!state.me) await loadMe();
    let qty = 1;
    let quote;
    let email = (user() && user().email) || '';
    const idem = uuid();
    const load = async () => (quote = await call('quote?' + new URLSearchParams(Object.assign({}, query, { quantity: String(qty) }))));
    try {
      await load();
    } catch (err) {
      return toast(err.message, 'bad');
    }
    const body = () =>
      '<h2>Bayar dengan Saldo Reseller</h2><dl class="rsl-sum">' +
      '<dt>Produk</dt><dd>' + esc(quote.product) + '<br><small class="rsl-note">' + esc(quote.variation) + '</small></dd>' +
      '<dt>Harga ' + esc(tierName(quote.tier)) + '</dt><dd>' + rp(quote.unit_price) + ' <small class="rsl-note"><s>' + rp(quote.normal_price) + '</s></small></dd>' +
      '<dt>Jumlah</dt><dd><span class="rsl-stepper"><button type="button" data-step="-1" aria-label="Kurangi">−</button><output aria-live="polite">' + qty + '</output><button type="button" data-step="1" aria-label="Tambah">+</button></span></dd>' +
      '<dt>Saldo sekarang</dt><dd>' + rp(quote.balance) + '</dd>' +
      '<dt class="total">Total</dt><dd class="total">' + rp(quote.total) + '</dd>' +
      '<dt>Sisa saldo</dt><dd' + (quote.sufficient ? '' : ' style="color:var(--rsl-bad)"') + '>' + rp(quote.remaining) + '</dd></dl>' +
      (quote.requires_email ? '<label class="rsl-field">Email penerima invite<input class="rsl-input" type="email" name="email" autocomplete="email" required value="' + esc(email) + '"></label>' : '') +
      (quote.sufficient ? '' : '<div class="rsl-alert" data-kind="warn">Saldo kurang ' + rp(-quote.remaining) + '. Isi saldo dulu atau kurangi jumlah.</div>') +
      '<div class="rsl-actions"><button class="rsl-btn rsl-btn-primary" value="pay"' + (quote.sufficient ? '' : ' disabled') + '>Bayar ' + rp(quote.total) + '</button><button class="rsl-btn" value="cancel">Batal</button></div>';
    const d = dialog(body());
    const form = d.querySelector('form');
    form.addEventListener('click', async (ev) => {
      const step = ev.target.closest('[data-step]');
      if (!step) return;
      const next = Math.min(100, Math.max(1, qty + Number(step.dataset.step)));
      if (form.email) email = form.email.value;
      if (next === qty) return;
      qty = next;
      try {
        await load();
        form.innerHTML = body();
      } catch (err) {
        toast(err.message, 'bad');
      }
    });
    form.addEventListener('submit', async (ev) => {
      if (ev.submitter && ev.submitter.value !== 'pay') return;
      ev.preventDefault();
      const btn = ev.submitter;
      btn.disabled = true;
      btn.textContent = 'Memproses…';
      try {
        const order = Object.assign({}, query, { quantity: qty, expected_unit_price: quote.unit_price });
        if (form.email) order.email = form.email.value.trim();
        const res = await call('order', { body: order, idem: idem });
        d.close();
        await loadMe();
        render();
        showDelivery(res);
      } catch (err) {
        btn.disabled = false;
        btn.textContent = 'Bayar ' + rp(quote.total);
        if (err.code === 'quote_changed' || err.code === 'price_changed') {
          toast('Harga baru saja berubah. Periksa total terbaru sebelum membayar.', 'warn');
          await load().then(() => (form.innerHTML = body())).catch(() => {});
        } else toast(err.message, 'bad');
      }
    });
  }

  function showDelivery(res) {
    const items = res.delivery || [];
    dialog('<h2>' + (res.status === 'completed' ? 'Pesanan selesai' : 'Pesanan diterima') + '</h2><p class="rsl-note">' + esc(res.product) + ' · ' + esc(res.variation) + ' · ' + esc(res.transaction_id) + '</p>' +
      (items.length
        ? items.map((it, i) => '<div class="rsl-cred" id="rslCred' + i + '">' + esc(it.credential) + (it.notes ? '\n\n' + esc(it.notes) : '') + '</div><button type="button" class="rsl-btn" data-copy="' + i + '">' + I.copy + 'Salin akun ' + (items.length > 1 ? i + 1 : '') + '</button>').join('')
        : '<p class="rsl-note">' + (res.status === 'pending_review' ? 'Pesanan sedang dicek admin. Jika gagal, saldo dikembalikan otomatis.' : 'Admin akan mengirim akun. Pantau status di tab Pesanan.') + '</p>') +
      '<div class="rsl-actions"><button class="rsl-btn rsl-btn-primary" value="ok">Tutup</button></div>', (d) => {
      d.addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-copy]');
        if (b) copy(items[Number(b.dataset.copy)].credential, 'Akun');
      });
    });
  }

  async function renderOrders(v) {
    v.innerHTML = '<div class="rsl-skeleton" style="width:50%"></div>';
    try {
      state.orders = await call('orders');
      v.innerHTML = '<section class="rsl-panel"><h3>50 transaksi terakhir</h3><p class="rsl-note">Termasuk pesanan dari website, bot, dan API.</p>' + orderList(state.orders, 'Belum ada transaksi.') + '</section>';
    } catch (err) {
      v.innerHTML = '<div class="rsl-alert" data-kind="bad">' + esc(err.message) + '</div>';
    }
  }

  // ----- membership -----
  function renderMembership(v) {
    const me = state.me;
    const cfg = state.config;
    if (isMember()) {
      v.innerHTML = '<section class="rsl-panel"><h3>Kamu ' + esc(tierName(me.tier)) + '</h3><p class="rsl-note">Bergabung ' + (me.member_since ? when(me.member_since) : '') + ' lewat ' + esc({ lifetime: 'pendaftaran lifetime', initial_deposit: 'deposit awal', legacy: 'level lama website', owner: 'penetapan admin' }[me.membership_source] || '-') + '. Saldo nol tidak menghapus keanggotaan.</p>' +
        '<h3 style="margin-top:1.2rem">Hubungkan bot</h3><p class="rsl-note">Pakai saldo yang sama di Bot Telegram dan Bot WA. Kode berlaku 10 menit dan hanya sekali pakai.</p><div class="rsl-actions" style="margin-top:.6rem">' +
        '<button class="rsl-btn" data-act="link" data-provider="telegram"' + (me.linked.includes('telegram') ? ' disabled' : '') + '>' + I.link + (me.linked.includes('telegram') ? 'Telegram terhubung' : 'Hubungkan Telegram') + '</button>' +
        '<button class="rsl-btn" data-act="link" data-provider="whatsapp"' + (me.linked.includes('whatsapp') ? ' disabled' : '') + '>' + I.link + (me.linked.includes('whatsapp') ? 'WhatsApp terhubung' : 'Hubungkan WhatsApp') + '</button></div>' +
        (me.linked.includes('telegram') ? '<p class="rsl-note" style="margin-top:1rem">Punya saldo lama di Bot Telegram? <button class="rsl-btn" data-act="movewallet" style="min-height:36px">Pindahkan ke saldo reseller</button></p>' : '') +
        '</section><div id="rslLink"></div>';
      return;
    }
    if (!me.features.join) {
      v.innerHTML = '<p class="rsl-empty">Pendaftaran Mitra sedang ditutup. Hubungi admin AMC untuk informasi pembukaan berikutnya.</p>';
      return;
    }
    v.innerHTML = '<div class="rsl-grid rsl-grid-2">' +
      '<section class="rsl-panel"><h3>Daftar lifetime ' + rp(cfg.join_lifetime_amount) + '</h3><p class="rsl-note">Sekali bayar, jadi Mitra selamanya. Biaya daftar tidak menjadi saldo.</p><button class="rsl-btn rsl-btn-primary" style="margin-top:1rem" data-act="join" data-path="lifetime">Bayar ' + rp(cfg.join_lifetime_amount) + '</button></section>' +
      '<section class="rsl-panel"><h3>Deposit awal mulai ' + rp(cfg.join_deposit_min) + '</h3><p class="rsl-note">Gratis daftar. Seluruh deposit masuk jadi saldo belanja dan akun langsung jadi Mitra.</p><form id="rslJoinDeposit" class="rsl-grid" style="margin-top:1rem"><label class="rsl-field">Nominal deposit<input class="rsl-input" name="amount" inputmode="numeric" pattern="[0-9]*" required value="' + cfg.join_deposit_min + '"></label><button class="rsl-btn rsl-btn-primary">Buat QRIS deposit awal</button></form></section>' +
      '</div><div id="rslQr"></div>';
  }

  async function join(path, amount) {
    const key = 'join:' + path + ':' + amount;
    if (!state.joinKey || state.joinKey.id !== key) state.joinKey = { id: key, key: uuid() };
    try {
      state.topup = await call('join', { body: { path, amount }, idem: state.joinKey.key });
      showQr(state.topup);
      document.getElementById('rslQr').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    } catch (err) {
      toast(err.message, 'bad');
    }
  }

  async function linkCode(provider) {
    try {
      const r = await call('link-code', { body: { provider } });
      document.getElementById('rslLink').innerHTML = '<section class="rsl-panel" style="margin-top:1rem"><h3>Kode ' + (provider === 'telegram' ? 'Telegram' : 'WhatsApp') + '</h3><div class="rsl-key">' + esc(r.code) + '<button type="button" class="rsl-btn" data-act="copytext" data-text="' + esc(r.instruction) + '">' + I.copy + 'Salin perintah</button></div><p class="rsl-note" style="margin-top:.6rem">' + esc(r.instruction) + '. Berlaku sampai ' + when(r.expires_at) + '.</p></section>';
    } catch (err) {
      toast(err.message, 'bad');
    }
  }

  // ----- API key -----
  function renderApi(v) {
    const me = state.me;
    if (!isMember()) {
      v.innerHTML = '<p class="rsl-empty">API tersedia untuk Mitra dan Keluarga yang aktif.</p>';
      return;
    }
    if (!me.features.api) {
      v.innerHTML = '<p class="rsl-empty">Akses API sedang dijeda. Dokumentasi tersedia di ' + esc(DOCS.replace(/^https?:\/\//, '')) + '.</p>';
      return;
    }
    const k = me.api_key;
    v.innerHTML = '<section class="rsl-panel"><h3>API key</h3>' +
      (k.status === 'active'
        ? '<div class="rsl-key">' + I.key + '<span>' + esc(k.masked) + '</span></div><p class="rsl-note" style="margin-top:.6rem">Dibuat ' + when(k.created_at) + (k.last_used_at ? ', terakhir dipakai ' + when(k.last_used_at) : ', belum pernah dipakai') + '. Key lengkap hanya ditampilkan sekali saat dibuat.</p>'
        : '<p class="rsl-note">' + (k.status === 'revoked' ? 'Key sebelumnya sudah dicabut. ' : '') + 'Buat key untuk menghubungkan toko atau bot kamu ke AMC.</p>') +
      '<div class="rsl-actions" style="margin-top:1rem"><button class="rsl-btn rsl-btn-primary" data-act="rotate">' + I.key + (k.status === 'active' ? 'Buat key baru' : 'Buat API key') + '</button>' +
      (k.status === 'active' ? '<button class="rsl-btn rsl-btn-danger" data-act="revoke">Cabut key</button>' : '') + '</div>' +
      '<p class="rsl-note" style="margin-top:1rem">Kirim key lewat header <b>x-api-key</b> atau <b>Authorization: Bearer</b>, jangan di URL. Simpan di server kamu, bukan di aplikasi browser.</p></section>';
  }

  async function rotate() {
    const had = state.me.api_key.status === 'active';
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
      v.innerHTML = '<div class="rsl-skeleton" style="width:40%"></div>';
      await new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = (script && script.src ? new URL('amc-reseller-owner.js?v=20261220-48', script.src).href : './amc-reseller-owner.js?v=20261220-48');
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
      state.view = el.dataset.view;
      document.querySelectorAll('#resellerPane .rsl-tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.view === state.view)));
      renderView();
    } else if (act === 'login') {
      if (typeof window.openAmcAuthGate === 'function') window.openAmcAuthGate('login');
    } else if (act === 'reload') {
      state.me = null;
      render();
    } else if (act === 'amount') {
      const f = document.getElementById('rslTopup');
      f.amount.value = el.dataset.n;
      f.querySelectorAll('.rsl-chip').forEach((c) => c.setAttribute('aria-pressed', String(c === el)));
    } else if (act === 'checktopup') checkTopup();
    else if (act === 'buy') checkout({ product_id: el.dataset.sku });
    else if (act === 'delivery') openDelivery(el.dataset.id);
    else if (act === 'showqr') {
      const o = (state.orders || state.me.recent_orders || []).find((x) => x.transaction_id === el.dataset.id);
      if (o) {
        state.topup = o;
        state.view = 'saldo';
        render();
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
      const amount = Number(String(f.amount.value).replace(/\D/g, ''));
      if (amount < state.config.join_deposit_min) return toast('Deposit awal minimal ' + rp(state.config.join_deposit_min) + '.', 'warn');
      join('deposit', amount);
    }
  });

  document.addEventListener('input', (ev) => {
    if (ev.target.id === 'rslSearch') drawProducts(ev.target.value);
  });

  async function openDelivery(id) {
    try {
      const r = await call('orders/' + id + '/delivery');
      const o = await call('orders/' + id);
      showDelivery(Object.assign({}, o, { delivery: r.delivery }));
    } catch (err) {
      toast(err.message, 'bad');
    }
  }

  // ---------- storefront checkout hook ----------
  // Adds "Saldo Reseller" next to QRIS / Saldo AMC for active members only.
  async function syncPayMethod() {
    const btn = document.getElementById('rslPayMethod');
    if (!btn) return;
    btn.hidden = true;
    const cfg = await loadConfig();
    if (!cfg.enabled || !cfg.wallet_checkout || !user()) return;
    try {
      if (!state.me) await loadMe();
    } catch (_) {
      return;
    }
    if (!isMember()) return;
    btn.hidden = false;
    const hint = document.getElementById('rslPayHint');
    if (hint) hint.textContent = 'Harga ' + tierName(state.me.tier) + ' · saldo ' + rp(state.me.balance);
  }

  function checkoutCurrent() {
    /* global currentService, currentOptionId */
    const svc = typeof currentService !== 'undefined' ? currentService : null;
    const opt = typeof currentOptionId !== 'undefined' ? currentOptionId : null;
    if (!svc || !opt) return toast('Pilih layanan dan paket dulu.', 'warn');
    checkout({ service_id: String(svc.id), option_id: String(opt) });
  }

  window.AMCReseller = {
    openOwner: loadOwner,
    catalog: () => call('catalog'),
    spend: () => state.me?.total_spend || 0,
    show() {
      state.view = state.view || 'ringkasan';
      render();
    },
    refresh() {
      state.me = null;
      render();
      syncPayMethod();
    },
    checkoutCurrent,
    syncPayMethod,
  };

  // Re-render when the signed-in account changes.
  let lastUid = null;
  setInterval(() => {
    const u = user();
    const uid = u ? u.uid : null;
    if (uid === lastUid) return;
    lastUid = uid;
    document.getElementById('owner-tab-reseller')?.replaceChildren();
    if(uid && !document.getElementById('resellerPane')?.matches(':not(.hidden)')) window.loadOwnUserLevel?.();
    state.me = null;
    state.products = null;
    state.orders = state.book = null;
    pane()?.replaceChildren();
    state.topup = null;
    if (!document.getElementById('resellerPane')?.classList.contains('hidden')) render();
    syncPayMethod();
  }, 1500);
})();
