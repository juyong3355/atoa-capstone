#!/usr/bin/env node
// AtoA 시연 데모 · S1 TourAPI 지역 수집 (기본: 강원 전역) · 261128 v0.2
// v0.2: 지역·시군구·출력 자리를 환경 변수로 바꿀 수 있게 했다. 기본값은 v0.1과 같다(강원 51 + 옛 지역코드 32, data/·photos/tour/)
//
// 하는 일 (한 번 실행하면 아래 순서로 하고, 그날의 호출 한도에 닿으면 멈춘다. 다시 실행하면 이어 받는다)
//   1. 목록  강원특별자치도 전체의 관광지·문화시설·행사·레포츠·숙박·쇼핑·음식점 (areaBasedList2)
//            법정동 코드(51)로 받고, 옛 지역코드(32)로 한 번 더 받아 합친다. 두 체계에 담긴 항목이 서로 달라서다
//   2. 사진  기준점(숙소·정동진·안목·경포·강릉 시내)에서 가까운 곳부터 대표 사진 원본을 받는다
//            사진 서버에서 직접 받으므로 API 호출 수에 들어가지 않는다. 파일은 받은 그대로 둔다(자르기·변환 없음)
//   3. 상세  가까운 곳부터 공통·소개·이미지·반복 정보 (detailCommon2 / detailIntro2 / detailImage2 / detailInfo2)
//   4. 보고서 data/s1/report.md
// 실행
//   GitHub Actions : .github/workflows/s1-collect.yml (직접 실행, ops/run-s1.txt 수정, 매일 자동)
//   PC 터미널      : node --env-file=.env scripts/s1-collect.mjs   (Node 20.6 이상)
// 결과물
//   data/raw/tour/list/…json        목록 원본 응답 (쪽마다 한 파일)
//   data/raw/tour/detail/…ndjson    상세 원본 응답 (한 줄에 한 곳)
//   data/s1/list.json               정리한 목록 (한 줄에 한 곳)
//   data/s1/anchors.json            기준점
//   data/s1/photos.json             받은 사진 목록
//   data/s1/progress.json           진행 상태와 날짜별 호출 수
//   data/s1/report.md               보고서
//   photos/tour/<콘텐츠ID>.<확장자>  대표 사진 원본
// 지키는 것
//   키와 키가 든 주소는 어디에도 출력하거나 저장하지 않는다.
//   파일에 쓰는 원본 응답도 키 문자열을 한 번 더 걸러 낸다.
//   사진은 관광공사 사진 서버에서만 받는다.
// 설정 (환경 변수, 모두 선택)
//   S1_STAGES=list,photos,detail   실행할 단계
//   S1_PAGE_SIZE=500               목록 한 쪽의 건수 (서버가 줄이면 그 값에 맞춘다)
//   TOUR_DAILY_LIMIT=1000          오퍼레이션별 하루 한도
//   S1_RESERVE=30                  오퍼레이션마다 남겨 둘 호출 수 (손으로 확인할 때 쓸 몫)
//   TOUR_DAILY_TOTAL=0             전체 합계 한도 (0이면 두지 않음. 한도가 합계로 세어지는 것이 확인되면 1000)
//   S1_PHOTO_RADIUS_KM=15          사진을 받을 범위 (기준점에서의 거리)
//   S1_PHOTO_MAX_FILES=800         사진 파일 수 상한 (이미 받은 것 포함)
//   S1_PHOTO_MAX_MB=150            사진 용량 상한 (이미 받은 것 포함)
//   S1_DETAIL_RADIUS_KM=0          상세를 받을 범위 (0이면 강원 전역, 가까운 순)
//   S1_INFO_TYPES=12,14,15,28,32   반복 정보(detailInfo2)를 받을 관광타입
//   S1_MAX_MINUTES=50              한 번 실행의 최대 시간
//   S1_REFRESH_LIST=1              목록을 처음부터 다시 받는다
//   ── v0.2 지역 바꾸기 (비우면 강원 기본값) ──
//   S1_OUT=byc                     출력 자리. 비우면 data/raw/tour/·data/s1/·photos/tour/, 값이 있으면 data/<값>/raw/·data/<값>/s1/·photos/<값>/
//   S1_LDONG_REGN=51               법정동 시도 코드
//   S1_SIGNGU_NAMES=청송군,영양군   시군구 이름. ldongCode2 응답에서 코드를 찾아 시군구마다 목록을 받는다
//   S1_SIGNGU_CODES=750,760        위 이름의 예상 코드. 응답과 다르면 응답을 따르고 보고서에 적는다
//   S1_AREA_CODE=32                옛 지역코드. none이면 쓰지 않는다
//   S1_REGION_NAME=강원특별자치도   보고서에 쓰는 이름
//   S1_ANCHORS=none                기준점(강릉)을 쓰지 않는다. 사진은 범위 없이 대표 사진이 있는 곳 전부, 상세는 전부

import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// ───────────────────────── 설정 ─────────────────────────

const VERSION = '261128 v0.2';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = (process.env.S1_OUT ?? '').trim();
if (OUT && !/^[a-z0-9_-]{1,32}$/.test(OUT)) throw new Error('S1_OUT은 영문 소문자·숫자·-·_만 씁니다');
const PHOTO_REL = OUT ? `photos/${OUT}` : 'photos/tour';
const DIR = OUT
  ? {
      rawList: join(ROOT, 'data', OUT, 'raw', 'list'),
      rawDetail: join(ROOT, 'data', OUT, 'raw', 'detail'),
      s1: join(ROOT, 'data', OUT, 's1'),
      photos: join(ROOT, ...PHOTO_REL.split('/')),
    }
  : {
      rawList: join(ROOT, 'data', 'raw', 'tour', 'list'),
      rawDetail: join(ROOT, 'data', 'raw', 'tour', 'detail'),
      s1: join(ROOT, 'data', 's1'),
      photos: join(ROOT, 'photos', 'tour'),
    };
const FILE = {
  progress: join(DIR.s1, 'progress.json'),
  list: join(DIR.s1, 'list.json'),
  anchors: join(DIR.s1, 'anchors.json'),
  photos: join(DIR.s1, 'photos.json'),
  codes: join(DIR.rawList, `codes_ldong${(process.env.S1_LDONG_REGN ?? '').trim() || '51'}.json`),
  report: join(DIR.s1, 'report.md'),
  detailErrors: join(DIR.rawDetail, '_errors.ndjson'),
};

