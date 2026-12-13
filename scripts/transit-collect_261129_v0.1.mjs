#!/usr/bin/env node
// AtoA 시연 데모 · 교통 시간표 수집 (TAGO 열차 · 고속버스 · 시외버스 + 카카오 자동차 길찾기) · 261129 v0.1
// 근거: ops/프롬프트_통합준비_261129_v0.2.md B, docs/10_교통기능_기능명세_261128_v0.1.md 4장(Leg) · 9장(데이터)
//
// 단계 (TRANSIT_STAGES로 고른다. 기본: hubs,timetable,drive)
//   hubs       TAGO 역 · 터미널 목록을 받아 시연 여행방의 거점을 이름으로 고른다
//              TAGO 목록에는 좌표가 없어 좌표와 시·군은 OpenStreetMap(Nominatim)에서 이름으로 찾는다. 못 찾으면 비운다
//              → data/transit/hubs.json
//   timetable  거점 쌍별 편을 하루 전체 받는다. 가는 편은 GO_DATE(2026-12-31) 출발지 → 강릉권, 오는 편은 BACK_DATE(2027-01-01) 강릉권 → 출발지
//              그날 응답이 비어 있으면 같은 요일로 한 주씩 당겨(오늘까지) 받을 수 있는 가장 가까운 날로 한 벌을 받는다
//              → data/transit/timetable-YYYYMMDD.json
//   drive      카카오모빌리티 자동차 길찾기 (KAKAO_REST_KEY가 있을 때만). 시간 · 거리 · 통행료만 둔다
//              → data/transit/drive.json
//   원본 응답  data/transit/raw/ (키를 가린 요청 주소, 받은 시각)
//   보고서    data/transit/report.md
// 실행
//   GitHub Actions : .github/workflows/transit-collect_261129_v0.1.yml
//   PC 터미널      : node --env-file=.env scripts/transit-collect_261129_v0.1.mjs
// 지키는 것
//   키와 키가 든 주소는 출력 · 저장하지 않는다. 저장하는 원본에서도 키 문자열을 한 번 더 걸러 낸다
//   응답에 없는 값은 만들지 않는다 (요금이 없으면 fare: null). 편을 고르거나 조합하지 않는다 (앱 규칙의 몫)
//   카카오 응답의 장소명 · 주소 · 좌표는 저장하지 않는다

import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const VERSION = '261129 v0.1';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const env = process.env;
const OUT = join(ROOT, 'data', 'transit');
const RAW = join(OUT, 'raw');
for (const d of [OUT, RAW, join(RAW, 'tago'), join(RAW, 'osm'), join(RAW, 'kakao')]) mkdirSync(d, { recursive: true });

const STAGES = new Set((env.TRANSIT_STAGES ?? 'hubs,timetable,drive').split(',').map((s) => s.trim()).filter(Boolean));
const GO_DATE = env.TRANSIT_GO_DATE ?? '20261231';
const BACK_DATE = env.TRANSIT_BACK_DATE ?? '20270101';
const MAX_CALLS = Number(env.TRANSIT_MAX_CALLS ?? 3000); // 서비스마다 하루 10,000건 (개발계정). 넉넉히 남긴다

// ───────── 키와 출력 ─────────
const IN_ACTIONS = env.GITHUB_ACTIONS === 'true';
function keyForms(raw) {
  if (!raw) return { decoded: '', encoded: '' };
  let decoded = raw;
  if (/%[0-9A-Fa-f]{2}/.test(raw)) { try { decoded = decodeURIComponent(raw); } catch { decoded = raw; } }
  return { decoded, encoded: encodeURIComponent(decoded) };
}
const TOUR_RAW = (env.TOUR_API_KEY ?? '').trim();
const KEY = keyForms(TOUR_RAW);
const KAKAO = (env.KAKAO_REST_KEY ?? '').trim();
const SECRETS = [...new Set([TOUR_RAW, KEY.decoded, KEY.encoded, KAKAO])].filter((s) => s.length >= 8);
if (IN_ACTIONS) for (const s of SECRETS) console.log(`::add-mask::${s}`);
const redact = (t) => SECRETS.reduce((x, s) => x.split(s).join('***'), String(t));
const log = (...a) => console.log(redact(a.join(' ')));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const kstNow = () => new Date(Date.now() + 9 * 3600 * 1000);
const TODAY = kstNow().toISOString().slice(0, 10).replace(/-/g, '');
const kstStamp = () => `${kstNow().toISOString().slice(0, 19).replace('T', ' ')} KST`;
const FETCHED = kstNow().toISOString().slice(0, 10);
const writeJson = (p, v) => writeFileSync(p, `${JSON.stringify(v, null, 2)}\n`);
const safe = (s) => String(s).replace(/[^0-9A-Za-z가-힣_.-]+/g, '_').slice(0, 120);

// ───────── TAGO ─────────
const TAGO = {
  train: { name: '국토교통부_(TAGO)_열차정보', id: '15098552', base: 'https://apis.data.go.kr/1613000/TrainInfo' },
  express: { name: '국토교통부_(TAGO)_고속버스정보', id: '15098522', base: 'https://apis.data.go.kr/1613000/ExpBusInfo' },
  suburbs: { name: '국토교통부_(TAGO)_시외버스정보', id: '15098541', base: 'https://apis.data.go.kr/1613000/SuburbsBusInfo' },
};
const usage = { train: 0, express: 0, suburbs: 0, osm: 0, kakao: 0 };
const apiState = { train: null, express: null, suburbs: null }; // 첫 응답의 결과 코드 (승인 확인용)

