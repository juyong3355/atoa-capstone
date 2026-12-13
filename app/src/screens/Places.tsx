// AtoA 시연 데모 · 07 장소 목록 · 08 장소 정보 · 09 사진 원본 보기 · 261129 v2.1 (v2.1: 07을 실제 데이터에서 만듦 — 취향 묶음 · 모든 장소(권역 · 분류 · 찾기) · 20곳씩 더 보기, 08에 운영시간 · 쉬는 날 · 요금 · 전화 · 주차 · 주소 · 소개 · 출처, 09에 원본 사진 링크. 사진 있는 곳만. v2.0: 디자인 기준 판 — 07을 두 칸 사진 카드로 · 사진 위 추가 · 위쪽 '채팅방' 버튼 · 아래 버튼 줄을 뺌, v0.3: 07 위쪽 취향 칩, 시안 v4.0 · v0.6: 맛집 고르기는 옆으로 바꾸기, 시안 v4.3)
import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useNav } from '../nav';
import { PHOTOS, BUILTIN_KEYS, type PhotoKey } from '../data/photos';
import { HOTEL, km, place, PLACES, TRIP, TRIPS, tripPlaces, type Place } from '../data/places';
import { useDetail } from '../data/detail';
import { TASTES } from './Taste';
import { Bar, bg, Btn, Chips, Foot, Heart, Ic, Ph, photoOf, S, Sq, Tags } from '../ui/kit';
import { iLike, isPicked, likers, pickedActs, useStore } from '../state/store';
import { SumBar } from './RoomKit';
import { flow } from '../state/flow';
import type { IconName } from '../ui/iconData';

// 시안 hero(): 화면 맨 위까지 올라간 사진 띠. 뒤로 버튼은 사진 위의 유리 타원
export function Hero({ photo, cap, title, onBack, right }: { photo: PhotoKey; cap: ReactNode; title: string; onBack: () => void; right?: ReactNode }) {
  return (
    <header className="hero fb top" style={bg(photo)}>
      <span className="dim" />
      <button type="button" className="gl" aria-label="뒤로" onClick={onBack}>
        <Ic n="back" s={22} /><span>{title}</span>
      </button>
      {right}
      <span className="cap">{cap}</span>
    </header>
  );
}

export interface PRow { name: string; sub: string; tags?: [string, string?][]; note?: string }

// 시안 pcard(): 사진(→09) · 이름(→08) · 추가 · 하트 (v2.0부터는 맛집 지도의 아래 목록에서 씀)
export function PCard({ r, onOpen }: { r: PRow; onOpen?: () => void }) {
  const nav = useNav();
  const { s, d } = useStore();
  const picked = isPicked(s, r.name);
  const open = onOpen || (() => nav.go('s08', { name: r.name }));
  return (
    <div className="card row" style={{ alignItems: 'flex-start' }}>
      <a onClick={() => nav.go('s09', { name: r.name })} aria-label={`${r.name} 사진 크게 보기`}><Sq size={64} name={r.name} /></a>
      <a className="col grow" onClick={open} style={S('color: inherit; gap: 3u')}>
        <span className="h3">{r.name}</span>
        <span className="t13 sec">{r.sub}</span>
        {r.note ? <span className="t13">{r.note}</span> : null}
        {r.tags?.length ? <span className="wrap" style={S('gap: 4u')}><Tags list={r.tags} /></span> : null}
      </a>
      <div className="col" style={S('align-items: flex-end; gap: 2u; flex: none')}>
        {picked ? (
          <button type="button" className="btn s m" onClick={() => d({ t: 'unpick', name: r.name })}><Ic n="check" s={16} w={2.6} />추가</button>
        ) : (
          <button type="button" className="btn p m" onClick={() => d({ t: 'pick', name: r.name })}>추가</button>
        )}
        <Heart on={iLike(s, r.name)} n={likers(s, r.name).length} onClick={() => d({ t: 'like', name: r.name })} />
      </div>
    </div>
  );
}

// v1.3: 사진이 없을 때의 자리 (v2.1에서는 사진 있는 곳만 실어 시나리오 숙소 같은 예외에만 쓰임)
export const PHOTO_FB: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none', borderRadius: 0 };

// 두 칸 사진 카드 묶음 (07 · 10이 같은 틀)
export const GRID2: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 'calc(var(--u)*18px) calc(var(--u)*12px)' };

