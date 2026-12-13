#!/usr/bin/env node
// AtoA 시연 데모 · BYC(봉화·영양·청송) 공공데이터 수집 · 261128 v0.1
// 근거: ops/프롬프트_BYC_공공데이터수집_261128_v0.1.md 2.3~2.5
//
// 단계 (BYC_STAGES로 고른다. 기본: license,festival,photo)
//   license   행정안전부 식품_일반음식점(general_restaurants) · 식품_휴게음식점(rest_cafes) /info
//             세 군 전체. 도로명주소로 먼저 찾아 개방자치단체코드를 확인하고, 그 코드로 전체(폐업 포함)를 받는다
//             좌표(EPSG:5174, 보정계수 없는 Bessel 중부원점TM)를 WGS84 경위도로 바꿔 함께 적는다
//             → data/byc/license/raw/*.json (원본 쪽마다), data/byc/license/<종류>_<군>.json (정리본)
//   festival  전국문화축제표준데이터 (tn_pubr_public_cltur_fstvl_api) 전체를 받아
//             세 군과 강릉시의 행사만 남긴다 → data/festival/festivals_byc_gn.json
//   photo     관광공사 관광사진 정보(PhotoGalleryService1 gallerySearchList1)
//             BYC_PHOTO_TARGETS 파일(장소 id·이름·검색어)의 곳만 이름으로 찾는다. 사진 파일은 받지 않고 주소만 둔다
//             → data/byc/photo/candidates.json
//   보고서    data/byc/public/report.md, 진행 기록 data/byc/public/progress.json
// 실행
//   GitHub Actions : .github/workflows/byc-collect_261128_v0.1.yml
//   PC 터미널      : node --env-file=.env scripts/byc-public_261128_v0.1.mjs
// 지키는 것
//   키와 키가 든 주소는 출력·저장하지 않는다. 저장하는 원본 응답에서도 키 문자열을 한 번 더 걸러 낸다.
//   응답에 없는 값은 만들지 않는다. 못 받은 것은 보고서에 까닭을 적는다.

import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const VERSION = '261128 v0.1';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const env = process.env;
const DIR = {
  license: join(ROOT, 'data', 'byc', 'license'),
  licenseRaw: join(ROOT, 'data', 'byc', 'license', 'raw'),
  festival: join(ROOT, 'data', 'festival'),
  photo: join(ROOT, 'data', 'byc', 'photo'),
  pub: join(ROOT, 'data', 'byc', 'public'),
};
for (const d of Object.values(DIR)) mkdirSync(d, { recursive: true });
const FILE = { progress: join(DIR.pub, 'progress.json'), report: join(DIR.pub, 'report.md') };

const STAGES = new Set((env.BYC_STAGES ?? 'license,festival,photo').split(',').map((s) => s.trim()).filter(Boolean));
const PHOTO_TARGETS = env.BYC_PHOTO_TARGETS ?? '';
const TEST_BASE = /^http:\/\/127\.0\.0\.1:\d+$/.test(env.BYC_TEST_BASE ?? '') ? env.BYC_TEST_BASE : '';
const HOST = {
  general: TEST_BASE ? `${TEST_BASE}/1741000/general_restaurants` : 'https://apis.data.go.kr/1741000/general_restaurants',
  rest: TEST_BASE ? `${TEST_BASE}/1741000/rest_cafes` : 'https://apis.data.go.kr/1741000/rest_cafes',
  festival: TEST_BASE ? `${TEST_BASE}/openapi/tn_pubr_public_cltur_fstvl_api` : 'https://api.data.go.kr/openapi/tn_pubr_public_cltur_fstvl_api',
  photo: TEST_BASE ? `${TEST_BASE}/B551011/PhotoGalleryService1` : 'https://apis.data.go.kr/B551011/PhotoGalleryService1',
};
const COUNTIES = [
  { key: 'bh', name: '봉화군', addr: '경상북도 봉화군' },
  { key: 'yy', name: '영양군', addr: '경상북도 영양군' },
  { key: 'cs', name: '청송군', addr: '경상북도 청송군' },
];
const FEST_AREAS = ['봉화군', '영양군', '청송군', '강릉시'];
const LICENSE_KINDS = [
  { key: 'general', name: '일반음식점', host: HOST.general },
  { key: 'rest', name: '휴게음식점', host: HOST.rest },
];

