// AtoA 시연 데모 · 교통 시연 여행방 '강릉 해맞이 · 넷이서' · 넷이서 여행현황 · 261129 v2.4
// 근거: 교통기능 요구사항정의서 v0.2(확정) · 기능명세 v0.1 10장(시연 설정), v1.5 구현 기록
// 3명 방(강릉 해맞이 여행)은 그대로 두고, 교통 시연까지 포함하는 4명 방을 따로 둠: 주용(대구) · 지훈(경산, 자차 3자리) · 수진(서울) · 민수(부산)
// 날짜 · 여행지 · 숙소 · 공동 계획(첫째 안 · AI 추천)까지 정해진 상태. 대화에는 지훈이 올린 교통 카드(TS-0) 하나와, 진행하면 올라가는 교통 줄
// 들어가는 곳: 입력창 + → 여행 도구 '교통', 또는 교통 카드. 둘 다 같은 교통 홈(tr)을 엶 (요구사항 11장 확인). 홈 진입은 아직 없음
import { useEffect, useRef, useState } from 'react';
import { useToast } from '../App';
import { useNav } from '../nav';
import type { IconName } from '../ui/iconData';
import { TRIP_TOOLS } from '../data/tools';
import { TL1, TL2 } from '../data/plans';
import { Bar, Ic, josa, Ph, S, Seg, Tag } from '../ui/kit';
import { useStore } from '../state/store';
import { TrCard, TrLines, TrTimeline, TR0, useTr } from './Transit';
import { LiveMsg, RoomBand, RoomHead, RoomInBar, ToolGrid, useFirstVisit, type Tool } from './RoomKit';
import { MenuDrawer } from './Room';
import { DAY1, hhmm, move } from '../data/transit';
import type { TItem } from '../data/plans';
import { TRow } from './Group';
import { SysLine } from './Room';
import { withScen } from '../datecoord/model';

const NAME = '새해 소원 빌러 가기'; // 12/01 앱 댓글: 방 이름 바꿈 (이전 '강릉 해맞이 · 넷이서')

// 이 방의 여행 도구: 날짜 · 여행지 · 숙소는 정해짐, 교통이 지금 할 차례. 나머지는 3명 방에서 써 볼 수 있음
type Act = ['done' | 'soon' | 'next', string];
const ACT4: Record<string, Act> = {
  날짜조율: ['done', '날짜는 12.31–1.1로 정해졌어요'], 여행지: ['done', '여행지는 강릉으로 정해졌어요'], 숙소: ['done', '숙소는 탑스텐 호텔로 정해졌어요'],
  교통: ['next', ''],
};

export function Room4() {
  const nav = useNav();
  const toast = useToast();
  const { s } = useStore();
  const t = s.tr || TR0;
  const { answered } = useTr();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const first = useFirstVisit('room4');
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = main.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [t.log.length, open]);
  // 따라하기 안내: 아직 교통에 답하지 않았으면 + 를 짚어 줌
  const coach = s.guide && !open && !menu && !t.my;
  const tools: Tool[] = TRIP_TOOLS.map(([icn, label]) => {
    const [st, msg] = ACT4[label] ?? (['soon', `${josa(label, '은')} '강릉 해맞이 여행' 방에서 써 볼 수 있어요`] as Act);
    return { icn: icn as IconName, label, st, onClick: () => (st === 'next' ? (setOpen(false), nav.go('tr')) : toast(msg)) };
  });
  return (
    <Ph>
      <RoomHead title={withScen('gangneung4', NAME)} n={4} onMenu={() => setMenu(true)} />
      <RoomBand line="12.31–1.1 · 강릉 · 탑스텐 호텔 · 첫째 안 · AI 추천" onOpen={() => nav.go('trplan')}
        action={{ label: t.my ? '교통 현황' : '교통 정하기', icon: 'train', onClick: () => nav.go('tr') }}
        steps={[['날짜', -1], ['여행지', -1], ['숙소', -1], ['교통', `${answered}/4`], ['집결지', t.meetFixed ? -1 : 0]]} />
      <main ref={main} className="body chat-main" style={S(coach ? 'gap: 10u; padding-bottom: 48u' : 'gap: 10u')}>
        <SysLine>날짜 · 여행지 · 숙소가 정해져 있어요</SysLine>
        <SysLine>주용 님이 첫째 안 · AI 추천으로 공동 계획을 정했어요</SysLine>
        <LiveMsg who="수진" live={false}>계획 좋다! 이제 어떻게 갈지만 정하면 되겠다</LiveMsg>
        <SysLine>지훈 님이 교통을 시작했어요</SysLine>
        <LiveMsg who="지훈" live={first && !t.my} delay={700} extra={<TrCard />}>다들 어디서 출발해? 나는 경산에서 차로 가</LiveMsg>
        <TrLines />
      </main>
      <RoomInBar open={open} onToggle={() => setOpen(!open)} hl={coach} panel={<ToolGrid tools={tools} />} />
      {coach ? <span className="coach" style={S('left: 12u; bottom: 82u')}>여기를 눌러 '교통'을 열어요</span> : null}
      {menu ? (
        <MenuDrawer title={withScen('gangneung4', NAME)} sub={'4명 · 12.31–1.1'} members={['주용', '수진', '민수', '지훈']} onClose={() => setMenu(false)} />
      ) : null}
    </Ph>
  );
}