function parseTago(text) {
  let j = null;
  try { j = JSON.parse(text); } catch { /* XML 오류 응답 */ }
  if (!j) {
    const code = (text.match(/<returnReasonCode>([^<]*)</) ?? text.match(/<resultCode>([^<]*)</) ?? [])[1] ?? '?';
    const msg = (text.match(/<returnAuthMsg>([^<]*)</) ?? text.match(/<resultMsg>([^<]*)</) ?? [])[1] ?? text.slice(0, 160);
    return { json: false, code, msg, items: [], total: 0 };
  }
  const r = j.response ?? j;
  const code = String(r?.header?.resultCode ?? '?');
  const msg = String(r?.header?.resultMsg ?? '');
  const body = r?.body ?? {};
  let items = body?.items?.item ?? [];
  if (!Array.isArray(items)) items = items ? [items] : [];
  return { json: true, code, msg, items, total: Number(body?.totalCount ?? items.length) || 0 };
}

async function tago(svc, op, params, rawName) {
  if (usage[svc] >= MAX_CALLS) return { ok: false, code: 'limit', msg: `이번 실행의 ${svc} 호출 한도(${MAX_CALLS})`, items: [], total: 0 };
  const qs = new URLSearchParams({ _type: 'json', ...params });
  const url = `${TAGO[svc].base}/${op}?serviceKey=${KEY.encoded}&${qs}`;
  const shown = `${TAGO[svc].base}/${op}?serviceKey=***&${qs}`;
  let last = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    await sleep(150);
    let status = 0; let text = '';
    try {
      const res = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(30_000) });
      status = res.status; text = await res.text();
    } catch (err) {
      last = { ok: false, status: 0, code: 'net', msg: redact(`${err?.name ?? 'Error'} (${err?.cause?.code ?? err?.message ?? ''})`), items: [], total: 0 };
      await sleep(attempt * 2000);
      continue;
    }
    usage[svc] += 1;
    const p = parseTago(text);
    if ((status === 429 || status >= 500) && attempt < 3) { last = { ok: false, status, ...p }; await sleep(attempt * 3000); continue; }
    const ok = status === 200 && (p.code === '00' || p.code === '0' || p.code === '03');
    if (!apiState[svc]) apiState[svc] = { status, code: p.code, msg: redact(p.msg).slice(0, 160), at: kstStamp() };
    if (rawName) {
      writeJson(join(RAW, 'tago', `${svc}_${safe(rawName)}.json`), {
        request: redact(shown), fetchedAt: kstStamp(), httpStatus: status, response: p.json ? JSON.parse(redact(text)) : redact(text),
      });
    }
    return { ok, status, ...p, msg: redact(p.msg) };
  }
  return last;
}

// 쪽을 넘기며 전부 받는다
async function tagoAll(svc, op, params, rawName) {
  const rows = 500;
  const first = await tago(svc, op, { ...params, numOfRows: String(rows), pageNo: '1' }, `${rawName}_p1`);
  if (!first.ok) return first;
  const items = [...first.items];
  const pages = Math.ceil(first.total / rows);
  for (let p = 2; p <= pages; p += 1) {
    const r = await tago(svc, op, { ...params, numOfRows: String(rows), pageNo: String(p) }, `${rawName}_p${p}`);
    if (!r.ok) return { ...r, items, partial: true };
    items.push(...r.items);
  }
  return { ...first, items };
}

// ───────── 거점 ─────────
// 이름은 출발점일 뿐이다. 실제 이름 · 코드는 TAGO 목록 응답을 따른다
const ROLES = {
  gn: '강릉권 (여행지)',
  daegu: '대구 (나)',
  seoul: '서울 (수진)',
  busan: '부산 (민수)',
};
const TRAIN_PICK = [
  { role: 'gn', city: /강원/, name: /^(강릉|정동진)$/ },
  { role: 'seoul', city: /서울/, name: /^(서울|청량리)$/ },
  { role: 'daegu', city: /대구/, name: /^(동대구)$/ },
  { role: 'busan', city: /부산/, name: /^(부산|부전)$/ },
];
const EXPRESS_PICK = [
  { role: 'gn', name: /강릉/ },
  { role: 'seoul', name: /^(서울경부|센트럴시티|동서울)/ },
  { role: 'daegu', name: /^동대구/ },
  { role: 'busan', name: /^(부산|노포|사상|해운대)/ },
];
const SUBURBS_PICK = [
  { role: 'gn', kw: '강릉', name: /강릉/ },
  { role: 'gn', kw: '정동진', name: /정동진/ },
  { role: 'seoul', kw: '동서울', name: /^동서울/ },
  { role: 'seoul', kw: '서울남부', name: /^서울남부/ },
  { role: 'daegu', kw: '동대구', name: /^동대구/ },
  { role: 'daegu', kw: '대구', name: /^(대구북부|대구동부|서대구|대구서부)/ },
  { role: 'busan', kw: '부산', name: /^부산/ },
  { role: 'busan', kw: '노포', name: /노포/ },
  { role: 'busan', kw: '사상', name: /사상/ },
  { role: 'busan', kw: '해운대', name: /해운대/ },
];

