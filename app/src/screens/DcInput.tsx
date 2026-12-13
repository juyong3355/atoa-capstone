// AtoA 시연 데모 · 날짜조율 입력 화면 (채팅방 · 친구 고르기, 날짜 입력, 가능한 날 입력, 가능한 날짜 보기) · 261125 v0.8
// v0.8: 가능한 날 입력 · 가능한 날짜 보기를 응답 4단계(선호 · 가능 · 비선호 · 불가능)로. 모양은 시안 v4.5 ⑨ D1 · D2 (날짜조율명세 v0.5)
// 배치는 날짜조율 시안(261117 v0.8)의 Pick-Room · Pick-Friends · Date-Input(-Solo) · Avail-Starter · Avail-Member · Deadline-Sheet · Extend-Sheet · Avail-Overview
import { useState, type CSSProperties, type ReactNode } from 'react';
import { useToast } from '../App';
import { useNav } from '../nav';
import { course, coursePhoto } from '../data/community';
import { Av, Btn, Circ, Foot, Ic, josa, Ph, S, Seg, Tag } from '../ui/kit';
import { useStore } from '../state/store';
import { availDay, Calendar, ChoiceRow, DayCell, DC, mehDay, okDay, plainDay, prefDay, RadioRow, SettingRow, Sheet } from '../datecoord/ui';
import {
  addDays, ariaDay, dateTimeLabel, DAY_MS, dayNumber, diffDays, HOUR_MS, kstDate, mdDow, monthDayLabel, monthKey, nightsLabel, rangeShort,
} from '../datecoord/dates';
import type { Mark, Marks } from '../datecoord/recommend';
import {
  confirmDates, DEADLINE_OPTIONS, DEFAULT_DEADLINE_HOURS, DEFAULT_MONTH, EXTEND_OPTIONS, EXTEND_REASONS, extendDeadline, getRoom, hasExtended, ME,
  nextRoomId, respondedMembers, roomSub, startCoordination, startDraftRoom, submitResponse, waitingMembers, dateEntry, DRAFT_ID, type PersonId,
  withScen,
} from '../datecoord/model';
import { SOON } from './DcRoom';

const today = () => kstDate(Date.now());
const firstMonth = () => (DEFAULT_MONTH > monthKey(today()) ? DEFAULT_MONTH : monthKey(today()));

