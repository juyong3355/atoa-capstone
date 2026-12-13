// AtoA 시연 데모 · 여행지 추천 · 261129 v2.7
// 근거: 여행지기능 요구사항 정의서 v0.2, 기능명세 v0.1 · v0.3, 화면 시안 v0.9 (D0~D9, D6s)
// 대표 결정 (11/29): 시안 17장 전체 흐름(투표까지) · 시안처럼 4명 방을 새로 둠 · 추천 지역은 데이터가 있는 강릉 · 봉화 · 영양 · 청송만
// 들어가는 곳: 채팅 목록 '겨울 여행 · 넷이서' → 입력창 + → 여행 도구 '여행지'(D1), 또는 방의 여행지 카드(D0)
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useToast } from '../App';
import { useNav } from '../nav';
import type { IconName } from '../ui/iconData';
import { TRIP_TOOLS } from '../data/tools';
import { person } from '../data/social';
import { PLACES } from '../data/places';
import { Bar, bg, Btn, Circ, Foot, Ic, josa, Ph, photoOf, S, Seg, Tag, Traveler } from '../ui/kit';
import { toolIcon } from '../ui/toolIcon';
import { DS0, useStore, type DsLine, type DsState } from '../state/store';
import { SysLine } from './Room';
import { withScen } from '../datecoord/model';
import { LiveMsg, RoomBand, RoomHead, RoomInBar, SumBar, ToolGrid, useFirstVisit, useLiveFrom, type Tool, type ToolSt } from './RoomKit';
import { MenuDrawer } from './Room';
import { GRID2, Hero } from './Places';
import {
  BOT_PICKS, BOT_VOTE, carKm, chipsFor, DS_DATES, DS_DATES_LONG, DS_NAME, eventsOn, farthest, hm, HOME, MEMBERS, myTime, offSeason, onlyNow, opt, optsOf,
  placeCount, rank, REGIONS, RINFO, THEME_COLOR, THEMES, times, type Member, type Mode, type Picks, type Region, type Theme,
} from '../data/dest';
import { course, md } from '../data/community';

const u = (n: number) => `calc(var(--u)*${n}px)`;
export const useDs = (): DsState => useStore().s.ds || DS0;
/** 고른 사람들의 취향 (수진 · 민수는 처음부터, 지훈은 주용이 고른 뒤, 주용은 '추천 보기'를 누른 뒤) */
function picksOf(ds: DsState): Partial<Record<Member, Picks>> {
  return { ...(ds.my ? { 주용: ds.my } : {}), 수진: BOT_PICKS.수진, 민수: BOT_PICKS.민수, ...(ds.jihun ? { 지훈: BOT_PICKS.지훈 } : {}) };
}
/** 후보 = 추가한 곳 (추가한 순서, 추가한 사람들) */
function candidates(ds: DsState): { r: Region; by: Member[] }[] {
  const out: { r: Region; by: Member[] }[] = [];
  for (const [m, r] of ds.saved) {
    const c = out.find((x) => x.r === r);
    if (c) { if (!c.by.includes(m)) c.by.push(m); } else out.push({ r, by: [m] });
  }
  return out;
}
const names = (ms: Member[]) => ms.join(' · ');
const regionPhoto = (r: Region) => photoOf(RINFO[r].photo);

/** 채팅 목록의 미리 보기 줄 */
export function dsPreview(ds: DsState | null): string {
  const log = (ds || DS0).log.filter((x) => x.k === 'msg' || (x.k === 'sys' && !/후보(에|로) (추가|담)/.test(x.text)));
  const x = log[log.length - 1];
  if (!x) return '민수: 날짜는 정했고, 어디로 갈까';
  return x.k === 'msg' ? `${x.who}: ${x.text}` : x.k === 'sys' ? x.text : '';
}

function Face({ who, size = 32 }: { who: Member; size?: number }) {
  return <span className="av" style={{ background: person(who).color, flex: 'none', width: u(size), height: u(size), overflow: 'hidden' }} aria-label={who}><Traveler bg={person(who).color} who={who} /></span>;
}
// 앱 댓글 11/30: 얼굴은 가나다순, 3번째부터는 '+n' 하나로 (누가 골랐는지 보여 주는 dimFrom 줄은 4명 모두 그대로)
function Faces({ who, size = 20, dimFrom }: { who: Member[]; size?: number; dimFrom?: Member[] }) {
  const all = dimFrom ? who : [...who].sort((a, b) => a.localeCompare(b, 'ko'));
  const shown = dimFrom || all.length < 3 ? all : all.slice(0, 2);
  const more = all.length - shown.length;
  return (
    <span className="row" style={{ gap: 0 }} aria-label={all.join(', ')}>
      {more ? <span style={{ order: 9, marginLeft: u(-5), borderRadius: 99, boxShadow: '0 0 0 2px #fff', display: 'inline-flex' }}><span className="av" style={{ background: '#E4E9EF', color: '#41536A', flex: 'none', width: u(size), height: u(size), fontSize: u(Math.max(10, size * 0.45)), fontWeight: 700 }}>+{more}</span></span> : null}
      {shown.map((m, i) => (
        <span key={m} style={{ marginLeft: i ? u(-5) : 0, opacity: dimFrom && !dimFrom.includes(m) ? 0.28 : 1, borderRadius: 99, boxShadow: '0 0 0 2px #fff', display: 'inline-flex' }}><Face who={m} size={size} /></span>
      ))}
    </span>
  );
}
const ChatCard = ({ children }: { children: ReactNode }) => (
  <div className="card col" style={{ ...S('gap: 10u; padding: 14u'), alignSelf: 'center', width: u(326), maxWidth: '100%' }}>{children}</div>
);
const ToolHead = ({ icon, title, sub }: { icon: IconName; title: string; sub: string }) => (
  <div className="row" style={S('gap: 8u')}>
    <span className="tool" style={{ ...S('width: 40u; height: 40u; border-radius: 12u; background: #E1EEF8; color: #0F5E9C'), flex: 'none' }}><Ic n={icon} s={22} w={2} /></span>
    <div className="col grow" style={{ gap: 0 }}><span className="b6">{title}</span><span className="t12 sec">{sub}</span></div>
  </div>
);