const env = process.env;
const int = (v, d) => (Number.isFinite(Number.parseInt(v, 10)) ? Number.parseInt(v, 10) : d);
const num = (v, d) => (Number.isFinite(Number.parseFloat(v)) ? Number.parseFloat(v) : d);

// 시험할 때만 쓰는 주소 바꾸기. 내 컴퓨터(127.0.0.1)로만 바꿀 수 있다. 키가 다른 곳으로 나가지 않게 하기 위해서다.
const TEST_BASE = /^http:\/\/127\.0\.0\.1:\d+\/[\w/]*$/.test(env.S1_TEST_BASE ?? '') ? env.S1_TEST_BASE.replace(/\/$/, '') : '';
const TOUR_BASE = TEST_BASE || 'https://apis.data.go.kr/B551011/KorService2';
// 사진은 관광공사 도메인에서만 받는다.
const photoHostAllowed = (h) => h === 'visitkorea.or.kr' || h.endsWith('.visitkorea.or.kr') || (TEST_BASE !== '' && h === '127.0.0.1');

const CFG = {
  stages: new Set((env.S1_STAGES ?? 'list,photos,detail').split(',').map((s) => s.trim()).filter(Boolean)),
  pageSize: Math.max(10, int(env.S1_PAGE_SIZE, 500)),
  dailyLimit: Math.max(1, int(env.TOUR_DAILY_LIMIT, 1000)),
  reserve: Math.max(0, int(env.S1_RESERVE, 30)),
  dailyTotal: Math.max(0, int(env.TOUR_DAILY_TOTAL, 0)),
  photoRadiusKm: num(env.S1_PHOTO_RADIUS_KM, 15),
  photoMaxFiles: int(env.S1_PHOTO_MAX_FILES, 800),
  photoMaxBytes: num(env.S1_PHOTO_MAX_MB, 150) * 1024 * 1024,
  detailRadiusKm: num(env.S1_DETAIL_RADIUS_KM, 0),
  infoTypes: new Set((env.S1_INFO_TYPES ?? '12,14,15,28,32').split(',').map((s) => s.trim()).filter(Boolean)),
  maxMinutes: num(env.S1_MAX_MINUTES, 50),
  refreshList: env.S1_REFRESH_LIST === '1',
  apiGapMs: TEST_BASE ? 0 : 150,
  timeoutMs: 30_000,
};

const listEnv = (v) => (v ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const REGION = {
  lDongRegnCd: (env.S1_LDONG_REGN ?? '').trim() || '51',
  areaCode: (env.S1_AREA_CODE ?? '').trim() || '32',
  name: (env.S1_REGION_NAME ?? '').trim() || '강원특별자치도',
  signguNames: listEnv(env.S1_SIGNGU_NAMES),
  signguExpected: listEnv(env.S1_SIGNGU_CODES),
  signgu: [], // 응답으로 확인한 { code, name }
};
const USE_AREA = REGION.areaCode !== 'none';
const USE_ANCHORS = (env.S1_ANCHORS ?? '').trim() !== 'none';
const TYPES = [
  { id: '12', name: '관광지' },
  { id: '14', name: '문화시설' },
  { id: '15', name: '행사' },
  { id: '28', name: '레포츠' },
  { id: '32', name: '숙박' },
  { id: '38', name: '쇼핑' },
  { id: '39', name: '음식점' },
];
const TYPE_NAME = Object.fromEntries(TYPES.map((t) => [t.id, t.name]));
// 목록을 받는 두 가지 방법. 앞의 것이 기본이고 뒤의 것은 빠진 곳을 채우는 용도다.
// 시군구를 정하면 시군구마다 법정동 목록을 받는다 (키: ldong-<시군구 코드>). 시군구 코드는 실행 중에 응답으로 확인한 뒤 채운다.
const SOURCES = REGION.signguNames.length
  ? []
  : [{ key: 'ldong', label: `법정동 코드 ${REGION.lDongRegnCd}`, params: { lDongRegnCd: REGION.lDongRegnCd }, required: true }];
if (USE_AREA && !REGION.signguNames.length) SOURCES.push({ key: 'area', label: `옛 지역코드 ${REGION.areaCode}`, params: { areaCode: REGION.areaCode }, required: false });
// 상세를 먼저 받는 관광타입. 같은 묶음 안에서는 기준점에서 가까운 순이다.
const DETAIL_PASSES = [new Set(['39', '12', '14', '28']), new Set(['32', '38', '15'])];
const DETAIL_OPS = ['detailCommon2', 'detailIntro2', 'detailImage2', 'detailInfo2'];

// 기준점. 목록에서 이름으로 찾고, 못 찾으면 어림 좌표를 쓴다.
// 어림 좌표는 받는 순서를 정하는 데만 쓰고 앱 데이터에는 넣지 않는다.
const ANCHORS = !USE_ANCHORS ? [] : [
  { key: 'stay', name: '숙소 (탑스텐 호텔)', patterns: ['탑스텐'], approx: { x: 129.052, y: 37.655 } },
  { key: 'jdj', name: '정동진', patterns: ['정동진역', '정동진해변', '정동진 해변'], approx: { x: 129.034, y: 37.6914 } },
  { key: 'am', name: '안목', patterns: ['안목해변', '안목 해변', '강릉 커피거리', '안목커피거리'], approx: { x: 128.9478, y: 37.7722 } },
  { key: 'gp', name: '경포', patterns: ['경포대', '경포해변', '경포 해변'], approx: { x: 128.8966, y: 37.7951 } },
  { key: 'city', name: '강릉 시내', patterns: ['강릉중앙시장', '강릉 중앙시장', '강릉역'], approx: { x: 128.8987, y: 37.7541 } },
];

// ───────────────────────── 키와 출력 ─────────────────────────

const IN_ACTIONS = env.GITHUB_ACTIONS === 'true';
const RAW_KEY = (env.TOUR_API_KEY ?? '').trim();

// 포털은 키를 Encoding / Decoding 두 형태로 준다. 어느 쪽을 넣어도 주소에는 한 번만 인코딩된 값이 들어가게 맞춘다.
function keyForms(raw) {
  if (!raw) return { decoded: '', encoded: '' };
  let decoded = raw;
  if (/%[0-9A-Fa-f]{2}/.test(raw)) {
    try {
      decoded = decodeURIComponent(raw);
    } catch {
      decoded = raw;
    }
  }
  return { decoded, encoded: encodeURIComponent(decoded) };
}
const KEY = keyForms(RAW_KEY);
const SECRETS = [...new Set([RAW_KEY, KEY.decoded, KEY.encoded])].filter((s) => s.length >= 8);
if (IN_ACTIONS) for (const s of SECRETS) console.log(`::add-mask::${s}`);
const redact = (text) => SECRETS.reduce((t, s) => t.split(s).join('***'), String(text));
const log = (...a) => console.log(redact(a.join(' ')));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const kstNow = () => new Date(Date.now() + 9 * 3600 * 1000);
const kstDate = () => kstNow().toISOString().slice(0, 10);
const kstStamp = () => `${kstNow().toISOString().slice(0, 19).replace('T', ' ')} KST`;
const STARTED = Date.now();
const timeLeft = () => CFG.maxMinutes * 60_000 - (Date.now() - STARTED) > 0;

// ───────────────────────── 파일 ─────────────────────────

for (const d of Object.values(DIR)) mkdirSync(d, { recursive: true });

function readJson(path, fallback) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return fallback;
  }
}
const writeJson = (path, value) => writeFileSync(path, `${JSON.stringify(value, null, 1)}\n`);
// 한 줄에 한 항목. 바뀐 줄만 차이로 보이게 한다.
function writeLines(path, meta, items) {
  const body = items.map((it) => ` ${JSON.stringify(it)}`).join(',\n');
  writeFileSync(path, `{"meta": ${JSON.stringify(meta)},\n"items": [\n${body}\n]}\n`);
}

