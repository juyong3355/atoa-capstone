// AtoA 시연 데모 · ① 여행방 (01 · 01-2 · 02 · 03 · 17) · 261129 v2.5 (v2.5: 커뮤니티 — 코스로 시작한 새 방의 대화 · 코스 공동 계획 띠 · 도구 패널의 '다른 사람의 코스 가져오기' · 방 이름 · 인원을 지금 방 기준으로, v1.4에서 옮김) · v2.0 (v2.0: 디자인 기준 판 — 추가한 곳 카드(사진 묶음) · 일행이 말을 건네는 흐름(입력 중 → 새 말풍선) · 여행현황 띠(정한 것 · 추가한 수 · AI 동선 만들기 · 추가했어요 효과) · 입력창 아래 여행 도구 패널 · 방 메뉴에서 모아 보기 칸을 뺌, v0.2: 뒤로 → 홈, v0.4: 뒤로 → 들어온 곳(홈 또는 채팅 목록), v0.7: 추가 알림을 종류마다 한 줄로, v0.8: + 도구를 홈과 같은 10가지로 · 모아 보기 칸은 그 칩으로, v1.1: 계획하기 뒤 여행현황 띠 · 알림 한 줄, 메뉴 아래 줄 v1.1)
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useToast } from '../App';
import { useNav } from '../nav';
import { AVC, place, TRIPS, type Who } from '../data/places';
import { withScen } from '../datecoord/model';
import { person } from '../data/social';
import { course } from '../data/community';
import type { IconName } from '../ui/iconData';
import { TRIP_TOOLS } from '../data/tools';
import { Av, bg, Btn, Circ, Deck, Ic, josa, Ph, photoOf, S, Sq, Tag, Traveler } from '../ui/kit';
import { toolIcon } from '../ui/toolIcon';
import { pickedActs, pickedEats, useStore, type State } from '../state/store';
import { flow } from '../state/flow';
import { useGroupPlan, usePlan } from './planHooks';

/** v2.5: 방 인원 (코스로 시작한 새 방은 만들 때 고른 인원) */
export const roomSize = (s: State) => s.social.trips.find((x) => x.id === s.trip)?.members ?? 3;
export function ChatHead() {
  const nav = useNav();
  const { s } = useStore();
  return (
    <header className="bar">
      <button type="button" className="ib" aria-label="뒤로" onClick={() => (nav.depth > 1 ? nav.back() : nav.root())}><Ic n="back" s={24} /></button>
      <h1 className="el">{withScen(s.trip, TRIPS[s.trip].name)} <span className="sec" style={{ fontWeight: 500 }}>{roomSize(s)}</span></h1>
      <button type="button" className="ib" aria-label="방 메뉴" onClick={() => nav.go('s03')}><Ic n="menu" s={24} /></button>
    </header>
  );
}

export const SysLine = ({ children }: { children: ReactNode }) => <span className="sys">{children}</span>;
export const Bub = ({ children }: { children: ReactNode }) => <div className="bub" style={{ maxWidth: '100%' }}>{children}</div>;
export function Msg({ who, children }: { who: Who; children: ReactNode }) {
  return (
    <div className="msg">
      <Av who={who} />
      <div className="col" style={S('gap: 4u; max-width: 78%')}>
        <span className="t12 sec">{who}</span>
        {children}
      </div>
    </div>
  );
}
export const Me = ({ children }: { children: ReactNode }) => <div className="col" style={S('align-items: flex-end; gap: 6u')}>{children}</div>;

type PickKind = '액티비티' | '맛집';

// v2.0: 추가한 곳 사진 묶음 — 1장은 크게, 3장은 첫 장을 넓게, 5장부터는 넷째 칸에 '+N'. 누르면 사진 크게 보기(09)
function PhotoGrid({ places }: { places: string[] }) {
  const nav = useNav();
  const n = places.length;
  return (
    <div className={'pmg' + (n === 1 ? ' one' : n === 3 ? ' three' : '')}>
      {places.slice(0, 4).map((p, i) => {
        const ph = photoOf(p);
        return (
          <a key={p} className="pmt" onClick={() => nav.go('s09', { name: p })} aria-label={p + ' 사진 보기'} style={ph ? bg(ph) : undefined}>
            <span className="pmn">{p}</span>
            {i === 3 && n > 4 ? <span className="pmm">+{n - 4}</span> : null}
          </a>
        );
      })}
    </div>
  );
}

