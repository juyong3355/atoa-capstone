// AtoA 시연 데모 · 실제 API 연결 · 261128 v1.2
// 같은 주소의 /api/... 만 부른다 (키는 서버 쪽에만 있음).
// 응답이 없거나 실패하면 undefined를 돌려주고, 화면은 원래의 시연용 값을 그대로 쓴다.
// 주소 끝에 ?api=off 를 붙이면 API를 전혀 부르지 않는다 (현장 인터넷이 나쁠 때).
import { useSyncExternalStore } from 'react';

export interface Route { mode: 'car' | 'walk' | 'transit'; min: number; km: number; fare: number; toll: number; coords: [number, number][]; transfers?: number }
export interface Hour { date: string; h: number; pop: number; sky: string; tmp?: number }
export interface Wx { issued: string; hours: Hour[] }
export interface Tour { tel: string; hours: string; rest: string }
export interface Kplace { name: string; cat: string; phone: string; url: string }

const OFF = typeof location !== 'undefined' && /[?&]api=off\b/.test(location.search);
const TIMEOUT = 8000;

type Slot<T> = { st: 'wait' } | { st: 'ok'; v: T } | { st: 'fail' };
const cache = new Map<string, Slot<unknown>>();
let ver = 0;
const subs = new Set<() => void>();
let bumpT: ReturnType<typeof setTimeout> | undefined;
const bump = () => { clearTimeout(bumpT); bumpT = setTimeout(() => { ver++; subs.forEach((f) => f()); }, 120); };

/** API 응답이 들어올 때마다 다시 그리게 하는 훅 */
export function useLive(): number {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => ver);
}

async function getJson(path: string) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), TIMEOUT);
  try {
    const r = await fetch(path, { signal: ctl.signal });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || String(r.status));
    return j;
  } finally { clearTimeout(t); }
}

// 서버에 키가 있는지 먼저 한 번 확인
let statusP: Promise<{ kakao: boolean; data: boolean }> | null = null;
function status() {
  if (!statusP) statusP = OFF ? Promise.resolve({ kakao: false, data: false }) : getJson('/api/status').catch(() => ({ kakao: false, data: false }));
  return statusP;
}

// 동시에 너무 많이 부르지 않게 (태블릿에서 화면 하나 그릴 때 구간 여러 개)
let busy = 0; const queue: (() => void)[] = [];
const run = <T,>(job: () => Promise<T>) => new Promise<T>((res, rej) => {
  const go = () => { busy++; job().then(res, rej).finally(() => { busy--; queue.shift()?.(); }); };
  if (busy < 4) go(); else queue.push(go);
});

function load<T>(key: string, need: 'kakao' | 'data', path: string, map: (j: any) => T): T | undefined {
  const c = cache.get(key) as Slot<T> | undefined;
  if (c) return c.st === 'ok' ? c.v : undefined;
  cache.set(key, { st: 'wait' });
  status().then((s) => {
    if (!s[need]) throw new Error('키 없음');
    return run(() => getJson(path));
  }).then((j) => { cache.set(key, { st: 'ok', v: map(j) }); bump(); })
    .catch(() => { cache.set(key, { st: 'fail' }); bump(); });
  return undefined;
}

type P = { lon: number; lat: number };
const pt = (p: P) => `${p.lon.toFixed(6)},${p.lat.toFixed(6)}`;
const toRoute = (j: any): Route => ({ mode: j.mode, min: Math.max(1, Math.round(j.t / 60)), km: j.d / 1000, fare: j.fare || 0, toll: j.toll || 0, coords: j.c || [], transfers: j.transfers });

