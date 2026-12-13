#!/usr/bin/env python3
# AtoA 시연 데모 · 교통 데이터를 앱에 싣기 · 261129 v0.1
# 근거: docs/10_교통기능_기능명세_261128_v0.1.md 9장 · 10장, data/transit/ (TAGO 열차 · 카카오모빌리티 길찾기, 2026-11-29 수집)
# 출력: <앱>/src/data/gen/transit.gen.json — 시연 여행방(강릉 해맞이 · 넷이서)의 거점 쌍만. 값은 받은 그대로 (편을 고르는 일은 앱의 규칙이 함)
# 사용: (저장소 루트에서) python3 ops/data-build_261129_v0.1/build_transit.py app_261129_v1.5
import json, os, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
APP = os.path.join(ROOT, sys.argv[1] if len(sys.argv) > 1 else 'app_261129_v1.5')
T = os.path.join(ROOT, 'data/transit')

# 사람별 출발 거점 (D11: 역 1곳. 민수의 부산은 부산역 직행이 없어 같은 부산의 부전역 — 확인 필요)
ORIGIN = {'주용': 'tr-NAT013271', '수진': 'tr-NAT010000', '민수': 'tr-NAT750046'}
ARRIVE = ['tr-NAT601936', 'tr-NAT601774']  # 강릉역 · 정동진역


def main():
    hubs = {h['id']: h for h in json.load(open(os.path.join(T, 'hubs.json'), encoding='utf-8'))['hubs']}
    keep = set(ORIGIN.values()) | set(ARRIVE)
    out_h = []
    for hid in keep:
        h = hubs[hid]
        out_h.append({'id': hid, 'name': h['name'] + '역', 'lon': h.get('lon'), 'lat': h.get('lat'), 'sigungu': h.get('sigungu')})
    legs = []
    meta = {}
    for f, d in [('timetable-20261231.json', 'go'), ('timetable-20270101.json', 'back')]:
        t = json.load(open(os.path.join(T, f), encoding='utf-8'))
        meta[d] = {'date': t['date'], 'fetchedAt': t['fetchedAt']}
        for l in t['legs']:
            ok = (l['from'] in ORIGIN.values() and l['to'] in ARRIVE) if d == 'go' else (l['from'] in ARRIVE and l['to'] in ORIGIN.values())
            if not ok:
                continue
            legs.append({'id': l['id'], 'dir': d, 'from': l['from'], 'to': l['to'], 'dep': l['dep'][11:16], 'arr': l['arr'][11:16],
                         'min': l['minutes'], 'fare': l['fare'], 'tr': l['transfers'], 'label': l['label'], 'src': l['source'], 'at': l['fetchedAt']})
    dr = json.load(open(os.path.join(T, 'drive.json'), encoding='utf-8'))
    drive = {}
    for r in dr['routes']:
        v = r.get('future') if (r.get('future') or {}).get('minutes') else r['now']
        drive[f"{r['from']}>{r['to']}"] = {'min': v['minutes'], 'km': v['distanceKm'], 'toll': v.get('toll'), 'depart': (r.get('future') or {}).get('departure')}
    out = {'built': '2026-11-29 · build_transit v0.1', 'meta': meta, 'driveSrc': dr['source'] + ' · ' + dr['fetchedAt'], 'origin': ORIGIN,
           'arrive': ARRIVE, 'hubs': out_h, 'legs': legs, 'drive': drive, 'points': {k: {'name': v['name'], 'lon': v['lon'], 'lat': v['lat']} for k, v in dr['points'].items()}}
    os.makedirs(os.path.join(APP, 'src/data/gen'), exist_ok=True)
    with open(os.path.join(APP, 'src/data/gen/transit.gen.json'), 'w', encoding='utf-8') as fp:
        json.dump(out, fp, ensure_ascii=False, separators=(',', ':'))
    print(len(legs), 'legs', len(drive), 'routes')


if __name__ == '__main__':
    main()
