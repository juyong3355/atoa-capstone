#!/usr/bin/env node
// AtoA 시연 데모 · S0 접속 확인 · 261122 v0.2 (사진 서버의 https 확인 추가)
//
// 하는 일
//   1. TourAPI 키가 동작하는지 확인한다 (국문 관광정보 서비스 KorService2, 2건 호출)
//   2. 수집과 실행에 쓸 호스트가 이 실행 환경에서 열리는지 확인한다 (키 없이 호출)
// 실행
//   GitHub Actions : .github/workflows/s0-connectivity.yml
//   PC 터미널      : node --env-file=.env scripts/s0-check.mjs
// 지키는 것
//   키와 키가 든 주소는 어디에도 출력하지 않는다. 결과에는 성공 여부, 상태 코드, 건수만 남긴다.

import { appendFileSync } from 'node:fs';

const TIMEOUT_MS = 20_000;
const TOUR_BASE = 'https://apis.data.go.kr/B551011/KorService2';
const IN_ACTIONS = process.env.GITHUB_ACTIONS === 'true';
const RAW_KEY = (process.env.TOUR_API_KEY ?? '').trim();

// 포털은 키를 Encoding(%2B 같은 글자가 들어감) / Decoding 두 형태로 준다.
// 어느 쪽을 넣어도 주소에는 한 번만 인코딩된 값이 들어가게 맞춘다.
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

// GitHub은 등록한 비밀값과 똑같은 문자열만 가린다. 인코딩된 형태도 가리도록 추가로 등록한다.
if (IN_ACTIONS) for (const s of SECRETS) console.log(`::add-mask::${s}`);

const redact = (text) => SECRETS.reduce((t, s) => t.split(s).join('***'), String(text));

async function request(url, { readBody = true } = {}) {
  const started = Date.now();
  try {
    const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT_MS) });
    let text = '';
    if (readBody) text = await res.text();
    else await res.body?.cancel();
    return { reached: true, status: res.status, text, ms: Date.now() - started };
  } catch (err) {
    const cause = err?.cause?.code ?? err?.cause?.message ?? err?.message ?? 'unknown';
    return { reached: false, error: redact(`${err?.name ?? 'Error'} (${cause})`), ms: Date.now() - started };
  }
}

function parseTour(text) {
  try {
    const j = JSON.parse(text);
    const h = j?.response?.header;
    if (h) return { code: String(h.resultCode), msg: String(h.resultMsg ?? ''), total: j.response?.body?.totalCount };
    if (j?.resultCode !== undefined) return { code: String(j.resultCode), msg: String(j.resultMsg ?? '') };
    return { code: '?', msg: 'JSON이지만 예상한 형식이 아님' };
  } catch {
    const pick = (tag) => text.match(new RegExp(`<${tag}>([^<]*)</${tag}>`))?.[1];
    const code = pick('returnReasonCode') ?? pick('resultCode');
    const msg = pick('returnAuthMsg') ?? pick('resultMsg') ?? pick('errMsg');
    if (code || msg) return { code: code ?? '?', msg: msg ?? '' };
    return { code: '?', msg: text.slice(0, 80).replace(/\s+/g, ' ') };
  }
}

function tourHint(msg) {
  if (/NOT_REGISTERED/i.test(msg)) return '키가 아직 반영되지 않았거나 형식이 다름. 발급 직후라면 1~2시간 뒤 다시 실행';
  if (/LIMITED_NUMBER|EXCEEDS/i.test(msg)) return '하루 호출 한도 초과. 내일 다시 실행';
  if (/DEADLINE|EXPIRED/i.test(msg)) return '활용 기간 만료. 포털에서 연장';
  if (/PERMISSION|DENIED/i.test(msg)) return '활용신청 상태 확인';
  return '응답 내용을 보고 원인 확인';
}

const rows = [];
const add = (group, name, pass, detail, ms) => rows.push({ group, name, pass, detail: redact(detail), ms });

