// AtoA 시연 데모 · Cloudflare Workers 진입점 · 261129 v2.7 (v2.6과 같음)
// 대표 배포(Workers, atoa-demo.atoa-expo.workers.dev)용. 팀원의 Pages Functions(functions/api/[[path]].js)와 같은 일을 한다.
//   /api/... → server/core.js 가 키(env)를 붙여 카카오 · 공공데이터포털에 대신 요청
//   그 밖   → dist/ 정적 파일 (wrangler.jsonc 의 assets)
// 키는 Cloudflare 대시보드 > Workers > atoa-demo > Settings > Variables and Secrets 에 넣는다 (KAKAO_REST_KEY, DATA_SERVICE_KEY: 비밀).
import { handle } from '../server/core.js';

export default {
  async fetch(request, env) {
    const u = new URL(request.url);
    if (u.pathname.startsWith('/api/')) return handle(request, env);
    return env.ASSETS.fetch(request);
  },
};
