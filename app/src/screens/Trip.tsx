// AtoA 시연 데모 · ⑦ 여행 중 비 예보 (23 알림 · 24 실내 대안 고르기 · 25 바꾼 뒤) · 261125 v0.6 (v0.6: 여행방으로 = 들어온 곳 위의 여행방)
// 장면: 12.31 10:40 경포대. 예보가 11–17시 비로 바뀜. 걸리는 실외 일정: 11:40 요트 세일링, 14:30 모래시계공원
import { useRef, useState } from 'react';
import { useToast } from '../App';
import { useNav } from '../nav';
import { ALT_A, ALT_B, WX_HOURS, type Alt } from '../data/plans';
import { MapView, type LL, type MarkerSpec } from '../map/MapView';
import { DoneBadge, Here, ll, NPin, RainBadge } from '../map/pins';
import { useOverlayPad } from '../map/useOverlayPad';
import { Bar, Btn, Ic, Ph, S, Sq, Tag } from '../ui/kit';
import { useStore } from '../state/store';
import { place } from '../data/places';
import { useLive, weather, type Wx } from '../api/live';

function TopBar() {
  const nav = useNav();
  return (
    <header style={S('position: absolute; left: 0; right: 0; top: 0; height: 56u; background: #FFFFFF; display: flex; align-items: center; gap: 4u; padding: 0 0 0 6u; box-shadow: 0 1px 0 #E6EAEE, 0 2px 10px rgba(14,28,43,.06); z-index: 4')}>
      <button type="button" className="ib" aria-label="여행방으로" onClick={() => nav.toRoom()}><Ic n="back" s={24} /></button>
      <div className="col grow" style={{ gap: 0 }}>
        <span className="row" style={S('gap: 6u')}>
          <span style={S('width: 8u; height: 8u; border-radius: 9px; background: #12A06A; flex: none')} />
          <b style={S('font-size: 17u; line-height: 24u; font-weight: 600')}>여행 중</b>
        </span>
        <span className="t13 sec">12.31 (목) · 1일차 · 강릉</span>
      </div>
      <span className="row" style={S('gap: 5u; padding: 0 14u 0 8u; color: #4F5E6F; flex: none')} aria-label="지금 날씨 흐림 6도">
        <Ic n="cloud" s={20} w={1.8} /><span className="b6" style={S('font-size: 15u; color: #0E1C2B')}>흐림 6°</span>
      </span>
    </header>
  );
}

function TRowT({ time, name, sub, tag }: { time: string; name: string; sub: string; tag?: [string, string] }) {
  return (
    <div className="tr">
      <span className="tt">{time}</span>
      <Sq size={40} name={name} />
      <div className="col grow" style={S('gap: 1u')}><span className="b6 el">{name}</span><span className="t13 sec el">{sub}</span></div>
      {tag ? <Tag k={tag[1]}>{tag[0]}</Tag> : null}
    </div>
  );
}

