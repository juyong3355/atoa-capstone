# AtoA 시연 데모 앱 · v2.6 (API 연결) 구현 기록

- 작성일: 2026-11-29 · 문서 버전 v0.2 (v0.1 + 7장 배포 결과)
- 앱 폴더: `12_시연데모_개발_261122_v0.1/app_261129_v2.6`
- 기준: v2.5(커뮤니티) 위에 팀원 전달본 `AtoA_API연동_전달_261129_v1.0.zip`(v2.3 기준 변경 28개 파일)을 합침
- 시험: 타입 검사 통과 · 단위 시험 66/66 통과 · 빌드 통과 · 키 없는 상태 화면 오류 0건

## 1. 합친 것

| 구분 | 파일 | 내용 |
|---|---|---|
| API 중계 | `server/core.js` | 카카오(장소 · 자동차 · 도보 · 대중교통 길찾기), 기상청(단기 · 중기예보), 천문연 특일, 관광공사. 키는 env에서만 읽음 |
| 로컬 서버 | `server/dev.js` | `npm run api`(8788), `npm start`(빌드 + API 한 번에, 같은 와이파이 태블릿 시험), `npm run apitest`(API 한 번씩 호출) |
| 화면 쪽 | `src/api/live.ts` | `/api/...` 호출 · 캐시 · 실패하면 원래 문구. `?api=off`면 호출 안 함 |
| 지도 | `src/map/kakaoSdk.ts`, `KakaoMapView.tsx`, `MapView.tsx` | JS 키가 있고 도메인이 등록돼 있으면 카카오 지도, 아니면 기존 MapLibre |
| 화면 반영 | `Group.tsx`(구간 이동 실제 시간), `Plan.tsx`(날씨), `Results.tsx`(길 선), `Trip.tsx`(실시간 날씨), `datecoord/ui.tsx`(공휴일) | |
| PWA | `public/sw.js`, `manifest.webmanifest`, `icons/*`, `main.tsx` | 홈 화면에 추가 · 인터넷 끊겨도 화면 열림. 캐시 이름 `atoa-v2.6` |

## 2. v2.6에서 고친 것 (팀원 전달본과 다른 점)

1. **배포 대상을 대표 계정 Cloudflare Workers로**: `worker/index.js`(`/api/*` → `handle`, 나머지 → `env.ASSETS`) + `wrangler.jsonc`(이름 `atoa-demo`, `dist/` 정적 파일, SPA 처리) 추가. `functions/api/[[path]].js`는 Pages로 올릴 때만 쓰도록 남김.
2. **Netlify 파일 제외**: `netlify.toml`, `netlify/functions/api.mjs`, `README_v1.2.txt` 뺌 (대표가 Cloudflare로 일괄 관리).
3. **점(dots)이 있는 지도는 내장 지도로**: 팀원판 KakaoMapView가 dots를 그리지 않아, 점이 있으면 MapLibre로 그리도록 MapView에서 분기.
4. **커뮤니티 코스 공동 계획에도 실제 길찾기**: 다른 사람 동선을 가져와 계획한 방(CourseGroup)의 구간 이동도 카카오 자동차 길찾기 값으로 표시.
5. `index.html` 충돌 해결(v2.5 제목 + PWA 태그), `package.json` v2.6.0 + `npm run deploy` 추가, `.gitignore`에 `.dev.vars`, `.wrangler/` 추가.
6. **키 점검**: 소스 · 빌드 결과물 전체에서 키 값 없음 확인. `.env.example`은 이름만.

## 3. 대표가 할 일 (배포 순서)

1. **키 발급 (대표 계정)**
   - 카카오 디벨로퍼스: REST API 키, JavaScript 키. 카카오맵 API 사용 설정 켜기. JavaScript SDK 도메인에 배포 주소(예: `https://atoa-demo.<계정>.workers.dev`)와 `http://localhost:5173`, `http://localhost:8788` 등록.
   - 공공데이터포털 활용신청: 기상청 단기예보 · 중기예보, 한국천문연구원 특일 정보, 한국관광공사 국문 관광정보. 일반 인증키(Decoding) 1개로 모두 사용.
