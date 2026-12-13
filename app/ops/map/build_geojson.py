# AtoA 시연 데모 · 강릉 내장 지도 (GeoJSON 한 파일) · 261124 v0.1
#
# 아티팩트(claude.ai)에는 .pmtiles 파일을 올릴 수 없어서, 같은 자료를 GeoJSON 한 파일로 만든다.
# 앱은 이 파일을 한 번 읽어 MapLibre에 넣는다 (인터넷 없이 동작). Cloudflare 배포에서는 build_map.py의 PMTiles를 쓸 수 있다.
# 입력과 규칙은 build_map.py와 같다 (OSM 주요 도로 · 물 · 철도 · 해안선, 비행장 · 군사시설 제외). © OpenStreetMap 기여자 (ODbL)
#
# 사용: python3 build_geojson.py <filtered.osm.pbf> <out.geojson>

import json, sys
from shapely.geometry import box, mapping
from shapely.ops import unary_union
import build_map as bm

# 바다는 넓게(화면이 작아 멀리 보아도 바다가 끊기지 않게, MapView의 maxBounds와 같음), 길 · 물 · 철도는 강릉 둘레만
SEA_VIEW = (128.0, 36.9, 130.2, 38.6)
VIEW = (128.55, 37.45, 129.45, 38.0)
bm.BB = SEA_VIEW
TOL = {'sea': 0.00012, 'water': 0.00006, 'road': 0.00005, 'rail': 0.00006, 'waterway': 0.00008}


def rnd(o):
    if isinstance(o, float):
        return round(o, 5)
    if isinstance(o, (list, tuple)):
        return [rnd(x) for x in o]
    if isinstance(o, dict):
        return {k: rnd(v) for k, v in o.items()}
    return o


def main(src, out):
    h = bm.Collect()
    h.apply_file(src, locations=True)
    frame = box(*VIEW)
    sea = bm.sea_polygon(h.coast).intersection(box(*SEA_VIEW))
    feats = []

    def add(layer, g, props):
        g = g.intersection(frame) if not g.within(frame) else g
        if g.is_empty:
            return
        t = TOL.get(layer)
        if t:
            g = g.simplify(t, preserve_topology=True)
        if g.is_empty:
            return
        p = {k: v for k, v in props.items() if v not in ('', None, 0)}
        p['layer'] = layer
        feats.append({'type': 'Feature', 'properties': p, 'geometry': rnd(mapping(g))})

    feats.append({'type': 'Feature', 'properties': {'layer': 'sea'}, 'geometry': rnd(mapping(sea.simplify(TOL['sea'], preserve_topology=True)))})
    for g, p in h.water:
        if g.area > 2e-7:
            add('water', g, {'name': p['name']})
    for g, p in h.ways:
        if p['kind'] == 'river' or g.length > 0.01:
            add('waterway', g, p)
    # 같은 종류의 길은 이어 붙여 파일을 줄임
    for kind in ('motorway', 'trunk', 'primary', 'link'):
        lines = [g for g, p in h.roads if p['kind'] == kind and not p['tunnel']]
        if lines:
            add('road', unary_union(lines), {'kind': kind})
    rails = [g for g, p in h.rails if not p['tunnel']]
    if rails:
        add('rail', unary_union(rails), {})
    for g, p in h.stations:
        add('station', g, {'name': p['name']})

    fc = {'type': 'FeatureCollection',
          'name': 'AtoA 강릉 내장 지도 261124 v0.1',
          'attribution': '© OpenStreetMap contributors (ODbL)',
          'features': feats}
    s = json.dumps(fc, ensure_ascii=False, separators=(',', ':'))
    open(out, 'w', encoding='utf-8').write(s)
    print('wrote', out, len(feats), 'features', len(s) // 1024, 'KB')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