/** 20곳씩 그리고 '더 보기'로 20곳씩 더 (v1.3 명세 6.3 나눠 불러오기. 두 칸 카드라 20곳 = 10줄) */
export function More<T>({ items, render, step = 20, grid = false }: { items: T[]; render: (x: T) => ReactNode; step?: number; grid?: boolean }) {
  const [n, setN] = useState(step);
  const shown = items.slice(0, n).map(render);
  return (
    <>
      {grid ? <div className="g2m" style={GRID2}>{shown}</div> : shown}
      {items.length > n ? (
        <button type="button" className="btn s" style={{ flex: 'none' }} onClick={() => setN(n + step)}>더 보기 · {items.length - n}곳 남음</button>
      ) : null}
    </>
  );
}

// 손으로 다듬은 줄 (시나리오 장소의 안내 글 · 꼬리표). 데이터에서 만든 줄보다 이 값이 이김
const CURATED: Record<string, PRow> = Object.fromEntries([
  { name: '정동진 해변', sub: '정동진 · 숙소와 같은 권역', tags: [['1.1 해맞이 통제 확인 필요', 'w']] },
  { name: '탑스텐 호텔 루프탑 가든', sub: '금진 · 숙소 6층', tags: [['웹 확인']], note: '투숙객은 루프탑 가든에서 일출을 볼 수 있어요' },
  { name: '강문해변 솟대다리', sub: '경포·강문·초당', tags: [['확인 필요', 'w']] },
  { name: '경포해변', sub: '경포·강문·초당', tags: [['확인 필요', 'w']] },
  { name: '금진온천', sub: '금진 · 탑스텐 호텔 1층', tags: [['웹 확인'], ['12.31·1.1 운영 확인 필요', 'w']], note: '07:00–20:00 · 실내탕, 노천탕' },
  { name: '스카이베이 경포 사우나', sub: '경포·강문·초당', tags: [['확인 필요', 'w']] },
].map((r) => [r.name, r as PRow]));
// 묶음 맨 앞에 두는 곳 (시안 07의 순서)
const LEAD: Record<string, string[]> = { sunrise: ['정동진 해변', '탑스텐 호텔 루프탑 가든', '강문해변 솟대다리', '경포해변'], spa: ['금진온천', '스카이베이 경포 사우나'] };

export const rowOf = (p: Place): PRow => CURATED[p.name] || {
  name: p.name,
  sub: `${p.cat || ''} · ${p.area}`,
  tags: p.tags || (p.grade ? [[p.grade, p.grade === '확인 필요' ? 'w' : undefined]] : [['확인 필요', 'w']]),
  note: [p.hours, p.fee].filter(Boolean).join(' · ') || undefined,
};

// 칩 아이콘과 색: 06 세부 카드의 취향 링 색과 같게 (시안 v4.0)
const CHIP_ICON: Record<string, [IconName, string]> = { sunrise: ['sun', '#D2640F'], spa: ['spa', '#0B8F6A'] };
const ALL = '__all';

function TasteChips({ keys, label, count, on, onPick, allN }: { keys: string[]; label: (k: string) => string; count: (k: string) => number; on: string; onPick: (k: string) => void; allN: number }) {
  const chip = (k: string, text: string, n: number) => {
    const sel = on === k;
    const icon = CHIP_ICON[k];
    return (
      <button key={k} type="button" className={'chip' + (sel ? ' on' : '')} aria-pressed={sel} onClick={() => onPick(k)}>
        {icon ? <Ic n={icon[0]} s={16} style={sel ? undefined : { color: icon[1] }} /> : null}
        {text}
        <span style={{ fontWeight: 600, ...(sel ? { opacity: 0.85 } : { color: '#4F5E6F' }) }}>{n}</span>
      </button>
    );
  };
  return (
    <div className="row hsc" role="group" aria-label="취향으로 나눠 보기" style={S('gap: 8u; padding: 12u 16u 9u; margin-bottom: -5u; flex: none')}>
      {keys.length > 1 ? chip('all', '전체', keys.reduce((n, k) => n + count(k), 0)) : null}
      {keys.map((k) => chip(k, label(k), count(k)))}
      {chip(ALL, '모든 장소', allN)}
    </div>
  );
}

function GHead({ t, n, order = '숙소에서 가까운 순' }: { t: string; n: number; order?: string }) {
  return (
    <div className="row" style={{ justifyContent: 'space-between' }}>
      <h2 className="h3">{t} <span className="sec" style={{ fontWeight: 500 }}>{n}</span></h2>
      <span className="t13 sec">{order}</span>
    </div>
  );
}

