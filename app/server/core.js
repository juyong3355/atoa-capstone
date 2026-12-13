// AtoA · API 중계 공통 코드 · 261128
// 키는 env에서만 읽는다. Cloudflare Pages Functions(functions/api/[[path]].js)와 로컬 서버(server/dev.js)가 같이 쓴다.
// 화면은 같은 주소의 /api/... 만 부른다.

const MAP_HOST = 'https://dapi.kakao.com';
const NAVI_HOST = 'https://apis-navi.kakaomobility.com';
const DATA_HOST = 'https://apis.data.go.kr';

const fail = (msg, status = 500, body) => Object.assign(new Error(msg), { status, body });

async function kakaoGet(env, url) {
  const r = await fetch(url, { headers: { Authorization: 'KakaoAK ' + env.KAKAO_REST_KEY } });
  const text = await r.text();
  let body; try { body = JSON.parse(text); } catch { body = { raw: text.slice(0, 300) }; }
  if (!r.ok) throw fail('kakao ' + r.status, r.status, body);
  return body;
}
async function dataGet(url) {
  const r = await fetch(url);
  const text = await r.text();
  if (!r.ok) throw fail('공공데이터 ' + r.status + ': ' + text.slice(0, 160), 502);
  let b; try { b = JSON.parse(text); } catch { throw fail('공공데이터 응답 오류: ' + text.slice(0, 160), 502); }
  const h = (b.response || {}).header || {};
  if (h.resultCode && h.resultCode !== '00' && h.resultCode !== '0000') throw fail('공공데이터: ' + h.resultCode + ' ' + (h.resultMsg || ''), 502);
  return b;
}
const xy = (s) => {
  const [x, y] = String(s || '').split(',').map(Number);
  if (!isFinite(x) || !isFinite(y)) throw fail('좌표 형식은 경도,위도', 400);
  return [x, y];
};

// 응답 안의 좌표 목록을 [[경도,위도],...]로 모음
function collectPoints(o, out = []) {
  if (!o || typeof o !== 'object') return out;
  if (Array.isArray(o)) {
    if (o.length >= 2 && o.every((v) => typeof v === 'number')) { for (let i = 0; i + 1 < o.length; i += 2) out.push([o[i], o[i + 1]]); return out; }
    for (const v of o) {
      if (v && typeof v === 'object' && !Array.isArray(v) && typeof v.x === 'number' && typeof v.y === 'number') out.push([v.x, v.y]);
      else if (Array.isArray(v) && v.length === 2 && typeof v[0] === 'number') out.push(v);
      else collectPoints(v, out);
    }
    return out;
  }
  for (const [k, v] of Object.entries(o)) {
    if (/points|vertexes/i.test(k)) collectPoints(v, out);
    else if (typeof v === 'object') collectPoints(v, out);
  }
  return out;
}
// 좌표가 너무 많으면 줄임 (지도에 그리기엔 300개면 충분)
const thin = (c, max = 300) => (c.length <= max ? c : c.filter((_, i) => i % Math.ceil(c.length / max) === 0 || i === c.length - 1));

// 기상청 격자 변환 (위경도 → nx, ny)
export function toGrid(lat, lon) {
  const RE = 6371.00877, GRID = 5.0, SLAT1 = 30, SLAT2 = 60, OLON = 126, OLAT = 38, XO = 43, YO = 136, D = Math.PI / 180;
  const re = RE / GRID, s1 = SLAT1 * D, s2 = SLAT2 * D, olon = OLON * D, olat = OLAT * D;
  let sn = Math.tan(Math.PI * 0.25 + s2 * 0.5) / Math.tan(Math.PI * 0.25 + s1 * 0.5);
  sn = Math.log(Math.cos(s1) / Math.cos(s2)) / Math.log(sn);
  let sf = Math.tan(Math.PI * 0.25 + s1 * 0.5); sf = Math.pow(sf, sn) * Math.cos(s1) / sn;
  let ro = Math.tan(Math.PI * 0.25 + olat * 0.5); ro = re * sf / Math.pow(ro, sn);
  let ra = Math.tan(Math.PI * 0.25 + lat * D * 0.5); ra = re * sf / Math.pow(ra, sn);
  let th = lon * D - olon; if (th > Math.PI) th -= 2 * Math.PI; if (th < -Math.PI) th += 2 * Math.PI; th *= sn;
  return { nx: Math.floor(ra * Math.sin(th) + XO + 0.5), ny: Math.floor(ro - ra * Math.cos(th) + YO + 0.5) };
}
// 가장 최근 단기예보 발표 (02,05,...,23시, 15분 여유)
function baseTime() {
  const k = new Date(Date.now() + 9 * 3600e3 - 15 * 60e3);
  const hs = [2, 5, 8, 11, 14, 17, 20, 23];
  let h = hs.filter((x) => x <= k.getUTCHours()).pop();
  if (h === undefined) { k.setUTCDate(k.getUTCDate() - 1); h = 23; }
  return { date: k.toISOString().slice(0, 10).replace(/-/g, ''), time: String(h).padStart(2, '0') + '00' };
}
const clean = (s) => String(s || '').replace(/<br\s*\/?>/gi, ' · ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').replace(/( · )+/g, ' · ').trim();

