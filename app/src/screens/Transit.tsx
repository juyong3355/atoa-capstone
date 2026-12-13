// AtoA 시연 데모 · 여행 도구 '교통' · 261129 v2.4 (v2.4: v1.5를 디자인 기준 판으로 옮김. 들어오는 곳은 '강릉 해맞이 · 넷이서' 방의 + 교통 · 교통 카드. 홈 진입은 아직 없음. 편집(19) 버튼은 3명 방 화면이라 뺌)
// v2.4 대표 결정(261129): 일정을 먼저 짜고 교통을 맞출 때 늦는 사람이 있으면 그 사람을 빼지 않고 '일정 수정하기' → AI 수정안(첫 일정 빼기 · 점심 뒤로 · 그 일정만 늦추기) 중 고름 ('둘째 일정에서 합류' · 통째로 미루기 없앰). '모이기' → '집결지'
// 해외 항공권처럼 편이 고정이라 일정을 못 미루는 경우는 다음 판에서 따로 다룸
// 근거: 09_교통기능_요구사항정의서_261128_v0.2(확정), 10_교통기능_기능명세_261128_v0.1, 화면 시안 기록 v4.8(⑩ 줄)
// 화면: TS-0 교통 카드(대화 속) · TS-1 교통 홈 · TS-2 내 답 · TS-3 내 추천안 · TS-4 편 상세 · TS-5 집결지 · TS-6 동승안 · TS-7 예매
// 시연 여행방 '강릉 해맞이 · 넷이서'(주용 대구 · 지훈 경산 자차 · 수진 서울 · 민수 부산). 편은 수집한 시간표에 6장의 규칙을 돌려 고른다 (미리 정해 두지 않음)
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useToast } from '../App';
import { useNav } from '../nav';
import {
  arrMin, bookingOpen, carOut, dur, FIRST, highSeason, hhmm, hubName, isLastOfDay, KORAIL, LAST, LEGS, meet, PEOPLE4, recommendBack, recommendOut,
  rideOffer, fixPlans, DAY1, HOTEL_NAME, T_META, toMin, DRIVE_SRC, move as movePlace, type Arr, type DayItem, type FirstStop, type FixPlan, type Meet, type TLeg,
} from '../data/transit';
import { PLACES } from '../data/places';
import { person } from '../data/social';
import { Bar, Btn, Ic, Ph, S, Seg, Tag, Traveler } from '../ui/kit';
import { useStore, type State, type TrState } from '../state/store';

export { TR_ROOM } from '../datecoord/model';
export const TR0: TrState = { my: null, out: null, back: null, booked: { out: false, back: false }, ride: 'none', minsu: false, meetFixed: null, day1: null, liked: false, log: [] };
/** 첫날 일정 — AI 수정안을 골랐으면 그 일정 */
export const dayItems = (t: TrState): DayItem[] => t.day1 || DAY1;
/** 첫 일정(시각 · 장소) */
export const firstOf = (t: TrState): FirstStop => { const x = dayItems(t)[0]; return { at: x.at, place: x.name }; };

const legOf = (id: string | null) => (id ? LEGS.find((l) => l.id === id) : undefined);
const won = (n: number | null) => (n == null ? '' : n.toLocaleString('ko-KR') + '원'); // v2.5 시연판: 요금이 없는 편은 비워 둠
const SU_OUT = recommendOut(PEOPLE4[2].hub!).rec!;
const SU_BACK = recommendBack(PEOPLE4[2].hub!).rec!;
const MI_OUT = recommendOut(PEOPLE4[3].hub!).rec!;
const MI_BACK = recommendBack(PEOPLE4[3].hub!).rec!;

function Face({ who, size = 34 }: { who: string; size?: number }) {
  return <span className="av" style={{ width: `calc(var(--u)*${size}px)`, height: `calc(var(--u)*${size}px)`, background: person(who).color, flex: 'none', overflow: 'hidden' }} aria-label={who}><Traveler bg={person(who).color} who={who} /></span>;
}

/** 지금 상태에서 사람마다의 가는 편 · 집결지 (6.3. 답하지 않은 사람은 빼고, 고르지 않았으면 추천 편으로) */
export function useTr() {
  const { s } = useStore();
  const t = s.tr || TR0;
  return useMemo(() => {
    const first = firstOf(t);
    const ride = t.ride === 'fixed';
    const car = carOut(ride, first);
    const arrs: Arr[] = [
      { who: '지훈', how: ride ? '자차 · 주용 동승' : '자차', arr: car.arr, car: { dep: car.dep, via: ride } },
      { who: '수진', how: SU_OUT.label, hub: hubName(SU_OUT.to), arr: arrMin(SU_OUT) },
    ];
    arrs.push({ who: '민수', how: MI_OUT.label, hub: hubName(MI_OUT.to), arr: arrMin(MI_OUT) });
    const missing: string[] = [];
    const myRec = recommendOut(PEOPLE4[0].hub!, first);
    const myOut = legOf(t.out) || myRec.rec!;
    if (t.my) {
      if (ride) arrs.push({ who: '주용', how: '지훈 차 동승', arr: car.arr, car: { dep: car.dep, via: true } });
      else arrs.push({ who: '주용', how: myOut.label, hub: hubName(myOut.to), arr: arrMin(myOut) });
    } else missing.push('주용');
    const m = meet(arrs, missing, first);
    const answered = 3 + (t.my ? 1 : 0);
    return { t, first, arrs, ride, car, m, myRec, myOut, answered, offer: rideOffer(first) };
  }, [t]);
}

// ---- TS-0 교통 카드 (대화 속, 한 방에 하나)
// v2.7: 방에 올라가는 교통 카드 — 지훈이 교통을 시작했다는 알림이니 답한 수 · 집결지는 빼고 교통 아이콘과 '내 교통편 고르기'만, 4:3 (앱 댓글 11/30)
// 앱 댓글 11/30: 가로형 — 왼쪽 교통 아이콘, 오른쪽 '내 교통편 고르기' 단추 (정사각형은 빈 곳이 많았음)
export function TrCard() {
  const nav = useNav();
  return (
    <div className="card row" style={S('width: 260u; padding: 10u 12u; gap: 10u; align-items: center')}>
      <img src="./img/ic-move.png" alt="교통" style={S('width: 44u; height: 44u; object-fit: contain; flex: none')} />
      <Btn k="p" m onClick={() => nav.go('tr')} style={{ flex: 1 }}>내 교통편 고르기</Btn>
    </div>
  );
}
/** 방 대화에 올라가는 교통 줄들 (8장) */
export function TrLines() {
  const { s } = useStore();
  const t = s.tr || TR0;
  return <>{t.log.map((x, i) => <span key={i} className="sys">{x}</span>)}</>;
}

