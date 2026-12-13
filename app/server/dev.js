// 로컬 API 서버 · 261128
// npm run api   → http://localhost:8788/api/... (npm run dev 의 /api 요청이 여기로 감)
// npm start     → 빌드한 dist/ 와 /api 를 함께 http://localhost:8788 에서 (태블릿 같은 와이파이 시험용)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handle, api } from './core.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = {};
const envFile = path.join(ROOT, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
for (const k of ['KAKAO_REST_KEY', 'DATA_SERVICE_KEY']) if (process.env[k]) env[k] = process.env[k];
const PORT = +(process.env.PORT || 8788);
const DIST = path.join(ROOT, 'dist');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.geojson': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };

if (process.argv[2] === 'test') {
  // node server/dev.js test → API를 한 번씩 불러 결과 확인
  const P = (o) => new URLSearchParams(o);
  const from = '128.89648,37.79551', to = '128.95104,37.77238';
  const run = async (label, fn) => { try { const r = await fn(); console.log('OK  ', label, JSON.stringify(r).slice(0, 170)); } catch (e) { console.log('FAIL', label, e.message, e.body ? JSON.stringify(e.body).slice(0, 200) : ''); } };
  console.log('키: KAKAO_REST_KEY', env.KAKAO_REST_KEY ? '있음' : '없음', '/ DATA_SERVICE_KEY', env.DATA_SERVICE_KEY ? '있음' : '없음');
  await run('카카오 장소검색', () => api.places(P({ q: '경포대', x: '128.89648', y: '37.79551' }), env));
  await run('카카오 자동차 길찾기', () => api.car(P({ from, to }), env).then((r) => ({ ...r, c: r.c.length + '개 좌표' })));
  await run('카카오 도보', () => api.walk(P({ from, to: '128.9100,37.8030' }), env).then((r) => ({ ...r, c: r.c.length + '개 좌표' })));
  await run('카카오 대중교통', () => api.transit(P({ from, to }), env).then((r) => ({ ...r, c: r.c.length + '개 좌표' })));
  await run('기상청 단기예보', () => api.weather(P({ lat: '37.7955', lon: '128.8965' }), env).then((r) => ({ issued: r.issued, nx: r.nx, ny: r.ny, hours: r.hours.slice(0, 3) })));
  await run('관광공사 장소정보(경포대)', () => api.tour(P({ id: '125790' }), env));
  await run('기상청 중기예보(서울)', () => api.midweather(P({ lat: '37.5665', lon: '126.978' }), env).then((r) => ({ ...r, days: r.days.slice(0, 3) })));
  await run('기상청 중기예보(제주)', () => api.midweather(P({ lat: '33.5', lon: '126.53' }), env).then((r) => ({ region: r.region, n: r.days.length })));
  await run('관광공사 위치기반(경포대 주변 관광지)', () => api.nearby(P({ lat: '37.79551', lon: '128.89648', radius: '5000', n: '3' }), env).then((r) => ({ regions: r.regions, n: r.items.length, items: r.items.map((x) => x.title + ' ' + x.dist + 'm') })));
  await run('천문연 특일정보(내년 공휴일)', () => api.holidays(P({ year: String(new Date().getFullYear() + 1) }), env).then((r) => ({ n: r.holidays.length, first: r.holidays.slice(0, 3) })));
} else {
  http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://localhost');
    if (u.pathname.startsWith('/api/')) {
      const r = await handle(new Request('http://localhost' + req.url), env);
      res.writeHead(r.status, Object.fromEntries(r.headers));
      return res.end(await r.text());
    }
    let f = path.normalize(path.join(DIST, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname)));
    if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html');
    if (!fs.existsSync(f)) { res.writeHead(404); return res.end('dist 없음: npm run build 먼저'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    fs.createReadStream(f).pipe(res);
  }).listen(PORT, () => console.log(`AtoA API 서버: http://localhost:${PORT}  (카카오 키 ${env.KAKAO_REST_KEY ? '있음' : '없음'}, 공공데이터 키 ${env.DATA_SERVICE_KEY ? '있음' : '없음'})`));
}