function Head({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  const nav = useNav();
  return (
    <header className="bar">
      <button type="button" className="ib" aria-label="뒤로" onClick={() => nav.back()}><Ic n="back" s={24} /></button>
      <h1>{title}{sub ? <span className="sub">{sub}</span> : null}</h1>
      {right ? <span style={S('padding-right: 10u; display: flex')}>{right}</span> : null}
    </header>
  );
}

// ── 채팅방 · 친구 고르기 (Pick-Room · Pick-Friends) ──

const FRIENDS: PersonId[] = ['수진', '민수'];

export function DcPick() {
  const nav = useNav();
  const toast = useToast();
  const { s, d } = useStore();
  const [tab, setTab] = useState<'채팅방' | '친구'>(s.social.pendingCourse ? '친구' : '채팅방'); // v2.5: 코스로 시작하면 친구를 골라 새 방
  const [sel, setSel] = useState<PersonId[]>(FRIENDS);
  const rooms = s.dc.rooms.filter((r) => !r.solo);
  const openRoom = (id: string) => {
    const room = getRoom(s.dc, id)!;
    const e = dateEntry(room, ME);
    if (e === 'soon') return toast(room.confirmed ? '이미 날짜가 확정된 방이에요 · 준비 중입니다' : SOON);
    if (e === 'avail') return nav.rebase([{ id: 'dcroom', p: { room: id } }, { id: 'dcavail', p: { room: id, mode: 'respond' } }]);
    nav.rebase([{ id: 'dcroom', p: { room: id, sheet: e } }]);
  };
  const pc = s.social.pendingCourse ? course(s.social.pendingCourse) : undefined;
  const start = () => {
    // v2.5: 코스로 시작하면 방 이름은 "〈지역〉 여행", 방에 코스를 붙임 (커뮤니티 명세 C6)
    d({ t: 'dc', f: (x) => { const y = startDraftRoom(x, sel); if (pc && y.draft) y.draft = { ...y.draft, name: `${pc.region[0]} 여행`, course: pc.id }; return y; } });
    nav.rebase([{ id: 'dcroom', p: { room: DRAFT_ID, sheet: 'q2' } }]);
  };
  return (
    <Ph soft>
      <Head title="날짜조율" />
      <main className="body" style={S('gap: 14u')}>
        {pc ? (
          <div className="card row" style={S('gap: 10u')}>
            <Circ size={44} photo={coursePhoto(pc)} icon="map" />
            <span className="col grow" style={{ gap: 0 }}><span className="t12 sec">이 코스로 여행 시작</span><span className="b6">{pc.title}</span><span className="t13 sec">{pc.region.join(' · ')}</span></span>
            <button type="button" className="ib" aria-label="코스 빼기" onClick={() => d({ t: 'social', f: (x) => ({ ...x, pendingCourse: null }) })}><Ic n="x" s={18} /></button>
          </div>
        ) : null}
        <div className="col" style={S('gap: 2u')}>
          <h2 className="h2">누구와 날짜를 정할까요?</h2>
          <span className="sec">여행방을 고르거나 친구를 골라 새로 시작해요</span>
        </div>
        <Seg items={['채팅방', '친구'] as const} on={tab} onPick={setTab} />
        {tab === '채팅방' ? (
          <>
            <div className="col" style={S('gap: 8u')}>
              {rooms.map((r) => {
                const st = dateEntry(r, ME);
                const col = r.coordination?.phase === 'collecting';
                return (
                  <ChoiceRow key={r.id} icon="users" photo={r.photo} title={withScen(r.id, r.name)} sub={roomSub(r)} onClick={() => openRoom(r.id)}
                    right={col ? <Tag k="w">조율 중 {respondedMembers(r).length}/{r.members.length}</Tag> : st === 'vote' ? <Tag k="b">투표 중</Tag> : null} />
                );
              })}
            </div>
            <span className="t13 sec" style={{ textAlign: 'center' }}>조율 중인 방을 고르면 바로 가능한 날 입력으로 들어가요</span>
          </>
        ) : (
          <div className="card col" style={S('gap: 2u; padding: 6u 14u')}>
            {FRIENDS.map((f) => {
              const on = sel.includes(f);
              return (
                <button key={f} type="button" className="lr" role="checkbox" aria-checked={on} onClick={() => setSel(on ? sel.filter((x) => x !== f) : [...sel, f])}
                  style={S('border: 0; background: none; padding: 6u 0; font: inherit; text-align: left; gap: 12u; min-height: 52u')}>
                  <Av who={f} />
                  <span className="h3 grow">{f}</span>
                  <span className={'cb' + (on ? ' on' : '')} aria-hidden="true">{on ? <Ic n="check" s={16} w={3} /> : null}</span>
                </button>
              );
            })}
            <div className="dv" />
            <button type="button" className="lr" onClick={() => toast(SOON)} style={S('border: 0; background: none; padding: 6u 0; font: inherit; text-align: left; gap: 12u; min-height: 52u')}>
              <span className="circ" style={S('width: 28u; height: 28u')}><Ic n="link" s={16} /></span>
              <span className="b6 grow">초대 링크로 부르기</span>
              <span className="sec" style={{ display: 'flex' }}><Ic n="chev" s={18} /></span>
            </button>
          </div>
        )}
      </main>
      {tab === '친구' ? (
        <Foot col style={S('gap: 8u')}>
          <span className="t13 sec" style={{ textAlign: 'center' }}>고른 친구들과 단체 여행방을 자동으로 만들어요</span>
          <Btn k="p" disabled={!sel.length} onClick={start}>{sel.length}명과 시작하기</Btn>
        </Foot>
      ) : null}
    </Ph>
  );
}

// ── 날짜 입력 (Date-Input · Date-Input-Solo) ──

export function DcDate({ id }: { id: string }) {
  const nav = useNav();
  const { s, d } = useStore();
  const solo = id === 'solo';
  const room = solo ? undefined : getRoom(s.dc, id);
  const [month, setMonth] = useState(firstMonth);
  const [start, setStart] = useState<string>();
  const [end, setEnd] = useState<string>();
  const t0 = today();
  const tap = (iso: string) => {
    if (!start || end || iso <= start) {
      setStart(iso);
      setEnd(undefined);
    } else setEnd(iso);
  };
  const confirm = () => {
    if (!start || !end) return;
    if (solo) {
      const nid = nextRoomId(s.dc);
      d({ t: 'dc', f: (x) => confirmDates(x, { kind: 'solo' }, start, end) });
      nav.rebase([{ id: 'dcroom', p: { room: nid } }]);
      return;
    }
    const nid = id === DRAFT_ID ? nextRoomId(s.dc) : id;
    d({ t: 'dc', f: (x) => confirmDates(x, { kind: 'room', roomId: id }, start, end) });
    nav.rebase([{ id: 'dcroom', p: { room: nid } }]);
  };
  const box = (label: string, v: string | undefined, active: boolean) => (
    <div className="opt col" style={{ ...S('align-items: flex-start; gap: 0; padding: 8u 14u'), ...(active ? { boxShadow: `inset 0 0 0 2px ${DC.blue}`, background: '#F4F9FD' } : {}) }}>
      <span className="t12 sec">{label}</span>
      <span className="h3" style={{ color: v ? '#0E1C2B' : '#8A96A3' }}>{v ? mdDow(v) : '달력에서 골라요'}</span>
    </div>
  );
  return (
    <Ph soft>
      <Head title="여행 날짜 입력" sub={solo ? '나의 여행 · 혼자' : `${room?.name} · ${room?.members.length}명`} />
      <main className="body" style={S('gap: 12u')}>
        <h2 className="h2">언제 떠나나요?</h2>
        <div className="g2" style={S('gap: 8u')}>
          {box('가는 날', start, !start || !!end)}
          {box('오는 날', end, !!start && !end)}
        </div>
        <Calendar month={month} minMonth={monthKey(t0)} onMonth={setMonth} renderDay={(iso) => {
          const edge = iso === start || iso === end;
          const mid = start && end && iso > start && iso < end;
          const look: CSSProperties = edge ? okDay : mid ? { ...plainDay(iso), background: DC.tint, color: DC.ink, fontWeight: 600 } : plainDay(iso);
          return (
            <DayCell key={iso} label={`${ariaDay(iso)}${iso === start ? ', 가는 날' : iso === end ? ', 오는 날' : ''}`} disabled={iso < t0} onClick={() => tap(iso)}
              look={{ ...look, opacity: iso < t0 ? 0.35 : 1 }}>{dayNumber(iso)}</DayCell>
          );
        }} />
        <span className="b6" style={S('padding: 0 4u')}>{start && end ? `${rangeShort(start, end)} · ${nightsLabel(diffDays(start, end))}` : start ? '오는 날을 눌러 주세요' : '가는 날을 눌러 주세요'}</span>
      </main>
      <Foot col style={S('gap: 8u')}>
        <span className="t13 sec" style={{ textAlign: 'center' }}>{solo ? '확정하면 내 여행방의 모든 여행 도구에 반영돼요' : '확정하면 여행방에 카드가 올라가고 모든 여행 도구에 반영돼요'}</span>
        <Btn k="p" disabled={!start || !end} onClick={confirm}>이 날짜로 확정</Btn>
      </Foot>
    </Ph>
  );
}

// ── 가능한 날 입력 (Avail-Starter · Avail-Member + Deadline-Sheet · Extend-Sheet) ──

type Brush = Mark | 'no';
// 좋은 쪽부터. 불가능은 지우개(칠하지 않은 날 = 불가능)
const BRUSHES: Brush[] = ['pref', 'ok', 'meh', 'no'];
const BRUSH_LABEL: Record<Brush, string> = { pref: '선호', ok: '가능', meh: '비선호', no: '불가능' };
const brushDot = (b: Brush): CSSProperties =>
  b === 'pref' ? { background: DC.blue }
    : b === 'ok' ? { background: DC.okBg, border: `1.5px solid ${DC.otherOk}` }
    : b === 'meh' ? { background: DC.mehBg, border: `1.5px dashed ${DC.mehLine}` }
    : { background: '#fff', border: '1.5px solid #9AA6B2' };
const markDay = (m: Mark | undefined, iso: string): CSSProperties => (m === 'pref' ? prefDay : m === 'ok' ? availDay : m === 'meh' ? mehDay : plainDay(iso));
/** 다른 사람의 응답 점 (선호 진한 파랑 · 가능 옅은 파랑 · 비선호 노랑 고리) */
const otherDot = (m: Mark, size = 6): CSSProperties => ({
  width: size, height: size, borderRadius: 99, boxSizing: 'border-box',
  ...(m === 'pref' ? { background: DC.blue } : m === 'ok' ? { background: DC.otherOk } : { border: `1.5px solid ${DC.mehLine}` }),
});

export function DcAvail({ id, mode, nights0 }: { id: string; mode: 'start' | 'respond'; nights0: number }) {
  const nav = useNav();
  const toast = useToast();
  const { s, d } = useStore();
  const room = getRoom(s.dc, id);
  const c = room?.coordination;
  const nights = mode === 'start' ? nights0 : c?.nights ?? 1;
  const [marks, setMarks] = useState<Marks>(() => ({ ...(mode === 'respond' ? c?.responses[ME] ?? {} : {}) }));
  const [brush, setBrush] = useState<Brush>('ok');
  const [month, setMonth] = useState(firstMonth);
  const [hours, setHours] = useState<number>(DEFAULT_DEADLINE_HOURS);
  const [pendHours, setPendHours] = useState<number>(DEFAULT_DEADLINE_HOURS);
  const [extDays, setExtDays] = useState(3);
  const [reason, setReason] = useState<string>(EXTEND_REASONS[0]);
  const [sheet, setSheet] = useState<'deadline' | 'extend' | null>(null);
  if (!room) return null;
  const t0 = today();
  const now = Date.now();
  const others = mode === 'respond' && c ? respondedMembers(room).filter((m) => m !== ME) : [];
  const nOf = (b: Mark) => Object.values(marks).filter((m) => m === b).length;
  const painted = Object.keys(marks).length;
  const paint = (iso: string) => {
    const next = { ...marks };
    if (brush === 'no' || next[iso] === brush) delete next[iso]; // 같은 붓으로 한 번 더 누르면 지워진다
    else next[iso] = brush;
    setMarks(next);
  };
  const starter = c?.starter === ME;
  const open = mode === 'start' || c?.phase === 'collecting';
  const request = () => {
    const nid = id === DRAFT_ID ? nextRoomId(s.dc) : id;
    d({ t: 'dc', f: (x) => startCoordination(x, id, nights, hours, marks, Date.now()) });
    nav.rebase([{ id: 'dcroom', p: { room: nid } }]);
  };
  const submit = () => {
    if (!open) return toast('응답이 마감돼 고칠 수 없어요');
    d({ t: 'dc', f: (x) => submitResponse(x, id, marks, Date.now(), ME) });
    nav.back();
  };
  const dlLabel = DEADLINE_OPTIONS.find((o) => o.hours === hours)?.label ?? `${hours}시간 뒤`;
  const ext = EXTEND_OPTIONS.find((o) => o.days === extDays)!;
  return (
    <Ph soft>
      <Head title="가능한 날 입력" sub={`${room.name} · ${nightsLabel(nights)}`}
        right={<Tag k="b">{mode === 'start' ? '내가 시작' : `${respondedMembers(room).length}/${room.members.length}명 응답`}</Tag>} />
      <main className="body" style={S('gap: 12u')}>
        <div className="col" style={S('gap: 2u')}>
          <h2 className="h2">갈 수 있는 날을 칠해 주세요</h2>
          <span className="sec">칠하지 않은 날은 ‘불가능’으로 봐요</span>
        </div>
        <Seg items={BRUSHES} on={brush} onPick={setBrush} render={(b) => (
          <><span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 99, boxSizing: 'border-box', ...brushDot(b) }} />{BRUSH_LABEL[b]}</>
        )} />
        <Calendar month={month} minMonth={monthKey(t0)} onMonth={setMonth} renderDay={(iso) => {
          const m = marks[iso];
          // 다른 사람 점은 좋은 쪽부터 (선호 → 가능 → 비선호)
          const oMarks = (['pref', 'ok', 'meh'] as Mark[]).flatMap((b) => others.filter((p) => c?.responses[p]?.[iso] === b).map(() => b));
          const past = iso < t0;
          const oLabel = oMarks.length ? ', 다른 사람 ' + (['pref', 'ok', 'meh'] as Mark[]).map((b) => [b, oMarks.filter((x) => x === b).length] as const).filter(([, n]) => n).map(([b, n]) => `${n}명 ${BRUSH_LABEL[b]}`).join(' ') : '';
          return (
            <DayCell key={iso} label={`${ariaDay(iso)}, ${m ? BRUSH_LABEL[m] : '불가능'}${oLabel}`} disabled={past} onClick={() => paint(iso)}
              look={{ ...markDay(m, iso), opacity: past ? 0.35 : 1 }}
              dots={<>{oMarks.map((b, i) => <span key={i} style={otherDot(b)} />)}</>}>
              {dayNumber(iso)}
            </DayCell>
          );
        }} />
        <div className="col" style={S('gap: 4u; padding: 0 4u')}>
          <span className="b6">선호 {nOf('pref')}일 · 가능 {nOf('ok')}일 · 비선호 {nOf('meh')}일</span>
          {mode === 'start' ? <span className="t13 sec">달력 어디든 칠할 수 있어요. 잘못 칠하면 ‘불가능’으로 지워요</span> : (
            <>
              {others.length ? (
                <span className="t13 sec row" style={S('gap: 10u; flex-wrap: wrap')}>
                  <span>다른 사람</span>
                  {(['pref', 'ok', 'meh'] as Mark[]).map((b) => <span key={b} className="row" style={S('gap: 5u')}><span style={otherDot(b, 7)} />{BRUSH_LABEL[b]}</span>)}
                </span>
              ) : null}
              {c ? <span className="t13 sec">마감 {dateTimeLabel(c.deadline)} · 투표 전까지 고칠 수 있어요</span> : null}
            </>
          )}
        </div>
      </main>
      <Foot col style={S('gap: 10u')}>
        {mode === 'start' ? (
          <>
            <SettingRow label="응답 마감" value={`${dlLabel} · ${dateTimeLabel(now + hours * HOUR_MS)}`} onClick={() => { setPendHours(hours); setSheet('deadline'); }} />
            <Btn k="p" disabled={painted === 0} onClick={request}>요청하기</Btn>
          </>
        ) : (
          <>
            {/* 시작한 사람은 미루지 않는다. 미루기는 한 사람 한 번까지 (두 번째는 준비 중) */}
            {!starter ? <SettingRow label="일정을 아직 모르면" value="마감 미루기" ink onClick={() => (hasExtended(room, ME) ? toast(SOON) : setSheet('extend'))} /> : null}
            <Btn k="p" onClick={submit}>입력 완료</Btn>
          </>
        )}
      </Foot>

      {sheet === 'deadline' ? (
        <Sheet title="응답 마감 시간" sub="마감이 지나면 미응답자는 빼고 진행해요" onClose={() => setSheet(null)}>
          <div className="col" role="radiogroup" aria-label="마감 시간" style={S('gap: 8u')}>
            {DEADLINE_OPTIONS.map((o) => (
              <RadioRow key={o.hours} title={o.label} sub={`${dateTimeLabel(now + o.hours * HOUR_MS)}${o.hours === DEFAULT_DEADLINE_HOURS ? ' · 기본' : ''}`} on={pendHours === o.hours} onClick={() => setPendHours(o.hours)} />
            ))}
            <RadioRow title="날짜와 시간 직접 고르기" on={false} onClick={() => toast(SOON)} />
          </div>
          <Btn k="p" onClick={() => { setHours(pendHours); setSheet(null); }}>이 시간으로 정하기</Btn>
        </Sheet>
      ) : null}
      {sheet === 'extend' && c ? (
        <Sheet title="마감을 미룰까요?" sub="근무표나 휴가 승인이 나올 때까지 기다려요" onClose={() => setSheet(null)}>
          <div className="col" role="radiogroup" aria-label="미룰 기간" style={S('gap: 8u')}>
            {EXTEND_OPTIONS.map((o) => (
              <RadioRow key={o.days} title={o.label} sub={`${dateTimeLabel(c.deadline + o.days * DAY_MS)}까지`} on={extDays === o.days} onClick={() => setExtDays(o.days)} />
            ))}
            <RadioRow title="날짜 직접 고르기" on={false} onClick={() => toast(SOON)} />
          </div>
          <div className="col" style={S('gap: 8u')}>
            <span className="t13 b6 sec">이유 (일행에게 보여요)</span>
            <div className="wrap" style={S('gap: 8u')}>
              {EXTEND_REASONS.map((r) => (
                <button key={r} type="button" className={'chip' + (r === reason ? ' on' : '')} aria-pressed={r === reason} onClick={() => setReason(r)}>{r}</button>
              ))}
            </div>
          </div>
          <div className="col" style={S('gap: 8u')}>
            <span className="t13 sec" style={{ textAlign: 'center' }}>미루면 여행방에 알리고, 모두의 마감이 함께 미뤄져요</span>
            <Btn k="p" onClick={() => {
              d({ t: 'dc', f: (x) => extendDeadline(x, id, extDays, reason, ME) });
              setSheet(null);
              toast(`마감을 ${ext.short} 미뤘어요`);
            }}>{ext.short} 미루기</Btn>
          </div>
        </Sheet>
      ) : null}
    </Ph>
  );
}