// ---- 시트 틀
function Sheet({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <>
      <div className="scrim fadein" onClick={onClose} />
      <section className="sheet slidein" aria-label={title} style={{ maxHeight: '86%', overflowY: 'auto' }}>
        <span className="grab" />
        <h2 className="h3">{title}</h2>
        {children}
      </section>
    </>
  );
}
function Guide({ tone, children, actions }: { tone: 'problem' | 'concern' | 'tip'; children: ReactNode; actions?: ReactNode }) {
  const c = tone === 'problem' ? ['#9A2B1B', '#FBE4DF'] : tone === 'concern' ? ['#7A4B00', '#FFF6E5'] : ['#0E1C2B', '#FFFFFF'];
  return (
    <div className="col" style={{ ...S('gap: 8u; padding: 10u 12u; border-radius: 14u'), background: c[1], color: c[0], boxShadow: tone === 'tip' ? 'inset 0 0 0 1px #E1E6EB' : undefined }}>
      <span className="row t13" style={S('gap: 6u; align-items: flex-start')}><span style={{ display: 'flex', flex: 'none' }}><Ic n={tone === 'tip' ? 'spark' : 'alert'} s={16} /></span><span>{children}</span></span>
      {actions ? <div className="row" style={S('gap: 8u; flex-wrap: wrap')}>{actions}</div> : null}
    </div>
  );
}

// ---- TS-2 내 답
function AnswerSheet({ onClose }: { onClose: () => void }) {
  const nav = useNav();
  const { s, d } = useStore();
  const t = s.tr || TR0;
  const toast = useToast();
  const [mode, setMode] = useState<'transit' | 'car'>(t.my?.mode || 'transit');
  // 앱 댓글 11/30: 출발지 · 도착지 둘 다 고침. 이 방은 여행지(강릉)가 정해져 있어 도착지는 강릉으로 미리 채움
  const DEST = '강릉';
  const [from, setFrom] = useState('대구');
  const [to, setTo] = useState(DEST);
  // 앱 댓글 11/30: 칸 오른쪽 끝 돋보기 → 시 · 군 찾기 목록 (적은 글자로 거름, 누르면 그 칸에 들어감)
  const [q, setQ] = useState<null | 'from' | 'to'>(null);
  const CITIES = ['서울', '부산', '대구', '경산', '대전', '광주', '울산', '수원', '포항', '경주', '안동', '강릉', '속초', '동해', '삼척', '봉화', '영양', '청송', '영덕', '울진'];
  const qv = q === 'from' ? from : to;
  const [typed, setTyped] = useState(false); // 돋보기로 열면 전체, 칸에 글자를 치면 그 글자로 거름
  const hits = CITIES.filter((c) => !typed || !qv.trim() || c.includes(qv.trim()));
  const field = (k: 'from' | 'to', v: string, set: (x: string) => void, label: string) => (
    <span style={{ position: 'relative', display: 'block' }}>
      <input value={v} onChange={(e) => { set(e.target.value); setQ(k); setTyped(true); }} aria-label={label} style={S('height: 44u; width: 100%; box-sizing: border-box; border-radius: 12u; border: 0; padding: 0 40u 0 12u; font-size: 16u; background: #F1F3F5; min-width: 0')} />
      <button type="button" className="ib" aria-label={`${label} 찾기`} onClick={() => { setTyped(false); setQ(q === k ? null : k); }}
        style={S('position: absolute; right: 2u; top: 2u; width: 40u; height: 40u; color: #41536A')}><Ic n="search" s={18} /></button>
    </span>
  );
  const done = () => {
    if (from.trim() !== '대구' || to.trim() !== DEST) { toast('시연에서는 대구 → 강릉 길만 받아 두었어요'); return; }
    const changed = t.my && t.my.mode !== mode;
    d({ t: 'set', v: { tr: { ...t, my: { mode, origin: '대구' }, ...(changed ? { out: null, back: null, booked: { out: false, back: false }, ride: 'none' } : {}), log: t.my ? t.log : [...t.log, '주용 님이 출발지를 답했어요 · 대구'] } } });
    onClose();
    nav.go('trpick');
  };
  return (
    <Sheet title="어디서 어떻게 출발해요?" onClose={onClose}>
      <div className="row" style={S('gap: 8u; align-items: flex-end')}>
        <label className="col grow" style={S('gap: 4u; min-width: 0')}>
          <span className="t13 sec">출발지</span>
          {field('from', from, setFrom, '출발지')}
        </label>
        <span className="sec" style={S('height: 44u; display: flex; align-items: center; flex: none')} aria-hidden>→</span>
        <label className="col grow" style={S('gap: 4u; min-width: 0')}>
          <span className="row t13 sec" style={S('gap: 4u')}>도착지{to.trim() === DEST ? <Tag k="b">여행지</Tag> : null}</span>
          {field('to', to, setTo, '도착지')}
        </label>
      </div>
      {q ? (
        <div className="wrap" role="listbox" aria-label={q === 'from' ? '출발지 찾기' : '도착지 찾기'} style={S('gap: 6u')}>
          {hits.length ? hits.map((c) => (
            <button key={c} type="button" className={'chip' + (c === qv.trim() ? ' on' : '')} onClick={() => { (q === 'from' ? setFrom : setTo)(c); setQ(null); }}>{c}</button>
          )) : <span className="t13 sec">맞는 시 · 군이 없어요</span>}
        </div>
      ) : null}
      <Seg items={['기차·버스', '자차'] as const} on={mode === 'car' ? '자차' : '기차·버스'} onPick={(v) => setMode(v === '자차' ? 'car' : 'transit')} />
      {/* 앱 댓글 11/30: 자차 길찾기가 아직이면 회색 '준비 중' */}
      <Btn k={mode === 'car' ? 'g' : 'p'} disabled={mode === 'car'} onClick={done} style={mode === 'car' ? { background: '#E4E8EC', color: '#7A8794', opacity: 1 } : undefined}>{mode === 'car' ? '준비 중' : '추천안 보기'}</Btn>
    </Sheet>
  );
}

