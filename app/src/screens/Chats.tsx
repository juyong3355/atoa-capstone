// AtoA 시연 데모 · 채팅 목록 (시안 v4.1 H2) · 261125 v1.1 (v1.1: 강릉 방 마지막 줄에 공동 계획 알림)
// 아래 탭 '채팅' → 여행방 목록(카톡식) → 줄을 누르면 그 여행방. 방에서 뒤로 가면 이 목록으로
// 줄: 방 사진(없으면 일행 아이콘) · 이름 · 인원 · 날짜조율 상태 · 마지막 대화 한 줄 · 시각 · 안 읽은 수. 최근 대화 순
import { useEffect, useState } from 'react';
import { useToast } from '../App';
import { useNav } from '../nav';
import { Circ, Ic, josa, Ph, S, Tag, Traveler } from '../ui/kit';
import { TabBar } from '../ui/TabBar';
import { pickedEats, stateFor, useStore } from '../state/store';
import { groupPlanOf } from './planHooks';
import { chatTime, MIN_MS } from '../datecoord/dates';
import { dateStatus, DS_ROOM, withScen, GANGNEUNG, lastAt, previewOf, respondedMembers, TR_ROOM, unreadOf, type Room } from '../datecoord/model';
import { dsPreview } from './Dest';
import { TRIPS } from '../data/places';

const SOON = '준비 중입니다';

interface Line { room: Room; at: number; last: string; unread: number }