export function Trip({ done = false }: { done?: boolean }) {
  const nav = useNav();
  const { s, d } = useStore();
  const [closed, setClosed] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const pad = useOverlayPad(boxRef, topRef, sheetRef, 40, 42);
  const a: Alt = ALT_A[s.rainA];
  const b: Alt = ALT_B[s.rainB];
  const p2 = done ? a.name : '강릉항 요트 세일링';
  const p4 = done ? b.name : '모래시계공원';
  const markers: MarkerSpec[] = [
    { id: 'p1', ll: ll('경포대'), z: 3, node: <NPin n="1" day={1} name="경포대" /> },
    { id: 'p2', ll: ll(p2), z: 3, node: <NPin n="2" day={1} name={p2} badge={done ? <DoneBadge /> : <RainBadge left />} /> },
    { id: 'p3', ll: ll('정동진밥집'), z: 3, node: <NPin n="3" day={1} name="정동진밥집" /> },
    { id: 'p4', ll: ll(p4), z: 3, node: <NPin n="4" day={1} name={p4} badge={done ? <DoneBadge /> : <RainBadge />} /> },
    { id: 'p5', ll: ll('탑스텐 호텔'), z: 2, node: <NPin n="5–7" day={1} name="탑스텐 호텔" /> },
    { id: 'here', ll: ll('경포대'), offset: [-30, 18], z: 6, node: <Here /> },
  ];
  const line: LL[] = ['경포대', p2, '정동진밥집', p4, '탑스텐 호텔'].map(ll);
  const goPlan = () => {
    if (!s.group) d({ t: 'set', v: { group: true, shared: true } });
    nav.go('s18');
  };
  const pop = done ? (
    <div className="pop gr fadein" role="status">
      <div className="row" style={S('gap: 10u')}>
        <span className="pi" style={{ color: '#0B6B45' }}><Ic n="check" s={20} w={2.6} /></span>
        <div className="col grow" style={S('gap: 2u')}>
          <b style={S('font-size: 16u; line-height: 22u; color: #0B5A3A')}>실내 일정 2곳으로 바꿨어요</b>
          <span className="t13" style={{ color: '#24543F' }}>공동 계획에 반영하고 여행방에 알렸어요</span>
        </div>
        <button type="button" className="btn m" style={S('flex: none; background: #FFFFFF; color: #0B5A3A; box-shadow: inset 0 0 0 1u #BFE3CF')}
          onClick={() => { d({ t: 'set', v: { rainApplied: false } }); nav.replace('s23'); }}>되돌리기</button>
      </div>
    </div>
  ) : closed ? (
    <button type="button" className="chip fadein" style={S('align-self: flex-start; background: #FDEDEC; color: #A61E1E; box-shadow: inset 0 0 0 1u #F5C6C1')} onClick={() => setClosed(false)}>
      <Ic n="rain" s={16} />11–17시 비 · 대안 보기
    </button>
  ) : (
    <div className="pop rd slidein" role="alert">
      <div className="row" style={S('gap: 10u; align-items: flex-start')}>
        <span className="pi" style={{ color: '#1470B8' }}><Ic n="rain" s={22} w={1.8} /></span>
        <div className="col grow" style={S('gap: 2u')}>
          <b style={S('font-size: 16u; line-height: 22u; color: #A61E1E')}>11시부터 비가 와요</b>
          <span className="t13" style={{ color: '#7A2A22' }}>17시까지 · 강수확률 60~80%</span>
          <span className="t13" style={{ color: '#7A2A22' }}>걸리는 곳: 요트 세일링 · 모래시계공원</span>
        </div>
        <button type="button" className="ib" aria-label="알림 닫기" style={S('width: 32u; height: 32u; color: #A61E1E; margin: -4u -4u 0 0')} onClick={() => setClosed(true)}><Ic n="x" s={18} /></button>
      </div>
      <button type="button" className="btn m" style={S('flex: none; width: 100%; background: #FFFFFF; color: #A61E1E; box-shadow: inset 0 0 0 1u #F2B8B2')} onClick={() => nav.go('s24')}>
        실내 대안 보기<Ic n="chev" s={16} w={2.2} />
      </button>
    </div>
  );
  const late = done && b.warn;
  return (
    <Ph>
      <div ref={boxRef} style={{ position: 'absolute', inset: 0 }}>
      {pad ? (
      <MapView style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} fit={line} fitKey={`${done}-${pad.top}-${pad.bottom}`}
        pad={pad} markers={markers} lines={[{ id: 'd1', coords: line, color: '#1470B8' }]}
        label={{ left: 10, bottom: pad.bottom - 6 }} />
      ) : null}
        <TopBar />
        <div ref={topRef} className="mtop" style={S('top: 66u; z-index: 4')}>{pop}</div>
        <div ref={sheetRef} className="tsh" style={{ zIndex: 4 }}>
          <span className="hd" />
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="h3">오늘 일정 · 7곳</span>
            <a className="t13 row" onClick={goPlan} style={S('color: #0F5E9C; gap: 2u')}>공동 계획<Ic n="chev" s={14} /></a>
          </div>
          <div className="col" style={S('gap: 2u')}>
            <TRowT time="10:30" name="경포대" sub="지금 여기 · 11:20까지" tag={['지금', 'g']} />
            {done ? <TRowT time="11:30" name={a.name} sub={`실내 · ${a.stay}`} tag={['바꿈', 'g']} /> : <TRowT time="11:40" name="강릉항 요트 세일링" sub="실외 · 1시간 코스" tag={['비 예보', 'r']} />}
            <TRowT time="13:25" name="점심 · 정동진밥집" sub="실내 · 준비시간 15:00–16:00" />
            {done ? <TRowT time="14:30" name={b.name} sub={`실내 · ${b.stay}`} tag={['바꿈', 'g']} /> : <TRowT time="14:30" name="모래시계공원" sub="실외 · 머묾 40분" tag={['비 예보', 'r']} />}
          </div>
          <span className="t13 sec" style={S('padding-left: 52u')}>
            {late ? '16:30 탑스텐 체크인 · 17:00 금진온천 · 18:30 고기랑조개랑' : '15:40 탑스텐 체크인 · 16:10 금진온천 · 18:30 고기랑조개랑'}
          </span>
        </div>
      </div>
    </Ph>
  );
}

function Affected({ time, name, sub }: { time: string; name: string; sub: string }) {
  return (
    <div className="row" style={S('gap: 8u; padding: 6u 10u 6u 8u; border-radius: 12u; background: #FDEDEC')}>
      <span style={{ display: 'flex', color: '#C2352B', flex: 'none' }}><Ic n="umb" s={18} w={1.8} /></span>
      <span className="b6" style={{ fontVariantNumeric: 'tabular-nums', flex: 'none' }}>{time}</span>
      <Sq size={28} name={name} />
      <span className="b6 el grow">{name}</span>
      <span className="t12" style={{ color: '#A61E1E', flex: 'none', fontWeight: 600 }}>{sub} · 비 예보</span>
    </div>
  );
}

