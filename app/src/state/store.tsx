// AtoA 시연 데모 · 공통 상태 · 261129 v2.5 (v2.5: 커뮤니티 — 여행방마다 추가한 곳 · 계획을 한 벌씩(trip · byTrip), 코스로 시작한 새 여행방, 커뮤니티 반응 값을 v1.4에서 옮김)
// 이전: 261125 v1.1 (v0.2: 날짜조율 dc, v0.4: dc에 넣을 때 대화 시각 붙이기, v1.1: 공동 계획 저장 · 기기에 진행 상태 저장)
// 화면끼리 이어지는 값만 여기에 둔다. 한 화면 안에서만 쓰는 값은 그 화면의 useState
import type { Member, Picks, Region } from '../data/dest';
import type { DayItem } from '../data/transit';
import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react';
import { LIKERS0, ME, PICKS0, PLACES, registerTrip, TRIPS, type CustomTrip, type TripId, type Who } from '../data/places';
import type { Comment, Post } from '../data/community';
import type { Recomposed } from '../data/recompose';
import { EDIT0, type EditRow } from '../data/plans';
import { initialDc, stamp, withTrRoom, type Dc } from '../datecoord/model';
import { resetFlow } from './flow';
import type { Expense, Payment } from '../settle/calc';
import { TRIP_SETTLE0, type TripSettle } from '../settle/trip';

// v2.2: 정산에서 바뀌는 값 (v1.2에서 옮김. 처음 값은 data/social.ts, 여기에는 사용자가 더한 것만).
// 친구 · 프로필 · 1:1 대화용 칸(favs · added · fgroups · imported · dm)은 그 화면을 붙일 때 쓰려고 모양만 같이 둠
export interface Social {
  pays: Payment[]; // 앱에서 끝낸 송금 (보냈어요 · 받았어요)
  nudged: string[]; // 다시 알린 송금 줄 (모임:보낸이>받는이)
  expenses: Record<string, Expense[]>; // 모임 → 더한 지출
  sgroups: { id: string; title: string; when: string; members: string[] }[]; // 새로 만든 정산
  favs: string[];
  added: string[];
  fgroups: { name: string; ids: string[] }[];
  imported: string[];
  dm: Record<string, string[]>;
  trip: TripSettle; // v2.3: 여행방(강릉) 정산 — 영수증 · 끝낸 송금 줄
  // v2.5 커뮤니티 (v1.4에서 옮김)
  following: string[]; // 팔로우한 사람 · 채널 id
  likedCourses: string[];
  savedCourses: string[];
  likedPosts: string[];
  comments: Record<string, Comment[]>; // 후기 · 코스 id → 내가 단 댓글
  myPosts: Post[]; // 내가 올린 후기 (맨 앞이 새 글)
  taken: Record<string, number>; // 코스 id → 내가 가져간 횟수
  pendingCourse: string | null; // '이 코스로 여행 시작' 뒤 누구랑 · 날짜조율 중인 코스
  trips: CustomTrip[]; // 코스로 시작해 만든 새 여행방
}
export const SOCIAL0: Social = { pays: [], nudged: [], expenses: {}, sgroups: [], favs: [], added: [], fgroups: [], imported: [], dm: {}, trip: TRIP_SETTLE0,
  following: [], likedCourses: [], savedCourses: [], likedPosts: [], comments: {}, myPosts: [], taken: {}, pendingCourse: null, trips: [] };

export type Crit = '최저 이동시간' | '균형 있게' | '여유롭게' | '고른 곳 모두 넣기';
export type FoodScope = 'AI 강추' | '전체' | '숙소 근처' | '일정 근처';
// v2.3: 선택안 1~3의 가중치 (0 = 이동시간 최우선, 100 = 가성비 최우선). crit2 · crit3은 옛 저장과 맞추려고 남겨 둠
export type Weights = [number, number, number];
export interface GroupSnap { i: number; excluded: string[]; crit2: Crit; crit3: Crit; wts?: Weights }