// ---- TS-4 편 상세
function LegSheet({ l, onClose }: { l: TLeg; onClose: () => void }) {
  const go = l.dir === 'go';
  return (
    <Sheet title={l.label} onClose={onClose}>
      <div className="flat col" style={S('gap: 4u')}>
        <span className="b6">{hubName(l.from)} {l.dep} → {hubName(l.to)} {l.arr}</span>
        <span className="t13 sec">{dur(l.min)} · {l.tr ? `환승 ${l.tr}번` : '직행'} · {won(l.fare)}</span>
      </div>
      {go ? <span className="t13">도착 뒤 · {hubName(l.to)}에서 첫 일정({FIRST.place})까지 자가용 약 {movePlace(hubName(l.to), FIRST.place)}분 (추정)</span> : null}
      <span className="t13 sec">현지 이동수단은 AI 동선 만들기에서 바꿀 수 있어요</span>
      <span className="t12 sec">출처 · {l.src} · {l.at} 받음. 남은 좌석은 예매처에서 확인해 주세요</span>
    </Sheet>
  );
}

// ---- TS-7 예매
function BookSheet({ which, l, onClose }: { which: 'out' | 'back'; l: TLeg; onClose: () => void }) {
  const { s, d } = useStore();
  const t = s.tr || TR0;
  const date = which === 'out' ? '2026-12-31' : '2027-01-01';
  return (
    <Sheet title="예매" onClose={onClose}>
      <div className="flat col" style={S('gap: 2u')}><span className="b6">{l.label} · {hubName(l.from)} {l.dep} → {hubName(l.to)} {l.arr}</span><span className="t13 sec">{won(l.fare)} · 1명</span></div>
      <span className="t13 b6" style={{ color: '#0B6B45' }}>{bookingOpen()}</span>
      {highSeason(date) ? <Guide tone="concern">{`${Number(date.slice(5, 7))}.${Number(date.slice(8))} 표는 지금 예매할 수 있어요. 연말이라 일찍 매진될 수 있어요.`}</Guide> : null}
      <a className="btn s" href={KORAIL} target="_blank" rel="noreferrer"><Ic n="link" s={18} />코레일에서 예매하기</a>
      <Btn k="p" onClick={() => { d({ t: 'set', v: { tr: { ...t, booked: { ...t.booked, [which]: !t.booked[which] } } } }); onClose(); }}>{t.booked[which] ? '예매 표시 풀기' : '예매했어요'}</Btn>
      <span className="t12 sec">남은 좌석은 예매처에서 확인해 주세요. '예매했어요'는 대화에 올리지 않고 교통 홈에만 보여요</span>
    </Sheet>
  );
}

// ---- TS-6 동승안
function RideSheet({ onClose }: { onClose: () => void }) {
  const { s, d } = useStore();
  const toast = useToast();
  const t = s.tr || TR0;
  const first = firstOf(t);
  const o = rideOffer(first);
  const rec = recommendOut(PEOPLE4[0].hub!, first).rec!;
  const earlier = arrMin(rec) - o.car.arr;
  const share = Math.round(((o.car.km * 0.12 * 1700) / 1 + (o.car.toll || 0)) / 2 / 100) * 100;
  const accept = () => {
    d({ t: 'set', v: { tr: { ...t, ride: 'riderOk', out: null, back: null, booked: { out: false, back: false }, log: [...t.log, '주용 님이 지훈 님에게 같이 타기를 부탁했어요'] } } });
    toast('지훈 님에게 물어봤어요');
    onClose();
  };
  return (
    <Sheet title="지훈 님 차에 같이 타기" onClose={onClose}>
      <div className="flat col" style={S('gap: 4u')}>
        <span className="b6">{o.pickup}에서 {hhmm(o.car.pickupAt!)}에 태워요</span>
        <span className="t13 sec">지훈 님 출발 {hhmm(o.car.dep)} (경산) · 강릉역 {hhmm(o.car.arr)} 도착 · 지훈 님은 {o.detour}분 더 걸려요</span>
      </div>
      <div className="col" style={S('gap: 4u')}>
        <span className="row t13" style={S('gap: 6u')}><Tag k="b">동승</Tag>강릉역 {hhmm(o.car.arr)} 도착 · 기름값 · 통행료 나누면 1인 약 {share.toLocaleString('ko-KR')}원</span>
        <span className="row t13" style={S('gap: 6u')}><Tag>열차</Tag>{rec.label} · {hubName(rec.to)} {rec.arr} 도착 · {won(rec.fare)}</span>
        {earlier > 0 ? <span className="t13 b6 ink">같이 타면 {earlier}분 일찍 닿아요</span> : null}
      </div>
      <span className="t12 sec">길찾기 · {DRIVE_SRC} (12.31 06:00 출발 기준). 기름값은 리터당 1,700원 · 리터당 8.3km로 어림. 오는 편도 같이 타는 것이 기본이에요</span>
      <div className="row" style={S('gap: 8u')}><Btn k="s" onClick={() => { d({ t: 'set', v: { tr: { ...t, ride: 'declined' } } }); onClose(); }}>괜찮아요</Btn><Btn k="p" onClick={accept}>받기</Btn></div>
    </Sheet>
  );
}

