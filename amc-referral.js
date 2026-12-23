// Invitation entry points share one claim policy. Only the authenticated Owner flow can credit a wallet.
window.AMCReferral = (() => {
    const el = id => document.getElementById(id);
    const current = () => window.AMCFirebaseAccount?.currentUser;
    const normalize = raw => typeof raw === 'string' && /^[A-Za-z0-9_-]{3,24}$/.test(raw) ? raw.toUpperCase() : '';
    const temporaryDomains = new Set([
        'amc.web.id', 'mail.amc.web.id', 'tempmail.amc.web.id', 'mailinator.com',
        'guerrillamail.com', '10minutemail.com', 'yopmail.com', 'temp-mail.org', 'sharklasers.com'
    ]);
    const deviceMessage = 'Kode referral tidak dapat digunakan dari perangkat yang sama. Akunmu tetap aktif dan bisa dipakai belanja.';
    const depositMessage = 'Kode referral hanya bisa dipakai sebelum deposit pertama.';
    const used = data => Boolean(data?.referredByUid || data?.referredByCode || data?.referredBy);
    const paid = status => ['paid','accepted','approved','success','sukses','completed','lunas'].includes(String(status).toLowerCase());
    const deposited = entries => Object.values(entries || {}).some(d => paid(d?.status));
    const money = amount => 'Rp' + Number(amount || 0).toLocaleString('id-ID');
    const claimed = new Set();
    let noticeTimer, centralCheck, seenUid = '';
    let historyReady = false;
    const centralDeposit = row => row?.entry_type === 'DEPOSIT' ||
        (['membership_deposit','deposit'].includes(row?.type) && paid(row.status));
    const knownDeposit = uid => {
        try { return localStorage.getItem('amc_deposited_' + uid) === '1'; } catch { return false; }
    };
    function rememberDeposit(uid){
        try { localStorage.setItem('amc_deposited_' + uid, '1'); } catch {}
    }

    function notice(text){
        clearTimeout(noticeTimer);
        el('amcReferralToast').textContent = text;
        noticeTimer = setTimeout(() => { el('amcReferralToast').textContent = ''; }, 4000);
    }

    // Setiap penolakan memberi langkah berikutnya: perbaiki kode, coba lagi, atau lanjut belanja.
    function guide(err, code){
        const shop = { label: 'Lanjut Belanja', run: () => setOrderTab('order-aplikasi') };
        const admin = { label: 'Chat Admin', run: () => window.open('https://wa.me/6285117120101', '_blank', 'noopener,noreferrer') };
        const back = label => ({ label, run: () => { setOrderTab('referral'); el('profileReferralInput').focus(); } });
        const message = err.message || 'Kode referral belum bisa dipakai.';
        const steps = {
            code: [back('Perbaiki Kode'), shop],
            reload: [{ label: 'Muat Ulang Halaman', run: () => location.reload() }, shop],
            blocked: [shop, admin],
            verify: [{ label: 'Kirim Email Verifikasi', run: () => void verify(code) }, shop],
            used: [shop, { label: 'Kembali' }],
        }[err.reason] || [{ label: 'Coba Lagi', run: () => void claim(current(), code) }, shop];
        showCustomAlert('Kode Referral Belum Terpasang', message, steps);
    }

    async function verify(code){
        const user = current();
        const shop = { label: 'Lanjut Belanja', run: () => setOrderTab('order-aplikasi') };
        try {
            await window.AMCFirebaseAccount.sendVerification();
            showCustomAlert('Cek Email Kamu', 'Link verifikasi dikirim ke ' + user.email + '. Buka linknya, lalu kembali ke sini. Cek folder spam kalau belum muncul.',
                [{ label: 'Sudah Verifikasi, Pakai Kode', run: () => void claim(current(), code) }, shop]);
        } catch {
            showCustomAlert('Email Belum Terkirim', 'Tunggu sekitar satu menit, lalu coba lagi. Kode referralmu masih tersimpan.',
                [{ label: 'Coba Lagi', run: () => void verify(code) }, shop]);
        }
    }

    function fail(message, reason){ return Object.assign(Error(message), { reason }); }

    function deviceId(){
        let id = localStorage.getItem('amc_device_id');
        if(!id){
            id = crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2,'0')).join('');
            localStorage.setItem('amc_device_id', id);
        }
        return id;
    }

    function canonicalEmail(email){
        const [name, domain] = String(email || '').toLowerCase().trim().split('@');
        if(!name || !domain) return '';
        if(domain === 'gmail.com' || domain === 'googlemail.com') return name.split('+')[0].replaceAll('.', '') + '@gmail.com';
        return name + '@' + domain;
    }

    async function remember(user){
        try {
            const device = deviceId();
            if(!user?.uid) return;
            const seen = JSON.parse(localStorage.getItem('amc_seen_uids') || '[]');
            if(!seen.includes(user.uid)) localStorage.setItem('amc_seen_uids', JSON.stringify([...seen, user.uid]));
            const email = canonicalEmail(user.email);
            if(!email.endsWith('@gmail.com')) return { device, seen };
            // Retain a device-specific digest, never the previous user's address.
            const bytes = new TextEncoder().encode(device + '/' + email);
            const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
            const key = 'amc_seen_gmail_' + Array.from(hash, b => b.toString(16).padStart(2,'0')).join('');
            const first = localStorage.getItem(key);
            if(!first) localStorage.setItem(key, user.uid);
            return { device, seen, duplicate: Boolean(first && first !== user.uid) };
        } catch {
            // Storage is optional for authentication. A claim still requires the device check.
            return null;
        }
    }

    async function validate(user, code, mine, inviter, reverse){
        if(!normalize(code)) throw fail('Gunakan 3–24 huruf, angka, tanda hubung atau garis bawah.', 'code');
        if(used(mine)) throw fail('Akun ini sudah memakai kode referral.', 'used');
        if(mine.firstDepositAt || mine.hasDeposited || knownDeposit(user.uid)) throw fail(depositMessage, 'used');
        if(!inviter?.uid) throw fail('Kode referral tidak ditemukan.', 'code');
        if(inviter.uid === user.uid || normalize(mine.ownCode) === code) throw fail('Tidak bisa memakai kode referral sendiri.', 'blocked');
        if(reverse || inviter.referredByUid === user.uid || inviter.referredBy === user.uid ||
           (mine.ownCode && normalize(inviter.referredByCode) === normalize(mine.ownCode))){
            throw fail('Kamu dan temanmu tidak bisa saling memakai kode referral.', 'blocked');
        }
        const email = canonicalEmail(user.email);
        if(!email || temporaryDomains.has(email.split('@')[1])) throw fail('Gunakan email pribadi untuk mengklaim referral.', 'blocked');
        const info = await remember(user);
        if(!info) throw Error('Aktifkan penyimpanan browser untuk memakai kode referral.');
        if(info.seen.includes(inviter.uid) || info.duplicate || email === canonicalEmail(inviter.email)) throw fail(deviceMessage, 'blocked');
        return info.device;
    }

    function pending(){
        try { return normalize(localStorage.getItem('amc_pending_ref')); } catch { return ''; }
    }

    function clear(code){
        if(code !== undefined && pending() !== code) return;
        try { localStorage.removeItem('amc_pending_ref'); } catch {}
        el('amcInviteBanner').hidden = true;
        el('amcRegReferral').value = '';
        el('profileReferralInput').value = '';
    }

    function capture(){
        const params = new URLSearchParams(location.search);
        const code = normalize(params.get('ref') ?? params.get('kode_referral') ?? params.get('referral') ?? params.get('kode'));
        if(code){
            try { localStorage.setItem('amc_pending_ref', code); } catch {}
        }
        const value = code || pending();
        el('amcInviteCode').textContent = value;
        el('amcInviteBanner').hidden = !value;
        el('profileReferralInput').value = value;
        el('amcRegReferral').value = value;
        void remember(current());
        render();
    }

    function reset(user){
        void remember(user);
        centralCheck = null;
        historyReady = false;
        window.AMCReferralData = {};
        window.AMCReferralMembers = {};
        el('profileReferralInput').value = pending();
        el('inputReferral').value = '';
        render();
    }

    function shareURL(){
        const code = normalize(window.AMCReferralData?.ownCode);
        return current() && code ? 'https://order.amc.web.id/?ref=' + code : '';
    }

    async function copy(){
        const url = shareURL();
        if(!url) return;
        try {
            await navigator.clipboard.writeText(url);
            notice('Link undangan tersalin');
        } catch {
            const range = document.createRange();
            range.selectNodeContents(el('profileReferralCode'));
            const selection = window.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
            notice('Pilih Salin untuk menyalin link undangan.');
        }
    }

    // Read the same authenticated order history as the reseller tab, without changing its checkout state.
    async function checkCentral(user, fresh = false){
        if(!fresh && centralCheck?.uid === user.uid) return centralCheck.request;
        const request = (async () => {
            const token = await user.getIdToken();
            const history = async path => {
                const res = await fetch('https://api.amc.web.id/api/web/reseller/' + path, {
                    headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
                    cache: 'no-store', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(8000)
                });
                const json = await res.json();
                if(!res.ok || json.success === false || !Array.isArray(json.data)) throw Error('Riwayat deposit belum bisa diperiksa.');
                return json.data.some(centralDeposit);
            };
            const results = await Promise.allSettled([history('orders'), history('mutations')]);
            if(results.some(r => r.value === true)){
                rememberDeposit(user.uid);
                return true;
            }
            if(results.some(r => r.status === 'rejected')) throw Error('Riwayat deposit belum lengkap.');
            return false;
        })();
        const check = centralCheck = { uid: user.uid, request };
        try {
            check.deposited = await request;
            return check.deposited;
        } catch {
            check.failed = true;
            throw Error('Riwayat deposit belum bisa diperiksa. Coba lagi nanti.');
        } finally {
            if(centralCheck === check) renderClaim();
        }
    }

    function renderClaim(){
        const user = current();
        const data = window.AMCReferralData || {};
        const locked = used(data) || data.hasDeposited || data.firstDepositAt || centralCheck?.deposited ||
            (user && (knownDeposit(user.uid) || deposited(window.AMCUserDeposits)));
        el('referralClaim').hidden = !user || Boolean(locked);
        const ready = historyReady && centralCheck?.deposited === false && Boolean(data.ownCode);
        el('profileReferralInput').disabled = !ready || !user || Boolean(locked) || claimed.has(user?.uid);
        el('profileReferralButton').disabled = el('profileReferralInput').disabled;
        el('profileReferralState').textContent = centralCheck?.failed ? 'Riwayat deposit belum tersedia. Buka kembali tab Referral untuk mencoba lagi.'
            : !ready ? 'Memeriksa riwayat deposit…' : 'Satu kali saja, sebelum deposit pertama.';
    }

    function show(){
        render();
        const user = current();
        if(user && !el('referralClaim').hidden) void checkCentral(user, true).catch(() => {});
        // Beri tahu server jaringan pengundang, agar akun lain di jaringan yang sama tidak bisa memakai kodenya.
        if(user && seenUid !== user.uid){
            seenUid = user.uid;
            accountRequest('seen', {}, user).catch(() => { seenUid = ''; });
        }
    }

    function sync(data){
        window.AMCReferralData = data || {};
        if(data?.referredByCode) el('inputReferral').value = data.referredByCode;
        render();
        if(current() && !el('referralPane').classList.contains('hidden') && !el('referralClaim').hidden && !centralCheck){
            void checkCentral(current()).catch(() => {});
        }
    }

    function render(){
        const url = shareURL();
        el('profileReferralCode').textContent = url || (current() ? 'Menyiapkan link undangan…' : 'Masuk untuk mendapatkan link undangan.');
        el('referralLogin').hidden = Boolean(current());
        el('referralShare').hidden = !url;
        const wa = el('referralWhatsApp');
        if(url) wa.href = 'https://wa.me/?text=' + encodeURIComponent('Lagi cari akun AI atau aplikasi premium? Coba cek AMC, yuk. Kamu bisa daftar lewat link undanganku ini 👇\n' + url);
        else wa.removeAttribute('href');
        renderClaim();
        renderMembers(window.AMCReferralMembers || {});
    }

    function active(m){
        return Boolean(m.activeAt || m.qualifiedAt || (m.qrisPaidAt && Number(m.qrisAmount) >= 15000) ||
            (Number(m.lastDepositAmount) >= 15000 && (paid(m.depositStatus) || (!m.depositStatus && m.depositCompleted))));
    }

    function row(name, at, value, cls){
        const line = document.createElement('div');
        line.className = 'ref-row';
        const label = document.createElement('div');
        const title = document.createElement('b');
        title.textContent = name;
        label.append(title);
        const date = new Date(at || NaN);
        if(Number.isFinite(date.getTime())){
            const stamp = document.createElement('small');
            stamp.textContent = date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
            label.append(stamp);
        }
        const badge = document.createElement('span');
        badge.className = cls;
        badge.textContent = value;
        line.append(label, badge);
        return line;
    }

    function renderMembers(data = {}){
        window.AMCReferralMembers = data;
        const referral = window.AMCReferralData || {};
        const members = Object.values(data).filter(Boolean).sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
        const history = [];
        const list = el('referralMembersList');
        list.replaceChildren();
        let count = 0;
        for(const m of members){
            const ok = active(m);
            if(ok) count++;
            const name = m.name || m.emailMasked || 'Teman AMC';
            list.append(row(name, m.createdAt, ok ? 'Aktif' : 'Baru Daftar', 'ref-badge' + (ok ? ' ref-active' : '')));
            const amount = Number(m.totalRewardAmount || m.lastRewardAmount || 0);
            if(amount > 0 && m.walletCredited !== false) history.push({name, amount, at: m.lastRewardAt || m.firstRewardAt});
        }
        for(const reward of Object.values(referral.milestones || {})){
            history.push({ name: 'Bonus ' + reward.count + ' teman aktif', at: reward.createdAt, amount: Number(reward.amount) });
        }
        if(!members.length) list.textContent = current() ? 'Belum ada teman yang memakai kodemu.' : 'Masuk untuk melihat daftar teman.';
        const earned = history.reduce((sum, r) => sum + r.amount, 0);
        el('referralEarnedValue').textContent = money(Math.max(Number(referral.totalEarned || 0), earned));
        const log = el('referralWithdrawHistory');
        log.replaceChildren(...history.sort((a,b) => new Date(b.at) - new Date(a.at)).map(r => row(r.name, r.at, '+' + money(r.amount), 'ref-amount')));
        if(!history.length) log.textContent = current() ? 'Belum ada bonus masuk.' : 'Masuk untuk melihat bonusmu.';
        const rounds = Math.floor(count / 10);
        const progress = count % 10;
        el('referralProgressText').textContent = progress + ' / 10 Teman Aktif';
        el('referralProgressDetail').textContent = rounds ? count + ' teman aktif · ' + rounds + ' target tercapai · Berikutnya ' + (rounds + 1) * 10 + ' teman.'
            : (10 - progress) + ' teman aktif lagi untuk bonus pertamamu.';
        const meter = el('referralProgress');
        meter.setAttribute('aria-valuenow', progress);
        if(!meter.childElementCount) for(let n = 0; n < 10; n++) meter.append(document.createElement('span'));
        Array.from(meter.children).forEach((part, i) => part.classList.toggle('ref-filled', i < progress));
    }

    async function claim(user, raw){
        if(!user || user.uid !== current()?.uid || claimed.has(user.uid)) return '';
        claimed.add(user.uid);
        const pendingAtStart = pending();
        renderClaim();
        try {
            const code = normalize(raw);
            if(!code) throw fail('Gunakan 3–24 huruf, angka, tanda hubung atau garis bawah.', 'code');
            const result = await window.AMCFirebaseAccount.applyReferralCode(code);
            if(current()?.uid !== user.uid) return '';
            clear(pendingAtStart);
            sync(result);
            notice('Kode ' + code + ' berhasil terhubung.');
            return code;
        } catch(err) {
            if(current()?.uid === user.uid){
                if(err.reason === 'blocked' || err.reason === 'used') clear(pendingAtStart);
                guide(err, normalize(raw));
            }
            return '';
        } finally {
            claimed.delete(user.uid);
            renderClaim();
        }
    }

    async function onboard(user, username, method, raw){
        if(!user?.uid) return;
        let referralCode = '';
        try {
            if(raw) referralCode = await claim(user, raw);
            else if(method === 'email') clear();
        } catch {
            notice('Akun sudah dibuat. Cek kode undangan di menu Referral.');
        } finally {
            void sendAmcWelcomeEmail(user, { username, method, referralCode });
        }
    }

    el('amcInviteClose').addEventListener('click', () => { el('amcInviteBanner').hidden = true; });
    el('referralLogin').addEventListener('click', () => openAmcAuthGate('register'));
    el('referralCopy').addEventListener('click', copy);
    el('referralClaim').addEventListener('submit', event => {
        event.preventDefault();
        if(!el('profileReferralButton').disabled) void claim(current(), el('profileReferralInput').value);
    });
    for(const input of [el('amcRegReferral'), el('profileReferralInput')]){
        input.addEventListener('input', () => {
            const cursor = input.selectionStart;
            input.value = input.value.replace(/[a-z]/g, c => c.toUpperCase());
            input.setSelectionRange(cursor, cursor);
            input.dataset.edited = '1';
        });
    }

    return { fail, capture, reset, show, sync, normalize, validate, deposited, used, depositMessage, checkCentral,
        pending, onboard, renderMembers,
        depositsReady(entries){
            const user = current();
            if(!user) return;
            historyReady = true;
            if(entries.some(row => row.central ? centralDeposit(row.central) : paid(row.status))) rememberDeposit(user.uid);
            renderClaim();
        },
        prefill(){
            const input = el('amcRegReferral');
            if(!input.dataset.edited) input.value = pending() || input.value;
        }
    };
})();

async function sendAmcWelcomeEmail(user, { username, method, referralCode }){
    try {
        const key = 'amc_welcome_sent_' + user.uid;
        if(localStorage.getItem(key)) return;
        // Reserve the attempt before awaiting Firebase, including concurrent auth callbacks.
        localStorage.setItem(key, '1');
        const token = await user.getIdToken();
        await fetch('https://mail.amc.web.id/api/transactional/welcome', {
            method: 'POST', credentials: 'omit', redirect: 'error',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
            body: JSON.stringify({ username, method, referralCode }),
            signal: AbortSignal.timeout(8000)
        });
    } catch { /* Account creation is independent of mail delivery. */ }
}
