// (v2.6: 대표 배포는 Workers — worker/index.js 가 같은 일을 함. 이 파일은 Pages로 올릴 때만 쓰임)
// Cloudflare Pages Functions: 이 사이트의 /api/... 요청을 받아 키를 붙여 카카오·공공데이터포털에 대신 요청한다.
// 키는 Cloudflare 대시보드 > 이 Pages 프로젝트 > Settings > Variables and Secrets 에 넣는다.
//   KAKAO_REST_KEY   카카오 REST API 키
//   DATA_SERVICE_KEY 공공데이터포털 일반 인증키(Decoding) - 기상청 단기예보, 관광공사 정보
import { handle } from '../../server/core.js';

export const onRequest = (context) => handle(context.request, context.env);