const progress = readJson(FILE.progress, {});
progress.version = VERSION;
progress.usage ??= {};
progress.list ??= {};
progress.notes ??= {};
const TODAY = kstDate();
const usage = (progress.usage[TODAY] ??= {});
const saveProgress = () => writeJson(FILE.progress, progress);

// ───────────────────────── TourAPI 호출 ─────────────────────────

const run = { exhausted: new Set(), disabled: new Map(), badStreak: {}, fatal: '', calls: {} };

const usedToday = (op) => usage[op] ?? 0;
const totalToday = () => Object.values(usage).reduce((a, b) => a + b, 0);
function canCall(op) {
  if (run.fatal || run.exhausted.has(op) || run.disabled.has(op)) return false;
  if (usedToday(op) >= CFG.dailyLimit - CFG.reserve) return false;
  if (CFG.dailyTotal && totalToday() >= CFG.dailyTotal - CFG.reserve) return false;
  return timeLeft();
}

function parseEnvelope(text) {
  try {
    const j = JSON.parse(text);
    const h = j?.response?.header;
    if (h) {
      const body = j.response.body ?? {};
      const raw = body.items && typeof body.items === 'object' ? body.items.item : undefined;
      const items = raw === undefined ? [] : Array.isArray(raw) ? raw : [raw];
      return { code: String(h.resultCode), msg: String(h.resultMsg ?? ''), body, items, total: Number(body.totalCount ?? items.length) || 0 };
    }
    if (j?.resultCode !== undefined) return { code: String(j.resultCode), msg: String(j.resultMsg ?? ''), body: null, items: [], total: 0 };
    return { code: '?', msg: 'JSON이지만 예상한 형식이 아님', body: null, items: [], total: 0 };
  } catch {
    const pick = (tag) => text.match(new RegExp(`<${tag}>([^<]*)</${tag}>`))?.[1];
    const code = pick('returnReasonCode') ?? pick('resultCode') ?? '?';
    const msg = pick('returnAuthMsg') ?? pick('resultMsg') ?? pick('errMsg') ?? text.slice(0, 80).replace(/\s+/g, ' ');
    return { code, msg, body: null, items: [], total: 0 };
  }
}

function classify(status, p) {
  const m = `${p.code} ${p.msg}`;
  if (status === 200 && p.code === '0000') return 'ok';
  if (p.code === '03' || /NODATA/i.test(m)) return 'nodata';
  if (p.code === '22' || /LIMITED_NUMBER|EXCEEDS/i.test(m)) return 'limit';
  if (status === 401 || status === 403) return 'auth';
  if (['20', '30', '31', '32'].includes(p.code) || /NOT_REGISTERED|ACCESS_DENIED|DEADLINE|EXPIRED|UNREGISTERED_IP/i.test(m)) return 'auth';
  if (status === 429 || status >= 500) return 'busy';
  return 'bad';
}

function authHint(msg) {
  if (/NOT_REGISTERED/i.test(msg)) return '키가 아직 반영되지 않았거나 형식이 다릅니다. 발급 직후라면 1~2시간 뒤 다시 실행하세요.';
  if (/DEADLINE|EXPIRED/i.test(msg)) return '활용 기간이 끝났습니다. 포털에서 연장하세요.';
  if (/UNREGISTERED_IP/i.test(msg)) return '등록되지 않은 IP입니다. 포털의 활용신청 정보를 확인하세요.';
  return '포털에서 활용신청 상태를 확인하세요.';
}

// 돌려주는 값: { kind: 'ok' | 'nodata' | 'limit' | 'auth' | 'bad' | 'net', … }
async function callTour(op, params) {
  const qs = new URLSearchParams({ MobileOS: 'ETC', MobileApp: 'AtoA', _type: 'json', ...params });
  const url = `${TOUR_BASE}/${op}?serviceKey=${KEY.encoded}&${qs}`;
  let last = { kind: 'net', error: 'unknown' };
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    if (CFG.apiGapMs) await sleep(CFG.apiGapMs);
    let status = 0;
    let text = '';
    try {
      const res = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(CFG.timeoutMs) });
      status = res.status;
      text = await res.text();
    } catch (err) {
      const cause = err?.cause?.code ?? err?.cause?.message ?? err?.message ?? 'unknown';
      last = { kind: 'net', error: redact(`${err?.name ?? 'Error'} (${cause})`) };
      if (attempt < 3) await sleep(attempt * 2000);
      continue;
    }
    usage[op] = usedToday(op) + 1;
    run.calls[op] = (run.calls[op] ?? 0) + 1;
    const p = parseEnvelope(text);
    const kind = classify(status, p);
    if (kind === 'busy') {
      last = { kind: 'net', error: `HTTP ${status}` };
      if (attempt < 3) await sleep(attempt * 3000);
      continue;
    }
    if (kind === 'ok' || kind === 'nodata') {
      run.badStreak[op] = 0;
      return { kind, status, text: redact(text), ...p };
    }
    if (kind === 'limit') {
      run.exhausted.add(op);
      progress.notes[`limit_${TODAY}_${op}`] = `${op}: 오늘 ${usedToday(op)}번째 호출에서 한도 초과 응답`;
      return { kind, status, ...p };
    }
    if (kind === 'auth') {
      run.fatal = `TourAPI가 키를 거절했습니다 (HTTP ${status}, 코드 ${p.code}, ${redact(p.msg).slice(0, 80)}). ${authHint(p.msg)}`;
      return { kind, status, ...p };
    }
    run.badStreak[op] = (run.badStreak[op] ?? 0) + 1;
    if (run.badStreak[op] >= 5) run.disabled.set(op, `연속 5번 거절 (코드 ${p.code}, ${redact(p.msg).slice(0, 80)})`);
    return { kind: 'bad', status, ...p, msg: redact(p.msg) };
  }
  return last;
}

