# AtoA 시연 데모 · 강릉 내장 지도 만들기 · 261124 v0.1
#
# 입력: OpenStreetMap 한국 추출본을 주요 도로·물·철도·해안선만 남긴 파일 (filtered.osm.pbf)
#       출처 github.com/lancard/filtered-south-korea-osm (지오패브릭 south-korea-latest를 GitHub Actions로 필터)
# 출력: 강릉 범위의 벡터 타일 묶음 (PMTiles, z8~z14). 앱이 통째로 읽어 MapLibre에 넣는다 (인터넷 없이 동작)
# 지도 데이터 © OpenStreetMap 기여자 (ODbL). 군사시설·비행장(aeroway, military)은 넣지 않는다.
#
# 사용: python3 build_map.py <filtered.osm.pbf> <out.pmtiles>

import gzip, json, math, sys
import osmium
import mapbox_vector_tile
from shapely import wkb
from shapely.geometry import box, Point, LineString, MultiLineString, Polygon, MultiPolygon, GeometryCollection
from shapely.ops import linemerge, polygonize, unary_union, transform
from pmtiles.writer import Writer
from pmtiles.tile import zxy_to_tileid, TileType, Compression

# 데이터를 모으는 범위 (강릉 주문진 ~ 옥계). 지도 화면이 움직일 수 있는 범위(maxBounds)보다 넓게 잡아 바다가 끊기지 않게
BB = (128.55, 37.45, 129.45, 38.00)
ZMIN, ZMAX = 8, 14
EXT = 4096
BUF = 80  # 타일 경계 밖으로 남기는 여유 (EXT 기준)

ROAD = {'motorway': 'motorway', 'motorway_link': 'link', 'trunk': 'trunk', 'trunk_link': 'link',
        'primary': 'primary', 'primary_link': 'link'}
WATERWAY = {'river', 'stream', 'canal'}


def inbox(lon, lat, pad=0.02):
    return BB[0] - pad <= lon <= BB[2] + pad and BB[1] - pad <= lat <= BB[3] + pad


