// AtoA 시연 데모 · 날짜조율 상태와 규칙 · 261125 v0.8 (v0.4: 대화 시각 · 읽은 자리 · 채팅 목록용 한 줄, v0.8: 예시 응답 4단계)
// 11_날짜조율_개발테스트(261116)의 state/logic.ts를 옮겨 온 것. 화면 이동은 앱의 화면 스택이 맡고,
// 여기는 (상태, 입력) → 새 상태인 순수 함수만 둔다. 사람은 강릉 3명(주용 · 수진 · 민수)으로 통일 (11/24 인터뷰)
import { DAY_MS, HOUR_MS, MIN_MS, nightsLabel, rangeLong, rangeShort } from './dates';
import { decide, recommend, tallyVotes, type Marks, type RecResult, type Responses } from './recommend';

export type PersonId = '주용' | '수진' | '민수';
export const ME: PersonId = '주용';

// at: 올라온 시각(ms). 규칙 함수는 시각 없이 넣고, 상태에 넣을 때 stamp()가 지금 시각을 붙인다 (v0.4)
export type ChatItem = (
  | { type: 'system'; text: string }
  | { type: 'msg'; from: PersonId; text: string }
  | { type: 'request' }
  | { type: 'recommend' }
  | { type: 'confirm' }
) & { at?: number };

export interface Extension { by: PersonId; until: number; days: number; reason: string }
export type CloseHow = 'all' | 'time' | 'starter';

export interface Coordination {
  starter: PersonId;
  nights: number;
  requestedAt: number;
  deadline: number;
  responses: Partial<Record<PersonId, Marks>>;
  extensions: Extension[];
  phase: 'collecting' | 'voting' | 'done';
  closed?: { how: CloseHow; at: number; excluded: PersonId[] };
  result?: RecResult;
  votes: Partial<Record<PersonId, number>>;
  votingAt?: number;
}

export interface Confirmed { start: string; end: string; how: 'solo' | 'input' | 'vote'; by?: PersonId; voters?: number; topVotes?: number }

export interface Room {
  id: string;
  name: string;
  members: PersonId[];
  solo?: boolean;
  chat: ChatItem[];
  coordination?: Coordination;
  confirmed?: Confirmed;
  photo?: 'sunrise' | 'gpbeach' | 'room-wish' | 'room-winter' | 'room-woojeong'; // 12/01 팀원 수정본: 방 사진
  course?: string; // v2.5: 커뮤니티 '이 코스로 여행 시작'으로 만든 방의 코스
}

// seen: 방마다 내가 읽은 대화 수 (채팅 목록의 안 읽은 수, v0.4)
export interface Dc { epoch: number; seq: number; rooms: Room[]; draft?: Room; seen: Record<string, number> }
export type DateStatus = 'none' | 'collecting' | 'voting' | 'confirmed';
export type Target = { kind: 'solo' } | { kind: 'room'; roomId: string };

export const DRAFT_ID = 'draft';
export const GANGNEUNG = 'gangneung';
export const TR_ROOM = 'gangneung4'; // v2.4: 교통 시연 방 '강릉 해맞이 · 넷이서'
export const DS_ROOM = 'dest4';
// v2.7: 엑스포 시연용 — 방 이름 뒤에 그 방이 맡은 시연을 괄호로 (대표 11/29)
// 12/01 팀원 수정본(ps3) 반영: 발표 시나리오 방(gangneung2)을 따로 두고, 원래 강릉 방은 '액티비티, 맛집' 시연용
export const GANGNEUNG2 = 'gangneung2';
export const SCENARIO: Record<string, string> = { gangneung: '액티비티, 맛집', gangneung2: '발표 시나리오', dest4: '여행지 선택', woojeong: '날짜조율', gangneung4: '교통' };
export const withScen = (id: string, name: string) => (SCENARIO[id] ? `${name} (${SCENARIO[id]})` : name); // v2.7: 여행지 추천 시연 방 '겨울 여행 · 넷이서'
export const DEFAULT_NIGHTS = 1;
export const DEFAULT_DEADLINE_HOURS = 24;
export const DEFAULT_MONTH = '2026-12';