// v2.7: 여행지 추천 ('겨울 여행 · 넷이서' 방). 일행 봇의 취향 · 추가한 곳은 data/dest.ts의 시연 값, 여기에는 내 것과 진행만
export interface DsState {
  my: Picks | null; // 내가 고른 테마 · 세부 선택지 (추천 보기를 누른 것)
  jihun: boolean; // 지훈도 골랐는지 (주용이 고른 뒤 봇이 고름)
  saved: [Member, Region][]; // 추가한 곳 (후보)
  liked: Region[];
  vote: { by: Member; votes: Partial<Record<Member, Region>> } | null;
  fixed: { r: Region; how: 'pick' | 'vote' | 'one' } | null;
  log: DsLine[]; // 방에 올라간 줄 (순서대로)
}
export type DsLine = { k: 'sys'; text: string } | { k: 'msg'; who: Member; text: string } | { k: 'vote' } | { k: 'result' } | { k: 'next'; r: Region };
export const DS0: DsState = { my: null, jihun: false, saved: [['민수', '청송'], ['수진', '강릉']], liked: [], vote: null, fixed: null, log: [] };

// v2.4: 교통 ('강릉 해맞이 · 넷이서' 방, v1.5에서 옮김). 일행 봇의 값은 규칙으로 계산하고 여기에는 내 답 · 내가 고른 것 · 진행만 둠
export interface TrState {
  my: { mode: 'transit' | 'car'; origin: string } | null;
  out: string | null; back: string | null; // 고른 편 id
  booked: { out: boolean; back: boolean };
  ride: 'none' | 'riderOk' | 'fixed' | 'declined'; // 지훈 차 동승
  minsu: boolean; // 민수 봇이 편을 고름
  meetFixed: { place: string; at: number } | null;
  day1: DayItem[] | null; // v2.4: 교통 '일정 수정하기'에서 고른 AI 수정안의 첫날 일정 (없으면 공동 계획 그대로)
  liked: boolean;
  log: string[]; // 방에 올라간 줄
}

export interface State {
  trip: TripId; // v2.5: 지금 들어가 있는 여행방. 아래의 여행 값(picks ~ rainApplied, cplan 등)은 이 방의 것
  byTrip: Partial<Record<TripId, TripSlice>>; // v2.5: 지금 방이 아닌 여행방들의 값 (방을 바꾸면 서로 바꿔 끼움)
  cplan: Recomposed | null; // v2.5: 커뮤니티 코스를 다시 짜 '이 동선으로 계획하기'를 누른 공동 계획
  cshared: string | null; // v2.5: 여행방에 공유한 다시 짠 코스 id
  fromCourse: string[]; // v2.5: 코스에서 가져와 추가한 곳 ('코스에서 가져옴' 표시)
  picks: [string, Who][]; // 추가한 순서대로 (장소, 추가한 사람)
  likes: Record<string, Who[]>;
  tastes: string[];
  guide: boolean; // 따라하기 안내
  vote: Record<string, number>; // 내 응답 (선택지 → 0 좋아요, 1 나쁘지 않아요, 2 별로예요)
  foodScope: FoodScope;
  social: Social; // v2.2
  radius: 1 | 2 | 3;
  excluded: string[]; // 13에서 끈 곳
  crit2: Crit;
  crit3: Crit;
  wts: Weights; // v2.3
  mode: 'car' | 'bus';
  plan: number; // 고른 추천안 0 · 1 · 2
  shared: boolean;
  group: boolean; // 공동 계획이 있음
  gplan: GroupSnap | null; // v1.1: '이 동선으로 계획하기'를 누른 그 안 (고른 안 · 넣을 곳 · 기준). 다시 둘러봐도 그대로
  groupDay: 0 | 1;
  edit: EditRow[];
  editGuide: 'ask' | 'ok' | 'fixed';
  rainA: number;
  rainB: number;
  rainApplied: boolean;
  dc: Dc; // 홈 · 날짜조율 (v0.2)
  tr: TrState | null; // v2.4: 교통 (넷이서 방). 없으면 처음 값
  ds: DsState | null; // v2.7: 여행지 추천 (겨울 여행 · 넷이서 방). 없으면 처음 값
}