// ───────── 키와 출력 ─────────
const IN_ACTIONS = env.GITHUB_ACTIONS === 'true';
const RAW_KEY = (env.TOUR_API_KEY ?? '').trim();
function keyForms(raw) {
  if (!raw) return { decoded: '', encoded: '' };
  let decoded = raw;
  if (/%[0-9A-Fa-f]{2}/.test(raw)) {
    try { decoded = decodeURIComponent(raw); } catch { decoded = raw; }
  }
  return { decoded, encoded: encodeURIComponent(decoded) };
}
const KEY = keyForms(RAW_KEY);
const SECRETS = [...new Set([RAW_KEY, KEY.decoded, KEY.encoded])].filter((s) => s.length >= 8);
if (IN_ACTIONS) for (const s of SECRETS) console.log(`::add-mask::${s}`);
const redact = (t) => SECRETS.reduce((x, s) => x.split(s).join('***'), String(t));
const log = (...a) => console.log(redact(a.join(' ')));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const kstNow = () => new Date(Date.now() + 9 * 3600 * 1000);
const TODAY = kstNow().toISOString().slice(0, 10);
const kstStamp = () => `${kstNow().toISOString().slice(0, 19).replace('T', ' ')} KST`;
const STARTED = Date.now();

const readJson = (p, d) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return d; } };
const writeJson = (p, v) => writeFileSync(p, `${JSON.stringify(v, null, 1)}\n`);
const progress = readJson(FILE.progress, {});
progress.version = VERSION;
progress.usage ??= {};
const usage = (progress.usage[TODAY] ??= {});
const notes = []; // 이번 실행의 기록 (보고서에 그대로)

// ───────── 호출 ─────────
function parse(text) {
  try {
    const j = JSON.parse(text);
    const r = j.response ?? j;
    const h = r.header ?? {};
    const b = r.body ?? {};
    let items = b.items;
    if (items && !Array.isArray(items) && typeof items === 'object') items = items.item;
    if (items === undefined || items === null || items === '') items = [];
    if (!Array.isArray(items)) items = [items];
    return { code: String(h.resultCode ?? j.resultCode ?? '?'), msg: String(h.resultMsg ?? j.resultMsg ?? ''), items, total: Number(b.totalCount ?? items.length) || 0, json: true };
  } catch {
    const pick = (tag) => text.match(new RegExp(`<${tag}>([^<]*)</${tag}>`))?.[1];
    return { code: pick('returnReasonCode') ?? pick('resultCode') ?? '?', msg: pick('returnAuthMsg') ?? pick('resultMsg') ?? pick('errMsg') ?? text.slice(0, 100).replace(/\s+/g, ' '), items: [], total: 0, json: false };
  }
}
const OK_CODES = new Set(['0', '00', '000', '0000', 'INFO-000']);
const NODATA = (p) => p.code === '03' || /NODATA|NO_DATA|데이터가 없/i.test(`${p.code} ${p.msg}`);

// 돌려주는 값: { ok, status, text, code, msg, items, total }
async function call(name, base, op, params) {
  const qs = new URLSearchParams(params);
  const url = `${base}${op}?serviceKey=${KEY.encoded}&${qs}`;
  let last = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    await sleep(TEST_BASE ? 0 : 200);
    let status = 0; let text = '';
    try {
      const res = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(30_000) });
      status = res.status; text = await res.text();
    } catch (err) {
      last = { ok: false, status: 0, code: 'net', msg: redact(`${err?.name ?? 'Error'} (${err?.cause?.code ?? err?.message ?? ''})`), items: [], total: 0 };
      await sleep(attempt * 2000);
      continue;
    }
    usage[name] = (usage[name] ?? 0) + 1;
    const p = parse(text);
    if ((status === 429 || status >= 500) && attempt < 3) { last = { ok: false, status, ...p }; await sleep(attempt * 3000); continue; }
    const ok = status === 200 && (OK_CODES.has(p.code) || NODATA(p) || (p.json && p.code === '?' && p.items.length > 0));
    return { ok, nodata: NODATA(p), status, text: redact(text), ...p, msg: redact(p.msg) };
  }
  return last;
}
const describe = (r) => `HTTP ${r.status}, 코드 ${r.code}, ${String(r.msg).slice(0, 120)}`;