export const DEADLINE_OPTIONS = [
  { hours: 12, label: '12시간 뒤' },
  { hours: 24, label: '24시간 뒤' },
  { hours: 72, label: '3일 뒤' },
  { hours: 168, label: '1주일 뒤' },
] as const;
export const EXTEND_OPTIONS = [
  { days: 1, label: '하루 더', short: '하루' },
  { days: 3, label: '3일 더', short: '3일' },
  { days: 7, label: '1주일 더', short: '1주일' },
] as const;
export const EXTEND_REASONS = ['근무표 대기', '휴가 승인 대기', '다른 일정 확인 중'] as const;

// 봇이 쓰는 예시 응답 (11_ data/sample_trip.json, 12월 주말 중심). v0.8: 4단계 — 옛 애매 → 비선호, 선호를 더함 (시안 v4.5 D1 · D2와 같음)
export const SAMPLE: Record<PersonId, Marks> = {
  주용: { '2026-12-05': 'ok', '2026-12-06': 'ok', '2026-12-12': 'pref', '2026-12-13': 'pref', '2026-12-19': 'ok', '2026-12-20': 'ok', '2026-12-26': 'meh', '2026-12-27': 'meh' },
  수진: { '2026-12-05': 'meh', '2026-12-06': 'ok', '2026-12-12': 'ok', '2026-12-13': 'ok', '2026-12-19': 'pref', '2026-12-20': 'pref', '2026-12-26': 'ok', '2026-12-27': 'ok' },
  민수: { '2026-12-05': 'ok', '2026-12-06': 'ok', '2026-12-12': 'pref', '2026-12-13': 'ok', '2026-12-19': 'meh', '2026-12-20': 'ok' },
};

export function initialDc(now: number): Dc {
  return {
    epoch: now,
    seq: 1,
    rooms: [
      {
        id: GANGNEUNG2, name: '강릉 해맞이 여행', members: ['주용', '수진', '민수'], photo: 'sunrise', chat: [],
        confirmed: { start: '2026-12-31', end: '2027-01-01', how: 'vote', voters: 3, topVotes: 3 },
      },
      {
        id: GANGNEUNG, name: '강릉 해맞이 여행', members: ['주용', '수진', '민수'], photo: 'gpbeach', chat: [],
        confirmed: { start: '2026-12-31', end: '2027-01-01', how: 'vote', voters: 3, topVotes: 3 },
      },
      TR_ROOM0(),
      DS_ROOM0(),
      {
        id: 'woojeong', name: '우정여행', photo: 'room-woojeong', members: ['주용', '수진', '민수'],
        chat: [
          { type: 'system', text: '수진님이 여행방을 만들었어요', at: now - 50 * MIN_MS },
          { type: 'msg', from: '수진', text: '이번엔 진짜 가자! 12월에 1박 2일 어때?', at: now - 48 * MIN_MS },
          { type: 'msg', from: '민수', text: '좋아, 날짜부터 맞추자. 난 주말만 돼', at: now - 46 * MIN_MS },
          { type: 'msg', from: '주용', text: '내가 날짜조율 올릴게', at: now - 35 * MIN_MS },
        ],
      },
    ],
    // 처음엔 우정여행은 다 읽음 (11/30 대표: '동기 여행' 방은 우정여행(날짜조율)과 겹쳐 뺌)
    seen: { woojeong: 4 }, // 11/30 대표: '겨울 우정여행'(날짜만 정해진 방)은 '겨울 여행 · 넷이서(여행지 선택)'과 겹쳐 뺌
  };
}

/** 시각이 없는 대화에 지금 시각을 붙인다 (새로 만든 상태에만 쓴다) */
export function stamp(dc: Dc, now: number): Dc {
  for (const r of [...dc.rooms, ...(dc.draft ? [dc.draft] : [])]) for (const it of r.chat) if (it.at === undefined) it.at = now;
  return dc;
}

