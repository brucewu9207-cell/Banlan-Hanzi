/* 斑斓汉字(老师端) · 离线缓存引擎(service worker) */
const CACHE = 'banlan-hanzi-v48';   // 汉字-225：老师端搬到 /teacher，首页是入口页
const CORE = ['./', './index.html', './teacher', './teacher.html', './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './apple-touch-icon-180.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE).catch(() => {})));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (/workers\.dev$/i.test(url.hostname)) return;            // 后端接口直连不缓存
  if (url.searchParams.has('upcheck')) return;                // 版本检测请求直连不缓存(汉字-121 新版本提醒用,防缓存越攒越大)
  const accept = req.headers.get('accept') || '';
  if (req.mode === 'navigate' || accept.includes('text/html')) {  // 网页本体:联网优先
    e.respondWith(
      fetch(req)
        .then(res => { const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); return res; })
        .catch(() => caches.match(req).then(r => r || caches.match(/\/teacher/.test(url.pathname) ? './teacher' : './index.html')))
    );
    return;
  }
  e.respondWith(                                              // 其它静态资源:缓存优先
    caches.match(req).then(cached => cached || fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) {
        const cp = res.clone();
        caches.open(CACHE).then(c => c.put(req, cp));
      }
      return res;
    }).catch(() => cached))
  );
});