// ───────── 좌표 바꾸기: EPSG:5174 → WGS84 ─────────
// EPSG:5174 = Korean 1985 / Modified Central Belt (보정계수 없는 Bessel 중부원점TM)
// +proj=tmerc +lat_0=38 +lon_0=127.0028902777778 +k=1 +x_0=200000 +y_0=500000 +ellps=bessel
// +towgs84=-115.80,474.99,674.11,1.16,-2.31,-1.63,6.43 (PROJ와 같은 Position Vector 방식)
const BESSEL = { a: 6377397.155, f: 1 / 299.1528128 };
const WGS84 = { a: 6378137, f: 1 / 298.257223563 };
const D2R = Math.PI / 180;
function tmInverse(x, y) {
  const { a, f } = BESSEL; const e2 = 2 * f - f * f; const k0 = 1;
  const lat0 = 38 * D2R; const lon0 = 127.0028902777778 * D2R;
  const x0 = 200000; const y0 = 500000;
  const M = (phi) => a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * phi - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * phi)
    + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * phi) - (35 * e2 ** 3 / 3072) * Math.sin(6 * phi));
  const ep2 = e2 / (1 - e2);
  const m1 = M(lat0) + (y - y0) / k0;
  const mu = m1 / (a * (1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256));
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const phi1 = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu)
    + (151 * e1 ** 3 / 96) * Math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * Math.sin(8 * mu);
  const C1 = ep2 * Math.cos(phi1) ** 2; const T1 = Math.tan(phi1) ** 2;
  const N1 = a / Math.sqrt(1 - e2 * Math.sin(phi1) ** 2); const R1 = a * (1 - e2) / (1 - e2 * Math.sin(phi1) ** 2) ** 1.5;
  const D = (x - x0) / (N1 * k0);
  const lat = phi1 - (N1 * Math.tan(phi1) / R1) * (D ** 2 / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 ** 2 - 9 * ep2) * D ** 4 / 24
    + (61 + 90 * T1 + 298 * C1 + 45 * T1 ** 2 - 252 * ep2 - 3 * C1 ** 2) * D ** 6 / 720);
  const lon = lon0 + (D - (1 + 2 * T1 + C1) * D ** 3 / 6 + (5 - 2 * C1 + 28 * T1 - 3 * C1 ** 2 + 8 * ep2 + 24 * T1 ** 2) * D ** 5 / 120) / Math.cos(phi1);
  return { lat, lon };
}
function toEcef(lat, lon, h, ell) {
  const e2 = 2 * ell.f - ell.f ** 2; const N = ell.a / Math.sqrt(1 - e2 * Math.sin(lat) ** 2);
  return [(N + h) * Math.cos(lat) * Math.cos(lon), (N + h) * Math.cos(lat) * Math.sin(lon), (N * (1 - e2) + h) * Math.sin(lat)];
}
function fromEcef([X, Y, Z], ell) {
  const e2 = 2 * ell.f - ell.f ** 2; const p = Math.hypot(X, Y); const lon = Math.atan2(Y, X);
  let lat = Math.atan2(Z, p * (1 - e2));
  for (let i = 0; i < 10; i += 1) { const N = ell.a / Math.sqrt(1 - e2 * Math.sin(lat) ** 2); const h = p / Math.cos(lat) - N; lat = Math.atan2(Z, p * (1 - e2 * N / (N + h))); }
  return { lat, lon };
}
export function epsg5174ToWgs84(x, y) {
  const g = tmInverse(x, y);
  const [X, Y, Z] = toEcef(g.lat, g.lon, 0, BESSEL);
  const AS = D2R / 3600; const [tx, ty, tz, rx, ry, rz, s] = [-115.80, 474.99, 674.11, 1.16 * AS, -2.31 * AS, -1.63 * AS, 6.43e-6];
  const X2 = tx + (1 + s) * (X - rz * Y + ry * Z);
  const Y2 = ty + (1 + s) * (rz * X + Y - rx * Z);
  const Z2 = tz + (1 + s) * (-ry * X + rx * Y + Z);
  const w = fromEcef([X2, Y2, Z2], WGS84);
  return { lat: Math.round((w.lat / D2R) * 1e6) / 1e6, lon: Math.round((w.lon / D2R) * 1e6) / 1e6 };
}