export const makeInitial = (): State => ({
  trip: 'gangneung',
  byTrip: {},
  cplan: null,
  cshared: null,
  fromCourse: [],
  // 12/01 팀원 수정본(ps3) 반영: 원래 강릉 방(액티비티 · 맛집 시연)은 주용이 담은 맛집 2곳과 주용의 좋아요를 비우고 시작 (주용이 직접 담는 장면)
  picks: PICKS0.filter(([n]) => n !== '정동진밥집' && n !== '정동진 바다마을횟집'),
  likes: Object.fromEntries(Object.entries(LIKERS0).map(([n, a]) => [n, a.filter((q) => q !== '주용')])),
  tastes: [],
  guide: true,
  vote: { '정동진 바다마을횟집': 0, '해마루': 1 },
  foodScope: '일정 근처',
  social: SOCIAL0,
  radius: 3,
  excluded: [],
  crit2: '최저 이동시간',
  crit3: '균형 있게',
  wts: [50, 20, 80], // v2.3: 균형 · 이동시간 쪽 · 가성비 쪽
  mode: 'car',
  plan: 0,
  shared: false,
  group: false,
  gplan: null,
  groupDay: 1,
  edit: EDIT0,
  editGuide: 'ask',
  rainA: 0,
  rainB: 0,
  rainApplied: false,
  dc: initialDc(Date.now()),
  tr: null,
  ds: null,
});
export const initial: State = makeInitial();

// v2.5: 여행방에 딸린 값 (방마다 한 벌). 홈 · 날짜조율(dc) · 친구 · 정산(social) · 교통(tr, 넷이서 방) · 따라하기 안내(guide)는 앱 전체에 한 벌
const GLOBAL_KEYS = ['trip', 'byTrip', 'guide', 'dc', 'social', 'tr', 'ds'] as const;
export type TripSlice = Omit<State, (typeof GLOBAL_KEYS)[number]>;
export function sliceOf(s: State): TripSlice {
  const o: Record<string, unknown> = { ...s };
  for (const k of GLOBAL_KEYS) delete o[k];
  return o as TripSlice;
}
export function makeSlice(trip: TripId): TripSlice {
  const g = sliceOf(makeInitial());
  if (trip === 'gangneung') return g;
  if (trip === 'gangneung2') return { ...g, picks: PICKS0 }; // 12/01 팀원 수정본(ps3) 반영: 발표 시나리오 방은 다 담긴 채 시작
  const t = TRIPS[trip];
  // 코스로 시작한 새 방 — 코스의 장소가 담긴 채 도착 (커뮤니티 명세 C6). 사진 없는 곳(앱에 없는 곳)은 빠짐
  const names = (t?.courseId ? COURSE_STOPS(t.courseId) : []).filter((n) => PLACES[n]);
  return { ...g, picks: names.map((n) => [n, ME] as [string, Who]), likes: {}, vote: {}, foodScope: '전체', edit: [], groupDay: 0, fromCourse: names, group: false, gplan: null, shared: false };
}
// v2.5: 코스의 장소 이름 (순환 import를 피하려고 커뮤니티 데이터가 늦게 넣어 줌)
let COURSE_STOPS: (id: string) => string[] = () => [];
export const setCourseStops = (f: (id: string) => string[]) => { COURSE_STOPS = f; };
/** 다른 여행방의 값으로 본 상태 (채팅 목록 등에서 방마다 마지막 줄을 그릴 때) */
export const stateFor = (s: State, trip: TripId): State => (s.trip === trip ? s : { ...s, ...(s.byTrip[trip] || makeSlice(trip)), trip });

