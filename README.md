# AtoA — 여행을 떠올린 순간부터 돌아오는 그 순간까지

채팅방 하나에서 여행의 전 과정(계획 → 여행 중 → 정산·공유)을 함께 정하는 그룹 여행 서비스 **AtoA**의 시연 앱 소스코드 공개 저장소입니다.

- 과목: 대구가톨릭대학교 소프트웨어창의설계1 (캡스톤디자인), 2026학년도 2학기
- 팀: 이김조 — 이주용(팀장), 김민재, 조민서 · 지도교수 서동만 · 멘토 ㈜투엔 조준우 대표
- 최종판: **v2.7** (2026-12-01 캡스톤 디자인 엑스포 시연본) → 폴더 `app`
- 시연 주소: https://atoa-demo.atoa-expo.workers.dev (휴대폰·태블릿 브라우저, 세로 화면)
- README: 2026-12-13 · v1.0
- 이 저장소에는 소스코드와 문서만 있습니다. 수집 데이터와 사진은 각 기관의 이용 조건에 따라 넣지 않았습니다 (5장 참고)

---

## 1. 결과 화면

<table>
<tr>
<td align="center"><img src="screenshots/01_홈.jpg" width="220"><br>홈 · 여행 도구 · 지금 떠날 이유</td>
<td align="center"><img src="screenshots/02_여행방.jpg" width="220"><br>여행방 · 여행현황 띠</td>
<td align="center"><img src="screenshots/03_여행도구.jpg" width="220"><br>채팅방 안 여행 도구</td>
</tr>
<tr>
<td align="center"><img src="screenshots/04_날짜조율_가능한날입력.jpg" width="220"><br>날짜조율 · 4단계 응답</td>
<td align="center"><img src="screenshots/05_여행지_테마고르기.jpg" width="220"><br>여행지 · 테마 고르기</td>
<td align="center"><img src="screenshots/06_여행지_추천.jpg" width="220"><br>여행지 추천 · 일행 이동시간</td>
</tr>
<tr>
<td align="center"><img src="screenshots/07_취향고르기.jpg" width="220"><br>액티비티 취향 고르기</td>
<td align="center"><img src="screenshots/08_맛집.jpg" width="220"><br>맛집 · 담은 일정 근처</td>
<td align="center"><img src="screenshots/09_맛집지도.jpg" width="220"><br>맛집 지도</td>
</tr>
<tr>
<td align="center"><img src="screenshots/10_여행현황.jpg" width="220"><br>여행현황 · 결정 누적</td>
<td align="center"><img src="screenshots/11_AI동선_기준.jpg" width="220"><br>AI 동선 · 기준 고르기</td>
<td align="center"><img src="screenshots/12_AI동선_추천안.jpg" width="220"><br>AI 동선 · 추천안 3개</td>
</tr>
<tr>
<td align="center"><img src="screenshots/13_동선편집_가이드.jpg" width="220"><br>동선 편집 · AI 가이드</td>
<td align="center"><img src="screenshots/14_교통.jpg" width="220"><br>교통 · 집결지 · 편 추천</td>
<td align="center"><img src="screenshots/15_여행중.jpg" width="220"><br>여행 중 · 비 예보 알림</td>
</tr>
<tr>
<td align="center"><img src="screenshots/16_비예보_대안.jpg" width="220"><br>비 예보 · 실내 대안</td>
<td align="center"><img src="screenshots/17_정산.jpg" width="220"><br>여행방 정산</td>
<td align="center"><img src="screenshots/18_커뮤니티.jpg" width="220"><br>커뮤니티 · 코스 공유</td>
</tr>
</table>

- 캡처 조건: v2.7을 빌드해 `?api=off`(외부 API 없이 예시 값)로 실행, 390×844 화면

## 2. 구현 기능 (v2.7)

1. 여행방(채팅) 중심 구조
   - 가. 여행방 안의 `+` 여행 도구로 날짜·여행지·교통·액티비티·맛집·정산을 엶
   - 나. 여행방 위 **여행현황** 띠에 정해진 것(날짜·여행지·숙소·담은 곳·공동 계획)이 쌓임