// 관광공사 소개정보: 종류(contenttypeid)마다 필드 이름이 다름
const INTRO = {
  12: ['usetime', 'restdate'], 14: ['usetimeculture', 'restdateculture'], 15: ['playtime', ''], 28: ['usetimeleports', 'restdateleports'],
  32: ['checkintime', ''], 38: ['opentime', 'restdateshopping'], 39: ['opentimefood', 'restdatefood'],
};


// 기상청 중기예보 육상 예보 구역 (위경도로 대략 판정)
function midRegion(lat, lon) {
  if (lat < 34.0) return ['11G00000', '제주'];
  if (lat >= 36.8 && lat < 37.25 && lon >= 127.55 && lon < 128.35) return ['11C10000', '충북'];
  if (lat >= 37.0 && lon >= 127.6 && lat < 38.7) return lon >= 128.55 ? ['11D20000', '강원영동'] : ['11D10000', '강원영서'];
  if (lat >= 36.9 && lon < 127.6) return ['11B00000', '서울·인천·경기'];
  if (lon >= 128.0 && lat >= 35.55) return ['11H10000', '대구·경북'];
  if (lon >= 127.75 && lat < 35.85) return ['11H20000', '부산·울산·경남'];
  if (lat < 35.25) return ['11F20000', '광주·전남'];
  if (lon >= 127.55 || (lat >= 36.45 && lon >= 127.35)) return ['11C10000', '충북'];
  if (lat >= 36.05) return ['11C20000', '대전·세종·충남'];
  if (lat >= 35.25) return ['11F10000', '전북'];
  return ['11F20000', '광주·전남'];
}
// 중기예보 발표 시각 (06시 · 18시, 30분 여유)
// back: 0 = 가장 최근 발표, 1 = 그 전 발표 (막 발표된 직후엔 자료가 아직 없을 수 있음)
function midTmFc(back = 0) {
  const k = new Date(Date.now() + 9 * 3600e3 - 30 * 60e3 - back * 12 * 3600e3);
  let h = k.getUTCHours() >= 18 ? 18 : k.getUTCHours() >= 6 ? 6 : -1;
  if (h < 0) { k.setUTCDate(k.getUTCDate() - 1); h = 18; }
  return k.toISOString().slice(0, 10).replace(/-/g, '') + String(h).padStart(2, '0') + '00';
}
const itemsOf = (b) => { const it = (((b.response || {}).body || {}).items || {}).item; return it ? (Array.isArray(it) ? it : [it]) : []; };
const ymdAdd = (ymd, n) => { const d = new Date(Date.UTC(+ymd.slice(0, 4), +ymd.slice(4, 6) - 1, +ymd.slice(6, 8) + n)); return d.toISOString().slice(0, 10); };

