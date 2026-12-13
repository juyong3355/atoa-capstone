#!/usr/bin/env python3
# AtoA 시연 데모 · 앱 데이터 만들기 · 261129 v0.1
# 근거: docs/10_데이터반영_구현명세_261128_v0.1.md 4장 · 5장 · 6.2 · 7장, docs/12_통합기준_261129_v0.1.md
# 입력: preset/강릉권_261128_v0.1/out/…json, preset/BYC_261128_v0.2/…json · match/매칭표, photos/tour · photos/byc
# 출력(앱 폴더 안): src/data/gen/places.gen.json · byc.gen.json, public/data/detail.json, public/photo/s/*.jpg
# 같은 입력이면 같은 결과. 사용: python3 ops/data-build_261129_v0.1/build_app_data.py app_261129_v1.3
import csv, json, os, re, sys
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
APP = os.path.join(ROOT, sys.argv[1] if len(sys.argv) > 1 else 'app_261129_v1.3')
GN = os.path.join(ROOT, 'preset/강릉권_261128_v0.1/out/AtoA_강릉권_프리셋데이터_261128_v0.1.json')
BYC = os.path.join(ROOT, 'preset/BYC_261128_v0.2/AtoA_BYC프리셋_데이터_261128_v0.2.json')
MATCH = os.path.join(ROOT, 'preset/BYC_261128_v0.2/match/AtoA_BYC_매칭표_261129_v0.1.csv')
PHOTO_W = 360

# 앱의 시나리오 장소 (app src/data/places.ts). tourId로 강릉 데이터와 합친다. 합친 곳은 따로 나오지 않는다
SCN = {'125790': '경포대', '4152008': '강릉항 요트 세일링', '128721': '모래시계공원', '2396259': '정동진 레일바이크',
       '128757': '정동진 해변', '3537713': '탑스텐 호텔', '127722': '안목해변', '2721544': '강문해변 솟대다리',
       '585522': '강문해변', '128758': '경포해변', '585605': '금진해변', '2903111': '스카이베이 경포 사우나',
       '2930206': '커피커퍼박물관', '2804197': '아르떼뮤지엄 강릉', '130123': '참소리에디슨손성목영화박물관',
       '130878': '정동진시간박물관', '127951': '하슬라아트월드'}
SCN_NAMES = set(SCN.values()) | {'금진온천', '탑스텐 호텔 루프탑 가든', '안목 커피거리'}

# 6.2 강릉 취향 카드 ↔ 분류 · 이름
T_CAT = {
    'sunrise': {'해변', '전망·다리·등대'}, 'sea': {'해변', '항구'}, 'cafe': {'카페·디저트'},
    'boat': {'수상·서핑·낚시'}, 'drive': {'드라이브·꽃길'}, 'history': {'역사·문화유산', '사찰·성당·교회'},
    'art': {'박물관·미술관·전시'}, 'market': {'시장', '특산물·기념품'}, 'photo': {'이색 체험·촬영지'},
    'class': {'체험', '농촌체험·농장'}, 'forest': {'공원·수목원·휴양림', '산·계곡·폭포', '호수·습지·하천'},
    'rail': {'짚라인·하늘 체험'},
}


def gn_tastes(p):
    t = [k for k, cats in T_CAT.items() if p['cat'] in cats]
    n = p['name']
    if re.search('온천|사우나|스파', n):
        t.append('spa')
    if '레일바이크' in n:
        t.append('rail')
    elif p['cat'] == '걷기길·레일바이크':
        t.append('walk')
    if '요트' in n:
        t.append('boat')
    if '커피' in n and p['kind'] != '먹거리':
        t.append('cafe')
    if re.search('야간|야경|이머시브|별빛', n + ' ' + (p.get('overview') or '')[:300]):
        t.append('night')
    return sorted(set(t))


# 6.2 BYC 취향 카드 ↔ 테마
B_TASTE = {'b_winter': {'겨울', '기차'}, 'b_nature': {'자연', '지질', '전망'}, 'b_walk': {'걷기', '등산'},
           'b_hanok': {'한옥', '역사', '문학'}, 'b_yaksu': {'약수', '닭백숙'}, 'b_photo': {'사진'},
           'b_temple': {'사찰'}, 'b_exp': {'체험', '동물'}}
B_FOOD = ['송이', '닭백숙', '닭불고기', '산채', '한우', '빵']

BRK = re.compile(r'(?:준비\s*시간|브레이크\s*타임|브레이크)\s*:?\s*(\d{1,2}):(\d{2})\s*[~\-–]\s*(\d{1,2}):(\d{2})')


def brk_of(h):
    m = BRK.search(h or '')
    if not m:
        return None
    a, b, c, d = map(int, m.groups())
    return [a * 60 + b, c * 60 + d]


