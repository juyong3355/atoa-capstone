#!/usr/bin/env python3
# AtoA 시연 데모 · 앱 데이터 만들기 (사진 있는 강릉 장소만) · 261129 v0.2
# v0.1(build_app_data.py)이 만든 app_261129_v1.3의 데이터에서, 디자인 기준 판(v2.1)에 실을 것만 골라 옮긴다.
#   규칙 (대표 결정 2026-11-29): 관광공사 사진이 있는 곳만 싣는다. 사진이 없는 곳은 목록 · 지도 · 찾기 어디에도 나오지 않는다.
#   범위: 강릉만 (봉화·영양·청송은 다음 판)
#   시나리오 장소와 같은 곳(scn)은 앱에 실린 시나리오 사진을 쓰므로 남긴다.
# 쓰는 법: python3 build_photo_only.py <app_261129_v1.3 폴더> <새 앱 폴더>
import json, os, shutil, sys

src, dst = sys.argv[1], sys.argv[2]
gen = json.load(open(os.path.join(src, 'src/data/gen/places.gen.json'), encoding='utf-8'))
detail = json.load(open(os.path.join(src, 'public/data/detail.json'), encoding='utf-8'))

keep = [r for r in gen['gangneung'] if r.get('scn') or r.get('photo')]
keys = sorted({r['photo'] for r in keep if r.get('photo')})
photos = {k: gen['photos'][k] for k in keys if k in gen['photos']}
missing = [k for k in keys if not os.path.exists(os.path.join(src, 'public/photo/s', k + '.jpg'))]
if missing:
    sys.exit('사진 파일 없음: ' + ', '.join(missing[:10]))

os.makedirs(os.path.join(dst, 'src/data/gen'), exist_ok=True)
os.makedirs(os.path.join(dst, 'public/data'), exist_ok=True)
os.makedirs(os.path.join(dst, 'public/photo/s'), exist_ok=True)
out = {'built': gen['built'], 'rule': '사진 있는 강릉 장소만 (build_photo_only.py 261129 v0.2)', 'gangneung': keep, 'photos': photos}
json.dump(out, open(os.path.join(dst, 'src/data/gen/places.gen.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
names = {r['k'] for r in keep}
json.dump({k: v for k, v in detail.items() if k in names}, open(os.path.join(dst, 'public/data/detail.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
for k in keys:
    shutil.copyfile(os.path.join(src, 'public/photo/s', k + '.jpg'), os.path.join(dst, 'public/photo/s', k + '.jpg'))

total = len(gen['gangneung'])
food = [r for r in keep if r['kind'] == 'food']
print(f"강릉 {total}곳 → {len(keep)}곳 (맛집 {len(food)}, 그 밖 {len(keep) - len(food)}; 시나리오와 같은 곳 {sum(1 for r in keep if r.get('scn'))}곳 포함)")
print(f"사진 {len(keys)}장, 상세 글 {len([k for k in detail if k in names])}건")
