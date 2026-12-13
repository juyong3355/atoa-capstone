// AtoA 시연 데모 · 15-2 추천안 3개 · 16 추천안 자세히 · 261125 v1.1 (v0.5: 이전 + X 닫기, 공유 · 계획하기는 지나온 단계를 지우고 여행방 위로, 시안 v4.2, v1.1: 계획하기는 그 안을 공동 계획으로 저장)
import { Fragment, useEffect, useMemo, useRef } from 'react';
import { useNav } from '../nav';
import { DAY_COLOR, ROUTE_LINES, TIMES } from '../data/plans';
import { MapView, type LL, type LineSpec } from '../map/MapView';
import { useOverlayPad } from '../map/useOverlayPad';
import { ll, routeMarkers } from '../map/pins';
import { Bar, Btn, Deck, Foot, Ic, Ph, S, Sqf, Tag } from '../ui/kit';
import { useStore } from '../state/store';
import { groupPlanOf, planOf, routeText, type PlanView } from './planHooks';
import { carRoute, useLive } from '../api/live';
import { place } from '../data/places';

// 12/01 앱 댓글: 선택안마다 색 — 선택안 1 남색 · 2 녹색 · 3 주황. 지도에는 지금 고른 안의 동선만, 그 안의 색으로 (1일차 진하게 · 2일차 옅게)
export const PLAN_COLOR = ['#22407A', '#17855A', '#E0700F'] as const;
const DAY2_OPACITY = 0.5;
function PlanLegend({ i }: { i: number }) {
  const c = PLAN_COLOR[i] ?? PLAN_COLOR[0];
  return (
    <span className="row" style={S('position: absolute; top: 8u; left: 8u; gap: 6u; z-index: 3')}>
      <span className="tag wh row" style={S('gap: 5u; font-weight: 700')}><span style={{ ...S('width: 8u; height: 8u; border-radius: 9px'), background: c }} />선택안 {i + 1}</span>
      <span className="tag wh row" style={S('gap: 5u')}><span style={{ ...S('width: 14u; height: 4u; border-radius: 2px'), background: c }} />12.31</span>
      <span className="tag wh row" style={S('gap: 5u')}><span style={{ ...S('width: 14u; height: 4u; border-radius: 2px'), background: c, opacity: DAY2_OPACITY }} />1.1</span>
    </span>
  );
}

export function Legend() {
  return (
    <span className="row" style={S('position: absolute; top: 8u; left: 8u; gap: 6u; z-index: 3')}>
      <span className="tag wh row" style={S('gap: 5u')}><span style={S('width: 8u; height: 8u; border-radius: 9px; background: #1470B8')} />12.31</span>
      <span className="tag wh row" style={S('gap: 5u')}><span style={S('width: 8u; height: 8u; border-radius: 9px; background: #B84E08')} />1.1</span>
    </span>
  );
}

// 동선 지도에 그릴 것: 고른 추천안에 든 곳만 (숙소는 늘)
/** group: 공동 계획(18)의 동선이면 true (계획하기 때의 안) */
export function useRoute(dim?: 1 | 2, group = false, planCol?: string) {
  const { s } = useStore();
  const live = useLive(); // 카카오 길찾기 응답이 오면 실제 도로 모양으로 다시 그림
  return useMemo(() => {
    const p = group ? groupPlanOf(s) : planOf(s, s.plan);
    const inc = [...p.n1, ...p.n2];
    const keep = (n: string) => inc.includes(n) || n === '탑스텐 호텔';
    const lines: LineSpec[] = ROUTE_LINES.map((r) => ({
      id: 'd' + r.day,
      coords: roadLine(r.names.filter(keep)),
      color: planCol ?? DAY_COLOR[r.day],
      opacity: planCol ? (r.day === 2 ? DAY2_OPACITY : 1) : dim && dim !== r.day ? 0.35 : 1,
    })).filter((l) => l.coords.length > 1);
    const markers = routeMarkers((n) => inc.includes(n), dim, planCol);
    const fit: LL[] = markers.map((m) => m.ll);
    if (fit.length < 2) fit.push(ll('경포대'), ll('탑스텐 호텔'));
    return { lines, markers, fit, key: inc.join('|') + p.i };
  }, [s, dim, group, live, planCol]);
}

// 이어지는 두 곳마다 카카오 자동차 길찾기의 도로 좌표를 붙임. 아직 없거나 실패하면 원래처럼 직선
function roadLine(names: string[]): LL[] {
  const out: LL[] = [];
  names.forEach((n, i) => {
    if (i === 0) { out.push(ll(n)); return; }
    const r = carRoute(place(names[i - 1]), place(n));
    if (r && r.coords.length > 1) out.push(...r.coords);
    out.push(ll(n));
  });
  return out;
}