// v1.3: '모든 장소' — 권역 · 분류 고르기와 찾기 (v2.1: 두 칸 사진 카드로)
function AllPlaces({ list, order, areas }: { list: Place[]; order: (xs: Place[]) => Place[]; areas: string[] }) {
  const [area, setArea] = useState('전체');
  const [cat, setCat] = useState('전체');
  const [q, setQ] = useState('');
  const inArea = list.filter((p) => area === '전체' || p.area === area);
  const cats = ['전체', ...[...new Set(inArea.map((p) => p.cat || '기타'))].sort((a, b) => inArea.filter((p) => p.cat === b).length - inArea.filter((p) => p.cat === a).length)];
  const t = q.trim();
  const shown = order(inArea.filter((p) => (cat === '전체' || p.cat === cat) && (!t || [p.name, p.cat, p.area].some((x) => x?.includes(t)))));
  return (
    <section className="col" style={S('gap: 12u')}>
      <label className="row" style={S('height: 44u; border-radius: 999px; background: #FFFFFF; padding: 0 14u; gap: 6u; box-shadow: inset 0 0 0 1u #E1E6EB; flex: none')}>
        <Ic n="search" s={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="장소 이름 · 분류" aria-label="장소 찾기"
          style={S('flex: 1; min-width: 0; border: 0; background: transparent; font-size: 16u; outline: none; color: #0E1C2B')} />
      </label>
      <Chips items={['전체', ...areas.filter((a) => list.some((p) => p.area === a))]} on={area} onPick={(v) => { setArea(v); setCat('전체'); }} />
      <Chips items={cats.slice(0, 14)} on={cat} onPick={setCat} />
      <GHead t={area === '전체' ? '모든 장소' : area} n={shown.length} />
      {shown.length ? <More key={area + cat + t} grid items={shown} render={(p) => <ActCard key={p.name} r={rowOf(p)} />} /> : <div className="flat t13 sec">이 조건에 맞는 장소가 없어요.</div>}
    </section>
  );
}

// v2.0: 두 칸 사진 카드 — 사진(→08) 위에 추가 버튼, 아래에 이름 · 하트 · 위치 · 표시 하나
function ActCard({ r }: { r: PRow }) {
  const nav = useNav();
  const { s, d } = useStore();
  const picked = isPicked(s, r.name);
  const open = () => nav.go('s08', { name: r.name });
  const tags = (r.tags || []).filter(([t]) => t !== '고른 곳');
  return (
    <div className="col" style={S('gap: 4u; min-width: 0')}>
      <div onClick={open} role="img" aria-label={`${r.name} 사진`}
        style={{ ...bg(photoOf(r.name) || 'hero'), position: 'relative', display: 'block', aspectRatio: '16 / 10', borderRadius: 'calc(var(--u)*12px)', backgroundSize: 'cover', backgroundPosition: 'center', cursor: 'pointer' }}>
        <button type="button" aria-label={picked ? `${r.name} 추가 취소` : `${r.name} 여행에 추가`}
          onClick={(e) => { e.stopPropagation(); d({ t: picked ? 'unpick' : 'pick', name: r.name }); }}
          style={{ ...S('position: absolute; right: 6u; bottom: 6u; height: 30u; padding: 0 10u 0 8u; border-radius: 999px; font-size: 12u; font-weight: 700; gap: 3u; display: flex; align-items: center; border: 0; box-shadow: 0 1px 4px rgba(14,28,43,.25)'), background: picked ? '#1470B8' : 'rgba(255,255,255,.96)', color: picked ? '#FFFFFF' : '#1470B8' }}>
          <Ic n={picked ? 'check' : 'plus'} s={13} w={2.8} />추가
        </button>
      </div>
      <div className="row" style={S('gap: 2u; align-items: flex-start; padding-top: 4u')}>
        <a onClick={open} style={{ ...S('font-size: 15u; font-weight: 700; line-height: 20u; color: #0E1C2B; flex: 1; min-width: 0'), display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{r.name}</a>
        <span style={S('margin: -10u -8u -10u 0; flex: none')}>
          <Heart on={iLike(s, r.name)} n={likers(s, r.name).length} onClick={() => d({ t: 'like', name: r.name })} />
        </span>
      </div>
      <span className="t13 sec el">{r.sub}</span>
      {tags.length ? <span className="wrap" style={S('gap: 4u')}><Tags list={tags.slice(0, 1)} /></span> : null}
    </div>
  );
}

// v2.5: 강릉이 아닌 데이터의 여행방(커뮤니티 코스로 시작한 봉화·영양·청송 방)은 군별 목록만
function PlacesOther() {
  const nav = useNav();
  const { s } = useStore();
  const t = TRIPS[s.trip];
  const list = tripPlaces(s.trip).filter((p) => p.kind !== 'food' && p.kind !== 'bed');
  const areas = ['전체', ...t.areas] as const;
  const [area, setArea] = useState<string>('전체');
  const shown = list.filter((p) => area === '전체' || p.sgg === area || p.area === area);
  return (
    <Ph>
      <Hero photo={t.placeHero[0]} cap={<>{t.placeHero[1]}<br />{t.placeHero[2]}</>} title="장소" onBack={nav.back} />
      <main className="body" style={S('gap: 12u; padding-top: 12u')}>
        <span className="t13 sec">{t.where} 가볼 곳 {list.length}곳 · 관광공사 사진이 있는 곳만</span>
        <Chips items={areas} on={area} onPick={setArea} />
        {shown.length ? <More grid items={shown} render={(p) => <ActCard key={p.name} r={rowOf(p)} />} /> : <span className="t13 sec">이 지역은 아직 실은 곳이 없어요</span>}
        <span style={S('height: 76u; flex: none')} aria-hidden />
      </main>
      <ActsBar />
    </Ph>
  );
}

// 12/01 대표: '+ 추가'를 누르면 아래 요약 줄 (내가 추가한 액티비티 수 · 확인 → 채팅방)
function ActsBar() {
  const nav = useNav();
  const { s } = useStore();
  const mine = pickedActs(s).filter(([, w]) => w === '주용').map(([n]) => n);
  return <SumBar label="액티비티" count={mine.length} thumbs={mine.map((n) => <Sq key={n} size={40} name={n} />)} onOk={() => { flow.visitedActs = 1; nav.toRoom(); }} />;
}
export function Places() {
  const { s: s0 } = useStore();
  return TRIPS[s0.trip]?.data === 'gangneung' ? <PlacesG /> : <PlacesOther />;
}
function PlacesG() {
  const nav = useNav();
  const { s } = useStore();
  // v2.1: 장소는 실제 데이터에서. 맛집(먹거리)은 맛집 도구가 맡음 — 단, 커피·카페 취향은 카페를 보여 줌. 숙소 자체는 뺌
  const pool = useMemo(() => tripPlaces('gangneung').filter((p) => p.kind !== 'bed' || p.name === '탑스텐 호텔 루프탑 가든'), []);
  const acts = useMemo(() => pool.filter((p) => p.kind !== 'food'), [pool]);
  const inTaste = (k: string) => {
    const lead = LEAD[k] || [];
    const hit = pool.filter((p) => p.tastes?.includes(k) && (p.kind !== 'food' || k === 'cafe'));
    return [...lead.map((n) => PLACES[n]).filter(Boolean), ...hit.filter((p) => !lead.includes(p.name))];
  };
  let keys = s.tastes.filter((k) => inTaste(k).length);
  if (!keys.length) keys = ['sunrise', 'spa'];
  // 위쪽 칩: 전체 + 고른 취향 + 모든 장소
  const [on, setOn] = useState('all');
  const main = useRef<HTMLElement>(null);
  const shown = on === 'all' || !keys.includes(on) ? keys : [on];
  const pick = (k: string) => {
    setOn(k);
    main.current?.scrollTo({ top: 0 });
  };
  // 손으로 둔 앞 순서(LEAD) → 숙소에서 가까운 순 (v2.0: 담아도 자리가 바뀌지 않게, 추가한 곳을 맨 위로 올리지 않음)
  const order = (xs: Place[], lead: string[] = []) => {
    const li = (p: Place) => (lead.includes(p.name) ? lead.indexOf(p.name) : lead.length);
    return [...xs].sort((a, b) => li(a) - li(b) || km(a, HOTEL) - km(b, HOTEL));
  };
  const label = (k: string) => TASTES.find((t) => t[0] === k)?.[1] || k;
  return (
    <Ph soft>
      <Hero photo="hero" cap={<>솔숲과 바다,<br />커피 향의 강릉</>} title="장소" onBack={nav.back}
        right={(
          <button type="button" className="gl" aria-label="채팅방으로" style={S('position: absolute; top: 0; right: 12u; margin: 6u 0 0')}
            onClick={() => { flow.visitedActs = 1; nav.toRoom(); }}>
            <Ic n="chat" s={20} /><span>채팅방</span>
          </button>
        )} />
      <TasteChips keys={keys} label={label} count={(k) => inTaste(k).length} on={on === 'all' && keys.length === 1 ? keys[0] : on} onPick={pick} allN={acts.length} />
      <main ref={main} className="body" style={S('padding-top: 8u')}>
        {on === ALL ? <AllPlaces list={acts} order={(xs) => order(xs)} areas={TRIP.areas} /> : shown.map((k) => {
          const rows = order(inTaste(k), LEAD[k]);
          return (
            <section key={k} className="col" style={S('gap: 12u')}>
              <GHead t={label(k)} n={rows.length} />
              <More grid items={rows} render={(p) => <ActCard key={p.name} r={rowOf(p)} />} />
            </section>
          );
        })}
        <span style={S('height: 76u; flex: none')} aria-hidden />
      </main>
      <ActsBar />
    </Ph>
  );
}

function IRow({ label, value, tags }: { label: string; value: ReactNode; tags: [string, string?][] }) {
  return (
    <>
      <div className="row" style={S('align-items: flex-start; padding: 8u 0; gap: 12u')}>
        <span className="sec t13" style={S('width: 84u; flex: none')}>{label}</span>
        <span className="col grow" style={S('gap: 4u')}><span>{value}</span><span className="wrap" style={S('gap: 4u')}><Tags list={tags} /></span></span>
      </div>
      <div className="dv" />
    </>
  );
}
export { IRow };

const INFO: Record<string, { sub: string; rows: [string, string, [string, string?][]][] }> = {
  금진온천: {
    sub: '금진 · 탑스텐 호텔 1층 · 숙소와 같은 곳',
    rows: [
      ['운영 시간', '07:00–20:00 · 실내탕, 노천탕', [['웹 확인 · 2026.11.19']]],
      ['12.31 · 1.1', '확인이 필요해요', [['확인 필요', 'w']]],
      ['요금', '가격 확인 필요', [['확인 필요', 'w']]],
      ['전화 · 분류', '카카오맵에서 지금 불러와요', [['실시간']]],
    ],
  },
};

// v1.3: 카카오맵 검색 앞말은 여행지에 맞게 (강릉 · BYC는 군 이름)
export const kakaoUrl = (name: string) => {
  const pre = '강릉 ';
  try {
    name = place(name).name.replace(/ \([^)]*\)$/, '');
  } catch { /* 장소 목록에 없는 이름은 그대로 */ }
  return 'https://map.kakao.com/?q=' + encodeURIComponent(pre + name);
};

const needT: [string, string?][] = [['확인 필요', 'w']];

export function PlaceInfo({ name }: { name: string }) {
  const nav = useNav();
  const { s, d } = useStore();
  const p = place(name);
  const det = useDetail(name);
  const trip = TRIPS[p.trip];
  const ph = photoOf(name);
  const g: [string, string?][] = p.grade ? [[p.grade, p.grade === '확인 필요' ? 'w' : undefined]] : needT;
  const info = INFO[name] || {
    sub: p.cat ? `${p.cat} · ${p.area}` : p.area,
    rows: [
      ['운영 시간', p.hours || '확인이 필요해요', p.hours ? g : needT],
      ...(p.rest ? [['쉬는 날', p.rest, g] as [string, string, [string, string?][]]] : []),
      [trip.dates, '확인이 필요해요', needT],
      ...(p.fee ? [['요금', p.fee, g] as [string, string, [string, string?][]]] : []),
      ...(det?.tel ? [['전화', det.tel, g] as [string, string, [string, string?][]]] : []),
      ...(det?.parking ? [['주차', det.parking, g] as [string, string, [string, string?][]]] : []),
      ...(det?.addr ? [['주소', det.addr, g] as [string, string, [string, string?][]]] : []),
    ],
  };
  const picked = isPicked(s, name);
  const more = det?.more || [];
  return (
    <Ph>
      <Bar title="장소 정보" onBack={nav.back} right={<Heart on={iLike(s, name)} n={likers(s, name).length} onClick={() => d({ t: 'like', name })} />} />
      {ph ? (
        <a onClick={() => nav.go('s09', { name })} className="flat" aria-label={`${name}의 사진. 크게 보기`}
          style={{ ...bg(ph), aspectRatio: `${PHOTOS[ph].w} / ${PHOTOS[ph].h}`, display: 'block', backgroundSize: 'cover', backgroundPosition: 'center', borderRadius: 0, flex: 'none', maxHeight: '38%' }} />
      ) : (
        <div className={'k-' + p.kind} style={{ ...PHOTO_FB, height: 'calc(var(--u)*96px)', flexDirection: 'column', gap: 'calc(var(--u)*4px)' }}>
          <Ic n="pin" s={30} w={1.6} /><span className="t12">관광공사 사진이 없어요 · 카카오맵에서 볼 수 있어요</span>
        </div>
      )}
      <main className="body" style={S('padding-top: 14u; gap: 6u')}>
        <div className="col" style={S('gap: 2u')}><h2 className="h2">{name}</h2><span className="sec">{info.sub}</span></div>
        <div className="col" style={{ gap: 0 }}>{info.rows.filter(([, v]) => !/확인이 필요해요|확인 필요/.test(v)).map(([l, v, t]) => <IRow key={l} label={l} value={v} tags={t} />)}</div>
        {det?.ov ? <span className="t13" style={S('padding-top: 6u')}>{det.ov}</span> : null}
        {/* v2.5 시연판: 수집 메모(det.note — 확인 필요 등)는 화면에 내지 않음 */}
        {more.length ? (
          <span className="t13 row" style={S('gap: 8u; flex-wrap: wrap')}>
            <span className="sec">추가 사진 {more.length}장</span>
            {more.map((u, i) => <a key={u} href={u} target="_blank" rel="noreferrer">사진 {i + 1}</a>)}
          </span>
        ) : null}
        {det?.src ? <span className="t12 sec">출처 · {det.src}</span> : null}
        {ph ? <a className="t13" onClick={() => nav.go('s09', { name })}>사진 출처와 이용 조건 보기</a> : null}
      </main>
      <Foot>
        <a className="btn s" href={kakaoUrl(name)} target="_blank" rel="noreferrer"><Ic n="link" s={18} />카카오맵에서 보기</a>
        {picked ? <Btn k="s" icon="check" onClick={() => d({ t: 'unpick', name })}>추가</Btn> : <Btn k="p" onClick={() => d({ t: 'pick', name })}>추가</Btn>}
      </Foot>
    </Ph>
  );
}

export function PhotoView({ name }: { name: string }) {
  const nav = useNav();
  const ph = photoOf(name) || 'hero';
  const m = PHOTOS[ph];
  const shown = name === '금진온천' || name === '탑스텐 호텔' ? '호텔탑스텐 강릉' : m.title;
  const small = !(ph in BUILTIN_KEYS); // v1.3: 데이터 사진은 폭 360px로 줄인 사본
  return (
    <Ph>
      <div className="dk" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <header className="bar">
          <button type="button" className="ib" aria-label="닫기" style={{ color: '#FFFFFF' }} onClick={nav.back}><Ic n="x" s={24} /></button>
          <h1>{name}</h1>
        </header>
        <div style={S('flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 14u; min-height: 0')}>
          <div role="img" aria-label={shown} style={{ ...bg(ph), aspectRatio: `${m.w} / ${m.h}`, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center', maxHeight: '64%' }} />
          <div className="col" style={S('padding: 0 16u; gap: 4u')}>
            <span className="b6">{shown} · 출처 {m.by}</span>
            <span className="t13" style={{ color: '#C9D3DD' }}>{m.licText}</span>
            <span className="t13" style={{ color: '#C9D3DD' }}>
              {m.lic === 'type3' ? '목록과 지도에서는 틀 안에 일부만 보여요. 파일은 원본 비율 그대로예요.' : m.lic === 'cc' ? '가운데를 정사각형으로 잘라 썼어요.' : '목록과 지도에서는 틀에 맞춰 잘라 보여요.'}
              {small ? ' 앱에는 비율을 지킨 채 줄인 사본을 실었어요.' : ''}
            </span>
            {m.url ? <a className="t13 b6" href={m.url} target="_blank" rel="noreferrer" style={{ color: '#FFFFFF', textDecoration: 'underline' }}>원본 사진 보기 (새 창)</a> : null}
          </div>
        </div>
      </div>
    </Ph>
  );
}