// ── 채팅 목록 (v0.4) ──
export const lastAt = (room: Room): number => room.chat.reduce((m, it) => Math.max(m, it.at ?? 0), 0);
export function unreadOf(dc: Dc, room: Room): number {
  const from = dc.seen[room.id] ?? 0;
  return room.chat.slice(from).filter((it) => !(it.type === 'msg' && it.from === ME)).length;
}
export const totalUnread = (dc: Dc) => dc.rooms.reduce((n, r) => n + unreadOf(dc, r), 0);
export function markSeen(dc: Dc, roomId: string): Dc {
  const room = dc.rooms.find((r) => r.id === roomId);
  if (!room || dc.seen[roomId] === room.chat.length) return dc;
  return { ...dc, seen: { ...dc.seen, [roomId]: room.chat.length } };
}
/** 채팅 목록의 마지막 대화 한 줄. 카드는 [날짜 조율] · [날짜 투표] · [날짜 확정] 한 줄 글로 */
export function previewOf(room: Room): string {
  const it = room.chat[room.chat.length - 1];
  if (!it) return '';
  if (it.type === 'system') return it.text;
  if (it.type === 'msg') return it.from === ME ? it.text : `${it.from}: ${it.text}`;
  const c = room.coordination;
  if (it.type === 'request') return `[날짜 조율] ${nightsLabel(c?.nights ?? 1)} 여행 날짜를 정해요`;
  if (it.type === 'recommend') return c?.result?.noCommonDate ? '[날짜 투표] 모두 가능한 날이 없습니다' : `[날짜 투표] 추천 날짜 ${c?.result?.items.length ?? 0}개가 나왔어요`;
  return room.confirmed ? `[날짜 확정] ${rangeLong(room.confirmed.start, room.confirmed.end)}` : '[날짜 확정]';
}

// ── 읽기 ──
export const getRoom = (dc: Dc, id: string): Room | undefined => (id === DRAFT_ID ? dc.draft : dc.rooms.find((r) => r.id === id));

export function dateStatus(room: Room): DateStatus {
  if (room.confirmed) return 'confirmed';
  const c = room.coordination;
  if (!c) return 'none';
  return c.phase === 'collecting' ? 'collecting' : 'voting';
}
export const respondedMembers = (room: Room): PersonId[] => {
  const c = room.coordination;
  return c ? room.members.filter((m) => m in c.responses) : [];
};
export const waitingMembers = (room: Room): PersonId[] => {
  const c = room.coordination;
  return c ? room.members.filter((m) => !(m in c.responses)) : [];
};
export const hasExtended = (room: Room, who: PersonId) => !!room.coordination?.extensions.some((e) => e.by === who);

/** 응답하지 않아 빠진 사람의 투표는 미정이라 막는다 */
export function canVote(room: Room, who: PersonId): boolean {
  const c = room.coordination;
  return !!c && c.phase === 'voting' && who in c.responses && (c.result?.items.length ?? 0) > 0;
}
/** 마감을 미룬 사람이 있으면 총무 마감은 미정이라 막는다 */
export function canCloseNow(room: Room, who: PersonId): boolean {
  const c = room.coordination;
  return !!c && c.phase === 'collecting' && c.starter === who && c.extensions.length === 0;
}

export type DateEntry = 'soon' | 'q2' | 'avail' | 'vote';
export function dateEntry(room: Room, who: PersonId): DateEntry {
  const st = dateStatus(room);
  if (st === 'confirmed') return 'soon'; // 확정 뒤 변경 · 재조율은 명세 9장
  if (st === 'none') return 'q2';
  if (st === 'collecting') return 'avail';
  return canVote(room, who) ? 'vote' : 'soon';
}

/** 진행사항 띠의 글 (v0.8 시안의 '진행사항' 문구) */
export function progressText(room: Room): string {
  const st = dateStatus(room);
  const c = room.coordination;
  if (st === 'confirmed') return '다음은 여행지를 정해요';
  if (st === 'none') return '여행지와 날짜부터 정해요';
  if (st === 'collecting') return `${respondedMembers(room).length}/${room.members.length}명이 응답했어요`;
  if (c?.result && c.result.items.length === 0) return '모두 가능한 날이 없습니다';
  return `추천 날짜 ${c?.result?.items.length ?? 0}개 중에 골라 주세요`;
}
export function statusTag(room: Room): [string, string] {
  const st = dateStatus(room);
  if (st === 'confirmed') return [`${rangeShort(room.confirmed!.start, room.confirmed!.end)} 확정`, 'g'];
  if (st === 'none') return ['날짜 미정', ''];
  if (st === 'collecting') return ['날짜 조율 중', 'w'];
  return ['날짜 투표 중', 'b'];
}
export function roomSub(room: Room): string {
  if (room.solo) return room.confirmed ? `혼자 · ${rangeShort(room.confirmed.start, room.confirmed.end)} 확정` : '혼자';
  const n = `${room.members.length}명`;
  const st = dateStatus(room);
  if (st === 'confirmed') return `${n} · ${rangeShort(room.confirmed!.start, room.confirmed!.end)} 확정`;
  if (st === 'none') return `${n} · 날짜 미정`;
  if (st === 'collecting') return `${n} · 가능한 날 모으는 중`;
  return `${n} · 날짜 투표 중`;
}

