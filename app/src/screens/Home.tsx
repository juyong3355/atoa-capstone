// v2.2 (261129): 도구 '정산' → 정산 모달, 남은 정산이 있으면 도구 카드 아래 한 줄 띠 (v1.2에서 옮김)
// AtoA 시연 데모 · 홈 (날짜조율 시안 R1 Main · Q1 · Toast-Soon을 v3.9 모양으로, 시안 v4.1 H1) · 261129 v2.0 (v0.4: 아래 탭 공통 부품, 채팅 탭 → 채팅 목록, v0.8: 도구 목록을 data/tools.ts로, v2.0: 디자인 기준 판 — 이벤트 배너 넘겨 보기 · 여행 도구 3D 아이콘)
import { useEffect, useRef, useState } from 'react';
import { useToast } from '../App';
import { useNav } from '../nav';
import { TRIP_TOOLS } from '../data/tools';
import { bg, Circ, Ic, Ph, S, Tag, Traveler } from '../ui/kit';
import { toolIcon } from '../ui/toolIcon';
import type { PhotoKey } from '../data/photos';
import { useStore } from '../state/store';
import { won } from '../settle/calc';
import { groupsOf, myLeft } from '../settle/view';
import { ChoiceRow, Sheet } from '../datecoord/ui';
import { TabBar } from '../ui/TabBar';
import { dateStatus, DS_ROOM, withScen, GANGNEUNG, respondedMembers, roomSub, TR_ROOM, type Room } from '../datecoord/model';
import { TRIPS } from '../data/places';
import { nowEvents } from '../data/community';
import { EvCard } from './Community';

const SOON = '준비 중입니다';

// v3.9 여행 도구와 같은 선 아이콘. 지금은 날짜조율만 동작 (명세 07 v0.2의 7.5). v0.8: 여행방 + 와 같은 목록(data/tools.ts)
const HOME_TOOLS = TRIP_TOOLS;

function RoomRow({ room }: { room: Room }) {
  const nav = useNav();
  const st = dateStatus(room);
  const { d } = useStore();
  // v2.5: 여행방(강릉 · 코스로 시작한 새 방)은 그 방의 값으로 바꿔 끼우고 01로
  const open = () => {
    if (room.id === 'gangneung2' || room.id === GANGNEUNG || TRIPS[room.id]?.custom) { d({ t: 'trip', id: room.id }); nav.go('s01'); if (room.id === 'gangneung2') nav.go('s02'); return; } // 12/01 팀원 수정본(ps3) 반영: 발표 시나리오 방은 들어가면 바로 다음 화면
    return room.id === TR_ROOM ? nav.go('room4') : room.id === DS_ROOM ? nav.go('room5') : nav.go('dcroom', { room: room.id });
  };
  return (
    <button type="button" className="lr" onClick={open} style={S('width: 100%; border: 0; background: none; padding: 6u 0; text-align: left; font: inherit; gap: 12u')}>
      {room.photo ? <Circ size={44} photo={room.photo} /> : (
        <span className="circ" style={{ ...S('width: 44u; height: 44u; background-color: #1470B8'), overflow: 'hidden' }}><Traveler bg="#1470B8" /></span>
      )}
      <span className="col grow" style={S('gap: 0; min-width: 0')}>
        <span className="h3 el">{withScen(room.id, room.name)}</span>
        <span className="t13 sec el">{roomSub(room)}</span>
      </span>
      {st === 'collecting' ? <Tag k="w">조율 중 {respondedMembers(room).length}/{room.members.length}</Tag> : null}
      {st === 'voting' ? <Tag k="b">투표 중</Tag> : null}
      <span className="sec" style={{ display: 'flex', flex: 'none' }}><Ic n="chev" s={18} /></span>
    </button>
  );
}

// v2.0: 이벤트 배너 — 옆으로 넘겨 보고, 4초마다 다음 장으로 넘어감. 누르면 '준비 중입니다'
const ADS: { p: PhotoKey; k: string; t: string[]; d: string }[] = [
  { p: 'drive', k: '강릉시 × A to A', t: ['강릉 추천 동선 따라가면', '혜택이 쌓여요'], d: '동선 인증하면 강릉사랑상품권 최대 1만 원' },
  { p: 'hourglass', k: '연말 축제', t: ['정동진 해돋이 축제', '12.31 – 1.1'], d: '축제 일정을 여행방에 추가하고 같이 가요' },
  { p: 'gpbeach', k: '강원 관광택시', t: ['일행 4명이 함께 타면', '관광택시 반값'], d: '여행방 일행 인증하면 바로 할인돼요' },
  { p: 'gpd', k: '겨울 산책 코스', t: ['경포대 · 경포호', '겨울 산책 코스'], d: '코스 그대로 우리 일정에 넣어 보세요' },
];

