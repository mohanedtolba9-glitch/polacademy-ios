var V = '2026-12-29.61';           // bump together with PA.VERSION.build
var CACHE = 'pa-v61';

var CORE = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/favicon-32.png',
  'icons/icon-maskable-512.png',
  'fonts/cairo-arabic-400.woff2',
  'fonts/cairo-arabic-600.woff2',
  'fonts/cairo-arabic-800.woff2',
  'fonts/cairo-latin-400.woff2',
  'fonts/cairo-latin-600.woff2',
  'fonts/cairo-latin-800.woff2',
  'js/vendor/three.min.js',
  'js/vendor/OrbitControls.js',
  'js/vendor/GLTFLoader.js',
  'js/vendor/DRACOLoader.js',
  'js/vendor/draco/draco_wasm_wrapper.js',
  'models/anat.glb',
  'models/anat.json',
  'models/clips.json'
];

// Versioned assets: the URL changes on every build, so a stale copy can never be served.
var VERSIONED = ['styles.css', 'fonts.css', 'exercises.js', 'data.js',
  'js/anim.js', 'js/ui.js', 'js/core.js', 'js/home.js', 'js/fit.js', 'js/guide.js',
  'js/news.js', 'js/about.js', 'js/rig3d.js', 'js/player.js', 'js/app.js'];
var ASSETS = CORE.concat(VERSIONED.map(function (f) { return f + '?v=' + V; }));

// Data that must always come from the network first, with the cache as the offline fallback.
var NET_FIRST = ['news.json', 'data.js', 'version.json', 'index.html', 'manifest.webmanifest'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(ASSETS.map(function (u) {
        return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

function baseName(url) {
  var last = url.pathname.split('/').pop();
  return last || 'index.html';
}

function isNetFirst(url) {
  return NET_FIRST.indexOf(baseName(url)) !== -1;
}

function cacheable(req, res) {
  if (req.mode === 'navigate') return true;
  var ct = (res.headers.get('content-type') || '').toLowerCase();
  if (ct.indexOf('text/html') !== -1) return false;   // صفحة 404/fallback مش أصل
  return true;
}

function cacheMatch(req) {
  return caches.match(req, { ignoreSearch: true });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;

  var url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // Navigations and data files: network first, cache as the offline fallback.
  if (req.mode === 'navigate' || isNetFirst(url)) {
    e.respondWith(
      fetch(req, { cache: 'no-store' }).then(function (res) {
        if (res && res.ok && cacheable(req, res)) {
          var copy = res.clone();
          var key = req.mode === 'navigate' ? 'index.html' : req;
          caches.open(CACHE).then(function (c) { c.put(key, copy); }).catch(function () {});
        }
        return res;
      }).catch(function () {
        var key = req.mode === 'navigate' ? 'index.html' : req;
        return cacheMatch(key).then(function (r) {
          return r || cacheMatch(req);
        }).then(function (r) {
          if (r) return r;
          if (req.mode === 'navigate') return cacheMatch('index.html');
          return Response.error();
        }).then(function (r) {
          if (r) return r;
          if (req.mode === 'navigate') return caches.match('./');
          return Response.error();
        });
      })
    );
    return;
  }

  // Static assets (fonts, icons, css, other js): cache first, refresh in the background.
  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) {
        fetch(req).then(function (res) {
          if (res && res.ok && cacheable(req, res)) caches.open(CACHE).then(function (c) { c.put(req, res.clone()); }).catch(function () {});
        }).catch(function () {});
        return hit;
      }
      return fetch(req).then(function (res) {
        if (res && res.ok && cacheable(req, res)) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
        }
        return res;
      }).catch(function () { return cacheMatch(req); });
    })
  );
});

self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});