// ── 바꾸기 (모두 새 상태를 돌려줌) ──
const clone = (dc: Dc): Dc => structuredClone(dc);

function commitRoom(d: Dc, roomId: string, who: PersonId): Room | undefined {
  if (roomId !== DRAFT_ID) return d.rooms.find((r) => r.id === roomId);
  const room = d.draft;
  if (!room) return undefined;
  room.id = `room-${d.seq++}`;
  room.chat.unshift({ type: 'system', text: `${who}님이 여행방을 만들었어요` });
  d.rooms.push(room);
  d.draft = undefined;
  return room;
}
/** 다음에 만들어질 방의 id (화면이 미리 알고 그 방으로 이동하려고) */
export const nextRoomId = (dc: Dc) => `room-${dc.seq}`;

function closeResponses(room: Room, how: CloseHow, now: number): void {
  const c = room.coordination!;
  const excluded = room.members.filter((m) => !(m in c.responses));
  c.responses = Object.fromEntries(room.members.filter((m) => m in c.responses).map((m) => [m, c.responses[m]!]));
  c.result = recommend(c.responses as Responses, c.nights);
  c.phase = 'voting';
  c.votingAt = now;
  c.closed = { how, at: now, excluded };
  const count = Object.keys(c.responses).length;
  const exText = `${excluded.join('·')}님 미응답`;
  const text = how === 'all'
    ? (c.result.noCommonDate ? `${count}명 모두 입력했어요` : `${count}명 모두 입력했어요 · 이제 응답은 고칠 수 없어요`)
    : how === 'starter' ? `${c.starter}님이 응답을 마감했어요 · ${exText}` : `응답이 마감됐어요 · ${exText}`;
  room.chat.push({ type: 'system', text }, { type: 'recommend' });
}

function autoClose(room: Room, now: number): void {
  const c = room.coordination;
  if (!c || c.phase !== 'collecting') return;
  if (room.members.every((m) => m in c.responses)) closeResponses(room, 'all', now);
  else if (now >= c.deadline) closeResponses(room, 'time', now);
}