// ───────────────────────── 1. 목록 ─────────────────────────

const pad = (n) => String(n).padStart(3, '0');
const pageFile = (src, type, page) => join(DIR.rawList, `${src}_t${type}_p${pad(page)}.json`);

function clearPages(prefix) {
  for (const f of readdirSync(DIR.rawList)) if (f.startsWith(prefix) && f.endsWith('.json')) rmSync(join(DIR.rawList, f));
}

async function fetchListType(source, type) {
  const st = ((progress.list[source.key] ??= {})[type.id] ??= { pageSize: CFG.pageSize, total: null, pages: 0, done: false });
  if (st.done) return true;
  const op = 'areaBasedList2';
  while (!st.done) {
    if (!canCall(op)) return false;
    const pageNo = st.pages + 1;
    const r = await callTour(op, { ...source.params, contentTypeId: type.id, arrange: 'A', numOfRows: String(st.pageSize), pageNo: String(pageNo) });
    if (r.kind === 'net') {
      if (!totalDone() && !run.calls[op]) run.fatal = `TourAPI에 연결되지 않습니다 (${r.error}). 이 실행 환경에서 공공데이터포털이 막혀 있을 수 있습니다. PC 터미널에서 같은 스크립트를 실행하세요.`;
      else progress.notes[`net_${TODAY}`] = `목록 ${source.key} ${type.id} ${pageNo}쪽에서 연결 실패: ${r.error}`;
      return false;
    }
    if (r.kind === 'limit' || r.kind === 'auth') return false;
    if (r.kind === 'bad' && pageNo === 1 && st.pageSize > 100) {
      log(`  · 한 쪽 ${st.pageSize}건 요청이 거절되어 100건으로 다시 시도합니다 (${source.key}, ${type.name})`);
      st.pageSize = 100;
      CFG.pageSize = 100; // 다음 타입부터는 처음부터 이 값으로 요청한다
      continue;
    }
    if (r.kind === 'bad') {
      st.error = `HTTP ${r.status}, 코드 ${r.code}, ${r.msg}`.slice(0, 160);
      if (source.required) run.fatal = `목록 요청이 거절됐습니다 (${type.name}: ${st.error}). 요청 항목을 확인해야 합니다.`;
      return false;
    }
    st.total = r.total;
    // 서버가 한 쪽의 건수를 요청보다 줄였으면 그 값에 맞춰 이 타입을 처음부터 다시 받는다.
    if (pageNo === 1 && r.items.length > 0 && r.items.length < Math.min(st.pageSize, r.total)) {
      log(`  · 한 쪽 건수를 ${st.pageSize} → ${r.items.length}로 맞춥니다 (${source.key}, ${type.name})`);
      st.pageSize = r.items.length;
      CFG.pageSize = Math.min(CFG.pageSize, st.pageSize);
      continue;
    }
    writeFileSync(pageFile(source.key, type.id, pageNo), r.text);
    st.pages = pageNo;
    delete st.error;
    if (r.items.length === 0 || st.pages * st.pageSize >= st.total) st.done = true;
    saveProgress();
  }
  log(`  · ${source.label} · ${type.name}: 전체 ${st.total}건, ${st.pages}쪽`);
  return true;
}

const sourceDone = (key) => TYPES.every((t) => progress.list[key]?.[t.id]?.done);
const totalDone = () => SOURCES.some((s) => sourceDone(s.key));
const requiredDone = () => SOURCES.length > 0 && SOURCES.filter((s) => s.required).every((s) => sourceDone(s.key));

async function stageList() {
  if (CFG.refreshList) {
    for (const s of SOURCES) clearPages(`${s.key}_`);
    progress.list = {};
    log('목록을 처음부터 다시 받습니다.');
  }
  for (const source of SOURCES) {
    if (sourceDone(source.key) || progress.list[source.key]?.skipped) continue;
    log(`목록 받기: ${source.label}`);
    for (const type of TYPES) {
      const ok = await fetchListType(source, type);
      if (run.fatal) return;
      if (!ok) {
        const st = progress.list[source.key]?.[type.id];
        if (!source.required && st?.error) {
          // 보조 방법이 거절되면 건너뛴다 (옛 지역코드는 없어질 예정이라고 안내되어 있다).
          progress.list[source.key].skipped = st.error;
          log(`  · ${source.label}는 건너뜁니다: ${st.error}`);
        }
        break;
      }
    }
    saveProgress();
    if (source.required && !sourceDone(source.key)) return;
  }
}

// 시군구 코드 이름표 (1건). 보고서의 시군구별 집계에 쓴다. 실패해도 계속한다.
async function fetchCodes(force = false) {
  if (existsSync(FILE.codes) || (!force && progress.notes.codesTried === TODAY) || !canCall('ldongCode2')) return;
  progress.notes.codesTried = TODAY;
  const r = await callTour('ldongCode2', { lDongRegnCd: REGION.lDongRegnCd, lDongListYn: 'N', numOfRows: '100', pageNo: '1' });
  if (r.kind === 'ok') writeFileSync(FILE.codes, r.text);
  if (run.fatal && requiredDone()) run.fatal = ''; // 이름표를 못 받아도 수집은 계속한다
}

