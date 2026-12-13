// AtoA 시연 데모 · 화면 묶음 · 261129 v2.2 (v2.2: 정산 · 지출 내역(v1.2에서 옮김), v0.2: 홈 · 날짜조율 화면, 일행 봇, v0.4: 채팅 목록)
import { createContext, Fragment, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { NavProvider, useNav, type ScreenId } from './nav';
import { StoreProvider } from './state/store';
import { Room } from './screens/Room';
import { Vote } from './screens/Vote';
import { Library, Likes } from './screens/Collect';
import { Taste } from './screens/Taste';
import { Places, PlaceInfo, PhotoView } from './screens/Places';
import { Food, FoodDetail } from './screens/Food';
import { Expenses, Settle } from './screens/Settle';
import { RoomSettle } from './screens/RoomSettle';
import { TrHome, TrPick } from './screens/Transit';
import { Room4, TrPlan } from './screens/Room4';
import { DestRoom, DsBox, DsDetail, DsInfo, DsRec, DsRegion, DsStart, DsTheme } from './screens/Dest';
import { CmChannel, CmCourse, CmEvents, CmFeed, CmPick, CmPost, CmRe, CmSearch, CmW1, CmW2, CourseGroup } from './screens/Community';
import { TRIPS } from './data/places';
import { useStore } from './state/store';
import { FoodMap } from './screens/FoodMap';
import { Status, Pick, Criteria, Generating } from './screens/Plan';
import { Results, Plans } from './screens/Results';
import { GroupPlan, Survey } from './screens/Group';
import { Edit } from './screens/Edit';
import { Trip, RainAlt } from './screens/Trip';
import { Home } from './screens/Home';
import { Chats } from './screens/Chats';
import { DcRoom } from './screens/DcRoom';
import { DcAvail, DcDate, DcOver, DcPick } from './screens/DcInput';
import { useDcBots } from './datecoord/bots';
import { preloadPhotos } from './data/preload';

const ToastCtx = createContext<(t: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

function Screen() {
  const { top, depth } = useNav();
  const { s } = useStore();
  const ct = TRIPS[s.trip]; // v2.5: 코스로 시작한 새 방이면 AI 동선(13) 대신 코스 다시 짜기, 공동 계획(18)은 코스 계획
  const p = top.p || {};
  const room = String(p.room || '');
  const map: Record<ScreenId, () => ReactNode> = {
    home: () => <Home />,
    chats: () => <Chats />,
    settle: () => <Settle />,
    expenses: () => <Expenses g={String(p.g || 'sokcho')} />,
    rsettle: () => <RoomSettle />,
    room4: () => <Room4 />,
    // v2.7 여행지 추천
    room5: () => <DestRoom />,
    ds1: () => <DsStart />,
    ds2: () => <DsRegion />,
    ds3: () => <DsTheme />,
    ds3c: () => <DsDetail />,
    ds4: () => <DsRec tab={p.tab === 'room' ? 'room' : 'me'} />,
    ds5: () => <DsInfo r={String(p.r || '청송')} />,
    ds6: () => <DsBox />,
    tr: () => <TrHome />,
    trpick: () => <TrPick />,
    trplan: () => <TrPlan />,
    dcpick: () => <DcPick />,
    dcroom: () => <DcRoom id={room} sheet0={p.sheet ? String(p.sheet) : undefined} />,
    dcdate: () => <DcDate id={room} />,
    dcavail: () => <DcAvail id={room} mode={p.mode === 'start' ? 'start' : 'respond'} nights0={Number(p.nights) || 1} />,
    dcover: () => <DcOver id={room} />,
    s01: () => <Room />,
    s02: () => <Room overlay="tools" />,
    s03: () => <Room overlay="menu" />,
    s17: () => <Room forceShared />,
    s04: () => <Vote />,
    s05: () => <Taste />,
    s07: () => <Places />,
    s08: () => <PlaceInfo name={String(p.name || '금진온천')} />,
    s08b: () => <FoodDetail name={String(p.name || '고기랑조개랑')} />,
    s09: () => <PhotoView name={String(p.name || '금진온천')} />,
    s10: () => <Food />,
    s11: () => <FoodMap />,
    s12: () => <Status />,
    s13: () => (ct?.noDest ? <CmSearch room={s.trip} /> : ct?.custom && ct.courseId ? <CmRe c={ct.courseId} room={s.trip} /> : <Pick />),
    s14: () => <Criteria />,
    s15: () => <Generating />,
    s15b: () => <Results />,
    s16: () => <Plans />,
    s18: () => (s.cplan ? <CourseGroup /> : <GroupPlan />),
    // v2.5 커뮤니티
    cm: () => <CmFeed />,
    cmpost: () => <CmPost id={String(p.id || '')} />,
    cmev: () => <CmEvents e={p.e ? String(p.e) : undefined} />,
    cmsearch: () => <CmSearch room={p.room ? String(p.room) : undefined} />,
    cmc1: () => <CmCourse id={String(p.c || 'c-gn')} room={p.room ? String(p.room) : undefined} />,
    cmch: () => <CmChannel id={String(p.id || 'ch-bh')} />,
    cmpick: () => <CmPick c={String(p.c)} room={String(p.room)} />,
    cmre: () => <CmRe c={String(p.c)} room={String(p.room)} />,
    cmw1: () => <CmW1 />,
    cmw2: () => <CmW2 id={String(p.id || 'gn-done')} />,
    s19: () => <Edit />,
    s20: () => <Survey />,
    s21: () => (p.room === 'dest4' ? <DsBox lib /> : <Library tab={String(p.tab || '전체')} />), // v2.7: 여행지 선택 방의 '후보함 보기' → 모아 보기의 여행지 칸
    s22: () => <Likes />,
    s23: () => <Trip />,
    s24: () => <RainAlt />,
    s25: () => <Trip done />,
  };
  // 같은 이름의 화면이라도 스택 자리나 방이 바뀌면 새로 그린다 (시트 · 입력 상태가 남지 않게)
  return <Fragment key={`${depth}:${top.id}:${room}:${p.id || ''}:${p.c || ''}:${s.trip}`}>{map[top.id]()}</Fragment>;
}

function Toasts({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<{ t: string; k: number } | null>(null);
  const timer = useRef<number>();
  const show = useCallback((t: string) => {
    window.clearTimeout(timer.current);
    setMsg({ t, k: Date.now() });
    timer.current = window.setTimeout(() => setMsg(null), 2200);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg ? <div key={msg.k} className="toast" role="status">{msg.t}</div> : null}
    </ToastCtx.Provider>
  );
}

export function App() {
  // 12/01: 사진 미리 받기 (첫 화면이 뜬 뒤 1.2초)
  useEffect(() => { const t = window.setTimeout(preloadPhotos, 1200); return () => window.clearTimeout(t); }, []);
  return (
    <StoreProvider>
      <NavProvider>
        <div className="stage">
          <Frame />
        </div>
        <div className="rot">세로로 돌려 주세요</div>
      </NavProvider>
    </StoreProvider>
  );
}

// 화면 틀: 화면마다 바탕색이 달라(soft) 화면이 정한다. 토스트는 틀 안에 뜬다
function Frame() {
  useDcBots();
  return (
    <Toasts>
      <Screen />
    </Toasts>
  );
}