function AdBanner() {
  const toast = useToast();
  const [i, setI] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const n = ADS.length;
  // 앱 댓글 11/30: 4번 다음에 1번으로 거꾸로 감기지 않게 — 맨 끝에 1번을 한 장 더 붙여 두고, 그 장에 닿으면 소리 없이 진짜 1번으로 옮김
  useEffect(() => {
    const t = window.setTimeout(() => {
      const el = box.current;
      if (el) el.scrollTo({ left: (i + 1) * el.clientWidth, behavior: 'smooth' });
    }, 4000);
    return () => window.clearTimeout(t);
  }, [i]);
  useEffect(() => {
    if (i < n) return;
    const t = window.setTimeout(() => {
      const el = box.current;
      if (!el) return;
      const snap = el.style.scrollSnapType;
      el.style.scrollSnapType = 'none';
      el.scrollTo({ left: 0, behavior: 'auto' });
      el.style.scrollSnapType = snap;
      setI(0);
    }, 450);
    return () => window.clearTimeout(t);
  }, [i]);
  return (
    <section aria-label="이벤트" style={{ ...S('margin: 0 16u; height: 172u; border-radius: 24u'), position: 'relative', overflow: 'hidden', flex: 'none' }}>
      <div ref={box} className="adsc" onScroll={(e) => {
        const el = e.currentTarget;
        const x = Math.round(el.scrollLeft / el.clientWidth);
        if (x !== i) setI(x);
      }}>
        {[...ADS, ADS[0]].map((a, j) => (
          <button key={j} type="button" className="ads" aria-hidden={j === n ? true : undefined} tabIndex={j === n ? -1 : undefined} onClick={() => toast(SOON)} style={{ ...bg(a.p), backgroundSize: 'cover', backgroundPosition: 'center' }} aria-label={`${a.k} · ${a.t.join(' ')}`}>
            <span className="adsd" />
            <span className="adst">
              <span className="adsk">{a.k}</span>
              <span className="adsh">{a.t.map((l, m) => <span key={m}>{l}</span>)}</span>
              <span className="adsb">{a.d}</span>
            </span>
          </button>
        ))}
      </div>
      <span className="adsn">{(i % n) + 1} / {n} 전체<Ic n="chev" s={12} w={2.4} /></span>
    </section>
  );
}