/** 자동차 길찾기 (자가용·렌터카·택시). 같은 곳이면 undefined */
export function carRoute(a: P, b: P): Route | undefined {
  if (a.lon === b.lon && a.lat === b.lat) return undefined;
  return load(`car:${pt(a)}>${pt(b)}`, 'kakao', `/api/route/car?from=${pt(a)}&to=${pt(b)}`, toRoute);
}
/** 대중교통 (시내버스·지하철). 너무 가까우면 카카오가 경로를 안 줄 수 있음 → 그땐 도보 */
export function busRoute(a: P, b: P): Route | undefined {
  if (a.lon === b.lon && a.lat === b.lat) return undefined;
  const t = load(`bus:${pt(a)}>${pt(b)}`, 'kakao', `/api/route/transit?from=${pt(a)}&to=${pt(b)}`, toRoute);
  if (t) return t;
  const c = cache.get(`bus:${pt(a)}>${pt(b)}`);
  if (c && c.st === 'fail') return load(`walk:${pt(a)}>${pt(b)}`, 'kakao', `/api/route/walk?from=${pt(a)}&to=${pt(b)}`, toRoute);
  return undefined;
}
/** 기상청 단기예보 (그 좌표의 격자) */
export function weather(p: P): Wx | undefined {
  return load(`wx:${p.lat.toFixed(2)},${p.lon.toFixed(2)}`, 'data', `/api/weather?lat=${p.lat}&lon=${p.lon}`, (j) => ({ issued: j.issued, hours: j.hours }));
}
/** 관광공사 공통·소개정보 (운영 시간, 쉬는 날, 전화) */
export function tourInfo(id?: string): Tour | undefined {
  if (!id) return undefined;
  return load(`tour:${id}`, 'data', `/api/tour?id=${id}`, (j) => ({ tel: j.tel || j.info || '', hours: j.hours || '', rest: j.rest || '' }));
}
/** 카카오 장소검색으로 그 장소 찾기 (전화 · 분류 · 카카오맵 링크). 결과는 저장하지 않고 화면에만 씀 */
export function kakaoPlace(name: string, p: P): Kplace | undefined {
  return load(`kp:${name}`, 'kakao', `/api/places?q=${encodeURIComponent(name)}&x=${p.lon}&y=${p.lat}&radius=2000&size=5`, (j) => {
    const list: any[] = j.places || [];
    const d = list.find((x) => x.name.replace(/\s/g, '').includes(name.replace(/\s/g, ''))) || list[0];
    if (!d) throw new Error('검색 결과 없음');
    return { name: d.name, cat: (d.cat || '').split(' > ').slice(-1)[0], phone: d.phone || '', url: d.url || '' };
  });
}

export interface MidDay { date: string; am?: { sky?: string; pop?: number }; pm?: { sky?: string; pop?: number }; day?: { sky?: string; pop?: number } }
export interface MidWx { issued: string; region: string; days: MidDay[] }
/** 기상청 중기예보 (육상, 4~10일 뒤) */
export function midWeather(p: P): MidWx | undefined {
  return load(`mid:${p.lat.toFixed(1)},${p.lon.toFixed(1)}`, 'data', `/api/midweather?lat=${p.lat}&lon=${p.lon}`, (j) => ({ issued: j.issued, region: j.region, days: j.days }));
}
/** 한국천문연구원 특일 정보: 그 해 공휴일 { 'YYYY-MM-DD': 이름 } */
export function holidays(year: number): Record<string, string> | undefined {
  return load(`hol:${year}`, 'data', `/api/holidays?year=${year}`, (j) => Object.fromEntries((j.holidays || []).map((h: any) => [h.date, h.name])));
}

export interface Nearby { id: string; title: string; addr: string; x: number; y: number; dist: number | null; img: string }
/** 관광공사 위치기반: 좌표 주변 관광정보 (type 12 관광지, 14 문화시설, 28 레포츠, 32 숙박, 39 음식점) */
export function nearby(p: P, type = '12', radius = 10000): Nearby[] | undefined {
  return load(`near:${type}:${p.lat.toFixed(3)},${p.lon.toFixed(3)}:${radius}`, 'data', `/api/nearby?lat=${p.lat}&lon=${p.lon}&type=${type}&radius=${radius}&n=12`, (j) => j.items || []);
}

export const won = (n: number) => n.toLocaleString('ko-KR') + '원';
export const kmText = (d: number) => (d < 10 ? d.toFixed(1) : Math.round(d).toString()) + 'km';
