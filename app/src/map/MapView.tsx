// AtoA 시연 데모 · 지도 (MapLibre + 내장 지도 파일) · 261124 v0.1
// 위치 표시는 시안의 사진 원을 그대로 HTML로 올린다. 동선은 날짜 색 선, 반경은 원.
// 지도 어댑터 자리: 나중에 카카오맵을 붙일 때 이 파일과 같은 props를 받는 KakaoMapView를 만들어 바꿔 끼운다.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import maplibregl, { type GeoJSONSource, type LngLatBoundsLike, type Map as MLMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { AREAS } from '../data/places';
import { MAP_FILE, mapStyle } from './style';
import { KakaoMapView } from './KakaoMapView';
import { useKakaoReady } from './kakaoSdk';

export type LL = [number, number];
export interface MarkerSpec { id: string; ll: LL; node: ReactNode; onClick?: () => void; z?: number; offset?: [number, number] }
export interface LineSpec { id: string; coords: LL[]; color: string; width?: number; opacity?: number }
/** v1.3: 점 층 — 많은 곳(맛집 490곳)을 HTML 핀 대신 지도 라이브러리의 원 점으로. on = 진하게(반경 안) */
export interface DotSpec { id: string; ll: LL; on: boolean }
export interface Pad { top: number; bottom: number; left: number; right: number }

// 지도 파일은 앱에서 한 번만 읽고 모든 지도가 같이 씀
let ready: Promise<GeoJSON.FeatureCollection> | null = null;
function mapData(): Promise<GeoJSON.FeatureCollection> {
  if (!ready) {
    ready = fetch(MAP_FILE).then((res) => {
      if (!res.ok) throw new Error('지도 파일을 읽지 못함 ' + res.status);
      return res.json();
    });
    ready.catch(() => { ready = null; });
  }
  return ready;
}

// 지도 글자: 권역 이름(우리 기준점). 글꼴 파일 없이 HTML로. 역 이름은 권역 이름과 겹쳐 넣지 않음 (자료에는 있음)
function labelMarkers(data: GeoJSON.FeatureCollection | null): MarkerSpec[] {
  if (!data) return [];
  return AREAS.map((a) => ({ id: 'lab-' + a.name, ll: [a.lon, a.lat] as LL, z: 0, node: <span className="maplab">{a.name}</span> }));
}

const unit = () => {
  const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--app-u'));
  return Number.isFinite(v) && v > 0 ? v : 1;
};

function circlePoly(c: LL, kmR: number): GeoJSON.Feature {
  const pts: LL[] = [];
  const dLat = kmR / 110.57;
  const dLon = kmR / (111.32 * Math.cos((c[1] * Math.PI) / 180));
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    pts.push([c[0] + dLon * Math.cos(a), c[1] + dLat * Math.sin(a)]);
  }
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [pts] } };
}

function boundsOf(points: LL[]): LngLatBoundsLike {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]];
}