// v2.0: 추가한 곳 카드 — 3D 아이콘 + '액티비티 N곳을 추가했어요' + 권역 + 사진 묶음. me: 내가 추가한 카드(오른쪽, 푸른 바탕)
function PackCard({ kind, places, me = false }: { kind: PickKind; places: string[]; me?: boolean }) {
  const areas = [...new Set(places.map((n) => (place(n).area || '').split('·')[0].trim()).filter(Boolean))].join(' · ');
  return (
    <div className={'pkc' + (me ? ' me' : '')}>
      <div className="pkh">
        <img src={`./img/ic-${kind === '맛집' ? 'food' : 'act'}.png`} alt="" className="pki" />
        <span className="col" style={{ gap: 0, minWidth: 0 }}>
          <b>{kind} {places.length}곳을 추가했어요</b>
          <span className="t12 sec el">{areas}</span>
        </span>
      </div>
      <PhotoGrid places={places} />
    </div>
  );
}

// v2.0: 일행이 말을 건네는 흐름 — v 0: 아직 없음, 1: 입력 중(점 세 개), 2: 방금 올라온 말풍선(올라오는 효과), 3: 이미 본 말풍선
const Typing = () => <div className="bub tdots" aria-label="입력 중"><span><i /><i /><i /></span></div>;
const say = (who: Who, v: number, text: string) =>
  v >= 1 ? <Msg who={who}>{v === 1 ? <Typing /> : <div className={v === 2 ? 'bub nin' : 'bub'} style={{ maxWidth: '100%' }}>{text}</div>}</Msg> : null;

// on: 이번에 새로 말을 건넬 차례, shown: 이미 건넨 말(바로 보여 줌). delay 뒤 입력 중, 1초 뒤 말풍선 — 끝나면 onDone으로 기억
function useSay(on: boolean, shown: boolean, onDone: () => void, delay = 700) {
  const [v, setV] = useState(shown ? 3 : 0);
  useEffect(() => {
    if (!on) return;
    const ts = ([[delay, 1], [delay + 1000, 2]] as const).map(([ms, x]) => window.setTimeout(() => {
      setV(x);
      if (x === 2) onDone();
    }, ms));
    return () => ts.forEach((t) => window.clearTimeout(t));
  }, []);
  return v;
}

// v2.5: 커뮤니티 코스로 시작한 방의 시작 줄 (v1.4에서 옮김)
function ChatCustom() {
  const { s } = useStore();
  const t = TRIPS[s.trip];
  const c = course(t.courseId || '');
  if (t.noDest || t.fromDates) {
    // v2.5: 날짜만 정해진 방 — 일행 소개, 날짜, 여행지는 커뮤니티 코스로 정함
    return (
      <>
        <SysLine>{(t.homes || []).join(' · ')} — 3명이 함께해요</SysLine>
        <SysLine>날짜가 {t.datesLong}로 정해졌어요</SysLine>
        <Msg who="수진"><Bub>날짜는 정했고 이제 어디 갈지만 정하면 돼! 커뮤니티에 괜찮은 코스 있으면 가져와 보자</Bub></Msg>
        {t.fromDates && c ? <SysLine>{`주용 님이 코스 '${c.title}'${/[가-힣]/.test(c.title.slice(-1)) && (c.title.charCodeAt(c.title.length - 1) - 0xac00) % 28 ? '을' : '를'} 가져와 여행지를 ${josa(t.where, '으로')} 정했어요`}</SysLine> : <SysLine>여행지는 아직이에요 · + 를 눌러 '다른 사람의 코스 가져오기'</SysLine>}
      </>
    );
  }
  return (
    <>
      <SysLine>{c ? `코스 '${c.title}'로 시작한 여행방이에요 · 추가한 곳에 코스의 장소가 들어 있어요` : '여행방을 만들었어요'}</SysLine>
      <SysLine>날짜 {TRIPS[s.trip].dates} · 숙소는 아직이에요</SysLine>
    </>
  );
}

function Chat0({ ng = 0 }: { ng?: number }) {
  const { s } = useStore();
  if (TRIPS[s.trip]?.custom) return <ChatCustom />;
  return (
    <>
      <SysLine>날짜 · 여행지 · 숙소가 정해져 있어요</SysLine>
      <Msg who="수진"><Bub>모래시계공원이랑 경포대 추가해 뒀어</Bub><PackCard kind="액티비티" places={['모래시계공원', '경포대']} /></Msg>
      <Msg who="민수"><Bub>나는 맛집 두 군데 추가해 놨어</Bub><PackCard kind="맛집" places={['정동진 바다마을횟집', '해마루']} /></Msg>
      <Me><div className="bub me">좋아, 나도 골라 볼게</div></Me>
      {say('수진', ng, '너도 하고 싶은 액티비티 있으면 골라 줘')}
    </>
  );
}

const DONE_CHIP = S('height: 26u; padding: 0 9u 0 7u; border-radius: 999px; font-size: 12u; font-weight: 700; gap: 2u');
const COUNT_CHIP = S('height: 26u; padding: 0 9u; border-radius: 999px; font-size: 12u; font-weight: 600; gap: 3u');