export type Action =
  | { t: 'pick'; name: string }
  | { t: 'unpick'; name: string }
  | { t: 'like'; name: string }
  | { t: 'taste'; key: string }
  | { t: 'set'; v: Partial<State> }
  | { t: 'exclude'; name: string }
  | { t: 'dc'; f: (dc: Dc) => Dc }
  | { t: 'social'; f: (x: Social) => Social } // v2.2: 정산
  | { t: 'ds'; f: (x: DsState) => DsState } // v2.7: 여행지 추천 (봇이 늦게 답해도 그 사이 바뀐 값을 덮지 않음)
  | { t: 'tr'; f: (x: TrState) => TrState } // v2.4: 교통 봇이 늦게 답할 때 그 사이 바뀐 상태를 덮지 않도록
  | { t: 'picks'; names: string[] } // v2.5: 코스 가져오기
  | { t: 'trip'; id: TripId } // v2.5: 여행방 바꾸기
  | { t: 'newtrip'; trip: CustomTrip } // v2.5: 코스로 시작한 방을 여행방으로
  | { t: 'regtrip'; trip: CustomTrip } // v2.5: 날짜만 정해진 방에 코스를 가져와 여행지를 정함 (방은 바꾸지 않음)
  | { t: 'reset' };

export function reducer(s: State, a: Action): State {
  switch (a.t) {
    case 'pick':
      if (s.picks.some(([n]) => n === a.name)) return s;
      return { ...s, picks: [...s.picks, [a.name, ME]] };
    case 'unpick':
      return { ...s, picks: s.picks.filter(([n, w]) => !(n === a.name && w === ME)), excluded: s.excluded.filter((x) => x !== a.name) };
    case 'like': {
      const cur = s.likes[a.name] || [];
      const next = cur.includes(ME) ? cur.filter((w) => w !== ME) : [...cur, ME];
      return { ...s, likes: { ...s.likes, [a.name]: next } };
    }
    case 'taste':
      return { ...s, tastes: s.tastes.includes(a.key) ? s.tastes.filter((k) => k !== a.key) : [...s.tastes, a.key] };
    case 'exclude':
      return { ...s, excluded: s.excluded.includes(a.name) ? s.excluded.filter((x) => x !== a.name) : [...s.excluded, a.name] };
    case 'set':
      return { ...s, ...a.v };
    case 'dc': {
      const next = a.f(s.dc);
      return next === s.dc ? s : { ...s, dc: stamp(next, Date.now()) };
    }
    case 'social':
      return { ...s, social: a.f(s.social) };
    case 'tr':
      return { ...s, tr: a.f(s.tr || TR0S) };
    case 'ds':
      return { ...s, ds: a.f(s.ds || DS0) };
    case 'picks': {
      // 코스 가져오기 — 아직 안 담긴 곳만 내가 추가한 것으로 더함
      const add = a.names.filter((n) => !s.picks.some(([x]) => x === n));
      return add.length ? { ...s, picks: [...s.picks, ...add.map((n) => [n, ME] as [string, Who])] } : s;
    }
    case 'trip': {
      // 여행방 바꾸기 — 지금 방의 값을 넣어 두고 고른 방의 값을 꺼냄
      if (a.id === s.trip) return s;
      const byTrip = { ...s.byTrip, [s.trip]: sliceOf(s) };
      const next = byTrip[a.id] || makeSlice(a.id);
      delete byTrip[a.id];
      return { ...s, ...next, trip: a.id, byTrip };
    }
    case 'newtrip': {
      // 커뮤니티 코스로 시작한 방의 날짜가 정해지면 여행방으로 (등록 → 그 방으로 들어감)
      registerTrip(a.trip);
      const social = { ...s.social, trips: [...s.social.trips.filter((x) => x.id !== a.trip.id), a.trip], pendingCourse: null };
      return reducer({ ...s, social }, { t: 'trip', id: a.trip.id });
    }
    case 'regtrip': {
      registerTrip(a.trip);
      return { ...s, social: { ...s.social, trips: [...s.social.trips.filter((x) => x.id !== a.trip.id), a.trip] } };
    }
    case 'reset':
      resetFlow(); // v2.0: 여행방 대화 흐름 표시도 처음으로
      return makeInitial();
  }
}