export function Chats() {
  const nav = useNav();
  const toast = useToast();
  const { s, d } = useStore();
  // 앱 댓글 11/30: 전체 · 여행 중 · 계획 중 · 여행 완료 (시연의 방은 모두 아직 떠나기 전이라 '계획 중')
  const CHIPS = ['전체', '여행 중', '계획 중', '여행 완료'] as const;
  const [chip, setChip] = useState<(typeof CHIPS)[number]>('전체');
  const phaseOf = (_r: Room): (typeof CHIPS)[number] => '계획 중';
  // 시각 글자('오후 5:21')가 분이 바뀌면 따라가게
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(t);
  }, []);
  const lines: Line[] = s.dc.rooms.map((room) => {
    if (room.id === GANGNEUNG || room.id === 'gangneung2') { // 12/01 팀원 수정본(ps3) 반영: 발표 시나리오 방도 같은 방식
      // 강릉 방의 대화는 01 화면이 그림. 목록에는 그 방의 마지막 내 말 (공유했으면 공유 한 줄)
      const g = stateFor(s, room.id); // v2.5: 지금 다른 방에 들어가 있어도 강릉 방의 값으로
      const eats = pickedEats(g).filter(([, w]) => w === '주용').length;
      const gp = groupPlanOf(g);
      const last = g.group ? (g.cplan ? `주용 님이 코스로 공동 계획을 정했어요` : `주용 님이 ${gp.order} · ${josa(gp.name, '으로')} 공동 계획을 정했어요`) : g.shared ? '동선 만들어 봤어. 어때?' : eats ? `주용님이 맛집 ${eats}곳을 추가했어요` : '좋아, 나도 골라 볼게';
      return { room, at: s.dc.epoch - 3 * MIN_MS, last, unread: 0 };
    }
    if (room.id === TR_ROOM) {
      // v2.4: 넷이서 방의 대화는 room4 화면이 그림. 목록에는 교통 줄의 마지막 (없으면 지훈의 말)
      const log = s.tr?.log || [];
      return { room, at: s.dc.epoch - 2 * MIN_MS, last: log.length ? log[log.length - 1] : '지훈: 다들 어디서 출발해? 교통 올려 뒀어', unread: s.tr?.my ? 0 : 1 };
    }
    if (room.id === DS_ROOM) return { room, at: s.dc.epoch - 1 * MIN_MS, last: dsPreview(s.ds), unread: s.ds?.my ? 0 : 2 }; // v2.7: 여행지 추천 방
    return { room, at: lastAt(room), last: previewOf(room), unread: unreadOf(s.dc, room) };
  });
  lines.sort((a, b) => (a.room.id === 'gangneung2' ? -1 : b.room.id === 'gangneung2' ? 1 : a.room.id === GANGNEUNG ? -1 : b.room.id === GANGNEUNG ? 1 : b.at - a.at)); // 12/01 팀원 수정본(ps3) 반영: 발표 시나리오(gangneung2) 맨 위, 그다음 강릉 방 // 12/01 앱 댓글: 발표 시나리오 방을 맨 위에
  const shown = chip === '전체' ? lines : lines.filter((l) => phaseOf(l.room) === chip);
  // v2.5: 여행방(강릉 · 코스로 시작한 새 방)은 그 방의 값으로 바꿔 끼우고 01로
  const open = (r: Room) => {
    if (r.id === 'gangneung2' || r.id === GANGNEUNG || TRIPS[r.id]?.custom) { d({ t: 'trip', id: r.id }); nav.go('s01'); if (r.id === 'gangneung2') nav.go('s02'); return; } // 12/01 팀원 수정본(ps3) 반영: 발표 시나리오 방은 들어가면 바로 다음 화면
    return r.id === TR_ROOM ? nav.go('room4') : r.id === DS_ROOM ? nav.go('room5') : nav.go('dcroom', { room: r.id });
  };
  return (
    <Ph>
      <header className="bar" style={S('padding: 0 6u 0 16u')}>
        <h1 style={S('font-size: 21u; line-height: 28u; font-weight: 700')}>채팅</h1>
        <button type="button" className="ib" aria-label="대화 검색" onClick={() => toast(SOON)}><Ic n="search" s={22} /></button>
      </header>
      <div className="row" role="group" aria-label="대화 나눠 보기" style={S('gap: 8u; padding: 4u 16u 8u; flex: none')}>
        {/* 앱 댓글 11/30: 칩은 한 번 누르면 선택, 다시 누르면 해제(전체로) */}
        {CHIPS.map((c) => (
          <button key={c} type="button" className={'chip' + (chip === c ? ' on' : '')} aria-pressed={chip === c} onClick={() => setChip(chip === c && c !== '전체' ? '전체' : c)}>{c}</button>
        ))}
      </div>
      <main className="body" style={S('padding: 0 0 8u; gap: 0')}>
        {!shown.length ? <div className="col" style={S('align-items: center; padding: 48u 16u; gap: 6u')}><span className="t13 sec">{chip === '여행 중' ? '지금 여행 중인 방이 없어요' : '다녀온 여행방이 아직 없어요'}</span></div> : null}
        {shown.map(({ room, at, last, unread }) => {
          const st = dateStatus(room);
          return (
            <button key={room.id} type="button" className="lr" onClick={() => open(room)}
              style={S('width: 100%; padding: 10u 16u; gap: 12u; min-height: 72u; border: 0; background: none; text-align: left; font: inherit')}>
              {room.photo ? <Circ size={52} photo={room.photo} /> : (
                <span className="circ" style={{ ...S('width: 52u; height: 52u; background-color: #1470B8'), overflow: 'hidden' }}><Traveler bg="#1470B8" /></span>
              )}
              {/* 앱 댓글 11/30: 왼쪽(이름 · 미리보기)과 오른쪽(시각 · 안 읽은 수)을 두 칸으로 — 미리보기가 시각 칸 밑으로 넘어가지 않게 */}
              <span className="col grow" style={S('gap: 2u; min-width: 0')}>
                <span className="row" style={S('gap: 6u; min-width: 0')}>
                  <span className="h3 el" style={{ minWidth: 0 }}>{withScen(room.id, room.name)}</span>
                  {room.solo ? null : <span className="t13 sec" style={{ flex: 'none' }}>{room.members.length}</span>}
                  {st === 'collecting' ? <Tag k="w">조율 중 {respondedMembers(room).length}/{room.members.length}</Tag> : st === 'voting' ? <Tag k="b">투표 중</Tag> : null}
                </span>
                <span className="t13 sec el" style={{ minWidth: 0 }}>{last.replace(/^[^\s:]{1,8}: /, '')}</span>{/* 앱 댓글 11/30: '민수: '처럼 누가 한 말인지는 빼고 말만 */}
              </span>
              <span className="col" style={S('flex: none; gap: 4u; align-items: flex-end; align-self: stretch; justify-content: flex-start; padding-top: 2u')}>
                <span className="t12 sec">{chatTime(at, now)}</span>
                {unread ? <span className="nbg" aria-label={`안 읽은 대화 ${unread}`}>{unread > 99 ? '99+' : unread}</span> : null}
              </span>
            </button>
          );
        })}
      </main>
      <TabBar on="채팅" />
    </Ph>
  );
}
