// AtoA 시연 데모 · 카카오 지도 SDK 불러오기 · 261128 v1.2
// JavaScript 키는 빌드할 때 VITE_KAKAO_JS_KEY 로 넣는다 (로컬 .env, Cloudflare Pages 환경 변수).
// 이 키는 화면 코드에 들어가는 공개용 키라 숨길 필요는 없지만, 카카오 앱에 등록한 도메인에서만 동작한다.
// 키가 없거나, ?api=off 이거나, 도메인 미등록 · 인터넷 끊김으로 불러오지 못하면 false → 내장 지도(MapLibre)로 그림.
import { useEffect, useState } from 'react';

declare global { interface Window { kakao?: any } }

const KEY = (import.meta.env.VITE_KAKAO_JS_KEY as string | undefined) || '';
const OFF = typeof location !== 'undefined' && /[?&]api=off\b/.test(location.search);

let p: Promise<boolean> | null = null;
export function loadKakao(): Promise<boolean> {
  if (!KEY || OFF || typeof document === 'undefined') return Promise.resolve(false);
  if (!p) {
    p = new Promise<boolean>((res) => {
      const done = (ok: boolean) => { clearTimeout(t); res(ok); };
      const t = setTimeout(() => res(false), 7000);
      const s = document.createElement('script');
      s.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(KEY)}&autoload=false`;
      s.async = true;
      s.onload = () => {
        try { window.kakao!.maps.load(() => done(true)); } catch { done(false); }
      };
      s.onerror = () => done(false);
      document.head.appendChild(s);
    });
  }
  return p;
}

/** null: 확인 중, true: 카카오 지도, false: 내장 지도 */
export function useKakaoReady(): boolean | null {
  const [ok, setOk] = useState<boolean | null>(KEY && !OFF ? (window.kakao?.maps?.LatLng ? true : null) : false);
  useEffect(() => {
    if (ok !== null) return;
    let alive = true;
    loadKakao().then((v) => alive && setOk(v));
    return () => { alive = false; };
  }, [ok]);
  return ok;
}
