// AtoA 시연 데모 · 05 취향 고르기 · 261129 v2.0
// 취향 카드를 누르면 고른 표시가 된다. 하나라도 고르면 아래에 '장소 보기'가 나오고, 장소는 07에서 담는다.
// v2.0: 디자인 기준 판 — 취향 뒤에 끼어들던 세부 장소 카드(06)와 '에서 나온 곳' 표시를 뺌. 아무것도 고르지 않았을 때는 아래 버튼을 두지 않음
import { Fragment } from 'react';
import { useNav } from '../nav';
import type { PhotoKey } from '../data/photos';
import type { IconName } from '../ui/iconData';
import { Bar, Btn, Circ, Foot, Ic, Ph, S } from '../ui/kit';
import { useStore } from '../state/store';

export const TASTES: [PhotoKey, string, IconName][] = [
  ['sunrise', '일출·해맞이', 'sun'], ['spa', '온천·스파', 'spa'], ['sea', '겨울 바다', 'pin'],
  ['cafe', '커피·카페', 'cup'], ['rail', '레일바이크·짚라인', 'train'], ['boat', '요트·서핑', 'compass'],
  ['walk', '바닷길 걷기', 'pin'], ['drive', '해안 드라이브', 'road'], ['history', '전통·역사', 'pin'],
  ['art', '전시·미디어아트', 'img'], ['market', '시장·먹거리', 'food'], ['photo', '촬영지·포토존', 'img'],
  ['class', '체험·클래스', 'cup'], ['forest', '숲·휴양', 'pin'], ['night', '별·야경', 'star'],
];
const RING: Record<string, string> = { sunrise: '#D2640F', spa: '#0B8F6A' };
export const SUBS: Record<string, { name: string; icon: IconName; kcls: string }[]> = {
  sunrise: [
    { name: '정동진 해변', icon: 'pin', kcls: 'k-pin' },
    { name: '탑스텐 호텔 루프탑 가든', icon: 'bed', kcls: 'k-bed' },
    { name: '강문해변 솟대다리', icon: 'pin', kcls: 'k-pin' },
    { name: '경포해변', icon: 'pin', kcls: 'k-pin' },
  ],
  spa: [
    { name: '금진온천', icon: 'spa', kcls: 'k-spa' },
    { name: '스카이베이 경포 사우나', icon: 'spa', kcls: 'k-spa' },
  ],
};


const ringst = (color: string, thick: boolean) => ({ boxShadow: thick ? `0 0 0 ${u3} #F4F5F7, 0 0 0 ${u6} ${color}` : `0 0 0 ${u2} #F4F5F7, 0 0 0 ${u4} ${color}` });
const u2 = 'calc(var(--u)*2px)';
const u3 = 'calc(var(--u)*3px)';
const u4 = 'calc(var(--u)*4px)';
const u6 = 'calc(var(--u)*6px)';

function Checked({ label, color, size = 14 }: { label: string; color: string; size?: number }) {
  return <span className="row" style={S('gap: 3u')}><span style={{ display: 'flex', color }}><Ic n="check" s={size} w={3} /></span>{label}</span>;
}

export function Taste() {
  const nav = useNav();
  const { s, d } = useStore();
  const any = s.tastes.length > 0;
  return (
    <Ph soft>
      <Bar title="액티비티" onBack={nav.back} />
      <main className="body" style={S('gap: 18u')}>
        <div className="col" style={S('gap: 6u')}>
          <h2 className="h2">이번 여행에서<br />무엇을 하고 싶으신가요?</h2>
          <span className="t13 sec">좋아하는 것만 고르면 맞는 장소를 바로 옆에 모아 드려요. 몇 개든 골라도 돼요.</span>
        </div>
        <div className="g3">
          {TASTES.map(([key, label, icon]) => {
            const on = s.tastes.includes(key);
            const color = RING[key] || '#1470B8';
            return (
              <Fragment key={key}>
                <button type="button" className="tc" aria-pressed={on} style={on ? { fontWeight: 700 } : undefined} onClick={() => d({ t: 'taste', key })}>
                  <Circ size={92} photo={key} icon={icon} style={on ? ringst(color, true) : undefined} />
                  {on ? <Checked label={label} color={color} /> : <span>{label}</span>}
                </button>
              </Fragment>
            );
          })}
        </div>
      </main>
      {any ? <Foot><Btn k="p" onClick={() => nav.go('s07')}>장소 보기</Btn></Foot> : null}
    </Ph>
  );
}
