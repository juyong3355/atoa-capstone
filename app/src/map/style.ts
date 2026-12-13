// AtoA 시연 데모 · 내장 지도 스타일 (시안 지도 색) · 261124 v0.1
// 땅 #EDF1EC, 바다 #CFE3F2, 길 흰색. 지도 자료는 GeoJSON 한 파일(ops/map/build_geojson.py)
// 글자(권역 · 역 이름)는 지도 글꼴 파일 없이 HTML로 올린다 (MapView)
import type { StyleSpecification } from 'maplibre-gl';

export const MAP_FILE = './map/gangneung_261124_v0.1.geojson';

const is = (layer: string) => ['==', ['get', 'layer'], layer] as ['==', ['get', string], string];

export function mapStyle(data: GeoJSON.FeatureCollection): StyleSpecification {
  return {
    version: 8,
    sources: { g: { type: 'geojson', data, attribution: '© OpenStreetMap 기여자', tolerance: 0.5, buffer: 64 } },
    layers: [
      { id: 'land', type: 'background', paint: { 'background-color': '#EDF1EC' } },
      { id: 'sea', type: 'fill', source: 'g', filter: is('sea'), paint: { 'fill-color': '#CFE3F2' } },
      { id: 'water', type: 'fill', source: 'g', filter: is('water'), paint: { 'fill-color': '#D6E7F3' } },
      {
        id: 'waterway', type: 'line', source: 'g', filter: is('waterway'),
        paint: { 'line-color': '#C9DFEF', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.6, 14, ['match', ['get', 'kind'], 'river', 3, 1.2]] },
      },
      {
        id: 'rail', type: 'line', source: 'g', filter: is('rail'),
        paint: { 'line-color': '#C5CCD3', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.8, 14, 1.6], 'line-dasharray': [3, 2] },
      },
      {
        id: 'road-case', type: 'line', source: 'g', filter: is('road'), layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#DDE3DC',
          'line-width': ['interpolate', ['linear'], ['zoom'], 9, ['match', ['get', 'kind'], ['motorway', 'trunk'], 2.4, 1.4], 14, ['match', ['get', 'kind'], ['motorway', 'trunk'], 9, 'primary', 7, 4]],
        },
      },
      {
        id: 'road', type: 'line', source: 'g', filter: is('road'), layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#FFFFFF',
          'line-width': ['interpolate', ['linear'], ['zoom'], 9, ['match', ['get', 'kind'], ['motorway', 'trunk'], 1.6, 0.8], 14, ['match', ['get', 'kind'], ['motorway', 'trunk'], 7, 'primary', 5, 2.6]],
        },
      },
    ],
  };
}
