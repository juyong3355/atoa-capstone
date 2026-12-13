// AtoA 시연 데모 · 날짜조율 여행방 (R2 · R3 · R5 카드, Q2 · Q3 · 여행 도구 · 투표 · 마감 시트) · 261125 v0.8 (v0.4: 방을 보고 있으면 읽음, v0.8: 근거 문구 색 이름)
// 흐름은 날짜조율 시안(261117 v0.8), 여행방 머리 · 띠 · 대화 · 시트는 v3.9 부품
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useToast } from '../App';
import { useNav } from '../nav';
import type { IconName } from '../ui/iconData';
import { Av, Btn, Circ, Ic, josa, Ph, S, Seg, Tag, Traveler } from '../ui/kit';
import { useStore } from '../state/store';
import { Me, SysLine } from './Room';
import { LiveMsg, RoomBand, RoomHead, RoomInBar, ToolGrid, useLiveFrom, type ToolSt } from './RoomKit';
import { MenuDrawer } from './Room';
import { TRIP_TOOLS } from '../data/tools';
import { course, coursePhoto } from '../data/community';
import { CardHead, ChoiceRow, DC, RadioRow, Sheet } from '../datecoord/ui';
import { dateTimeLabel, diffDays, nightsLabel, rangeCard, rangeLong, rangeShort, remainLabel } from '../datecoord/dates';
import { missingGroupLabel, reasonText } from '../datecoord/phrases';
import type { Responses } from '../datecoord/recommend';
import {
  canCloseNow, canVote, castVote, closeByStarter, dateEntry, dateStatus, getRoom, markSeen, ME, progressText, respondedMembers, statusTag,
  waitingMembers, type PersonId, type Room,
  withScen,
} from '../datecoord/model';


export const SOON = '준비 중입니다';
type SheetId = 'q2' | 'q3' | 'tools' | 'vote' | 'close' | null;
const half: CSSProperties = { flex: 1, minWidth: 0 };

/** 방 상태에 맞는 날짜조율 다음 단계 (여행 도구 · 띠 · 채팅방 고르기가 같이 씀) */
export function useOpenDate(room: Room | undefined, setSheet: (s: SheetId) => void) {
  const nav = useNav();
  const toast = useToast();
  return () => {
    if (!room) return;
    const e = dateEntry(room, ME);
    if (e === 'soon') toast(SOON);
    else if (e === 'q2') setSheet('q2');
    else if (e === 'vote') setSheet('vote');
    else nav.go('dcavail', { room: room.id, mode: 'respond' });
  };
}

function DashAv({ who }: { who: PersonId }) {
  return (
    <span className="av s" aria-label={`${who} 미응답`} style={{ background: '#fff', color: '#8A96A3', boxShadow: 'inset 0 0 0 1.5px #B8C2CC', overflow: 'hidden', opacity: 0.45 }}>
      <Traveler fg="#C5CDD5" bg="#FFFFFF" who={who} />
    </span>
  );
}

// ── 대화 안의 카드 3종 ──