// ov: 도구 패널 · 방 메뉴가 열려 있음(효과를 미룸), hai: 'AI 동선 만들기'를 짚어 줌
// 앱 댓글 11/30: 따라하기 안내 칩과 짚는 단추를 점선으로 이어 어디를 누를지 확실하게
function CoachLink({ coach, label }: { coach: RefObject<HTMLElement>; label: string }) {
  const [g, setG] = useState<null | { x1: number; y1: number; x2: number; y2: number }>(null);
  useLayoutEffect(() => {
    let id = 0;
    const t0 = performance.now();
    const f = () => {
      const c = coach.current;
      const ph = c?.closest('.ph');
      const b = ph ? [...ph.querySelectorAll('.band .btn')].find((e) => e.textContent?.includes(label)) : undefined;
      if (c && ph && b) {
        const P = ph.getBoundingClientRect(), B = b.getBoundingClientRect(), C = c.getBoundingClientRect();
        const x1 = B.right - 22 - P.left; // 단추 오른쪽 끝 쪽으로 내려 아래 칩(맛집 n)과 겹치지 않게
        const n = { x1, y1: B.bottom - P.top + 8, x2: Math.min(Math.max(x1, C.left + 14 - P.left), C.right - 14 - P.left), y2: C.top - P.top - 2 };
        setG((o) => (o && Math.abs(o.x1 - n.x1) + Math.abs(o.y1 - n.y1) + Math.abs(o.x2 - n.x2) + Math.abs(o.y2 - n.y2) < 0.5 ? o : n));
      }
      if (performance.now() - t0 < 1200) id = requestAnimationFrame(f);
    };
    f();
    window.addEventListener('resize', f);
    return () => { cancelAnimationFrame(id); window.removeEventListener('resize', f); };
  }, [coach, label]);
  if (!g || g.y2 <= g.y1) return null;
  return (
    <svg aria-hidden className="nin" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 4, overflow: 'visible' }}>
      <line x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} stroke="rgba(79,94,111,.5)" strokeWidth={2} strokeDasharray="4 4" strokeLinecap="round" />
      <circle cx={g.x1} cy={g.y1} r={3.5} fill="rgba(79,94,111,.5)" />
    </svg>
  );
}
function Band({ ov, hai = false }: { ov?: 'tools' | 'menu'; hai?: boolean }) {
  const nav = useNav();
  const { s } = useStore();
  const gp = useGroupPlan();
  const myActs = pickedActs(s).filter(([, w]) => w === '주용').map(([n]) => n);
  const myEats = pickedEats(s).filter(([, w]) => w === '주용').map(([n]) => n);
  // v2.0: 추가하고 돌아오면 띠 위에 '액티비티 N곳을 추가했어요'를 3초 동안 보여 줌 (액티비티 → 맛집 순서로)
  const [fx, setFx] = useState<{ k: PickKind; n: string[] } | null>(null);
  useEffect(() => {
    if (ov) return;
    const q: { k: PickKind; n: string[] }[] = [];
    if (myActs.length > flow.seenActs) q.push({ k: '액티비티', n: myActs });
    if (myEats.length > flow.seenEats) q.push({ k: '맛집', n: myEats });
    flow.seenActs = myActs.length;
    flow.seenEats = myEats.length;
    const ts: number[] = [];
    q.forEach((x, i) => {
      ts.push(window.setTimeout(() => setFx(x), 250 + i * 3100));
      ts.push(window.setTimeout(() => setFx(null), 250 + i * 3100 + 3000));
    });
    return () => ts.forEach((t) => window.clearTimeout(t));
  }, []);
  if (s.group && s.cplan) {
    // v2.5: 커뮤니티 코스를 다시 짜 정한 공동 계획
    const c = course(s.cplan.courseId);
    return (
      <a className="band" onClick={() => nav.go('s18')} aria-label="여행현황, 코스에서 가져온 공동 계획">
        <Circ size={36} icon="map" cls="wh" isz={18} />
        <span className="col grow" style={{ gap: 0, minWidth: 0 }}>
          <span className="b6">여행현황</span>
          <span className="t13 sec el">공동 계획 · 코스에서 가져옴 · {c?.title}</span>
        </span>
        <Tag style={{ background: '#E0F4F0', color: '#0A7F73', fontWeight: 600 }}>{s.cplan.days.flat().length}곳</Tag>
        <Ic n="chev" s={18} />
      </a>
    );
  }
  if (s.group) {
    // v1.1: 계획하기 뒤의 띠 — 공동 계획을 보여 주고 누르면 18 (시안 v4.7 01-3)
    return (
      <a className="band" onClick={() => nav.go('s18')} aria-label={`여행현황, 공동 계획 ${gp.order} ${gp.name}`}>
        <Circ size={36} icon="map" cls="wh" isz={18} />
        <span className="col grow" style={{ gap: 0, minWidth: 0 }}>
          <span className="b6">여행현황</span>
          <span className="t13 sec el">공동 계획 · {gp.order} · {gp.name}</span>
        </span>
        <Tag style={{ background: '#E0F4F0', color: '#0A7F73', fontWeight: 600 }}>동선 {gp.st.n}곳</Tag>
        <Ic n="chev" s={18} />
      </a>
    );
  }
  // v2.0: 띠 한 장에 여행현황 · 'AI 동선 만들기' · 정한 것(날짜 · 여행지 · 숙소)과 추가한 수(액티비티 · 맛집)를 함께
  const ti = TRIPS[s.trip];
  const steps: [string, number][] = [['날짜', -1], ['여행지', ti.noDest ? 0 : -1], ['숙소', ti.hotel ? -1 : 0], ['액티비티', s.trip === 'gangneung2' ? pickedActs(s).length : myActs.length], ['맛집', s.trip === 'gangneung2' ? pickedEats(s).length : myEats.length]]; // 12/01 팀원 수정본(ps3) 반영: 발표 시나리오 방은 일행 전체 수
  return (
    <div className={'band' + (fx ? ' bfx' : '')} style={S('flex-direction: column; align-items: stretch; gap: 10u')}>
      {fx ? (
        <div key={fx.k + fx.n.length} className="bfxo" role="status">
          <span className="row">{fx.n.slice(0, 3).map((n, i) => <Sq key={n} size={60} name={n} style={{ boxShadow: '0 0 0 3px #FFFFFF', ...(i ? S('margin-left: -16u') : {}) }} />)}</span>
          <span>{fx.k} {fx.n.length}곳을 추가했어요</span>
        </div>
      ) : null}
      <div className="row" style={S('gap: 10u')}>
        <a className="row grow" onClick={() => nav.go('s12')} style={S('gap: 10u; color: inherit; min-width: 0')}>
          <Circ size={36} icon="map" cls="wh" isz={18} />
          <span className="col grow" style={{ gap: 0, minWidth: 0 }}>
            <span className="row b6" style={S('gap: 2u')}>여행현황<Ic n="chev" s={16} /></span>
            <span className="t13 sec el">{ti.dates} · {ti.where} · {ti.hotelName}</span>
          </span>
        </a>
        <Btn k="p" icon="spark" m onClick={() => nav.go('s13')} style={hai ? { boxShadow: '0 0 0 3px #FFFFFF, 0 0 0 6px #0E1C2B' } : undefined}>AI 동선 만들기</Btn>
      </div>
      <div className="row" style={S('gap: 4u; flex-wrap: wrap')}>
        {steps.map(([l, c]) => (c < 0 ? (
          <span key={l} className="row" style={{ ...DONE_CHIP, background: '#1470B8', color: '#FFFFFF' }}><Ic n="check" s={12} w={3} />{l}</span>
        ) : (
          <span key={l} className="row" style={{ ...COUNT_CHIP, background: '#FFFFFF', color: c ? '#0F5E9C' : '#6A7886', boxShadow: `inset 0 0 0 1px ${c ? '#9CC3E4' : '#B9C6D3'}` }}>
            {l}<span style={{ fontWeight: 800 }}>{c}</span>
          </span>
        )))}
      </div>
    </div>
  );
}

