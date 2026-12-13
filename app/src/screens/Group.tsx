// AtoA 시연 데모 · 18 공동 계획 · 20 한 줄 설문 · 261125 v1.1 (v1.1: 계획하기 때의 안으로 지도 · 타임라인 · 안내 띠, 시안 v4.7)
import { useState } from 'react';
import { useNav } from '../nav';
import { km, place } from '../data/places';
import { breakHit, dur, EDIT0, hm, legMin, N1, N2_ALL, TL1, TL2, type TItem } from '../data/plans';
import { MapView } from '../map/MapView';
import { Bar, Btn, Foot, Ic, Ph, S, Seg, Sq, Tag, Tags } from '../ui/kit';
import { useStore } from '../state/store';
import { Weather } from './Plan';
import { useGroupPlan } from './planHooks';
import { Legend, useRoute } from './Results';
import { busRoute, carRoute, kmText, useLive, won } from '../api/live';

export function TRow({ it, day }: { it: TItem; day: 1 | 2 }) {
  return (
    <div className="ti">
      <span className={`num d${day}`} style={S('margin-top: 10u')}>{it.n}</span>
      <span className="tt" style={S('padding-top: 9u')}>{it.time}</span>
      <Sq size={40} name={it.name} />
      <div className="col grow" style={S('gap: 2u')}>
        <span className="h3">{it.name}</span>
        {it.sub ? <span className="t13 sec">{it.sub}</span> : null}
        {it.tags?.length ? <span className="wrap" style={S('gap: 4u')}><Tags list={it.tags} /></span> : null}
      </div>
    </div>
  );
}

const busLeg = (t: string) => t.replace(/자가용 (\d+)분/, (_, n: string) => `대중교통 약 ${Number(n) * 2}분`).replace(/ · [\d.]+km$/, ' · 택시 기준 추정');

// v1.2: 구간 이동을 카카오 길찾기로. 응답 전 · 실패 · 키 없음이면 원래 문구(시안 예시 · 추정)
export function liveLeg(it: TItem, next: TItem | undefined, mode: 'car' | 'bus'): string {
  const fallback = mode === 'car' ? it.leg! : busLeg(it.leg!);
  if (!next) return fallback;
  let a, b;
  try { a = place(it.name); b = place(next.name); } catch { return fallback; }
  if (mode === 'car') {
    const r = carRoute(a, b);
    return r ? `자가용 ${r.min}분 · ${kmText(r.km)}${r.toll ? ' · 통행료 ' + won(r.toll) : ''}` : fallback;
  }
  const r = busRoute(a, b);
  if (!r) return fallback;
  if (r.mode === 'walk') return `도보 ${r.min}분 · ${kmText(r.km)}`;
  return `대중교통 ${r.min}분 · ${won(r.fare)}${r.transfers ? ' · 환승 ' + r.transfers + '번' : ''}`;
}