2. **로컬 시험**: 앱 폴더에서 `.env.example`을 `.env`로 복사해 키 3개 입력 → `npm install` → `npm run apitest`(모두 OK 확인) → `npm start` → 태블릿에서 `http://<PC IP>:8788`.
3. **배포**: `npx wrangler login` → `npx wrangler secret put KAKAO_REST_KEY`, `npx wrangler secret put DATA_SERVICE_KEY` → `VITE_KAKAO_JS_KEY`는 빌드 때 들어가므로 `.env`에 둔 채 `npm run deploy`.
4. **확인**: 배포 주소에서 `/api/status` → `{"kakao":true,"data":true}`. 일정표 구간 이동이 "자가용 N분 · N km"로 바뀌는지, 지도가 카카오로 뜨는지.

## 4. 현장 대비

- 인터넷이 나쁘면 주소 뒤에 `?api=off` → API 호출 없이 v2.5와 같은 화면(시연 데이터 · 추정 문구).
- 아티팩트 판은 `/api`가 없어 자동으로 추정 문구 · MapLibre 지도로 표시됨 (정상 동작).
- 대중교통 길찾기는 하루 무료 호출 한도가 있으니 리허설 때 과다 호출 주의.

## 5. 남은 것

- 카카오 지도에는 점(dots) 표시가 아직 없음 → v2.6에서 점이 있는 지도는 키가 있어도 내장 지도(MapLibre)로 그리게 처리. 카카오 지도로 바꾸려면 KakaoMapView에 CustomOverlay로 점 추가 필요.
- `/api/nearby`(관광공사 위치기반)는 중계만 있고 화면 미사용.

## 6. 참고

- 연결 폴더는 삭제 권한이 없어 `app_261129_v2.6/dist/assets/`에 이전 빌드 js(`index-Du8z_e5W.js`)가 남아 있음. 실제 쓰는 파일은 `index.html`이 가리키는 `index-Bicf7hM1.js`. 배포는 `npm run deploy`가 새로 빌드하므로 영향 없음.

## 7. 배포 결과 (2026-11-29 20:30, v0.2 추가)

- 주소: https://atoa-demo.atoa-expo.workers.dev · `version.txt` = `app_261129_v2.6 · 6d2c55a`
- 원인 정리: Workers에 GitHub 저장소가 연결돼 있지 않아 푸시해도 배포가 안 되고 v1.2(11-28 수동 배포)에 멈춰 있었음 → Settings > Builds에서 `juyong3355/atoa-demo`(main) 연결
- 저장소 변경: `wrangler.jsonc` v0.2(`main` = `app_261129_v2.6/worker/index.js`, ASSETS 바인딩, `/api/*` worker 먼저), `scripts/deploy-build_261129_v0.1.mjs`의 `APP_DIR` = `app_261129_v2.6`, `.gitignore`에 `app_*/tmp/` (커밋 a78f138, 6d2c55a)
- 키 위치 (값은 Cloudflare에만)
  - 빌드 변수: `VITE_KAKAO_JS_KEY`, `NODE_VERSION`=22
  - 실행용 Secret(Settings > Runtime variables and secrets): `KAKAO_REST_KEY`, `DATA_SERVICE_KEY` — 빌드 변수 칸에 넣으면 실행 중 서버가 못 읽음(처음에 `/api/status` false였던 이유)
- 카카오디벨로퍼스: JavaScript SDK 도메인 3개 등록(배포 주소, localhost:5173, localhost:8788). REST 키 호출 허용 IP는 비워 둠
- 공공데이터포털: 기상청 단기예보 · 중기예보, 천문연 특일 정보 활용신청 → 자동승인(만료 2028-11-29). 관광공사 국문 관광정보는 기존 승인
- 확인한 API (모두 200 · 실제 값): status(kakao·data true), 자동차 길찾기, 도보, 대중교통, 단기예보, 중기예보, 공휴일(2027), 관광공사 장소정보
- 앱 화면: 여행현황 지도가 카카오 지도로, 구간 이동이 "자가용 16분 · 7.2km"처럼 실제 길찾기 값으로 표시됨
- 할 일(엑스포 후): 대화에 노출된 카카오 REST 키 재발급 → Cloudflare Secret · GitHub 시크릿 교체
