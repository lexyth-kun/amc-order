/*
 * AMC Reseller owner panel. Loaded only for owner accounts; every action is authorized
 * again on the server. Floors and costs are shown here and nowhere else.
 */
(function () {
  'use strict';
  let ctx;
  let root;
  let section = 'akun';
  const category = {"AMC-0017": "AI", "AMC-0015": "AI", "AMC-0016": "AI", "AMC-0060": "AI", "AMC-0018": "AI", "AMC-0019": "AI", "AMC-0258": "AI", "AMC-0001": "Desain", "AMC-0002": "Desain", "AMC-0003": "Desain", "AMC-0004": "Desain", "AMC-0059": "Desain", "AMC-0005": "Desain", "AMC-0011": "Desain", "AMC-0012": "Desain", "AMC-0010": "Desain", "AMC-0009": "Desain", "AMC-0007": "Desain", "AMC-0008": "Desain", "AMC-0013": "Desain", "AMC-0014": "Desain", "AMC-0035": "Desain", "AMC-0040": "Streaming", "AMC-0027": "Streaming", "AMC-0026": "Streaming", "AMC-0024": "Streaming", "AMC-0025": "Streaming", "AMC-0028": "Streaming", "AMC-0038": "Streaming", "AMC-0039": "Streaming", "AMC-0037": "Streaming", "AMC-0036": "Streaming", "AMC-0032": "Streaming", "AMC-0033": "Streaming", "AMC-0034": "Streaming", "AMC-0031": "Streaming", "AMC-0259": "Streaming", "AMC-0042": "VPN", "AMC-0043": "VPN", "AMC-0044": "VPN", "AMC-0066": "VPN", "AMC-0045": "VPN", "AMC-0053": "VPN", "AMC-0055": "VPN", "AMC-0257": "VPN", "AMC-0058": "VPN", "AMC-0047": "VPN", "AMC-0050": "VPN"};
  const tierName = { REGULER: 'Reguler', MITRA: 'Mitra', KELUARGA: 'Keluarga' };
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

  const api = (path, opts) => ctx.callOwner(path, opts);
  const call = (path, opts) => ctx.withReauth(() => api(path, opts));

  async function askReason(title, extraHtml, label) {
    const r = await ctx.confirmSheet(title, (extraHtml || '') + '<label class="rsl-field">Alasan (tercatat di log' + (label === 'adjust' ? ' dan terlihat reseller di mutasi' : '') + ')<input class="rsl-input" name="reason" minlength="3" required></label>', 'Simpan');
    return r;
  }

  function mount(el, c) {
    ctx = c;
    root = el;
    if(c.setupOnly) section = 'harga';
    draw();
  }

  function draw() {
    const nav = [['akun','Reseller & saldo'],['tier','Ubah tier'],['akses','API reseller'],['harga','Harga khusus']];
    if(ctx.setupOnly) nav.splice(0,3);
    root.innerHTML = '<div class="rsl-chips"  role="group" aria-label="Menu owner" style="margin-bottom:1rem">' + nav.map(([id, l]) => '<button type="button" class="rsl-chip" data-own="nav" data-id="' + id + '" aria-pressed="' + (section === id) + '">' + l + '</button>').join('') + '</div><div id="rslOwn"><div class="rsl-skeleton" style="width:40%"></div></div>';
    if(!ctx.setupOnly) root.insertAdjacentHTML('beforeend','<div class="rsl-actions rsl-secondary"><button type="button" class="rsl-btn" data-own="nav" data-id="masalah">Transaksi bermasalah</button><button type="button" class="rsl-btn" data-own="nav" data-id="log">Log admin</button></div>');
    ({ harga: prices, akun: accounts, tier: accounts, akses: accounts, masalah: problems, log: adminLog })[section]();
  }

  const box = () => root.querySelector('#rslOwn');
  const fail = (err) => {
    const b = box();
    if (b) b.innerHTML = '<div class="rsl-alert" data-kind="bad">' + ctx.esc(err.message) + '</div>';
  };

  // ----- prices -----
  let board = [];
  async function prices() {
    try {
      const data = await api('prices');
      if(section!=='harga' || !box()) return;
      board=data.filter(p=>category[p.sku]);
    } catch (err) {
      return fail(err);
    }
    box().innerHTML = '<div class="rsl-filters"><input class="rsl-input" type="search" placeholder="Cari layanan, paket, SKU" aria-label="Cari paket"><select aria-label="Kategori" class="rsl-input"><option value="">Semua kategori</option><option>AI</option><option>Desain</option><option>Streaming</option><option>VPN</option></select><strong aria-live="polite"></strong></div><p class="rsl-note">Selisih dihitung dari harga normal. Batas biaya hanya terlihat oleh Owner. Simpan draf lalu aktifkan untuk menerbitkan perubahan.</p>' +
      '<div class="rsl-table-wrap"><table class="rsl-table rsl-cards"><thead><tr><th>Paket</th><th>Normal</th><th>API</th><th>Mitra</th><th>Keluarga</th><th>Floor (privat)</th><th>Status</th><th>Aksi</th></tr></thead><tbody>' +
      board.map((p, i) => {
        const floor = p.floor_amount || (p.hpp_max ? Number(p.hpp_max) + Number(p.payment_fee || 0) + Number(p.warranty_reserve || 0) + Number(p.target_contribution || 0) : null);
        const dm = p.draft_mitra != null ? p.draft_mitra : p.active_mitra != null ? p.active_mitra : '';
        const dk = p.draft_keluarga != null ? p.draft_keluarga : p.active_keluarga != null ? p.active_keluarga : '';
        return '<tr data-i="' + i + '"><td data-label="Paket" class="rsl-card-title"><b>' + ctx.esc(p.service) + '</b><br><small>' + ctx.esc(p.package) + ' · ' + ctx.esc(p.sku) + (p.premium ? '' : ' · bukan premium') + '</small></td>' +
          '<td data-label="Normal">' + ctx.rp(p.normal) + '</td><td data-label="API"><label><input type="checkbox" name="api" aria-label="API ' + ctx.esc(p.sku) + '" ' + ((p.draft_api_enabled ?? p.api_enabled) ? 'checked':'') + '> Izin</label></td>' +
          '<td data-label="Mitra"><input inputmode="numeric" aria-label="Harga Mitra ' + ctx.esc(p.sku) + '" name="mitra" value="' + ctx.esc(dm) + '">' + (p.active_mitra ? '<br><small>Selisih ' + ctx.rp(p.normal-p.active_mitra) + '</small>' : '') + '</td>' +
          '<td data-label="Keluarga"><input inputmode="numeric" aria-label="Harga Keluarga ' + ctx.esc(p.sku) + '" name="keluarga" value="' + ctx.esc(dk) + '">' + (p.active_keluarga ? '<br><small>Selisih ' + ctx.rp(p.normal-p.active_keluarga) + '</small>' : '') + '</td>' +
          '<td data-label="Floor (privat)">' + (floor ? ctx.rp(floor) : '<span class="rsl-problems">belum ada</span>') + '<br><button type="button" class="rsl-btn" style="margin-top:.25rem" data-own="floor">Ubah</button></td>' +
          '<td data-label="Status"><span class="rsl-status" data-s="' + (p.approval === 'APPROVED' ? 'completed' : p.approval === 'HELD' ? 'failed' : 'pending') + '">' + ({ APPROVED: 'Aktif', PROPOSED: 'Usulan', HELD: 'Ditahan', DISABLED: 'Nonaktif' }[p.approval] || 'Baru') + '</span>' + (p.hold_reason ? '<br><small class="rsl-problems">' + ctx.esc(p.hold_reason) + '</small>' : '') + '<div class="rsl-problems" data-problems></div></td>' +
          '<td data-label="Aksi" class="rsl-card-wide"><div class="rsl-actions"><button type="button" class="rsl-btn" data-own="draft">Cek &amp; simpan draft</button><button type="button" class="rsl-btn rsl-btn-primary" data-own="activate">Aktifkan</button>' +
          (p.approval === 'APPROVED' ? '<button type="button" class="rsl-btn" data-own="rollback">Kembalikan</button>' : '') +
          '<button type="button" class="rsl-btn rsl-btn-danger" data-own="hold">Tahan</button></div></td></tr>';
      }).join('') + '</tbody></table></div>';
    const find=box().querySelector('input[type=search]'), filter=box().querySelector('select');
    function refresh(){
      let shown=0;
      box().querySelectorAll('tr[data-i]').forEach(tr=>{
        const p=board[tr.dataset.i];
        tr.hidden=!!((filter.value && category[p.sku]!==filter.value) || ![p.service,p.package,p.sku].join(' ').toLowerCase().includes(find.value.trim().toLowerCase()));
        if(!tr.hidden) shown++;
      });
      box().querySelector('.rsl-filters strong').textContent=shown+' paket';
    }
    find.oninput=filter.onchange=refresh;
    refresh();
  }

  const rowOf = (btn) => {
    const tr = btn.closest('tr');
    return { tr, p: board[Number(tr.dataset.i)] };
  };
  const num = (v) => (String(v).trim() === '' ? null : Number(String(v).replace(/\D/g, '')));

  async function saveDraft(btn) {
    const { tr, p } = rowOf(btn);
    try {
      const plan = await call('prices/' + p.sku + '/draft', { body: { mitra: num(tr.querySelector('[name=mitra]').value), keluarga: num(tr.querySelector('[name=keluarga]').value), api_enabled: tr.querySelector('[name=api]').checked } });
      p._version = plan.current.version;
      tr.querySelector('[data-problems]').dataset.ready=String(!plan.problems.length);
      tr.querySelector('[data-problems]').textContent = plan.problems.length ? plan.problems.map((x) => PROBLEM[x] || x).join(', ') : 'Siap diaktifkan';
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
      const saved=await call('prices/' + p.sku + '/activate', { body: { expected_version: plan.current.version, reason: r.reason } });
      ctx.toast('Harga ' + p.sku + ' aktif' + (saved?.publication==='synced'?'':' · publikasi Firebase menunggu'));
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
        .map(([k, l]) => '<label class="rsl-field">' + l + '<input class="rsl-input" inputmode="numeric" name="' + k + '" value="' + ctx.esc(f(k)) + '"></label>').join(''), 'Simpan floor');
    if (!r) return;
    const body = {};
    for (const k of Object.keys(r)) body[k] = num(r[k]);
    try {
      await call('prices/' + p.sku + '/floor', { body });
      prices();
    } catch (err) {
      ctx.toast(err.message, 'bad');
    }
  }

  // ----- accounts -----
  async function accounts(q) {
    const view=section, panel=box(), h=ctx.esc;
    q=q||'';
    let rows;
    try {rows=await api('accounts?q='+encodeURIComponent(q))} catch(err){return fail(err)}
    if(panel!==box() || view!==section || !panel) return;
    const action=(a,k,label,extra='')=>`<button type="button" class="rsl-btn" data-own="${k}" data-id="${h(a.id)}" ${extra}>${label}</button>`;
    panel.innerHTML=`<div class="rsl-filters"><input class="rsl-input" type="search" placeholder="Nama, email, WA, Telegram" aria-label="Cari akun"><select class="rsl-input" aria-label="Filter tier"><option value="">Semua tier</option><option value="MITRA">Mitra</option><option value="KELUARGA">Keluarga</option><option value="REGULER">Reguler</option></select><strong aria-live="polite"></strong></div>
      <div class="rsl-table-wrap"><table class="rsl-table rsl-cards"><thead><tr><th>Akun</th><th>Tier</th><th>Saldo</th><th>Belanja selesai</th><th>Akses API</th><th>Kelola</th></tr></thead><tbody></tbody></table></div><div id="globalFlags"></div>`;
    const input=panel.querySelector('input'), filter=panel.querySelector('select');
    function refresh(){
      const list=rows.filter(a=>(!filter.value||a.tier===filter.value)&&[a.id,a.display_name,a.contact_email,a.linked].join(' ').toLowerCase().includes(input.value.trim().toLowerCase()));
      panel.querySelector('strong').textContent=list.length+' akun';
      panel.querySelector('tbody').innerHTML=list.map(a=>`<tr>
        <td class="rsl-card-title"><b>${h(a.display_name||a.id)}</b><br><small>${h(a.contact_email||a.id)}<br>${h(a.linked||'Belum terhubung')}</small></td>
        <td data-label="Tier">${tierName[a.tier]}<br><small>${a.status==='ACTIVE'?'Aktif':'Ditangguhkan'}</small></td>
        <td data-label="Saldo">${ctx.rp(a.balance)}</td><td data-label="Belanja selesai">${ctx.rp(a.spend||0)}</td>
        <td data-label="API">${a.api_allowed===0?'Dijeda':a.tier==='REGULER'||a.status!=='ACTIVE'?'Tidak tersedia':a.api_key?'Aktif':a.key_status==='REVOKED'?'Dicabut':'Belum ada key'}<br><small>${h(a.api_key||'')}${a.last_used_at?'<br>Dipakai '+ctx.when(a.last_used_at):''}</small></td>
        <td class="rsl-card-wide"><div class="rsl-actions">${action(a,'account','Riwayat')}${view==='akses'? action(a,'access',a.api_allowed===0?'Aktifkan':'Jeda','data-enabled="'+(a.api_allowed===0)+'"')+(a.api_key?action(a,'revoke','Cabut key'):''):action(a,'tier','Ubah tier')}</div></td></tr>`).join('')||'<tr><td colspan="6" class="rsl-card-wide rsl-empty">Belum ada akun yang cocok.</td></tr>';
    }
    input.oninput=filter.onchange=refresh;refresh();
    if(view==='akses') settings();
  }

  async function account(id) {
    let x;
    try {
      x = await api('accounts/' + id);
    } catch (err) {
      return ctx.toast(err.message, 'bad');
    }
    const a = x.account;
    ctx.dialog('<h2>' + ctx.esc(a.display_name || a.id) + '</h2><p class="rsl-note">' + ctx.esc(a.id) + ' · ' + ctx.esc(tierName[a.tier]) + ' · saldo ' + ctx.rp(a.balance) + (a.status === 'SUSPENDED' ? ' · ditangguhkan' : '') + '</p>' +
      '<div class="rsl-actions"><button type="button" class="rsl-btn" data-own="tier" data-id="' + a.id + '">Ubah level</button><button type="button" class="rsl-btn" data-own="adjust" data-id="' + a.id + '">Sesuaikan saldo</button>' +
      '<button type="button" class="rsl-btn" data-own="status" data-id="' + a.id + '" data-to="' + (a.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE') + '">' + (a.status === 'ACTIVE' ? 'Tangguhkan' : 'Aktifkan lagi') + '</button>' +
      (x.api_key && x.api_key.status === 'ACTIVE' ? '<button type="button" class="rsl-btn rsl-btn-danger" data-own="revoke" data-id="' + a.id + '">Cabut API key</button>' : '') + '</div>' +
      '<button class="rsl-btn" type="button" data-own="sale" data-id="'+ctx.esc(id)+'">Catat penjualan terverifikasi</button>'+
      '<h2>Riwayat tier</h2><ul class="rsl-list">'+(x.events||[]).map(t=>'<li>'+ctx.esc(t.from_tier+' → '+t.to_tier+' · '+t.reason)+'<small>'+ctx.when(t.created_at)+'</small></li>').join('')+'</ul>'+
      '<h2>Pesanan</h2><ul class="rsl-list">'+(x.orders||[]).map(o=>'<li><span>'+ctx.esc(o.product||o.type)+' · '+ctx.esc(o.status)+'<br><small>'+ctx.esc(o.transaction_id)+' · '+ctx.when(o.created_at)+'</small></span><b>'+ctx.rp(o.total??o.amount)+'</b></li>').join('')+'</ul>'+
      '<h2 style="font-size:1rem">Mutasi</h2><ul class="rsl-list">' + (x.ledger.length ? x.ledger.slice(0, 30).map((m) => '<li><span>' + ctx.esc(m.entry_type) + '<br><small class="rsl-note">' + ctx.esc(m.reference) + ' · ' + ctx.when(m.created_at) + '</small></span><span style="text-align:right"><b>' + (m.amount > 0 ? '+' : '−') + ctx.rp(Math.abs(m.amount)) + '</b><br><small class="rsl-note">' + ctx.rp(m.balance_after) + '</small></span></li>').join('') : '<li class="rsl-empty">Belum ada mutasi.</li>') + '</ul>' +
      '<div class="rsl-actions"><button class="rsl-btn" value="ok">Tutup</button></div>');
  }

  async function accountAction(btn) {
    const id = btn.dataset.id;
    const act = btn.dataset.own;
    let r;
    try {
      if(act==='access'){
        const enabled=btn.dataset.enabled==='true';
        r=await askReason((enabled?'Aktifkan':'Jeda')+' API '+id);
        if(r)await call('accounts/'+id+'/access',{body:{enabled,reason:r.reason}});
      }else if(act==='sale'){
        r=await askReason('Penjualan selesai','<p>Hanya pesanan eksternal terverifikasi yang belum tercatat di pusat. Pakai referensi yang sama untuk koreksi setelah refund. Saldo tidak berubah.</p><label class="rsl-field">Referensi<input name="reference" required minlength="4" class="rsl-input"></label><label class="rsl-field">Total bersih (Rp)<input name="net" type="number" min="0" required class="rsl-input"></label>');
        if(r)await call('accounts/'+id+'/sale',{body:{reference:r.reference,net:Number(r.net),reason:r.reason}});
      }else if (act === 'tier') {
        r = await askReason('Ubah level ' + id, '<label class="rsl-field">Level baru<select class="rsl-input" name="tier"><option value="MITRA">Mitra</option><option value="KELUARGA">Keluarga</option><option value="REGULER">Reguler</option></select></label><p class="rsl-note">Perubahan ini tercatat dan tidak mengubah saldo.</p>');
        if (r) await call('accounts/' + id + '/tier', { body: { tier: r.tier, reason: r.reason } });
      } else if (act === 'adjust') {
        r = await askReason('Sesuaikan saldo ' + id, '<label class="rsl-field">Nominal (negatif untuk mengurangi)<input class="rsl-input" name="amount" inputmode="numeric" pattern="-?[0-9]+" required></label>', 'adjust');
        if (r) await call('accounts/' + id + '/adjust', { body: { amount: Number(r.amount), reason: r.reason }, idem: ctx.uuid() });
      } else if (act === 'status') {
        r = await askReason((btn.dataset.to === 'SUSPENDED' ? 'Tangguhkan ' : 'Aktifkan lagi ') + id);
        if (r) await call('accounts/' + id + '/status', { body: { status: btn.dataset.to, reason: r.reason } });
      } else if (act === 'revoke') {
        r = await askReason('Cabut API key ' + id);
        if (r) await call('accounts/' + id + '/revoke-key', { body: { reason: r.reason } });
      }
      if (r) {
        ctx.toast('Tersimpan');
        document.querySelectorAll('dialog.rsl-dialog[open]').forEach((d) => d.close());
        await accounts();
        if(act!=='access') account(id);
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
    box().innerHTML = '<div class="rsl-actions" style="margin-bottom:1rem"><button type="button" class="rsl-btn" data-own="reconcile">Cek ulang invoice kedaluwarsa</button></div>' +
      (list.length ? '<ul class="rsl-list">' + list.map((o) => '<li><span><b>' + ctx.esc(o.product_name ? o.product_name + ' · ' + o.variation : o.purpose) + '</b><br><small class="rsl-note">' + ctx.esc(o.id) + ' · ' + ctx.esc(o.status) + ' · ' + ctx.when(o.updated_at) + (o.note ? ' · ' + ctx.esc(o.note) : '') + '</small></span><span class="rsl-actions" style="justify-content:flex-end">' +
        (o.purpose === 'PRODUCT_ORDER'
          ? '<button type="button" class="rsl-btn" style="min-height:36px" data-own="complete" data-id="' + o.id + '">Kirim akun</button><button type="button" class="rsl-btn rsl-btn-danger" style="min-height:36px" data-own="refund" data-id="' + o.id + '">Refund</button>'
          : o.status === 'REVIEW'
            ? '<button type="button" class="rsl-btn" style="min-height:36px" data-own="resolve" data-ok="1" data-id="' + o.id + '">Kreditkan</button><button type="button" class="rsl-btn rsl-btn-danger" style="min-height:36px" data-own="resolve" data-ok="0" data-id="' + o.id + '">Tolak</button>'
            : '') + '</span></li>').join('') + '</ul>' : '<p class="rsl-empty">Tidak ada transaksi bermasalah.</p>');
  }

  async function orderAction(btn) {
    const id = btn.dataset.id;
    const act = btn.dataset.own;
    let r;
    try {
      if (act === 'complete') {
        r = await ctx.confirmSheet('Kirim akun ' + id, '<label class="rsl-field">Data akun untuk pembeli<textarea class="rsl-input" name="delivery" rows="5" required></textarea></label><p class="rsl-note">Disimpan terenkripsi dan bisa dibuka ulang oleh pembeli.</p>', 'Kirim');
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
    const flags=box()?.querySelector('#globalFlags');
    if(!flags) return;
    flags.innerHTML = '<h3>Pengaturan global</h3><ul class="rsl-list">' + SETTINGS.map(([k, l, t]) => '<li><span>' + l + '</span><span class="rsl-actions">' +
      (t === 'flag'
        ? '<button type="button" class="rsl-btn" style="min-height:36px" data-own="set" data-k="' + k + '" data-v="' + (s[k] === '1' ? '0' : '1') + '" aria-pressed="' + (s[k] === '1') + '">' + (s[k] === '1' ? 'Aktif · matikan' : 'Mati · aktifkan') + '</button>'
        : '<b>' + ctx.esc(s[k]) + '</b><button type="button" class="rsl-btn" style="min-height:36px" data-own="set" data-k="' + k + '">Ubah</button>') + '</span></li>').join('') + '</ul>';
  }

  async function setSetting(btn) {
    const k = btn.dataset.k;
    let v = btn.dataset.v;
    const r = await askReason('Ubah pengaturan', v == null ? '<label class="rsl-field">Nilai baru<input class="rsl-input" name="value" inputmode="numeric" required></label>' : '<p class="rsl-note">' + (v === '1' ? 'Mengaktifkan' : 'Mematikan') + ' fitur ini.</p>');
    if (!r) return;
    if (v == null) v = String(r.value).replace(/\D/g, '');
    try {
      await call('settings', { body: { key: k, value: v, reason: r.reason } });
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
    box().innerHTML = '<ul class="rsl-list">' + (list.length ? list.map((x) => '<li><span><b>' + ctx.esc(x.action) + '</b><br><small class="rsl-note">' + ctx.esc(x.actor) + (x.account_id ? ' · ' + ctx.esc(x.account_id) : '') + (x.reference ? ' · ' + ctx.esc(x.reference) : '') + '</small></span><span class="rsl-note" style="text-align:right">' + ctx.when(x.created_at) + '<br>' + ctx.esc(x.reason) + '</span></li>').join('') : '<li class="rsl-empty">Belum ada catatan.</li>') + '</ul>';
  }

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-own]');
    if (!b || !ctx) return;
    const a = b.dataset.own;
    if (a === 'nav') {
      section = b.dataset.id;
      draw();
    } else if (a === 'draft') saveDraft(b);
    else if (a === 'activate') activate(b);
    else if (a === 'rollback') simple(b, 'rollback', 'Kembalikan harga sebelumnya untuk');
    else if (a === 'hold') simple(b, 'hold', 'Tahan harga');
    else if (a === 'floor') floor(b);
    else if (a === 'account') account(b.dataset.id);
    else if (['tier', 'adjust', 'status', 'revoke','access','sale'].includes(a)) accountAction(b);
    else if (['complete', 'refund', 'resolve', 'reconcile'].includes(a)) orderAction(b);
    else if (a === 'set') setSetting(b);
  });
  document.addEventListener('submit', (ev) => {
    if (ev.target.dataset && ev.target.dataset.ownForm === 'search') {
      ev.preventDefault();
      accounts(ev.target.q.value.trim());
    }
  });

  window.AMCResellerOwner = { mount };
})();