2. 날짜조율
   - 가. 선호·가능·비선호·불가능 4단계 응답, 응답 마감(기본 24시간)
   - 나. 추천 순서: 빠지는 사람이 적은 날 → 점수(선호 4·가능 3·비선호 2·불가능 0) 합 → 투표
3. 여행지 추천
   - 가. 테마 → 세부 취향 카드로 여행방마다 취향 수집
   - 나. 일행 출발지 기준 이동시간을 함께 보여 주는 추천, 후보함·투표
4. 액티비티·맛집 탐색
   - 가. 취향 고르기, 담은 일정 근처 맛집, 지도 반경 보기
   - 나. 강릉·경북(봉화·영양·청송) 실제 관광지·식당 데이터
5. AI 동선 만들기
   - 가. 추천안 3개: 첫째는 균형 추천, 둘째·셋째는 이동시간·가성비 비중을 골라 만듦
   - 나. 편집 중 브레이크타임 충돌 등을 알리고 넣을 자리를 제안하는 가이드
   - 다. "이 동선으로 계획하기"를 누르면 공동 계획으로 확정되어 여행현황에 반영
6. 교통
   - 가. 열차 시간표 기반 편 추천, 일행별 출발지와 집결지·집결 시각
   - 나. 자차 동승
7. 여행 중
   - 가. 지도 위 오늘 동선, 지금·다음 일정
   - 나. 기상청 예보로 실외 일정에 비가 걸리면 알림 → 실내 대안으로 바꾸기
8. 정산·커뮤니티
   - 가. 여행방 정산(보낼 돈·받을 돈), 지출 내역
   - 나. 지자체·팀·사용자 코스 공유, 코스를 우리 여행방 조건으로 가져오기

## 3. 개발 과정 (앱 판 이력)

개발할 때는 판마다 폴더(`app_<YYMMDD>_v<판>`)를 따로 남겼습니다. 이전 판 폴더에는 수집 데이터가 함께 들어 있어 이 공개 저장소에는 최종판만 넣었고, 판별 변경 내용은 `docs/`의 개발 기록에서 볼 수 있습니다.

| 날짜 | 판 | 바뀐 것 | 기록 |
|---|---|---|---|
| 11/22~23 | – | 요구사항 정의, 데이터 수집 계획, 아키텍처, 관광 데이터 자동 수집(S0·S1) 시작 | `docs/01`~`06` |
| 11/24 | v0.1 | 화면 시안 01~25를 눌러 움직이는 프론트로 구현 | `docs/08_프론트개발_기록_261124_v0.1` |
| 11/24 | v0.2~v0.3 | 홈·날짜조율 추가, 취향 칩 | `docs/08_…v0.2`~`v0.3` |
| 11/25 | v0.4~v1.1 | 채팅 목록, AI 동선 흐름, 날짜 응답 4단계, 모아 보기, 공동 계획 저장 | `docs/08_…v0.4`~`v1.1` |
| 11/27 | v1.2 | 친구 탭·프로필·정산 | `docs/08_…261127_v1.2` |
| 11/29 | v1.3~v1.5 | 강릉·BYC 실제 데이터, 커뮤니티, 교통 통합 | `docs/12`~`14` |
| 11/29 | v2.0 | 디자인 기준 판으로 다시 구성 | `docs/15` |
| 11/29 | v2.1~v2.5 | 실제 데이터, 정산, 앱 댓글 반영, 교통, 커뮤니티 | `docs/16`~`20` |
| 11/29 | v2.6 | 카카오·기상청·천문연 API 연결, PWA, Cloudflare 배포 | `docs/21_API연결…` |
| 11/29~12/01 | v2.7 | 여행지 추천, 엑스포 전 수정(기기별 화면 비율, 사진 용량, 추천안 색) | `docs/23` |

## 4. 저장소 구성

