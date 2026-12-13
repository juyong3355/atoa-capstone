#!/usr/bin/env node
// AtoA 시연 데모 · 화면 시안용 임시 사진 받기 · 261123 v0.1
//
// 왜 있나
//   화면 시안(Claude 캔버스)의 빈 사진 자리를 사업계획서에 넣기 전에 임시로 채운다 (사용자 요청, 2026-11-23).
//   조직 세션의 Claude는 웹에서 사진 파일을 직접 받을 수 없어서(나가는 길이 막혀 있음) PC나 Actions에서 이 스크립트로 받는다.
// 어디서 받나
//   위키미디어 공용(Wikimedia Commons)에서만 받는다. 자유 이용 조건(CC BY, CC BY-SA, CC0, 퍼블릭 도메인, 공공누리)의 사진만 고르고,
//   사진마다 작가·이용 조건·원본 주소를 credits.json에 적는다. 블로그·지도 서비스의 사진은 받지 않는다.
// 실행
//   node scripts/fetch-mock-photos.mjs          (키가 필요 없다. Node 18 이상)
// 결과
//   ops/mock-photos_261123_v0.1/<자리>_<번호>.jpg   자리마다 후보 최대 4장 (긴 변 800px 안팎의 축소본)
//   ops/mock-photos_261123_v0.1/credits.json        작가, 이용 조건, 원본 주소
//   ops/mock-photos_261123_v0.1/report.md           자리별로 받은 수
// 주의
//   시안용 임시 사진이다. 앱에는 수집(S1)으로 받은 실제 사진을 쓴다. 이 폴더는 .gitignore에 넣어 저장소에 올리지 않는다.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const VERSION = '261123 v0.1';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'ops', 'mock-photos_261123_v0.1');
mkdirSync(OUT, { recursive: true });

// 시험할 때만 쓰는 주소 바꾸기. 내 컴퓨터(127.0.0.1)로만 바꿀 수 있다.
const TEST = /^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.MOCK_TEST_BASE ?? '') ? process.env.MOCK_TEST_BASE : '';
const API = `${TEST || 'https://commons.wikimedia.org'}/w/api.php`;
const hostAllowed = (h) => h === 'commons.wikimedia.org' || h === 'upload.wikimedia.org' || (TEST !== '' && h === '127.0.0.1');
const UA = 'AtoA-demo-mockup-photos/0.1 (student capstone project; Node fetch)';
const PER_SLOT = 4;
const THUMB_W = 800;

// 자리. pinned는 이미 찾아 둔 파일, queries는 공용에서 검색할 말(앞의 것부터).
const SLOTS = [
  { key: 'gyeongpodae', label: '경포대', pinned: ['File:Gyeongpodae Pavilion Gangneung.JPG', 'File:Gyeongpodae Pavilion.JPG', 'File:Korea-Gangneung-Gyeongpodae-01.jpg'], queries: ['Gyeongpodae', '경포대'] },
  { key: 'hourglass', label: '모래시계공원', queries: ['Jeongdongjin hourglass', '정동진 모래시계', 'Jeongdongjin Sandglass', 'Jeongdongjin park'] },
  { key: 'gyeongpo-beach', label: '경포해변', queries: ['Gyeongpo Beach', '경포해변', '경포해수욕장'] },
  { key: 'gangmun', label: '강문해변 · 솟대다리', queries: ['Gangmun Beach', '강문해변', '강문 솟대다리', 'Gangmun Gangneung'] },
  { key: 'geumjin', label: '금진해변 · 금진항', queries: ['금진해변', '금진항', 'Geumjin Gangneung', 'Okgye Gangneung beach'] },
  { key: 'skybay', label: '스카이베이 경포', queries: ['Skybay Gyeongpo', '스카이베이 경포', 'Skybay Hotel Gangneung'] },
  { key: 'topsten', label: '탑스텐 호텔 · 금진온천', queries: ['Hotel Topsten Gangneung', '탑스텐 호텔', '금진온천', 'Gangneung hotel sea view'] },
  { key: 'spa', label: '온천 · 스파 (예시)', queries: ['노천탕', '온천 대한민국', 'Korean hot spring bath', 'jjimjilbang', 'onsen outdoor bath'] },
  { key: 'drive', label: '해안 드라이브', queries: ['헌화로', 'Heonhwa-ro', 'Gangwon coastal road sea', '동해안 해안도로'] },
  { key: 'class', label: '체험 · 클래스 (예시)', queries: ['커피 로스팅', 'coffee roasting hands', '도자기 체험', 'pottery class Korea', 'hand drip coffee Gangneung'] },
  { key: 'food-sundubu', label: '식당 예시 · 순두부', queries: ['초당순두부', 'Chodang sundubu', 'sundubu-jjigae'] },
  { key: 'food-hoe', label: '식당 예시 · 회 / 물회', queries: ['물회', 'mulhoe', '모둠회', 'hoe Korean raw fish dish'] },
  { key: 'food-hansik', label: '식당 예시 · 한식 상차림', queries: ['한정식', 'hanjeongsik', 'Korean table setting banchan'] },
  { key: 'food-makguksu', label: '식당 예시 · 막국수', queries: ['막국수', 'makguksu'] },
  { key: 'food-seafood', label: '식당 예시 · 생선구이 / 해산물', queries: ['생선구이', 'Korean grilled fish', '대게 요리', 'saengseon-gui'] },
  { key: 'food-kalguksu', label: '식당 예시 · 칼국수 / 옹심이', queries: ['감자옹심이', '장칼국수', 'kalguksu'] },
  { key: 'cafe-view', label: '카페 예시 · 바다 전망', queries: ['Anmok coffee street', '안목 커피거리', 'Gangneung cafe', 'cafe sea view Korea'] },
];