def clean(s):
    s = (s or '').replace('\r', ' ').replace('\n', ' ').strip()
    s = re.sub(r'\s*-\s*(?=\d{1,2}:|준비|마지막|브레이크)', ' · ', ' ' + s).strip(' ·')
    s = re.sub(r'\s+', ' ', s).replace('~', '–')
    return s


def resize(src, key):
    out = os.path.join(APP, 'public/photo/s', key + '.jpg')
    if not os.path.exists(out):
        im = Image.open(src).convert('RGB')
        if im.width > PHOTO_W:
            im = im.resize((PHOTO_W, round(im.height * PHOTO_W / im.width)), Image.LANCZOS)
        im.save(out, 'JPEG', quality=78, optimize=True, progressive=True)
    with Image.open(out) as im:
        return im.width, im.height


LIC = {'Type1': ('type1', '공공누리 제1유형 (출처표시)'), 'Type3': ('type3', '공공누리 제3유형 (출처표시 + 변경금지)')}


def main():
    os.makedirs(os.path.join(APP, 'src/data/gen'), exist_ok=True)
    os.makedirs(os.path.join(APP, 'public/photo/s'), exist_ok=True)
    os.makedirs(os.path.join(APP, 'public/data'), exist_ok=True)
    gn = json.load(open(GN, encoding='utf-8'))
    byc = json.load(open(BYC, encoding='utf-8'))
    match = {r['장소 id']: r for r in csv.DictReader(open(MATCH, encoding='utf-8-sig'))}

    # 이름 겹침: 같은 이름이 둘 이상이면 '이름 (권역 앞말)'
    names = {}
    for p in gn['places']:
        if p['tourId'] in SCN:
            continue
        names.setdefault(p['name'], []).append(p)
    used = set(SCN_NAMES)

    def key_for(name, area, tid):
        k = name
        if len(names.get(name, [])) > 1 or k in used:
            k = f"{name} ({area.split('·')[0]})"
        if k in used:
            k = f"{name} ({tid})"
        used.add(k)
        return k

    out_g, out_b, photos, detail = [], [], {}, {}
    stats = {'gangneung': 0, 'byc': 0, 'photo': 0, 'merged': 0, 'brk': 0}
    for p in gn['places']:
        scn = SCN.get(p['tourId'])
        k = scn or key_for(p['name'], p['area'], p['tourId'])
        kind = {'볼거리': 'pin', '즐길거리': 'pin', '먹거리': 'food', '살거리': 'shop'}[p['kind']]
        if kind == 'pin' and re.search('온천|사우나|스파', p['name']):
            kind = 'spa'
        r = {'k': k, 'name': p['name'], 'kind': kind, 'cat': p['cat'], 'area': p['area'],
             'lon': round(p['lon'], 6), 'lat': round(p['lat'], 6), 'tourId': p['tourId'],
             'tastes': gn_tastes(p), 'g': '관광공사 정보'}
        if scn:
            r['scn'] = 1
            stats['merged'] += 1
        if p.get('hours'):
            r['hours'] = clean(p['hours'])
        if p.get('rest'):
            r['rest'] = clean(p['rest'])
        if p.get('menuMain'):
            r['menu'] = clean(p['menuMain'])
        if p.get('fee'):
            r['fee'] = clean(p['fee'])[:80]
        b = brk_of(p.get('hours'))
        if b:
            r['brk'] = b
            stats['brk'] += 1
        if p.get('signature'):
            r['sig'] = p['signature']
        if p.get('preset'):
            r['preset'] = 1
        if p.get('chain'):
            r['chain'] = 1
        ph = p.get('photo') or {}
        lf = ph.get('localFile')
        if lf and os.path.exists(os.path.join(ROOT, lf)) and not scn:
            pk = 't' + p['tourId']
            w, h = resize(os.path.join(ROOT, lf), pk)
            lic, lt = LIC.get(ph.get('license'), ('type1', ph.get('licenseName', '')))
            photos[pk] = {'w': w, 'h': h, 'title': p['name'], 'by': '한국관광공사', 'lic': lic, 'licText': lt, 'url': ph.get('url')}
            r['photo'] = pk
            stats['photo'] += 1
        detail[k] = {x: y for x, y in {
            'ov': (p.get('overview') or '')[:700], 'menuAll': clean(p.get('menu')), 'tel': p.get('tel') or '',
            'parking': clean(p.get('parking')), 'addr': p.get('addr') or '',
            'more': [m['url'] for m in (p.get('morePhotos') or [])[:6]],
            'src': '한국관광공사 TourAPI · 2026-11-23 수집'}.items() if y}
        out_g.append(r)
        stats['gangneung'] += 1

    for p in byc['places']:
        k = p['name'] if p['name'] not in used else f"{p['name']} ({p['sgg']})"
        used.add(k)
        th = set(p.get('themes') or [])
        r = {'k': k, 'name': p['name'], 'kind': p['kind'],
             'cat': '볼거리' if p['kind'] == 'pin' else ('한식' if p['kind'] == 'food' else '숙소'),
             'area': f"{p['sgg']} · {p['area']}", 'sgg': p['sgg'], 'lon': p['lon'], 'lat': p['lat'], 'id': p['id'],
             'tastes': sorted(t for t, v in B_TASTE.items() if th & v), 'g': p.get('grade') or '확인 필요'}
        if p['kind'] == 'pin':
            sub = [t for t in ['자연', '지질', '사찰', '한옥', '약수', '전망', '걷기', '역사', '체험', '정원'] if t in th]
            if sub:
                r['cat'] = sub[0]
        if p['kind'] == 'food':
            fs = [t for t in B_FOOD if t in th]
            if fs:
                r['cat'] = fs[0]
                r['fcat'] = fs
        if p.get('short'):
            r['short'] = p['short']
        if p.get('coordApprox'):
            r['approx'] = 1
        if p['lon'] is None:
            r['nocoord'] = 1
        if p.get('hours'):
            r['hours'] = clean(p['hours'])
        if p.get('menu'):
            r['menu'] = clean(p['menu'])
        if p.get('price'):
            r['fee'] = clean(p['price'])
        if p.get('stayMin'):
            r['stay'] = p['stayMin']
        m = match.get(p['id']) or {}
        tid = m.get('TourAPI 콘텐츠 ID')
        if tid:
            r['tourId'] = tid
            src = os.path.join(ROOT, 'photos/byc', tid + '.jpg')
            if os.path.exists(src):
                pk = 'b' + tid
                w, h = resize(src, pk)
                lic, lt = LIC.get(m.get('저작권 유형'), LIC['Type3'])
                photos[pk] = {'w': w, 'h': h, 'title': m.get('TourAPI 이름') or p['name'], 'by': '한국관광공사', 'lic': lic, 'licText': lt, 'url': m.get('대표 사진 주소')}
                r['photo'] = pk
                stats['photo'] += 1
        srcs = ', '.join(byc['sources'].get(s, {}).get('title', s) for s in (p.get('src') or []))
        detail[k] = {x: y for x, y in {
            'ov': p.get('desc') or '', 'tel': p.get('tel') or '', 'addr': p.get('addr') or '', 'note': p.get('note') or '',
            'src': f"AtoA 팀 조사 · {p.get('verifiedAt') or '2026-11-28'}" + (f" · {srcs}" if srcs else ' · 출처 확인 필요')}.items() if y}
        out_b.append(r)
        stats['byc'] += 1

    idk = {p['id']: r['k'] for p, r in zip(byc['places'], out_b)}
    presets = []
    for pr in byc['presets']:
        days = []
        for d in pr['days']:
            items = []
            for it in d['items']:
                x = {'k': idk[it['placeId']], 'at': it['arrive'], 'stay': it.get('stayMin')}
                if it.get('leg'):
                    lg = it['leg']
                    x['leg'] = {'km': lg['km'], 'min': lg['min'], 'mode': lg['mode'], 'est': bool(lg['estimated'])}
                items.append(x)
            days.append({'start': d['start'], 'end': d['end'], 'roadKm': d.get('roadKm'), 'moveMin': d.get('moveMin'),
                         'est': bool(d.get('hasEstimate')), 'items': items})
        presets.append({'id': pr['id'], 'title': pr['title'], 'sub': pr['sub'], 'tagline': pr.get('tagline', ''),
                        'season': pr.get('season', ''), 'events': pr.get('events', []), 'days': days})
    events = [{'id': e['id'], 'name': e['name'], 'status': e['status'], 'start': e.get('start'), 'end': e.get('end'),
               'place': idk.get(e.get('place')), 'desc': e.get('desc', '')} for e in byc['events']]
    dishes = [{'id': x['id'], 'sgg': x['sgg'], 'name': x['name'], 'desc': x['desc'],
               'where': [idk[w] for w in x.get('where', []) if w in idk]} for x in byc['dishes']]
    regions = [{'id': x['id'], 'name': x['name'], 'one': x['one'], 'color': x['color']} for x in byc['regions']]

    def dump(path, obj):
        with open(os.path.join(APP, path), 'w', encoding='utf-8') as f:
            json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))

    dump('src/data/gen/places.gen.json', {'built': '2026-11-29 · build_app_data v0.1', 'gangneung': out_g, 'byc': out_b, 'photos': photos})
    dump('src/data/gen/byc.gen.json', {'regions': regions, 'presets': presets, 'events': events, 'dishes': dishes})
    dump('public/data/detail.json', detail)
    print(json.dumps(stats, ensure_ascii=False))


if __name__ == '__main__':
    main()
