// AtoA 시연 데모 · 11 맛집 지도 · 261129 v2.3 (v2.3: 일정 카드를 정사각형 · 옆으로 넘기기, 넘기면 지도 기준이 바뀜. v2.3: 시트 위에 '목록으로 보기' 단추, 뒤로 · 검색 줄도 목록으로 바꿔 끼움. v2.1: 식당을 실제 데이터에서 — 기준 일정에서 1.5km 안의 사진 있는 식당, 가까운 순. v0.6: 더보기는 목록과 바꿔 끼움, 시안 v4.3, v2.0: 디자인 기준 판 — 지도를 화면 가득, 일정 칩 · 일정 핀 · 식당 핀, 아래 목록 시트)
// 지도가 화면을 채우고, 위에는 뒤로 · 검색 줄과 일정 칩, 아래에는 높이를 바꿀 수 있는 목록 시트가 겹쳐 있음.
// 일정 칩이나 일정 핀을 누르면 그 일정이 기준 — 그 일정 근처 식당만 핀으로 보여 줌. 식당 핀을 누르면 그 식당 카드 하나만.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNav } from '../nav';
import { km, moveText, PLACES, place, type Place } from '../data/places';
import { MapView, type LL, type MarkerSpec } from '../map/MapView';
import { bg, Ic, Ph, photoOf, S, u } from '../ui/kit';
import { isPicked, useStore } from '../state/store';
import { foodRow, NEAR_KM, PLAN_ORDER, RESTAURANTS, short, useSchedule } from './Food';
import { PCard } from './Places';
// 목록 시트 높이 세 단계 (누를 때마다 다음 단계)
const SHEET_H = [170, 380, 600];
const ALL = '전체';

interface Hit { p: Place; d: number; n: string }

