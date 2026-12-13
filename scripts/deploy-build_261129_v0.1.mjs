#!/usr/bin/env node
// AtoA 시연 데모 · 배포 빌드 · 261129 v0.1
// 근거: ops/프롬프트_통합준비_261129_v0.2.md C.3 · C.4
//
// Cloudflare Workers Builds의 Build command로 쓴다:  node scripts/deploy-build_261129_v0.1.mjs
// 하는 일: APP_DIR의 앱을 npm ci → npm run build 하고, 그 dist/를 저장소 루트의 deploy/dist/로 옮긴다
//         wrangler.jsonc의 assets.directory가 ./deploy/dist 를 가리킨다
// 다음 판(v1.3~)을 내보낼 때는 아래 APP_DIR 한 줄만 바꾼다
//
// 키: 카카오 JavaScript 키(VITE_KAKAO_JS_KEY)는 Vite가 빌드할 때 넣는다.
//     Cloudflare의 Settings > Build > Build variables and secrets 에 둔다 (런타임 변수가 아니다)
//     그 밖의 키는 여기서 쓰지 않는다
//     (v2.6~) KAKAO_REST_KEY · DATA_SERVICE_KEY 는 런타임 비밀값: Settings > Variables and Secrets (API 중계 worker가 읽음)

import { execSync } from 'node:child_process';
import { cpSync, existsSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP_DIR = 'app_261129_v2.7'; // ← 내보낼 앱 폴더. 이 한 곳만 바꾼다 (261129: v1.2 → v2.6 → v2.7)

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const app = join(ROOT, APP_DIR);
const out = join(ROOT, 'deploy', 'dist');
if (!existsSync(join(app, 'package.json'))) { console.error(`앱 폴더가 없습니다: ${APP_DIR}`); process.exit(1); }

const run = (cmd) => { console.log(`> ${cmd}  (${APP_DIR})`); execSync(cmd, { cwd: app, stdio: 'inherit', env: process.env }); };
run('npm ci');
run('npm test');
run('npm run build');

rmSync(out, { recursive: true, force: true });
mkdirSync(dirname(out), { recursive: true });
cpSync(join(app, 'dist'), out, { recursive: true });
// 어느 판이 나갔는지 주소/version.txt 로 볼 수 있게 한다
const sha = (process.env.WORKERS_CI_COMMIT_SHA ?? '').slice(0, 7);
writeFileSync(join(out, 'version.txt'), `${APP_DIR}${sha ? ` · ${sha}` : ''} · ${new Date().toISOString()}\n`);
console.log(`배포할 파일: deploy/dist (${APP_DIR})`);