function ShareCard() {
  const nav = useNav();
  const { s } = useStore();
  const viewing = usePlan();
  const gp = useGroupPlan();
  const plan = s.group ? gp : viewing; // 계획을 정한 뒤에는 그 안
  return (
    <>
      <div className="card col" style={S('gap: 8u; width: 292u')}>
        <a className="row" onClick={() => nav.go('s16')} aria-label="동선 크게 보기" style={S('gap: 6u; color: #0E1C2B; min-height: 44u; margin: -11u 0')}>
          <Ic n="spark" s={18} />
          <span className="b6 grow">주용 님의 AI 동선</span>
          <Tag k="b">{plan.name}</Tag>
          <span className="sec" style={{ display: 'flex', flex: 'none' }}><Ic n="chev" s={16} /></span>
        </a>
        <span className="t13 sec">장소 {plan.st.n}곳 · 이동 {plan.st.move} · 1인 예상 {plan.st.per}</span>
        <Deck names={[...plan.n1, ...plan.n2]} w={150} h={150} sub="12.31 10:30 도착" total={plan.n1.length + plan.n2.length} />
        <span className="t13 sec el">{plan.n1.slice(0, 4).map((n) => place(n).short || n).join(' → ')} → …</span>
      </div>
      <span className="chip pl" style={S('padding: 0 10u 0 8u; gap: 4u')}>
        <Ic n="thumb" s={16} />
        <Av who="수진" small /><Av who="민수" small />
        <span className="t13 b6">2</span>
      </span>
    </>
  );
}

// v0.7: 추가 알림은 종류마다 하나로 줄임. v2.0: 한 줄 알림 대신 내 쪽(오른쪽)에 추가한 곳 카드로
const PickLine = ({ kind, names }: { kind: PickKind; names: string[] }) => <Me><PackCard kind={kind} places={names} me /></Me>;

