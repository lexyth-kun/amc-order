const CACHE_NAME = 'amc-pwa-v13';
const PUSH_META_CACHE = 'amc-push-meta-v1';
const AMC_VAPID_PUBLIC_KEY = 'BLZrf89xLxX3kiUrXgRYKDF18f43O1kBaAtfOc14leBJ4CtkJAlUMdRUj5m6M7sUkarMoXhz3304D7dA6B01480';
const DEFAULT_NOTIF_ICON = './icons/amc-order-192.png?v=w20261124';
const DEFAULT_NOTIF_BADGE = './icons/amc-order-badge-96.png?v=m20261211';
const OPAQUE_BADGE_PATTERN = /(?:^|\/)(?:amc-order-(?:192|512|maskable-\d+)|amc-logo-v2|amc-pwa-\d+(?:-v2)?|logo-amc)\.(?:png|jpe?g)(?:[?#].*)?$/i;

function resolveNotificationBadge(rawBadge) {
  const value = String(rawBadge || '').trim();
  if (!value || OPAQUE_BADGE_PATTERN.test(value)) {
    return DEFAULT_NOTIF_BADGE;
  }
  return value;
}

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

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME && key !== PUSH_META_CACHE)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
});

self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch (_) {
      try {
        payload = { body: event.data.text() };
      } catch (__) {
        payload = {};
      }
    }
  }

  const title = String(payload.title || 'Al Muthi Creative');
  const body = String(payload.body || payload.message || 'Ada pembaruan baru di akun atau pesanan AMC kamu.');
  const icon = payload.icon || DEFAULT_NOTIF_ICON;
  const badge = resolveNotificationBadge(payload.badge);
  const target = payload.target || 'user';
  const type = payload.type || 'general';
  const notifTag = payload.tag || ('amc-push-' + (payload.notifId || payload.orderId || payload.depositId || payload.threadKey || Date.now()));
  const urgent = target === 'owner' || type === 'order_new' || type === 'account_sent' || type === 'deposit_accepted' || type === 'muse_reply' || type === 'muse_chat';

  const notifData = {
    url: payload.url || '',
    target,
    type,
    orderId: payload.orderId || '',
    depositId: payload.depositId || '',
    threadKey: payload.threadKey || '',
    notifId: payload.notifId || '',
    orderData: payload.orderData || null,
    createdAt: payload.createdAt || new Date().toISOString()
  };

  event.waitUntil((async () => {
    await self.registration.showNotification(title, {
      body,
      icon,
      badge,
      tag: notifTag,
      renotify: true,
      requireInteraction: urgent,
      vibrate: [200, 100, 200],
      data: notifData
    });

    try {
      const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of clientList) {
        client.postMessage({
          type: 'AMC_PUSH_RECEIVED',
          payload: { title, body, ...notifData }
        });
      }
    } catch (_) {}
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const scopeUrl = (self.registration && self.registration.scope) || './';

  let rawTarget = './?tab=notifications';
  if (data.target === 'owner') {
    if (data.type === 'muse_chat') rawTarget = './?tab=owner&open=muse';
    else if (data.type === 'deposit_ticket') rawTarget = './?tab=owner&open=deposit';
    else rawTarget = './?tab=owner';
  } else if (data.type === 'muse_reply') {
    rawTarget = './?tab=notifications&open=muse';
  } else if (data.orderId) {
    rawTarget = './#invoice?order_id=' + encodeURIComponent(data.orderId);
  } else if (data.url) {
    rawTarget = data.url;
  }

  let targetUrl = scopeUrl;
  try {
    targetUrl = new URL(rawTarget, scopeUrl).href;
  } catch (_) {}

  event.waitUntil((async () => {
    const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of clientList) {
      if (client.url.startsWith(scopeUrl) && 'focus' in client) {
        await client.focus();
        client.postMessage({ type: 'AMC_NOTIFICATION_CLICK', data });
        return;
      }
    }
    if (self.clients.openWindow) {
      return self.clients.openWindow(targetUrl);
    }
  })());
});

self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil((async () => {
    try {
      const appServerKey = (event.oldSubscription && event.oldSubscription.options && event.oldSubscription.options.applicationServerKey)
        ? event.oldSubscription.options.applicationServerKey
        : urlBase64ToUint8Array(AMC_VAPID_PUBLIC_KEY);
      const newSub = await self.registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appServerKey
      });
      const subJson = typeof newSub.toJSON === 'function' ? newSub.toJSON() : JSON.parse(JSON.stringify(newSub));
      const cache = await caches.open(PUSH_META_CACHE);
      const metaRes = await cache.match('/push-meta.json');
      if (!metaRes) return;
      const meta = await metaRes.json();
      if (!meta || !meta.fbUrl || !meta.deviceId) return;

      const fbBase = String(meta.fbUrl).replace(/\/$/, '');
      const record = {
        deviceId: meta.deviceId,
        uid: meta.uid || '',
        isOwner: Boolean(meta.isOwner),
        endpoint: subJson.endpoint,
        keys: subJson.keys || {},
        updatedAt: new Date().toISOString(),
        source: 'sw_rotation'
      };
      const puts = [
        fetch(`${fbBase}/service_overrides/__push_subs/broadcast/${encodeURIComponent(meta.deviceId)}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(record)
        })
      ];
      if (meta.uid) {
        puts.push(
          fetch(`${fbBase}/service_overrides/__push_subs/users/${encodeURIComponent(meta.uid)}/${encodeURIComponent(meta.deviceId)}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(record)
          })
        );
      }
      if (meta.isOwner) {
        puts.push(
          fetch(`${fbBase}/service_overrides/__push_subs/owner/${encodeURIComponent(meta.deviceId)}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(record)
          })
        );
      }
      await Promise.allSettled(puts);
    } catch (_) {}
  })());
});