// v0.2: 시군구 이름을 ldongCode2 응답에서 찾아 코드를 정하고, 시군구마다 목록 받기 자리를 만든다.
async function resolveSigngu() {
  if (!REGION.signguNames.length) return;
  await fetchCodes(true);
  const names = sggNames();
  const byName = Object.fromEntries(Object.entries(names).map(([c, n]) => [n, c]));
  const notes = [];
  REGION.signguNames.forEach((name, i) => {
    const expected = REGION.signguExpected[i] ?? '';
    const got = byName[name];
    if (got) {
      REGION.signgu.push({ code: got, name, expected, from: 'ldongCode2 응답' });
      if (expected && expected !== got) notes.push(`${name}: 예상 ${expected} → 응답 ${got} (응답을 따름)`);
    } else if (expected) {
      REGION.signgu.push({ code: expected, name, expected, from: '예상 코드 (응답에서 이름을 찾지 못함)' });
      notes.push(`${name}: 응답에서 찾지 못해 예상 코드 ${expected}를 씀`);
    } else notes.push(`${name}: 코드를 찾지 못해 건너뜀`);
  });
  progress.signgu = REGION.signgu;
  progress.notes.signgu = notes.length ? notes.join(' · ') : `시군구 코드가 예상과 같음 (${REGION.signgu.map((s) => `${s.name} ${s.code}`).join(', ')})`;
  for (const s of REGION.signgu) {
    SOURCES.push({ key: `ldong-${s.code}`, label: `법정동 ${REGION.lDongRegnCd} · ${s.name}(${s.code})`, params: { lDongRegnCd: REGION.lDongRegnCd, lDongSignguCd: s.code }, required: true });
  }
}

// ───────────────────────── 목록 정리 ─────────────────────────

// 항목 이름의 대소문자가 문서와 다를 수 있어 두 가지로 읽는다.
function pick(item, name) {
  const v = item[name] ?? item[name.toLowerCase()];
  return v === undefined || v === null ? '' : String(v).trim();
}