// v1.1: 공동 계획을 정했다는 알림 한 줄 (시안 v4.7 01-3)
function GroupLine() {
  const gp = useGroupPlan();
  return <span className="sys">주용 님이 {gp.order} · {josa(gp.name, '으로')} 공동 계획을 정했어요</span>;
}

// mg · ag: 민수 · 수진이 말을 건네는 단계 (useSay)
function MyLines({ shared, mg = 0, ag = 0 }: { shared: boolean; mg?: number; ag?: number }) {
  const { s } = useStore();
  const acts = pickedActs(s).filter(([, w]) => w === '주용').map(([n]) => n);
  const eats = pickedEats(s).filter(([, w]) => w === '주용').map(([n]) => n);
  return (
    <>
      {acts.length ? <PickLine kind="액티비티" names={acts} /> : null}
      {say('민수', mg, acts.length ? '좋다, 너도 맛집 하나 골라 줘' : '너도 맛집 하나 골라 줘')}
      {eats.length ? <PickLine kind="맛집" names={eats} /> : null}
      {!shared && eats.includes('고기랑조개랑') ? <Msg who="수진"><Bub>거기 모래시계공원 바로 옆이네. 좋다</Bub></Msg> : null}
      {eats.length ? say('수진', ag, 'AI한테 동선 짜 달라고 해 보자') : null}
      {shared && !s.cplan ? <Me><div className="bub me">동선 만들어 봤어. 어때?</div><ShareCard /></Me> : null}
      {s.cshared && !s.cplan ? <Me><div className="bub me">이 코스 우리 날짜에 맞게 다시 짜 봤어</div><span className="sys">주용 님이 코스 '{course(s.cshared)?.title}'를 공유했어요</span></Me> : null}
      {s.group ? (s.cplan ? <span className="sys">주용 님이 코스 '{course(s.cplan.courseId)?.title}'로 공동 계획을 정했어요</span> : <GroupLine />) : null}
    </>
  );
}

// v2.0: + 를 누르면 입력창 아래로 여행 도구 패널이 열림 (예전의 아래 시트 대신). 다시 누르면 닫힘
function InBar({ hl, open = false }: { hl: boolean; open?: boolean }) {
  const nav = useNav();
  return (
    <div className="kwrap">
      <div className="inbar">
        <button type="button" className={'plus' + (hl ? ' hl' : '') + (open ? ' open' : '')} aria-label={open ? '여행 도구 닫기' : '여행 도구 열기'} aria-expanded={open}
          onClick={() => (open ? nav.back() : nav.go('s02'))}>
          <Ic n="plus" s={22} w={2.4} />
        </button>
        <label>
          <input aria-label="메시지 입력" placeholder="메시지" />
          <button type="button" className="ib" aria-label="보내기" style={S('width: 36u; height: 36u')}><Ic n="send" s={18} w={2.4} /></button>
        </label>
      </div>
      {open ? <ToolsPanel /> : null}
    </div>
  );
}

// v0.8: 홈과 같은 10가지 · 같은 순서 (data/tools.ts, 시안 v4.5 02). 'AI 동선 추천'(방 메뉴 · 여행현황에 있음) · '저장'(방 메뉴 · 모아 보기에 있음)은 뺌
// v2.2: 정산 → 정산 모달, v2.3: 여행방에서는 이 방의 정산(rsettle — 영수증 올리기). 홈의 정산 모달은 모든 모임을 보는 곳 (open: 열리지만 지금 할 차례는 아니라 또렷하게만, 짚어 주지는 않음)
const TOOL_ACT: Record<string, ['done' | 'soon' | 'next' | 'open', 's05' | 's10' | 'rsettle' | null, string?]> = {
  날짜조율: ['done', null, '날짜는 12.31–1.1로 정해졌어요'], 여행지: ['done', null, '여행지는 강릉으로 정해졌어요'],
  숙소: ['done', null, '숙소는 탑스텐 호텔로 정해졌어요'], 정산: ['open', 'rsettle'], 액티비티: ['next', 's05'], 맛집: ['next', 's10'],
};
const TOOLS = TRIP_TOOLS.map(([icn, label]) => [icn, label, ...(TOOL_ACT[label] ?? ['soon', null])] as [IconName, string, 'done' | 'soon' | 'next' | 'open', 's05' | 's10' | 'rsettle' | null, string?]);

