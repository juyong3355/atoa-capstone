#!/usr/bin/env python3
# AtoA 시연 데모 · 앱 데이터에 봉화·영양·청송(BYC) 더하기 (사진 있는 곳만) · 261129 v0.3
# v2.5(커뮤니티) 판: 커뮤니티의 군 채널 · BYC 코스 · 코스로 시작한 새 여행방이 BYC 장소를 씀.
#   규칙은 v0.2와 같음 (대표 결정 2026-11-29): 관광공사 사진이 있는 곳만 싣는다. 사진이 없는 곳은 '위치 확인 필요'로만 보인다.
#   강릉 데이터(gangneung)는 v2.4 앱의 것을 그대로 두고 byc만 더한다. byc.gen.json(프리셋 · 행사 · 음식)은 v1.4의 것을 그대로 쓴다.
# 쓰는 법: python3 add_byc_photo_only.py <app_261129_v1.3 폴더> <app_261129_v1.4 폴더> <새 앱 폴더>
import json, os, shutil, sys

v13, v14, dst = sys.argv[1], sys.argv[2], sys.argv[3]
src_gen = json.load(open(os.path.join(v13, 'src/data/gen/places.gen.json'), encoding='utf-8'))
src_detail = json.load(open(os.path.join(v13, 'public/data/detail.json'), encoding='utf-8'))
gen_p = os.path.join(dst, 'src/data/gen/places.gen.json')
det_p = os.path.join(dst, 'public/data/detail.json')
gen = json.load(open(gen_p, encoding='utf-8'))
detail = json.load(open(det_p, encoding='utf-8'))

keep = [r for r in src_gen['byc'] if r.get('photo')]
keys = sorted({r['photo'] for r in keep})
for k in keys:
    if k in src_gen['photos']:
        gen['photos'][k] = src_gen['photos'][k]
    shutil.copyfile(os.path.join(v13, 'public/photo/s', k + '.jpg'), os.path.join(dst, 'public/photo/s', k + '.jpg'))
gen['byc'] = keep
gen['rule'] = '사진 있는 강릉 · 봉화 · 영양 · 청송 장소만 (build_photo_only.py v0.2 + add_byc_photo_only.py 261129 v0.3)'
for r in keep:
    if r['k'] in src_detail:
        detail[r['k']] = src_detail[r['k']]
json.dump(gen, open(gen_p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
json.dump(detail, open(det_p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
shutil.copyfile(os.path.join(v14, 'src/data/gen/byc.gen.json'), os.path.join(dst, 'src/data/gen/byc.gen.json'))
print(f"BYC {len(src_gen['byc'])}곳 → {len(keep)}곳 (사진 {len(keys)}장), 상세 글 {sum(1 for r in keep if r['k'] in src_detail)}건")