// ---- TS-5 집결지
function MeetSheet({ m, onClose }: { m: Meet; onClose: () => void }) {
  const { s, d } = useStore();
  const t = s.tr || TR0;
  const fix = () => {
    const log = [...t.log, `집결지가 정해졌어요 · 12.31 ${hhmm(m.at)} ${m.place}`];
    d({ t: 'set', v: { tr: { ...t, meetFixed: { place: m.place, at: m.at }, liked: false, log } } });
    window.setTimeout(() => d({ t: 'tr', f: (x) => (x.meetFixed?.at === m.at && x.meetFixed.place === m.place ? { ...x, liked: true } : x) }), 1400);
    onClose();
  };
  return (
    <Sheet title="집결지" onClose={onClose}>
      <div className="flat col" style={S('gap: 8u')}>
        <MeetLines at={m.at} place={m.place} />
        <span className="t13 sec">첫 일정 {hhmm(firstOf(t).at)} {firstOf(t).place}{m.late ? '' : '에 늦지 않게, 기다리는 시간이 가장 적은 곳'}</span>
      </div>
      <div className="col" style={S('gap: 6u')}>
        {m.basis.map((b) => (
          <div key={b.who} className="row" style={S('gap: 8u')}><Face who={b.who} size={28} /><span className="t13 grow">{b.who} · {b.how}</span><span className="t13">{hhmm(b.at)} 도착{b.wait ? ` · ${b.wait}분 기다림` : ''}</span></div>
        ))}
        {m.missing.length ? <span className="t13 sec">{m.missing.join(' · ')} 님은 아직 답하지 않아 계산에서 뺐어요</span> : null}
      </div>
      <span className="t12 sec">거점 → 집결지 이동은 자가용 기준 추정이에요. 집결 여유 10분</span>
      {m.late ? <Guide tone="problem">{`${m.late.who} 님이 첫 일정에 ${m.late.by}분 늦어요. 교통 홈에서 일정을 먼저 수정해 주세요.`}</Guide> : null}
      <Btn k="p" disabled={!!m.late} onClick={fix}>이 집결지로 정하기</Btn>
    </Sheet>
  );
}

// ---- v2.4 일정 수정하기: AI 수정안 3가지(첫 일정 빼기 · 점심 뒤로 · 그 일정만 늦추기)를 계산해 비교, 바뀌는 게 가장 적은 안을 'AI 추천'으로 (앱 댓글 · 대표 결정 261129)
/** 집결 날짜 · 시간 · 장소를 세로로 */
function MeetLines({ at, place }: { at: number; place: string }) {
  const row = (k: string, v: string) => (
    <span className="row" style={S('gap: 10u; align-items: baseline')}>
      <span className="t12 sec" style={S('width: 30u; flex: none')}>{k}</span>
      <span className="b6" style={S('font-size: 16u')}>{v}</span>
    </span>
  );
  return <span className="col" style={S('gap: 3u')}>{row('날짜', '12.31 (목)')}{row('시간', hhmm(at))}{row('장소', place)}</span>;
}
function FixSheet({ late, arrs, onClose }: { late: { who: string; by: number }; arrs: Arr[]; onClose: () => void }) {
  const { s, d } = useStore();
  const t = s.tr || TR0;
  const base = dayItems(t);
  const plans = useMemo(() => fixPlans(arrs, base), [arrs, base]);
  const [on, setOn] = useState<FixPlan['id']>(plans.find((p) => p.best)!.id);
  const p = plans.find((x) => x.id === on)!;
  const lateLeg = late.who === '민수' ? MI_OUT : null;
  const apply = () => {
    d({ t: 'set', v: { tr: { ...t, day1: p.items, meetFixed: null, liked: false, log: [...t.log, `주용 님이 첫날 일정을 수정했어요 · ${p.title} (첫 일정 ${hhmm(p.items[0].at)} ${p.items[0].name})`] } } });
    onClose();
  };
  const was = (name: string) => base.find((b) => b.name === name);
  return (
    <Sheet title="일정 수정하기" onClose={onClose}>
      <span className="t13">{lateLeg ? `${late.who} 님은 가장 이른 편(${lateLeg.label} · ${hubName(lateLeg.to)} ${lateLeg.arr} 도착)으로도 ` : '내가 고른 편으로는 '}첫 일정({base[0].name} {hhmm(base[0].at)})에 {late.by}분 늦어요. 일행을 빼지 않고 다 같이 움직이도록 AI가 수정안을 만들었어요.</span>
      <div className="col" style={S('gap: 8u')}>
        {plans.map((x) => (
          <a key={x.id} className="card col" onClick={() => setOn(x.id)}
            style={{ ...S('gap: 4u; color: inherit; padding: 12u'), boxShadow: on === x.id ? '0 0 0 calc(var(--u)*2px) #1470B8' : undefined }}>
            <span className="row" style={S('gap: 6u')}>
              <span className="b6 grow">{x.title}</span>
              {x.best ? <Tag k="b">AI 추천</Tag> : null}
              {x.flags.length ? <Tag k="w">확인 {x.flags.length}</Tag> : null}
            </span>
            <span className="t13 sec">{x.desc}</span>
          </a>
        ))}
      </div>
      <div className="flat col" style={S('gap: 4u')}>
        <span className="t12 sec">12.31 바뀐 일정 · {p.title}</span>
        {p.items.map((it) => {
          const o = was(it.name);
          const moved = !o || o.at !== it.at || o.stay !== it.stay;
          return (
            <span key={it.name} className="row t13" style={S('gap: 8u')}>
              <span className="sec" style={S('width: 40u; flex: none; text-decoration: line-through')}>{o && o.at !== it.at ? hhmm(o.at) : ''}</span>
              <span className={moved ? 'b6' : ''} style={S('width: 40u; flex: none')}>{hhmm(it.at)}</span>
              <span className="grow el">{it.label}{o && o.stay !== it.stay ? ` · 머묾 ${it.stay}분` : ''}</span>
            </span>
          );
        })}
        {p.dropped.map((n) => <span key={n} className="row t13 sec" style={S('gap: 8u')}><span style={S('width: 88u; flex: none')}>뺌</span><span style={{ textDecoration: 'line-through' }}>{n}</span></span>)}
      </div>
      {p.flags.map((f) => <Guide key={f} tone="concern">{f}</Guide>)}
      <span className="t12 sec">둘째 날(1.1) 일정과 오는 편은 그대로예요. 고른 안은 공동 계획에 들어가고 일행 모두에게 알림이 가요. 이동 시간은 자가용 기준 추정이에요.</span>
      <div className="row" style={S('gap: 8u')}><Btn k="s" onClick={onClose}>그대로 두기</Btn><Btn k="p" onClick={apply}>이 안으로 수정</Btn></div>
    </Sheet>
  );
}