// v2.0: 여행 도구 패널 — 3D 아이콘. 지금 할 수 있는 것(액티비티 · 맛집)은 또렷하게, 이미 정한 것은 반쯤, 준비 중인 것은 흐리게
function ToolsPanel() {
  const nav = useNav();
  const toast = useToast();
  const { s } = useStore();
  const t = TRIPS[s.trip];
  // v2.5: 코스로 시작한 새 방은 날짜 · 여행지만 정해졌고 숙소는 아직
  const tools = t.custom ? TOOLS.map((x) => (x[1] === '날짜조율' ? [x[0], x[1], 'done', null, `날짜는 ${t.dates}로 정해졌어요`] : x[1] === '여행지' ? (t.noDest ? [x[0], x[1], 'next', null, ''] : [x[0], x[1], 'done', null, `여행지는 ${josa(t.where, '으로')} 정해졌어요`]) : x[1] === '숙소' ? [x[0], x[1], 'soon', null, '숙소는 아직 정하지 않았어요'] : x[1] === '정산' ? [x[0], x[1], 'soon', null, "정산은 '강릉 해맞이 여행' 방에서 써 볼 수 있어요"] : x) as typeof x) : TOOLS;
  return (
    <div className="kpan" role="group" aria-label="여행 도구">
      <div className="g5" style={S('gap: 16u 4u')}>
        {tools.map(([icn, label, st, to, msg]) => (
          <button key={label} type="button" className="tc"
            style={{ ...S('font-size: 12u; line-height: 16u; gap: 6u; font-weight: 600; color: #0E1C2B'), opacity: s.trip === 'gangneung2' || st === 'next' || st === 'open' ? 1 : st === 'done' ? 0.5 : 0.3 }}
            onClick={() => (t.noDest && label === '여행지' ? nav.replace('cmsearch', { room: s.trip }) : t.noDest && (label === '액티비티' || label === '맛집') ? toast('여행지를 먼저 정해요 · 커뮤니티 코스를 가져와 보세요') : to ? nav.replace(to) : toast(msg || `${josa(label, "은")} 준비 중이에요`))}>
            <span className={'tool t3' + (st === 'next' && s.trip !== 'gangneung2' ? ' nx' : '')} style={S('width: 52u; height: 52u')}>{toolIcon(label, <Ic n={icn} s={24} w={1.8} />)}</span>
            <span>{label}</span>
          </button>
        ))}
      </div>
      {/* v2.5: 커뮤니티 코스를 이 방으로 가져오기 — 12/01 팀원 수정본(ps3) 반영: 뺌 */}
    </div>
  );
}

const MEDIA = ['정동진 해변', '안목해변', '안목 커피거리', '강릉항 요트 세일링', '정동진 레일바이크'];

/** v2.7: 방 메뉴 서랍 — 발표 시나리오 방의 메뉴를 모든 여행방에 그대로 씀 (대표 11/29 22:35).
 *  다른 방(교통 · 여행지 선택 · 날짜조율)에서는 title · sub · members · onClose를 넘기고, 누른 곳으로 갈 때 서랍을 닫고 그 화면을 쌓음 */
