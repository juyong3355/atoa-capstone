# AtoA 시연 데모 · 지도 자료 살펴보기 (강릉 범위에 무엇이 있는지 세어 봄) · 261124 v0.1
import osmium, sys
from collections import Counter
BB = (128.82, 37.62, 129.10, 37.85)
def inb(lon, lat): return BB[0] <= lon <= BB[2] and BB[1] <= lat <= BB[3]
c = Counter(); names = Counter()
class H(osmium.SimpleHandler):
    def way(self, w):
        try:
            if not any(inb(n.lon, n.lat) for n in w.nodes): return
        except Exception: return
        t = dict(w.tags)
        for k in ('highway','railway','waterway','natural','water','aeroway','landuse','military'):
            if k in t: c[k+'='+t[k]] += 1
        if 'highway' in t and 'name' in t: names[t['name']] += 1
    def node(self, n):
        if not inb(n.location.lon, n.location.lat): return
        t = dict(n.tags)
        if 'railway' in t and t['railway'] in ('station','halt'): print('station', t.get('name'), t.get('name:en'), n.location)
        if t.get('natural') == 'peak': print('peak', t.get('name'), t.get('ele'))
H().apply_file(sys.argv[1], locations=True)
print(c.most_common(40)); print(names.most_common(25))
