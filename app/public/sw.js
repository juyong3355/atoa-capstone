// AtoA 시연 데모 · 서비스 워커 · 261129 (v2.7: 캐시 이름 atoa-v2.7 · v2.6: 캐시 이름 atoa-v2.6 · v2.3: 캐시 이름을 바꿔 예전 판 파일을 지움, data/*.json · version.txt는 새 것 먼저)
// 화면 파일(html · js · css · 글꼴 · 사진 · 지도)은 기기에 저장해 두고 인터넷이 끊겨도 열리게 한다.
// /api 응답(카카오 · 기상청 · 관광공사)은 저장하지 않는다.
const CACHE = 'atoa-v2.7-261201'; // 12/01: 사진을 작게 다시 저장 → 캐시 이름을 바꿔 새 사진을 받게 함
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './map/gangneung_261124_v0.1.geojson'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  // 페이지: 새 버전 먼저, 안 되면 저장본
  if (req.mode === 'navigate' || u.pathname.includes('/data/') || u.pathname.endsWith('/version.txt')) {
    e.respondWith(fetch(req).then((r) => { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(req.mode === 'navigate' ? './index.html' : req, cp)); return r; })
      .catch(() => caches.match(req.mode === 'navigate' ? './index.html' : req)));
    return;
  }
  // 그 밖의 파일: 저장본 먼저 (파일 이름에 버전이 들어 있음), 없으면 받아서 저장
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => {
    if (r.ok) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(req, cp)); }
    return r;
  })));
});