// ---- D7 투표 카드 · D8 결과 카드 · 다음 도구 줄
function VoteCard({ onVote }: { onVote: () => void }) {
  const ds = useDs();
  const v = ds.vote!;
  const n = Object.keys(v.votes).length;
  return (
    <ChatCard>
      <ToolHead icon="flag" title="여행지 투표" sub={`한 사람 한 표 · ${n === 4 ? '끝났어요' : '23시간 남음'}`} />
      {candidates(ds).map((c) => (
        <div key={c.r} className="row" style={S('gap: 10u')}>
          <Circ size={40} photo={regionPhoto(c.r)} style={{ borderRadius: u(10) }} />
          <span className="b6 grow">{c.r}</span><span className="t12 sec">{c.by.length}명이 추가</span>
        </div>
      ))}
      <span className="t13 b6">4명 중 {n}명 투표했어요</span>
      {n < 4 ? <Btn k={v.votes.주용 ? 's' : 'p'} m onClick={onVote}>{v.votes.주용 ? '투표 바꾸기' : '투표하기'}</Btn> : null}
    </ChatCard>
  );
}
function tally(ds: DsState): { r: Region; who: Member[] }[] {
  const votes = ds.vote?.votes || {};
  const order = rank(picksOf(ds)).map((x) => x.r);
  return candidates(ds).map((c) => ({ r: c.r, who: (Object.keys(votes) as Member[]).filter((m) => votes[m] === c.r) }))
    .sort((a, b) => b.who.length - a.who.length || order.indexOf(a.r) - order.indexOf(b.r));
}
function ResultCard() {
  const ds = useDs();
  const t = tally(ds);
  return (
    <ChatCard>
      <div className="col" style={{ gap: 0 }}><span className="b6">여행지 투표 결과</span><span className="t12 sec">4명 모두 투표해서 끝났어요</span></div>
      {t.map((x, i) => (
        <div key={x.r} className="col" style={S('gap: 4u')}>
          <div className="row" style={S('gap: 6u')}>
            <span className="b6 grow row" style={{ gap: u(6), color: i === 0 ? '#0F5E9C' : undefined }}>{x.r}{i === 0 ? <Tag k="b">정해짐</Tag> : null}</span>
            <Faces who={x.who} size={18} /><span className="t13 b6">{x.who.length}표</span>
          </div>
          <span style={{ height: u(8), borderRadius: 99, background: '#EEF1F4', overflow: 'hidden', display: 'block' }}>
            <i style={{ display: 'block', height: '100%', width: `${x.who.length * 25}%`, background: i === 0 ? '#1470B8' : '#9AA6B2', borderRadius: 99 }} />
          </span>
        </div>
      ))}
    </ChatCard>
  );
}
const NEXT: [IconName, string][] = [['train', '교통'], ['bed', '숙소'], ['compass', '액티비티'], ['food', '맛집']];
function NextTools({ r }: { r: Region }) {
  const toast = useToast();
  return (
    <div className="g4" style={S('gap: 8u 4u')}>
      {NEXT.map(([icn, label]) => (
        <button key={label} type="button" className="tc" style={S('font-size: 12u; line-height: 16u; gap: 6u; font-weight: 600; color: #0E1C2B')}
          onClick={() => toast(`${r}의 ${label}은 다음 단계예요 · 시연에서는 '강릉 해맞이 여행' 방에서 보여 드려요`)}>
          <span className="tool t3" style={S('width: 48u; height: 48u')}>{toolIcon(label, <Ic n={icn} s={22} w={1.8} />)}</span>
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}
function NextCard({ r }: { r: Region }) {
  return (
    <ChatCard>
      <span className="b6">{josa(r, '으로')} 정했어요. 이어서 정해 볼까요?</span>
      <NextTools r={r} />
    </ChatCard>
  );
}

// ---- 여행 도구 (입력창 +) — 기준 방과 같은 패널 (RoomKit)
function useDsTools(onPlace: () => void): Tool[] {
  const toast = useToast();
  const ds = useDs();
  return TRIP_TOOLS.map(([icn, label]) => {
    const st: ToolSt = label === '날짜조율' ? 'done' : label === '여행지' ? (ds.fixed ? 'open' : 'next') : 'soon';
    return { icn: icn as IconName, label, st, onClick: () => (label === '여행지' ? onPlace() : label === '날짜조율' ? toast(`날짜는 ${DS_DATES}로 정해졌어요`)
      : toast(ds.fixed ? `${josa(label, '은')} 다음 단계예요 · 시연에서는 '강릉 해맞이 여행' 방에서 보여 드려요` : '여행지를 먼저 정해요')) };
  });
}

// ---- D7b 투표 시트
function VoteSheet({ onClose }: { onClose: () => void }) {
  const { d } = useStore();
  const ds = useDs();
  const [on, setOn] = useState<Region | null>(ds.vote?.votes.주용 || null);
  const cs = candidates(ds);
  return (
    <>
      <div className="scrim fadein" onClick={onClose} />
      <section className="sheet slidein" aria-label="여행지 투표">
        <span className="grab" />
        <div className="col" style={S('gap: 2u')}><h2 className="h2">어디로 갈까요?</h2><span className="t13 sec">한 사람 한 표 · 마감 전까지 바꿀 수 있어요</span></div>
        {cs.map((c) => {
          const ev = eventsOn(c.r).find((x) => x.hit);
          return (
            <button key={c.r} type="button" className={'opt' + (on === c.r ? ' on' : '')} aria-pressed={on === c.r} style={S('padding: 10u 12u')} onClick={() => setOn(c.r)}>
              <Circ size={52} photo={regionPhoto(c.r)} style={{ borderRadius: u(12) }} />
              <span className="col grow" style={{ gap: 0 }}><span className="b6">{c.r}</span><span className="t12 sec">{c.by.length}명이 추가{ev ? ` · ${md(ev.e.start)}–${md(ev.e.end)} ${ev.e.name.includes('월드컵') ? '월드컵' : '행사'}` : ''}</span></span>
              <span className="rdo" />
            </button>
          );
        })}
        <span className="t12 sec">누가 어디에 투표했는지는 투표가 끝난 뒤에 보여요.</span>
        <Btn k="p" disabled={!on} onClick={() => { d({ t: 'ds', f: (x) => (x.vote ? { ...x, vote: { ...x.vote, votes: { ...x.vote.votes, 주용: on! } } } : x) }); onClose(); }}>투표하기</Btn>
      </section>
    </>
  );
}

const push = (x: DsState, ...lines: DsLine[]): DsState => ({ ...x, log: [...x.log, ...lines] });
/** 지훈 봇이 테마를 고르고 봉화를 추가됨 (투표가 열린 뒤에는 추가하지 않음) */
const jihunPicks = (x: DsState): DsState => (x.jihun ? x : push({ ...x, jihun: true, saved: x.vote || x.fixed ? x.saved : [...x.saved, ['지훈', '봉화']] },
  { k: 'msg', who: '지훈', text: '나도 골랐어. 산 타는 거 좋아해서 등산 쪽으로' })); // v2.7 수정본(15:43 zip): 테마 알림 줄은 뺌

// ---- 여행방 '겨울 여행 · 넷이서'
export function DestRoom() {
  const nav = useNav();
  const { s, d } = useStore();
  const ds = useDs();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const first = useFirstVisit('room5');
  const liveFrom = useLiveFrom(ds.log.length);
  const [sheet, setSheet] = useState(false);
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = main.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [ds.log.length, open, ds.vote && Object.keys(ds.vote.votes).length]);
  // 봇: 주용이 고른 뒤 지훈이 아직이면 (새로 열었을 때 등) 지훈도 고르고 봉화를 추가됨
  useEffect(() => {
    if (!ds.my || ds.jihun) return;
    const t = window.setTimeout(() => d({ t: 'ds', f: jihunPicks }), 1600);
    return () => window.clearTimeout(t);
  }, [ds.my, ds.jihun]);
  // 봇: 투표가 열리면 민수 · 수진 · 지훈이 차례로 투표
  const votes = ds.vote?.votes || {};
  useEffect(() => {
    if (!ds.vote || ds.fixed) return;
    const cs = candidates(ds).map((c) => c.r);
    const next = (['민수', '수진', '지훈'] as const).find((m) => !votes[m] && (m !== '지훈' || ds.jihun));
    if (!next) return;
    const t = window.setTimeout(() => d({ t: 'ds', f: (x) => {
      if (!x.vote || x.vote.votes[next]) return x;
      const want = BOT_VOTE[next];
      return { ...x, vote: { ...x.vote, votes: { ...x.vote.votes, [next]: cs.includes(want) ? want : cs[0] } } };
    } }), 1500);
    return () => window.clearTimeout(t);
  }, [ds.vote, ds.fixed, Object.keys(votes).length]);
  // 모두 투표하면 끝 → 결과 카드 · 알림 한 줄 · 다음 도구 줄
  useEffect(() => {
    if (!ds.vote || ds.fixed || Object.keys(votes).length < 4) return;
    const t = window.setTimeout(() => d({ t: 'ds', f: (x) => {
      if (x.fixed || !x.vote) return x;
      const w = tally(x)[0];
      return push({ ...x, fixed: { r: w.r, how: 'vote' } }, { k: 'result' }, { k: 'sys', text: `투표로 여행지가 ${josa(w.r, '으로')} 정해졌어요 · 4명 중 ${w.who.length}표` }, { k: 'next', r: w.r });
    } }), 900);
    return () => window.clearTimeout(t);
  }, [ds.vote, ds.fixed, Object.keys(votes).length]);
  const status = ds.fixed ? ds.fixed.r : ds.vote ? '여행지 투표 중' : '여행지 미정';
  const [said, setSaid] = useState(!first || !!ds.my || !!ds.fixed);
  useEffect(() => { if (said) return; const t = window.setTimeout(() => setSaid(true), 1700); return () => window.clearTimeout(t); }, []);
  const coach = s.guide && said && !open && !menu && !ds.my && !ds.fixed; // 민수의 말이 올라온 뒤에 짚어 줌
  const tools = useDsTools(() => { setOpen(false); ds.fixed ? nav.go('ds5', { r: ds.fixed.r }) : nav.go('ds1'); });
  return (
    <Ph>
      <RoomHead title={withScen('dest4', DS_NAME)} n={4} onMenu={() => setMenu(true)} />
      <RoomBand line={`${DS_DATES} · ${status} · 후보 ${candidates(ds).length}곳`} onOpen={() => (ds.fixed ? nav.go('ds5', { r: ds.fixed.r }) : nav.go('ds6'))}
        action={ds.fixed ? { label: '여행지 보기', icon: 'pin', onClick: () => nav.go('ds5', { r: ds.fixed!.r }) } : ds.vote ? { label: '투표하기', icon: 'flag', onClick: () => setSheet(true) }
          : { label: ds.my ? '추천 보기' : '여행지 추천', icon: 'spark', onClick: () => (ds.my ? nav.go('ds4', { tab: 'room' }) : nav.go('ds1')) }}
        steps={[['날짜', -1], ['여행지', ds.fixed ? -1 : null], ['숙소', null], ['교통', null]]} />{/* v2.7 수정본(15:43 zip): 띠 단계는 여행 과정 — 날짜 · 여행지 · 숙소 · 교통 */}
      <main ref={main} className="body chat-main top" style={S(coach ? 'gap: 10u; padding-bottom: 48u' : 'gap: 10u')}>{/* v2.7 수정본(15:43 zip): 대화를 위에서부터 */}
        {/* 앱 댓글 11/30: 출발지 안내 대신 입장 알림 */}
        {(['주용', '수진', '민수', '지훈'] as const).map((m) => <SysLine key={m}>{m} 님이 입장했습니다.</SysLine>)}
        {/* v2.7 수정본(15:43 zip): 날짜 알림 줄 → 달력 카드, 민수가 말을 건넴. 수진의 말 · 테마 알림 · 테마 카드는 뺌 ('+ → 여행지'로 시작) */}
        <DateCard />
        <LiveMsg who="민수" live={first && !ds.my && !ds.fixed}>날짜는 정했고, 어디로 갈까</LiveMsg>
        {ds.log.map((x, i) => x.k === 'sys' ? (/후보(에|로) (추가|담)/.test(x.text) ? null : <SysLine key={i}>{x.text}</SysLine>) // 앱 댓글 11/30: 후보 추가 알림은 대화에 올리지 않음 (옛 저장의 줄도 숨김)
          : x.k === 'msg' ? <LiveMsg key={i} who={x.who} live={i >= liveFrom}>{x.text}</LiveMsg>
          : x.k === 'vote' ? (ds.vote && !ds.log.slice(i + 1).some((y) => y.k === 'vote') ? <VoteCard key={i} onVote={() => setSheet(true)} /> : null)
          : x.k === 'result' ? (ds.vote ? <ResultCard key={i} /> : null)
          : x.k === 'next' ? (ds.fixed?.r === x.r && !ds.log.slice(i + 1).some((y) => y.k === 'next') ? <NextCard key={i} r={x.r} /> : null) : null)}
      </main>
      <RoomInBar open={open} onToggle={() => setOpen(!open)} hl={coach} panel={<ToolGrid tools={tools} />} />
      {coach ? <span className="coach" style={S('left: 12u; bottom: 82u')}>여기를 눌러 '여행지'를 열어요</span> : null}
      {sheet && ds.vote && !ds.fixed ? <VoteSheet onClose={() => setSheet(false)} /> : null}
      {menu ? (
        <MenuDrawer title={withScen('dest4', DS_NAME)} sub={`4명 · ${DS_DATES}`} members={MEMBERS} onClose={() => setMenu(false)} empty />
      ) : null}
    </Ph>
  );
}

// v2.7 수정본(15:43 zip): 방 첫 줄의 '날짜가 정해졌어요' 달력 카드 — 1.16(토)–1.17(일)을 이어 칠한 한 주
const WEEK = [11, 12, 13, 14, 15, 16, 17];
const WDAY = ['월', '화', '수', '목', '금', '토', '일'];
function DateCard() {
  return (
    <div className="card col" style={{ ...S('gap: 10u; padding: 12u 14u 14u'), alignSelf: 'center', width: u(326), maxWidth: '100%', flex: 'none' }}>
      <div className="row" style={S('gap: 8u')}>
        <span className="tool t3" style={{ ...S('width: 36u; height: 36u; border-radius: 11u'), flex: 'none' }}>{toolIcon('날짜조율', <Ic n="cal" s={20} w={1.8} />)}</span>
        <span className="b6 grow">날짜가 정해졌어요</span>
        <span className="t12 sec">2027년 1월 · 1박 2일</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', rowGap: u(4) }}>
        {WDAY.map((w, i) => <span key={w} className="t12" style={{ textAlign: 'center', color: i === 6 ? '#D43C3C' : i === 5 ? '#1470B8' : '#8A96A3', fontWeight: 600 }}>{w}</span>)}
        {WEEK.map((n, i) => {
          const on = n === 16 || n === 17;
          return (
            <span key={n} style={{ position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center', height: u(40) }}>
              {on ? <span aria-hidden style={{ position: 'absolute', top: u(2), bottom: u(2), left: n === 16 ? '12%' : 0, right: n === 17 ? '12%' : 0, background: '#E1EEF8', borderRadius: n === 16 ? `${u(999)} 0 0 ${u(999)}` : `0 ${u(999)} ${u(999)} 0` }} /> : null}
              <span style={{ position: 'relative', width: u(34), height: u(34), borderRadius: 99, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: u(15), fontWeight: on ? 700 : 500, fontVariantNumeric: 'tabular-nums', ...(on ? { background: '#1470B8', color: '#fff' } : { color: i === 6 ? '#D43C3C' : '#0E1C2B' }) }}>{n}</span>
            </span>
          );
        })}
      </div>
      <span className="t13 sec" style={{ textAlign: 'center' }}>{DS_DATES_LONG}</span>
    </div>
  );
}

/** 방으로 돌아감 (채팅 목록 → 방) */
const useToRoom = () => { const nav = useNav(); return () => nav.reset([{ id: 'chats' }, { id: 'room5' }]); };

// ---- D1 여행지가 정해졌나요?
function OptBig({ icon, title, sub, on, onClick }: { icon: IconName; title: string; sub: string; on: boolean; onClick: () => void }) {
  return (
    <button type="button" className={'opt' + (on ? ' on' : '')} aria-pressed={on} onClick={onClick}
      style={S('flex-direction: column; align-items: stretch; padding: 24u 22u; gap: 16u; min-height: 200u; border-radius: 22u')}>
      <span className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <span className="tool" style={{ ...S('width: 72u; height: 72u; border-radius: 20u'), flex: 'none', ...(on ? { background: '#E1EEF8', color: '#0F5E9C' } : {}) }}><Ic n={icon} s={34} w={1.8} /></span>
        <span className="rdo" style={S('width: 24u; height: 24u')} />
      </span>
      <span className="col" style={S('gap: 6u')}><span style={S('font-size: 22u; line-height: 30u; font-weight: 700')}>{title}</span><span className="sec" style={S('font-size: 15u; line-height: 22u')}>{sub}</span></span>
    </button>
  );
}
const Ctx = () => <div className="row t13 sec" style={{ ...S('gap: 6u'), flex: 'none' }}><Faces who={MEMBERS} /><span>{DS_NAME} · {DS_DATES}</span></div>;
export function DsStart() {
  const nav = useNav();
  const [on, setOn] = useState<'fixed' | 'find'>('find');
  return (
    <Ph soft>
      <Bar title="여행지" lead="x" onBack={nav.back} />
      <main className="body" style={S('gap: 12u')}>
        <Ctx />
        <h2 className="h2" style={{ ...S('margin-top: 8u'), flex: 'none' }}>어디로 떠나시나요?</h2>
        <div className="col" style={{ ...S('gap: 14u'), flex: 1, justifyContent: 'center' }}>
          <OptBig icon="pin" title="정해졌어요" sub="갈 곳을 바로 고를게요" on={on === 'fixed'} onClick={() => setOn('fixed')} />
          <OptBig icon="search" title="이제부터 정해야 해요" sub="어떤 여행을 원하는지 고르면 맞는 곳을 추천해 드려요" on={on === 'find'} onClick={() => setOn('find')} />
        </div>
      </main>
      <Foot><Btn k="p" onClick={() => nav.go(on === 'fixed' ? 'ds2' : 'ds3')}>다음</Btn></Foot>
    </Ph>
  );
}

// ---- D2 정해졌어요 · 지역 고르기
export function DsRegion() {
  const nav = useNav();
  const { d } = useStore();
  const toRoom = useToRoom();
  const [sido, setSido] = useState<'전체' | '강원' | '경북'>('전체');
  const [on, setOn] = useState<Region | null>(null);
  const all = useMemo(() => Object.values(PLACES), []);
  const list = REGIONS.filter((r) => sido === '전체' || RINFO[r].sido === sido).sort((a, b) => placeCount(b, all) - placeCount(a, all));
  return (
    <Ph soft>
      <Bar title="여행지 고르기" onBack={nav.back} />
      <main className="body" style={S('gap: 10u')}>
        <div className="fld row" style={S('gap: 8u; color: #8A96A3')}><Ic n="search" s={20} /><span>지역 이름으로 찾기</span></div>
        <div className="row" style={S('gap: 8u')}>
          {(['전체', '강원', '경북'] as const).map((x) => <button key={x} type="button" className={'chip' + (sido === x ? ' on' : '')} style={sido === x ? undefined : { background: '#fff' }} onClick={() => setSido(x)}>{x}</button>)}
        </div>
        {list.map((r) => (
          <button key={r} type="button" className={'opt' + (on === r ? ' on' : '')} aria-pressed={on === r} style={S('padding: 10u 12u')} onClick={() => setOn(r)}>
            <Circ size={52} photo={regionPhoto(r)} style={{ borderRadius: u(12) }} />
            <span className="col grow" style={{ gap: 0 }}><span className="b6">{r}</span><span className="t12 sec">{RINFO[r].sido} · 장소 {placeCount(r, all).toLocaleString()}곳</span></span>
            <span className="rdo" />
          </button>
        ))}
        <span className="t12 sec" style={{ textAlign: 'center' }}>사진과 장소 정보가 준비된 지역만 보여요</span>
      </main>
      <Foot col>
        <Btn k="p" disabled={!on} onClick={() => {
          d({ t: 'ds', f: (x) => push({ ...x, fixed: { r: on!, how: 'pick' }, vote: null }, { k: 'sys', text: `주용 님이 여행지를 ${josa(on!, '으로')} 정했어요` }, { k: 'next', r: on! }) });
          toRoom();
        }}>{on ? `${josa(on, '으로')} 정하기` : '지역을 골라 주세요'}</Btn>
        <span className="t12 sec" style={{ textAlign: 'center' }}>일행에게 따로 묻지 않고 바로 정해져요</span>
      </Foot>
    </Ph>
  );
}

// ---- D3 ① 테마 고르기 · D3c ② 세부 선택지
function Steps({ n }: { n: 1 | 2 }) {
  return (
    <div className="row" style={{ ...S('gap: 6u'), flex: 'none' }}>
      {[1, 2].map((i) => <span key={i} style={{ height: u(4), flex: 1, borderRadius: 99, background: i <= n ? '#1470B8' : '#DCE2E8' }} />)}
      <span className="t12 sec b6" style={S('margin-left: 4u')}>{n}/2</span>
    </div>
  );
}
const Head = ({ n, q, sub }: { n: 1 | 2; q: string; sub?: string }) => (
  <>
    <Steps n={n} />
    <div className="col" style={{ ...S('gap: 4u'), flex: 'none' }}><h2 className="h2">{q}</h2>{sub ? <span className="t13 sec">{sub}</span> : null}</div>
  </>
);
const CheckBadge = ({ color, size = 22, style }: { color: string; size?: number; style?: CSSProperties }) => (
  <span style={{ position: 'absolute', width: u(size), height: u(size), borderRadius: 99, background: color, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 0 2px #fff', ...style }} aria-hidden="true">
    <Ic n="check" s={Math.round(size * 0.6)} w={3} />
  </span>
);
export function DsTheme() {
  const nav = useNav();
  const ds = useDs();
  const [on, setOn] = useState<Theme[]>(ds.my?.themes || []);
  const tog = (t: Theme) => setOn(on.includes(t) ? on.filter((x) => x !== t) : [...on, t]);
  return (
    <Ph soft>
      <Bar title="여행지" lead="x" onBack={nav.back} />
      <main className="body" style={S('gap: 10u')}>
        <Head n={1} q="어떤 여행을 원하시나요?" sub="끌리는 테마를 모두 골라 주세요." />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gridAutoRows: u(124), gap: u(10), marginTop: u(6) }}>
          {THEMES.map(([t, ph], i) => {
            const sel = on.includes(t);
            const c = THEME_COLOR[t];
            const p = photoOf(ph);
            return (
              <button key={t} type="button" aria-pressed={sel} onClick={() => tog(t)}
                style={{ position: 'relative', borderRadius: u(18), overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', textAlign: 'left', border: 0, padding: 0, background: '#4F5E6F',
                  gridColumn: i === 6 ? 'span 2' : undefined, boxShadow: sel ? `0 0 0 3px ${c}, 0 6px 18px rgba(14,28,43,.10)` : '0 1px 2px rgba(14,28,43,.06), 0 6px 18px rgba(14,28,43,.07)' }}>
                <span style={{ position: 'absolute', inset: 0, backgroundSize: 'cover', backgroundPosition: 'center', ...(p ? bg(p) : {}) }} />
                <span style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '60%', background: 'linear-gradient(rgba(14,28,43,0), rgba(14,28,43,.72))' }} />
                {sel ? <CheckBadge color={c} size={26} style={{ right: u(10), top: u(10) }} /> : null}
                <span style={{ position: 'relative', padding: `${u(12)} ${u(14)}`, color: '#fff', fontSize: u(18), lineHeight: u(24), fontWeight: 700 }}>{t}</span>
              </button>
            );
          })}
        </div>
      </main>
      <Foot col>
        {on.length ? <Btn k="p" onClick={() => nav.go('ds3c', { th: THEMES.map(([t]) => t).filter((t) => on.includes(t)).join('|') })}>다음</Btn>
          : <Btn k="g" disabled>하나 이상 골라 주세요</Btn>}
      </Foot>
    </Ph>
  );
}

const SPORT: Record<string, { bgc: string; svg: string }> = {
  baseball: { bgc: 'linear-gradient(160deg, #3FA35B, #237A3E)', svg: '<circle cx="24" cy="24" r="19" fill="#fff" stroke="#E2E6EA" stroke-width="1.5"></circle><path d="M14 9c5 4 7 9.5 7 15s-2 11-7 15M34 9c-5 4-7 9.5-7 15s2 11 7 15" fill="none" stroke="#D43C3C" stroke-width="2" stroke-dasharray="2.5 2.5"></path>' },
  soccer: { bgc: 'linear-gradient(160deg, #46B06A, #1F7B42)', svg: '<circle cx="24" cy="24" r="19" fill="#fff" stroke="#E2E6EA" stroke-width="1.5"></circle><path d="M24 17l6.7 4.9-2.6 7.9h-8.2l-2.6-7.9z" fill="#1C2733"></path><path d="M24 17V9.5M30.7 21.9l7-2.3M28.1 29.8l4.4 6M19.9 29.8l-4.4 6M17.3 21.9l-7-2.3" stroke="#1C2733" stroke-width="1.4" fill="none"></path>' },
  basketball: { bgc: 'linear-gradient(160deg, #C98B52, #9C6232)', svg: '<circle cx="24" cy="24" r="19" fill="#E8772E"></circle><path d="M5 24h38M24 5v38M10.5 10.5c5 5 5 22 0 27M37.5 10.5c-5 5-5 22 0 27" fill="none" stroke="#3B2414" stroke-width="1.8"></path>' },
  volleyball: { bgc: 'linear-gradient(160deg, #3D8BE0, #1F5FAF)', svg: '<circle cx="24" cy="24" r="19" fill="#fff" stroke="#E2E6EA" stroke-width="1.5"></circle><path d="M24 24c0-8 4-14 11-17.5A19 19 0 0 1 42 30c-6-4-12-6-18-6z" fill="#F2C230"></path><path d="M24 24c-7 4-14 4-19-.5A19 19 0 0 0 16 41.4c0-7 3-13 8-17.4z" fill="#2F6FD1"></path>' },
};
/** 선택지 아래 한 줄: 날짜에 맞지 않으면 '1월 비시즌' 등, 그 날짜의 행사가 있으면 날짜 · 지역 */
function note(n: string): [string, string] | null {
  const o = opt(n);
  if (offSeason(n)) return [o.theme === '스포츠 관람' ? '1월 비시즌' : '1월엔 어려워요', '#A34A0A'];
  if (o.months && o.theme === '스포츠 관람') return ['시즌 중', '#0B6B45'];
  if (n === '기타 스포츠 대회') return ['1.15–1.17 청송', '#0B6B45'];
  return null;
}
function OptCirc({ n, sel, onClick }: { n: string; sel: boolean; onClick: () => void }) {
  const o = opt(n);
  const c = THEME_COLOR[o.theme];
  const p = o.photo ? photoOf(o.photo) : undefined;
  const nt = note(n);
  const dim = offSeason(n);
  const ring = sel ? `0 0 0 3px #fff, 0 0 0 5px ${c}` : `0 0 0 2px #fff, 0 0 0 3px ${c}55`;
  const base = { width: u(66), height: u(66), borderRadius: 99, boxShadow: ring, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none', backgroundSize: 'cover', backgroundPosition: 'center' };
  return (
    <button type="button" className="tc" aria-pressed={sel} onClick={onClick} style={{ ...S('gap: 5u; font-size: 13u; line-height: 17u'), opacity: dim && !sel ? 0.5 : 1, fontWeight: sel ? 700 : 500, position: 'relative' }}>
      {o.sport ? <span style={{ ...base, background: SPORT[o.sport].bgc }}><svg style={{ width: u(44), height: u(44) }} viewBox="0 0 48 48" aria-hidden="true" dangerouslySetInnerHTML={{ __html: SPORT[o.sport].svg }} /></span>
        : p ? <span style={{ ...base, ...bg(p) }} />
        : <span style={{ ...base, background: `${c}22`, color: c }}><Ic n={(o.icon || 'pin') as IconName} s={26} w={1.7} /></span>}
      {sel ? <CheckBadge color={c} style={{ right: '50%', marginRight: u(-36), top: u(-3) }} /> : null}
      <span>{n}</span>
      {nt ? <span style={{ fontSize: u(11), lineHeight: u(14), marginTop: u(-3), color: nt[1], fontWeight: 600 }}>{nt[0]}</span> : null}
    </button>
  );
}
export function DsDetail({ themes }: { themes?: string }) {
  const nav = useNav();
  const { d } = useStore();
  const ds = useDs();
  const th = (themes || nav.top.p?.th ? String(themes || nav.top.p?.th) : '').split('|').filter(Boolean) as Theme[];
  const [on, setOn] = useState<string[]>((ds.my?.items || []).filter((n) => th.includes(opt(n)?.theme)));
  const tog = (n: string) => setOn(on.includes(n) ? on.filter((x) => x !== n) : [...on, n]);
  const go = () => {
    const my: Picks = { themes: th, items: on };
    d({ t: 'ds', f: (x) => ({ ...x, my }) }); // v2.7 수정본(15:43 zip): 테마 알림 줄은 대화에 올리지 않음
    // 봇: 주용이 처음 고르면 조금 뒤 지훈도 고르고 봉화를 추가됨 (추천 화면에서 '4명 중 4명'으로 바뀌는 것이 보이게)
    if (!ds.jihun) window.setTimeout(() => d({ t: 'ds', f: jihunPicks }), 2500);
    nav.lateral('ds4', ['ds1', 'ds3', 'ds3c', 'ds4']);
  };
  return (
    <Ph soft>
      <Bar title="여행지" onBack={nav.back} right={<button type="button" className="t13 b6" style={{ ...S('min-height: 44u; padding: 0 10u'), color: '#0F5E9C', border: 0, background: 'none' }} onClick={nav.back}>테마 바꾸기</button>} />
      <main className="body" style={S('gap: 12u')}>
        <Head n={2} q="어떤 걸 하고 싶으세요?" />
        {th.map((t) => {
          const k = on.filter((n) => opt(n).theme === t).length;
          return (
            <section key={t} className="card col" style={{ ...S('gap: 12u; padding: 14u 12u 16u'), flex: 'none' }}>
              <div className="row" style={S('gap: 8u; padding: 0 2u')}><span className="h3 grow" style={{ color: THEME_COLOR[t] }}>{t}</span>{k ? <span className="t12 sec">{k}개 고름</span> : null}</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: `${u(14)} ${u(4)}` }}>
                {optsOf(t).map((o) => <OptCirc key={o.name} n={o.name} sel={on.includes(o.name)} onClick={() => tog(o.name)} />)}
              </div>
            </section>
          );
        })}
      </main>
      <Foot col>
        <Btn k="p" onClick={go}>추천 보기</Btn>
      </Foot>
    </Ph>
  );
}

// ---- D4 추천 여행지 (내 추천 · 우리 방 추천)
function Chip({ name, lv }: { name: string; lv: number }) {
  return <span className={'tag' + (lv === 2 ? ' b' : '')} style={lv === 0 ? { background: '#F4F5F7', color: '#9AA6B2', textDecoration: 'line-through' } : undefined}>{name}</span>;
}
function useSave() {
  const { d } = useStore();
  return (r: Region) => d({ t: 'ds', f: (x) => {
    const mine = x.saved.some(([m, y]) => m === '주용' && y === r);
    return mine ? { ...x, saved: x.saved.filter(([m, y]) => !(m === '주용' && y === r)) } : { ...x, saved: [...x.saved, ['주용', r]] };
  } });
}
const BOT_LIKES: Partial<Record<Region, number>> = { 강릉: 1, 청송: 1 };
function Heart({ r, big = false }: { r: Region; big?: boolean }) {
  const { d } = useStore();
  const ds = useDs();
  const on = ds.liked.includes(r);
  const n = (BOT_LIKES[r] || 0) + (on ? 1 : 0);
  return (
    <button type="button" className={big ? 'btn g' : 'hb' + (on ? ' on' : '')} aria-pressed={on} aria-label={`좋아요 ${n}`}
      style={big ? { flex: 'none', width: u(56), color: on ? '#D43C3C' : undefined } : { color: on ? '#D43C3C' : undefined }}
      onClick={() => d({ t: 'ds', f: (x) => ({ ...x, liked: on ? x.liked.filter((y) => y !== r) : [...x.liked, r] }) })}>
      <Ic n="heart" s={big ? 22 : 18} w={1.8} fill={on} />{null /* 12/01 팀원 수정본(ps3) 반영: 숫자 숨김 */}
    </button>
  );
}
// v2.7: 맛집 목록(FoodCard)과 같은 두 칸 카드 — 사진(16:10) 위에 순위 · 추가 단추, 아래에 이름 · 시 · 도 · 하트 / 맞는 것 / 이동시간 (앱 댓글 11/30)
function RegionCard({ r, sub, lines }: { i?: number; r: Region; sub: ReactNode; lines: [IconName, string][] }) {
  const nav = useNav();
  const ds = useDs();
  const save = useSave();
  const mine = ds.saved.some(([m, y]) => m === '주용' && y === r);
  const open = () => nav.go('ds5', { r });
  const ph = regionPhoto(r);
  return (
    <div className="col" style={S('gap: 4u; min-width: 0')}>
      <div onClick={open} role="img" aria-label={`${r} 사진`}
        style={{ ...(ph ? bg(ph) : { background: '#4F5E6F' }), position: 'relative', display: 'block', aspectRatio: '16 / 10', borderRadius: u(12), backgroundSize: 'cover', backgroundPosition: 'center', cursor: 'pointer' }}>
        <button type="button" aria-label={mine ? `${r} 후보에서 빼기` : `${r} 후보에 추가`}
          onClick={(e) => { e.stopPropagation(); save(r); }}
          style={{ ...S('position: absolute; right: 6u; bottom: 6u; height: 30u; padding: 0 10u 0 8u; border-radius: 999px; font-size: 12u; font-weight: 700; gap: 3u; display: flex; align-items: center; border: 0; box-shadow: 0 1px 4px rgba(14,28,43,.25)'), background: mine ? '#1470B8' : 'rgba(255,255,255,.96)', color: mine ? '#FFFFFF' : '#1470B8' }}>
          <Ic n={mine ? 'check' : 'plus'} s={13} w={2.8} />추가
        </button>
      </div>
      <div className="row" style={S('gap: 2u; align-items: flex-start; padding-top: 4u')}>
        <a onClick={open} className="row" style={{ ...S('gap: 5u; font-size: 15u; font-weight: 700; line-height: 20u; color: #0E1C2B; flex: 1; min-width: 0') }}>{r}<span className="t12 sec" style={{ fontWeight: 500 }}>{RINFO[r].sido}</span></a>
        <span style={S('margin: -10u -8u -10u 0; flex: none')}><Heart r={r} /></span>
      </div>
      {sub}
      {lines.map(([ic, t]) => <span key={t} className="row t13 b6" style={S('gap: 3u; color: #1470B8; min-width: 0')}><Ic n={ic} s={13} w={2.2} /><span className="el">{t}</span></span>)}
    </div>
  );
}
/** 지역 카드의 테마 칩: 고른 것 가운데 이 지역에 맞는 것을 테마 이름으로 (테마 색) — 앱 댓글 11/30 '텍스트가 너무 많아' */
function ThemeChips({ r, picks }: { r: Region; picks: Picks[] }) {
  const th = THEMES.map(([t]) => t).filter((t) => picks.some((p) => chipsFor(r, p).some((c) => c.lv > 0 && (c.name === t || opt(c.name)?.theme === t))));
  if (!th.length) return null;
  return (
    <div className="wrap" style={{ gap: u(4) }}>
      {th.map((t) => <span key={t} className="tag" style={{ background: `${THEME_COLOR[t]}1A`, color: THEME_COLOR[t], fontWeight: 600 }}>{t}</span>)}
    </div>
  );
}
function Only() {
  const nav = useNav();
  const e = onlyNow()[0];
  if (!e) return null;
  const p = e.img || photoOf(e.photo || '');
  return (
    <a className="row" onClick={() => nav.go('ds5', { r: e.region })} style={{ ...S('background: #E3F4EC; border-radius: 14u; padding: 8u 10u; gap: 10u'), color: 'inherit', flex: 'none' }}>
      <Circ size={48} photo={p} style={{ borderRadius: u(12) }} />
      <span className="col grow" style={{ gap: 0, minWidth: 0 }}>
        <span className="t13 b6 el">{e.region} · {e.name.replace(/^2027 UIAA /, '')}</span>
        <span className="t12" style={{ color: '#0B6B45' }}>{md(e.start)}(금)–{md(e.end)}(일) · 확정</span>
      </span>
      <Ic n="chev" s={18} w={2} />
    </a>
  );
}
export function DsRec({ tab }: { tab: 'me' | 'room' }) {
  const nav = useNav();
  const ds = useDs();
  const [t, setT] = useState<'내 추천' | '우리 방 추천'>(tab === 'room' || !ds.my ? '우리 방 추천' : '내 추천');
  const [sort, setSort] = useState<'추천순' | '가까운 순'>('추천순');
  const pb = picksOf(ds);
  const who = Object.keys(pb) as Member[];
  const rows = t === '내 추천' && ds.my
    ? rank({ 주용: ds.my }, '추천순', ['주용']).sort((a, b) => (sort === '가까운 순' ? carKm('주용', a.r) - carKm('주용', b.r) : 0))
    : rank(pb, sort);
  const n = candidates(ds).length;
  const mine = ds.saved.filter(([m]) => m === '주용').map(([, r]) => r);
  const toRoom = useToRoom();
  return (
    <Ph soft>
      <Bar title="추천 여행지" onBack={nav.back} right={<button type="button" className="t13 b6" style={{ ...S('min-height: 44u; padding: 0 10u'), color: '#0F5E9C', border: 0, background: 'none' }} onClick={() => nav.go('ds3')}>{ds.my ? '취향 고치기' : '나도 고르기'}</button>} />
      <main className="body" style={S('gap: 10u')}>
        <Seg items={['내 추천', '우리 방 추천'] as const} on={t} onPick={(v) => (v === '내 추천' && !ds.my ? nav.go('ds3') : setT(v))} />
        <div className="row" style={{ ...S('gap: 8u'), flex: 'none' }}>
          {(['추천순', '가까운 순'] as const).map((x) => <button key={x} type="button" className={'chip' + (sort === x ? ' on' : '')} style={sort === x ? undefined : { background: '#fff' }} onClick={() => setSort(x)}>{x}</button>)}
        </div>
        <Only />
        <div className="g2m" style={GRID2}>
        {rows.map((x, i) => {
          const far = farthest(x.r);
          const far2 = `가장 먼 ${far.m} ${hm(far.t)}`;
          if (t === '내 추천' && ds.my) {
            return <RegionCard key={x.r} i={i + 1} r={x.r} sub={<ThemeChips r={x.r} picks={[ds.my]} />}
              lines={[['car', `${HOME.주용.city}에서 ${carKm('주용', x.r)}km`]]} />;
          }
          return <RegionCard key={x.r} i={i + 1} r={x.r}
            sub={<ThemeChips r={x.r} picks={who.map((m) => pb[m]!)} />}
            lines={[['clock', far2]]} />;
        })}
        </div>
      </main>
      {/* 12/01 대표: '+ 추가'를 누르면 아래 요약 줄 — 내가 추가한 여행지 수 · 후보함 · 확인(채팅방으로). 추가 전에는 이전 바닥 줄 */}
      {mine.length ? (
        <SumBar label="여행지" count={mine.length} thumbs={mine.map((r) => <Circ key={r} size={40} photo={regionPhoto(r)} style={{ borderRadius: u(12) }} />)} onOk={toRoom}
          extra={<Btn k="s" m onClick={() => nav.go('s21', { tab: '여행지·숙소', room: 'dest4' })} style={{ flex: 'none' }}>후보함</Btn>} />
      ) : (
        <footer className="foot row" style={{ alignItems: 'center', justifyContent: 'space-between', gap: u(12) }}>
          <a className="b6" style={{ fontSize: u(13), lineHeight: u(18), color: '#0E1C2B' }} onClick={() => nav.go('s21', { tab: '여행지·숙소', room: 'dest4' })}>후보 {n}곳</a>
          <Btn k="s" m onClick={() => nav.go('s21', { tab: '여행지·숙소', room: 'dest4' })} style={{ flex: 'none', gap: u(2) }}>후보함<Ic n="chev" s={16} w={2} /></Btn>
        </footer>
      )}
    </Ph>
  );
}

// ---- D5 · D5b 여행지 정보 (D9: 정해진 여행지)
const Sect = ({ t, sub }: { t: string; sub?: string }) => <div className="row" style={S('gap: 8u')}><span className="h3 grow">{t}</span>{sub ? <span className="t12 sec">{sub}</span> : null}</div>;
const MODES: [Mode, IconName][] = [['자차', 'car'], ['버스', 'bus'], ['기차', 'train']];
const GRID = { display: 'grid', gridTemplateColumns: 'minmax(0, 1.25fr) repeat(3, minmax(0, 1fr))', gap: u(4), alignItems: 'center' } as const;
export function DsInfo({ r: r0 }: { r: string }) {
  const nav = useNav();
  const toast = useToast();
  const { d } = useStore();
  const ds = useDs();
  const save = useSave();
  const r = ((REGIONS as string[]).includes(r0) ? r0 : '청송') as Region;
  const info = RINFO[r];
  const fixed = ds.fixed?.r === r;
  const [menu, setMenu] = useState(false);
  const mine = ds.saved.some(([m, y]) => m === '주용' && y === r);
  // 맞는 스타일: 내가 고른 것 중 / 일행이 고른 것 중(얼굴) / 고른 것 중 이 지역에 없는 것
  const pb = picksOf(ds);
  const myC = ds.my ? chipsFor(r, ds.my) : [];
  const others: { m: Member; name: string }[] = [];
  const none = new Set(myC.filter((c) => c.lv === 0).map((c) => c.name));
  for (const m of ['수진', '민수', '지훈'] as Member[]) {
    if (!pb[m]) continue;
    for (const c of chipsFor(r, pb[m]!)) (c.lv > 0 ? others.push({ m, name: c.name }) : none.add(c.name));
  }
  const evs = eventsOn(r);
  const rows = [...MEMBERS].sort((a, b) => myTime(b, r) - myTime(a, r));
  const c = course(info.course);
  return (
    <Ph soft>
      <Hero photo={regionPhoto(r) || 'hero'} title={r} onBack={nav.back} cap={<>{info.line}</>}
        right={(
          <span className="row" style={{ position: 'absolute', top: 0, right: u(12), gap: u(8) }}>
            <button type="button" className="gl" aria-label="좋아요" style={{ margin: `${u(6)} 0 0`, padding: 0, width: u(44), justifyContent: 'center' }} onClick={() => d({ t: 'ds', f: (x) => ({ ...x, liked: x.liked.includes(r) ? x.liked.filter((y) => y !== r) : [...x.liked, r] }) })}>
              <Ic n="heart" s={20} fill={ds.liked.includes(r)} />
            </button>
            {fixed ? <button type="button" className="gl" aria-label="더 보기" style={{ margin: `${u(6)} 0 0`, padding: 0, width: u(44), justifyContent: 'center' }} onClick={() => setMenu(!menu)}><Ic n="dots" s={20} /></button> : null}
          </span>
        )} />
      <main className="body" style={S('gap: 12u; padding-top: 14u')}>
        <div className="col" style={{ ...S('gap: 2u'), flex: 'none' }}>
          <div className="row" style={S('gap: 8u')}><h2 className="h2">{r}</h2><span className="t13 sec">{info.sido}</span>{fixed ? <Tag k="b"><Ic n="check" s={12} w={3} />정해진 여행지</Tag> : null}</div>
        </div>
        {fixed ? (
          <section className="card col" style={{ ...S('gap: 10u'), flex: 'none' }}>
            <span className="b6">{r}에서 이어서 정해 보세요</span>
            <NextTools r={r} />
          </section>
        ) : null}
        {/* 앱 댓글 11/30: 고르지 않았어도 가 볼 이유(축제 · 행사) → 대표 장소 → 코스를 먼저, 일행 이동시간은 맨 아래 */}
        {evs.length ? <section className="card col" style={{ ...S('gap: 10u'), flex: 'none' }}>
          <Sect t="가면 좋을 이유" sub="축제 · 행사" />
          {evs.length ? evs.map((x, i) => (
            <div key={x.e.id} className="col" style={S('gap: 10u')}>
              {i ? <div className="dv" /> : null}
              <div className="row" style={{ alignItems: 'flex-start', gap: u(10) }}>
                {x.e.img || (x.e.photo && photoOf(x.e.photo)) ? <Circ size={52} photo={x.e.img || photoOf(x.e.photo!)} style={{ borderRadius: u(12), flex: 'none' }} /> : null}
                <div className="col grow" style={{ gap: 0 }}>
                  <span className="row" style={{ gap: u(6), flexWrap: 'wrap' }}><span className="b6">{x.e.name}</span><Tag k={x.kind === '확정' ? 'g' : ''}>{x.kind}</Tag></span>
                  <span className="t13 sec">{x.when}{x.e.venue ? ` · ${x.e.venue}` : ''}</span>
                  {x.hit ? <span className="t12" style={{ color: '#0B6B45', fontWeight: 600 }}>여행 날짜와 겹쳐요</span> : x.e.note ? <span className="t12 sec">{x.e.note}</span> : null}
                </div>
              </div>
            </div>
          )) : null}
        </section> : null}
        <Sect t="대표 장소" />
        <div className="row hsc" style={{ gap: u(10), flex: 'none' }}>
          {info.places.map((n) => (
            <a key={n} className="col" style={{ gap: u(4), width: u(104), flex: 'none', color: 'inherit' }} onClick={() => nav.go('s09', { name: n })}>
              <span className="sq" style={{ width: u(104), height: u(78), borderRadius: u(12), ...(photoOf(n) ? bg(photoOf(n)!) : {}) }} />
              <span className="t12 b6 el">{n}</span>
            </a>
          ))}
        </div>
        {c ? (
          <>
            <Sect t="이 지역의 코스" sub="커뮤니티" />
            <a className="flat row" style={{ ...S('padding: 10u; gap: 10u'), color: 'inherit', flex: 'none' }} onClick={() => nav.go('cmc1', { c: c.id })}>
              <Circ size={56} photo={photoOf(info.places[0])} style={{ borderRadius: u(12) }} />
              <div className="col grow" style={{ gap: u(1), minWidth: 0 }}><span className="b6 el">{c.title}</span><span className="t12 sec el">{c.days === 1 ? '당일' : `${c.days - 1}박 ${c.days}일`} · {c.region.join(' · ')}</span></div>
              <span className="t13 b6" style={{ color: '#0F5E9C', display: 'inline-flex', alignItems: 'center', whiteSpace: 'nowrap' }}>코스 보기<Ic n="chev" s={16} w={2} /></span>
            </a>
          </>
        ) : null}
        {!fixed && (myC.length || others.length) ? (
          <section className="card col" style={{ ...S('gap: 10u'), flex: 'none' }}>
            <Sect t="맞는 스타일" />
            {myC.some((x) => x.lv > 0) ? <div className="col" style={S('gap: 5u')}><span className="t12 sec b6">내가 고른 것 중</span><div className="wrap" style={{ gap: u(4) }}>{myC.filter((x) => x.lv > 0).map((x) => <Chip key={x.name} name={x.name} lv={x.lv} />)}</div></div> : null}
            {others.length ? <div className="col" style={S('gap: 5u')}><span className="t12 sec b6">일행이 고른 것 중</span><div className="wrap" style={{ gap: u(6) }}>{others.map((x) => <span key={x.m + x.name} className="tag b"><Face who={x.m} size={16} />{x.name}</span>)}</div></div> : null}
            {none.size ? <div className="col" style={S('gap: 5u')}><span className="t12 sec b6">고른 것 중 이 지역에 없는 것</span><div className="wrap" style={{ gap: u(4) }}>{[...none].map((x) => <Chip key={x} name={x} lv={0} />)}</div></div> : null}
          </section>
        ) : null}
        <section className="card col" style={{ ...S('gap: 2u'), flex: 'none' }}>
          <Sect t="일행별 이동시간" sub="고른 수단 기준 오래 걸리는 순" />
          <div style={{ ...GRID, padding: `${u(2)} 0 ${u(4)}` }}>
            <span />
            {MODES.map(([m, ic]) => <span key={m} className="t12 sec b6" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: u(3) }}><Ic n={ic} s={14} w={2} />{m}</span>)}
          </div>
          {rows.map((m) => {
            const tm = times(m, r);
            return (
              <div key={m} style={{ ...GRID, minHeight: u(44) }}>
                <div className="row" style={{ gap: u(8), minWidth: 0 }}><Face who={m} size={30} /><div className="col" style={{ gap: 0, minWidth: 0 }}><span className="b6">{m}</span><span className="t12 sec el">{HOME[m].city} 출발</span></div></div>
                {MODES.map(([md2]) => {
                  const v = tm[md2];
                  const chosen = HOME[m].mode === md2;
                  return v === null ? <span key={md2} className="t12" style={{ textAlign: 'center', color: '#8A96A3' }}>열차 없음</span>
                    : <span key={md2} style={{ textAlign: 'center', borderRadius: u(8), padding: `${u(4)} 0`, fontSize: u(13), lineHeight: u(18), fontVariantNumeric: 'tabular-nums', ...(chosen ? { background: '#E1EEF8', color: '#0F5E9C', fontWeight: 700 } : { color: '#0E1C2B' }) }}>{hm(v)}</span>;
                })}
              </div>
            );
          })}
        </section>
      </main>
      {fixed ? null : (
        <footer className="foot">
          <Btn k={mine ? 's' : 'p'} icon={mine ? 'check' : undefined} onClick={() => { save(r); if (!mine) toast(`${josa(r, '을')} 후보에 추가했어요`); }}>추가</Btn>
          <Heart r={r} big />
        </footer>
      )}
      {menu ? (
        <>
          <div style={{ position: 'absolute', inset: 0, zIndex: 5 }} onClick={() => setMenu(false)} />
          <div className="card col" role="menu" style={{ position: 'absolute', top: u(56), right: u(12), zIndex: 6, padding: u(6), gap: 0, minWidth: u(200), boxShadow: '0 8px 28px rgba(14,28,43,.18)' }}>
            <button type="button" role="menuitem" className="t13 b6" style={{ textAlign: 'left', padding: `${u(12)} ${u(12)}`, border: 0, background: 'none' }} onClick={() => { setMenu(false); nav.go('ds4', { tab: 'room' }); }}>다른 여행지 찾아보기</button>
            <button type="button" role="menuitem" className="t13 b6" style={{ textAlign: 'left', padding: `${u(12)} ${u(12)}`, border: 0, background: 'none' }}
              onClick={() => { setMenu(false); d({ t: 'ds', f: (x) => push({ ...x, fixed: null, vote: null }, { k: 'sys', text: '주용 님이 여행지를 다시 정하기로 했어요' }) }); nav.reset([{ id: 'chats' }, { id: 'room5' }]); }}>여행지 다시 정하기</button>
          </div>
        </>
      ) : null}
    </Ph>
  );
}