export function GroupPlan() {
  const nav = useNav();
  const { s, d } = useStore();
  const plan = useGroupPlan();
  const day = (s.groupDay + 1) as 1 | 2;
  const route = useRoute(day, true);
  useLive();
  // v1.1: 시안 타임라인에서 고른 안에 없는 장소는 뺌 (시각 · 이동은 시안의 예시 값)
  const inPlan = new Set([...plan.n1, ...plan.n2]);
  const placeIn = (name: string) => name.split(' · ').find((p) => [...N1, ...N2_ALL].includes(p));
  const fitPlan = (tl: TItem[]) => tl.filter((it) => { const p = placeIn(it.name); return !p || inPlan.has(p); }).map((it, i) => ({ ...it, n: String(i + 1) }));
  // 편집(19)에서 바꾼 뒤에는 1일차를 편집한 목록으로
  const tl1: TItem[] = s.edit === EDIT0 ? fitPlan(TL1) : s.edit.map((r, i, a) => {
    const nx = a[i + 1];
    const w = breakHit(r);
    return {
      n: String(i + 1), time: hm(r.time), name: r.name, sub: w || `머묾 ${dur(r.stay)}`,
      tags: [...(r.isNew ? [['새로 넣음', 'b'] as [string, string]] : []), ...(w ? [['확인 필요', 'w'] as [string, string]] : [])],
      leg: nx ? `자가용 ${legMin(r.name, nx.name)}분 · ${(km(place(r.name), place(nx.name)) * 1.3).toFixed(1)}km` : undefined,
    };
  });
  const tl = day === 1 ? tl1 : fitPlan(TL2);
  const days = ['12.31 (목)', '1.1 (금)'] as const;
  return (
    <Ph>
      <Bar title="여행현황" onBack={nav.back} right={<button type="button" className="ib" aria-label="편집" onClick={() => nav.go('s19')}><Ic n="edit" s={22} /></button>} />
      <MapView style={{ aspectRatio: '567 / 320', flex: 'none' }} fit={route.fit} fitKey={route.key} pad={{ top: 40, bottom: 20, left: 30, right: 30 }}
        markers={route.markers} lines={route.lines} label={{ right: 8, top: 8 }}>
        <Legend />
      </MapView>
      <main className="body" style={S('padding-top: 12u; gap: 10u')}>
        <div className="flat row" style={{ alignItems: 'flex-start', background: '#E0F4F0' }}>
          <span style={{ display: 'flex', flex: 'none', color: '#0A7F73' }}><Ic n="users" s={20} w={1.8} /></span>
          <div className="col grow" style={S('gap: 1u')}>
            <span className="row" style={S('gap: 6u')}><span className="b6">공동 계획</span><Tag k="b">{plan.order} · {plan.name}</Tag></span>
            <span className="t13 sec">주용 님이 이 동선으로 계획했어요. 누구나 고칠 수 있어요.</span>
            <span className="t13">이동요금 {plan.st.fare} · 1인 예상 {plan.st.per}</span>
          </div>
        </div>
        <Seg items={days} on={days[Math.min(s.groupDay, 1) as 0 | 1]} onPick={(v) => d({ t: 'set', v: { groupDay: v === days[0] ? 0 : 1 } })} />
        <div className="row" style={S('gap: 8u')}>
          <button type="button" className={'chip' + (s.mode === 'car' ? ' on' : '')} aria-pressed={s.mode === 'car'} style={s.mode === 'car' ? undefined : S('background: #F1F3F5; box-shadow: none')}
            onClick={() => d({ t: 'set', v: { mode: 'car' } })}><Ic n="car" s={16} w={1.8} />자가용·렌터카</button>
          <button type="button" className={'chip' + (s.mode === 'bus' ? ' on' : '')} aria-pressed={s.mode === 'bus'} style={s.mode === 'bus' ? undefined : S('background: #F1F3F5; box-shadow: none')}
            onClick={() => d({ t: 'set', v: { mode: 'bus' } })}><Ic n="bus" s={16} w={1.8} />대중교통</button>
        </div>
        <Weather />
        <div className="col" style={S('gap: 4u')}>
          {tl.map((it, i) => (
            <div key={it.n + it.name}>
              <TRow it={it} day={day} />
              {it.leg ? (
                <div className="leg" style={S('padding-left: 132u')}>
                  <Ic n={s.mode === 'car' ? 'car' : 'bus'} s={14} w={1.8} />{liveLeg(it, tl[i + 1], s.mode === 'car' ? 'car' : 'bus')}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </main>
      <Foot>
        <Btn k="s" icon="edit" onClick={() => nav.go('s19')}>편집</Btn>
        <Btn k="g" onClick={() => nav.go('s13')}>AI 동선 다시 만들기</Btn>
      </Foot>
    </Ph>
  );
}

export function Survey() {
  const nav = useNav();
  const [stars, setStars] = useState(4);
  const [text, setText] = useState('');
  const [sent, setSent] = useState(false);
  const send = () => {
    try {
      const k = 'atoa-survey';
      const prev = JSON.parse(localStorage.getItem(k) || '[]');
      localStorage.setItem(k, JSON.stringify([...prev, { stars, text, at: new Date().toISOString() }]));
    } catch {
      /* 저장소를 못 쓰는 곳 */
    }
    setSent(true);
  };
  return (
    <Ph>
      <Bar title="한 줄 설문" onBack={nav.back} />
      {sent ? (
        <main className="body fadein" style={S('gap: 14u; padding-top: 40u; align-items: center; text-align: center')}>
          <span className="circ tint" style={S('width: 72u; height: 72u')}><Ic n="check" s={34} w={2.6} /></span>
          <h2 className="h2">고마워요!</h2>
          <span className="sec">별점 {stars}개{text ? '와 의견을' : '를'} 받았어요.</span>
          <span className="t13 sec">시연 화면이라 이 기기에만 저장했어요.</span>
        </main>
      ) : (
        <main className="body" style={S('gap: 18u; padding-top: 12u')}>
          <h2 className="h2">AtoA를 써 보니<br />어떠셨나요?</h2>
          <div className="row" style={S('gap: 6u; justify-content: center')}>
            {[1, 2, 3, 4, 5].map((i) => {
              const on = i <= stars;
              return (
                <button key={i} type="button" className="ib" aria-label={`별점 ${i}`} aria-pressed={on} style={{ ...S('width: 52u; height: 52u'), color: on ? '#C27C00' : '#B6C0CA' }} onClick={() => setStars(i)}>
                  <Ic n="star" s={36} w={1.6} fill={on} />
                </button>
              );
            })}
          </div>
          <div className="col" style={S('gap: 6u')}>
            <label className="b6" htmlFor="op">한 줄 의견 (선택)</label>
            <textarea id="op" maxLength={200} value={text} onChange={(e) => setText(e.target.value)} placeholder="좋았던 점이나 아쉬운 점을 적어 주세요"
              style={S('height: 120u; border: 0; border-radius: 14u; background: #F4F5F7; padding: 12u 14u; font-size: 16u; line-height: 22u; color: #0E1C2B; resize: none')} />
            <span className="t12 sec" style={{ alignSelf: 'flex-end' }}>{text.length} / 200</span>
          </div>
          <div className="flat row t13" style={S('align-items: flex-start; gap: 8u')}>
            <Ic n="lock" s={18} w={1.8} />
            <span>연락처는 받지 않아요. 별점과 의견만 저장해요. 인터넷이 끊겨 있으면 기기에 보관했다가 연결되면 보내요.</span>
          </div>
        </main>
      )}
      <Foot>
        <Btn k="g" onClick={() => nav.home()}>처음 화면으로</Btn>
        {sent ? null : <Btn k="p" onClick={send}>보내기</Btn>}
      </Foot>
    </Ph>
  );
}
