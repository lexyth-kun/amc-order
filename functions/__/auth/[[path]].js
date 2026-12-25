// Halaman login Firebase tampil dari domain AMC, bukan firebaseapp.com.
const FIREBASE_AUTH = 'https://amcreative-283ad.firebaseapp.com';

export function onRequest({ request }) {
  const { pathname, search } = new URL(request.url);
  return fetch(new Request(FIREBASE_AUTH + pathname + search, request), { redirect: 'manual' });
}