function OsmMapView({ className, style, fit, fitKey, pad = { top: 24, bottom: 24, left: 24, right: 24 }, maxZoom = 15, markers = [], lines = [],
  circle, interactive = true, children, label = { left: 8, bottom: 8 }, dots, onDot }: {
  className?: string; style?: CSSProperties; fit: LL[]; fitKey?: string; pad?: Pad; maxZoom?: number; markers?: MarkerSpec[]; lines?: LineSpec[];
  dots?: DotSpec[]; onDot?: (id: string) => void;
  circle?: { c: LL; km: number } | null; interactive?: boolean; children?: ReactNode; label?: { left?: number; right?: number; bottom?: number; top?: number };
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const els = useRef(new Map<string, { m: maplibregl.Marker; el: HTMLDivElement }>());
  const [loaded, setLoaded] = useState(false);
  const [data, setData] = useState<GeoJSON.FeatureCollection | null>(null);
  const labels = useMemo(() => labelMarkers(data), [data]);
  const all = useMemo(() => [...labels, ...markers], [labels, markers]);
  const [failed, setFailed] = useState(false);
  const [, force] = useState(0);
  const onDotRef = useRef(onDot);
  onDotRef.current = onDot;
  const fitRef = useRef({ fit, pad, maxZoom });
  fitRef.current = { fit, pad, maxZoom };

  // 지도 만들기 (한 번)
  useEffect(() => {
    let alive = true;
    mapData()
      .then((d) => {
        if (!alive || !box.current) return;
        setData(d);
        const u = unit();
        const { fit: f, pad: p, maxZoom: mz } = fitRef.current;
        const m = new maplibregl.Map({
          container: box.current,
          style: mapStyle(d),
          bounds: boundsOf(f),
          fitBoundsOptions: { padding: { top: p.top * u, bottom: p.bottom * u, left: p.left * u, right: p.right * u }, maxZoom: mz },
          attributionControl: false,
          interactive,
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
          maxBounds: [[127.6, 35.9], [130.3, 38.7]], // v1.3: 봉화 · 영양 · 청송까지 (내장 바탕 지도는 강릉권만 그려짐)
          fadeDuration: 0,
        });
        m.touchZoomRotate.disableRotation();
        m.on('load', () => {
          m.addSource('circle', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
          m.addLayer({ id: 'circle-fill', type: 'fill', source: 'circle', paint: { 'fill-color': '#1470B8', 'fill-opacity': 0.14 } });
          m.addLayer({ id: 'circle-line', type: 'line', source: 'circle', paint: { 'line-color': '#1470B8', 'line-width': 1 } });
          m.addSource('lines', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
          m.addLayer({
            id: 'route', type: 'line', source: 'lines', layout: { 'line-join': 'round', 'line-cap': 'round' },
            paint: { 'line-color': ['get', 'color'], 'line-width': ['get', 'width'], 'line-opacity': ['get', 'opacity'] },
          });
          // v1.3: 점 층 + 묶음 (멀리 보면 큰 원으로 묶이고 누르거나 가까이 가면 풀림. 바탕 지도에 글꼴이 없어 숫자는 그리지 않음)
          m.addSource('dots', { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, cluster: true, clusterRadius: 34, clusterMaxZoom: 13 });
          m.addLayer({ id: 'dot-cl', type: 'circle', source: 'dots', filter: ['has', 'point_count'],
            paint: { 'circle-color': '#D2640F', 'circle-opacity': 0.85, 'circle-radius': ['step', ['get', 'point_count'], 11, 10, 14, 40, 18], 'circle-stroke-color': '#FFFFFF', 'circle-stroke-width': 1.5 } });
          m.addLayer({ id: 'dot', type: 'circle', source: 'dots', filter: ['!', ['has', 'point_count']],
            paint: { 'circle-color': ['case', ['get', 'on'], '#D2640F', '#8C99A6'], 'circle-opacity': ['case', ['get', 'on'], 0.95, 0.55], 'circle-radius': 5.5, 'circle-stroke-color': '#FFFFFF', 'circle-stroke-width': 1.5 } });
          m.on('click', 'dot', (e) => { const id = e.features?.[0]?.properties?.id; if (id) onDotRef.current?.(String(id)); });
          m.on('click', 'dot-cl', (e) => { m.easeTo({ center: e.lngLat, zoom: m.getZoom() + 1.6 }); });
          setLoaded(true);
        });
        map.current = m;
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
      els.current.forEach(({ m }) => m.remove());
      els.current.clear();
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 선 · 원
  useEffect(() => {
    const m = map.current;
    if (!m || !loaded) return;
    (m.getSource('lines') as GeoJSONSource).setData({
      type: 'FeatureCollection',
      features: lines.map((l) => ({
        type: 'Feature', properties: { color: l.color, width: (l.width ?? 3.2) * unit(), opacity: l.opacity ?? 1 },
        geometry: { type: 'LineString', coordinates: l.coords },
      })),
    });
    (m.getSource('circle') as GeoJSONSource).setData({ type: 'FeatureCollection', features: circle ? [circlePoly(circle.c, circle.km)] : [] });
  }, [loaded, lines, circle]);

  // v1.3: 점 층
  useEffect(() => {
    const m = map.current;
    if (!m || !loaded) return;
    (m.getSource('dots') as GeoJSONSource | undefined)?.setData({
      type: 'FeatureCollection',
      features: (dots || []).map((x) => ({ type: 'Feature', properties: { id: x.id, on: x.on }, geometry: { type: 'Point', coordinates: x.ll } })),
    });
  }, [loaded, dots]);

  // 보이는 범위 다시 맞추기
  useEffect(() => {
    const m = map.current;
    if (!m || !loaded) return;
    const u = unit();
    m.fitBounds(boundsOf(fit), { padding: { top: pad.top * u, bottom: pad.bottom * u, left: pad.left * u, right: pad.right * u }, maxZoom, duration: 450 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, fitKey]);

  // 위치 표시 (HTML 마커)
  useEffect(() => {
    const m = map.current;
    if (!m || !loaded) return;
    const have = els.current;
    const ids = new Set(all.map((k) => k.id));
    for (const [id, v] of have) if (!ids.has(id)) { v.m.remove(); have.delete(id); }
    let added = false;
    for (const k of all) {
      let v = have.get(k.id);
      if (!v) {
        const el = document.createElement('div');
        el.className = 'mk';
        const u = unit();
        v = { m: new maplibregl.Marker({ element: el, anchor: 'center', offset: k.offset ? [k.offset[0] * u, k.offset[1] * u] : [0, 0] }).setLngLat(k.ll).addTo(m), el };
        have.set(k.id, v);
        added = true;
      } else v.m.setLngLat(k.ll);
      v.el.style.zIndex = String(k.z ?? 1);
      v.el.onclick = k.onClick ? (e) => { e.stopPropagation(); k.onClick?.(); } : null;
      v.el.style.cursor = k.onClick ? 'pointer' : 'default';
    }
    if (added) force((x) => x + 1);
  }, [loaded, all]);

  const lab: CSSProperties = { position: 'absolute', zIndex: 2, background: '#FFFFFF' };
  for (const [k, v] of Object.entries(label)) (lab as Record<string, string>)[k] = `calc(var(--u)*${v}px)`;

  return (
    <div className={'map ' + (className || '')} style={style}>
      <div ref={box} className="mlbox" aria-label="지도" role="region" />
      {failed ? <div className="mapfail t13 sec">지도를 불러오지 못했어요</div> : null}
      {all.map((k) => {
        const v = els.current.get(k.id);
        return v ? createPortal(k.node, v.el, k.id) : null;
      })}
      {children}
      <a className="tag" style={lab} href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
        지도 © OpenStreetMap 기여자
      </a>
    </div>
  );
}

// v1.2: 카카오 지도 SDK를 불러올 수 있으면 카카오 지도, 아니면 내장 지도 (props 같음)
type MapProps = Parameters<typeof OsmMapView>[0];
export function MapView(props: MapProps) {
  const ok = useKakaoReady();
  if (ok === null) return <div className={'map ' + (props.className || '')} style={props.style}>{props.children}</div>;
  // v2.6: 점(dots · 커뮤니티 동선 지도 등)은 카카오 지도에 아직 없어 내장 지도로 그림
  return ok && !props.dots ? <KakaoMapView {...props} /> : <OsmMapView {...props} />;
}