// 12/01 앱 댓글: empty — 아직 정한 것이 없는 방(여행지 선택 · 날짜조율)은 사진 · 파일 · 공지 · 투표 · 동선 값을 비워 둠
export function MenuDrawer({ title, sub, members, onClose, empty = false }: { title?: string; sub?: string; members?: string[]; onClose?: () => void; empty?: boolean } = {}) {
  const nav0 = useNav();
  const { s, d } = useStore();
  const local = !!onClose;
  const nav = local ? { ...nav0, back: onClose!, replace: (id: Parameters<typeof nav0.go>[0], p?: Parameters<typeof nav0.go>[1]) => { onClose!(); nav0.go(id, p); }, go: (id: Parameters<typeof nav0.go>[0], p?: Parameters<typeof nav0.go>[1]) => { onClose!(); nav0.go(id, p); } } : nav0;
  const who = members || ['주용', '수진', '민수'];
  // v2.0: '모아 보기' 칸은 뺐다가 — 12/01 대표: 다시 넣음 (v1.5 모양 그대로). 칸을 누르면 모아 보기의 그 칩으로, '전체 보기'는 전체로
  // 이 방의 값으로 셈. 다른 시나리오 방(교통 등)의 서랍에서는 빼고, 아직 정한 것이 없는 방(empty)은 0으로만 보여 줌
  const showLib = !local || empty;
  const tinfo = TRIPS[s.trip];
  const mb = (icon: IconName, label: string, sub: string, to: 's21' | 's22', tab?: string) => (
    <a className="mb" onClick={() => (empty ? undefined : nav.replace(to, tab ? { tab } : undefined))} style={empty ? { opacity: 0.5 } : undefined}>
      <Ic n={icon} s={22} w={1.8} /><span>{label}</span>
      <span className="t12 sec" style={{ fontWeight: 500 }}>{sub}</span>
    </a>
  );
  const libActs = empty ? 0 : pickedActs(s).length;
  const libEats = empty ? 0 : pickedEats(s).length;
  const libLiked = empty ? 0 : Object.values(s.likes).filter((l) => l.length).length;
  return (
    <>
      <div className="scrim fadein" onClick={() => nav.back()} />
      <aside className="drawer" aria-label="방 메뉴" style={S('gap: 12u; overflow-y: auto')}>
        <div className="row">
          <Circ size={48} photo="hero" />
          <div className="col grow" style={{ gap: 0 }}>
            <h2 className="h3">{title || withScen(s.trip, TRIPS[s.trip].name)}</h2>
            <span className="t13 sec">{sub || `${roomSize(s)}명 · ${TRIPS[s.trip].dates}`}</span>
          </div>
          <button type="button" className="ib" aria-label="닫기" onClick={() => nav.back()}><Ic n="x" s={22} /></button>
        </div>
        <div className="col" style={S('gap: 8u')}>
          <div className="row" style={S('gap: 10u')}>
            <Ic n="img" s={22} w={1.8} /><h3 className="h3 grow">사진/동영상</h3><span className="t13 sec">{empty ? 0 : 12}</span><Ic n="chev" s={18} />
          </div>
          {empty ? <span className="flat t13 sec">아직 올린 사진이 없어요</span> : (
            <div className="row" style={S('gap: 6u; overflow: hidden')}>
              {MEDIA.map((n) => (
                <a key={n} onClick={() => nav.go('s09', { name: n })} aria-label={n + ' 사진 보기'}><Sq size={62} name={n} /></a>
              ))}
            </div>
          )}
        </div>
        <div className="g2" style={S('gap: 8u')}>
          {[['file', '파일', empty ? '0' : '3'], ['mega', '공지', empty ? '0' : '1']].map(([i, l, c]) => (
            <button key={l} type="button" className="flat row" style={S('border: 0; gap: 8u; padding: 12u; text-align: left')}>
              <Ic n={i as IconName} s={20} w={1.8} /><span className="b6 grow">{l}</span><span className="t13 sec">{c}</span>
            </button>
          ))}
        </div>
        <div className="dv" />
        {showLib ? <>
        <div className="col" style={S('gap: 8u')}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h3 className="h3">모아 보기</h3>
            {empty ? null : <a className="t13 b6" onClick={() => nav.replace('s21')}>전체 보기</a>}
          </div>
          <div className="g4m">
            {mb('pin', '여행지·숙소', empty ? '미정' : tinfo.hotel ? '정함' : '숙소 미정', 's21', '여행지·숙소')}
            {mb('compass', '액티비티', `${libActs}곳`, 's21', '액티비티')}
            {mb('food', '맛집', `${libEats}곳`, 's21', '맛집')}
            {mb('heart', '좋아요', `${libLiked}곳`, 's22')}
          </div>
        </div>
        <div className="dv" />
        </> : null}
        <div className="col" style={S('gap: 6u')}>
          <div className="row" style={{ justifyContent: 'space-between' }}><h3 className="h3">선호 투표</h3><Tag k={empty ? '' : 'b'}>{empty ? 0 : 2}</Tag></div>
          {empty ? <span className="flat t13 sec">아직 투표가 없어요</span> : <>
          <a className="flat col" onClick={() => nav.replace('s04')} style={S('color: #0E1C2B; gap: 2u')}>
            <span className="row" style={S('gap: 6u')}><Tag>맛집</Tag><span className="b6">1.1 점심, 어디가 좋을까요?</span></span>
            <span className="t13 sec">2/3명 응답</span>
          </a>
          <div className="flat col" style={S('gap: 2u')}>
            <span className="row" style={S('gap: 6u')}><Tag>액티비티</Tag><span className="b6">12.31 오후에 무엇을 할까요?</span></span>
            <span className="t13 sec">1/3명 응답</span>
          </div>
          </>}
        </div>
        <div className="dv" />
        <a className="lr" onClick={() => (empty ? undefined : nav.replace('s13'))} style={empty ? { opacity: 0.5 } : undefined}>
          <Ic n="spark" s={22} w={1.8} />
          <span className="col grow" style={{ gap: 0 }}><span className="b6">AI 동선 만들기</span><span className="t13 sec">{empty ? '아직 추가한 곳이 없어요' : '추가한 것으로 추천안 3개'}</span></span>
          <Ic n="chev" s={18} />
        </a>
        <div className="dv" />
        <div className="col" style={S('gap: 8u')}>
          <h3 className="h3">대화상대 {who.length}</h3>
          <div className="row" style={S('gap: 14u; flex-wrap: wrap')}>
            {who.map((m) => (
              <span key={m} className="row" style={S('gap: 6u')}><span className="av" style={{ background: (AVC as Record<string, string>)[m] || person(m).color, overflow: 'hidden' }} aria-label={m}><Traveler bg={(AVC as Record<string, string>)[m] || person(m).color} who={m} /></span><span>{m}</span>{m === '주용' ? <Tag>나</Tag> : null}</span>
            ))}
          </div>
        </div>
        <div className="col" style={S('margin-top: auto; gap: 8u')}>
          <div className="dv" />
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="col" style={{ gap: 0 }}><span className="b6">따라하기 안내</span><span className="t12 sec">다음에 누를 곳을 표시해요</span></span>
            <button type="button" className="sw" role="switch" aria-checked={s.guide} aria-label="따라하기 안내"
              style={s.guide ? undefined : { background: '#C5CDD5', justifyContent: 'flex-start' }} onClick={() => d({ t: 'set', v: { guide: !s.guide } })}>
              <span />
            </button>
          </div>
          <span className="t12 sec row" style={S('gap: 10u; flex-wrap: wrap')}>
            <span>AtoA 시연 v2.7</span>
            <a className="ink b6" onClick={() => nav.replace('s23')}>여행 중 화면</a>
            <a className="ink b6" onClick={() => nav.replace('s20')}>한 줄 설문</a>
            <a className="ink b6" onClick={() => { d({ t: 'reset' }); nav0.root(); }}>처음부터</a>
          </span>
        </div>
      </aside>
    </>
  );
}

