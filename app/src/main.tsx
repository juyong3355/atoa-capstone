// AtoA 시연 데모 · 시작점 · 261124 v0.1
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/canvas.css';
import './styles/app.css';
import './styles/design.css'; // v2.0: 디자인 기준 판의 덮어쓰기 (맨 뒤에 불러옴)
import { App } from './App';

// 시안의 단위 u: 폭 390 = 1. 폰은 폭에 맞추고, 태블릿에서는 1.35까지만 키워 가운데에 둠 (태블릿 배치는 다음 단계)
function fitUnit() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  // 앱 댓글 11/30: 화면이 폰보다 가로로 넓으면(데스크톱 · 미리보기 창) 높이에도 맞춰 폰 비율 20:9(390:867)로 줄임 (11/30 대표: 실제 스마트폰 20:9) → 위아래가 잘리지 않게
  const wide = w / h > 0.6;
  // 12/01 대표: 태블릿(Tab S8+ 16:10) 세로에서 20:9 폰 틀이 좁고 길어 보임 → 세로 태블릿이면 화면 폭을 꽉 채움.
  // 크기는 폭 약 460 · 높이 약 760 단위가 들어가게 (폰 구성 유지, 옆으로 조금 넓어짐). 가로 태블릿 · 데스크톱은 그대로 폰 틀
  // 12/01 대표: 태블릿 · 노트북에만 이 태블릿 비율을 쓰고, QR로 들어온 스마트폰은 폰 비율 그대로(폭에 맞춤).
  // 노트북 · 가로 태블릿은 화면이 가로로 길어 꽉 채우면 늘어나 보이므로, 세로 태블릿 비율(800:1232) 틀을 높이에 맞춰 가운데에 둠
  const big = Math.min(w, h) >= 600;
  const fw = big ? (h > w ? w : Math.min(w, Math.round(h * (800 / 1232)))) : 0;
  document.documentElement.classList.toggle('tabfill', big);
  if (big) document.documentElement.style.setProperty('--app-w', `${fw}px`);
  const v = big ? Math.min(fw / 460, h / 760) : wide ? Math.min(1.35, w / 390, h / 867) : Math.min(1.35, Math.max(0.85, w / 390));
  document.documentElement.style.setProperty('--app-u', v.toFixed(4));
}
fitUnit();
// 12/01: AI 동선 로딩 배경 사진을 앱 시작 때 미리 받아 둠 (첫 사진이 늦게 깔리던 문제)
// (Plan.tsx 를 여기서 import 하면 CSS 순서가 바뀌므로 목록만 따로 둠 — Plan.tsx SLIDES 와 같게 유지)
const LOAD_PHOTOS: HTMLImageElement[] = [];
window.setTimeout(() => { for (let i = 1; i <= 6; i++) { const im = new Image(); im.src = `./photo/load/bg${i}.jpg`; LOAD_PHOTOS.push(im); } }, 600);
window.addEventListener('resize', fitUnit);

// v1.2: 빌드한 앱(배포 · npm start)에서만 서비스 워커를 켬 → 홈 화면 설치 · 인터넷 끊겨도 열림
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
