// AtoA 시연 데모 · 지도 위에 겹친 것(위 알림, 아래 시트 · 카드)을 피해 동선이 보이게 여백을 잼 · 261124 v0.1
import { useLayoutEffect, useState, type RefObject } from 'react';
import type { Pad } from './MapView';

const unit = () => {
  const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--app-u'));
  return Number.isFinite(v) && v > 0 ? v : 1;
};

// box: 지도 영역, top: 위에 겹친 것, bottom: 아래에 겹친 것. 돌려주는 값은 시안 단위(u)
export function useOverlayPad(box: RefObject<HTMLElement>, top: RefObject<HTMLElement>, bottom: RefObject<HTMLElement>, side = 40, gap = 14): Pad | null {
  const [pad, setPad] = useState<Pad | null>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const b = box.current?.getBoundingClientRect();
      if (!b) return;
      const u = unit();
      const t = top.current ? top.current.getBoundingClientRect().bottom - b.top : 0;
      const btm = bottom.current ? b.bottom - bottom.current.getBoundingClientRect().top : 0;
      const next = { top: Math.round(t / u + gap), bottom: Math.round(btm / u + gap), left: side, right: side };
      setPad((p) => (p && p.top === next.top && p.bottom === next.bottom ? p : next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    [box, top, bottom].forEach((r) => r.current && ro.observe(r.current));
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [box, top, bottom, side, gap]);
  return pad;
}