export function Room({ overlay, forceShared = false }: { overlay?: 'tools' | 'menu'; forceShared?: boolean }) {
  const { s } = useStore();
  const shared = s.shared || forceShared;
  const mine = s.picks.some(([, w]) => w === '주용');
  const myActs = pickedActs(s).some(([, w]) => w === '주용');
  const myEats = pickedEats(s).some(([, w]) => w === '주용');
  const visited = !!flow.visitedActs;
  // v2.0: 일행이 차례로 말을 건넴 — ng: 수진(액티비티 골라 줘) → mg: 민수(맛집 골라 줘) → ag: 수진(AI 동선). 한 번 본 말은 바로 보여 줌
  const custom = !!TRIPS[s.trip]?.custom; // v2.5: 코스로 시작한 방에서는 수진 · 민수가 말을 건네지 않음
  const ng = useSay(!custom && !flow.said0 && !overlay && !mine && !shared && !visited, !!flow.said0 || mine || shared || visited, () => { flow.said0 = 1; });
  const mg = useSay(!custom && !flow.said1 && !overlay && (myActs || visited) && !myEats && !shared, !!flow.said1 || (myEats && (myActs || visited)) || (shared && myActs), () => { flow.said1 = 1; });
  const ag = useSay(!custom && !flow.said2 && !overlay && myEats && !shared, !!flow.said2 || (shared && myEats), () => { flow.said2 = 1; }, 2600);
  // 따라하기 안내: 말풍선이 올라온 뒤에 짚어 줌 — 맛집을 추가 전에는 + (여행 도구), 추가한 뒤에는 'AI 동선 만들기'
  const hai = s.guide && !overlay && !shared && myEats && ag >= 2;
  const coach = s.guide && !overlay && !shared && !myEats && (myActs || visited ? mg >= 2 : !mine && ng >= 2);
  const main = useRef<HTMLElement>(null);
  const haiRef = useRef<HTMLSpanElement>(null);
  // 도구 패널이 열리는 동안(0.24초) 대화가 가려지지 않게 맨 아래에 붙여 둠
  useEffect(() => {
    if (overlay !== 'tools') return;
    const t0 = performance.now();
    let id = 0;
    const f = () => {
      const el = main.current;
      if (el) el.scrollTop = el.scrollHeight;
      if (performance.now() - t0 < 360) id = requestAnimationFrame(f);
    };
    f();
    return () => cancelAnimationFrame(id);
  }, []);
  useEffect(() => {
    const talking = [ng, mg, ag].some((v) => v === 1 || v === 2);
    if (main.current) main.current.scrollTo({ top: main.current.scrollHeight, behavior: talking ? 'smooth' : 'auto' });
  }, [shared, s.picks.length, ng, mg, ag]);
  return (
    <Ph>
      <ChatHead />
      <Band ov={overlay} hai={hai} />
      <main ref={main} className="body chat-main" style={S(coach ? 'gap: 10u; padding-bottom: 48u' : 'gap: 10u')}>
        <Chat0 ng={ng} />
        <MyLines shared={shared} mg={custom ? 0 : mg} ag={custom ? 0 : ag} />
      </main>
      <InBar hl={coach} open={overlay === 'tools'} />
      {coach ? <span className="coach" style={S('left: 12u; bottom: 82u')}>여기를 눌러 여행 도구를 열어요</span> : null}
      {hai ? <span ref={haiRef} className="coach nin" style={S('right: 16u; top: 170u')}>여기를 눌러 동선을 만들어요</span> : null}
      {hai ? <CoachLink coach={haiRef} label="AI 동선 만들기" /> : null}
      {overlay === 'menu' ? <MenuDrawer /> : null}
    </Ph>
  );
}