export const api = {
  async status(q, env) { return { kakao: !!env.KAKAO_REST_KEY, data: !!env.DATA_SERVICE_KEY }; },

  // 장소 검색 (카카오 로컬). 결과는 저장하지 않고 그대로 전달
  async places(q, env) {
    if (!q.get('q')) throw fail('q 필요', 400);
    const u = new URL(MAP_HOST + '/v2/local/search/keyword.json');
    u.searchParams.set('query', q.get('q')); u.searchParams.set('size', q.get('size') || '5');
    if (q.get('x') && q.get('y')) { u.searchParams.set('x', q.get('x')); u.searchParams.set('y', q.get('y')); u.searchParams.set('radius', q.get('radius') || '3000'); u.searchParams.set('sort', 'accuracy'); }
    const b = await kakaoGet(env, u);
    return { places: (b.documents || []).map((d) => ({ id: d.id, name: d.place_name, cat: d.category_name, phone: d.phone, addr: d.road_address_name || d.address_name, x: +d.x, y: +d.y, url: d.place_url, dist: d.distance ? +d.distance : null })) };
  },

  // 자동차 길찾기 (자가용·렌터카·택시 공통)
  async car(q, env) {
    const [ox, oy] = xy(q.get('from')), [dx, dy] = xy(q.get('to'));
    const u = new URL(NAVI_HOST + '/v1/directions');
    u.searchParams.set('origin', ox + ',' + oy); u.searchParams.set('destination', dx + ',' + dy); u.searchParams.set('priority', 'RECOMMEND');
    const b = await kakaoGet(env, u);
    const r = (b.routes || [])[0];
    if (!r || r.result_code !== 0) throw fail(r ? r.result_msg : '경로 없음', 404);
    const c = [];
    (r.sections || []).forEach((s) => (s.roads || []).forEach((rd) => { const v = rd.vertexes || []; for (let i = 0; i + 1 < v.length; i += 2) c.push([v[i], v[i + 1]]); }));
    return { mode: 'car', d: r.summary.distance, t: r.summary.duration, fare: r.summary.fare ? r.summary.fare.taxi : 0, toll: r.summary.fare ? r.summary.fare.toll : 0, c: thin(c) };
  },

  // 도보 경로 (응답: route.properties.totalDistance/totalTime)
  async walk(q, env) {
    const [ox, oy] = xy(q.get('from')), [dx, dy] = xy(q.get('to'));
    const u = new URL(MAP_HOST + '/v2/routing/walk');
    u.searchParams.set('start_x', ox); u.searchParams.set('start_y', oy); u.searchParams.set('end_x', dx); u.searchParams.set('end_y', dy);
    const b = await kakaoGet(env, u);
    const r = b.route || (b.routes || [])[0];
    if (!r) throw fail('경로 없음', 404);
    const pr = r.properties || r;
    return { mode: 'walk', d: pr.totalDistance, t: pr.totalTime, fare: 0, c: thin(collectPoints(r.legs || r)) };
  },

  // 대중교통 경로 (시내버스·지하철, 첫 번째 추천)
  async transit(q, env) {
    const [ox, oy] = xy(q.get('from')), [dx, dy] = xy(q.get('to'));
    const u = new URL(MAP_HOST + '/v2/routing/publictraffic');
    u.searchParams.set('start_x', ox); u.searchParams.set('start_y', oy); u.searchParams.set('end_x', dx); u.searchParams.set('end_y', dy);
    const b = await kakaoGet(env, u);
    const r = (b.routes || [])[0];
    if (!r) throw fail('경로 없음', 404);
    const pr = r.properties || r;
    const fare = pr.fare ? (typeof pr.fare === 'number' ? pr.fare : pr.fare.value) : 0;
    const steps = (r.steps || []).map((s) => { const sp = s.properties || s; return { type: sp.type, line: ((sp.vehicles || [])[0] || {}).name || '', t: sp.time }; });
    return { mode: 'transit', d: pr.totalDistance, t: pr.totalTime, fare: fare || 0, transfers: pr.transfers, type: pr.type, steps, c: thin(collectPoints(r.steps || [])) };
  },

  // 기상청 단기예보 → 날짜별 [시, 강수확률, 하늘, 기온]
  async weather(q, env) {
    if (!env.DATA_SERVICE_KEY) throw fail('DATA_SERVICE_KEY 없음', 503);
    const { nx, ny } = toGrid(+q.get('lat'), +q.get('lon')), bt = baseTime();
    const u = new URL(DATA_HOST + '/1360000/VilageFcstInfoService_2.0/getVilageFcst');
    Object.entries({ serviceKey: env.DATA_SERVICE_KEY, pageNo: '1', numOfRows: '1000', dataType: 'JSON', base_date: bt.date, base_time: bt.time, nx, ny })
      .forEach(([k, v]) => u.searchParams.set(k, v));
    const b = await dataGet(u);
    const items = (((b.response || {}).body || {}).items || {}).item || [];
    if (!items.length) throw fail('기상청 예보 없음', 502);
    const by = {};
    items.forEach((it) => { if (!['POP', 'SKY', 'PTY', 'TMP'].includes(it.category)) return; const k = it.fcstDate + it.fcstTime; (by[k] = by[k] || { date: it.fcstDate, h: +it.fcstTime.slice(0, 2) })[it.category] = +it.fcstValue; });
    const hours = Object.values(by).sort((a, z) => (a.date + a.h).localeCompare(z.date + z.h)).map((v) => ({
      date: v.date, h: v.h, pop: v.POP || 0, tmp: v.TMP, sky: v.PTY > 0 ? (v.PTY === 3 ? '눈' : '비') : v.SKY === 1 ? '맑음' : v.SKY === 3 ? '구름' : '흐림',
    }));
    return { issued: `${bt.date.slice(4, 6)}.${bt.date.slice(6)} ${bt.time.slice(0, 2)}:00 발표`, nx, ny, hours };
  },


  // 기상청 중기예보 (육상): 발표일 기준 N일 뒤의 오전 · 오후 날씨와 강수확률. 기온은 지점 코드가 필요해 넣지 않음
  async midweather(q, env) {
    if (!env.DATA_SERVICE_KEY) throw fail('DATA_SERVICE_KEY 없음', 503);
    const [regId, regName] = midRegion(+q.get('lat'), +q.get('lon'));
    let it, tmFc, lastErr;
    for (let back = 0; back < 3 && !it; back++) {
      tmFc = midTmFc(back);
      const u = new URL(DATA_HOST + '/1360000/MidFcstInfoService/getMidLandFcst');
      Object.entries({ serviceKey: env.DATA_SERVICE_KEY, pageNo: '1', numOfRows: '10', dataType: 'JSON', regId, tmFc }).forEach(([k, v]) => u.searchParams.set(k, v));
      try { it = itemsOf(await dataGet(u))[0]; } catch (e) { lastErr = e; if (!/NO_DATA|03/.test(e.message)) throw e; }
    }
    if (!it) throw lastErr || fail('중기예보 없음', 502);
    const by = {};
    for (const [k, v] of Object.entries(it)) {
      const m = k.match(/^(wf|rnSt)(\d+)(Am|Pm)?$/);
      if (!m) continue;
      const n = +m[2], half = m[3] ? m[3].toLowerCase() : 'day';
      ((by[n] = by[n] || {})[half] = by[n][half] || {})[m[1] === 'wf' ? 'sky' : 'pop'] = m[1] === 'wf' ? String(v) : +v;
    }
    const days = Object.keys(by).map(Number).sort((a, b) => a - b).map((n) => ({ date: ymdAdd(tmFc.slice(0, 8), n), ...by[n] }));
    return { issued: `${tmFc.slice(4, 6)}.${tmFc.slice(6, 8)} ${tmFc.slice(8, 10)}:00 발표`, region: regName, days };
  },

  // 한국천문연구원 특일 정보: 그 해의 공휴일 · 대체공휴일
  async holidays(q, env) {
    if (!env.DATA_SERVICE_KEY) throw fail('DATA_SERVICE_KEY 없음', 503);
    const y = q.get('year'); if (!/^\d{4}$/.test(y || '')) throw fail('year 필요', 400);
    const u = new URL(DATA_HOST + '/B090041/openapi/service/SpcdeInfoService/getRestDeInfo');
    Object.entries({ serviceKey: env.DATA_SERVICE_KEY, solYear: y, numOfRows: '100', _type: 'json' }).forEach(([k, v]) => u.searchParams.set(k, v));
    const list = itemsOf(await dataGet(u)).filter((x) => x.isHoliday === 'Y').map((x) => { const d = String(x.locdate); return { date: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`, name: x.dateName }; });
    return { year: y, holidays: list };
  },

  // 관광공사 위치기반 관광정보: 좌표 주변 관광지(12) · 문화시설(14) · 레포츠(28) 등, 가까운 순
  async nearby(q, env) {
    if (!env.DATA_SERVICE_KEY) throw fail('DATA_SERVICE_KEY 없음', 503);
    // 위치기반 목록(locationBasedList2)은 종류를 고르면 결과가 크게 빠지는 문제가 있어(2026-11-29 확인: 경포대 5km 안 관광지 1곳),
    // 1) 위치기반으로 그 좌표의 법정동 시도 · 시군구 코드를 얻고 2) 지역기반 목록(areaBasedList2)으로 그 시군구의 해당 종류를 받아
    // 3) 거리를 직접 계산해 가까운 순으로 자름
    const lat = +q.get('lat'), lon = +q.get('lon'), radius = +(q.get('radius') || 10000), n = +(q.get('n') || 12), type = q.get('type') || '12';
    const base = (op, extra) => { const u = new URL(DATA_HOST + '/B551011/KorService2/' + op); Object.entries({ serviceKey: env.DATA_SERVICE_KEY, MobileOS: 'ETC', MobileApp: 'AtoA', _type: 'json', pageNo: '1', ...extra }).forEach(([k, v]) => u.searchParams.set(k, v)); return u; };
    const near = itemsOf(await dataGet(base('locationBasedList2', { numOfRows: '20', arrange: 'E', mapX: lon, mapY: lat, radius: Math.min(radius, 20000) })));
    const codes = [...new Set(near.filter((x) => x.lDongRegnCd && x.lDongSignguCd).map((x) => x.lDongRegnCd + ':' + x.lDongSignguCd))].slice(0, 3);
    const dist = (x) => { const dx = (x.mapx - lon) * 111.32 * Math.cos(((+x.mapy + lat) / 2) * Math.PI / 180), dy = (x.mapy - lat) * 110.57; return Math.round(Math.hypot(dx, dy) * 1000); };
    let all = [];
    for (const c of codes) {
      const [r, g] = c.split(':');
      all = all.concat(itemsOf(await dataGet(base('areaBasedList2', { numOfRows: '200', arrange: 'C', contentTypeId: type, lDongRegnCd: r, lDongSignguCd: g }))));
    }
    if (!codes.length) all = near.filter((x) => String(x.contenttypeid) === type);
    const seen = new Set();
    const items = all.map((x) => ({ x, d: dist(x) })).filter(({ x, d }) => d <= radius && !seen.has(x.contentid) && seen.add(x.contentid))
      .sort((a, b) => a.d - b.d).slice(0, n)
      .map(({ x, d }) => ({ id: String(x.contentid), title: x.title, addr: clean(x.addr1), x: +x.mapx, y: +x.mapy, dist: d, img: x.firstimage2 || x.firstimage || '' }));
    return { total: items.length, regions: codes, items };
  },

  // 관광공사 장소 정보 (공통정보 → 소개정보)
  async tour(q, env) {
    if (!env.DATA_SERVICE_KEY) throw fail('DATA_SERVICE_KEY 없음', 503);
    const id = q.get('id'); if (!/^\d+$/.test(id || '')) throw fail('id 필요', 400);
    const base = (op) => { const u = new URL(DATA_HOST + '/B551011/KorService2/' + op); Object.entries({ serviceKey: env.DATA_SERVICE_KEY, MobileOS: 'ETC', MobileApp: 'AtoA', _type: 'json', contentId: id }).forEach(([k, v]) => u.searchParams.set(k, v)); return u; };
    const first = (b) => { const it = (((b.response || {}).body || {}).items || {}).item; return Array.isArray(it) ? it[0] : it; };
    const c = first(await dataGet(base('detailCommon2')));
    if (!c) throw fail('관광공사 정보 없음', 404);
    const type = +c.contenttypeid;
    const u2 = base('detailIntro2'); u2.searchParams.set('contentTypeId', String(type));
    const it = first(await dataGet(u2)) || {};
    const [hk, rk] = INTRO[type] || ['', ''];
    return { id, type, title: c.title, tel: clean(c.tel), addr: clean(c.addr1), hours: clean(hk ? it[hk] : ''), rest: clean(rk ? it[rk] : ''), info: clean(it.infocenter || it.infocenterfood || it.infocenterleports || '') };
  },
};

export const ROUTES = { '/api/status': 'status', '/api/places': 'places', '/api/route/car': 'car', '/api/route/walk': 'walk', '/api/route/transit': 'transit', '/api/weather': 'weather', '/api/tour': 'tour', '/api/midweather': 'midweather', '/api/holidays': 'holidays', '/api/nearby': 'nearby' };

// 요청 하나 처리 (Request → Response). 키가 필요한 주소인데 키가 없으면 503
export async function handle(request, env) {
  const u = new URL(request.url);
  const name = ROUTES[u.pathname];
  const json = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
  if (!name) return json({ error: '없는 주소' }, 404);
  if (['places', 'car', 'walk', 'transit'].includes(name) && !env.KAKAO_REST_KEY) return json({ error: 'KAKAO_REST_KEY 없음' }, 503);
  try { return json(await api[name](u.searchParams, env)); }
  catch (e) { return json({ error: e.message, detail: e.body }, e.status || 500); }
}