function AltGroup({ list, on, pick }: { list: Alt[]; on: number; pick: (i: number) => void }) {
  return (
    <div className="col" style={S('gap: 6u; margin-left: 15u; padding-left: 11u; border-left: 2u solid #A9CBEA')}>
      <span className="t12 row" style={S('gap: 4u; color: #0F5E9C; font-weight: 600')}><Ic n="turn" s={14} />대신 갈 실내 {list.length}곳 · 이동이 적은 순</span>
      {list.map((o, i) => (
        <button key={o.name} type="button" className={'opt' + (i === on ? ' on' : '')} aria-pressed={i === on} onClick={() => pick(i)} style={S('padding: 6u 10u; gap: 8u')}>
          <span className="rdo" />
          <Sq size={44} name={o.name} />
          <span className="col grow" style={S('gap: 1u; align-items: stretch')}>
            <span className="b6 el" style={S('font-size: 15u; line-height: 20u')}>{o.name}</span>
            <span className="t13 sec el">{o.line2}</span>
            <span className={'t12 row ' + (o.warn ? 'wnl' : 'okl')} style={S('gap: 4u; align-items: flex-start')}>
              <span style={S('display: flex; flex: none; padding-top: 2u')}><Ic n={o.warn ? 'alert' : 'check'} s={13} w={2.4} /></span><span>{o.ai}</span>
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}

export function RainAlt() {
  const nav = useNav();
  const toast = useToast();
  const { s, d } = useStore();
  return (
    <Ph>
      <Bar title="비 오는 동안 실내로" onBack={nav.back} />
      <main className="body" style={S('padding-top: 0; gap: 10u')}>
        <div className="flat col" style={S('gap: 8u; padding: 10u 12u; background: #FDEDEC')}>
          <div className="row" style={S('gap: 8u')}>
            <span style={{ display: 'flex', color: '#C2352B' }}><Ic n="umb" s={20} w={1.8} /></span>
            <span className="b6 grow" style={{ color: '#A61E1E' }}>11시–17시 비 예보</span>
            <span className="t12 sec">기상청 · 10:30 발표</span>
          </div>
          <div className="hrs">
            {WX_HOURS.map(([h, rain, p]) => (
              <span key={h} className={rain ? 'hr w' : 'hr'} style={S('padding: 4u 0')}><span>{h}</span><Ic n={rain ? 'rain' : 'cloud'} s={16} w={1.8} /><b className="b6">{p}%</b></span>
            ))}
          </div>
        </div>
        <LiveWx />
        <section className="col" style={S('gap: 6u')}>
          <Affected time="11:40" name="강릉항 요트 세일링" sub="실외" />
          <AltGroup list={ALT_A} on={s.rainA} pick={(i) => d({ t: 'set', v: { rainA: i } })} />
        </section>
        <section className="col" style={S('gap: 6u')}>
          <Affected time="14:30" name="모래시계공원" sub="실외" />
          <AltGroup list={ALT_B} on={s.rainB} pick={(i) => d({ t: 'set', v: { rainB: i } })} />
        </section>
      </main>
      <footer className="foot" style={S('flex-direction: column; gap: 8u; padding-top: 10u')}>
        <span className="t13 sec">바꾸면 공동 계획이 바로 바뀌고 여행방에 알려요</span>
        <div className="row" style={S('gap: 8u')}>
          <Btn k="s" onClick={() => toast('여행방에 선호 투표를 올렸어요')}>선호 투표에 올리기</Btn>
          <Btn k="p" onClick={() => { d({ t: 'set', v: { rainApplied: true } }); nav.back(); nav.replace('s25'); }}>2곳 바꾸기</Btn>
        </div>
      </footer>
    </Ph>
  );
}

// v1.2: 기상청 단기예보로 지금 강릉의 실제 시간별 예보 (시연 장면 아래에 덧붙임). 키가 없거나 실패하면 안 보임
function LiveWx() {
  useLive();
  const wx: Wx | undefined = weather(place('경포대'));
  if (!wx) return null;
  const now = new Date(Date.now() + 9 * 3600e3);
  const key = now.toISOString().slice(0, 10).replace(/-/g, '') + String(now.getUTCHours()).padStart(2, '0');
  const hrs = wx.hours.filter((x) => x.date + String(x.h).padStart(2, '0') >= key).slice(0, 8);
  if (!hrs.length) return null;
  const wet = (x: { pop: number; sky: string }) => x.sky === '비' || x.sky === '눈' || x.pop >= 60;
  return (
    <div className="flat col" style={S('gap: 8u; padding: 10u 12u; background: #F1F4F7')}>
      <div className="row" style={S('gap: 8u')}>
        <span style={{ display: 'flex', color: '#1470B8' }}><Ic n="cloud" s={20} w={1.8} /></span>
        <span className="b6 grow">지금 강릉 실제 예보</span>
        <span className="t12 sec">기상청 · {wx.issued}</span>
      </div>
      <div className="hrs">
        {hrs.map((x) => (
          <span key={x.date + x.h} className={wet(x) ? 'hr w' : 'hr'} style={S('padding: 4u 0')}>
            <span>{x.h}시</span><Ic n={wet(x) ? 'rain' : x.sky === '맑음' ? 'sun' : 'cloud'} s={16} w={1.8} /><b className="b6">{x.pop}%</b>
          </span>
        ))}
      </div>
    </div>
  );
}
