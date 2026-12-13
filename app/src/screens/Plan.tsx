// AtoA 시연 데모 · 12 여행현황 · 13 넣을 곳 · 14 기준 · 15 AI가 짜는 중 · 261129 v2.3 (v2.3: 14를 선택안 1~3 가중치 슬라이더로, v0.5: 13 X 닫기, 14 이전 + X, 시안 v4.2)
import { useEffect, useState } from 'react';
import { useToast } from '../App';
import { useNav } from '../nav';
import { TRIP_DATES, weightStats } from '../data/plans';
import { HOTEL } from '../data/places';
import { midWeather, useLive, weather } from '../api/live';
import type { IconName } from '../ui/iconData';
import { Av, AvStack, Bar, Btn, Foot, Heart, Ic, Ph, S, Seg, Sq, Sqf, Tag } from '../ui/kit';
import { iLike, likers, pickedActs, pickedEats, useStore, type Weights } from '../state/store';
import { included } from './planHooks';

const InfoLine = ({ icon, children }: { icon: IconName; children: string }) => (
  <span className="row" style={S('gap: 8u')}><Ic n={icon} s={18} w={1.8} /><span>{children}</span></span>
);
// v1.2: 여행 날짜가 3일 안이면 기상청 단기예보, 4~10일 안이면 중기예보로 여행 날짜의 날씨를 보여 줌.
// 그보다 멀거나 예보를 못 받으면 원래 문구. 위치는 숙소 기준
const kstToday = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const tripDays = () => { const out: string[] = []; for (let d = TRIP_DATES.start; d <= TRIP_DATES.end; d = new Date(Date.parse(d) + 864e5).toISOString().slice(0, 10)) out.push(d); return out; };
const md = (iso: string) => `${Number(iso.slice(5, 7))}.${Number(iso.slice(8))}`;
export function Weather() {
  useLive();
  const lead = daysBetween(kstToday(), TRIP_DATES.start);
  const fallback = <div className="row t13 sec" style={S('gap: 6u')}><Ic n="sun" s={16} w={1.8} />날씨는 여행 10일 전부터 알려 드려요</div>;
  if (lead > 10 || daysBetween(kstToday(), TRIP_DATES.end) < 0) return fallback;
  const short = lead <= 3 ? weather(HOTEL) : undefined;
  const mid = midWeather(HOTEL);
  const parts: { d: string; sky: string; pop: number }[] = [];
  for (const d of tripDays()) {
    const ymd = d.replace(/-/g, '');
    const hrs = short?.hours.filter((x) => x.date === ymd && x.h >= 9 && x.h <= 18) || [];
    if (hrs.length) {
      const pop = Math.max(...hrs.map((x) => x.pop));
      const wet = hrs.find((x) => x.sky === '비' || x.sky === '눈');
      parts.push({ d, sky: wet ? wet.sky : hrs[Math.floor(hrs.length / 2)].sky, pop });
      continue;
    }
    const m = mid?.days.find((x) => x.date === d);
    const half = m && (m.pm || m.am || m.day);
    if (half && half.pop != null) parts.push({ d, sky: half.sky || '', pop: half.pop });
  }
  if (!parts.length) return fallback;
  const rain = parts.some((p) => /비|눈|소나기/.test(p.sky) || p.pop >= 60);
  return (
    <div className="row t13 sec" style={S('gap: 6u; flex-wrap: wrap')}>
      <Ic n={rain ? 'rain' : /맑/.test(parts[0].sky) ? 'sun' : 'cloud'} s={16} w={1.8} />
      {parts.map((p) => `${md(p.d)} ${p.sky} ${p.pop}%`).join(' · ')}
      <span className="t12">기상청 {short && lead <= 3 ? short.issued : mid?.issued}</span>
    </div>
  );
}

function Tile({ name }: { name: string }) {
  const { s, d } = useStore();
  const L = likers(s, name);
  return (
    <span className="tile">
      <Sqf name={name} />
      <span className="nm el" style={S('font-size: 12.5u; line-height: 17u')}>{name}</span>
      <span className="row" style={S('justify-content: space-between; gap: 4u')}>
        <span className="row" style={S('gap: 5u')}><AvStack names={L} /><span className="t13 b6">{L.length}</span></span>
        <Heart variant="e" on={iLike(s, name)} onClick={() => d({ t: 'like', name })} />
      </span>
    </span>
  );
}

