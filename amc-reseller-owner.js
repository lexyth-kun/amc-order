/*
 * AMC Reseller owner panel. Loaded only for owner accounts; every action is authorized
 * again on the server. Floors and costs are shown here and nowhere else.
 * Layout follows the other Owner Tools tabs: sky cards with an icon tile, .clean-input fields,
 * brand-gradient primary buttons. Prices use the same picker as tab Layanan: choose one
 * service first, then edit only that service's packages.
 */
(function () {
  'use strict';
  let ctx;
  let root;
  let section = 'akun';
  let pick = '';
  const category = {"AMC-0017": "AI", "AMC-0015": "AI", "AMC-0016": "AI", "AMC-0060": "AI", "AMC-0018": "AI", "AMC-0019": "AI", "AMC-0258": "AI", "AMC-0001": "Desain", "AMC-0002": "Desain", "AMC-0003": "Desain", "AMC-0004": "Desain", "AMC-0059": "Desain", "AMC-0005": "Desain", "AMC-0011": "Desain", "AMC-0012": "Desain", "AMC-0010": "Desain", "AMC-0009": "Desain", "AMC-0007": "Desain", "AMC-0008": "Desain", "AMC-0013": "Desain", "AMC-0014": "Desain", "AMC-0035": "Desain", "AMC-0040": "Streaming", "AMC-0027": "Streaming", "AMC-0026": "Streaming", "AMC-0024": "Streaming", "AMC-0025": "Streaming", "AMC-0028": "Streaming", "AMC-0038": "Streaming", "AMC-0039": "Streaming", "AMC-0037": "Streaming", "AMC-0036": "Streaming", "AMC-0032": "Streaming", "AMC-0033": "Streaming", "AMC-0034": "Streaming", "AMC-0031": "Streaming", "AMC-0259": "Streaming", "AMC-0042": "VPN", "AMC-0043": "VPN", "AMC-0044": "VPN", "AMC-0066": "VPN", "AMC-0045": "VPN", "AMC-0053": "VPN", "AMC-0055": "VPN", "AMC-0257": "VPN", "AMC-0058": "VPN", "AMC-0047": "VPN", "AMC-0050": "VPN"};
  const CATS = ['AI', 'Desain', 'Streaming', 'VPN'];
  const POPULAR = ['ChatGPT', 'Gemini', 'Canva', 'CapCut', 'Netflix', 'Spotify', 'YouTube', 'Adobe'];
  const tierName = { REGULER: 'Reguler', MITRA: 'Mitra', KELUARGA: 'Keluarga' };
  const tierTone = { REGULER: 'warn', MITRA: '', KELUARGA: 'brand' };
  const PROBLEM = {
    floor_missing: 'Floor belum diisi',
    keluarga_below_floor: 'Keluarga di bawah floor',
    keluarga_above_mitra: 'Keluarga lebih mahal dari Mitra',
    mitra_not_below_normal: 'Mitra harus di bawah harga normal',
    mitra_invalid: 'Harga Mitra kosong',
    keluarga_invalid: 'Harga Keluarga kosong',
    normal_invalid: 'Harga normal tidak valid',
  };
  const SETTINGS = [
    ['join_enabled', 'Pendaftaran Mitra dibuka', 'flag'],
    ['topup_enabled', 'Deposit saldo dibuka', 'flag'],
    ['web_wallet_checkout', 'Checkout Saldo Reseller di website', 'flag'],
    ['api_enabled', 'Reseller API dibuka', 'flag'],
    ['bot_wallet_enabled', 'Saldo reseller di bot', 'flag'],
    ['join_lifetime_amount', 'Biaya daftar lifetime (Rp)', 'int'],
    ['join_deposit_min', 'Deposit awal minimal (Rp)', 'int'],
    ['topup_min', 'Deposit minimal (Rp)', 'int'],
    ['topup_max', 'Deposit maksimal (Rp)', 'int'],
    ['keluarga_min_spend', 'Syarat Keluarga: belanja (Rp)', 'int'],
    ['rate_post_per_min', 'Batas POST API per menit', 'int'],
  ];

  const svg = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const I = {
    users: svg('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>'),
    crown: svg('<path d="m2 7 4.5 4L12 4l5.5 7L22 7l-2 12H4z"/>'),
    key: svg('<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>'),
    tag: svg('<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z"/><circle cx="7.5" cy="7.5" r="1.5"/>'),
    alert: svg('<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>'),
    log: svg('<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/>'),
    gear: svg('<path d="M12.2 2h-.4a2 2 0 0 0-2 2v.2a2 2 0 0 1-1 1.7l-.4.3a2 2 0 0 1-2 0l-.2-.1a2 2 0 0 0-2.7.7l-.2.4a2 2 0 0 0 .7 2.7l.2.1a2 2 0 0 1 1 1.7v.5a2 2 0 0 1-1 1.7l-.2.1a2 2 0 0 0-.7 2.7l.2.4a2 2 0 0 0 2.7.7l.2-.1a2 2 0 0 1 2 0l.4.3a2 2 0 0 1 1 1.7v.2a2 2 0 0 0 2 2h.4a2 2 0 0 0 2-2v-.2a2 2 0 0 1 1-1.7l.4-.3a2 2 0 0 1 2 0l.2.1a2 2 0 0 0 2.7-.7l.2-.4a2 2 0 0 0-.7-2.7l-.2-.1a2 2 0 0 1-1-1.7v-.5a2 2 0 0 1 1-1.7l.2-.1a2 2 0 0 0 .7-2.7l-.2-.4a2 2 0 0 0-2.7-.7l-.2.1a2 2 0 0 1-2 0l-.4-.3a2 2 0 0 1-1-1.7V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>'),
    layers: svg('<path d="m12 2 9 5-9 5-9-5z"/><path d="m3 12 9 5 9-5M3 17l9 5 9-5"/>'),
    swap: svg('<path d="M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4"/>'),
  };
  const head = (ic, title, desc, side) => '<div class="rsl-card-head"><span class="rsl-ico">' + ic + '</span><div><h4 class="rsl-title">' + title + '</h4>' + (desc ? '<p class="rsl-desc">' + desc + '</p>' : '') + '</div>' + (side || '') + '</div>';
  const card = (ic, title, desc, body, side) => '<section class="rsl-panel">' + head(ic, title, desc, side) + body + '</section>';

  const api = (path, opts) => ctx.callOwner(path, opts);
  const call = (path, opts) => ctx.withReauth(() => api(path, opts));

  async function askReason(title, extraHtml, label) {
    const r = await ctx.confirmSheet(title, (extraHtml || '') + '<label class="rsl-field">Alasan (tercatat di log' + (label === 'adjust' ? ' dan terlihat reseller di mutasi' : '') + ')<input class="rsl-input clean-input" name="reason" minlength="3" required></label>', 'Simpan');
    return r;
  }

  function mount(el, c) {
    ctx = c;
    root = el;
    if (c.setupOnly) section = 'harga';
    draw();
  }

  const NAV = [
    ['akun', 'Reseller & Saldo', I.users],
    ['tier', 'Ubah Tier', I.crown],
    ['akses', 'Kontrol API', I.key],
    ['harga', 'Harga Reseller', I.tag],
    ['masalah', 'Transaksi Bermasalah', I.alert],
    ['log', 'Log Admin', I.log],
  ];

  function draw() {
    const nav = ctx.setupOnly ? NAV.filter(([id]) => id === 'harga') : NAV;
    root.innerHTML = '<div class="rsl-own-nav" role="group" aria-label="Menu reseller owner">' +
      nav.map(([id, l, ic], i) => (i === 4 ? '<hr aria-hidden="true">' : '') + '<button type="button" class="owner-tool-tab' + (section === id ? ' active' : '') + '" data-own="nav" data-id="' + id + '" aria-pressed="' + (section === id) + '">' + ic + l + '</button>').join('') +
      '</div><div id="rslOwn" class="rsl-stack"><section class="rsl-panel"><div class="rsl-skeleton w40"></div></section></div>';
    ({ harga: prices, akun: accounts, tier: accounts, akses: accounts, masalah: problems, log: adminLog })[section]();
  }

  const box = () => root.querySelector('#rslOwn');
  const fail = (err) => {
    const b = box();
    if (b) b.innerHTML = '<section class="rsl-panel"><div class="rsl-alert" data-kind="bad">' + ctx.esc(err.message) + '</div></section>';
  };

  // ----- prices: pick one service, then edit its packages -----
  let board = [];
  const floorOf = (p) => p.floor_amount || (p.hpp_max ? Number(p.hpp_max) + Number(p.payment_fee || 0) + Number(p.warranty_reserve || 0) + Number(p.target_contribution || 0) : null);
  const APPROVAL = { APPROVED: ['Aktif', 'ok'], PROPOSED: ['Usulan', 'warn'], HELD: ['Ditahan', 'bad'], DISABLED: ['Nonaktif', 'bad'] };

  function groups() {
    const map = new Map();
    board.forEach((p, i) => {
      if (!map.has(p.service)) map.set(p.service, { name: p.service, cat: category[p.sku], items: [] });
      map.get(p.service).items.push(i);
    });
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'id', { sensitivity: 'base' }));
  }

  async function prices() {
    try {
      const data = await api('prices');
      if (section !== 'harga' || !box()) return;
      board = data.filter((p) => category[p.sku]);
    } catch (err) {
      return fail(err);
    }
    const g = groups();
    if (pick && !g.some((x) => x.name === pick)) pick = '';
    const h = ctx.esc;
    box().innerHTML = card(I.tag, 'Harga Reseller Mitra &amp; Keluarga', 'Pilih layanan dulu, lalu atur harga tiap paketnya. Floor hanya terlihat Owner. Simpan draf, lalu aktifkan untuk menerbitkan ke website, bot, dan API.',
      '<div class="rsl-picker"><label class="rsl-field" for="rslSvcPick">Pilih Layanan<select id="rslSvcPick" class="rsl-input clean-input">' +
      '<option value="">-- Pilih Layanan --</option>' +
      CATS.map((c) => {
        const list = g.filter((x) => x.cat === c);
        return list.length ? '<optgroup label="' + h(c) + '">' + list.map((x) => '<option value="' + h(x.name) + '"' + (x.name === pick ? ' selected' : '') + '>' + h(x.name) + ' · ' + x.items.length + ' paket</option>').join('') + '</optgroup>' : '';
      }).join('') +
      '</select></label></div><div id="rslSvcBody" class="rsl-mt-lg"></div>');
    drawService();
  }

  function drawService() {
    const body = root.querySelector('#rslSvcBody');
    if (!body) return;
    const h = ctx.esc;
    const g = groups();
    if (!pick) {
      const active = board.filter((p) => p.approval === 'APPROVED').length;
      const attention = board.filter((p) => p.approval !== 'APPROVED' || !floorOf(p)).length;
      const popular = POPULAR.map((k) => g.find((x) => x.name.toLowerCase().includes(k.toLowerCase()))).filter((x, i, a) => x && a.indexOf(x) === i).slice(0, 6);
      body.innerHTML = '<div class="rsl-stats">' +
        '<div class="rsl-stat"><b>' + g.length + '</b><span>Layanan</span></div>' +
        '<div class="rsl-stat"><b>' + board.length + '</b><span>Paket reseller</span></div>' +
        '<div class="rsl-stat"><b>' + active + '</b><span>Harga aktif</span></div>' +
        '<div class="rsl-stat"' + (attention ? ' data-tone="warn"' : '') + '><b>' + attention + '</b><span>Perlu dicek</span></div></div>' +
        (popular.length ? '<p class="rsl-label rsl-mt-lg">Pintasan layanan populer</p><div class="rsl-chips">' + popular.map((x) => '<button type="button" class="rsl-chip" data-own="pick" data-svc="' + h(x.name) + '">' + h(x.name) + '</button>').join('') + '</div>' : '') +
        '<p class="rsl-empty rsl-mt-lg">Pilih satu layanan di atas untuk menampilkan paketnya saja beserta harga Mitra, Keluarga, floor, dan izin API.</p>';
      return;
    }
    const grp = g.find((x) => x.name === pick);
    body.innerHTML = '<div class="rsl-svc-head"><div><b>' + h(grp.name) + '</b> <span class="rsl-pill">' + h(grp.cat) + '</span><small class="rsl-sub">' + grp.items.length + ' paket · selisih dihitung dari harga normal</small></div>' +
      '<button type="button" class="rsl-btn rsl-btn-sm" data-own="pick" data-svc="">' + I.swap + 'Ganti layanan</button></div>' +
      '<div class="rsl-pkgs rsl-mt">' + grp.items.map((i) => pkgCard(board[i], i)).join('') + '</div>';
  }

  function pkgCard(p, i) {
    const h = ctx.esc;
    const floor = floorOf(p);
    const dm = p.draft_mitra != null ? p.draft_mitra : p.active_mitra != null ? p.active_mitra : '';
    const dk = p.draft_keluarga != null ? p.draft_keluarga : p.active_keluarga != null ? p.active_keluarga : '';
    const [label, tone] = APPROVAL[p.approval] || ['Baru', 'warn'];
    const apiOn = p.draft_api_enabled ?? p.api_enabled;
    return '<article class="rsl-pkg" data-i="' + i + '">' +
      '<div class="rsl-pkg-top"><div><p class="rsl-pkg-name">' + h(p.package) + '</p><small class="rsl-sub">' + h(p.sku) + (p.premium ? '' : ' · bukan premium') + (p.approved_at ? ' · aktif ' + ctx.when(p.approved_at) : '') + '</small></div>' +
      '<span class="rsl-status" data-tone="' + tone + '">' + label + '</span></div>' +
      '<div class="rsl-pkg-grid">' +
      '<div><span class="rsl-label">Harga normal (referensi)</span><div class="rsl-ref">' + ctx.rp(p.normal) + '</div></div>' +
      '<label class="rsl-field">Harga Mitra<span class="rsl-money"><input class="rsl-input clean-input" inputmode="numeric" aria-label="Harga Mitra ' + h(p.sku) + '" name="mitra" value="' + h(dm) + '"></span>' + (p.active_mitra ? '<span class="rsl-diff">Selisih ' + ctx.rp(p.normal - p.active_mitra) + '</span>' : '') + '</label>' +
      '<label class="rsl-field">Harga Keluarga<span class="rsl-money"><input class="rsl-input clean-input" inputmode="numeric" aria-label="Harga Keluarga ' + h(p.sku) + '" name="keluarga" value="' + h(dk) + '"></span>' + (p.active_keluarga ? '<span class="rsl-diff">Selisih ' + ctx.rp(p.normal - p.active_keluarga) + '</span>' : '') + '</label>' +
      '<div><span class="rsl-label">Floor (privat)</span><div class="rsl-floor"><span' + (floor ? '' : ' class="rsl-problems"') + '>' + (floor ? ctx.rp(floor) : 'Belum ada') + '</span><button type="button" class="rsl-btn rsl-btn-sm" data-own="floor">Ubah</button></div></div>' +
      '</div>' +
      (p.hold_reason ? '<div class="rsl-alert" data-kind="bad">Ditahan: ' + h(p.hold_reason) + '</div>' : '') +
      '<div class="rsl-pkg-foot"><label class="rsl-switch"><input type="checkbox" name="api" aria-label="API ' + h(p.sku) + '"' + (apiOn ? ' checked' : '') + '><i></i>Boleh dijual lewat API</label><p class="rsl-problems" data-problems aria-live="polite"></p></div>' +
      '<div class="rsl-actions"><button type="button" class="rsl-btn rsl-btn-primary" data-own="activate">Aktifkan</button><button type="button" class="rsl-btn" data-own="draft">Cek &amp; simpan draf</button>' +
      (p.approval === 'APPROVED' ? '<button type="button" class="rsl-btn" data-own="rollback">Kembalikan</button>' : '') +
      '<button type="button" class="rsl-btn rsl-btn-danger" data-own="hold">Tahan</button></div></article>';
  }

  const rowOf = (btn) => {
    const tr = btn.closest('[data-i]');
    return { tr, p: board[Number(tr.dataset.i)] };
  };
  const num = (v) => (String(v).trim() === '' ? null : Number(String(v).replace(/\D/g, '')));

  async function saveDraft(btn) {
    const { tr, p } = rowOf(btn);
    try {
      const plan = await call('prices/' + p.sku + '/draft', { body: { mitra: num(tr.querySelector('[name=mitra]').value), keluarga: num(tr.querySelector('[name=keluarga]').value), api_enabled: tr.querySelector('[name=api]').checked } });
      p._version = plan.current.version;
      const out = tr.querySelector('[data-problems]');
      out.dataset.ready = String(!plan.problems.length);
      out.textContent = plan.problems.length ? plan.problems.map((x) => PROBLEM[x] || x).join(', ') : 'Siap diaktifkan';
      return plan;
    } catch (err) {
      ctx.toast(err.message, 'bad');
      return null;
    }
  }

  async function activate(btn) {
    const { p } = rowOf(btn);
    const plan = await saveDraft(btn);
    if (!plan) return;
    if (plan.problems.length) return ctx.toast('Perbaiki dulu: ' + plan.problems.map((x) => PROBLEM[x] || x).join(', '), 'warn');
    const r = await askReason('Aktifkan harga ' + p.sku + '?', '<p class="rsl-note">Mitra ' + ctx.rp(plan.next.mitra) + ', Keluarga ' + ctx.rp(plan.next.keluarga) + '. Berlaku di website, bot, dan API segera setelah disimpan.</p>');
    if (!r) return;
    try {
      const saved = await call('prices/' + p.sku + '/activate', { body: { expected_version: plan.current.version, reason: r.reason } });
      window.AMCActivity?.log('owner_ubah_produk', p.sku, 'Harga aktif · Mitra ' + ctx.rp(plan.next.mitra) + ', Keluarga ' + ctx.rp(plan.next.keluarga));
      ctx.toast('Harga ' + p.sku + ' aktif' + (saved?.publication === 'synced' ? '' : ' · publikasi Firebase menunggu'));
      prices();
    } catch (err) {
      ctx.toast(err.message, 'bad');
    }
  }

  async function simple(btn, action, title) {
    const { p } = rowOf(btn);
    const r = await askReason(title + ' ' + p.sku + '?');
    if (!r) return;
    try {
      await call('prices/' + p.sku + '/' + action, { body: { reason: r.reason } });
      window.AMCActivity?.log('owner_ubah_produk', p.sku, action === 'hold' ? 'Harga reseller ditahan' : 'Harga reseller dikembalikan');
      prices();
    } catch (err) {
      ctx.toast(err.message, 'bad');
    }
  }

  async function floor(btn) {
    const { p } = rowOf(btn);
    const f = (k) => (p[k] != null ? p[k] : '');
    const r = await ctx.confirmSheet('Floor privat ' + p.sku, '<p class="rsl-note">Isi floor langsung, atau HPP maksimum beserta komponennya. Jangan isi angka tebakan: paket tanpa data modal tetap ditahan.</p>' +
      [['floor_amount', 'Floor langsung (Rp)'], ['hpp_max', 'HPP maksimum (Rp)'], ['payment_fee', 'Biaya pembayaran (Rp)'], ['warranty_reserve', 'Cadangan garansi (Rp)'], ['target_contribution', 'Target kontribusi (Rp)']]
        .map(([k, l]) => '<label class="rsl-field">' + l + '<input class="rsl-input clean-input" inputmode="numeric" name="' + k + '" value="' + ctx.esc(f(k)) + '"></label>').join(''), 'Simpan floor');
    if (!r) return;
    const body = {};
    for (const k of Object.keys(r)) body[k] = num(r[k]);
    try {
      await call('prices/' + p.sku + '/floor', { body });
      // Angka modal sengaja tidak dicatat.
      window.AMCActivity?.log('owner_ubah_produk', p.sku, 'Batas harga privat diubah');
      prices();
    } catch (err) {
      ctx.toast(err.message, 'bad');
    }
  }

  // ----- accounts -----
  const SECTION_COPY = {
    akun: [I.users, 'Daftar Reseller &amp; Saldo', 'Semua akun Mitra, Keluarga, dan Reguler dengan saldo, total belanja selesai, dan riwayat.'],
    tier: [I.crown, 'Ubah Tingkatan Tier', 'Naikkan Mitra ke Keluarga atau turunkan ke Reguler. Perubahan tercatat di log dan tidak mengubah saldo.'],
    akses: [I.key, 'Kontrol API Key', 'Jeda atau aktifkan akses API per akun dan cabut key yang bocor. Key lengkap tidak pernah tampil di sini.'],
  };

  function apiState(a) {
    if (a.api_allowed === 0) return ['Dijeda', 'bad'];
    if (a.tier === 'REGULER' || a.status !== 'ACTIVE') return ['Tidak tersedia', 'warn'];
    if (a.api_key) return ['Aktif', 'ok'];
    if (a.key_status === 'REVOKED') return ['Dicabut', 'bad'];
    return ['Belum ada key', ''];
  }

  async function accounts(q) {
    const view = section, panel = box(), h = ctx.esc;
    q = q || '';
    let rows;
    try { rows = await api('accounts?q=' + encodeURIComponent(q)); } catch (err) { return fail(err); }
    if (panel !== box() || view !== section || !panel) return;
    const btn = (a, k, label, extra = '', cls = '') => `<button type="button" class="rsl-btn rsl-btn-sm ${cls}" data-own="${k}" data-id="${h(a.id)}" ${extra}>${label}</button>`;
    const [ic, title, desc] = SECTION_COPY[view];
    panel.innerHTML = card(ic, title, desc,
      `<div class="rsl-filters"><input class="rsl-input clean-input" type="search" placeholder="Cari nama, email, WA, Telegram" aria-label="Cari akun"><select class="rsl-input clean-input" aria-label="Filter tier"><option value="">Semua tier</option><option value="MITRA">Mitra</option><option value="KELUARGA">Keluarga</option><option value="REGULER">Reguler</option></select></div><p class="rsl-count" aria-live="polite"></p><div class="rsl-accts"></div>`) +
      (view === 'akses' ? '<div id="globalFlags"></div>' : '');
    const input = panel.querySelector('input[type=search]'), filter = panel.querySelector('select');
    function refresh() {
      const list = rows.filter((a) => (!filter.value || a.tier === filter.value) && [a.id, a.display_name, a.contact_email, a.linked].join(' ').toLowerCase().includes(input.value.trim().toLowerCase()));
      panel.querySelector('.rsl-count').textContent = list.length + ' akun';
      panel.querySelector('.rsl-accts').innerHTML = list.map((a) => {
        const [apiLabel, apiTone] = apiState(a);
        return `<article class="rsl-acct">
        <div class="rsl-acct-top"><div><p class="rsl-acct-name">${h(a.display_name || a.id)}</p><small class="rsl-sub">${h(a.contact_email || a.id)} · ${h(a.linked || 'Belum terhubung')}</small></div>
        <span class="rsl-tier" data-tone="${a.status === 'ACTIVE' ? tierTone[a.tier] || '' : 'bad'}">${tierName[a.tier] || h(a.tier)}${a.status === 'ACTIVE' ? '' : ' · Ditangguhkan'}</span></div>
        <div class="rsl-acct-stats"><div><b>${ctx.rp(a.balance)}</b><span>Saldo</span></div><div><b>${ctx.rp(a.spend || 0)}</b><span>Belanja selesai</span></div><div><b><span class="rsl-status" data-tone="${apiTone}">${apiLabel}</span></b><span>Akses API</span></div></div>
        ${view === 'akses' && (a.api_key || a.last_used_at) ? `<p class="rsl-sub">${h(a.api_key || '')}${a.last_used_at ? ' · dipakai ' + ctx.when(a.last_used_at) : ''}</p>` : ''}
        <div class="rsl-actions">${view === 'akses'
          ? btn(a, 'access', a.api_allowed === 0 ? 'Aktifkan API' : 'Jeda API', 'data-enabled="' + (a.api_allowed === 0) + '"', a.api_allowed === 0 ? 'rsl-btn-primary' : '') + (a.api_key ? btn(a, 'revoke', 'Cabut key', '', 'rsl-btn-danger') : '')
          : btn(a, 'tier', 'Ubah tier', '', view === 'tier' ? 'rsl-btn-primary' : '')}${btn(a, 'account', 'Riwayat')}</div></article>`;
      }).join('') || '<p class="rsl-empty">Belum ada akun yang cocok.</p>';
    }
    input.oninput = filter.onchange = refresh;
    refresh();
    if (view === 'akses') settings();
  }

  async function account(id) {
    let x;
    try {
      x = await api('accounts/' + id);
    } catch (err) {
      return ctx.toast(err.message, 'bad');
    }
    const a = x.account;
    const h = ctx.esc;
    ctx.dialog('<h2>' + h(a.display_name || a.id) + '</h2><p class="rsl-note">' + h(a.id) + ' · ' + h(tierName[a.tier]) + ' · saldo ' + ctx.rp(a.balance) + (a.status === 'SUSPENDED' ? ' · ditangguhkan' : '') + '</p>' +
      '<div class="rsl-actions"><button type="button" class="rsl-btn rsl-btn-sm" data-own="tier" data-id="' + a.id + '">Ubah level</button><button type="button" class="rsl-btn rsl-btn-sm" data-own="adjust" data-id="' + a.id + '">Sesuaikan saldo</button>' +
      '<button type="button" class="rsl-btn rsl-btn-sm" data-own="status" data-id="' + a.id + '" data-to="' + (a.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE') + '">' + (a.status === 'ACTIVE' ? 'Tangguhkan' : 'Aktifkan lagi') + '</button>' +
      '<button class="rsl-btn rsl-btn-sm" type="button" data-own="sale" data-id="' + h(id) + '">Catat penjualan terverifikasi</button>' +
      (x.api_key && x.api_key.status === 'ACTIVE' ? '<button type="button" class="rsl-btn rsl-btn-sm rsl-btn-danger" data-own="revoke" data-id="' + a.id + '">Cabut API key</button>' : '') + '</div>' +
      '<h3>Riwayat tier</h3><ul class="rsl-list">' + ((x.events || []).map((t) => '<li><span>' + h(t.from_tier + ' → ' + t.to_tier + ' · ' + t.reason) + '</span><small class="rsl-sub">' + ctx.when(t.created_at) + '</small></li>').join('') || '<li><span class="rsl-sub">Belum ada perubahan tier.</span></li>') + '</ul>' +
      '<h3>Pesanan</h3><ul class="rsl-list">' + ((x.orders || []).map((o) => '<li><span>' + h(o.product || o.type) + ' · ' + h(o.status) + '<small class="rsl-sub">' + h(o.transaction_id) + ' · ' + ctx.when(o.created_at) + '</small></span><b>' + ctx.rp(o.total ?? o.amount) + '</b></li>').join('') || '<li><span class="rsl-sub">Belum ada pesanan.</span></li>') + '</ul>' +
      '<h3>Mutasi</h3><ul class="rsl-list">' + (x.ledger.length ? x.ledger.slice(0, 30).map((m) => '<li><span>' + h(m.entry_type) + '<small class="rsl-sub">' + h(m.reference) + ' · ' + ctx.when(m.created_at) + '</small></span><span class="rsl-end"><b>' + (m.amount > 0 ? '+' : '−') + ctx.rp(Math.abs(m.amount)) + '</b><small class="rsl-sub">' + ctx.rp(m.balance_after) + '</small></span></li>').join('') : '<li><span class="rsl-sub">Belum ada mutasi.</span></li>') + '</ul>' +
      '<div class="rsl-actions"><button class="rsl-btn rsl-btn-primary" value="ok">Tutup</button></div>');
  }

  async function accountAction(btn) {
    const id = btn.dataset.id;
    const act = btn.dataset.own;
    let r;
    try {
      if (act === 'access') {
        const enabled = btn.dataset.enabled === 'true';
        r = await askReason((enabled ? 'Aktifkan' : 'Jeda') + ' API ' + id);
        if (r) await call('accounts/' + id + '/access', { body: { enabled, reason: r.reason } });
      } else if (act === 'sale') {
        r = await askReason('Penjualan selesai', '<p class="rsl-note">Hanya pesanan eksternal terverifikasi yang belum tercatat di pusat. Pakai referensi yang sama untuk koreksi setelah refund. Saldo tidak berubah.</p><label class="rsl-field">Referensi<input name="reference" required minlength="4" class="rsl-input clean-input"></label><label class="rsl-field">Total bersih (Rp)<input name="net" type="number" min="0" required class="rsl-input clean-input"></label>');
        if (r) await call('accounts/' + id + '/sale', { body: { reference: r.reference, net: Number(r.net), reason: r.reason } });
      } else if (act === 'tier') {
        r = await askReason('Ubah level ' + id, '<label class="rsl-field">Level baru<select class="rsl-input clean-input" name="tier"><option value="MITRA">Mitra</option><option value="KELUARGA">Keluarga</option><option value="REGULER">Reguler</option></select></label><p class="rsl-note">Perubahan ini tercatat dan tidak mengubah saldo.</p>');
        if (r) await call('accounts/' + id + '/tier', { body: { tier: r.tier, reason: r.reason } });
      } else if (act === 'adjust') {
        r = await askReason('Sesuaikan saldo ' + id, '<label class="rsl-field">Nominal (negatif untuk mengurangi)<input class="rsl-input clean-input" name="amount" inputmode="numeric" pattern="-?[0-9]+" required></label>', 'adjust');
        if (r) await call('accounts/' + id + '/adjust', { body: { amount: Number(r.amount), reason: r.reason }, idem: ctx.uuid() });
      } else if (act === 'status') {
        r = await askReason((btn.dataset.to === 'SUSPENDED' ? 'Tangguhkan ' : 'Aktifkan lagi ') + id);
        if (r) await call('accounts/' + id + '/status', { body: { status: btn.dataset.to, reason: r.reason } });
      } else if (act === 'revoke') {
        r = await askReason('Cabut API key ' + id);
        if (r) await call('accounts/' + id + '/revoke-key', { body: { reason: r.reason } });
      }
      if (r) {
        window.AMCActivity?.log(act === 'adjust' ? 'owner_ubah_saldo' : 'owner_ubah_pengaturan', id, {
          access: btn.dataset.enabled === 'true' ? 'Akses API diaktifkan' : 'Akses API dijeda',
          sale: 'Penjualan dicatat · ' + ctx.rp(r.net),
          tier: 'Level jadi ' + tierName[r.tier],
          adjust: 'Saldo disesuaikan ' + ctx.rp(r.amount),
          status: btn.dataset.to === 'SUSPENDED' ? 'Akun ditangguhkan' : 'Akun diaktifkan lagi',
          revoke: 'API key dicabut',
        }[act]);
        ctx.toast('Tersimpan');
        document.querySelectorAll('dialog.rsl-dialog[open]').forEach((d) => d.close());
        await accounts();
        if (act !== 'access') account(id);
      }
    } catch (err) {
      ctx.toast(err.message, 'bad');
    }
  }

  async function problems() {
    let list;
    try {
      list = await api('problems');
    } catch (err) {
      return fail(err);
    }
    const h = ctx.esc;
    box().innerHTML = card(I.alert, 'Transaksi Bermasalah', 'Pesanan yang menunggu kiriman manual dan pembayaran yang perlu dicocokkan dengan mutasi AMC Pay.',
      (list.length ? '<ul class="rsl-list">' + list.map((o) => '<li><span><b>' + h(o.product_name ? o.product_name + ' · ' + o.variation : o.purpose) + '</b><small class="rsl-sub">' + h(o.id) + ' · ' + h(o.status) + ' · ' + ctx.when(o.updated_at) + (o.note ? ' · ' + h(o.note) : '') + '</small></span><span class="rsl-actions">' +
        (o.purpose === 'PRODUCT_ORDER'
          ? '<button type="button" class="rsl-btn rsl-btn-sm rsl-btn-primary" data-own="complete" data-id="' + o.id + '">Kirim akun</button><button type="button" class="rsl-btn rsl-btn-sm rsl-btn-danger" data-own="refund" data-id="' + o.id + '">Refund</button>'
          : o.status === 'REVIEW'
            ? '<button type="button" class="rsl-btn rsl-btn-sm rsl-btn-primary" data-own="resolve" data-ok="1" data-id="' + o.id + '">Kreditkan</button><button type="button" class="rsl-btn rsl-btn-sm rsl-btn-danger" data-own="resolve" data-ok="0" data-id="' + o.id + '">Tolak</button>'
            : '') + '</span></li>').join('') + '</ul>' : '<p class="rsl-empty">Tidak ada transaksi bermasalah.</p>'),
      '<button type="button" class="rsl-btn rsl-btn-sm" data-own="reconcile">Cek ulang invoice</button>');
  }

  async function orderAction(btn) {
    const id = btn.dataset.id;
    const act = btn.dataset.own;
    let r;
    try {
      if (act === 'complete') {
        r = await ctx.confirmSheet('Kirim akun ' + id, '<label class="rsl-field">Data akun untuk pembeli<textarea class="rsl-input clean-input" name="delivery" rows="5" required></textarea></label><p class="rsl-note">Disimpan terenkripsi dan bisa dibuka ulang oleh pembeli.</p>', 'Kirim');
        if (r) await call('orders/' + id + '/complete', { body: { delivery: r.delivery } });
      } else if (act === 'refund') {
        r = await askReason('Refund ' + id + ' ke saldo?');
        if (r) await call('orders/' + id + '/refund', { body: { reason: r.reason } });
      } else if (act === 'resolve') {
        r = await askReason((btn.dataset.ok === '1' ? 'Kreditkan pembayaran ' : 'Tolak pembayaran ') + id, '<p class="rsl-note">Cocokkan dulu dengan mutasi di AMC Pay.</p>');
        if (r) await call('orders/' + id + '/resolve', { body: { approve: btn.dataset.ok === '1', reason: r.reason } });
      } else if (act === 'reconcile') {
        const res = await call('reconcile', { body: {} });
        ctx.toast('Dicek ' + res.checked + ', lunas ' + res.settled + ', kedaluwarsa ' + res.expired);
      }
      if (r && act === 'resolve') window.AMCActivity?.log('owner_putuskan_deposit', id, btn.dataset.ok === '1' ? 'Dikreditkan' : 'Ditolak');
      else if (r) window.AMCActivity?.log('owner_ubah_pesanan', id, act === 'refund' ? 'Refund ke saldo' : 'Akun dikirim');
      problems();
    } catch (err) {
      ctx.toast(err.message, 'bad');
    }
  }

  // ----- settings -----
  async function settings() {
    let s;
    try {
      s = await api('settings');
    } catch (err) {
      return fail(err);
    }
    const flags = box()?.querySelector('#globalFlags');
    if (!flags) return;
    flags.innerHTML = card(I.gear, 'Pengaturan Global Reseller', 'Buka atau tutup fitur untuk semua reseller sekaligus. Setiap perubahan meminta alasan dan tercatat di log.',
      '<ul class="rsl-list rsl-settings">' + SETTINGS.map(([k, l, t]) => '<li><span>' + l + '</span><span class="rsl-actions">' +
        (t === 'flag'
          ? '<span class="rsl-pill" data-tone="' + (s[k] === '1' ? 'ok' : 'warn') + '">' + (s[k] === '1' ? 'Aktif' : 'Mati') + '</span><button type="button" class="rsl-btn rsl-btn-sm' + (s[k] === '1' ? '' : ' rsl-btn-primary') + '" data-own="set" data-k="' + k + '" data-v="' + (s[k] === '1' ? '0' : '1') + '" aria-pressed="' + (s[k] === '1') + '">' + (s[k] === '1' ? 'Matikan' : 'Aktifkan') + '</button>'
          : '<b>' + ctx.esc(s[k]) + '</b><button type="button" class="rsl-btn rsl-btn-sm" data-own="set" data-k="' + k + '">Ubah</button>') + '</span></li>').join('') + '</ul>');
  }

  async function setSetting(btn) {
    const k = btn.dataset.k;
    let v = btn.dataset.v;
    const r = await askReason('Ubah pengaturan', v == null ? '<label class="rsl-field">Nilai baru<input class="rsl-input clean-input" name="value" inputmode="numeric" required></label>' : '<p class="rsl-note">' + (v === '1' ? 'Mengaktifkan' : 'Mematikan') + ' fitur ini.</p>');
    if (!r) return;
    if (v == null) v = String(r.value).replace(/\D/g, '');
    try {
      await call('settings', { body: { key: k, value: v, reason: r.reason } });
      const [, label, kind] = SETTINGS.find(([key]) => key === k) || [k, k];
      window.AMCActivity?.log('owner_ubah_pengaturan', label, kind === 'flag' ? (v === '1' ? 'Aktif' : 'Mati') : v);
      settings();
    } catch (err) {
      ctx.toast(err.message, 'bad');
    }
  }

  async function adminLog() {
    let list;
    try {
      list = await api('log');
    } catch (err) {
      return fail(err);
    }
    const h = ctx.esc;
    box().innerHTML = card(I.log, 'Log Admin', 'Jejak setiap perubahan harga, tier, saldo, dan pengaturan beserta alasannya.',
      list.length ? '<ul class="rsl-list">' + list.map((x) => '<li><span><b>' + h(x.action) + '</b><small class="rsl-sub">' + h(x.actor) + (x.account_id ? ' · ' + h(x.account_id) : '') + (x.reference ? ' · ' + h(x.reference) : '') + '</small></span><span class="rsl-end"><small class="rsl-sub">' + ctx.when(x.created_at) + '</small><small class="rsl-sub">' + h(x.reason) + '</small></span></li>').join('') + '</ul>' : '<p class="rsl-empty">Belum ada catatan.</p>');
  }

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-own]');
    if (!b || !ctx) return;
    const a = b.dataset.own;
    if (a === 'nav') {
      section = b.dataset.id;
      draw();
    } else if (a === 'pick') {
      pick = b.dataset.svc || '';
      const sel = root.querySelector('#rslSvcPick');
      if (sel) sel.value = pick;
      drawService();
      if (!pick && sel) sel.focus();
    } else if (a === 'draft') saveDraft(b);
    else if (a === 'activate') activate(b);
    else if (a === 'rollback') simple(b, 'rollback', 'Kembalikan harga sebelumnya untuk');
    else if (a === 'hold') simple(b, 'hold', 'Tahan harga');
    else if (a === 'floor') floor(b);
    else if (a === 'account') account(b.dataset.id);
    else if (['tier', 'adjust', 'status', 'revoke', 'access', 'sale'].includes(a)) accountAction(b);
    else if (['complete', 'refund', 'resolve', 'reconcile'].includes(a)) orderAction(b);
    else if (a === 'set') setSetting(b);
  });
  document.addEventListener('change', (ev) => {
    if (ev.target.id !== 'rslSvcPick' || !ctx) return;
    pick = ev.target.value;
    drawService();
  });
  document.addEventListener('submit', (ev) => {
    if (ev.target.dataset && ev.target.dataset.ownForm === 'search') {
      ev.preventDefault();
      accounts(ev.target.q.value.trim());
    }
  });

  window.AMCResellerOwner = { mount };
})();