function haversineKm(a, b) {
  const rad = Math.PI / 180;
  const dy = (b.y - a.y) * rad;
  const dx = (b.x - a.x) * rad;
  const h = Math.sin(dy / 2) ** 2 + Math.cos(a.y * rad) * Math.cos(b.y * rad) * Math.sin(dx / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

function buildList() {
  const byId = new Map();
  const perSource = {};
  for (const f of readdirSync(DIR.rawList).sort()) {
    const m0 = f.match(/^(ldong(?:-\d+)?|area)_t(\d+)_p\d+\.json$/);
    if (!m0) continue;
    const m = [m0[0], m0[1].startsWith('ldong') ? 'ldong' : 'area', m0[2]];
    const p = parseEnvelope(readFileSync(join(DIR.rawList, f), 'utf8'));
    for (const it of p.items) {
      const id = pick(it, 'contentid');
      if (!id) continue;
      ((perSource[m[1]] ??= new Set())).add(id);
      const x = Number.parseFloat(pick(it, 'mapx'));
      const y = Number.parseFloat(pick(it, 'mapy'));
      const prev = byId.get(id);
      const rec = {
        id,
        type: pick(it, 'contenttypeid') || m[2],
        title: pick(it, 'title'),
        addr1: pick(it, 'addr1'),
        addr2: pick(it, 'addr2'),
        zip: pick(it, 'zipcode'),
        tel: pick(it, 'tel'),
        x: Number.isFinite(x) && x !== 0 ? x : null,
        y: Number.isFinite(y) && y !== 0 ? y : null,
        img: pick(it, 'firstimage'),
        thumb: pick(it, 'firstimage2'),
        cpy: pick(it, 'cpyrhtDivCd'),
        reg: pick(it, 'lDongRegnCd'),
        sgg: pick(it, 'lDongSignguCd'),
        l1: pick(it, 'lclsSystm1'),
        l2: pick(it, 'lclsSystm2'),
        l3: pick(it, 'lclsSystm3'),
        c1: pick(it, 'cat1'),
        c2: pick(it, 'cat2'),
        c3: pick(it, 'cat3'),
        area: pick(it, 'areacode'),
        sig: pick(it, 'sigungucode'),
        created: pick(it, 'createdtime'),
        modified: pick(it, 'modifiedtime'),
        src: prev ? [...new Set([...prev.src, m[1]])] : [m[1]],
      };
      // 같은 곳이 두 방법에 다 있으면 법정동 쪽 값을 남긴다.
      if (!prev || m[1] === 'ldong') byId.set(id, rec);
      else prev.src = rec.src;
    }
  }
  const items = [...byId.values()];

  // 기준점 찾기
  const gn = items.filter((it) => it.x && it.addr1.includes('강릉'));
  const anchors = ANCHORS.map((a) => {
    let best = null;
    for (const pat of a.patterns) {
      const hits = gn.filter((it) => it.title.replace(/\s+/g, '').includes(pat.replace(/\s+/g, '')));
      if (hits.length) {
        best = hits.sort((p, q) => p.title.length - q.title.length || p.id.localeCompare(q.id))[0];
        break;
      }
    }
    return best
      ? { key: a.key, name: a.name, x: best.x, y: best.y, source: `목록의 "${best.title}" (${best.id})` }
      : { key: a.key, name: a.name, ...a.approx, source: '어림 좌표 (받는 순서를 정하는 데만 씀)' };
  });

  for (const it of items) {
    it.near = null;
    it.km = null;
    if (!it.x) continue;
    for (const a of anchors) {
      const km = haversineKm(it, a);
      if (it.km === null || km < it.km) {
        it.km = Math.round(km * 100) / 100;
        it.near = a.key;
      }
    }
  }
  if (anchors.length) items.sort((p, q) => (p.km ?? 9e9) - (q.km ?? 9e9) || p.id.localeCompare(q.id));
  else items.sort((p, q) => p.sgg.localeCompare(q.sgg) || p.type.localeCompare(q.type) || p.id.localeCompare(q.id));

  const meta = {
    builtAt: kstStamp(),
    script: `s1-collect ${VERSION}`,
    source: '한국관광공사 TourAPI 국문 관광정보 서비스(KorService2) areaBasedList2',
    region: { lDongRegnCd: REGION.lDongRegnCd, areaCode: USE_AREA ? REGION.areaCode : null, name: REGION.name, signgu: REGION.signgu.length ? REGION.signgu : undefined },
    count: items.length,
    fields: 'id 콘텐츠ID, type 관광타입, x·y 경도·위도(WGS84), img 대표사진, thumb 작은사진, cpy 저작권유형, sgg 법정동 시군구, near·km 가장 가까운 기준점과 거리, src 받은 방법',
  };
  const before = readJson(FILE.list, null);
  if (!before || JSON.stringify(before.items) !== JSON.stringify(items)) {
    writeLines(FILE.list, meta, items);
    writeJson(FILE.anchors, { builtAt: kstStamp(), anchors });
  }
  return { items, anchors, perSource };
}

// ───────────────────────── 2. 사진 ─────────────────────────

function photoUrl(raw, scheme) {
  try {
    const u = new URL(raw);
    if (!photoHostAllowed(u.hostname)) return null;
    if (u.hostname !== '127.0.0.1') u.protocol = scheme;
    return u;
  } catch {
    return null;
  }
}

async function download(u) {
  try {
    const res = await fetch(u, { headers: { 'user-agent': 'AtoA-demo-collector/0.1' }, signal: AbortSignal.timeout(CFG.timeoutMs) });
    if (!res.ok) return { ok: false, why: `HTTP ${res.status}` };
    const type = res.headers.get('content-type') ?? '';
    if (!type.startsWith('image/')) return { ok: false, why: `사진이 아님 (${type.slice(0, 40)})` };
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 200) return { ok: false, why: '빈 파일' };
    return { ok: true, buf, type };
  } catch (err) {
    return { ok: false, why: redact(`${err?.name ?? 'Error'} (${err?.cause?.code ?? err?.message ?? 'unknown'})`) };
  }
}

async function stagePhotos(items) {
  const book = readJson(FILE.photos, { files: {}, failed: {} });
  book.files ??= {};
  book.failed ??= {};
  for (const [id, rec] of Object.entries(book.files)) if (!existsSync(join(ROOT, rec.file))) delete book.files[id];
  let count = Object.keys(book.files).length;
  let bytes = Object.values(book.files).reduce((a, r) => a + (r.bytes ?? 0), 0);
  const inPhotoRange = (it) => (USE_ANCHORS ? it.km !== null && it.km <= CFG.photoRadiusKm : true);
  const queue = items.filter((it) => it.img && inPhotoRange(it) && !book.files[it.id] && (book.failed[it.id]?.tries ?? 0) < 3);
  const stat = { wanted: queue.length, got: 0, failed: 0, stoppedBy: '' };
  if (!queue.length) return { book, stat, count, bytes };

  // https로 열리는지 먼저 한 장으로 확인하고, 안 되면 http로 받는다.
  let scheme = 'https:';
  const probe = photoUrl(queue[0].img, 'https:');
  if (probe && probe.hostname !== '127.0.0.1') {
    const r = await download(probe);
    if (!r.ok) scheme = 'http:';
    progress.notes.photoScheme = `${scheme.replace(':', '')} (https 시험: ${r.ok ? '열림' : r.why})`;
  }
  log(`사진 받기: 대상 ${queue.length}장 (${USE_ANCHORS ? `기준점 ${CFG.photoRadiusKm}km 안, 가까운 순` : '범위 없음'}, ${scheme.replace(':', '')})`);

  let cursor = 0;
  async function worker() {
    while (cursor < queue.length) {
      if (count >= CFG.photoMaxFiles) return void (stat.stoppedBy ||= `파일 수 상한 ${CFG.photoMaxFiles}`);
      if (bytes >= CFG.photoMaxBytes) return void (stat.stoppedBy ||= `용량 상한 ${Math.round(CFG.photoMaxBytes / 1048576)}MB`);
      if (!timeLeft()) return void (stat.stoppedBy ||= '실행 시간');
      const it = queue[cursor];
      cursor += 1;
      const u = photoUrl(it.img, scheme);
      if (!u) {
        book.failed[it.id] = { tries: 3, why: '허용한 사진 서버가 아님', at: kstStamp() };
        stat.failed += 1;
        continue;
      }
      const r = await download(u);
      if (!r.ok) {
        book.failed[it.id] = { tries: (book.failed[it.id]?.tries ?? 0) + 1, why: r.why, at: kstStamp() };
        stat.failed += 1;
        continue;
      }
      const ext = (extname(u.pathname).toLowerCase().match(/^\.(jpe?g|png|gif|webp|bmp)$/) ?? ['.jpg'])[0];
      const rel = `${PHOTO_REL}/${it.id}${ext}`;
      writeFileSync(join(ROOT, rel), r.buf); // 받은 그대로 저장한다. 자르거나 바꾸지 않는다.
      book.files[it.id] = { file: rel, bytes: r.buf.length, mime: r.type, srcUrl: it.img, cpy: it.cpy, title: it.title, type: it.type, at: kstStamp() };
      delete book.failed[it.id];
      count += 1;
      bytes += r.buf.length;
      stat.got += 1;
      if (stat.got % 50 === 0) {
        writeJson(FILE.photos, book);
        log(`  · ${stat.got}장 받음`);
      }
      await sleep(TEST_BASE ? 0 : 120);
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  book.note = '대표 사진 원본. 이용 조건은 cpy(저작권 유형)를 따른다. Type3은 변경 금지이므로 파일을 자르거나 보정하지 않는다.';
  writeJson(FILE.photos, book);
  return { book, stat, count, bytes };
}

// ───────────────────────── 3. 상세 ─────────────────────────

const detailFile = (op) => join(DIR.rawDetail, `${op}.ndjson`);

function loadDone(op) {
  const done = new Set();
  if (!existsSync(detailFile(op))) return done;
  for (const line of readFileSync(detailFile(op), 'utf8').split('\n')) {
    const m = line.match(/^\{"id":"(\d+)"/);
    if (m) done.add(m[1]);
  }
  return done;
}

function opParams(op, it) {
  if (op === 'detailCommon2') return { contentId: it.id };
  if (op === 'detailImage2') return { contentId: it.id, imageYN: 'Y', numOfRows: '50', pageNo: '1' };
  if (op === 'detailInfo2') return { contentId: it.id, contentTypeId: it.type, numOfRows: '50', pageNo: '1' };
  return { contentId: it.id, contentTypeId: it.type };
}
const opsFor = (it) => DETAIL_OPS.filter((op) => op !== 'detailInfo2' || CFG.infoTypes.has(it.type));

async function stageDetail(items) {
  const done = Object.fromEntries(DETAIL_OPS.map((op) => [op, loadDone(op)]));
  const inRange = (it) => !CFG.detailRadiusKm || !USE_ANCHORS || (it.km !== null && it.km <= CFG.detailRadiusKm);
  const queue = DETAIL_PASSES.flatMap((pass) => items.filter((it) => pass.has(it.type) && inRange(it)));
  const stat = { places: queue.length, fetched: Object.fromEntries(DETAIL_OPS.map((op) => [op, 0])), complete: 0 };
  log(`상세 받기: 대상 ${queue.length}곳 (${USE_ANCHORS ? '가까운 순' : '시군구·관광타입 순'}${CFG.detailRadiusKm && USE_ANCHORS ? `, ${CFG.detailRadiusKm}km 안` : `, ${REGION.name} 전체`})`);
  let sinceSave = 0;
  for (const it of queue) {
    if (run.fatal) break;
    if (!DETAIL_OPS.some((op) => canCall(op))) break;
    for (const op of opsFor(it)) {
      if (done[op].has(it.id) || !canCall(op)) continue;
      const r = await callTour(op, opParams(op, it));
      if (r.kind === 'ok' || r.kind === 'nodata') {
        appendFileSync(detailFile(op), `${JSON.stringify({ id: it.id, type: it.type, at: kstStamp(), code: r.code, total: r.total, items: r.items.map((x) => JSON.parse(redact(JSON.stringify(x)))) })}\n`);
        done[op].add(it.id);
        stat.fetched[op] += 1;
      } else if (r.kind === 'bad') {
        appendFileSync(FILE.detailErrors, `${JSON.stringify({ op, id: it.id, type: it.type, at: kstStamp(), code: r.code, msg: r.msg.slice(0, 160) })}\n`);
      } else if (r.kind === 'net') {
        progress.notes[`net_${TODAY}`] = `상세 ${op} ${it.id}에서 연결 실패: ${r.error}`;
      }
      sinceSave += 1;
      if (sinceSave >= 40) {
        saveProgress();
        sinceSave = 0;
      }
      if (run.fatal) break;
    }
  }
  stat.complete = queue.filter((it) => opsFor(it).every((op) => done[op].has(it.id))).length;
  stat.doneByOp = Object.fromEntries(DETAIL_OPS.map((op) => [op, queue.filter((it) => done[op].has(it.id)).length]));
  stat.needByOp = Object.fromEntries(DETAIL_OPS.map((op) => [op, queue.filter((it) => opsFor(it).includes(op)).length]));
  progress.detail = { at: kstStamp(), places: stat.places, complete: stat.complete, doneByOp: stat.doneByOp };
  return stat;
}

// ───────────────────────── 4. 보고서 ─────────────────────────

const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '–');
const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)];

function sggNames() {
  const names = {};
  if (!existsSync(FILE.codes)) return names;
  for (const it of parseEnvelope(readFileSync(FILE.codes, 'utf8')).items) {
    const code = pick(it, 'code') || pick(it, 'lDongSignguCd');
    const name = pick(it, 'name') || pick(it, 'lDongSignguNm');
    if (code && name) names[code] = name;
  }
  return names;
}

function writeReport(ctx) {
  const { items = [], anchors = [], perSource = {}, photo, detail } = ctx;
  const L = [];
  L.push(`# S1 ${REGION.name} 수집 보고서`, '');
  if (REGION.signgu.length) L.push(`- 시군구: ${REGION.signgu.map((s) => `${s.name} ${s.code} (${s.from})`).join(', ')}`);
  if (progress.notes.signgu) L.push(`- 시군구 코드 확인: ${progress.notes.signgu}`);
  L.push(`- 실행: ${kstStamp()} · ${IN_ACTIONS ? 'GitHub Actions' : '로컬'} · Node ${process.version} · 스크립트 ${VERSION}`);
  L.push(`- 걸린 시간: ${Math.round((Date.now() - STARTED) / 1000)}초`);
  if (run.fatal) L.push(`- **중단: ${run.fatal}**`);
  L.push('');

  L.push('## 1. 오늘의 호출 수', '');
  const ops = [...new Set([...Object.keys(usage), ...Object.keys(run.calls)])].sort();
  L.push(...table(['오퍼레이션', `오늘 합계 (${TODAY})`, '이번 실행', '상태'], ops.map((op) => [
    op,
    String(usedToday(op)),
    String(run.calls[op] ?? 0),
    run.exhausted.has(op) ? '한도 초과 응답을 받고 멈춤' : run.disabled.has(op) ? `멈춤: ${run.disabled.get(op)}` : usedToday(op) >= CFG.dailyLimit - CFG.reserve ? `정한 몫(${CFG.dailyLimit - CFG.reserve})까지 씀` : '여유 있음',
  ])));
  L.push('', `- 오늘 전체 합계: ${totalToday()}건. 오퍼레이션별 몫은 ${CFG.dailyLimit}건에서 ${CFG.reserve}건을 남긴 ${CFG.dailyLimit - CFG.reserve}건`);
  for (const [k, v] of Object.entries(progress.notes)) if (k.includes(TODAY)) L.push(`- 기록: ${v}`);
  L.push('');

  L.push('## 2. 목록', '');
  if (!items.length) L.push('아직 받은 목록이 없습니다.', '');
  else {
    const src = (k) => perSource[k]?.size ?? 0;
    const both = items.filter((it) => it.src.length === 2).length;
    L.push(`- 전체 ${items.length}곳 (겹치는 곳을 하나로 셈)`);
    L.push(`- 받은 방법: 법정동 코드 ${src('ldong')}곳, 옛 지역코드 ${src('area')}곳, 둘 다 ${both}곳${progress.list.area?.skipped ? ` · 옛 지역코드는 건너뜀 (${progress.list.area.skipped})` : ''}`);
    L.push(`- 좌표가 없는 곳: ${items.filter((it) => !it.x).length}곳`);
    L.push('');
    const near = USE_ANCHORS ? items.filter((it) => it.km !== null && it.km <= CFG.photoRadiusKm) : items;
    L.push(...table(['관광타입', '전체', '대표 사진 있음', '비율', USE_ANCHORS ? `기준점 ${CFG.photoRadiusKm}km 안` : '사진 받을 범위 (전체)', '그중 사진 있음', '비율'], TYPES.map((t) => {
      const a = items.filter((it) => it.type === t.id);
      const b = near.filter((it) => it.type === t.id);
      const ai = a.filter((it) => it.img).length;
      const bi = b.filter((it) => it.img).length;
      return [`${t.name} (${t.id})`, String(a.length), String(ai), pct(ai, a.length), String(b.length), String(bi), pct(bi, b.length)];
    })));
    L.push('');
    const cpy = {};
    for (const it of items) if (it.img) cpy[it.cpy || '(값 없음)'] = (cpy[it.cpy || '(값 없음)'] ?? 0) + 1;
    L.push('대표 사진의 저작권 유형', '', ...table(['유형', '사진 수'], Object.entries(cpy).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, String(v)])), '');
    const names = sggNames();
    const sgg = {};
    for (const it of items) {
      const k = it.sgg || '(값 없음)';
      (sgg[k] ??= { n: 0, food: 0 }).n += 1;
      if (it.type === '39') sgg[k].food += 1;
    }
    L.push('시군구별', '', ...table(['법정동 시군구', '이름', '전체', '음식점'], Object.entries(sgg).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => [k, names[k] ?? '', String(v.n), String(v.food)])), '');
    if (REGION.signgu.length) {
      L.push('시군구 × 관광타입 (대표 사진 있음)', '', ...table(['시군구', ...TYPES.map((t) => t.name), '합계'], REGION.signgu.map((s) => {
        const a = items.filter((it) => it.sgg === s.code);
        return [`${s.name} (${s.code})`, ...TYPES.map((t) => {
          const b = a.filter((it) => it.type === t.id);
          return `${b.length} (${b.filter((it) => it.img).length})`;
        }), `${a.length} (${a.filter((it) => it.img).length})`];
      })), '');
    }
    for (const s of SOURCES) for (const t of TYPES) {
      const st = progress.list[s.key]?.[t.id];
      if (st?.error) L.push(`- 받지 못함: ${s.label} · ${t.name} — ${st.error}`);
    }
    L.push('');
  }

  L.push('## 3. 기준점과 근처 음식점', '');
  if (anchors.length) {
    L.push(...table(['기준점', '경도', '위도', '어디서 온 좌표'], anchors.map((a) => [a.name, String(a.x), String(a.y), a.source])), '');
    const food = items.filter((it) => it.type === '39' && it.x);
    L.push(...table(['기준점', '1km 안 음식점 (사진 있음)', '2km 안', '3km 안', '5km 안'], anchors.map((a) => {
      const cell = (km) => {
        const inR = food.filter((it) => haversineKm(it, a) <= km);
        return `${inR.length} (${inR.filter((it) => it.img).length})`;
      };
      return [a.name, cell(1), cell(2), cell(3), cell(5)];
    })), '');
  }

  L.push('## 4. 사진', '');
  if (photo) {
    L.push(`- 지금까지 받은 사진: ${photo.count}장, ${(photo.bytes / 1048576).toFixed(1)}MB (\`${PHOTO_REL}/\`)`);
    L.push(`- 이번 실행: 대상 ${photo.stat.wanted}장 중 ${photo.stat.got}장 받음, 실패 ${photo.stat.failed}장${photo.stat.stoppedBy ? `, 멈춘 이유: ${photo.stat.stoppedBy}` : ''}`);
    if (progress.notes.photoScheme) L.push(`- 사진 서버: ${progress.notes.photoScheme}`);
  } else L.push('이번 실행에서는 하지 않았습니다.');
  L.push('');

  L.push('## 5. 상세', '');
  if (detail) {
    L.push(`- 대상 ${detail.places}곳 중 필요한 정보를 모두 받은 곳: ${detail.complete}곳`);
    L.push('', ...table(['오퍼레이션', '받은 곳 / 대상', '이번 실행'], DETAIL_OPS.map((op) => [op, `${detail.doneByOp[op]} / ${detail.needByOp[op]}`, String(detail.fetched[op])])), '');
    const left = DETAIL_OPS.reduce((a, op) => a + (detail.needByOp[op] - detail.doneByOp[op]), 0);
    L.push(left ? `- 남은 호출: 약 ${left}건. 다음 실행에서 이어 받습니다.` : '- 상세를 모두 받았습니다.');
  } else L.push('이번 실행에서는 하지 않았습니다.');
  L.push('');

  const text = redact(L.join('\n'));
  writeFileSync(FILE.report, `${text}\n`);
  console.log(text);
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, `${text}\n`);
}