// ---- D6 후보함 · D6s 후보가 한 곳일 때
/** lib: 모아 보기(21)의 '여행지·숙소' 칸으로 열 때 — 머리 제목과 칸 칩만 다름 (앱 댓글 11/30) */
export function DsBox({ lib = false }: { lib?: boolean } = {}) {
  const nav = useNav();
  const { d } = useStore();
  const ds = useDs();
  const toRoom = useToRoom();
  const cs = candidates(ds);
  const order = rank(picksOf(ds)).map((x) => x.r);
  const start = () => {
    d({ t: 'ds', f: (x) => push({ ...x, vote: { by: '주용', votes: {} } }, { k: 'sys', text: '주용 님이 여행지 투표를 시작했어요' }, { k: 'vote' }) });
    toRoom();
  };
  return (
    <Ph soft>
      <Bar title={lib ? '모아 보기' : '여행지 후보'} onBack={nav.back} />
      <main className="body" style={S('gap: 10u')}>
        {lib ? <div className="row hsc chipx" style={S('gap: 8u')}><button type="button" className="chip on">여행지 · 후보 {cs.length}</button></div> : null}
        <Ctx />
        {/* v2.7: 맛집 목록 · 추천 여행지와 같은 두 칸 카드 (앱 댓글 11/30) */}
        <div className="g2m" style={GRID2}>
          {cs.map((c) => {
            const ev = eventsOn(c.r).find((x) => x.hit);
            const far = farthest(c.r);
            return (
              <RegionCard key={c.r} i={order.indexOf(c.r) + 1} r={c.r}
                sub={(
                  <div className="col" style={S('gap: 4u')}>
                    {ev ? <div className="wrap" style={{ gap: u(4) }}><Tag k="g">{md(ev.e.start)}–{md(ev.e.end)} {ev.e.name.includes('월드컵') ? '월드컵' : '행사'}</Tag></div> : null}
                    <div className="row t12 sec" style={S('gap: 5u; min-width: 0')}><Faces who={c.by} size={18} /><span className="el">{names(c.by)} 추가</span></div>
                  </div>
                )}
                lines={[['clock', `가장 먼 ${far.m} ${hm(far.t)}`]]} />
            );
          })}
        </div>
        <button type="button" className="slot" style={{ justifyContent: 'center', flex: 'none', font: 'inherit', color: '#0F5E9C', fontWeight: 600 }} onClick={() => nav.go('ds4', { tab: 'room' })}><Ic n="plus" s={18} w={2} />추천 여행지에서 더 추가</button>
        {cs.length === 1 ? <p className="t13 sec" style={{ textAlign: 'center' }}>후보가 한 곳이에요. 다른 곳을 더 추가하면 투표로 정할 수 있어요.</p> : null}
      </main>
      <Foot col>
        {ds.fixed ? <Btn k="s" onClick={toRoom}>{josa(ds.fixed.r, '으로')} 정해졌어요 · 방으로</Btn>
          : ds.vote ? <Btn k="s" onClick={toRoom}>투표 보러 가기</Btn>
          : cs.length >= 2 ? <Btn k="p" onClick={start}>투표 시작</Btn>
          : cs.length === 1 ? <Btn k="p" onClick={() => { d({ t: 'ds', f: (x) => push({ ...x, fixed: { r: cs[0].r, how: 'one' } }, { k: 'sys', text: `주용 님이 여행지를 ${josa(cs[0].r, '으로')} 정했어요` }, { k: 'next', r: cs[0].r }) }); toRoom(); }}>{josa(cs[0].r, '으로')} 정하기</Btn>
          : <Btn k="g" disabled>후보를 추가해 주세요</Btn>}
        <span className="t12 sec" style={{ textAlign: 'center' }}>{ds.vote || ds.fixed ? '투표는 방에서 이어져요' : cs.length >= 2 ? '누구나 시작할 수 있어요 · 한 사람 한 표 · 24시간' : '누구나 누를 수 있어요 · 바로 정해져요'}</span>
      </Foot>
    </Ph>
  );
}