// ── 가능한 날짜 보기 (Avail-Overview) ──

export function DcOver({ id }: { id: string }) {
  const toast = useToast();
  const { s } = useStore();
  const room = getRoom(s.dc, id);
  const c = room?.coordination;
  const people = room ? respondedMembers(room) : [];
  const N = people.length;
  const firstItem = c?.result?.items[0]?.start;
  const best = () => {
    if (firstItem) return firstItem;
    let b: string | undefined;
    let bn = 0;
    // 추천안이 아직 없으면 선호 + 가능이 가장 많은 날
    const good = (m?: Mark) => m === 'pref' || m === 'ok';
    for (const p of people) for (const [iso, m] of Object.entries(c?.responses[p] ?? {})) {
      const n = people.filter((q) => good(c?.responses[q]?.[iso])).length;
      if (good(m) && (n > bn || (n === bn && b && iso < b))) { b = iso; bn = n; }
    }
    return b;
  };
  const [sel, setSel] = useState<string | undefined>(best);
  const [month, setMonth] = useState(() => (sel ? monthKey(sel) : firstMonth()));
  if (!room || !c) return null;
  const t0 = today();
  const of = (iso: string, b: Mark) => people.filter((p) => c.responses[p]?.[iso] === b);
  const goodOf = (iso: string) => people.filter((p) => ['pref', 'ok'].includes(c.responses[p]?.[iso] ?? ''));
  const noOf = (iso: string) => people.filter((p) => !c.responses[p]?.[iso]);
  const waiting = c.phase === 'collecting' ? waitingMembers(room) : c.closed?.excluded ?? [];
  const status = c.phase === 'collecting' ? `${N}/${room.members.length}명 응답` : waiting.length ? `${N}명 응답 · ${waiting.join('·')} 미응답` : `${N}명 모두 응답`;
  const shade = (k: number) => (k === 0 ? undefined : `rgba(20,112,184,${(0.18 + 0.82 * (k / Math.max(1, N))).toFixed(2)})`);
  const line = (label: string, who: PersonId[], color: string) => (
    <div className="row" style={S('gap: 10u; min-height: 32u')}>
      <span className="t13 b6" style={{ width: 56, flex: 'none', color }}>{label}</span>
      <span className="row wrap grow" style={S('gap: 8u')}>
        {who.length ? who.map((p) => <span key={p} className="row" style={S('gap: 5u')}><Av who={p} small /><span className="t13">{p}</span></span>) : <span className="t13 sec">없음</span>}
      </span>
    </div>
  );
  return (
    <Ph soft>
      <Head title="가능한 날짜 보기" sub={`${room.name} · ${status}`} />
      <main className="body" style={S('gap: 12u')}>
        <div className="row t13 sec" style={S('gap: 6u 12u; padding: 0 4u; flex-wrap: wrap')}>
          <span className="row" style={S('gap: 6u')}>0명
            <span aria-hidden="true" style={S('width: 64u; height: 10u; border-radius: 99px; background: linear-gradient(90deg, rgba(20,112,184,.12), #1470B8)')} />
            {N}명 가능
          </span>
          <span className="row" style={S('gap: 5u')}><span style={{ width: 7, height: 7, borderRadius: 99, background: DC.ink }} />선호 있음</span>
          <span className="row" style={S('gap: 5u')}><span style={{ width: 7, height: 7, borderRadius: 99, background: DC.mehLine }} />비선호 있음</span>
        </div>
        <Calendar month={month} minMonth={monthKey(t0)} onMonth={setMonth} renderDay={(iso) => {
          const k = goodOf(iso).length; // 진하기 = 선호 + 가능 인원
          const pz = of(iso, 'pref').length;
          const mz = of(iso, 'meh').length;
          const strong = N > 0 && k / N >= 0.5;
          const look: CSSProperties = k
            ? { border: '1.5px solid transparent', background: shade(k), color: strong ? '#fff' : DC.ink, fontWeight: 600 }
            : plainDay(iso);
          const ring = iso === sel ? { boxShadow: '0 0 0 2px #fff, 0 0 0 4px #0E1C2B' } : {};
          return (
            <DayCell key={iso} label={`${ariaDay(iso)}, ${N}명 중 ${k}명 가능${pz ? `, ${pz}명 선호` : ''}${mz ? `, ${mz}명 비선호` : ''}`} disabled={iso < t0} onClick={() => setSel(iso)}
              look={{ ...look, ...ring, opacity: iso < t0 ? 0.35 : 1 }}
              dots={<>
                {pz ? <span style={{ width: 6, height: 6, borderRadius: 99, background: DC.ink }} /> : null}
                {mz ? <span style={{ width: 6, height: 6, borderRadius: 99, background: DC.mehLine }} /> : null}
              </>}>
              {dayNumber(iso)}
            </DayCell>
          );
        }} />
        {sel ? (
          <section className="card col" style={S('gap: 6u; flex: none')} aria-label={monthDayLabel(sel)}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <h3 className="h3">{monthDayLabel(sel)}</h3>
              <span className="t13 b6" style={{ color: DC.ink }}>{N}명 중 {goodOf(sel).length}명 가능</span>
            </div>
            {line('선호', of(sel, 'pref'), DC.ink)}
            {line('가능', of(sel, 'ok'), DC.okText)}
            {line('비선호', of(sel, 'meh'), DC.mehText)}
            {line('불가능', noOf(sel), '#4F5E6F')}
            {waiting.length ? line('응답 전', waiting, '#8A96A3') : null}
            {/* 투표 후보로 추가는 규칙이 미정이라 준비 중 */}
            <Btn k="g" m style={S('flex: none; margin-top: 6u')} onClick={() => toast(SOON)}>{josa(rangeShort(sel, addDays(sel, c.nights)), '을')} 투표 후보로 추가</Btn>
          </section>
        ) : <span className="t13 sec" style={{ textAlign: 'center' }}>날짜를 누르면 누가 되는지 보여요</span>}
      </main>
    </Ph>
  );
}