export function Status() {
  const nav = useNav();
  const { s } = useStore();
  const [tab, setTab] = useState<'do' | 'eat'>('do');
  const acts = pickedActs(s);
  const eats = pickedEats(s);
  const items = [`하고 싶은 것 ${acts.length}`, `가고 싶은 맛집 ${eats.length}`];
  const list = tab === 'do' ? acts : eats;
  return (
    <Ph>
      <Bar title="여행현황" onBack={nav.back} />
      <main className="body" style={S('gap: 14u')}>
        <div className="flat col" style={S('gap: 6u')}>
          <InfoLine icon="cal">12.31 (목) – 1.1 (금) · 강원 강릉</InfoLine>
          <InfoLine icon="bed">탑스텐 호텔 (금진) · 주용, 수진, 민수</InfoLine>
        </div>
        <Weather />
        <div className="col" style={S('gap: 12u')}>
          <Seg items={items} on={items[tab === 'do' ? 0 : 1]} onPick={(v) => setTab(v === items[0] ? 'do' : 'eat')}
            render={(v) => { const i = v.lastIndexOf(' '); return <>{v.slice(0, i)}<span style={{ fontWeight: 500 }}>{v.slice(i + 1)}</span></>; }} />
          {list.length ? (
            <div className="g3" style={S('gap: 12u 10u')}>{list.map(([n]) => <Tile key={n} name={n} />)}</div>
          ) : (
            <div className="flat t13 sec">아직 추가한 {tab === 'do' ? '곳이' : '맛집이'} 없어요.</div>
          )}
        </div>
        <span className="t13 sec">추가한 액티비티와 맛집으로 AI가 추천 동선 3개를 만들어 드려요.</span>
      </main>
      <Foot>
        <Btn k="s" onClick={() => nav.go('s19')}>직접 구성하기</Btn>
        <Btn k="p" icon="spark" onClick={() => nav.go('s13')}>AI 동선 만들기</Btn>
      </Foot>
    </Ph>
  );
}

const VOTE_LABEL = ['좋아요', '나쁘지 않아요', '별로예요'];
const OTHERS: Record<string, number> = { '정동진 바다마을횟집': 0, '해마루': 1 };

export function Pick() {
  const nav = useNav();
  const toast = useToast();
  const { s, d } = useStore();
  const acts = pickedActs(s);
  const eats = pickedEats(s);
  const n = included(s).length;
  const pref = (name: string) => {
    if (!(name in OTHERS)) return null;
    const c = [0, 0, 0];
    c[OTHERS[name]]++;
    if (s.vote[name] != null) c[s.vote[name]]++;
    const top = c.indexOf(Math.max(...c));
    return `선호 ${VOTE_LABEL[top]} ${c[top]}`;
  };
  const Row = ({ name, who }: { name: string; who: '주용' | '수진' | '민수' }) => {
    const on = !s.excluded.includes(name);
    const pf = pref(name);
    return (
      <div className="row" style={S('min-height: 46u')}>
        <button type="button" className={'ck' + (on ? ' on' : '')} aria-pressed={on} aria-label={`${name} 넣기`} onClick={() => d({ t: 'exclude', name })}>
          <Ic n="check" s={16} w={3} />
        </button>
        <Sq size={36} name={name} />
        <span className="grow" style={on ? undefined : { color: '#8A96A3' }}>{name}</span>
        {pf ? <Tag>{pf}</Tag> : null}
        <Av who={who} small />
      </div>
    );
  };
  return (
    <Ph soft>
      <Bar title="AI 동선 만들기" lead="x" onBack={nav.closeFlow} />
      <main className="body">
        <div className="col" style={S('gap: 6u')}>
          <h2 className="h2">동선에 넣을 곳을 골라 주세요</h2>
          <span className="t13 sec">추가한 것이 모두 골라져 있어요. 뺄 것만 꺼 주세요.</span>
        </div>
        <div className="card col" style={{ gap: 0 }}>
          <span className="t13 sec b6" style={S('padding: 2u 0 4u')}>액티비티 {acts.length}</span>
          {acts.map(([nm, w]) => <Row key={nm} name={nm} who={w} />)}
          <div className="dv" style={S('margin: 8u 0')} />
          <span className="t13 sec b6" style={S('padding: 2u 0 4u')}>맛집 {eats.length}</span>
          {eats.length ? eats.map(([nm, w]) => <Row key={nm} name={nm} who={w} />) : <span className="t13 sec" style={S('padding: 6u 0')}>아직 추가한 맛집이 없어요</span>}
        </div>
      </main>
      <Foot>
        <Btn k="p" onClick={() => (n >= 2 ? nav.go('s15') : toast('넣을 곳을 2곳 이상 골라 주세요'))}>AI 동선 만들기({n}곳)</Btn>
      </Foot>
    </Ph>
  );
}

