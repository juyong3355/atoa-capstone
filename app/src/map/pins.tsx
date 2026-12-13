// AtoA 시연 데모 · 지도 위 위치 표시 (시안 ppin · npin · lpin) · 261124 v0.1
import type { CSSProperties, ReactNode } from 'react';
import type { PhotoKey } from '../data/photos';
import { place } from '../data/places';
import { ROUTE_PINS, type RoutePin } from '../data/plans';
import { bg, Ic, photoOf } from '../ui/kit';
import type { MarkerSpec } from './MapView';

export type Ring = 'r1' | 'r2' | 'rt' | 'rg';

export function PPin({ photo, ring, size, style }: { photo: PhotoKey; ring: Ring; size?: number; style?: CSSProperties }) {
  const sz = size ? { width: `calc(var(--u)*${size}px)`, height: `calc(var(--u)*${size}px)` } : {};
  return <span className={`pc pp ${ring}`} style={{ ...bg(photo), ...sz, ...style }} />;
}

/** col: 12/01 앱 댓글 — 추천안 3개 화면에서는 선택안 색으로 (남색 · 녹색 · 주황) */
export function NPin({ n, day, name, badge, col }: { n: string; day: 1 | 2; name: string; badge?: ReactNode; col?: string }) {
  const ph = photoOf(name) || 'hero';
  return (
    <span className="pin">
      <span className={`num d${day}`} style={col ? { background: col } : undefined}>{n}</span>
      <span style={{ position: 'relative', display: 'flex' }}>
        <PPin photo={ph} ring={day === 1 ? 'r1' : 'r2'} style={col ? { boxShadow: `0 0 0 calc(var(--u)*2.5px) ${col},0 0 0 calc(var(--u)*4px) #fff,0 2px 8px rgba(14,28,43,.35)` } : undefined} />
        {badge}
      </span>
    </span>
  );
}

export function LPin({ children, label }: { children: ReactNode; label: string }) {
  return (
    <span className="pin">
      {children}
      <span className="tag wh" style={{ boxShadow: '0 1px 4px rgba(14,28,43,.2)' }}>{label}</span>
    </span>
  );
}

export const Here = () => <span className="here" role="img" aria-label="지금 위치" />;

export const RainBadge = ({ left = false }: { left?: boolean }) => (
  <span className={'rb rd' + (left ? ' l' : '')} role="img" aria-label="비 예보"><Ic n="umb" s={13} w={2} /></span>
);
export const DoneBadge = () => (
  <span className="rb gr" role="img" aria-label="실내로 바꿈"><Ic n="check" s={13} w={2.6} /></span>
);

export const ll = (name: string): [number, number] => {
  const p = place(name);
  return [p.lon, p.lat];
};

// 동선 지도의 번호 핀들 (넣지 않은 곳은 뺌)
export function routeMarkers(keep: (name: string) => boolean, dim?: 1 | 2, col?: string): MarkerSpec[] {
  return ROUTE_PINS.filter((r) => keep(r.name) || r.members.some(keep)).map((r: RoutePin, i) => ({
    id: `rp${i}`,
    ll: ll(r.name),
    z: r.day === 1 ? 3 : 2,
    node: (
      <span style={{ opacity: dim && dim !== r.day ? 0.45 : 1, display: 'flex' }}>
        <NPin n={r.label} day={r.day} name={r.name} col={col} />
      </span>
    ),
  }));
}