| 위치 | 내용 |
|---|---|
| `app/` | **최종 앱 v2.7** (React 18 + TypeScript + Vite) |
| `app/src/screens/` | 화면 (홈, 채팅, 날짜조율, 여행지, 맛집, AI 동선, 교통, 정산, 커뮤니티 등) |
| `app/src/datecoord/` | 날짜조율 추천 계산과 테스트 |
| `app/src/state/` | 화면 사이에 이어지는 상태(결정 누적) |
| `app/server/`, `app/worker/` | 외부 API 중계 (Cloudflare Workers) |
| `app/src/data/gen/` | 가공 데이터 자리 (공개 저장소에는 비어 있음, 안의 README에 만드는 방법) |
| `scripts/` | 관광·교통 데이터 수집 스크립트 |
| `ops/data-build/` | 수집 결과를 앱 데이터로 가공하는 Python 스크립트 |
| `ops/workflows-reference/` | 개발 때 쓴 GitHub Actions 정기 수집 설정 (참고용, 이 저장소에서는 실행되지 않음) |
| `docs/` | 요구사항, 수집 계획, 아키텍처, 화면 시안 기록, 구현 명세, 판별 개발 기록 |
| `screenshots/` | 이 README의 결과 화면 |

## 5. 실행 방법

1. 준비: Node.js 20 이상
2. 데이터: 공개 저장소에는 수집 데이터가 없으므로, `app/src/data/gen/README.md`의 순서대로 각자 발급한 키로 수집·가공한 뒤 실행
3. 명령 (`app` 폴더에서)
   ```
   npm install
   npm test         # 날짜조율·시간·거리 계산 테스트 (75개)
   npm run dev      # 개발 서버 (가공 데이터가 있어야 화면이 뜸)
   npm run build    # 배포 파일 만들기
   ```
4. API 키
   - 가. `.env.example`을 `.env`로 복사해 값을 넣음 (`KAKAO_REST_KEY`, `DATA_SERVICE_KEY`, `VITE_KAKAO_JS_KEY`)
   - 나. 키가 없어도 앱은 동작함. 지도는 내장 지도로, 날씨·길찾기는 예시 값으로 대체 (`?api=off`)
   - 다. 저장소에는 키를 넣지 않음. `.env`는 `.gitignore`로 제외
5. 완성된 화면은 시연 주소와 1장의 결과 화면에서 볼 수 있음

## 6. 기술 스택

| 구분 | 사용 기술 |
|---|---|
| 화면 | React 18, TypeScript, Vite, MapLibre GL, 카카오맵 JavaScript SDK, PWA |
| API 중계·배포 | Cloudflare Workers (정적 자산 + `/api` 중계) |
| 데이터 수집 | Node.js 스크립트 + GitHub Actions 정기 실행 |
| 데이터 가공 | Python (장소 매칭, 사진, 지도 타일, 코스 프리셋) |
| 테스트 | Vitest |

## 7. 데이터 출처

- 한국관광공사 TourAPI: 관광지·식당·축제 정보와 사진 (공공누리 유형별 조건 준수)
- 국토교통부 TAGO(공공데이터포털): 열차·고속버스·시외버스 시간표
- 카카오: 지도, 길찾기 · 기상청: 단기·중기예보 · 한국천문연구원: 공휴일
- OpenStreetMap: 내장 지도 (© OpenStreetMap 기여자, ODbL)
- 수집 데이터는 연구·시연 목적으로 사용했고, 이 공개 저장소에는 다시 배포하지 않음. 사업화 단계에서 제휴·이용 허가를 받을 예정
- 결과 화면 속 장소 사진: 한국관광공사(공공누리), Wikimedia Commons 등 각 출처의 이용 조건에 따름
- 글꼴: Wanted Sans (SIL Open Font License 1.1)

## 8. 변경 이력

| 버전 | 날짜 | 내용 |
|---|---|---|
| v1.0 | 2026-12-13 | 소스코드 공개 저장소로 처음 만듦. 최종판 v2.7 소스, 수집·가공 스크립트, 문서, 결과 화면. 수집 데이터·사진 제외 |
