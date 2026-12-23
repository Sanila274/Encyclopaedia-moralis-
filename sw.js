/* Encyclopaedia Moralis service worker: lets the app open offline once it has been visited.
   On install it reads index.html and caches every stylesheet and script it lists, so new data
   files are picked up automatically. Pages are served from the cache at once and refreshed
   in the background (stale-while-revalidate), so a new version appears on the next visit. */
var CACHE = 'em-v10';

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (cache) {
    return fetch('./index.html', { cache: 'no-cache' }).then(function (res) {
      return res.clone().text().then(function (html) {
        var urls = ['./', './index.html', './manifest.webmanifest', './assets/logo.svg', './assets/logo-manuscript.svg', './assets/logo-small-manuscript.svg', './assets/icons/icon-192.png'];
        html.replace(/(?:src|href)="((?:css|js|data|assets)\/[^"]+)"/g, function (m, u) { urls.push('./' + u); });
        urls = urls.filter(function (u, i) { return urls.indexOf(u) === i; }); // addAll rejects duplicates
        return cache.put('./index.html', res).then(function () { return cache.addAll(urls); });
      });
    });
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  var same = url.origin === self.location.origin;
  var fonts = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!same && !fonts) return;
  e.respondWith(caches.open(CACHE).then(function (cache) {
    return cache.match(req, { ignoreSearch: same }).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
        return res;
      }).catch(function () { return hit || (req.mode === 'navigate' ? cache.match('./index.html') : undefined); });
      return hit || net;
    });
  }));
});