async function tourCheck(name, operation, params) {
  if (!KEY.encoded) {
    add('TourAPI', name, false, 'TOUR_API_KEY가 비어 있음', 0);
    return 'nokey';
  }
  const qs = new URLSearchParams({ MobileOS: 'ETC', MobileApp: 'AtoA', _type: 'json', numOfRows: '1', pageNo: '1', ...params });
  const r = await request(`${TOUR_BASE}/${operation}?serviceKey=${KEY.encoded}&${qs}`);
  if (!r.reached) {
    add('TourAPI', name, false, `연결 실패: ${r.error}`, r.ms);
    return 'network';
  }
  const p = parseTour(r.text);
  if (r.status === 200 && p.code === '0000') {
    add('TourAPI', name, true, `정상 (resultCode 0000, 전체 ${p.total ?? '?'}건)`, r.ms);
    return 'ok';
  }
  add('TourAPI', name, false, `거절: HTTP ${r.status}, 코드 ${p.code}, ${p.msg} → ${tourHint(p.msg)}`, r.ms);
  return 'rejected';
}

async function reachCheck(name, url, note) {
  const r = await request(url, { readBody: false });
  if (r.reached) add('호스트', name, true, `열림 (HTTP ${r.status}${note ? `, ${note}` : ''})`, r.ms);
  else add('호스트', name, false, `연결 실패: ${r.error}`, r.ms);
}

const tour = [];
tour.push(await tourCheck('키워드 검색 (강릉)', 'searchKeyword2', { keyword: '강릉' }));
tour.push(await tourCheck('위치 기반 (정동진역 2km)', 'locationBasedList2', { mapX: '129.0340', mapY: '37.6914', radius: '2000' }));

const NOKEY = '키 없이 호출해서 401·400이면 정상';
await reachCheck('TourAPI 사진 서버 (http)', 'http://tong.visitkorea.or.kr/', '');
await reachCheck('TourAPI 사진 서버 (https)', 'https://tong.visitkorea.or.kr/', '');
await reachCheck('카카오 로컬 API', 'https://dapi.kakao.com/v2/local/search/keyword.json?query=test', NOKEY);
await reachCheck('카카오맵 Web SDK', 'https://dapi.kakao.com/v2/maps/sdk.js', NOKEY);
await reachCheck('카카오모빌리티 길찾기', 'https://apis-navi.kakaomobility.com/v1/directions', NOKEY);
await reachCheck('OSM 도로 데이터 (Geofabrik)', 'https://download.geofabrik.de/asia/south-korea.html', '');
await reachCheck('내장 지도 타일 (Protomaps)', 'https://build.protomaps.com/', '');

let verdict;
if (tour.every((t) => t === 'ok')) verdict = 'TourAPI 수집을 이 실행 환경에서 진행할 수 있습니다.';
else if (tour.includes('nokey')) verdict = 'TOUR_API_KEY가 전달되지 않았습니다. 비밀값 이름과 워크플로의 env를 확인하세요.';
else if (tour.includes('network')) verdict = '이 실행 환경에서 TourAPI에 연결되지 않습니다. PC 터미널에서 같은 스크립트를 실행해 비교하세요.';
else verdict = 'TourAPI에 연결은 되지만 키 또는 요청이 거절됐습니다. 표의 안내를 따르세요.';

const now = new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', hour12: false });
const lines = [
  '## S0 접속 확인 결과',
  '',
  `- 실행: ${now} (KST) · ${IN_ACTIONS ? 'GitHub Actions' : '로컬'} · Node ${process.version}`,
  `- 결론: ${verdict}`,
  '',
  '| 구분 | 대상 | 결과 | 내용 | 걸린 시간 |',
  '|---|---|---|---|---|',
  ...rows.map((r) => `| ${r.group} | ${r.name} | ${r.pass ? '통과' : '실패'} | ${r.detail.replace(/\|/g, '/')} | ${r.ms}ms |`),
  '',
];
const report = lines.join('\n');
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report}\n`);

process.exit(tour.every((t) => t === 'ok') ? 0 : 1);