// ---- 넷이서 여행현황: 공동 계획(첫째 안 · AI 추천) 위아래에 가는 편 · 오는 편 (FN-10)
export function TrPlan() {
  const nav = useNav();
  const { s } = useStore();
  const d1 = s.tr?.day1 || null;
  const [day, setDay] = useState<0 | 1>(0);
  const days = ['12.31 (목)', '1.1 (금)'] as const;
  // v2.4: 교통 '일정 수정하기'에서 AI 수정안을 골랐으면 첫날은 그 일정으로 (바뀐 곳 표시)
  const day1 = (): TItem[] => (d1 || []).map((it, i, a) => {
    const o = TL1.find((x) => x.name === it.label);
    const was = DAY1.find((x) => x.name === it.name);
    const changed = !was || was.at !== it.at || was.stay !== it.stay;
    const nx = a[i + 1];
    return { n: String(i + 1), time: hhmm(it.at), name: it.label, sub: was && was.stay !== it.stay ? `머묾 ${it.stay}분` : o?.sub,
      tags: [...(changed ? [['바뀜', 'b'] as [string, string]] : []), ...(o?.tags || [])], leg: nx ? `자가용 약 ${move(it.name, nx.name)}분` : undefined };
  });
  const tl = day === 0 ? (d1 ? day1() : TL1) : TL2;
  const dropped = d1 ? DAY1.filter((x) => !d1.some((y) => y.name === x.name)).map((x) => x.label) : [];
  return (
    <Ph>
      <Bar title="여행현황" onBack={nav.back} />
      <main className="body" style={S('padding-top: 12u; gap: 10u')}>
        <div className="flat row" style={{ alignItems: 'flex-start', background: '#E0F4F0' }}>
          <span style={{ display: 'flex', flex: 'none', color: '#0A7F73' }}><Ic n="users" s={20} w={1.8} /></span>
          <div className="col grow" style={S('gap: 1u')}>
            <span className="row" style={S('gap: 6u')}><span className="b6">공동 계획</span><Tag k="b">첫째 안 · AI 추천</Tag></span>
            <span className="t13 sec">{NAME} · 4명. 가는 편 · 오는 편과 집결지는 교통에서 정해요.</span>
          </div>
        </div>
        <Seg items={days} on={days[day]} onPick={(v) => setDay(v === days[0] ? 0 : 1)} />
        {day === 0 && d1 ? (
          <div className="flat col" style={{ ...S('gap: 2u'), background: '#FFF6E5', color: '#7A4B00' }}>
            <span className="b6 t13">교통에서 첫날 일정을 수정했어요 (AI 수정안)</span>
            <span className="t13">{dropped.length ? `뺀 곳 · ${dropped.join(' · ')}. ` : ''}이동 시간은 자가용 기준 추정이에요.</span>
          </div>
        ) : null}
        {day === 0 ? <a onClick={() => nav.go('tr')} style={{ color: 'inherit' }}><TrTimeline pos="top" /></a> : null}
        <div className="col" style={S('gap: 4u')}>
          {tl.map((it) => (
            <div key={it.n + it.name}>
              <TRow it={it} day={(day + 1) as 1 | 2} />
              {it.leg ? <div className="leg" style={S('padding-left: 132u')}><Ic n="car" s={14} w={1.8} />{it.leg}</div> : null}
            </div>
          ))}
        </div>
        {day === 1 ? <a onClick={() => nav.go('tr')} style={{ color: 'inherit' }}><TrTimeline pos="bottom" /></a> : null}
      </main>
    </Ph>
  );
}