// ---- 읽기 도우미
export const isPicked = (s: State, name: string) => s.picks.some(([n]) => n === name);
export const pickedBy = (s: State, name: string) => s.picks.find(([n]) => n === name)?.[1];
export const isFood = (name: string) => PLACES[name]?.kind === 'food';
export const pickedActs = (s: State) => s.picks.filter(([n]) => !isFood(n));
export const pickedEats = (s: State) => s.picks.filter(([n]) => isFood(n));
export const likers = (s: State, name: string) => s.likes[name] || [];
export const iLike = (s: State, name: string) => likers(s, name).includes(ME);

const Ctx = createContext<{ s: State; d: (a: Action) => void } | null>(null);

// v1.1: 진행 상태를 이 기기(브라우저)에 저장 — 새로 열거나 새 판이 올라와도 계획이 남음. '처음부터'(reset)로 지움.
// 판마다 상태 모양이 바뀔 수 있어 처음 값 위에 덮어쓰고, 읽지 못하면 처음 값으로 시작
const SAVE_KEY = 'atoa-demo-state';
const SAVE_V = 14; // 12/01 팀원 수정본(ps3) 반영: 10 → 14 (방 구성이 바뀌어 옛 저장은 처음부터)
// // v2.2: 정산 값(social)은 없으면 처음 값으로 채워 읽어 번호를 올리지 않음 // v2.0: 9(디자인 기준 판) → v2.1: 10(실제 데이터로 이름이 바뀌어 옛 저장은 처음부터)
function loadSaved(): State {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return initial;
    const o = JSON.parse(raw) as { v: number; s: Partial<State> };
    if (o.v !== SAVE_V || !o.s) return initial;
    const s = { ...makeInitial(), ...o.s } as State;
    if (JSON.stringify(s.edit) === JSON.stringify(EDIT0)) s.edit = EDIT0;
    s.dc = withTrRoom(s.dc); // v2.4: 옛 저장에도 '넷이서' 방을 끼워 넣음 (번호를 올리지 않음)
    s.social = { ...SOCIAL0, ...(o.s.social || {}) };
    for (const t of s.social.trips) registerTrip(t); // v2.5: 새 여행방 다시 등록
    if (!TRIPS[s.trip]) return initial; // v2.2: 정산 값이 없던 저장도 그대로 읽음 // 편집 전 상태는 처음 목록 그대로 (18의 시안 타임라인)
    return s;
  } catch {
    return initial;
  }
}

export function StoreProvider({ children, init }: { children: ReactNode; init?: State }) {
  const [s, d] = useReducer(reducer, init || null, (i: State | null) => i || loadSaved());
  useEffect(() => {
    if (init) return; // 시험에서는 저장하지 않음
    try { window.localStorage.setItem(SAVE_KEY, JSON.stringify({ v: SAVE_V, s })); } catch { /* 저장 못 하는 곳(사생활 보호 모드 등)은 그냥 넘어감 */ }
  }, [s, init]);
  const v = useMemo(() => ({ s, d }), [s]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error('StoreProvider 밖');
  return v;
}
// v2.4: 교통 처음 값 (screens/Transit의 TR0와 같음 — 순환 import를 피하려고 여기 둠)
const TR0S: TrState = { my: null, out: null, back: null, booked: { out: false, back: false }, ride: 'none', minsu: false, meetFixed: null, day1: null, liked: false, log: [] };
