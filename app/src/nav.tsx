// AtoA 시연 데모 · 화면 이동 · 261129 v2.2
// v2.2: 정산(settle) · 지출 내역(expenses)을 v1.2에서 옮김. 주소 '#settle' · '#expenses'로 바로 열림
// v0.6: lateral은 같은 층 화면끼리 바꿔 끼움(액티비티 → 맛집, 시안 v4.3), toRoom은 맨 아래 위의 여행방으로
// v0.5: AI 동선 만들기(13~16)는 한 묶음. closeFlow는 시작한 곳으로 한 번에, finishFlow는 지나온 단계를 지우고 [맨 아래, 여행방(, 공동 계획)]으로 (시안 v4.2)
// 화면 스택: go는 쌓고, back은 하나 빼고, root는 홈으로, home은 홈 위의 강릉 여행방(01)으로, reset은 스택을 통째로 바꿈,
// rebase는 맨 아래(홈 또는 채팅 목록, v0.4)는 두고 그 위를 바꿈.
// 주소 끝에 '#s12'처럼 지금 화면 이름을 적어 두어 바로 열 수 있게 함 (v0.2: 첫 화면이 홈)
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export const SCREENS = [
  'home', 'chats', 'settle', 'expenses', 'rsettle', 'dcpick', 'dcroom', 'dcdate', 'dcavail', 'dcover',
  's01', 's02', 's03', 's04', 's05', 's07', 's08', 's08b', 's09', 's10', 's11', 's12', 's13', 's14', 's15', 's15b',
  's16', 's17', 's18', 's19', 's20', 's21', 's22', 's23', 's24', 's25',
  // v2.4 교통 (넷이서 방 · 교통 홈 · 내 추천안 · 넷이서 여행현황)
  'room4', 'tr', 'trpick', 'trplan',
  // v2.7 여행지 추천 (겨울 여행 · 넷이서 방 · 처음 질문 · 지역 고르기 · 테마 · 세부 · 추천 · 여행지 정보 · 후보함)
  'room5', 'ds1', 'ds2', 'ds3', 'ds3c', 'ds4', 'ds5', 'ds6',
  // v2.5 커뮤니티 (v1.4에서 옮김)
  'cm', 'cmpost', 'cmev', 'cmsearch', 'cmc1', 'cmch', 'cmpick', 'cmre', 'cmw1', 'cmw2',
] as const;
export type ScreenId = (typeof SCREENS)[number];

export interface Entry { id: ScreenId; p?: Record<string, string | number> }

interface Nav {
  top: Entry;
  depth: number;
  go: (id: ScreenId, p?: Entry['p']) => void;
  replace: (id: ScreenId, p?: Entry['p']) => void;
  back: () => void;
  root: () => void;
  home: () => void;
  reset: (entries: Entry[]) => void;
  rebase: (entries: Entry[]) => void;
  closeFlow: () => void;
  finishFlow: (to: 's01' | 's18') => void;
  lateral: (id: ScreenId, group: ScreenId[]) => void;
  toRoom: () => void;
}

const Ctx = createContext<Nav | null>(null);
const ROOT: Entry[] = [{ id: 'home' }];
const ROOM: Entry[] = [{ id: 'home' }, { id: 's01' }];

function fromHash(): Entry[] {
  let h = '';
  try {
    h = decodeURIComponent(location.hash.replace(/^#/, ''));
  } catch {
    h = '';
  }
  // 01~25는 바로 열어도 뒤로 가면 01 → 홈. 날짜조율 화면은 방 정보가 없어 홈부터
  if (h === 'chats') return [{ id: 'chats' }];
  if (h === 'cm') return [{ id: 'cm' }]; // v2.5 커뮤니티
  if (h === 'settle') return [{ id: 'home' }, { id: 'settle' }];
  if (h === 'rsettle') return [...ROOM, { id: 'rsettle' }]; // v2.3: 여행방 정산
  // v2.4: 교통 — 뒤로 가면 넷이서 방 → 채팅 목록
  if (h === 'room4') return [{ id: 'chats' }, { id: 'room4' }];
  if (h === 'tr' || h === 'trpick' || h === 'trplan') return [{ id: 'chats' }, { id: 'room4' }, ...(h === 'trpick' ? [{ id: 'tr' as ScreenId }] : []), { id: h }];
  // v2.7: 여행지 추천 — 뒤로 가면 겨울 여행 방 → 채팅 목록
  if (h === 'room5') return [{ id: 'chats' }, { id: 'room5' }];
  if (h.startsWith('ds') && (SCREENS as readonly string[]).includes(h)) return [{ id: 'chats' }, { id: 'room5' }, { id: h as ScreenId }];
  if (h === 'expenses') return [{ id: 'home' }, { id: 'settle' }, { id: 'expenses', p: { g: 'sokcho' } }];
  if (h === 's01') return ROOM;
  if (h.startsWith('s') && (SCREENS as readonly string[]).includes(h)) return [...ROOM, { id: h as ScreenId }];
  return ROOT;
}

function writeHash(id: ScreenId) {
  try {
    history.replaceState(null, '', '#' + id);
  } catch {
    /* 주소를 못 바꾸는 곳에서도 앱은 그대로 */
  }
}

export function NavProvider({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<Entry[]>(fromHash);
  const top = stack[stack.length - 1];
  useEffect(() => writeHash(top.id), [top.id]);
  useEffect(() => {
    const f = () => setStack(fromHash());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  const go = useCallback((id: ScreenId, p?: Entry['p']) => setStack((s) => [...s, { id, p }]), []);
  const replace = useCallback((id: ScreenId, p?: Entry['p']) => setStack((s) => [...s.slice(0, -1), { id, p }]), []);
  const back = useCallback(() => setStack((s) => (s.length > 1 ? s.slice(0, -1) : ROOT)), []);
  const root = useCallback(() => setStack(ROOT), []);
  const home = useCallback(() => setStack(ROOM), []);
  const reset = useCallback((entries: Entry[]) => setStack(entries.length ? entries : ROOT), []);
  const rebase = useCallback((entries: Entry[]) => setStack((s) => [s[0], ...entries]), []);
  const closeFlow = useCallback(() => setStack((s) => {
    const i = s.findIndex((e) => e.id === 's13');
    return i > 0 ? s.slice(0, i) : s.length > 1 ? s.slice(0, -1) : ROOT;
  }), []);
  const finishFlow = useCallback((to: 's01' | 's18') => setStack((s) => [s[0].id === 's01' ? { id: 'home' } : s[0], { id: 's01' }, ...(to === 's18' ? [{ id: 's18' as const }] : [])]), []);
  // 같은 층(group)의 화면이 처음 나온 자리부터 지우고 id 하나로 바꿈. 없으면 맨 위만 바꿈
  const lateral = useCallback((id: ScreenId, group: ScreenId[]) => setStack((s) => {
    const i = s.findIndex((e) => group.includes(e.id));
    return [...(i >= 1 ? s.slice(0, i) : s.slice(0, -1)), { id }];
  }), []);
  const toRoom = useCallback(() => finishFlow('s01'), [finishFlow]);
  const v = useMemo(() => ({ top, depth: stack.length, go, replace, back, root, home, reset, rebase, closeFlow, finishFlow, lateral, toRoom }),
    [top, stack.length, go, replace, back, root, home, reset, rebase, closeFlow, finishFlow, lateral, toRoom]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}

export function useNav() {
  const v = useContext(Ctx);
  if (!v) throw new Error('NavProvider 밖');
  return v;
}
