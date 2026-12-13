// AtoA 시연 데모 · 21 모아 보기 · 22 좋아요 저장소 · 261125 v0.8 (v0.8: 모아 보기 '전체' = 여행 도구 10가지 현황, 시안 v4.5)
import { useState } from 'react';
import { useNav } from '../nav';
import { useToast } from '../App';
import { TRIP_TOOLS } from '../data/tools';
import { ME, place, type Who } from '../data/places';
import { Av, AvStack, Bar, Btn, Chips, Foot, Heart, Ic, josa, Ph, S, Seg, Sq, Sqf, Tag } from '../ui/kit';
import { iLike, isFood, isPicked, likers, pickedActs, pickedEats, useStore } from '../state/store';

function LibRow({ who, name }: { who: Who; name: string }) {
  const { d } = useStore();
  return (
    <div className="card row" style={S('padding: 10u')}>
      <Sq size={56} name={name} />
      <div className="col grow" style={S('gap: 2u')}>
        <span className="h3">{name}</span>
        <span className="row t13 sec" style={S('gap: 5u')}><Av who={who} small />{who} 님이 추가됨 · {place(name).area}</span>
      </div>
      {who === ME ? <Btn k="g" m onClick={() => d({ t: 'unpick', name })}>빼기</Btn> : null}
    </div>
  );
}

/** 모아 보기 '전체': 여행 도구 10가지를 한 줄씩 (시안 v4.5 21) */
function ToolStatus({ onTab }: { onTab: (t: number) => void }) {
  const toast = useToast();
  const nav = useNav();
  const { s } = useStore();
  const acts = pickedActs(s);
  const eats = pickedEats(s);
  const who = (l: [string, Who][]) => [...new Set(l.map(([, w]) => w))].join(' · ');
  const row = (label: string): [string, 'done' | 'count' | string, () => void] => {
    switch (label) {
      case '날짜조율': return ['12.31 (목) – 1.1 (금) · 1박 2일', 'done', () => toast('날짜는 12.31–1.1로 정해졌어요')];
      case '여행지': return ['강원 강릉 · 투표로 정함', 'done', () => onTab(3)];
      case '숙소': return ['탑스텐 호텔 · 12.31–1.1 · 3명', 'done', () => onTab(3)];
      case '맛집': return [eats.length ? `${eats.length}곳 추가됨 · ${who(eats)}` : '아직 추가한 곳이 없어요', 'count', () => onTab(2)];
      case '액티비티': return [acts.length ? `${acts.length}곳 추가됨 · ${who(acts)}` : '아직 추가한 곳이 없어요', 'count', () => onTab(1)];
      case '위치공유': return ['여행 중에 켤 수 있어요', '여행 중', () => toast(`${josa(label, "은")} 준비 중이에요`)];
      case '정산': return ['영수증을 올려 나눠요', '정산', () => nav.go('rsettle')]; // v2.3: 이 방의 정산으로
      default: return ['아직 없어요', '아직', () => toast(`${josa(label, "은")} 준비 중이에요`)];
    }
  };
  return (
    <section className="card col" aria-label="여행 도구 10가지" style={S('gap: 0; padding: 4u 14u; flex: none')}>
      {TRIP_TOOLS.map(([icn, label], i) => {
        const [sub, right, go] = row(label);
        const n = label === '맛집' ? eats.length : acts.length;
        return (
          <div key={label}>
            {i ? <div className="dv" style={S('margin-left: 52u')} /> : null}
            <button type="button" className="lr" onClick={go} style={S('width: 100%; min-height: 54u; gap: 12u; border: 0; background: none; padding: 0; text-align: left; font: inherit')}>
              <span className="tool" style={S('width: 40u; height: 40u; border-radius: 12u; flex: none')}><Ic n={icn} s={20} w={1.8} /></span>
              <span className="col grow" style={S('gap: 0; min-width: 0')}><span className="b6">{label}</span><span className="t13 sec el">{sub}</span></span>
              {right === 'done' ? <span className="row t13 ink b6" style={S('gap: 2u; flex: none')}><Ic n="check" s={13} w={3} />정함</span>
                : right === 'count' ? <span className="row t13 b6" style={S('gap: 2u; flex: none')}>{n}곳<span className="sec" style={{ display: 'flex' }}><Ic n="chev" s={16} /></span></span>
                : <Tag>{right}</Tag>}
            </button>
          </div>
        );
      })}
    </section>
  );
}