// ---- 편 한 줄: 위는 어떤 편인지(작게), 아래는 시각 · 구간(굵게)
interface LegLine { k: '가는 편' | '오는 편'; what: string; time: string; car?: boolean }
const legLine = (k: LegLine['k'], l: TLeg, booked = false): LegLine => ({ k, what: `${l.label}${booked ? ' · 예매함' : ''}`, time: `${l.dep} ${hubName(l.from)} → ${hubName(l.to)} ${l.arr}` });
function LegLines({ legs }: { legs: LegLine[] }) {
  return (
    <span className="col" style={S('gap: 6u; margin-top: 2u')}>
      {legs.map((x) => (
        <span key={x.k} className="col" style={{ gap: 0 }}>
          <span className="t12 sec row" style={S('gap: 4u')}><Ic n={x.car ? 'car' : 'train'} s={13} />{x.k}{x.what ? ` · ${x.what}` : ''}</span>
          <span className={x.what ? 't13 b6' : 't13 sec'}>{x.time}</span>
        </span>
      ))}
    </span>
  );
}

// ---- 교통 홈 맨 위 요약: 3D 아이콘 + 이름 + 값
const kindImg = (name: string) => (PLACES[name]?.kind === 'food' ? 'food' : 'act');
function InfoRow({ img, label, value }: { img: string; label: string; value: string }) {
  return (
    <span className="row" style={S('gap: 10u; min-width: 0')}>
      <img src={`./img/ic-${img}.png`} alt="" style={S('width: 36u; height: 36u; flex: none; object-fit: contain')} />
      <span className="col" style={{ gap: 0, minWidth: 0 }}>
        <span className="t12 sec">{label}</span>
        <span className="t13 b6 el">{value}</span>
      </span>
    </span>
  );
}
function StopCell({ img, label, when, place, note }: { img: string; label: string; when: string; place: string; note?: string }) {
  return (
    <div className="col" style={S('gap: 6u; min-width: 0; flex: 1 1 0')}>
      <span className="row" style={S('gap: 6u')}>
        <img src={`./img/ic-${img}.png`} alt="" style={S('width: 28u; height: 28u; flex: none; object-fit: contain')} />
        <span className="t12 sec grow" style={{ whiteSpace: 'nowrap' }}>{label}</span>
      </span>
      <span className="col" style={{ gap: 0 }}>
        <span className="b6" style={S('font-size: 16u')}>{when}</span>
        <span className="t13">{place}</span>
      </span>
      {note ? <span><Tag k="w">{note}</Tag></span> : null}
    </div>
  );
}