function RequestCard({ room, onClose }: { room: Room; onClose: () => void }) {
  const nav = useNav();
  const toast = useToast();
  const c = room.coordination!;
  const open = c.phase === 'collecting'; // 투표가 시작되면 요청 카드의 단추는 쓸 수 없다
  const responded = respondedMembers(room);
  const waiting = waitingMembers(room);
  const mine = ME in c.responses;
  const starter = c.starter === ME;
  const deadline = dateTimeLabel(c.deadline);
  const input = () => nav.go('dcavail', { room: room.id, mode: 'respond' });
  const over = () => nav.go('dcover', { room: room.id });
  // 마감을 미룬 사람이 있을 때 총무가 마감해도 되는지는 미정이라 막는다 (준비 중 목록)
  const closeNow = () => (canCloseNow(room, ME) ? onClose() : toast('마감을 미룬 사람이 있을 때 마감하기는 준비 중입니다'));
  return (
    <section className="card col" aria-label="날짜 조율 요청" style={S('gap: 12u; align-self: stretch; flex: none')}>
      <CardHead title={`${nightsLabel(c.nights)} 여행 날짜를 정해요`} sub={open ? `${c.starter}님이 시작 · 가능한 날 모으는 중` : `${c.starter}님이 시작 · 응답 마감`} />
      <div className="col" style={S('gap: 8u')}>
        <div className="row" style={S('gap: 10u')}>
          <span className="row" style={S('gap: 4u')}>{room.members.map((m) => (m in c.responses ? <Av key={m} who={m} small /> : <DashAv key={m} who={m} />))}</span>
          <span className="b6 grow" style={{ textAlign: 'right' }}>{responded.length}/{room.members.length}명 응답</span>
        </div>
        <span aria-hidden="true" style={S('height: 4u; border-radius: 2u; background: #E6EAEE; overflow: hidden; display: flex')}>
          <span style={{ width: `${(responded.length / room.members.length) * 100}%`, background: DC.blue, borderRadius: 2, transition: 'width .4s' }} />
        </span>
        {open ? <span className="t13 sec">{mine && waiting.length ? `${waiting.join('·')}님을 기다리는 중 · 마감 ${deadline}` : `마감 ${deadline} · ${remainLabel(c.deadline, Date.now())}`}</span> : null}
      </div>
      <div className="row" style={S('gap: 8u')}>
        {mine ? <Btn k="g" m style={half} disabled={!open} onClick={input}>내 응답 수정</Btn> : <Btn k="p" m style={half} disabled={!open} onClick={input}>응답하기</Btn>}
        <Btn k="s" m style={half} disabled={!open} onClick={over}>가능한 날짜 보기</Btn>
      </div>
      {starter ? (
        <div className="row" style={S('gap: 8u')}>
          <Btn k="g" m style={half} disabled={!open} onClick={closeNow}>지금 마감하기</Btn>
          {/* 알림 방법이 미정이라 준비 중 */}
          <Btn k="g" m style={half} disabled={!open} onClick={() => toast(SOON)}>카톡으로 알리기</Btn>
        </div>
      ) : null}
    </section>
  );
}

function RecommendCard({ room, onVote }: { room: Room; onVote: () => void }) {
  const nav = useNav();
  const toast = useToast();
  const c = room.coordination!;
  const result = c.result!;
  const items = result.items;
  const excluded = c.closed?.excluded ?? [];
  const count = Object.keys(c.responses).length;
  const done = c.phase === 'done';
  const voted = respondedMembers(room).filter((m) => m in c.votes).length;
  const myVote = c.votes[ME];
  const title = result.noCommonDate ? '모두 가능한 날이 없습니다' : `추천 날짜 ${items.length}개가 나왔어요`;
  const sub = result.noCommonDate
    ? items.length ? '빠지는 사람이 적은 날짜부터 보여 드려요' : undefined
    : excluded.length === 0 ? `${count}명 모두 입력 · ${nightsLabel(c.nights)} 기준` : `${count}명 응답 · ${excluded.join('·')}님 미응답 · ${nightsLabel(c.nights)} 기준`;
  const rows: ReactNode[] = [];
  items.forEach((item, i) => {
    const prev = items[i - 1];
    if (result.noCommonDate && (!prev || prev.missing.length !== item.missing.length)) {
      rows.push(<span key={'g' + i} className="t12 b6 sec" style={S('padding-top: 4u')}>{missingGroupLabel(item.missing.length)}</span>);
    } else if (i > 0) rows.push(<div key={'d' + i} className="dv" style={S('margin-left: 38u')} />);
    const n = Object.values(c.votes).filter((v) => v === i + 1).length;
    rows.push(
      <div key={item.start} className="row" style={S('min-height: 50u; gap: 12u')}>
        <span className="nb" style={i === 0 ? undefined : { background: DC.tint, color: DC.ink }}>{i + 1}</span>
        <span className="col grow" style={S('gap: 0; min-width: 0')}>
          <span className="h3">{rangeCard(item.start, item.end)}</span>
          <span className="t13" style={{ fontWeight: 500, color: item.allOk ? DC.good : DC.mehText }}>{reasonText(item, c.responses as Responses)}</span>
        </span>
        {n ? <Tag k={myVote === i + 1 ? 'b' : ''}>{n}표</Tag> : null}
      </div>,
    );
  });
  // 응답하지 않아 빠진 사람이 투표할 수 있는지는 미정이라 막는다 (준비 중 목록)
  const vote = () => (canVote(room, ME) ? onVote() : toast(SOON));
  return (
    <section className="card col" aria-label="추천 날짜 투표" style={S('gap: 12u; align-self: stretch; flex: none')}>
      <CardHead title={title} sub={sub} />
      {items.length ? <div className="col" style={S('gap: 2u')}>{rows}</div> : null}
      <div className="col" style={S('gap: 8u')}>
        {items.length ? (
          <span className="t13 sec">한 사람 한 표 · {voted}/{count}명 투표 · 동점이면 위쪽 날짜로 확정</span>
        ) : null}
        <div className="row" style={S('gap: 8u')}>
          {items.length ? <Btn k="p" m style={half} disabled={done} onClick={vote}>{myVote ? '투표 바꾸기' : '투표하기'}</Btn> : null}
          <Btn k="s" m style={half} disabled={done} onClick={() => nav.go('dcover', { room: room.id })}>가능한 날짜 보기</Btn>
        </div>
      </div>
    </section>
  );
}