const Pill = ({ children }: { children: string }) => (
  <span style={S('font-size: 12u; line-height: 18u; padding: 4u 9u; border-radius: 99u; background: #EEF1F4; color: #0E1C2B; font-weight: 600; white-space: nowrap; flex: none')}>{children}</span>
);
const DayLine = ({ color, text, dim }: { color: string; text: string; dim?: boolean }) => (
  <span className="row t13" style={S('gap: 6u')}>
    <span style={{ ...S('width: 8u; height: 8u; border-radius: 9px; flex: none'), background: color, opacity: dim ? DAY2_OPACITY : 1 }} />
    <span className="el grow">{text}</span>
  </span>
);

function RCard({ v, sel, onGo }: { v: PlanView; sel: boolean; onGo: () => void }) {
  const photos = [...v.n1, ...v.n2].slice(0, 5);
  const c = PLAN_COLOR[v.i] ?? PLAN_COLOR[0];
  return (
    <div className="card col" data-i={v.i} style={{ ...S('width: 318u; flex: none; gap: 10u'), boxShadow: (sel ? `0 0 0 calc(var(--u)*2px) ${c}, ` : '') + '0 8px 24px rgba(14,28,43,.18)' }}>
      <span className="row" style={S('gap: 8u')}>
        <span style={{ ...S('width: 10u; height: 10u; border-radius: 9px; flex: none'), background: c }} />
        <span style={{ ...S('font-size: 18u; line-height: 25u; font-weight: 700'), color: c }}>{v.order}</span>
        <Tag k="b">{v.name}</Tag><span className="grow" />
        <span className="t12 sec">{v.i + 1} / 3</span>
      </span>
      <span className="t13 sec" style={S('margin-top: -6u')}>{v.desc}</span>
      <span className="row" style={S('gap: 6u')}>{photos.map((n) => <span key={n} style={{ flex: 1, minWidth: 0, display: 'flex' }}><Sqf name={n} /></span>)}</span>
      <span className="row" style={S('gap: 6u')}><Pill>{`${v.st.n}곳`}</Pill><Pill>{`이동 ${v.st.move}`}</Pill><Pill>{`1인 예상 ${v.st.per}`}</Pill></span>
      <span className="row" style={S('gap: 6u')}>
        <Tag k="b">일출 맞춤</Tag>{v.leftOut.length ? <Tag k="w">넣지 못한 곳 {v.leftOut.length}</Tag> : null}
      </span>
      <span className="col" style={S('gap: 3u')}>
        <DayLine color={c} text={routeText(v.n1).join(' → ')} />
        <DayLine color={c} dim text={routeText(v.n2).join(' → ')} />
      </span>
      <Btn k="p" style={{ ...S('height: 48u; flex: none'), background: c }} onClick={onGo}>이 안으로 보기</Btn>
    </div>
  );
}

export function Results() {
  const nav = useNav();
  const { s, d } = useStore();
  const route = useRoute(undefined, false, PLAN_COLOR[s.plan] ?? PLAN_COLOR[0]);
  const strip = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const legRef = useRef<HTMLDivElement>(null);
  const pad = useOverlayPad(boxRef, legRef, strip, 36, 32);
  const plans = [0, 1, 2].map((i) => planOf(s, i));
  // 넘긴 카드가 지금 고른 안
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (es) => {
        for (const e of es) if (e.isIntersecting && e.intersectionRatio > 0.6) d({ t: 'set', v: { plan: Number((e.target as HTMLElement).dataset.i) } });
      },
      { root: el, threshold: [0.6] },
    );
    el.querySelectorAll('[data-i]').forEach((c) => io.observe(c));
    return () => io.disconnect();
  }, [d]);
  useEffect(() => {
    const c = strip.current?.querySelector(`[data-i="${s.plan}"]`) as HTMLElement | null;
    c?.scrollIntoView({ block: 'nearest', inline: 'start' });
    // 처음 열 때만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Ph>
      <Bar title="추천안 3개" back="이전" onBack={nav.back} onClose={nav.closeFlow} />
      <div ref={boxRef} style={{ flex: 1, minHeight: 0, position: 'relative' }}>
        {pad ? (
          <MapView style={{ position: 'absolute', inset: 0, height: '100%' }} fit={route.fit} fitKey={`${route.key}-${pad.bottom}`} pad={pad} markers={route.markers} lines={route.lines}
            label={{ right: 8, top: 8 }} />
        ) : null}
        <div ref={legRef} style={S('position: absolute; top: 0; left: 0; height: 36u')}><PlanLegend i={s.plan} /></div>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 3 }}>
          <div ref={strip} className="cards">
            {plans.map((v) => <RCard key={v.i} v={v} sel={v.i === s.plan} onGo={() => { d({ t: 'set', v: { plan: v.i } }); nav.go('s16'); }} />)}
          </div>
        </div>
      </div>
    </Ph>
  );
}