const SKIP_TITLE = /\b(map|logo|icon|diagram|flag|coat of arms|locator|sign|post office|station|plan|chart|stamp|poster|banner|panorama|pano)\b|지도|로고|표지판|우체국/i;
const FREE = /^(cc[ -]?(by|0)|cc0|public domain|pd\b|kogl|no restrictions|attribution)/i;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const strip = (html) => String(html ?? '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

async function getJson(params) {
  const url = `${API}?${new URLSearchParams({ format: 'json', formatversion: '2', ...params })}`;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(30_000) });
      if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
      if (!res.ok) return { error: `HTTP ${res.status}` };
      return await res.json();
    } catch (err) {
      if (attempt === 3) return { error: `${err?.name ?? 'Error'} (${err?.cause?.code ?? err?.message ?? 'unknown'})` };
      await sleep(attempt * 2000);
    }
  }
  return { error: 'unknown' };
}

const INFO = { prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: String(THUMB_W), iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl|UsageTerms|Credit|ImageDescription' };

function toCandidate(page, how) {
  const ii = page?.imageinfo?.[0];
  if (!ii || !page.title) return null;
  const meta = ii.extmetadata ?? {};
  const license = strip(meta.LicenseShortName?.value) || strip(meta.UsageTerms?.value);
  const w = ii.width ?? 0;
  const h = ii.height ?? 0;
  return {
    title: page.title,
    rank: page.index ?? 0,
    how,
    mime: ii.mime ?? '',
    w,
    h,
    thumb: ii.thumburl || ii.url,
    source: ii.descriptionurl ?? '',
    author: strip(meta.Artist?.value).slice(0, 120) || strip(meta.Credit?.value).slice(0, 120) || '(작가 표기 없음)',
    license,
    licenseUrl: strip(meta.LicenseUrl?.value),
    description: strip(meta.ImageDescription?.value).slice(0, 160),
  };
}

function usable(c) {
  if (!c) return '정보 없음';
  if (!/^image\/(jpeg|png)$/.test(c.mime)) return `형식 ${c.mime}`;
  if (c.w < 700 || c.h < 500) return `작음 ${c.w}×${c.h}`;
  const ratio = c.w / c.h;
  if (ratio < 0.7 || ratio > 2.0) return `비율 ${ratio.toFixed(2)}`;
  if (SKIP_TITLE.test(c.title)) return '제목 제외';
  if (!FREE.test(c.license)) return `이용 조건 확인 불가 (${c.license || '없음'})`;
  return '';
}

async function download(c, file) {
  let u;
  try {
    u = new URL(c.thumb);
  } catch {
    return '주소 오류';
  }
  if (!hostAllowed(u.hostname)) return `허용하지 않은 서버 ${u.hostname}`;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const res = await fetch(u, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(45_000) });
      if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
      if (!res.ok) return `HTTP ${res.status}`;
      if (!(res.headers.get('content-type') ?? '').startsWith('image/')) return '사진이 아님';
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 2000) return '빈 파일';
      writeFileSync(join(OUT, file), buf);
      c.bytes = buf.length;
      return '';
    } catch (err) {
      if (attempt === 3) return `${err?.name ?? 'Error'} (${err?.cause?.code ?? err?.message ?? 'unknown'})`;
      await sleep(attempt * 2500);
    }
  }
  return 'unknown';
}