// ---- TS-1 교통 홈
export function TrHome() {
  const nav = useNav();
  const { d } = useStore();
  const { t, first, arrs, ride, car, m, myRec, myOut, answered } = useTr();
  const [sheet, setSheet] = useState<null | 'answer' | 'meet' | 'ride' | 'fix'>(t.my ? null : 'answer');
  // 지훈 봇: 동승을 부탁하면 잠시 뒤 받음 (10장)
  useEffect(() => {
    if (t.ride !== 'riderOk') return;
    const id = window.setTimeout(() => d({ t: 'tr', f: (x) => (x.ride === 'riderOk' ? { ...x, ride: 'fixed', log: [...x.log, '지훈 님이 받았어요 · 주용 님이 지훈 님 차에 같이 타요'] } : x) }), 1500);
    return () => window.clearTimeout(id);
  }, [t, d]);
  const myBack = legOf(t.back);
  // v2.4: 어떤 교통편인지(위 작은 글씨)와 몇 시인지(아래 굵게)를 줄을 나눠 보여 줌 (앱 댓글)
  const rows: { who: string; place: string; status: string; legs: LegLine[]; tag?: [string, string?] }[] = [
    { who: '지훈', place: '경산 · 자차', status: '답함', legs: [{ k: '가는 편', car: true, what: ride ? '자차 · 주용 태움' : '자차', time: `${hhmm(car.dep)} 경산 → 강릉역 ${hhmm(car.arr)}` }], tag: ['교통을 시작함'] },
    { who: '수진', place: '서울 · 기차', status: '예매함', legs: [legLine('가는 편', SU_OUT), legLine('오는 편', SU_BACK)], tag: ['예매함', 'b'] },
    { who: '민수', place: '부산 · 기차', status: t.minsu ? '골랐어요' : '답함', legs: t.minsu ? [legLine('가는 편', MI_OUT)] : [{ k: '가는 편', what: '', time: '아직 편을 고르지 않았어요' }] },
  ];
  const meetShown = t.meetFixed && m && (t.meetFixed.at !== m.at || t.meetFixed.place !== m.place) ? 'stale' : t.meetFixed ? 'fixed' : 'suggested';
  return (
    <Ph soft>
      <Bar title="교통" onBack={nav.back} />
      <main className="body" style={S('gap: 12u')}>
        {/* v2.4: 여행 과정마다 아이콘, 첫 일정 · 마지막 일정은 두 칸으로 나란히 (앱 댓글) */}
        <section className="card col" style={S('gap: 10u')}>
          <InfoRow img="date" label="날짜" value="12.31 (목) ~ 1.1 (금)" />
          <div className="row" style={S('gap: 10u')}>
            <span className="grow" style={{ minWidth: 0 }}><InfoRow img="dest" label="여행지" value="강릉" /></span>
            <span className="grow" style={{ minWidth: 0 }}><InfoRow img="stay" label="숙소" value={HOTEL_NAME} /></span>
          </div>
          {/* 2열: 첫 일정 | 마지막 일정, 가운데 세로 구분선 (앱 댓글) */}
          <div className="row" style={S('gap: 12u; align-items: stretch; padding-top: 10u; border-top: 1px solid #EEF1F4')}>
            <StopCell img={kindImg(first.place)} label="첫 일정" when={`12.31 ${hhmm(first.at)}`} place={first.place} note={t.day1 ? '수정됨' : undefined} />
            <span style={{ width: 1, background: '#E1E6EB', flex: 'none' }} aria-hidden />
            <StopCell img={kindImg(LAST.place)} label="마지막 일정" when={`1.1 ${hhmm(LAST.end)} 끝`} place={LAST.place} />
          </div>
        </section>
        <a className="card col" onClick={() => m && setSheet('meet')} style={S('gap: 4u; color: inherit')}>
          <span className="row" style={S('gap: 6u')}><Ic n="pin" s={18} /><span className="b6 grow">집결지</span>
            {m ? <Tag k={meetShown === 'fixed' ? 'b' : meetShown === 'stale' ? 'w' : ''}>{meetShown === 'fixed' ? '정했어요' : meetShown === 'stale' ? '다시 확인' : '추천'}</Tag> : null}</span>
          {m ? <MeetLines at={(meetShown === 'fixed' ? t.meetFixed! : m).at} place={(meetShown === 'fixed' ? t.meetFixed! : m).place} /> : <span className="t13 sec">한 명만 답했어요</span>}
          {meetShown === 'stale' ? <span className="t13" style={{ color: '#7A4B00' }}>집결지를 다시 확인해 주세요</span> : null}
          {t.liked && meetShown === 'fixed' ? <span className="t13 sec">수진 · 민수 · 지훈 님이 좋아요</span> : null}
        </a>
        {m?.late ? (
          // v2.4: 늦는 사람을 빼지 않고 일정 수정하기 알림 (대표 결정 261129). 내가 늦으면 동승도 함께 제안
          <Guide tone="problem" actions={<>
            {m.late.who === '주용' && (t.ride === 'none' || t.ride === 'declined') ? <Btn k="s" m onClick={() => setSheet('ride')}>지훈 님 차에 같이 타기</Btn> : null}
            <Btn k="p" m icon="edit" onClick={() => setSheet('fix')}>일정 수정하기</Btn>
          </>}>{m.late.who === '주용'
            ? `내가 고른 편으로는 첫 일정(${hhmm(first.at)} ${first.place})에 ${m.late.by}분 늦어요. AI가 일정 수정안을 만들어 두었어요.`
            : `${m.late.who} 님이 가장 빠른 편으로도 첫 일정(${hhmm(first.at)} ${first.place})에 ${m.late.by}분 늦어요. AI가 일정 수정안을 만들어 두었어요.`}</Guide>
        ) : null}
        {!m?.late && m && t.day1 ? m.basis.filter((b) => b.wait >= 60 && b.who !== '주용').map((b) => (
          // v2.4: 일정을 미뤄 일찍 예매한 사람이 오래 기다리게 되면 알려 줌
          <Guide key={b.who} tone="tip">{`일정을 수정해서 ${b.who} 님은 ${dur(b.wait)} 기다려요. 더 늦은 편으로 바꿔도 된다고 ${b.who} 님에게 알려 줄게요.`}</Guide>
        )) : null}
        <section className="col" style={S('gap: 8u')}>
          {/* 앱 댓글 11/30: 나와 일행을 나눔 — 내 교통정보 / 일행들의 교통정보 */}
          <h2 className="h3">내 교통정보</h2>
          <div className="card col" style={S('gap: 6u; box-shadow: 0 0 0 calc(var(--u)*2px) #1470B8')}>
            <div className="row" style={S('gap: 10u')}>
              <Face who="주용" />
              <span className="col grow" style={{ gap: 0 }}><span className="b6">주용 <span className="t13 sec" style={{ fontWeight: 400 }}>나 · {t.my ? '대구 · 기차' : '아직 답하지 않았어요'}</span></span></span>
              <Btn k="s" m onClick={() => setSheet('answer')}>{t.my ? '수정' : '답하기'}</Btn>
            </div>
            {t.my ? (
              ride ? <LegLines legs={[{ k: '가는 편', car: true, what: '지훈 님 차 · 오는 편도 같이', time: `${hhmm(car.pickupAt!)} 동대구역 → 강릉역 ${hhmm(car.arr)}` }]} />
                : t.ride === 'riderOk' ? <span className="t13 sec">지훈 님에게 같이 타기를 물어보는 중이에요</span>
                  : <>
                    <LegLines legs={[
                      t.out ? legLine('가는 편', myOut, t.booked.out) : { k: '가는 편', what: '', time: '아직 고르지 않았어요' },
                      myBack ? legLine('오는 편', myBack, t.booked.back) : { k: '오는 편', what: '', time: '아직 고르지 않았어요' },
                    ]} />
                    <Btn k="p" m onClick={() => nav.go('trpick')}>이동편 선택</Btn>
                  </>
            ) : null}
          </div>
        </section>
        {/* 12/01 앱 댓글: 내 교통정보와 일행 사이 간격을 더 줌 */}
        <section className="col" style={S('gap: 8u; margin-top: 14u')}>
          <h2 className="h3">일행들의 교통정보 <span className="sec" style={{ fontWeight: 500 }}>3명 중 {answered - (t.my ? 1 : 0)}명 답함</span></h2>
          {rows.map((r) => (
            <div key={r.who} className="card row" style={S('gap: 10u; align-items: flex-start')}>
              <Face who={r.who} />
              <span className="col grow" style={S('gap: 2u')}>
                <span className="row" style={S('gap: 6u')}><span className="b6">{r.who}</span><span className="t13 sec">{r.place}</span></span>
                <LegLines legs={r.legs} />
                {r.tag ? <span><Tag k={r.tag[1]}>{r.tag[0]}</Tag></span> : null}
              </span>
            </div>
          ))}
        </section>
        {t.my && !ride && t.ride === 'none' && rideOffer().ok && arrMin(myRec.rec!) > car.arr ? (
          <Guide tone="tip" actions={<Btn k="p" m onClick={() => setSheet('ride')}>동승안 보기</Btn>}>
            {`지훈 님 차에 같이 타면 ${arrMin(myRec.rec!) - car.arr}분 일찍 닿아요. 지훈 님은 ${rideOffer().detour}분 더 걸려요.`}
          </Guide>
        ) : null}
        {/* v2.4: 출처 · 안내는 맨 아래 바닥글로 (앱 댓글) */}
        <footer className="col" style={S('gap: 2u; margin-top: 12u; padding: 12u 0 4u; border-top: 1px solid #E1E6EB; font-size: 11u; line-height: 16u; color: #8A96A3')}>
          <span>시간표 · 국토교통부 TAGO 열차정보 ({T_META.go.fetchedAt.slice(0, 10)} 받음) · 고속 · 시외버스는 아직 응답이 없어요</span>
          <span>길찾기 · 카카오모빌리티 자동차 길찾기 · 남은 좌석은 예매처에서 확인해 주세요</span>
          <span>일행의 출발지는 시 · 군만 보여요. 수진 · 민수 · 지훈 님은 시연용 봇이에요</span>
          <span>AtoA · 2026 캡스톤 디자인 엑스포 시연판</span>
        </footer>
      </main>
      {sheet === 'answer' ? <AnswerSheet onClose={() => setSheet(null)} /> : null}
      {sheet === 'meet' && m ? <MeetSheet m={m} onClose={() => setSheet(null)} /> : null}
      {sheet === 'ride' ? <RideSheet onClose={() => setSheet(null)} /> : null}
      {sheet === 'fix' && m?.late ? <FixSheet late={m.late} arrs={arrs} onClose={() => setSheet(null)} /> : null}
    </Ph>
  );
}