/** tab: '전체' · '액티비티' · '맛집' · '여행지·숙소' (방 메뉴의 칸에서 열 때) */
export function Library({ tab: tab0 = '전체' }: { tab?: string }) {
  const nav = useNav();
  const { s } = useStore();
  const acts = pickedActs(s);
  const eats = pickedEats(s);
  const liked = Object.values(s.likes).filter((l) => l.length).length;
  const tabs = ['전체', `액티비티 ${acts.length}`, `맛집 ${eats.length}`, '여행지·숙소', `좋아요 ${liked}`];
  const [tab, setTab] = useState(() => Math.max(0, ['전체', '액티비티', '맛집', '여행지·숙소'].indexOf(tab0)));
  const rows = tab === 1 ? acts : tab === 2 ? eats : [];
  return (
    <Ph soft>
      <Bar title="모아 보기" onBack={nav.back} />
      <main className="body">
        <Chips items={tabs} on={tabs[tab]} onPick={(t) => (t.startsWith('좋아요') ? nav.go('s22') : setTab(tabs.indexOf(t)))} />
        <span className="t13 sec">{tab === 0 ? '여행 도구 10가지에서 정한 것과 모인 것을 한눈에 봐요.' : '여행방에 모인 것을 보고 정리하는 곳이에요. 내가 추가한 것은 뺄 수 있어요.'}</span>
        {tab === 0 ? <ToolStatus onTab={setTab} /> : tab === 3 ? (
          <>
            {[['강원 강릉', '여행지 · 투표로 정함', 'gpd'], ['탑스텐 호텔', '숙소 · 12.31–1.1 · 3명', 'topsten']].map(([n, sub, ph]) => (
              <div key={n} className="card row" style={S('padding: 10u')}>
                <Sq size={56} name={n} photo={ph as 'gpd'} />
                <div className="col grow" style={S('gap: 2u')}><span className="h3">{n}</span><span className="t13 sec">{sub}</span></div>
                <span className="row t13 ink b6" style={S('gap: 2u')}><Ic n="check" s={13} w={3} />정함</span>
              </div>
            ))}
          </>
        ) : rows.length ? (
          rows.map(([n, w]) => <LibRow key={n} who={w} name={n} />)
        ) : (
          <div className="flat t13 sec">아직 추가한 곳이 없어요.</div>
        )}
      </main>
      <Foot>
        <Btn k="s" onClick={() => nav.go(tab === 2 ? 's10' : 's05')}>더 추가</Btn>
        <Btn k="p" icon="spark" onClick={() => nav.go('s13')}>AI 동선 만들기</Btn>
      </Foot>
    </Ph>
  );
}

const ORDER_ACT = ['정동진 해변', '경포대', '강릉항 요트 세일링', '금진온천', '정동진 레일바이크', '모래시계공원', '안목 커피거리'];
const ORDER_EAT = ['고기랑조개랑', '정동진밥집', '정동진 바다마을횟집', '해마루'];

export function LikeTile({ name }: { name: string }) {
  const { s, d } = useStore();
  const L = likers(s, name);
  const picked = isPicked(s, name);
  return (
    <div className="tile">
      <Sqf name={name} />
      <span className="nm el" style={S('font-size: 12.5u; line-height: 17u')}>{name}</span>
      <span className="row" style={S('justify-content: space-between; gap: 4u')}>
        <span className="row" style={S('gap: 5u')}><AvStack names={L} /><span className="t13 b6">{L.length}</span></span>
        <Heart variant="e" on={iLike(s, name)} onClick={() => d({ t: 'like', name })} />
      </span>
      {picked ? (
        <span className="t13 ink b6 row" style={S('gap: 2u; min-height: 24u')}><Ic n="check" s={13} w={3} />추가</span>
      ) : (
        <button type="button" className="t13 ink b6" style={S('border: 0; background: none; padding: 0; min-height: 24u; text-align: left')} onClick={() => d({ t: 'pick', name })}>추가</button>
      )}
    </div>
  );
}

function LikeGroup({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="col" style={S('gap: 6u')}>
      <h2 className="h3">{title} <span className="sec" style={{ fontWeight: 500 }}>{items.length}</span></h2>
      <div className="g3" style={S('gap: 10u 10u')}>{items.map((x) => <LikeTile key={x} name={x} />)}</div>
    </div>
  );
}

export function Likes() {
  const nav = useNav();
  const { s } = useStore();
  const all = Object.keys(s.likes).filter((n) => likers(s, n).length);
  const sorted = (order: string[], list: string[]) => [...order.filter((n) => list.includes(n)), ...list.filter((n) => !order.includes(n))];
  const mineAll = all.filter((n) => iLike(s, n));
  const [who, setWho] = useState<'room' | 'me'>('room');
  const base = who === 'room' ? all : mineAll;
  const acts = sorted(ORDER_ACT, base.filter((n) => !isFood(n)));
  const eats = sorted(ORDER_EAT, base.filter(isFood));
  const chips = [`전체 ${base.length}`, `액티비티 ${acts.length}`, `맛집 ${eats.length}`, '숙소', '여행지'];
  const [chip, setChip] = useState(0);
  const segItems = [`우리 여행방 ${all.length}`, `내 좋아요 ${mineAll.length}`];
  return (
    <Ph>
      <Bar title="좋아요 저장소" onBack={nav.back} />
      <main className="body" style={S('gap: 12u')}>
        <Seg items={segItems} on={segItems[who === 'room' ? 0 : 1]} onPick={(t) => setWho(t === segItems[0] ? 'room' : 'me')} />
        <Chips items={chips} on={chips[chip]} onPick={(t) => setChip(chips.indexOf(t))} />
        {chip === 0 || chip === 1 ? <LikeGroup title="액티비티" items={acts} /> : null}
        {chip === 0 || chip === 2 ? <LikeGroup title="맛집" items={eats} /> : null}
        {chip >= 3 ? <div className="flat t13 sec">아직 좋아요를 누른 {chip === 3 ? '숙소' : '여행지'}가 없어요.</div> : null}
      </main>
      <Foot><Btn k="s" onClick={() => nav.go('s07')}>장소 더 보기</Btn></Foot>
    </Ph>
  );
}