// ───────── license ─────────
async function licensePages(kind, label, cond) {
  const rows = []; let page = 1; let total = null; const pages = [];
  for (;;) {
    const r = await call(kind.key, kind.host, '/info', { pageNo: String(page), numOfRows: '100', returnType: 'json', ...cond });
    if (!r.ok) return { ok: false, error: describe(r), rows, total, pages };
    if (r.nodata && page === 1) return { ok: true, rows, total: 0, pages };
    total = r.total;
    rows.push(...r.items);
    pages.push(r.text);
    if (!r.items.length || rows.length >= total || page >= 60) break;
    page += 1;
  }
  return { ok: true, rows, total, pages };
}

async function stageLicense() {
  const st = (progress.license ??= {});
  for (const kind of LICENSE_KINDS) {
    for (const c of COUNTIES) {
      const key = `${kind.key}_${c.key}`;
      if (st[key]?.done) continue;
      log(`인허가 ${kind.name} · ${c.name}: 도로명주소로 개방자치단체코드 확인`);
      const probe = await licensePages(kind, c.name, { 'cond[ROAD_NM_ADDR::LIKE]': c.addr });
      if (!probe.ok) { st[key] = { done: false, error: `도로명주소 검색 실패 (${probe.error})`, at: kstStamp() }; notes.push(`인허가 ${kind.name} ${c.name}: ${st[key].error}`); continue; }
      const codes = {};
      for (const it of probe.rows) if (it.OPN_ATMY_GRP_CD) codes[it.OPN_ATMY_GRP_CD] = (codes[it.OPN_ATMY_GRP_CD] ?? 0) + 1;
      const code = Object.entries(codes).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
      let full = probe; let how = `도로명주소 "${c.addr}" 포함 (${probe.rows.length}건)`;
      if (code) {
        const byCode = await licensePages(kind, c.name, { 'cond[OPN_ATMY_GRP_CD::EQ]': code });
        if (byCode.ok && byCode.rows.length >= probe.rows.length) { full = byCode; how = `개방자치단체코드 ${code} 전체 (${byCode.rows.length}건, 도로명주소 검색 ${probe.rows.length}건)`; }
        else if (!byCode.ok) notes.push(`인허가 ${kind.name} ${c.name}: 코드 ${code}로 받기 실패 (${byCode.error}) → 도로명주소 검색 결과만 씀`);
      } else notes.push(`인허가 ${kind.name} ${c.name}: 응답에서 개방자치단체코드를 찾지 못함 → 도로명주소 검색 결과만 씀`);
      full.pages.forEach((t, i) => writeFileSync(join(DIR.licenseRaw, `${key}_p${String(i + 1).padStart(3, '0')}.json`), t));
      let conv = 0;
      const items = full.rows.map((it) => {
        const x = Number.parseFloat(it.CRD_INFO_X); const y = Number.parseFloat(it.CRD_INFO_Y);
        const w = Number.isFinite(x) && Number.isFinite(y) && x > 0 && y > 0 ? epsg5174ToWgs84(x, y) : null;
        if (w) conv += 1;
        return {
          mngNo: it.MNG_NO ?? '', name: it.BPLC_NM ?? '', status: it.SALS_STTS_NM ?? '', statusCd: it.SALS_STTS_CD ?? '',
          dtlStatus: it.DTL_SALS_STTS_NM ?? '', road: it.ROAD_NM_ADDR ?? '', lot: it.LOTNO_ADDR ?? '', tel: it.TELNO ?? '',
          bizType: it.SNTTN_BZSTAT_NM ?? it.BZSTAT_SE_NM ?? '', permitYmd: it.LCPMT_YMD ?? '', closedYmd: it.CLSBIZ_YMD ?? '',
          x5174: it.CRD_INFO_X ?? '', y5174: it.CRD_INFO_Y ?? '', lat: w?.lat ?? null, lon: w?.lon ?? null,
          orgCd: it.OPN_ATMY_GRP_CD ?? '', updated: it.DAT_UPDT_PNT ?? it.LAST_MDFCN_PNT ?? '',
        };
      });
      writeJson(join(DIR.license, `${key}.json`), {
        meta: { source: `행정안전부_식품_${kind.name} 조회서비스 /info`, county: c.name, how, total: full.total, count: items.length, converted: conv,
          crs: '원본 EPSG:5174 (x5174·y5174) → lat·lon은 WGS84로 바꾼 값', builtAt: kstStamp(), script: `byc-public ${VERSION}` },
        items,
      });
      st[key] = { done: true, count: items.length, total: full.total, how, converted: conv, code, at: kstStamp() };
      log(`  · ${how}, 좌표 변환 ${conv}건`);
      writeJson(FILE.progress, progress);
    }
  }
}