export function FoodMap() {
  const nav = useNav();
  const { s } = useStore();
  const sched = useSchedule();
  const [base, setBase] = useState<string>(() => sched[0] || '경포대'); // 기준 일정
  const [sel, setSel] = useState<string | null>(null); // 누른 식당 핀
  const [listOpen, setListOpen] = useState(false); // 일정 카드 대신 식당 목록을 펼침
  const [step, setStep] = useState(0);
  const ll = (p: { lon: number; lat: number }): LL => [p.lon, p.lat];
  // v2.3: 아래 시트 높이를 재서 '목록으로 보기' 단추를 시트 바로 위에 띄움 (앱 댓글 11/29: 지도로 보기를 누르면 단추가 사라짐)
  const sheet = useRef<HTMLDivElement>(null);
  const [sheetPx, setSheetPx] = useState(0);
  useEffect(() => {
    const el = sheet.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSheetPx(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const toList = () => nav.replace('s10'); // 목록 ⇄ 지도는 바꿔 끼움 (v0.6)
  // 앱 댓글 11/30: 일정 칩 앞에 '전체' — 모든 일정 근처 식당을 한꺼번에 (각 식당은 가장 가까운 일정 기준)
  const isAll = base === ALL;
  const nearest = (p: { lon: number; lat: number }) => sched.reduce((b, n) => { const d = km(p, place(n)); return d < b.d ? { n, d } : b; }, { n: sched[0] || '경포대', d: Infinity });
  const basePlace = place(isAll ? sched[0] || '경포대' : base);
  const res: Hit[] = useMemo(
    // v2.1: 기준 일정에서 걸어서 15분쯤(1.5km) 안의 식당, 가까운 순 (디자인 판은 일정마다 손으로 정해 둔 묶음이었음)
    () => (isAll
      ? RESTAURANTS.map((p) => { const b = nearest(p); return { p, d: b.d, n: b.n }; })
      : RESTAURANTS.map((p) => ({ p, d: km(p, basePlace), n: base }))).filter((x) => x.d <= NEAR_KM).sort((a, b) => a.d - b.d),
    [base, sched],
  );
  const hit = new Set(res.map((x) => x.p.name));
  const selHit: Hit | null = sel ? (isAll ? { p: PLACES[sel], ...nearest(PLACES[sel]) } : { p: PLACES[sel], d: km(PLACES[sel], basePlace), n: base }) : null;
  const schedOpen = !isAll && !listOpen && !selHit; // 기준 일정 카드를 보여 주는 중
  const sheetH = selHit ? 150 : schedOpen ? 300 : SHEET_H[step]; // v2.3: 일정 카드가 정사각형이 되어 높아짐
  const sub = (x: Hit) => `${x.p.cat} · ${short(x.n)}에서 ${moveText(x.d)}`;
  const pickSched = (n: string) => { setBase(n); setListOpen(false); setSel(null); if (n === ALL) setStep(1); };
  // v2.3 (앱 댓글 11/29): 일정 카드를 정사각형 · 사진 2/3로, 옆으로 넘겨 일정을 바꿔 봄. 넘기면 기준 일정이 바뀌어 지도도 그 일정으로 옮겨 감
  const deck = useRef<HTMLDivElement>(null);
  const settle = useRef(0);
  const nearN = (n: string) => RESTAURANTS.filter((p) => km(p, place(n)) <= NEAR_KM).length;
  const onDeckScroll = () => {
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => {
      const el = deck.current;
      if (!el) return;
      const kids = [...el.children] as HTMLElement[];
      // 앱 댓글 11/30: 카드를 왼쪽(화면 여백 16)에 맞춰 넘김 — 왼쪽 끝에 가장 가까운 카드가 기준
      const x0 = kids[0]?.offsetLeft || 0;
      let best = 0;
      kids.forEach((k, i) => { if (Math.abs(k.offsetLeft - x0 - el.scrollLeft) < Math.abs(kids[best].offsetLeft - x0 - el.scrollLeft)) best = i; });
      if (sched[best] && sched[best] !== base) setBase(sched[best]);
    }, 110);
  };
  // 칩 · 핀으로 기준을 바꾸면 카드도 그 일정으로 넘김
  useEffect(() => {
    const el = deck.current;
    const k = el?.children[sched.indexOf(base)] as HTMLElement | undefined;
    if (el && k) {
      const left = k.offsetLeft - (el.children[0] as HTMLElement).offsetLeft;
      if (Math.abs(el.scrollLeft - left) > 4) el.scrollTo({ left, behavior: 'smooth' });
    }
  }, [base, schedOpen]);

  const markers: MarkerSpec[] = [];
  // 일정 핀: 사진 동그라미 + 꼬리. 기준 일정은 크게, 이름표를 붙임
  for (const n of sched) {
    const on = n === base;
    const w = on ? 58 : 46;
    const ph = photoOf(n);
    markers.push({
      id: 'sc-' + n, ll: ll(place(n)), z: on ? 9 : 8, offset: [0, -(w + 7) / 2], onClick: () => pickSched(n),
      node: (
        <span style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <span style={{
            width: u(w), height: u(w), boxSizing: 'border-box', borderRadius: '50%', ...(ph ? bg(ph) : {}), backgroundColor: '#0B7A55', backgroundSize: 'cover', backgroundPosition: 'center',
            border: `${u(3)} solid #FFFFFF`, boxShadow: `0 4px 12px rgba(0,0,0,.35)${on ? `, 0 0 0 ${u(4)} rgba(11,122,85,.55)` : ''}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFFFFF',
          }}>
            {ph ? null : <Ic n="flag" s={Math.round(w * 0.5)} w={2.2} />}
          </span>
          <span style={{ width: 0, height: 0, marginTop: u(-1), borderLeft: `${u(6)} solid transparent`, borderRight: `${u(6)} solid transparent`, borderTop: `${u(7)} solid #FFFFFF` }} />
          {on ? <span className="tag" style={{ position: 'absolute', top: '100%', marginTop: u(3), whiteSpace: 'nowrap', background: '#0B7A55', color: '#FFFFFF', fontWeight: 700, boxShadow: '0 1px 4px rgba(0,0,0,.2)' }}>{short(n)}</span> : null}
        </span>
      ),
    });
  }
  // 식당 핀: 물방울 모양(식당 빨강 · 카페 갈색) + 이름표. 추가한 곳은 파란 테두리, 누른 곳은 크게 · 메뉴까지
  for (const p of RESTAURANTS.filter((q) => hit.has(q.name))) {
    const on = sel === p.name;
    const picked = isPicked(s, p.name);
    const cafe = p.cat === '카페·디저트' || p.cat === '베이커리';
    const w = on ? 38 : 30;
    markers.push({
      id: 'f-' + p.name, ll: ll(p), z: on ? 10 : 6, offset: [0, -w * 0.71], onClick: () => setSel(p.name),
      node: (
        <span style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', opacity: 1 }}>
          <span style={{
            width: u(w), height: u(w), boxSizing: 'border-box', borderRadius: '50% 50% 50% 0', transform: 'rotate(-45deg)',
            background: cafe ? (on ? '#5E3A1A' : '#8B5A2B') : on ? '#B4232A' : '#E5484D',
            border: `${u(picked ? 3 : 2.5)} solid ${picked ? '#1470B8' : '#FFFFFF'}`, boxShadow: '0 3px 8px rgba(0,0,0,.28)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <span style={{ display: 'flex', transform: 'rotate(45deg)', color: '#FFFFFF' }}><Ic n={cafe ? 'cup' : 'food'} s={on ? 18 : 14} w={2.2} /></span>
          </span>
          <span className={'fml' + (on ? ' on' : '')}><b>{p.name}</b>{on ? <span>{`${p.cat} · ${p.menu}`}</span> : null}</span>
        </span>
      ),
    });
  }
  // 보이는 범위: 기준 일정에서 가장 먼 식당까지 (적어도 0.45km), 조금 넉넉하게
  const r = Math.max(0.45, ...res.map((x) => x.d)) * 1.25;
  const dLat = r / 110.57;
  const dLon = r / (111.32 * Math.cos((basePlace.lat * Math.PI) / 180));
  const allPts = [...sched.map((n) => place(n)), ...res.map((x) => x.p)];
  const fit: LL[] = isAll && allPts.length
    ? [[Math.min(...allPts.map((q) => q.lon)), Math.min(...allPts.map((q) => q.lat))], [Math.max(...allPts.map((q) => q.lon)), Math.max(...allPts.map((q) => q.lat))]]
    : [[basePlace.lon - dLon, basePlace.lat - dLat], [basePlace.lon + dLon, basePlace.lat + dLat]];

  const chip = (n: string, label: string) => {
    const on = base === n;
    return (
      <button key={label} type="button" className="chip" onClick={() => pickSched(n)}
        style={{ flex: 'none', ...S('gap: 4u; padding: 0 12u; box-shadow: 0 1px 3px rgba(0,0,0,.12)'), background: on ? '#0B7A55' : '#FFFFFF', color: on ? '#FFFFFF' : '#0E1C2B', fontWeight: on ? 700 : 500 }}>
        {n === ALL ? null : <Ic n="flag" s={14} w={2.2} />}{label}
      </button>
    );
  };
  const card = (x: Hit) => <PCard key={x.p.name} r={foodRow(x.p, sub(x))} onOpen={() => nav.go('s08b', { name: x.p.name })} />;
  const openList = () => { setListOpen(true); setStep(1); };

  let body: ReactNode;
  if (selHit) body = card(selHit);
  else if (schedOpen) {
    body = (
      <div ref={deck} className="hsc" onScroll={onDeckScroll} role="group" aria-label="일정 넘겨 보기"
        style={{ display: 'flex', gap: u(12), overflowX: 'auto', scrollSnapType: 'x mandatory', margin: `0 ${u(-16)}`, padding: `${u(2)} calc(100% - ${u(214)}) ${u(4)} ${u(16)}`, scrollPaddingLeft: u(16) /* 앱 댓글 11/30: 왼쪽은 화면 여백 16만, 오른쪽은 마지막 카드도 왼쪽에 맞출 만큼 */, flex: 'none', scrollbarWidth: 'none' }}>
        {sched.map((n) => {
          const on = n === base;
          const w = PLAN_ORDER.find(([m]) => m === n);
          return (
            <div key={n} className="card col" onClick={() => (on ? openList() : pickSched(n))}
              style={{ width: u(230), height: u(230), flex: 'none', padding: 0, gap: 0, overflow: 'hidden', scrollSnapAlign: 'start', cursor: 'pointer',
                transform: on ? 'none' : 'scale(.94)', opacity: on ? 1 : 0.75, transition: 'transform .2s, opacity .2s' }}>
              <span style={{ ...bg(photoOf(n) || 'hero'), position: 'relative', display: 'block', height: '66.7%', flex: 'none', backgroundSize: 'cover', backgroundPosition: 'center' }}>
                {/* 앱 댓글 11/30: 깃발 · '일정' 글자 없이 'N일차 시간'만 */}
                {w ? <span className="tag row" style={{ position: 'absolute', left: u(10), top: u(10), gap: u(4), background: 'rgba(255,255,255,.94)', color: '#0B7A55', fontWeight: 800 }}>{w[1]}</span> : null}
              </span>
              <div className="col" style={S('flex: 1; min-height: 0; padding: 8u 12u 10u; gap: 6u; justify-content: space-between')}>
                <span className="row" style={S('gap: 6u; align-items: baseline; min-width: 0')}><span className="h3 el">{short(n)}</span><span className="t12 sec el">{place(n).area}</span></span>
                <button type="button" onClick={(e) => { e.stopPropagation(); if (on) openList(); else pickSched(n); }}
                  style={S('height: 34u; border-radius: 10u; background: #EEF4FA; color: #1470B8; font-size: 13u; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 5u; border: 0; flex: none')}>
                  <Ic n="search" s={14} />이 근처 식당 {nearN(n)}곳 보기
                </button>
              </div>
            </div>
          );
        })}
      </div>
    );
  } else {
    body = (
      <>
        <div className="row" style={{ justifyContent: 'space-between', flex: 'none' }}>
          <h2 className="h3">{isAll ? '일정 근처 식당 ' : `${short(base)} 근처 식당 `}<span className="sec" style={{ fontWeight: 500 }}>{res.length}</span></h2>
          <span className="t13 sec">걸어서 15분 안</span>
        </div>
        {res.length ? res.map(card) : <div className="flat t13 sec">이 일정 근처엔 아직 식당이 없어요.</div>}
      </>
    );
  }

  return (
    <Ph>
      <div style={{ position: 'relative', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <MapView style={{ position: 'absolute', inset: 0 }} fit={fit} fitKey={`${base}-${sheetH}`} pad={{ top: 150, bottom: sheetH + 24, left: 30, right: 30 }}
          maxZoom={15.5} markers={markers} label={{ left: 8, bottom: sheetH + 8 }} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, zIndex: 12, paddingBottom: u(14), background: 'linear-gradient(rgba(243,247,248,.96),rgba(243,247,248,.75) 72%,rgba(243,247,248,0))' }}>
          <div className="row" style={S('gap: 8u; padding: 10u 16u 0')}>
            <button type="button" className="ib" aria-label="목록으로" onClick={toList}
              style={S('width: 44u; height: 44u; border-radius: 22u; background: #FFFFFF; box-shadow: 0 1px 4px rgba(14,28,43,.15); flex: none')}><Ic n="back" s={22} /></button>
            <a className="row grow" onClick={toList} style={S('height: 44u; border-radius: 999px; background: #FFFFFF; box-shadow: inset 0 0 0 1u #E1E6EB; padding: 0 14u; gap: 8u; color: #66737F')}>
              <Ic n="search" s={18} /><span>강릉에서 메뉴 · 식당 검색</span>
            </a>
          </div>
          <div className="row hsc" style={S('gap: 6u; padding: 10u 16u 9u; margin-bottom: -7u')}>{[ALL, ...sched].map((n) => chip(n, n === ALL ? ALL : short(n)))}</div>
        </div>
        <a className="chip dk" onClick={toList}
          style={{ ...S('position: absolute; left: 50%; transform: translateX(-50%); height: 46u; padding: 0 18u; color: #FFFFFF; z-index: 13; box-shadow: 0 6px 18px rgba(14,28,43,.28); transition: bottom .2s'), bottom: `calc(${sheetPx}px + var(--u)*12px)` }}>
          <Ic n="menu" s={18} />목록으로 보기
        </a>
        <div ref={sheet} style={{
          position: 'absolute', left: 0, right: 0, bottom: 0, height: schedOpen || selHit ? 'auto' : u(sheetH), zIndex: 12, background: '#F3F7F8',
          borderRadius: `${u(22)} ${u(22)} 0 0`, boxShadow: '0 -6px 20px rgba(14,46,82,.16)', display: 'flex', flexDirection: 'column', transition: 'height .2s',
        }}>
          <button type="button" aria-label="목록 높이 바꾸기" onClick={() => (selHit ? setSel(null) : schedOpen ? openList() : setStep((step + 1) % 3))}
            style={S('flex: none; height: 26u; display: flex; align-items: center; justify-content: center; background: transparent; border: 0')}>
            <span style={S('width: 40u; height: 5u; border-radius: 9u; background: #C3CCD5')} />
          </button>
          <div className="col" style={S('flex: 1; min-height: 0; overflow-y: auto; padding: 0 16u 16u; gap: 10u')}>{body}</div>
        </div>
      </div>
    </Ph>
  );
}