// 좌표: TAGO 목록에는 좌표가 없다. OpenStreetMap(Nominatim)에서 이름으로 찾고, 그 쪽의 범위 안에 있는 것만 받는다
// (v0.1 첫 실행에서 Nominatim 이름 찾기가 '동서울'을 원주로 잡아, 범위를 묶는 방식으로 바꿨다)
const ROLE_BBOX = { // 남, 서, 북, 동
  gn: [37.55, 128.75, 37.95, 129.15],
  seoul: [37.42, 126.85, 37.70, 127.20],
  daegu: [35.78, 128.48, 35.98, 128.75],
  busan: [35.05, 128.90, 35.32, 129.20],
};
// TAGO 이름 → OSM에서 찾을 이름 (정규식). 열차역은 '<이름>역' 또는 '<이름>'. 없는 것은 비운다
const OSM_TERMINAL_NAME = {
  express: {
    강릉: '강릉.*(고속|종합)', 서울경부: '서울고속버스터미널|서울경부', '센트럴시티(서울)': '센트럴시티', 동서울: '동서울',
    동대구: '동대구.*(복합|고속|터미널)', 부산: '부산종합버스터미널|노포', 부산사상: '서부산|사상.*터미널',
  },
  suburbs: {
    강릉: '강릉.*(시외|종합)', 동서울: '동서울', 서울남부: '서울남부', 대구동부: '대구동부|동대구.*복합', 대구북부: '대구북부',
    대구서부: '대구서부|서대구', 부산동부: '부산종합버스터미널|노포', '부산서부(사상)': '서부산|사상.*터미널', 노포: '부산종합버스터미널|노포',
    부산동래: '동래.*(시외|정류|터미널)', 부산해운대: '해운대.*(시외|정류|터미널)', '부산해운대(수도권)': '해운대.*(시외|정류|터미널)',
  },
};
// Nominatim 이름 찾기 (초당 1건). 결과가 그 쪽 범위(ROLE_BBOX) 밖이면 버린다
// (Overpass는 Actions에서 한 번에 40초 넘게 걸리고 결과가 비는 일이 많아 쓰지 않는다)
async function nominatim(q, rawName) {
  const params = new URLSearchParams({ q, format: 'jsonv2', addressdetails: '1', limit: '10', countrycodes: 'kr', 'accept-language': 'ko' });
  const url = `https://nominatim.openstreetmap.org/search?${params}`;
  await sleep(1100);
  try {
    const res = await fetch(url, { headers: { 'user-agent': 'atoa-demo-transit-collect/0.1', accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
    usage.osm += 1;
    const list = await res.json();
    writeJson(join(RAW, 'osm', `${safe(rawName)}.json`), { request: url, fetchedAt: kstStamp(), httpStatus: res.status, response: list });
    return Array.isArray(list) ? list : [];
  } catch { return []; }
}
const inBox = (x, bb) => +x.lat >= bb[0] && +x.lat <= bb[2] && +x.lon >= bb[1] && +x.lon <= bb[3];
async function osmLookup(hub) {
  const bb = ROLE_BBOX[hub.role];
  const re = hub.kind === 'station' ? new RegExp(`^${hub.name}역?$`) : (OSM_TERMINAL_NAME[hub.mode]?.[hub.name] ? new RegExp(OSM_TERMINAL_NAME[hub.mode][hub.name]) : null);
  if (!bb || !re) return null;
  const queries = hub.kind === 'station' ? [`${hub.name}역`] : OSM_TERMINAL_NAME[hub.mode][hub.name].split('|').map((s) => s.replace(/[.*()]+/g, ' ').trim()).filter(Boolean);
  const want = hub.kind === 'station'
    ? (x) => x.category === 'railway' && /station|halt/.test(x.type)
    : (x) => (x.category === 'amenity' && x.type === 'bus_station') || /터미널|정류장/.test(x.name ?? '');
  for (const [i, q] of queries.entries()) {
    const list = await nominatim(q, `${hub.id}_${i}`);
    const hit = list.find((x) => want(x) && inBox(x, bb) && re.test(String(x.name ?? '')));
    if (hit) {
      const a = hit.address ?? {};
      return { lon: Number(hit.lon), lat: Number(hit.lat), sigungu: a.city ?? a.county ?? a.town ?? a.borough ?? null,
        osm: `${hit.osm_type}/${hit.osm_id}`, osmName: hit.name ?? null, candidates: 1 };
    }
  }
  return null;
}

async function stageHubs() {
  log('■ 거점');
  const hubs = [];
  const notes = [];
  // 열차: 도시코드 → 시/도별 역 목록
  const cities = await tagoAll('train', 'GetCtyCodeList', {}, 'GetCtyCodeList');
  if (!cities.ok) notes.push(`열차 도시코드 목록 실패: HTTP ${cities.status}, ${cities.code} ${cities.msg}`);
  else {
    for (const pick of TRAIN_PICK) {
      const city = cities.items.find((c) => pick.city.test(String(c.cityname)));
      if (!city) { notes.push(`열차: ${pick.city} 도시코드 없음`); continue; }
      const st = await tagoAll('train', 'GetCtyAcctoTrainSttnList', { cityCode: String(city.citycode) }, `GetCtyAcctoTrainSttnList_${city.citycode}`);
      if (!st.ok) { notes.push(`열차 역 목록 실패 (${city.cityname}): ${st.code} ${st.msg}`); continue; }
      for (const s of st.items.filter((x) => pick.name.test(String(x.nodename)))) {
        hubs.push({ id: `tr-${s.nodeid}`, tagoId: String(s.nodeid), name: String(s.nodename), kind: 'station', mode: 'train', role: pick.role,
          tagoCity: String(city.cityname), source: `${TAGO.train.name} GetCtyAcctoTrainSttnList`, fetchedAt: FETCHED });
      }
    }
  }
  // 고속버스: 터미널 목록 전체
  const ex = await tagoAll('express', 'GetExpBusTrminlList', {}, 'GetExpBusTrminlList');
  if (!ex.ok) notes.push(`고속버스 터미널 목록 실패: HTTP ${ex.status}, ${ex.code} ${ex.msg}`);
  else {
    for (const pick of EXPRESS_PICK) {
      for (const t of ex.items.filter((x) => pick.name.test(String(x.terminalNm)))) {
        hubs.push({ id: `ex-${t.terminalId}`, tagoId: String(t.terminalId), name: String(t.terminalNm), kind: 'terminal', mode: 'express', role: pick.role,
          source: `${TAGO.express.name} GetExpBusTrminlList`, fetchedAt: FETCHED });
      }
    }
  }
  // 시외버스: 터미널 이름으로 찾기
  for (const pick of SUBURBS_PICK) {
    const sb = await tagoAll('suburbs', 'GetSuberbsBusTrminlList', { terminalNm: pick.kw }, `GetSuberbsBusTrminlList_${pick.kw}`);
    if (!sb.ok) { notes.push(`시외버스 터미널 목록 실패 (${pick.kw}): HTTP ${sb.status}, ${sb.code} ${sb.msg}`); continue; }
    for (const t of sb.items.filter((x) => pick.name.test(String(x.terminalNm)))) {
      const id = `sb-${t.terminalId}`;
      if (hubs.some((h) => h.id === id)) continue;
      hubs.push({ id, tagoId: String(t.terminalId), name: String(t.terminalNm), kind: 'terminal', mode: 'suburbs', role: pick.role,
        tagoCity: t.cityName ? String(t.cityName) : null, source: `${TAGO.suburbs.name} GetSuberbsBusTrminlList`, fetchedAt: FETCHED });
    }
  }
  // 좌표 · 시군: OSM
  const cache = new Map();
  for (const h of hubs) {
    const ck = `${h.mode}|${h.role}|${h.name}`;
    if (!cache.has(ck)) {
      const found = await osmLookup(h);
      cache.set(ck, found);
    }
    const o = cache.get(ck);
    h.sigungu = o?.sigungu ?? null;
    h.lon = o?.lon ?? null;
    h.lat = o?.lat ?? null;
    h.coordSource = o ? `OpenStreetMap ${o.osm} (${o.osmName ?? ''}) · Nominatim, 범위 ${h.role} 안만 · © OpenStreetMap 기여자 ODbL` : null;
    if (o && o.candidates > 1) notes.push(`좌표 후보 ${o.candidates}곳 중 첫 것: ${h.name} (${h.mode}) → ${o.osmName}`);
    if (!o) notes.push(`좌표 못 찾음 (비워 둠): ${h.name} (${h.mode})`);
    log(`  ${h.mode} ${h.role} ${h.name} ${h.tagoId} → ${o ? `${o.lat.toFixed(5)},${o.lon.toFixed(5)} ${o.sigungu ?? ''}` : '좌표 없음'}`);
  }
  writeJson(join(OUT, 'hubs.json'), { version: VERSION, fetchedAt: kstStamp(), roles: ROLES, hubs, notes });
  return { hubs, notes };
}

// ───────── 시간표 ─────────
const iso = (s) => {
  const t = String(s ?? '').replace(/\D/g, '');
  if (t.length < 12) return null;
  return `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}T${t.slice(8, 10)}:${t.slice(10, 12)}:00+09:00`;
};
const minutesBetween = (a, b) => (a && b ? Math.round((Date.parse(b) - Date.parse(a)) / 60000) : null);
const fareOf = (v) => { const n = Number(v); return v === undefined || v === null || v === '' || !Number.isFinite(n) || n <= 0 ? null : n; };
const addDays = (ymd, d) => { const t = new Date(Date.UTC(+ymd.slice(0, 4), +ymd.slice(4, 6) - 1, +ymd.slice(6, 8) + d)); return t.toISOString().slice(0, 10).replace(/-/g, ''); };

async function legsFor(mode, from, to, date) {
  const tag = `${from.tagoId}_${to.tagoId}_${date}`;
  if (mode === 'train') {
    const r = await tagoAll('train', 'GetStrtpntAlocFndTrainInfo', { depPlaceId: from.tagoId, arrPlaceId: to.tagoId, depPlandTime: date }, `GetStrtpntAlocFndTrainInfo_${tag}`);
    return { r, legs: r.ok ? r.items.map((x) => {
      const dep = iso(x.depplandtime); const arr = iso(x.arrplandtime);
      return { id: `train-${x.trainno}-${from.tagoId}-${to.tagoId}-${date}`, kind: 'train', busType: null, from: from.id, to: to.id, dep, arr,
        minutes: minutesBetween(dep, arr), fare: fareOf(x.adultcharge), transfers: 0,
        label: `${String(x.traingradename ?? '').trim()} ${x.trainno ?? ''}`.trim(), grade: 'api',
        trainNo: x.trainno != null ? String(x.trainno) : null, gradeName: x.traingradename ?? null,
        source: `${TAGO.train.name} GetStrtpntAlocFndTrainInfo`, fetchedAt: FETCHED };
    }) : [] };
  }
  const svc = mode;
  const op = mode === 'express' ? 'GetStrtpntAlocFndExpbusInfo' : 'GetStrtpntAlocFndSuberbsBusInfo';
  const r = await tagoAll(svc, op, { depTerminalId: from.tagoId, arrTerminalId: to.tagoId, depPlandTime: date }, `${op}_${tag}`);
  return { r, legs: r.ok ? r.items.map((x, i) => {
    const dep = iso(x.depPlandTime); const arr = iso(x.arrPlandTime);
    return { id: `${mode}-${from.tagoId}-${to.tagoId}-${String(x.depPlandTime ?? i)}-${i}`, kind: 'bus', busType: mode, from: from.id, to: to.id, dep, arr,
      minutes: minutesBetween(dep, arr), fare: fareOf(x.charge), transfers: 0,
      label: `${mode === 'express' ? '고속' : '시외'} ${String(x.gradeNm ?? '').trim()}`.trim(), grade: 'api',
      gradeName: x.gradeNm ?? null, routeId: x.routeId != null ? String(x.routeId) : null,
      source: `${TAGO[svc].name} ${op}`, fetchedAt: FETCHED };
  }) : [] };
}

// 직행이 없는 쌍에 쓸 갈아탈 거점. 첫 실행의 결과를 보고 정한다 (보고서에 적는다)
// v0.1 첫 실행(2026-11-29): 부산역 ↔ 강릉 · 정동진 열차 직행 없음 (부전은 직행 있음) → 동대구에서 갈아타는 구간을 받는다
//   동대구 → 강릉 · 정동진 직행(누리로 · ITX-마음)이 있고, 부산 → 동대구는 경부선 열차가 많아서 고른 후보다
const TRANSFER_DEFAULT = [{ mode: 'train', role: 'busan', via: '동대구' }];
const TRANSFER_VIA = (() => { try { const v = JSON.parse(env.TRANSIT_TRANSFER_VIA || '[]'); return v.length ? v : TRANSFER_DEFAULT; } catch { return TRANSFER_DEFAULT; } })(); // [{ mode, role, via: '거점 이름' }]

async function stageTimetable(hubs) {
  log('■ 시간표');
  const gn = hubs.filter((h) => h.role === 'gn');
  const others = hubs.filter((h) => h.role !== 'gn');
  const pairsOf = (dir) => {
    const ps = [];
    for (const o of others) for (const g of gn) {
      if (o.mode !== g.mode) continue;
      ps.push(dir === 'go' ? { mode: o.mode, role: o.role, from: o, to: g } : { mode: o.mode, role: o.role, from: g, to: o });
    }
    return ps;
  };
  // 날짜를 정한다: 그 서비스의 쌍 가운데 하나라도 편이 나오는 가장 가까운 날 (목표일에서 한 주씩 당긴다)
  const results = {};
  for (const [dir, target] of [['go', GO_DATE], ['back', BACK_DATE]]) {
    const pairs = pairsOf(dir);
    for (const mode of ['train', 'express', 'suburbs']) {
      const mp = pairs.filter((p) => p.mode === mode);
      if (!mp.length) continue;
      // 쪽마다 대표 쌍 하나 (첫 거점 쌍). 대표 쌍이 모두 비면 그날은 건너뛴다
      const reps = [...new Map(mp.map((p) => [p.role, p])).values()];
      const tried = [];
      let chosen = null; let got = null;
      for (let d = target; d >= TODAY; d = addDays(d, -7)) {
        const probe = [];
        for (const p of reps) probe.push({ ...p, ...(await legsFor(mode, p.from, p.to, d)) });
        const pn = probe.reduce((s, x) => s + x.legs.length, 0);
        const anyErr = probe.find((x) => !x.r.ok);
        if (pn === 0) {
          tried.push({ date: d, legs: 0, probe: true, error: anyErr ? `${anyErr.r.code} ${anyErr.r.msg}` : null });
          if (anyErr && probe.every((x) => !x.r.ok)) break; // 승인 안 됨 등: 더 당겨도 같다
          continue;
        }
        const one = [];
        for (const p of mp) {
          const hit = probe.find((x) => x.from.id === p.from.id && x.to.id === p.to.id);
          one.push(hit ?? { ...p, ...(await legsFor(mode, p.from, p.to, d)) });
        }
        const n = one.reduce((s, x) => s + x.legs.length, 0);
        tried.push({ date: d, legs: n, error: null });
        chosen = d; got = one; break;
      }
      // 버스: 오늘 날짜로도 대표 쌍을 조회해 '당일만 조회되는지'를 확인한다 (파일에는 넣지 않는다. 원본만 남는다)
      let today = null;
      if (mode !== 'train' && !tried.some((t) => t.date === TODAY) && dir === 'go') {
        let n = 0;
        for (const p of reps) n += (await legsFor(mode, p.from, p.to, TODAY)).legs.length;
        today = { date: TODAY, legs: n };
      }
      results[`${dir}:${mode}`] = { dir, mode, target, chosen, tried, today, pairs: got ?? [] };
      log(`  ${dir} ${mode}: 목표 ${target} → ${chosen ?? '받지 못함'} (시도 ${tried.map((t) => `${t.date}:${t.legs}`).join(', ')}${today ? ` · 오늘 ${today.date}: ${today.legs}` : ''})`);
    }
  }
  // 갈아타기 구간 (설정이 있을 때만)
  const transfer = [];
  for (const t of TRANSFER_VIA) {
    const viaHubs = hubs.filter((h) => h.mode === t.mode && h.name === t.via);
    if (!viaHubs.length) { transfer.push({ ...t, error: '거점 없음' }); continue; }
    for (const v of viaHubs) {
      for (const [dir, key] of [['go', `go:${t.mode}`], ['back', `back:${t.mode}`]]) {
        const date = results[key]?.chosen ?? (dir === 'go' ? GO_DATE : BACK_DATE);
        // 직행이 하나도 없는 출발 거점만 갈아타기 구간을 받는다
        const direct = results[key]?.pairs ?? [];
        const ends = others.filter((h) => h.role === t.role && h.mode === t.mode && h.id !== v.id)
          .filter((h) => !direct.some((p) => (p.from.id === h.id || p.to.id === h.id) && p.legs.length > 0));
        for (const o of ends) for (const g of gn.filter((x) => x.mode === t.mode)) {
          const segs = dir === 'go' ? [[o, v], [v, g]] : [[g, v], [v, o]];
          for (const [a, b] of segs) {
            if (a.id === b.id) continue;
            const r = await legsFor(t.mode, a, b, date);
            transfer.push({ dir, mode: t.mode, role: t.role, via: v.id, from: a.id, to: b.id, date, legs: r.legs, error: r.r.ok ? null : `${r.r.code} ${r.r.msg}` });
          }
        }
      }
    }
  }
  // 날짜별 파일로 모은다
  const byDate = {};
  for (const res of Object.values(results)) {
    if (!res.chosen) continue;
    const f = (byDate[res.chosen] ??= { date: res.chosen, version: VERSION, fetchedAt: kstStamp(), pairs: [], legs: [] });
    for (const p of res.pairs) {
      f.pairs.push({ dir: res.dir, mode: p.mode, role: p.role, from: p.from.id, to: p.to.id, legs: p.legs.length, direct: true,
        fareMissing: p.legs.filter((l) => l.fare === null).length, error: p.r.ok ? null : `${p.r.code} ${p.r.msg}` });
      f.legs.push(...p.legs);
    }
  }
  for (const t of transfer) {
    const f = (byDate[t.date] ??= { date: t.date, version: VERSION, fetchedAt: kstStamp(), pairs: [], legs: [] });
    if (f.pairs.some((p) => p.dir === t.dir && p.from === t.from && p.to === t.to)) continue; // 직행 쌍 · 같은 구간은 한 번만
    f.pairs.push({ dir: t.dir, mode: t.mode, role: t.role, from: t.from, to: t.to, legs: t.legs.length, direct: false, via: t.via,
      fareMissing: t.legs.filter((l) => l.fare === null).length, error: t.error });
    for (const l of t.legs) if (!f.legs.some((x) => x.id === l.id)) f.legs.push(l);
  }
  for (const f of Object.values(byDate)) {
    f.requested = { go: GO_DATE, back: BACK_DATE };
    writeJson(join(OUT, `timetable-${f.date}.json`), f);
  }
  return { results, transfer, byDate };
}

// ───────── 자동차 길찾기 ─────────
// 지점 좌표: TourAPI(경포대 · 호텔탑스텐) 또는 OSM(역 · 시청). 카카오 응답의 장소 정보는 저장하지 않는다
const DRIVE_POINTS = {
  gyeongsan: { name: '경산시청', osm: '경산시청', note: '지훈의 출발지 "경산"의 기준점으로 Claude가 정함 (확인 필요)' },
  dongdaegu: { name: '동대구역', osm: '동대구역' },
  gangneungStn: { name: '강릉역', osm: '강릉역' },
  topsten: { name: '호텔탑스텐 강릉', tour: '3537713' },
  gyeongpodae: { name: '강릉 경포대', tour: '125790' },
};
const DRIVE_PAIRS = [
  ['gyeongsan', 'gangneungStn'], ['gyeongsan', 'topsten'], ['gyeongsan', 'gyeongpodae'],
  ['dongdaegu', 'gangneungStn'], ['dongdaegu', 'topsten'], ['dongdaegu', 'gyeongpodae'],
  ['gyeongsan', 'dongdaegu'],
];
const DRIVE_DEPART = env.TRANSIT_DRIVE_DEPART ?? '202612310600'; // 가는 날 06:00 (규칙값의 가장 이른 출발 가능 시각)

function tourPoint(contentId) {
  const p = join(ROOT, 'data', 'raw', 'tour', 'detail', 'detailCommon2.ndjson');
  if (!existsSync(p)) return null;
  for (const line of readFileSync(p, 'utf8').split('\n')) {
    if (!line.includes(`"${contentId}"`)) continue;
    try {
      const o = JSON.parse(line);
      const it = (o.items ?? []).find((x) => String(x.contentid) === contentId);
      if (it) return { lon: Number(it.mapx), lat: Number(it.mapy), source: `TourAPI detailCommon2 contentid ${contentId} (${o.at})` };
    } catch { /* 다음 줄 */ }
  }
  return null;
}

async function osmPoint(key, q) {
  const params = new URLSearchParams({ q, format: 'jsonv2', limit: '5', countrycodes: 'kr', 'accept-language': 'ko' });
  const url = `https://nominatim.openstreetmap.org/search?${params}`;
  await sleep(1100);
  try {
    const res = await fetch(url, { headers: { 'user-agent': 'atoa-demo-transit-collect/0.1', accept: 'application/json' }, signal: AbortSignal.timeout(30_000) });
    usage.osm += 1;
    const list = await res.json();
    writeJson(join(RAW, 'osm', `drive_${key}.json`), { request: url, fetchedAt: kstStamp(), httpStatus: res.status, response: list });
    const hit = Array.isArray(list) ? list[0] : null;
    return hit ? { lon: Number(hit.lon), lat: Number(hit.lat), source: `OpenStreetMap Nominatim ${hit.osm_type}/${hit.osm_id} © OpenStreetMap 기여자 ODbL` } : null;
  } catch { return null; }
}

async function kakaoRoute(o, d, future) {
  const base = future ? 'https://apis-navi.kakaomobility.com/v1/future/directions' : 'https://apis-navi.kakaomobility.com/v1/directions';
  const qs = new URLSearchParams({ origin: `${o.lon},${o.lat}`, destination: `${d.lon},${d.lat}`, priority: 'RECOMMEND', summary: 'true' });
  if (future) qs.set('departure_time', DRIVE_DEPART);
  await sleep(200);
  try {
    const res = await fetch(`${base}?${qs}`, { headers: { authorization: `KakaoAK ${KAKAO}` }, signal: AbortSignal.timeout(30_000) });
    usage.kakao += 1;
    const text = await res.text();
    let j = null; try { j = JSON.parse(text); } catch { /* */ }
    const route = j?.routes?.[0];
    const s = route?.summary;
    return {
      httpStatus: res.status, resultCode: route?.result_code ?? j?.code ?? null, resultMsg: redact(route?.result_msg ?? j?.msg ?? (j ? '' : text.slice(0, 160))),
      minutes: s?.duration != null ? Math.round(s.duration / 60) : null, distanceKm: s?.distance != null ? Math.round(s.distance / 100) / 10 : null,
      toll: s?.fare?.toll ?? null, durationSec: s?.duration ?? null, distanceM: s?.distance ?? null,
    };
  } catch (err) {
    return { httpStatus: 0, resultCode: 'net', resultMsg: redact(err?.message ?? err), minutes: null, distanceKm: null, toll: null };
  }
}

async function stageDrive() {
  log('■ 자동차 길찾기');
  if (!KAKAO) { log('  KAKAO_REST_KEY 없음: 건너뜀'); return { skipped: 'KAKAO_REST_KEY 없음' }; }
  const pts = {};
  for (const [k, p] of Object.entries(DRIVE_POINTS)) {
    pts[k] = { ...p, ...(p.tour ? tourPoint(p.tour) : await osmPoint(k, p.osm)) };
  }
  const routes = [];
  for (const [a, b] of DRIVE_PAIRS) {
    const o = pts[a]; const d = pts[b];
    if (!(o?.lon && d?.lon)) { routes.push({ from: a, to: b, error: '지점 좌표 없음' }); continue; }
    const now = await kakaoRoute(o, d, false);
    const fut = await kakaoRoute(o, d, true);
    // 카카오 응답에서는 시간 · 거리 · 통행료만 둔다
    writeJson(join(RAW, 'kakao', `${a}_${b}.json`), { request: 'apis-navi.kakaomobility.com/v1/directions · /v1/future/directions (좌표는 아래 points의 출처 값)', fetchedAt: kstStamp(), now, future: fut });
    routes.push({ from: a, to: b, now, future: { departure: DRIVE_DEPART, ...fut } });
    log(`  ${o.name} → ${d.name}: 지금 ${now.minutes ?? '-'}분 ${now.distanceKm ?? '-'}km 통행료 ${now.toll ?? '-'} · ${DRIVE_DEPART} 출발 ${fut.minutes ?? '-'}분 (${now.httpStatus}/${fut.httpStatus} ${now.resultCode}/${fut.resultCode})`);
  }
  const points = Object.fromEntries(Object.entries(pts).map(([k, p]) => [k, { name: p.name, lon: p.lon ?? null, lat: p.lat ?? null, source: p.source ?? null, note: p.note ?? null }]));
  writeJson(join(OUT, 'drive.json'), {
    version: VERSION, fetchedAt: kstStamp(), source: '카카오모빌리티 자동차 길찾기 API (directions · future/directions)', points, routes,
    note: '시간 · 거리 · 통행료만 둔다. points의 좌표는 TourAPI 또는 OpenStreetMap에서 온 값이다 (카카오 응답의 좌표가 아니다)',
  });
  return { routes, points };
}

// ───────── 보고서 ─────────
function report(h, t, d) {
  const L = [];
  L.push(`# 교통 시간표 수집 보고서 · ${VERSION}`, '', `- 실행: ${kstStamp()} (${IN_ACTIONS ? 'GitHub Actions' : 'PC 터미널'})`, `- 요청한 날짜: 가는 편 ${GO_DATE}, 오는 편 ${BACK_DATE}`, '');
  L.push('## 1. 서비스 응답 (승인 확인)', '', '| 서비스 | 데이터 ID | 주소 | 첫 응답 | 호출 수 |', '|---|---|---|---|---|');
  for (const [k, s] of Object.entries(TAGO)) {
    const a = apiState[k];
    L.push(`| ${s.name} | ${s.id} | \`${s.base.replace('https://', '')}\` | ${a ? `HTTP ${a.status}, ${a.code} ${a.msg}` : '호출 안 함'} | ${usage[k]} |`);
  }
  L.push(`| OpenStreetMap Nominatim (좌표) | – | \`nominatim.openstreetmap.org/search\` | – | ${usage.osm} |`, `| 카카오모빌리티 길찾기 | – | \`apis-navi.kakaomobility.com\` | – | ${usage.kakao} |`, '');
  if (h) {
    L.push('## 2. 거점', '', '| id | 이름 (TAGO) | 종류 | 수단 | 쪽 | 시·군 (OSM) | 좌표 |', '|---|---|---|---|---|---|---|');
    for (const x of h.hubs) L.push(`| ${x.id} | ${x.name} | ${x.kind} | ${x.mode} | ${ROLES[x.role]} | ${x.sigungu ?? '–'} | ${x.lat != null ? `${x.lat.toFixed(5)}, ${x.lon.toFixed(5)}` : '없음'} |`);
    if (h.notes.length) L.push('', ...h.notes.map((n) => `- ${n}`));
    L.push('');
  }
  if (t) {
    L.push('## 3. 날짜', '', '같은 요일로 한 주씩 당겨 오늘까지 조회한다. 버스는 쪽마다 대표 쌍 하나로 먼저 본다 (대표 쌍이 모두 0편이면 그날은 건너뜀).', '',
      '| 방향 | 수단 | 요청 | 받은 날 | 시도한 날 (편 수) | 오늘 날짜 조회 (대표 쌍) |', '|---|---|---|---|---|---|');
    for (const r of Object.values(t.results)) L.push(`| ${r.dir === 'go' ? '가는 편' : '오는 편'} | ${r.mode} | ${r.target} | ${r.chosen ?? '**받지 못함**'} | ${r.tried.map((x) => `${x.date}: ${x.legs}${x.error ? ` (${x.error})` : ''}`).join(' · ')} | ${r.today ? `${r.today.date}: ${r.today.legs}편` : '–'} |`);
    L.push('', '## 4. 거점 쌍별 편 수', '', '| 날짜 | 방향 | 수단 | 쪽 | 출발 | 도착 | 편 | 요금 없음 | 오류 |', '|---|---|---|---|---|---|---|---|---|');
    const nm = (id) => h?.hubs.find((x) => x.id === id)?.name ?? id;
    let fareMissing = 0;
    const roleHasDirect = {};
    for (const f of Object.values(t.byDate)) {
      for (const p of f.pairs) {
        if (p.direct && p.legs > 0) roleHasDirect[`${p.dir}:${p.role}`] = true;
        L.push(`| ${f.date} | ${p.dir === 'go' ? '가는' : '오는'} | ${p.mode}${p.direct ? '' : ' (환승 구간)'} | ${ROLES[p.role]} | ${nm(p.from)} | ${nm(p.to)} | ${p.legs} | ${p.fareMissing} | ${p.error ?? ''} |`);
      }
    }
    fareMissing = Object.values(t.byDate).reduce((n, f) => n + f.legs.filter((l) => l.fare === null).length, 0);
    L.push('', `- 요금이 없는 편 (날짜 파일마다 중복 없이): ${fareMissing}. 열차는 응답의 adultcharge가 0으로 온 편이다 (0원이 아니라 값이 없는 것으로 보고 null)`);
    const noDirect = Object.values(t.byDate).flatMap((f) => f.pairs.filter((p) => p.direct && p.legs === 0).map((p) => `${f.date} ${p.mode} ${nm(p.from)} → ${nm(p.to)}`));
    L.push('', '## 5. 직행이 없는 쌍', '', ...(noDirect.length ? noDirect.map((x) => `- ${x}`) : ['- 없음']));
    for (const dir of ['go', 'back']) for (const role of ['daegu', 'seoul', 'busan']) if (!roleHasDirect[`${dir}:${role}`]) L.push(`- **${ROLES[role]} ${dir === 'go' ? '가는 편' : '오는 편'}: 어느 수단으로도 직행 편이 없다**`);
    L.push('', `- 갈아탈 거점 후보 (설정): ${TRANSFER_VIA.length ? TRANSFER_VIA.map((x) => `${ROLES[x.role]} ${x.mode} → ${x.via}`).join(', ') : '없음'}`, '');
  }
  if (d) {
    L.push('## 6. 자동차 길찾기', '');
    if (d.skipped) L.push(`- 건너뜀: ${d.skipped}`);
    else {
      L.push('| 출발 | 도착 | 지금 출발 (분 · km · 통행료) | 미래 출발 (분 · km · 통행료) | 응답 |', '|---|---|---|---|---|');
      for (const r of d.routes) {
        if (r.error) { L.push(`| ${r.from} | ${r.to} | – | – | ${r.error} |`); continue; }
        L.push(`| ${d.points[r.from].name} | ${d.points[r.to].name} | ${r.now.minutes ?? '–'} · ${r.now.distanceKm ?? '–'} · ${r.now.toll ?? '–'} | ${r.future.minutes ?? '–'} · ${r.future.distanceKm ?? '–'} · ${r.future.toll ?? '–'} | ${r.now.httpStatus} ${r.now.resultCode ?? ''} ${r.now.resultMsg ?? ''} / ${r.future.httpStatus} ${r.future.resultCode ?? ''} ${r.future.resultMsg ?? ''} |`);
      }
      L.push('', ...Object.values(d.points).map((p) => `- ${p.name}: ${p.source ?? '좌표 없음'}${p.note ? ` — ${p.note}` : ''}`));
    }
    L.push('');
  }
  writeFileSync(join(OUT, 'report.md'), redact(`${L.join('\n')}\n`));
}

// ───────── 실행 ─────────
(async () => {
  log(`교통 시간표 수집 ${VERSION} · 단계 ${[...STAGES].join(',')} · 오늘 ${TODAY}`);
  if (!KEY.encoded) { log('TOUR_API_KEY가 없습니다. TAGO는 같은 계정 키를 씁니다.'); process.exitCode = 1; return; }
  let h = null; let t = null; let d = null;
  if (STAGES.has('hubs')) h = await stageHubs();
  else if (existsSync(join(OUT, 'hubs.json'))) h = JSON.parse(readFileSync(join(OUT, 'hubs.json'), 'utf8'));
  if (STAGES.has('timetable') && h) t = await stageTimetable(h.hubs);
  if (STAGES.has('drive')) d = await stageDrive();
  report(h, t, d);
  log(`끝. 호출: ${JSON.stringify(usage)} · 파일: ${readdirSync(OUT).join(', ')}`);
})().catch((err) => { console.error(redact(err?.stack ?? err)); process.exitCode = 1; });