// v2.3 (앱 댓글 11/29): 선택안 1~3마다 '이동시간 ↔ 가성비' 가중치를 가로 슬라이더(볼륨 조절처럼)로 정함. 기준 이름 고르기는 없앰
function WeightCard({ i, w, onChange }: { i: number; w: number; onChange: (w: number) => void }) {
  const st = weightStats(w);
  return (
    <div className="card col" style={S('gap: 10u')}>
      <span className="row" style={S('gap: 8u')}>
        <span className="h3">선택안 {i + 1}</span><Tag k="b">{st.label}</Tag>
        <span className="grow" />
        <span className="t13 sec" style={{ fontVariantNumeric: 'tabular-nums' }}>{100 - w} : {w}</span>
      </span>
      <div className="row" style={S('gap: 10u')}>
        <span className="col" style={S('align-items: center; gap: 1u; width: 48u; flex: none')}><Ic n="clock" s={20} w={1.9} /><span className="t12 sec">이동시간</span></span>
        <input type="range" className="vol" min={0} max={100} step={5} value={w} aria-label={`선택안 ${i + 1} 가중치 · 왼쪽 이동시간, 오른쪽 가성비`}
          style={{ ['--p' as string]: `${w}%` }} onChange={(e) => onChange(Number(e.target.value))} />
        <span className="col" style={S('align-items: center; gap: 1u; width: 48u; flex: none')}><Ic n="receipt" s={20} w={1.9} /><span className="t12 sec">가성비</span></span>
      </div>
      <span className="t13 sec">예상 이동 {st.move} · 1인 {st.per}{st.drop.length ? ` · ${st.drop.join(', ')} 빠질 수 있어요` : ''}</span>
    </div>
  );
}

// 12/01 앱 댓글: '무엇을 더 챙길까요?' 단계는 시연에서 뺌 — 장소 고르기에서 바로 생성으로 (기획 보강 후 다시 넣을 예정, 화면은 남겨 둠)
export function Criteria() {
  const nav = useNav();
  const { s, d } = useStore();
  const wts: Weights = s.wts || [50, 20, 80];
  const setW = (i: number, w: number) => d({ t: 'set', v: { wts: wts.map((x, j) => (j === i ? w : x)) as Weights } });
  const modes = ['자가용·렌터카', '대중교통'] as const;
  return (
    <Ph soft>
      <Bar title="AI 동선 만들기" back="이전" onBack={nav.back} onClose={nav.closeFlow} step="2 / 2" />
      <main className="body" style={S('gap: 10u')}>
        <div className="col" style={S('gap: 4u')}>
          <h2 className="h2">무엇을 더 챙길까요?</h2>
          <span className="t13 sec">선택안마다 이동시간과 가성비 중 어디에 더 무게를 둘지 밀어서 정해요. 그대로 3개 안을 만들어 드려요.</span>
        </div>
        {wts.map((w, i) => <WeightCard key={i} i={i} w={w} onChange={(v) => setW(i, v)} />)}
        <div className="card col" style={S('gap: 8u')}>
          <span className="h3">이동수단</span>
          <Seg items={modes} on={modes[s.mode === 'car' ? 0 : 1]} onPick={(v) => d({ t: 'set', v: { mode: v === modes[0] ? 'car' : 'bus' } })}
            render={(v) => <><Ic n={v === modes[0] ? 'car' : 'bus'} s={18} w={1.8} />{v}</>} />
          <span className="t12 sec">대중교통은 정한 동선의 구간만 실시간으로 조회해요. 안 되면 택시 기준 추정으로 보여 줘요.</span>
        </div>
      </main>
      <Foot><Btn k="p" icon="spark" onClick={() => nav.go('s15')}>추천안 3개 만들기</Btn></Foot>
    </Ph>
  );
}

