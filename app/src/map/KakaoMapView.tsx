// AtoA 시연 데모 · 카카오 지도 · 261128 v1.2
// MapView(내장 지도)와 같은 props를 받는다. 위치 표시(사진 원 · 번호)는 같은 HTML을 카카오 CustomOverlay 위에 올림.
// 권역 이름 글자는 카카오 지도에 지명이 있어 따로 올리지 않음.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { LL, LineSpec, MarkerSpec, Pad } from './MapView';

const unit = () => {
  const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--app-u'));
  return Number.isFinite(v) && v > 0 ? v : 1;
};
// MapLibre zoom → 카카오 level (대략 level = 19 - zoom). maxZoom 15 → 가장 가까이 level 4
const minLevelOf = (maxZoom: number) => Math.max(1, Math.round(19 - maxZoom));

export function KakaoMapView({ className, style, fit, fitKey, pad = { top: 24, bottom: 24, left: 24, right: 24 }, maxZoom = 15, markers = [], lines = [],
  circle, interactive = true, children }: {
  className?: string; style?: CSSProperties; fit: LL[]; fitKey?: string; pad?: Pad; maxZoom?: number; markers?: MarkerSpec[]; lines?: LineSpec[];
  circle?: { c: LL; km: number } | null; interactive?: boolean; children?: ReactNode; label?: { left?: number; right?: number; bottom?: number; top?: number };
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const shapes = useRef<any[]>([]);
  const els = useRef(new Map<string, { o: any; el: HTMLDivElement }>());
  const [loaded, setLoaded] = useState(false);
  const [, force] = useState(0);
  const fitRef = useRef({ fit, pad, maxZoom });
  fitRef.current = { fit, pad, maxZoom };
  const K = window.kakao!.maps;

  const doFit = () => {
    const m = map.current; if (!m) return;
    const { fit: f, pad: p, maxZoom: mz } = fitRef.current;
    if (!f.length) return;
    const u = unit();
    const b = new K.LatLngBounds();
    f.forEach(([x, y]) => b.extend(new K.LatLng(y, x)));
    m.setBounds(b, p.top * u, p.right * u, p.bottom * u, p.left * u);
    const min = minLevelOf(mz);
    if (m.getLevel() < min) m.setLevel(min);
  };

  // 지도 만들기 (한 번)
  useEffect(() => {
    if (!box.current) return;
    const f = fitRef.current.fit[0] || [128.9, 37.75];
    const m = new K.Map(box.current, { center: new K.LatLng(f[1], f[0]), level: 8 });
    m.setDraggable(interactive);
    m.setZoomable(interactive);
    map.current = m;
    doFit();
    setLoaded(true);
    // 크기가 바뀌면(시트 열림 · 화면 회전) 다시 맞춤
    const ro = new ResizeObserver(() => { m.relayout(); doFit(); });
    ro.observe(box.current);
    return () => {
      ro.disconnect();
      els.current.forEach(({ o }) => o.setMap(null));
      els.current.clear();
      shapes.current.forEach((s) => s.setMap(null));
      shapes.current = [];
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 선 · 원
  useEffect(() => {
    const m = map.current;
    if (!m || !loaded) return;
    shapes.current.forEach((s) => s.setMap(null));
    const u = unit();
    shapes.current = lines.filter((l) => l.coords.length > 1).map((l) => new K.Polyline({
      map: m, path: l.coords.map(([x, y]) => new K.LatLng(y, x)),
      strokeWeight: (l.width ?? 3.2) * u, strokeColor: l.color, strokeOpacity: l.opacity ?? 1, strokeStyle: 'solid',
    }));
    if (circle) shapes.current.push(new K.Circle({
      map: m, center: new K.LatLng(circle.c[1], circle.c[0]), radius: circle.km * 1000,
      strokeWeight: 1, strokeColor: '#1470B8', strokeOpacity: 1, fillColor: '#1470B8', fillOpacity: 0.14,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, lines, circle]);

  // 보이는 범위 다시 맞추기
  useEffect(() => {
    if (loaded) doFit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, fitKey]);

  // 위치 표시 (HTML 오버레이)
  useEffect(() => {
    const m = map.current;
    if (!m || !loaded) return;
    const have = els.current;
    const ids = new Set(markers.map((k) => k.id));
    for (const [id, v] of have) if (!ids.has(id)) { v.o.setMap(null); have.delete(id); }
    let added = false;
    const u = unit();
    for (const k of markers) {
      const pos = new K.LatLng(k.ll[1], k.ll[0]);
      let v = have.get(k.id);
      if (!v) {
        const el = document.createElement('div');
        el.className = 'mk';
        // 가운데 맞춤은 CSS로 (카카오의 xAnchor는 내용이 그려지기 전 크기 0으로 계산돼 핀이 오른쪽 아래로 밀림)
        v = { o: new K.CustomOverlay({ map: m, position: pos, content: el, xAnchor: 0, yAnchor: 0, clickable: true, zIndex: k.z ?? 1 }), el };
        have.set(k.id, v);
        added = true;
      } else { v.o.setPosition(pos); v.o.setZIndex(k.z ?? 1); }
      v.el.style.transform = 'translate(-50%, -50%)' + (k.offset ? ` translate(${k.offset[0] * u}px, ${k.offset[1] * u}px)` : '');
      v.el.onclick = k.onClick ? (e) => { e.stopPropagation(); k.onClick?.(); } : null;
      v.el.style.cursor = k.onClick ? 'pointer' : 'default';
    }
    if (added) force((x) => x + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, markers]);

  return (
    <div className={'map ' + (className || '')} style={style}>
      <div ref={box} className="mlbox" aria-label="지도" role="region" />
      {markers.map((k) => {
        const v = els.current.get(k.id);
        return v ? createPortal(k.node, v.el, k.id) : null;
      })}
      {children}
    </div>
  );
}