const APPLIED: [IconName, string][] = [['pin', '여행지'], ['bed', '숙소'], ['train', '교통'], ['food', '맛집']];

function ConfirmCard({ room }: { room: Room }) {
  const f = room.confirmed!;
  const nights = nightsLabel(diffDays(f.start, f.end));
  const how = f.how === 'solo' ? `${nights} · 혼자 가는 여행` : f.how === 'input' ? `${nights} · ${f.by}님이 입력` : `${nights} · 투표 1위 (${f.voters}명 중 ${f.topVotes}표)`;
  return (
    <section className="card col" aria-label="여행 날짜 확정" style={S('gap: 12u; align-self: stretch; flex: none')}>
      <div className="col" style={S('gap: 2u')}>
        <span className="row t13 b6 okl" style={S('gap: 6u')}>
          <span style={S('width: 18u; height: 18u; border-radius: 99px; background: #0B6B45; color: #fff; display: flex; align-items: center; justify-content: center')}><Ic n="check" s={12} w={3.2} /></span>
          여행 날짜 확정
        </span>
        <h3 className="h2">{rangeLong(f.start, f.end)}</h3>
        <span className="sec">{how}</span>
      </div>
      <div className="dv" />
      <div className="col" style={S('gap: 10u')}>
        <span className="t13 b6 sec">모든 여행 도구에 이 날짜를 넣었어요</span>
        {/* 도구 아이콘은 표시만 하고 누를 수 없다 (준비 중 목록) */}
        <div className="g4">
          {APPLIED.map(([icn, t]) => (
            <span key={t} className="tc" style={S('font-size: 12u; line-height: 16u; gap: 4u; font-weight: 600')}>
              <span className="tool" style={S('width: 40u; height: 40u; border-radius: 12u')}><Ic n={icn} s={20} w={1.8} /></span>{t}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── 시트 ──

const DIAL = Array.from({ length: 10 }, (_, i) => i + 1);

function NightsDial({ n, onN }: { n: number; onN: (n: number) => void }) {
  const lst = useRef<HTMLDivElement>(null);
  const item = () => (lst.current?.querySelector('.it') as HTMLElement | null)?.offsetHeight || 44;
  useEffect(() => {
    if (lst.current) lst.current.scrollTop = (n - 1) * item();
    // 처음 한 번만 맞춘다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const t = useRef<number>();
  const onScroll = () => {
    window.clearTimeout(t.current);
    t.current = window.setTimeout(() => {
      if (!lst.current) return;
      const i = Math.round(lst.current.scrollTop / item());
      onN(Math.min(10, Math.max(1, i + 1)));
    }, 90);
  };
  const pick = (k: number) => {
    onN(k);
    lst.current?.scrollTo({ top: (k - 1) * item(), behavior: 'smooth' });
  };
  return (
    <div className="dial">
      <span className="win" />
      <div ref={lst} className="lst" onScroll={onScroll} role="listbox" aria-label="몇 박">
        {DIAL.map((k) => (
          <button key={k} type="button" role="option" aria-selected={k === n} className={'it' + (k === n ? ' on' : '')} onClick={() => pick(k)}>{nightsLabel(k)}</button>
        ))}
      </div>
    </div>
  );
}


function VoteSheet({ room, onClose }: { room: Room; onClose: () => void }) {
  const nav = useNav();
  const toast = useToast();
  const { d } = useStore();
  const c = room.coordination!;
  const items = c.result!.items;
  const [pick, setPick] = useState(c.votes[ME] ?? 1);
  const it = items[pick - 1];
  return (
    <Sheet title="여행 날짜 투표" sub="한 사람 한 표 · 동점이면 위쪽 날짜로 확정돼요" onClose={onClose}>
      <div className="col" role="radiogroup" aria-label="추천 날짜" style={S('gap: 8u')}>
        {items.map((item, i) => (
          <RadioRow key={item.start} title={rangeCard(item.start, item.end)} sub={reasonText(item, c.responses as Responses)} on={pick === i + 1} onClick={() => setPick(i + 1)} />
        ))}
      </div>
      <div className="col" style={S('gap: 8u')}>
        <Btn k="p" onClick={() => {
          d({ t: 'dc', f: (x) => castVote(x, room.id, pick, ME) });
          onClose();
          toast(`${rangeShort(it.start, it.end)}에 투표했어요`);
        }}>{rangeShort(it.start, it.end)}에 투표하기</Btn>
        <Btn k="s" onClick={() => { onClose(); nav.go('dcover', { room: room.id }); }}>가능한 날짜 보기</Btn>
      </div>
    </Sheet>
  );
}

function CloseSheet({ room, onClose }: { room: Room; onClose: () => void }) {
  const { d } = useStore();
  const waiting = waitingMembers(room).join('·');
  const n = respondedMembers(room).length;
  return (
    <Sheet title="지금 마감할까요?" sub={`${waiting}님은 아직 응답하지 않았어요`} onClose={onClose}>
      <p className="flat" style={S('margin: 0')}>
        <b>{waiting}님을 빼고 {n}명의 응답</b>으로 추천 날짜를 계산해요. 마감하면 응답은 더 고칠 수 없어요.
      </p>
      <div className="col" style={S('gap: 8u')}>
        <Btn k="p" onClick={() => { d({ t: 'dc', f: (x) => closeByStarter(x, room.id, Date.now(), ME) }); onClose(); }}>{n}명 응답으로 마감하기</Btn>
        <Btn k="g" onClick={onClose}>조금 더 기다리기</Btn>
      </div>
    </Sheet>
  );
}

// ── 여행방 ──

export function DcRoom({ id, sheet0 }: { id: string; sheet0?: string }) {
  const nav = useNav();
  const toast = useToast();
  const { s, d } = useStore();
  const room = getRoom(s.dc, id);
  const [sheet, setSheet] = useState<SheetId>((sheet0 as SheetId) || null);
  const [nights, setNights] = useState(1);
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const liveFrom = useLiveFrom(room?.chat.length ?? 0);
  const openDate = useOpenDate(room, setSheet);
  const main = useRef<HTMLElement>(null);
  const len = room?.chat.length ?? 0;
  useEffect(() => {
    if (main.current) main.current.scrollTo({ top: main.current.scrollHeight, behavior: len > 0 ? 'smooth' : 'auto' });
  }, [len, room?.coordination?.phase]);
  useEffect(() => {
    if (!room) nav.root(); // 방이 사라졌으면(처음부터 등) 홈으로
  }, [room, nav]);
  // 이 방을 보고 있는 동안 올라온 대화는 읽은 것으로 (채팅 목록의 안 읽은 수, v0.4)
  useEffect(() => {
    if (len) d({ t: 'dc', f: (x) => markSeen(x, id) });
  }, [len, id, d]);
  if (!room) return null;
  const st = dateStatus(room);
  const [tag] = statusTag(room);
  const c = room.coordination;
  const band = () => {
    if (st === 'confirmed') return toast(SOON);
    if (st === 'collecting' && c && ME in c.responses) return nav.go('dcover', { room: room.id });
    openDate();
  };
  return (
    <Ph>
      <RoomHead title={withScen(room.id, room.name)} n={room.members.length} onMenu={() => setMenu(true)} />
      <RoomBand icon="cal" line={progressText(room)} onOpen={band}
        action={{ label: st === 'confirmed' ? '날짜 보기' : st === 'voting' ? '투표하기' : st === 'collecting' ? (c && ME in c.responses ? '현황 보기' : '가능한 날 입력') : '날짜조율', icon: 'cal', onClick: band }}
        steps={[['날짜', st === 'confirmed' ? -1 : st === 'collecting' && c ? `${respondedMembers(room).length}/${room.members.length}` : st === 'voting' ? '투표' : 0], ['여행지', 0], ['숙소', 0], ['교통', 0]]} />
      {room.course && course(room.course) ? (
        // v2.5: '이 코스로 여행 시작'으로 만든 방 — 위쪽에 코스 카드 고정, 날짜가 정해지면 여행방으로 (커뮤니티 명세 C6, v1.4에서 옮김)
        <div className="card row" style={S('gap: 10u; margin: 0 12u 8u; flex: none')}>
          <Circ size={40} photo={coursePhoto(course(room.course)!)} icon="map" />
          <a className="col grow" onClick={() => nav.go('cmc1', { c: room.course! })} style={{ gap: 0, color: 'inherit', minWidth: 0 }}>
            <span className="t12 sec">이 방의 코스</span><span className="b6 el">{course(room.course)!.title}</span>
          </a>
          {room.confirmed ? (
            <Btn k="p" m onClick={() => {
              const c = course(room.course!)!;
              d({ t: 'newtrip', trip: { id: room.id, name: room.name, data: c.data, start: room.confirmed!.start, end: room.confirmed!.end, courseId: c.id, members: room.members.length } });
              nav.reset([{ id: 'home' }, { id: 's01' }]);
            }}>여행방 열기</Btn>
          ) : <span className="t12 sec">날짜가 정해지면 여행방으로</span>}
        </div>
      ) : null}
      <main ref={main} className="body chat-main" style={S('gap: 10u')}>
        {room.chat.map((it, i) => {
          if (it.type === 'system') return <SysLine key={i}>{it.text}</SysLine>;
          if (it.type === 'msg') return it.from === ME ? <Me key={i}><div className="bub me">{it.text}</div></Me> : <LiveMsg key={i} who={it.from} live={i >= liveFrom}>{it.text}</LiveMsg>;
          if (it.type === 'request') return c ? <RequestCard key={i} room={room} onClose={() => setSheet('close')} /> : null;
          if (it.type === 'recommend') return c?.result ? <RecommendCard key={i} room={room} onVote={() => setSheet('vote')} /> : null;
          return room.confirmed ? <ConfirmCard key={i} room={room} /> : null;
        })}
      </main>
      <RoomInBar open={open} onToggle={() => setOpen(!open)} hl={s.guide && st === 'none' && !sheet && !menu} panel={<ToolGrid tools={TRIP_TOOLS.map(([icn, label]) => ({
        icn, label, st: (label === '날짜조율' ? (st === 'confirmed' ? 'done' : 'next') : 'soon') as ToolSt,
        onClick: () => (label === '날짜조율' ? (setOpen(false), openDate()) : toast(label === '정산' || label === '액티비티' || label === '맛집' ? `${josa(label, '은')} '강릉 해맞이 여행' 방에서 써 볼 수 있어요` : SOON)),
      }))} />} />
      {menu ? (
        <MenuDrawer title={withScen(room.id, room.name)} sub={`${room.members.length}명 · ${tag}`} members={room.members} onClose={() => setMenu(false)} />
      ) : null}
      {sheet === 'q2' ? (
        <Sheet title="여행 날짜가 정해졌나요?" sub={`${room.name} · ${room.members.length}명`} onClose={() => setSheet(null)}>
          <div className="col" style={S('gap: 8u')}>
            <ChoiceRow icon="users" title="이제부터 정해야 해요" sub="일행과 가능한 날을 모아서 정해요" onClick={() => setSheet('q3')} />
            <ChoiceRow icon="cal" title="정해졌어요" sub="날짜를 바로 입력해요" onClick={() => { setSheet(null); nav.go('dcdate', { room: room.id }); }} />
          </div>
        </Sheet>
      ) : null}
      {sheet === 'q3' ? (
        <Sheet title="몇 박을 희망하나요?" sub="추천 날짜가 이 길이에 맞춰 나와요" onClose={() => setSheet(null)}>
          {/* 모르겠어요의 흐름은 시안이 없어 준비 중 */}
          <Seg items={['정해졌어요', '모르겠어요'] as const} on="정해졌어요" onPick={(v) => (v === '모르겠어요' ? toast(SOON) : null)} />
          <NightsDial n={nights} onN={setNights} />
          <span className="t13 sec" style={{ textAlign: 'center' }}>위아래로 굴려서 골라요</span>
          <Btn k="p" onClick={() => { setSheet(null); nav.go('dcavail', { room: room.id, mode: 'start', nights }); }}>{nightsLabel(nights)}로 다음</Btn>
        </Sheet>
      ) : null}
      {sheet === 'vote' && c?.result ? <VoteSheet room={room} onClose={() => setSheet(null)} /> : null}
      {sheet === 'close' && c ? <CloseSheet room={room} onClose={() => setSheet(null)} /> : null}
    </Ph>
  );
}

