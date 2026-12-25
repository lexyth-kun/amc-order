// Log aktivitas untuk Owner: apa yang dibuka dan dilakukan akun yang sudah login.
// Pelaku ditentukan amc-pay dari token. Jangan pernah mengirim password, PIN, OTP, token, isi akun, atau isi chat ke sini.
(() => {
  'use strict';
  if (window.AMCActivity) return;

  const URL_LOG = (window.AMC_HOSTS?.pay || 'https://pay.amc.web.id') + '/api/v1/activity';
  const MAX = 20;
  const EVERY = 15000;
  const REPEAT = 10000;
  const KEEP = 300000;
  // Dicatat sebelum currentUser siap, lalu dikirim atas nama akun yang baru masuk.
  const BEFORE_LOGIN = ['masuk', 'daftar'];
  let queue = [];
  let last = { key: '', at: 0 };

  const account = () => window.AMCFirebaseAccount?.currentUser || null;
  const clean = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

  async function send(user, batch) {
    try {
      const token = await user.getIdToken();
      const now = Date.now();
      await fetch(URL_LOG, {
        method: 'POST',
        keepalive: true,
        credentials: 'omit',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({
          events: batch.map(({ action, target, detail, at }) => ({
            action, target, detail, ago: Math.min(300, Math.max(0, Math.round((now - at) / 1000)))
          }))
        })
      });
    } catch { /* Catatan boleh hilang. Belanja tidak boleh terganggu. */ }
  }

  function flush() {
    const user = account();
    if (!user) return;
    const now = Date.now();
    queue = queue.filter((item) => now - item.at <= KEEP && (!item.uid || item.uid === user.uid));
    if (queue.length) void send(user, queue.splice(0, MAX));
  }

  function log(action, target = '', detail = '') {
    const early = BEFORE_LOGIN.includes(action);
    const user = account();
    if (!action || (!user && !early)) return;
    const item = { action, target: clean(target, 120), detail: clean(detail, 300), at: Date.now(), uid: early ? '' : user.uid };
    const key = [item.action, item.target, item.detail].join('|');
    if (key === last.key && item.at - last.at < REPEAT) return;
    last = { key, at: item.at };
    queue.push(item);
    // Token diminta sekarang juga, sebelum sesi akun ditutup.
    if (queue.length >= MAX || action === 'keluar') flush();
  }

  setInterval(flush, EVERY);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  window.addEventListener('pagehide', flush);

  window.AMCActivity = Object.freeze({ log });
})();