// ───────── festival ─────────
async function stageFestival() {
  const all = []; let page = 1; let total = null;
  for (;;) {
    const r = await call('festival', HOST.festival, '', { pageNo: String(page), numOfRows: '1000', type: 'json' });
    if (!r.ok) { progress.festival = { done: false, error: describe(r), at: kstStamp() }; notes.push(`축제표준데이터: ${progress.festival.error}`); return; }
    total = r.total; all.push(...r.items);
    if (!r.items.length || all.length >= total || page >= 30) break;
    page += 1;
  }
  const hit = (it) => FEST_AREAS.find((a) => [it.rdnmadr, it.lnmadr, it.instt_nm, it.auspcInsttNm, it.mnnstNm, it.opar].some((v) => String(v ?? '').includes(a)));
  const rows = [];
  for (const it of all) {
    const a = hit(it);
    // 강릉시는 주소·제공기관에 강릉이 있어야 한다. 군 이름은 다른 시도와 겹치지 않는다.
    if (a) rows.push({ area: a, ...it });
  }
  writeJson(join(DIR.festival, 'festivals_byc_gn.json'), {
    meta: { source: '전국문화축제표준데이터 (api.data.go.kr/openapi/tn_pubr_public_cltur_fstvl_api)', totalNationwide: total, received: all.length,
      areas: FEST_AREAS, rule: '소재지도로명주소·지번주소·제공기관명·주최·주관·개최장소 중 하나에 지역 이름이 들어간 행', builtAt: kstStamp(), script: `byc-public ${VERSION}` },
    items: rows,
  });
  progress.festival = { done: true, nationwide: total, received: all.length, kept: rows.length, byArea: Object.fromEntries(FEST_AREAS.map((a) => [a, rows.filter((r) => r.area === a).length])), at: kstStamp() };
  log(`축제표준데이터: 전국 ${total}건 중 ${rows.length}건`);
}