const credits = [];
const lines = [`# 화면 시안용 임시 사진 · ${VERSION}`, '', `- 받은 때: ${new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 16).replace('T', ' ')} KST`, '- 출처: 위키미디어 공용. 사진별 작가와 이용 조건은 credits.json', '', '| 자리 | 받은 수 | 파일 |', '|---|---|---|'];
let firstError = '';

for (const slot of SLOTS) {
  const picked = [];
  const seen = new Set();
  const consider = (c) => {
    if (!c || seen.has(c.title) || picked.length >= PER_SLOT) return;
    seen.add(c.title);
    if (usable(c) === '') picked.push(c);
  };
  if (slot.pinned?.length) {
    const j = await getJson({ action: 'query', titles: slot.pinned.join('|'), ...INFO });
    if (j.error) firstError ||= j.error;
    const pages = j?.query?.pages ?? [];
    for (const title of slot.pinned) consider(toCandidate(pages.find((p) => p.title?.replace(/_/g, ' ') === title.replace(/_/g, ' ')), '지정'));
    await sleep(TEST ? 0 : 300);
  }
  for (const q of slot.queries) {
    if (picked.length >= PER_SLOT) break;
    const j = await getJson({ action: 'query', generator: 'search', gsrnamespace: '6', gsrlimit: '20', gsrsearch: `${q} filetype:bitmap`, ...INFO });
    if (j.error) firstError ||= j.error;
    const pages = (j?.query?.pages ?? []).slice().sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
    for (const p of pages) consider(toCandidate(p, `검색: ${q}`));
    await sleep(TEST ? 0 : 300);
  }
  const files = [];
  let n = 0;
  for (const c of picked) {
    n += 1;
    const ext = c.mime === 'image/png' ? 'png' : 'jpg';
    const file = `${slot.key}_${n}.${ext}`;
    const why = await download(c, file);
    if (why) {
      console.log(`  · ${slot.label}: ${c.title} 받지 못함 (${why})`);
      n -= 1;
      continue;
    }
    files.push(file);
    credits.push({ slot: slot.key, label: slot.label, file, title: c.title, author: c.author, license: c.license, licenseUrl: c.licenseUrl, source: c.source, how: c.how, original: `${c.w}×${c.h}`, bytes: c.bytes, description: c.description });
    await sleep(TEST ? 0 : 250);
  }
  console.log(`${slot.label}: ${files.length}장`);
  lines.push(`| ${slot.label} | ${files.length} | ${files.join(', ') || '없음'} |`);
}

writeFileSync(join(OUT, 'credits.json'), `${JSON.stringify({ version: VERSION, source: 'Wikimedia Commons', note: '화면 시안용 임시 사진. 작가와 이용 조건을 지켜 쓴다.', photos: credits }, null, 1)}\n`);
if (firstError) lines.push('', `- 연결 문제: ${firstError}`);
lines.push('', `- 합계 ${credits.length}장, ${(credits.reduce((a, c) => a + (c.bytes ?? 0), 0) / 1048576).toFixed(1)}MB`);
writeFileSync(join(OUT, 'report.md'), `${lines.join('\n')}\n`);
console.log(`합계 ${credits.length}장 → ops/mock-photos_261123_v0.1/`);
if (!credits.length) {
  console.log(`한 장도 받지 못했습니다${firstError ? ` (${firstError})` : ''}.`);
  process.exit(1);
}