const STEPS: [IconName, string][] = [['check', '영업시간과 브레이크타임 확인'], ['check', '장소 사이 이동 시간 계산'], ['clock', '점심·저녁 시간대 맞추기'], ['spark', '추천안 3개 만들기']];
// 12/01 대표: 담은 장소 사진(작아서 흐림) 대신 대표가 고른 여행 분위기 사진 6장 (photo/load, 1400px). 장소 이름은 보이지 않음
// 12/01 대표: 사진마다 비율이 달라 넘어갈 때 늘어나 보임 → 6장 모두 같은 9:20 세로(540×1200, 40~140KB)로 잘라 bg1~6 으로 통일.
// 첫 사진이 늦게 깔림 → 앱을 켤 때 미리 받아 두고(preloadLoadingPhotos), 화면은 겹친 <img> 의 투명도만 바꿔 넘김
const SLIDES = ['bg1', 'bg2', 'bg3', 'bg4', 'bg5', 'bg6'] as const;
const PRE: HTMLImageElement[] = [];
export function preloadLoadingPhotos() {
  if (PRE.length) return;
  SLIDES.forEach((x) => { const im = new Image(); im.decoding = 'async'; im.src = `./photo/load/${x}.jpg`; PRE.push(im); });
}

export function Generating() {
  const nav = useNav();
  const { s } = useStore();
  const [k, setK] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setK((x) => x + 1), 550); // 12/01 팀원 수정본(ps3) 반영: 사진이 0.55초마다 넘어감
    return () => window.clearInterval(t);
  }, []);
  useEffect(() => {
    if (k >= 5) nav.replace('s15b');
  }, [k, nav]);
  const slide = k % SLIDES.length;
  preloadLoadingPhotos();
  return (
    <Ph>
      <div className="slbg" aria-hidden="true" style={{ background: '#0E1C2B', overflow: 'hidden' }}>
        {SLIDES.map((x, i) => (
          <img key={x} src={`./photo/load/${x}.jpg`} alt="" decoding="async" fetchPriority={i === 0 ? 'high' : 'auto'}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center', opacity: i === slide ? 1 : 0, transition: 'opacity .6s ease' }} />
        ))}
        <span className="veil" style={{ background: 'rgba(14,28,43,.6)' }} />
      </div>
      <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', color: '#FFFFFF' }}>
        <header className="bar">
          <button type="button" className="ib" aria-label="닫기" style={{ color: '#FFFFFF' }} onClick={nav.back}><Ic n="x" s={24} /></button>
        </header>
        <main style={S('flex: 1; min-height: 0; display: flex; flex-direction: column; padding: 0 24u')}>
          <div className="col" style={S('gap: 10u; margin-top: 104u')}>
            <span className="row t13" style={S('gap: 6u')}><Ic n="spark" s={16} />12.31–1.1 · 강릉 · {included(s).length}곳</span>
            <h2 style={S('font-size: 32u; line-height: 42u; font-weight: 700; letter-spacing: -0.5px')}>AI가 동선을<br />짜고 있어요</h2>
            <span className="t13">{s.mode === 'car' ? '자가용' : '대중교통'} 기준</span>
          </div>
          <div className="col" style={S('gap: 2u; margin-top: auto')}>
            {STEPS.map(([, t], i) => {
              const done = i < k - 1;
              const now = i === Math.min(3, Math.max(0, k - 1));
              return (
                <div key={t} className="row" style={S('min-height: 30u; gap: 10u')}>
                  <Ic n={done ? 'check' : i === 3 ? 'spark' : 'clock'} s={18} w={2.2} style={{ opacity: done || now ? 1 : 0.55 }} />
                  <span style={{ fontWeight: now && !done ? 700 : 400, opacity: done || now ? 1 : 0.7 }}>{t}</span>
                </div>
              );
            })}
          </div>
          <a className="t13" onClick={() => nav.replace('s15b')} style={S('color: #FFFFFF; text-decoration: underline; margin-top: 18u')}>계산이 끝나면 추천안으로 넘어가요</a>
        </main>
        <div className="row" style={S('justify-content: flex-end; padding: 26u 24u 30u; flex: none')}>
          <span className="row" style={S('gap: 5u')}>
            {SLIDES.map((x, i) => <span key={x} style={{ width: i === slide ? 'calc(var(--u)*18px)' : 'calc(var(--u)*6px)', height: 'calc(var(--u)*6px)', borderRadius: 9, background: i === slide ? '#FFFFFF' : 'rgba(255,255,255,.5)', transition: 'width .3s' }} />)}
          </span>
        </div>
      </div>
    </Ph>
  );
}