function RouteTxt({ names }: { names: string[] }) {
  const parts = routeText(names);
  return (
    <>
      {parts.map((p, i) => (
        <Fragment key={p + i}>
          <span style={{ whiteSpace: 'nowrap' }}>{p}{i < parts.length - 1 ? <>{'\u00a0'}<span className="ar" aria-hidden="true">→</span></> : null}</span>{' '}
        </Fragment>
      ))}
    </>
  );
}

function DayCol({ day, k, date, names, sub }: { day: string; k: string; date: string; names: string[]; sub: string }) {
  return (
    <span className="col" style={{ gap: 0, alignItems: 'flex-start', minWidth: 0 }}>
      <span className="row" style={S('gap: 6u')}><Tag k={k}>{day}</Tag><span className="t13 sec">{date} · {names.length}곳</span></span>
      <span style={S('display: block; margin-top: 4u; min-height: 63u; font-size: 14u; line-height: 21u; font-weight: 500')}><RouteTxt names={names} /></span>
      {names.length ? <span style={S('display: block; margin-top: 6u')}><Deck names={names} w={124} h={132} sub={sub} /></span> : null}
    </span>
  );
}

export function Plans() {
  const nav = useNav();
  const { s, d } = useStore();
  const route = useRoute();
  const v = planOf(s, s.plan);
  const plans = [0, 1, 2].map((i) => planOf(s, i));
  const big = ([[`${v.st.n}곳`, '장소'], [v.st.move, '이동 시간'], [v.st.per, '1인 예상 비용']] as const);
  return (
    <Ph>
      <Bar title="추천안" back="이전" onBack={nav.back} onClose={nav.closeFlow} />
      <MapView style={{ aspectRatio: '540 / 320', flex: 'none' }} fit={route.fit} fitKey={route.key} pad={{ top: 40, bottom: 24, left: 30, right: 30 }} markers={route.markers} lines={route.lines}
        label={{ right: 8, top: 8 }}>
        <Legend />
      </MapView>
      <section className="col body" style={S('flex: 1; min-height: 0; padding: 12u 16u 12u; gap: 10u')}>
        {/* 앱 댓글 11/30: 가로 스크롤 줄이 칩 그림자 아래를 잘라서 위아래 여백을 두고 그만큼 바깥 여백을 당김 */}
        <div className="row hsc chipx" style={S('gap: 8u')}>
          {plans.map((p) => (
            <button key={p.i} type="button" className={'chip' + (p.i === s.plan ? ' on' : '')} aria-pressed={p.i === s.plan} onClick={() => d({ t: 'set', v: { plan: p.i } })}>{p.order}</button>
          ))}
        </div>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2 style={S('font-size: 19u; line-height: 26u; font-weight: 700')}>{v.order} <span className="sec" style={{ fontWeight: 500, fontSize: 'calc(var(--u)*15px)' }}>{v.name}</span></h2>
        </div>
        <div className="row" style={S('justify-content: space-between; align-items: flex-start; gap: 8u')}>
          {big.map(([val, l]) => (
            <span key={l} className="col" style={S('gap: 1u')}>
              <b style={S('font-size: 21u; line-height: 1.3; font-weight: 700; white-space: nowrap')}>{val}</b>
              <span className="t12 sec">{l}</span>
            </span>
          ))}
        </div>
        <span className="row t13" style={S('gap: 6u; align-items: flex-start')}>
          <span style={S('display: flex; padding-top: 2u')}><Ic n="clock" s={15} w={1.8} /></span><span>{TIMES}</span>
        </span>
        <div className="dv" />
        <div className="col" style={S('gap: 10u')}>
          <span className="g2" style={S('gap: 12u; margin-bottom: 20u; align-items: start')}>
            <DayCol day="1일차" k="b" date="12.31 (목)" names={v.n1} sub="10:30 도착" />
            <DayCol day="2일차" k="o" date="1.1 (금)" names={v.n2} sub="07:10 도착" />
          </span>
          <span className="row t13" style={{ justifyContent: 'space-between' }}><span className="sec">이동요금</span><span className="b6">{v.st.fare}</span></span>
          {v.leftOut.length ? (
            <span className="row" style={S('align-items: flex-start; gap: 8u')}>
              <Tag k="w">넣지 못한 곳 {v.leftOut.length}</Tag><span className="t13 grow">{v.leftOut.join(', ')} · {v.why}</span>
            </span>
          ) : null}
        </div>
      </section>
      <Foot>
        <Btn k="s" icon="share" onClick={() => { d({ t: 'set', v: { shared: true } }); nav.finishFlow('s01'); }}>여행방에 공유</Btn>
        <Btn k="p" onClick={() => { d({ t: 'set', v: { cplan: null, group: true, shared: true, gplan: { i: s.plan, excluded: s.excluded, crit2: s.crit2, crit3: s.crit3, wts: s.wts } } }); nav.finishFlow('s18'); }}>이 동선으로 계획하기</Btn>
      </Foot>
    </Ph>
  );
}