class Collect(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.f = osmium.geom.WKBFactory()
        self.coast, self.roads, self.rails, self.ways, self.water, self.stations, self.peaks = [], [], [], [], [], [], []

    def _line(self, w):
        try:
            if not any(inbox(n.lon, n.lat) for n in w.nodes):
                return None
            return wkb.loads(self.f.create_linestring(w), hex=True)
        except Exception:
            return None

    def way(self, w):
        t = w.tags
        if 'aeroway' in t or 'military' in t or t.get('landuse') == 'military':
            return
        if t.get('natural') == 'coastline':
            g = self._line(w)
            if g is not None: self.coast.append(g)
        elif t.get('highway') in ROAD:
            g = self._line(w)
            if g is not None:
                self.roads.append((g, {'kind': ROAD[t['highway']], 'name': t.get('name', ''), 'ref': t.get('ref', ''),
                                       'tunnel': 1 if t.get('tunnel') in ('yes', 'building_passage') else 0,
                                       'bridge': 1 if t.get('bridge') == 'yes' else 0}))
        elif t.get('railway') == 'rail':
            g = self._line(w)
            if g is not None:
                self.rails.append((g, {'tunnel': 1 if t.get('tunnel') == 'yes' else 0, 'name': t.get('name', '')}))
        elif t.get('waterway') in WATERWAY:
            g = self._line(w)
            if g is not None:
                self.ways.append((g, {'kind': t['waterway'], 'name': t.get('name', '')}))

    def area(self, a):
        t = a.tags
        if not (t.get('natural') == 'water' or 'water' in t or t.get('waterway') == 'riverbank'):
            return
        if 'aeroway' in t or 'military' in t:
            return
        try:
            g = wkb.loads(self.f.create_multipolygon(a), hex=True)
        except Exception:
            return
        if g.intersects(box(*BB)):
            self.water.append((g, {'kind': t.get('water', 'water'), 'name': t.get('name', '')}))

    def node(self, n):
        t = n.tags
        if not t or not inbox(n.location.lon, n.location.lat, 0):
            return
        p = Point(n.location.lon, n.location.lat)
        if t.get('railway') in ('station', 'halt') and t.get('name'):
            self.stations.append((p, {'name': t['name']}))
        elif t.get('natural') == 'peak' and t.get('name'):
            try:
                ele = float(str(t.get('ele', '0')).split()[0])
            except ValueError:
                ele = 0.0
            self.peaks.append((p, {'name': t['name'], 'ele': round(ele)}))


def sea_polygon(coast):
    """해안선(왼쪽이 육지)으로 범위 안의 바다를 만든다."""
    frame = box(*BB)
    merged = linemerge(unary_union(coast))
    lines = [merged] if isinstance(merged, LineString) else list(merged.geoms)
    clipped = unary_union([l.intersection(frame) for l in lines])
    noded = unary_union([clipped, frame.exterior])
    sea = []
    segs = []
    for l in lines:
        cs = list(l.coords)
        segs += [(cs[i], cs[i + 1]) for i in range(len(cs) - 1)]
    for poly in polygonize(noded):
        land = None
        b = poly.exterior
        for (x1, y1), (x2, y2) in segs:
            mx, my = (x1 + x2) / 2, (y1 + y2) / 2
            if not frame.contains(Point(mx, my)) or b.distance(Point(mx, my)) > 1e-9:
                continue
            dx, dy = x2 - x1, y2 - y1
            ln = math.hypot(dx, dy) or 1
            # 진행 방향의 왼쪽으로 조금 옮긴 점이 이 다각형 안이면 육지
            lp = Point(mx - dy / ln * 1e-6, my + dx / ln * 1e-6)
            land = poly.contains(lp)
            break
        if land is None:
            # 해안선이 안 닿은 조각: 범위의 동쪽 끝(바다)에 닿아 있으면 바다
            land = not (poly.bounds[2] >= BB[2] - 1e-9 and poly.centroid.x > 129.0)
        if not land:
            sea.append(poly)
    return unary_union(sea)


def to_world(g):
    # 경위도 → 웹 메르카토르 [0,1] (y는 아래로)
    def f(x, y, z=None):
        lat = max(min(y, 85.0), -85.0)
        X = (x + 180.0) / 360.0
        Y = (1.0 - math.log(math.tan(math.radians(lat)) + 1.0 / math.cos(math.radians(lat))) / math.pi) / 2.0
        return X, Y
    return transform(lambda xs, ys, zs=None: tuple(zip(*[f(a, b) for a, b in zip(xs, ys)])), g)


def tile_range(z):
    n = 2 ** z
    def tx(lon): return int((lon + 180.0) / 360.0 * n)
    def ty(lat):
        r = math.radians(lat)
        return int((1.0 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2.0 * n)
    return range(tx(BB[0]), tx(BB[2]) + 1), range(ty(BB[3]), ty(BB[1]) + 1)


def minzoom_road(kind):
    return {'motorway': 8, 'trunk': 8, 'primary': 10, 'link': 12}[kind]


def main(src, out):
    h = Collect()
    h.apply_file(src, locations=True)
    print('coast %d, roads %d, rails %d, waterways %d, water %d, stations %d, peaks %d' %
          (len(h.coast), len(h.roads), len(h.rails), len(h.ways), len(h.water), len(h.stations), len(h.peaks)))
    sea = sea_polygon(h.coast)
    print('sea area (deg2) %.4f of box %.4f' % (sea.area, box(*BB).area))

    layers = {
        'sea': [(to_world(sea), {}, 8)],
        'water': [(to_world(g), p, 10 if g.area > 2e-5 else 12) for g, p in h.water],
        'waterway': [(to_world(g), p, 10 if p['kind'] == 'river' else 13) for g, p in h.ways],
        'road': [(to_world(g), p, minzoom_road(p['kind'])) for g, p in h.roads],
        'rail': [(to_world(g), p, 10) for g, p in h.rails],
        'station': [(to_world(g), p, 11) for g, p in h.stations],
        'peak': [(to_world(g), p, 12 if p['ele'] >= 300 else 13) for g, p in h.peaks],
    }

    tiles = []
    for z in range(ZMIN, ZMAX + 1):
        n = 2 ** z
        xs, ys = tile_range(z)
        for x in xs:
            for y in ys:
                pad = BUF / EXT
                rect = box((x - pad) / n, (y - pad) / n, (x + 1 + pad) / n, (y + 1 + pad) / n)
                out_layers = []
                for name, feats in layers.items():
                    fs = []
                    for g, props, mz in feats:
                        if z < mz or not g.intersects(rect):
                            continue
                        c = g.intersection(rect)
                        if c.is_empty:
                            continue
                        loc = transform(lambda xs_, ys_, zs=None: (tuple((v * n - x) * EXT for v in xs_), tuple((v * n - y) * EXT for v in ys_)), c)
                        if name in ('sea', 'water'):
                            loc = loc.simplify(1.0 if z >= 12 else 2.0).buffer(0)
                            if loc.is_empty or loc.area < 4:
                                continue
                        elif name in ('road', 'rail', 'waterway'):
                            loc = loc.simplify(0.8 if z >= 12 else 1.6)
                        if isinstance(loc, GeometryCollection) and not isinstance(loc, (MultiPolygon, MultiLineString)):
                            parts = [p for p in loc.geoms if not p.is_empty and p.geom_type in ('Polygon', 'MultiPolygon', 'LineString', 'MultiLineString', 'Point')]
                            if not parts:
                                continue
                            loc = parts[0] if len(parts) == 1 else unary_union(parts)
                        fs.append({'geometry': loc.wkt, 'properties': {k: v for k, v in props.items() if v not in ('', None)}})
                    if fs:
                        out_layers.append({'name': name, 'features': fs})
                if not out_layers:
                    continue
                data = mapbox_vector_tile.encode(out_layers, default_options={'y_coord_down': True, 'extents': EXT, 'quantize_bounds': None})
                tiles.append((zxy_to_tileid(z, x, y), gzip.compress(data)))
        print('z%d: %d tiles so far' % (z, len(tiles)))

    tiles.sort()
    with open(out, 'wb') as f:
        w = Writer(f)
        for tid, d in tiles:
            w.write_tile(tid, d)
        cx, cy = (BB[0] + BB[2]) / 2, (BB[1] + BB[3]) / 2
        w.finalize(
            {'tile_type': TileType.MVT, 'tile_compression': Compression.GZIP,
             'min_zoom': ZMIN, 'max_zoom': ZMAX,
             'min_lon_e7': int(BB[0] * 1e7), 'min_lat_e7': int(BB[1] * 1e7),
             'max_lon_e7': int(BB[2] * 1e7), 'max_lat_e7': int(BB[3] * 1e7),
             'center_zoom': 11, 'center_lon_e7': int(cx * 1e7), 'center_lat_e7': int(cy * 1e7)},
            {'name': 'AtoA 강릉 내장 지도', 'version': '261124-v0.1',
             'attribution': '© OpenStreetMap contributors',
             'vector_layers': [{'id': k, 'fields': {}} for k in layers]})
    print('wrote', out, len(tiles), 'tiles')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