// ---- TS-3 내 추천안
// v2.4: 코레일 열차 조회처럼 한 줄씩 (카드 대신, 앱 댓글). 줄을 누르면 고르기 · 다시 누르면 풀기, '상세'는 편 정보
const TRAIN_COLOR: Record<string, string> = { 'KTX-이음': '#1470B8', 'ITX-마음': '#0A7F73', 누리로: '#D2640F', 무궁화호: '#D6336C' };
function TrainRow({ l, tags, late, on, onPick, onInfo, warn }: { l: TLeg; tags: string[]; late: boolean; on: boolean; onPick: () => void; onInfo: () => void; warn: string }) {
  const [kind, no] = [l.label.split(' ')[0], l.label.split(' ').slice(1).join(' ')];
  return (
    <div role="button" tabIndex={0} aria-pressed={on} onClick={onPick}
      className="row" style={{ ...S('gap: 10u; padding: 14u 16u; align-items: stretch; cursor: pointer'), background: on ? '#EAF3FB' : '#FFFFFF', borderBottom: '1px solid #EEF1F4' }}>
      <span className="col grow" style={S('gap: 6u; min-width: 0')}>
        <span className="row" style={S('gap: 6u; flex-wrap: wrap')}>
          <span style={{ ...S('padding: 1u 6u; border-radius: 4u; font-size: 12u; font-weight: 700; color: #FFFFFF'), background: TRAIN_COLOR[kind] || '#55606B' }}>{kind}</span>
          <span className="b6 t13">{no}</span>
          {tags.map((x) => <span key={x} className="t12" style={{ color: x === '추천' ? '#1470B8' : '#6A7886', fontWeight: x === '추천' ? 700 : 500 }}>· {x}</span>)}
        </span>
        <span className="row" style={S('gap: 14u; align-items: flex-end')}>
          <span className="col" style={{ gap: 0 }}><span style={S('font-size: 24u; line-height: 28u; font-weight: 700')}>{l.dep}</span><span className="t13">{hubName(l.from)}</span></span>
          <span className="sec" style={S('padding-bottom: 22u')}>→</span>
          <span className="col" style={{ gap: 0 }}><span style={S('font-size: 24u; line-height: 28u; font-weight: 700')}>{l.arr}</span><span className="t13">{hubName(l.to)}</span></span>
        </span>
        <span className="row" style={S('gap: 6u; flex-wrap: wrap')}>
          <span className="t12" style={S('padding: 2u 6u; border-radius: 4u; background: #F1F3F5; color: #55606B')}>{dur(l.min)} 소요 · {l.tr ? `환승 ${l.tr}` : '직행'}</span>
          {late ? <span className="t12 b6" style={{ color: '#C0392B' }}>{warn}</span> : null}
          <a className="t12 ink b6" onClick={(e) => { e.stopPropagation(); onInfo(); }}>상세</a>
        </span>
      </span>
      <span className="col" style={S('gap: 8u; align-items: flex-end; justify-content: center; flex: none; padding-left: 10u; border-left: 1px solid #EEF1F4')}>
        <span className="t13 b6">{won(l.fare)}</span>
        <span className="row" style={{ ...S('gap: 3u; padding: 5u 10u; border-radius: 999px; font-size: 13u; font-weight: 700'), background: on ? '#1470B8' : '#FFFFFF', color: on ? '#FFFFFF' : '#1470B8', boxShadow: on ? undefined : 'inset 0 0 0 1px #9CC3E4' }}>
          {on ? <Ic n="check" s={13} w={3} /> : null}{on ? '골랐어요' : '선택'}
        </span>
      </span>
    </div>
  );
}
function TrainList({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <section className="col" style={{ gap: 0 }}>
      <div className="col" style={S('gap: 2u; padding: 10u 16u 8u')}>{title ? <h2 className="h3">{title}</h2> : null}<span className="t12 sec">{sub}</span></div>
      <div className="col" style={{ gap: 0, borderTop: '1px solid #EEF1F4', background: '#FFFFFF' }}>{children}</div>
    </section>
  );
}
export function TrPick() {
  const nav = useNav();
  const { s, d } = useStore();
  const t = (s.tr || TR0) as TrState;
  const first = firstOf(t);
  const out = recommendOut(PEOPLE4[0].hub!, first);
  const back = recommendBack(PEOPLE4[0].hub!);
  const [info, setInfo] = useState<TLeg | null>(null);
  const [book, setBook] = useState<null | 'out' | 'back'>(null);
  // v2.4: 가는 편 · 오는 편은 탭으로 (앱 댓글). 가는 편을 고르면 오는 편 탭으로 넘어감
  const TABS = ['가는 편 · 12.31 (목)', '오는 편 · 1.1 (금)'] as const;
  const [tab, setTab] = useState<0 | 1>(0);
  const outL = legOf(t.out);
  const backL = legOf(t.back);
  const pick = (which: 'out' | 'back', l: TLeg) => {
    // v2.4: '골랐어요'를 한 번 더 누르면 풀림 (앱 댓글)
    if (t[which] === l.id) { d({ t: 'set', v: { tr: { ...t, [which]: null, booked: { ...t.booked, [which]: false } } } }); return; }
    if (which === 'out' && !t.back) window.setTimeout(() => setTab(1), 450);
    const nt: TrState = { ...t, [which]: l.id, booked: { ...t.booked, [which]: false } };
    if (which === 'out') nt.log = [...t.log, `주용 님이 가는 편을 골랐어요 · ${l.arr} ${hubName(l.to)} 도착`];
    d({ t: 'set', v: { tr: nt } });
    // 민수 봇: 내가 가는 편을 고르면 잠시 뒤 민수가 편을 고름 (10장)
    if (which === 'out' && !t.minsu) window.setTimeout(() => d({ t: 'tr', f: (x) => (x.minsu ? x : { ...x, minsu: true, log: [...x.log, `민수 님이 가는 편을 골랐어요 · ${MI_OUT.arr} ${hubName(MI_OUT.to)} 도착`] }) }), 1500);
  };
  const tg01 = outL && arrMin(outL) > first.at - movePlace(hubName(outL.to), first.place) - 10;
  return (
    <Ph soft>
      <Bar title="편 고르기" onBack={nav.back} />
      <main className="body" style={S('gap: 0; padding: 0 0 16u')}>
        <div className="col" style={S('gap: 2u; padding: 12u 16u 0')}>
          <span className="b6">동대구 ⇄ 강릉 · 정동진</span>
          <span className="t12 sec">인원 1명 · 일반실 · 출발 빠른 순 · TAGO 열차정보 {T_META.go.fetchedAt.slice(0, 10)} 받음</span>
        </div>
        <div style={S('padding: 10u 16u 0')}>
          <Seg items={TABS} on={TABS[tab]} onPick={(v) => setTab(v === TABS[0] ? 0 : 1)}
            render={(v) => <span className="row" style={S('gap: 4u; justify-content: center')}>{v}{(v === TABS[0] ? t.out : t.back) ? <Ic n="check" s={13} w={3} /> : null}</span>} />
        </div>
        {tab === 0 ? <>
        <TrainList title="" sub={out.reason}>
          {out.all.map((a) => <TrainRow key={a.leg.id} l={a.leg} tags={a.tags} late={a.late} warn="첫 일정에 늦어요" on={t.out === a.leg.id} onPick={() => pick('out', a.leg)} onInfo={() => setInfo(a.leg)} />)}
        </TrainList>
        <div className="col" style={S('gap: 8u; padding: 10u 16u 0')}>
          {tg01 ? <Guide tone="problem">{`이 편은 ${outL!.arr}에 닿아서 ${hhmm(first.at)} ${first.place}에 늦어요. 지훈 님 차에 같이 타면 더 일찍 닿아요 (교통 홈의 동승안).`}</Guide> : null}
          {outL ? <Btn k="s" icon="link" onClick={() => setBook('out')}>{t.booked.out ? '가는 편 · 예매함' : '가는 편 예매하기'}</Btn> : null}
        </div>
        </> : <>
        <TrainList title="" sub={back.reason}>
          {back.all.map((a) => <TrainRow key={a.leg.id} l={a.leg} tags={a.tags} late={a.late} warn="마지막 일정 전에 떠나요" on={t.back === a.leg.id} onPick={() => pick('back', a.leg)} onInfo={() => setInfo(a.leg)} />)}
        </TrainList>
        <div className="col" style={S('gap: 8u; padding: 10u 16u 0')}>
          {backL && isLastOfDay(backL) ? <Guide tone="concern">{`${backL.label}이 이날 마지막 편이에요. 놓치면 다음 날까지 편이 없어요. 괜찮으실까요?`}</Guide> : null}
          {backL ? <Btn k="s" icon="link" onClick={() => setBook('back')}>{t.booked.back ? '오는 편 · 예매함' : '오는 편 예매하기'}</Btn> : null}
        </div>
        </>}
      </main>
      <div className="foot"><Btn k="p" onClick={() => nav.back()}>교통 홈으로</Btn></div>
      {info ? <LegSheet l={info} onClose={() => setInfo(null)} /> : null}
      {book && (book === 'out' ? outL : backL) ? <BookSheet which={book} l={(book === 'out' ? outL : backL)!} onClose={() => setBook(null)} /> : null}
    </Ph>
  );
}

