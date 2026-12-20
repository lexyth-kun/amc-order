(() => {
  const AMC_VAPID_PUBLIC_KEY = 'BLZrf89xLxX3kiUrXgRYKDF18f43O1kBaAtfOc14leBJ4CtkJAlUMdRUj5m6M7sUkarMoXhz3304D7dA6B01480';
  const AMC_FB_URL = 'https://amcreative-283ad-default-rtdb.asia-southeast1.firebasedatabase.app';
  const AMC_OWNER_UIDS = ['Fudkbb72KHW6knJqxonR4HKKC1p2', '8q3cqHfRmiVqs0X23z68OkbSqPJ3'];
  const DEFAULT_PUSH_WORKER_URL = 'https://amc-push-workers.almuthicreative.workers.dev';
  const PUSH_META_CACHE = 'amc-push-meta-v1';
  const WORKER_STORAGE_KEY = 'amc_push_worker_url';
  const DEVICE_ID_KEY = 'amc_push_device_id';

  window.AMC_VAPID_PUBLIC_KEY = AMC_VAPID_PUBLIC_KEY;
  window.AMC_DEFAULT_PUSH_WORKER_URL = DEFAULT_PUSH_WORKER_URL;

  function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const raw = atob(base64);
    const output = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) {
      output[i] = raw.charCodeAt(i);
    }
    return output;
  }

  function sanitizeWorkerUrl(rawUrl) {
    const val = String(rawUrl || '').trim().replace(/\/+$/, '');
    if (!val) return '';
    try {
      const parsed = new URL(val);
      const isHttps = parsed.protocol === 'https:';
      const isLocal = parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
      if (!isHttps && !isLocal) return '';
      return parsed.origin + (parsed.pathname && parsed.pathname !== '/' ? parsed.pathname.replace(/\/+$/, '') : '');
    } catch (_) {
      return '';
    }
  }

  function getAmcPushDeviceId() {
    try {
      const existing = localStorage.getItem(DEVICE_ID_KEY);
      if (existing && /^[a-zA-Z0-9_-]{8,80}$/.test(existing)) return existing;
      const generated = (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
        ? 'dev_' + crypto.randomUUID().replace(/-/g, '')
        : 'dev_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 12);
      localStorage.setItem(DEVICE_ID_KEY, generated);
      return generated;
    } catch (_) {
      return 'dev_fallback_' + Math.random().toString(36).slice(2, 10);
    }
  }

  async function savePushMetaForSw(meta) {
    try {
      if (!('caches' in window)) return;
      const cache = await caches.open(PUSH_META_CACHE);
      await cache.put('/push-meta.json', new Response(JSON.stringify(meta), {
        headers: { 'Content-Type': 'application/json' }
      }));
    } catch (_) {}
  }

  async function ensureServiceWorkerRegistration() {
    if (!('serviceWorker' in navigator)) return null;
    const existing = await navigator.serviceWorker.getRegistration().catch(() => null);
    if (existing) {
      await navigator.serviceWorker.ready.catch(() => null);
      return existing;
    }
    const path = window.location.pathname || '/';
    const basePath = path.endsWith('/') ? path : (path.split('/').pop().includes('.') ? path.replace(/[^/]*$/, '') : `${path}/`);
    const appBaseUrl = new URL(basePath || '/', window.location.origin);
    const swUrl = new URL('service-worker.js', appBaseUrl);
    const scopeUrl = new URL('./', swUrl);
    const reg = await navigator.serviceWorker.register(swUrl.href, { scope: scopeUrl.pathname });
    await navigator.serviceWorker.ready.catch(() => null);
    return reg;
  }

  window.AMCResolvePushWorkerUrl = async function AMCResolvePushWorkerUrl(forceRefresh = false) {
    const inlineOverride = sanitizeWorkerUrl(window.AMC_PUSH_WORKER_URL || '');
    if (inlineOverride) return inlineOverride;

    let cached = '';
    try {
      cached = sanitizeWorkerUrl(localStorage.getItem(WORKER_STORAGE_KEY) || '');
    } catch (_) {}
    if (cached && !forceRefresh) return cached;

    try {
      const res = await fetch(`${AMC_FB_URL}/service_overrides/__push_worker_cfg.json?ts=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        const remote = sanitizeWorkerUrl(typeof data === 'string' ? data : (data && data.url) || '');
        if (remote) {
          try { localStorage.setItem(WORKER_STORAGE_KEY, remote); } catch (_) {}
          return remote;
        }
      }
    } catch (_) {}

    return cached || DEFAULT_PUSH_WORKER_URL;
  };

  window.AMCPushSupported = function AMCPushSupported() {
    return typeof window !== 'undefined' &&
      'Notification' in window &&
      'serviceWorker' in navigator &&
      'PushManager' in window;
  };

  window.AMCSyncPushSubscription = async function AMCSyncPushSubscription(options = {}) {
    if (!window.AMCPushSupported()) return { supported: false, subscription: null };
    if (Notification.permission !== 'granted') return { supported: true, permission: Notification.permission, subscription: null };

    const reg = await ensureServiceWorkerRegistration().catch(() => null);
    if (!reg || !reg.pushManager) return { supported: false, subscription: null };

    let sub = await reg.pushManager.getSubscription().catch(() => null);
    const existingAppKey = sub && sub.options && sub.options.applicationServerKey
      ? new Uint8Array(sub.options.applicationServerKey)
      : null;
    const expectedKey = urlBase64ToUint8Array(AMC_VAPID_PUBLIC_KEY);
    const keyMismatch = existingAppKey && (
      existingAppKey.length !== expectedKey.length ||
      existingAppKey.some((b, i) => b !== expectedKey[i])
    );

    if (keyMismatch && sub) {
      await sub.unsubscribe().catch(() => false);
      sub = null;
    }

    if (!sub && options.subscribeIfGranted !== false) {
      try {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: expectedKey
        });
      } catch (subErr) {
        if (subErr && (subErr.name === 'InvalidStateError' || subErr.name === 'AbortError')) {
          const stale = await reg.pushManager.getSubscription().catch(() => null);
          if (stale) await stale.unsubscribe().catch(() => false);
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: expectedKey
          });
        } else {
          throw subErr;
        }
      }
    }
    if (!sub) return { supported: true, permission: Notification.permission, subscription: null };

    const subJson = typeof sub.toJSON === 'function' ? sub.toJSON() : JSON.parse(JSON.stringify(sub));
    if (!subJson || !subJson.endpoint || !subJson.keys || !subJson.keys.p256dh || !subJson.keys.auth) {
      return { supported: true, permission: Notification.permission, subscription: null };
    }

    const deviceId = getAmcPushDeviceId();
    const uid = String(options.uid || window.AMCFirebaseAccount?.currentUser?.uid || '').trim();
    const isOwner = Boolean(options.isOwner || window.AMCOwnerLoggedIn || (uid && AMC_OWNER_UIDS.includes(uid)));
    const record = {
      deviceId,
      uid,
      isOwner,
      endpoint: subJson.endpoint,
      keys: {
        p256dh: subJson.keys.p256dh,
        auth: subJson.keys.auth
      },
      ua: String(navigator.userAgent || '').slice(0, 140),
      updatedAt: new Date().toISOString()
    };

    await savePushMetaForSw({ deviceId, uid, isOwner, fbUrl: AMC_FB_URL });

    let authQuery = '';
    try {
      if (window.AMCFirebaseAccount?.currentUser && typeof window.AMCFirebaseAccount.currentUser.getIdToken === 'function') {
        const tok = await window.AMCFirebaseAccount.currentUser.getIdToken();
        if (tok) authQuery = `?auth=${encodeURIComponent(tok)}`;
      }
    } catch (_) {}

    if(!uid || !authQuery) return { supported:true, permission:Notification.permission, pending:true };
    const writes = [
      fetch(`${AMC_FB_URL}/service_overrides/__push_subs/broadcast/${encodeURIComponent(deviceId)}.json${authQuery}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record)
      }).catch(() => null)
    ];

    if (uid) {
      writes.push(
        fetch(`${AMC_FB_URL}/service_overrides/__push_subs/users/${encodeURIComponent(uid)}/${encodeURIComponent(deviceId)}.json${authQuery}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(record)
        }).catch(() => null)
      );
    }

    if (isOwner) {
      writes.push(
        fetch(`${AMC_FB_URL}/service_overrides/__push_subs/owner/${encodeURIComponent(deviceId)}.json${authQuery}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(record)
        }).catch(() => null)
      );
    }

    const responses = await Promise.all(writes);
    if(responses.some(response => !response?.ok)) throw Error('Pendaftaran push belum selesai');
    return { supported: true, permission: Notification.permission, subscription: subJson, deviceId, uid, isOwner };
  };

  window.AMCClearOwnerPushSubscription = async function AMCClearOwnerPushSubscription() {
    const deviceId = getAmcPushDeviceId();
    const uid = String(window.AMCFirebaseAccount?.currentUser?.uid || '').trim();
    let authQuery = '';
    try {
      if (window.AMCFirebaseAccount?.currentUser && typeof window.AMCFirebaseAccount.currentUser.getIdToken === 'function') {
        const tok = await window.AMCFirebaseAccount.currentUser.getIdToken();
        if (tok) authQuery = `?auth=${encodeURIComponent(tok)}`;
      }
    } catch (_) {}
    await savePushMetaForSw({ deviceId, uid, isOwner: false, fbUrl: AMC_FB_URL });
    await fetch(`${AMC_FB_URL}/service_overrides/__push_subs/owner/${encodeURIComponent(deviceId)}.json${authQuery}`, {
      method: 'DELETE'
    }).catch(() => null);
  };

  window.AMCEnablePromoNotifications = async function AMCEnablePromoNotifications(options = {}) {
    if (!('Notification' in window)) {
      return { permission: 'unsupported', subscription: null, subscribed: false };
    }
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      return { permission, subscription: null, subscribed: false };
    }
    try {
      const synced = await window.AMCSyncPushSubscription({ ...options, subscribeIfGranted: true });
      return {
        permission,
        subscription: synced.subscription || null,
        subscribed: Boolean(synced.subscription),
        deviceId: synced.deviceId || '',
        isOwner: Boolean(synced.isOwner)
      };
    } catch (err) {
      return { permission, subscription: null, subscribed: false, error: err?.message || String(err) };
    }
  };

  window.AMCIsPwaStandalone = function AMCIsPwaStandalone() {
    try {
      return Boolean(
        (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
        window.navigator.standalone === true
      );
    } catch (_) {
      return false;
    }
  };

  navigator.serviceWorker?.addEventListener('message', event => {
    if(event.data?.type === 'AMC_REFRESH_PUSH' && window.AMCFirebaseAccount?.currentUser)
      autoSyncPushIfGranted('rotation');
  });
  let _amcAutoSyncInFlight = null;
  function autoSyncPushIfGranted(reason) {
    if (!window.AMCPushSupported()) return Promise.resolve(null);
    if (Notification.permission !== 'granted') return Promise.resolve(null);
    if (_amcAutoSyncInFlight) return _amcAutoSyncInFlight;
    _amcAutoSyncInFlight = window.AMCSyncPushSubscription({ subscribeIfGranted: true })
      .then((res) => {
        if (typeof window.refreshAmcPushStatusUI === 'function') {
          window.refreshAmcPushStatusUI().catch(() => {});
        }
        return res;
      })
      .catch(() => null)
      .finally(() => {
        setTimeout(() => { _amcAutoSyncInFlight = null; }, 2500);
      });
    return _amcAutoSyncInFlight;
  }
  window.AMCAutoSyncPushIfGranted = autoSyncPushIfGranted;

  // Watch browser/OS permission changes so granting permission anywhere auto-enables background push immediately
  function watchNotificationPermissionChanges() {
    try {
      if (!navigator.permissions || typeof navigator.permissions.query !== 'function') return;
      navigator.permissions.query({ name: 'notifications' }).then((status) => {
        if (!status) return;
        const onPermChange = () => {
          if (status.state === 'granted' || ('Notification' in window && Notification.permission === 'granted')) {
            autoSyncPushIfGranted('permission_change');
          } else if (typeof window.refreshAmcPushStatusUI === 'function') {
            window.refreshAmcPushStatusUI().catch(() => {});
          }
        };
        if (typeof status.addEventListener === 'function') status.addEventListener('change', onPermChange);
        else status.onchange = onPermChange;
      }).catch(() => {});
    } catch (_) {}
  }

  window.addEventListener('load', () => {
    ensureServiceWorkerRegistration().catch(() => null);
    window.AMCResolvePushWorkerUrl(true).catch(() => '');
    watchNotificationPermissionChanges();
    autoSyncPushIfGranted('load');
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      autoSyncPushIfGranted('visibility');
    }
  });

  window.addEventListener('appinstalled', () => {
    autoSyncPushIfGranted('appinstalled');
  });
})();