// ───────────────────────── 실행 ─────────────────────────

const ctx = {};
let exitCode = 0;
const finish = () => {
  saveProgress();
  writeReport(ctx);
};
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    run.fatal ||= `${sig}로 중단됨`;
    finish();
    process.exit(1);
  });
}

log(`S1 ${REGION.name} 수집 · ${VERSION} · ${kstStamp()}`);
if (!KEY.encoded) {
  run.fatal = 'TOUR_API_KEY가 비어 있습니다. PC에서는 .env에, GitHub에서는 비밀값과 워크플로의 env에 있어야 합니다.';
} else {
  await resolveSigngu();
  if (!run.fatal && REGION.signguNames.length && !SOURCES.length) run.fatal = '시군구 코드를 정하지 못했습니다 (ldongCode2 응답과 예상 코드 모두 없음).';
  if (!run.fatal && CFG.stages.has('list')) {
    await stageList();
    if (!run.fatal && requiredDone()) await fetchCodes();
  }
}

if (readdirSync(DIR.rawList).some((f) => /^(ldong(?:-\d+)?|area)_t\d+_p\d+\.json$/.test(f))) {
  Object.assign(ctx, buildList());
  log(`목록 정리: ${ctx.items.length}곳 → data/s1/list.json`);
}

if (!run.fatal && ctx.items?.length && requiredDone()) {
  if (CFG.stages.has('photos')) ctx.photo = await stagePhotos(ctx.items);
  if (CFG.stages.has('detail')) ctx.detail = await stageDetail(ctx.items);
} else if (!run.fatal && ctx.items?.length) {
  log('목록을 다 받지 못해 사진과 상세는 다음 실행으로 넘깁니다.');
}

if (run.fatal) exitCode = 1;
finish();
process.exit(exitCode);