/** 여행현황(18) 맨 앞 · 맨 뒤 줄 (FN-10) */
export function TrTimeline({ pos }: { pos: 'top' | 'bottom' }) {
  const { t, ride, car, m } = useTr();
  const mine = ride ? `지훈 님 차 · 강릉역 ${hhmm(car.arr)}` : legOf(t.out) ? `${legOf(t.out)!.label} · ${hubName(legOf(t.out)!.to)} ${legOf(t.out)!.arr}` : '아직 고르지 않았어요';
  const myBack = ride ? '지훈 님 차' : legOf(t.back) ? `${legOf(t.back)!.label} · ${hubName(legOf(t.back)!.from)} ${legOf(t.back)!.dep}` : '아직 고르지 않았어요';
  const lines = pos === 'top'
    ? [`지훈 · 자차 · 강릉역 ${hhmm(car.arr)}`, `수진 · ${SU_OUT.label} · ${hubName(SU_OUT.to)} ${SU_OUT.arr}`, `민수 · ${MI_OUT.label} · ${hubName(MI_OUT.to)} ${MI_OUT.arr}`, `주용 · ${mine}`]
    : [`지훈 · 자차`, `수진 · ${SU_BACK.label} · ${hubName(SU_BACK.from)} ${SU_BACK.dep}`, `민수 · ${MI_BACK.label} · ${hubName(MI_BACK.from)} ${MI_BACK.dep}`, `주용 · ${myBack}`];
  return (
    <div className="flat col" style={S('gap: 3u; background: #EAF3FB')}>
      <span className="row t13 b6" style={S('gap: 6u')}><Ic n="train" s={16} />{pos === 'top' ? '가는 편' : '오는 편'}</span>
      {lines.map((x) => <span key={x} className="t13">{x}</span>)}
      {pos === 'top' && m ? <span className="t13 b6" style={t.meetFixed ? undefined : { opacity: 0.6 }}>{t.meetFixed ? `집결지 · ${hhmm(t.meetFixed.at)} ${t.meetFixed.place}` : `집결지 추천 중 · ${hhmm(m.at)} ${m.place}`}</span> : null}
    </div>
  );
}

export const trSummary = (s: State) => {
  const t = s.tr || TR0;
  return `4명 중 ${2 + (t.minsu ? 1 : 0) + (t.out || t.ride === 'fixed' ? 1 : 0)}명 골랐어요${t.meetFixed ? ` · 12.31 ${hhmm(t.meetFixed.at)} ${t.meetFixed.place} 집결` : ''}`;
};
void toMin;