export function Home() {
  const nav = useNav();
  const toast = useToast();
  const { s } = useStore();
  const [q1, setQ1] = useState(false);
  const rooms = s.dc.rooms;
  const left = myLeft(groupsOf(s.social));
  return (
    <Ph soft>
      <main className="body" style={S('padding: 0 0 16u; gap: 12u')}>
        <header className="hero fb top" style={{ ...bg('hero'), flex: 'none' }}>
          <span className="dim" />
          <div className="row" style={S('position: relative; width: 100%; padding: 6u 12u 0 16u; gap: 8u')}>
            <span className="grow" style={S('color: #fff; font-size: 21u; line-height: 28u; font-weight: 800; letter-spacing: -0.2u; text-shadow: 0 1px 2px rgba(14,28,43,.4)')}>A to A</span>
            <button type="button" className="gl" aria-label="검색" onClick={() => toast(SOON)} style={S('margin: 0; padding: 0; width: 44u; justify-content: center')}><Ic n="search" s={20} /></button>
            <button type="button" className="gl" aria-label="알림" onClick={() => toast(SOON)} style={S('margin: 0; padding: 0; width: 44u; justify-content: center')}><Ic n="bell" s={20} /></button>
          </div>
          <span className="cap col" style={S('gap: 2u; width: 100%')}>
            <span className="t13" style={S('font-weight: 600; opacity: .92')}>계획 중 · {rooms.length}개</span>
            <span style={S('font-size: 25u; line-height: 32u; font-weight: 800')}>새 여행을 시작해요</span>
          </span>
          <span style={S('position: absolute; right: 10u; bottom: 3u; color: #fff; font-size: 10u; line-height: 12u; font-weight: 500; opacity: .75')}>사진 Loewelad · CC BY-SA 3.0</span>
        </header>

        <AdBanner />

        {/* v2.7: 커뮤니티의 '지금 떠날 이유'를 홈에도 — 홍보 슬라이드와 여행 도구 사이, 옆으로 넘기는 카드 (앱 댓글 11/30) */}
        <section className="col" style={{ ...S('gap: 8u'), flex: 'none' }} aria-label="지금 떠날 이유">
          <div className="row" style={{ ...S('padding: 0 16u'), justifyContent: 'space-between' }}>
            <div className="col" style={S('gap: 1u')}>
              <h2 className="h3">지금 떠날 이유</h2>
              <span className="t13 sec">곧 열리는 축제 · 행사</span>
            </div>
            <a className="t13 b6" onClick={() => nav.go('cmev')}>+ 더보기</a>
          </div>
          <div className="row hsc" style={{ ...S('gap: 10u; padding: 0 16u; align-items: stretch'), scrollSnapType: 'x mandatory', scrollPaddingLeft: 'calc(var(--u)*16px)' }}>
            {nowEvents().map((e) => <span key={e.id} style={{ scrollSnapAlign: 'start', display: 'flex', flex: 'none' }}><EvCard e={e} /></span>)}
          </div>
        </section>

        <section className="card col" style={S('margin: 0 16u; gap: 12u')} aria-label="어디서부터 시작할까요?">
          <div className="col" style={S('gap: 1u')}>
            <h2 className="h3">어디서부터 시작할까요?</h2>
            <span className="t13 sec">고른 것부터 여행 계획으로 이어져요</span>
          </div>
          <div className="g5" style={S('gap: 12u 4u')}>
            {HOME_TOOLS.map(([icn, label]) => {
              // 12/01 앱 댓글: 홈의 여행 도구는 어디로도 들어가지 않음 — 잠깐 안내만 (시연은 아래 채팅방에서)
              return (
                <button key={label} type="button" className="tc" onClick={() => toast('아래에 채팅방을 통해 시연해보세요!')}
                  style={S('font-size: 12u; line-height: 16u; gap: 6u; font-weight: 600; color: #0E1C2B')}>
                  <span className="tool t3" style={S('width: 52u; height: 52u; border-radius: 16u')}>{/* 앱 댓글 11/30: 날짜조율 파란 테두리(nx) 뺌 */}{toolIcon(label, <Ic n={icn} s={24} w={1.8} />)}</span>
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {left.list.length ? (
          <button type="button" className="card lr" onClick={() => nav.go('settle')} aria-label="남은 정산 보기"
            style={S('margin: 0 16u; padding: 10u 12u 10u 10u; gap: 12u; border: 0; text-align: left; font: inherit; flex: none')}>
            <span className="tool t3" style={S('width: 40u; height: 40u; flex: none')}>{toolIcon('정산', <Ic n="receipt" s={19} w={1.9} />)}</span>
            <span className="grow b6">남은 정산 {left.list.length}건</span>
            <span className="ink b6" style={{ whiteSpace: 'nowrap' }}>{left.recv ? `받을 돈 ${won(left.recv)}` : `보낼 돈 ${won(left.send)}`}</span>
            <span className="sec" style={{ display: 'flex', flex: 'none' }}><Ic n="chev" s={18} /></span>
          </button>
        ) : null}

        <section className="card col" style={S('margin: 0 16u; gap: 2u; padding: 12u 14u 8u')} aria-label="내 여행방">
          <h2 className="h3" style={S('padding-bottom: 4u')}>내 여행방</h2>
          {rooms.map((r) => <RoomRow key={r.id} room={r} />)}
        </section>
      </main>
      <TabBar on="홈" />
      {q1 ? (
        <Sheet title="누구랑 가나요?" sub="함께 가면 일행과 가능한 날을 맞춰요" onClose={() => setQ1(false)}>
          <div className="col" style={S('gap: 8u')}>
            <ChoiceRow icon="user" title="혼자요" sub="내 여행방을 만들고 날짜를 바로 정해요" onClick={() => { setQ1(false); nav.go('dcdate', { room: 'solo' }); }} />
            <ChoiceRow icon="users" title="친구, 가족, 동료들과 함께" sub="여행방에서 일행과 날짜를 맞춰요" onClick={() => { setQ1(false); nav.go('dcpick'); }} />
          </div>
        </Sheet>
      ) : null}
    </Ph>
  );
}