function finalizeVote(room: Room): void {
  const c = room.coordination!;
  const items = c.result!.items;
  const voters = room.members.filter((m) => m in c.votes);
  const votes = voters.map((m) => c.votes[m]!);
  const rank = decide(votes, items.length);
  const tally = tallyVotes(votes, items.length);
  const win = items[rank - 1];
  c.phase = 'done';
  room.confirmed = { start: win.start, end: win.end, how: 'vote', voters: voters.length, topVotes: tally[rank - 1] };
  const summary = items
    .map((item, i) => ({ item, count: tally[i], rank: i }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count || a.rank - b.rank)
    .map((x) => `${rangeShort(x.item.start, x.item.end)} ${x.count}표`)
    .join(', ');
  room.chat.push({ type: 'system', text: `투표가 끝났어요 · ${summary}` }, { type: 'confirm' });
}

export function startDraftRoom(dc: Dc, friends: PersonId[]): Dc {
  const d = clone(dc);
  d.draft = { id: DRAFT_ID, name: '새 여행방', members: [ME, ...friends], chat: [] }; // 임시 규칙: 친구로 만든 방 이름
  return d;
}

export function confirmDates(dc: Dc, target: Target, start: string, end: string, who: PersonId = ME): Dc {
  if (!(start < end)) return dc;
  const d = clone(dc);
  if (target.kind === 'solo') {
    d.rooms.push({
      id: `room-${d.seq++}`, name: '나의 여행', members: [who], solo: true,
      chat: [{ type: 'system', text: '내 여행방을 만들었어요' }, { type: 'system', text: '여행 날짜를 정했어요' }, { type: 'confirm' }],
      confirmed: { start, end, how: 'solo', by: who },
    });
    return d;
  }
  const ex = getRoom(d, target.roomId);
  if (!ex || dateStatus(ex) !== 'none') return dc;
  const room = commitRoom(d, target.roomId, who)!;
  room.confirmed = { start, end, how: 'input', by: who };
  room.chat.push({ type: 'system', text: `${who}님이 여행 날짜를 입력했어요` }, { type: 'confirm' });
  return d;
}

export function startCoordination(dc: Dc, roomId: string, nights: number, deadlineHours: number, marks: Marks, now: number, who: PersonId = ME): Dc {
  if (Object.keys(marks).length === 0) return dc;
  const d = clone(dc);
  const ex = getRoom(d, roomId);
  if (!ex || dateStatus(ex) !== 'none') return dc; // 여행방 하나에 날짜조율은 하나
  const room = commitRoom(d, roomId, who)!;
  room.coordination = {
    starter: who, nights, requestedAt: now, deadline: now + deadlineHours * HOUR_MS,
    responses: { [who]: marks }, extensions: [], phase: 'collecting', votes: {},
  };
  room.chat.push({ type: 'system', text: `${who}님이 날짜 조율을 시작했어요` }, { type: 'request' });
  autoClose(room, now);
  return d;
}

export function submitResponse(dc: Dc, roomId: string, marks: Marks, now: number, who: PersonId = ME, say?: string): Dc {
  const room0 = getRoom(dc, roomId);
  const c0 = room0?.coordination;
  if (!room0 || !c0 || c0.phase !== 'collecting' || !room0.members.includes(who)) return dc;
  const d = clone(dc);
  const room = getRoom(d, roomId)!;
  room.coordination!.responses[who] = { ...marks };
  if (say) room.chat.push({ type: 'msg', from: who, text: say });
  autoClose(room, now);
  return d;
}

export function extendDeadline(dc: Dc, roomId: string, days: number, reason: string, who: PersonId = ME): Dc {
  const room0 = getRoom(dc, roomId);
  if (!room0?.coordination || room0.coordination.phase !== 'collecting' || hasExtended(room0, who)) return dc;
  const d = clone(dc);
  const room = getRoom(d, roomId)!;
  const c = room.coordination!;
  c.deadline += days * DAY_MS; // 임시 규칙: 모두의 마감이 함께 미뤄지고 여행방에 알림
  c.extensions.push({ by: who, until: c.deadline, days, reason });
  const amount = EXTEND_OPTIONS.find((o) => o.days === days)?.short ?? `${days}일`;
  room.chat.push({ type: 'system', text: `${who}님이 마감을 ${amount} 미뤘어요 · ${reason}` });
  return d;
}

export function closeByStarter(dc: Dc, roomId: string, now: number, who: PersonId = ME): Dc {
  const room0 = getRoom(dc, roomId);
  if (!room0 || !canCloseNow(room0, who)) return dc;
  const d = clone(dc);
  closeResponses(getRoom(d, roomId)!, 'starter', now);
  return d;
}

export function castVote(dc: Dc, roomId: string, rank: number, who: PersonId = ME): Dc {
  const room0 = getRoom(dc, roomId);
  if (!room0 || !canVote(room0, who)) return dc;
  if (rank < 1 || rank > room0.coordination!.result!.items.length) return dc;
  const d = clone(dc);
  const room = getRoom(d, roomId)!;
  const c = room.coordination!;
  c.votes[who] = rank;
  // 임시 규칙: 응답한 사람이 모두 투표하면 끝나고 바로 확정
  if (respondedMembers(room).every((m) => m in c.votes)) finalizeVote(room);
  return d;
}

export function say(dc: Dc, roomId: string, who: PersonId, text: string): Dc {
  const d = clone(dc);
  getRoom(d, roomId)?.chat.push({ type: 'msg', from: who, text });
  return d;
}

// v2.4: 교통 시연 방 — 4명(주용 대구 · 지훈 경산 자차 · 수진 서울 · 민수 부산). 날짜 · 여행지 · 숙소 · 공동 계획까지 정해진 방 (교통기능 명세 10장)
// 지훈은 날짜조율 봇이 아니라 PersonId에 넣지 않고 이 방 멤버로만 둠
function TR_ROOM0(): Room {
  return {
    id: TR_ROOM, name: '새해 소원 빌러 가기', members: ['주용', '수진', '민수', '지훈' as PersonId], photo: 'room-wish', chat: [],
    confirmed: { start: '2026-12-31', end: '2027-01-01', how: 'vote', voters: 4, topVotes: 4 },
  };
}
// v2.7: 여행지 추천 시연 방 — 4명(주용 대구 · 수진 서울 · 민수 부산 · 지훈 경산 자차). 날짜만 1.16–1.17로 정해지고 여행지는 아직 (여행지기능 화면 시안 2장)
function DS_ROOM0(): Room {
  return {
    id: DS_ROOM, name: '겨울 축제', photo: 'room-winter', members: ['주용', '수진', '민수', '지훈' as PersonId], chat: [],
    confirmed: { start: '2027-01-16', end: '2027-01-17', how: 'vote', voters: 4, topVotes: 4 },
  };
}
/** 옛 저장에 넷이서 방이 없으면 강릉 방 다음에 끼워 넣음 */
export function withTrRoom(dc: Dc): Dc {
  // 12/01 팀원 수정본(ps3) 반영: 방 사진 · 발표 시나리오 방(gangneung2)을 강릉 방 앞에 끼워 넣음
  dc = { ...dc, rooms: dc.rooms.map((r) => (r.id === TR_ROOM ? { ...r, photo: 'room-wish' } : r.id === GANGNEUNG ? { ...r, photo: 'gpbeach' } : r.id === GANGNEUNG2 ? { ...r, photo: 'sunrise' } : r)) };
  if (!dc.rooms.some((r) => r.id === GANGNEUNG2)) {
    const ci = dc.rooms.findIndex((r) => r.id === GANGNEUNG);
    const rr = [...dc.rooms];
    const src = rr[ci];
    if (src) { rr.splice(ci, 0, { ...src, id: GANGNEUNG2, photo: 'sunrise', chat: [] }); dc = { ...dc, rooms: rr }; }
  }
  // 12/01 팀원 수정본: 방 사진 (옛 저장에도) · 12/01 앱 댓글: 방 이름 '겨울 축제'
  if (dc.rooms.some((r) => r.id === DS_ROOM && r.name !== '겨울 축제')) dc = { ...dc, rooms: dc.rooms.map((r) => (r.id === DS_ROOM ? { ...r, name: '겨울 축제' } : r)) };
  if (dc.rooms.some((r) => r.id === TR_ROOM && r.name !== '새해 소원 빌러 가기')) dc = { ...dc, rooms: dc.rooms.map((r) => (r.id === TR_ROOM ? { ...r, name: '새해 소원 빌러 가기' } : r)) }; // 12/01 앱 댓글
  if (dc.rooms.some((r) => (r.id === DS_ROOM || r.id === 'woojeong') && !r.photo)) dc = { ...dc, rooms: dc.rooms.map((r) => (r.id === DS_ROOM && !r.photo ? { ...r, photo: 'room-winter' } : r.id === 'woojeong' && !r.photo ? { ...r, photo: 'room-woojeong' } : r)) };
  if (dc.rooms.some((r) => r.id === 'dongi')) dc = { ...dc, rooms: dc.rooms.filter((r) => r.id !== 'dongi') }; // 11/30: 옛 저장의 '동기 여행' 방도 뺌
  if (!dc.rooms.some((r) => r.id === DS_ROOM)) { // v2.7: 여행지 추천 방도 옛 저장에 끼워 넣음 (넷이서 교통 방 다음)
    const rooms = [...dc.rooms];
    const j = rooms.findIndex((r) => r.id === TR_ROOM);
    rooms.splice(j >= 0 ? j + 1 : rooms.length, 0, DS_ROOM0());
    dc = { ...dc, rooms };
  }
  if (dc.rooms.some((r) => r.id === DATES_ID)) dc = { ...dc, rooms: dc.rooms.filter((r) => r.id !== DATES_ID) }; // 11/30: 옛 저장의 '겨울 우정여행' 방도 뺌
  if (dc.rooms.some((r) => r.id === TR_ROOM)) return dc;
  const i = dc.rooms.findIndex((r) => r.id === GANGNEUNG);
  const rooms = [...dc.rooms];
  rooms.splice(i + 1, 0, TR_ROOM0());
  return { ...dc, rooms };
}

// v2.5: 날짜만 정해진 여행방 '겨울 우정여행' — 3명(주용 대구 · 수진 서울 · 서연 대전). 날짜는 투표로 1.9–1.10, 여행지는 아직 (커뮤니티 코스를 가져오면 정해짐)
// 서연은 날짜조율 봇이 아니라 PersonId에 넣지 않고 이 방 멤버로만 둠
export const DATES_ID = 'room-dates';
// 11/30: '겨울 우정여행' 방은 뺌 (방 내용은 v2.5 기록 · git 이력에 있음)