// ───────── photo ─────────
async function stagePhoto() {
  if (!PHOTO_TARGETS || !existsSync(join(ROOT, PHOTO_TARGETS))) { notes.push(`관광사진: 대상 파일이 없어 건너뜀 (${PHOTO_TARGETS || 'BYC_PHOTO_TARGETS 비어 있음'})`); return; }
  const targets = readJson(join(ROOT, PHOTO_TARGETS), { items: [] }).items ?? [];
  const out = readJson(join(DIR.photo, 'candidates.json'), { meta: {}, items: [] });
  const done = new Set(out.items.filter((x) => x.ok).map((x) => `${x.placeId}|${x.keyword}`));
  let fetched = 0;
  for (const t of targets) {
    for (const kw of t.keywords ?? [t.name]) {
      if (done.has(`${t.id}|${kw}`)) continue;
      const r = await call('photo', HOST.photo, '/gallerySearchList1', { MobileOS: 'ETC', MobileApp: 'AtoA', _type: 'json', arrange: 'A', keyword: kw, numOfRows: '50', pageNo: '1' });
      out.items = out.items.filter((x) => !(x.placeId === t.id && x.keyword === kw));
      if (!r.ok) {
        out.items.push({ placeId: t.id, name: t.name, keyword: kw, ok: false, error: describe(r), at: kstStamp() });
        if (r.status === 401 || /SERVICE_KEY|NOT_REGISTERED|ACCESS_DENIED/i.test(`${r.code} ${r.msg}`)) { notes.push(`관광사진: 키가 거절됨 (${describe(r)})`); writeOut(); return; }
        continue;
      }
      fetched += 1;
      out.items.push({
        placeId: t.id, name: t.name, keyword: kw, ok: true, total: r.total, at: kstStamp(),
        results: r.items.map((g) => ({
          contentId: g.galContentId ?? '', title: g.galTitle ?? '', url: g.galWebImageUrl ?? '', location: g.galPhotographyLocation ?? '',
          photographer: g.galPhotographer ?? '', month: g.galPhotographyMonth ?? '', keywords: g.galSearchKeyword ?? '',
          // 이용조건: 응답에 있는 항목 그대로. 이름을 정해 두지 않고 'gal'로 시작하는 나머지 항목을 모두 둔다
          raw: g,
        })),
      });
    }
  }
  function writeOut() {
    out.meta = { source: '한국관광공사_관광사진 정보_GW (PhotoGalleryService1 gallerySearchList1)', targets: PHOTO_TARGETS, note: '사진 파일은 받지 않았다. url만 둔다. 이용조건은 raw에 응답 그대로', builtAt: kstStamp(), script: `byc-public ${VERSION}` };
    writeJson(join(DIR.photo, 'candidates.json'), out);
  }
  writeOut();
  progress.photo = { targets: targets.length, searched: out.items.filter((x) => x.ok).length, withResults: new Set(out.items.filter((x) => x.ok && x.results.length).map((x) => x.placeId)).size, at: kstStamp() };
  log(`관광사진: 이번 실행 검색 ${fetched}건`);
}

// ───────── 보고서 ─────────
function report() {
  const L = [`# BYC 공공데이터 수집 보고서 (인허가 · 축제 · 관광사진)`, '', `- 실행: ${kstStamp()} · ${IN_ACTIONS ? 'GitHub Actions' : '로컬'} · 스크립트 ${VERSION} · 단계 ${[...STAGES].join(',')}`, `- 걸린 시간: ${Math.round((Date.now() - STARTED) / 1000)}초`, ''];
  L.push('## 오늘의 호출 수', '', '| API | 오늘 |', '|---|---|', ...Object.entries(usage).map(([k, v]) => `| ${k} | ${v} |`), '');
  L.push('## 인허가', '');
  for (const kind of LICENSE_KINDS) for (const c of COUNTIES) {
    const s = progress.license?.[`${kind.key}_${c.key}`];
    L.push(`- ${kind.name} · ${c.name}: ${s ? (s.done ? `${s.count}건 (${s.how}), 좌표 변환 ${s.converted}건` : `못 받음 — ${s.error}`) : '안 함'}`);
  }
  L.push('', '## 축제', '', progress.festival ? (progress.festival.done ? `- 전국 ${progress.festival.nationwide}건 받음, 남긴 것 ${progress.festival.kept}건 (${Object.entries(progress.festival.byArea).map(([a, n]) => `${a} ${n}`).join(', ')})` : `- 못 받음 — ${progress.festival.error}`) : '- 안 함', '');
  L.push('## 관광사진', '', progress.photo ? `- 대상 ${progress.photo.targets}곳, 검색 ${progress.photo.searched}건, 결과가 있는 곳 ${progress.photo.withResults}곳` : '- 안 함', '');
  if (notes.length) L.push('## 기록', '', ...notes.map((n) => `- ${n}`), '');
  const text = redact(L.join('\n'));
  writeFileSync(FILE.report, `${text}\n`);
  console.log(text);
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, `${text}\n`);
}

if ((process.argv[1] ?? '').replace(/\\/g, '/').endsWith('byc-public_261128_v0.1.mjs')) {
  log(`BYC 공공데이터 수집 · ${VERSION} · ${kstStamp()}`);
  if (!KEY.encoded) notes.push('TOUR_API_KEY가 비어 있습니다');
  else {
    if (STAGES.has('license')) await stageLicense();
    if (STAGES.has('festival')) await stageFestival();
    if (STAGES.has('photo')) await stagePhoto();
  }
  writeJson(FILE.progress, progress);
  report();
}
