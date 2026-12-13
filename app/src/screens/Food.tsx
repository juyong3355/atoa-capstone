// AtoA 시연 데모 · 10 맛집 (+ ⑧ 10-2 AI 강추 · 10-3 어떻게 골랐나요 · 10-4 일정 근처) · 08-2 맛집 정보 · 261129 v2.1 (v2.1: 맛집을 실제 데이터에서 — 사진 있는 강릉 식당 120곳, 종류 칩은 데이터 분류, 찾기에 대표 음식 빠른 칩, 20곳씩 더 보기, 08-2에 운영시간 · 쉬는 날 · 준비시간 · 메뉴 · 전화 · 주차 · 소개 · 출처. v2.0: 디자인 기준 판 — 탭을 일정 근처 · AI 강추 · 전체로(처음은 일정 근처) · 두 칸 사진 카드 · 위쪽 사진 띠 대신 검색 줄 · 일정 근처는 1.5km 안, v0.6: 지도로 보기는 목록과 바꿔 끼움, 시안 v4.3, v0.9: 10-4 지역 칩 → 일정 칩 두 층, 시안 v4.6)
// ⑧은 검토용 참고안. 10의 탭을 4개(AI 강추 · 전체 · 숙소 근처 · 일정 근처)로 두고 처음 탭은 시안 10과 같은 '숙소 근처'
import { useMemo, useState, type ReactNode } from 'react';
import { useNav } from '../nav';
import { PHOTOS } from '../data/photos';
import { HOTEL, km, moveText, place, TRIPS, tripPlaces, type Place } from '../data/places';
import { hm } from '../data/plans';
import { useDetail } from '../data/detail';
import type { IconName } from '../ui/iconData';
import { Bar, bg, Btn, Chips, Circ, Foot, Heart, Ic, josa, Ph, photoOf, S, Seg, Sq, Tag } from '../ui/kit';
import { clusterAreas } from '../data/areas';
import { iLike, isPicked, likers, pickedActs, pickedEats, useStore, type FoodScope } from '../state/store';
import { SumBar } from './RoomKit';
import { Hero, IRow, kakaoUrl, More, PHOTO_FB, type PRow } from './Places';

// v2.1: 관광공사 사진이 있는 강릉 식당 (데이터에서)
export const RESTAURANTS = tripPlaces('gangneung').filter((p) => p.kind === 'food');
// v2.0: 탭 3개 — 처음은 '일정 근처' ('숙소 근처'는 탭에서 뺌. 저장된 값이 남아 있으면 그 목록은 그대로 보여 줌)
const SEG3: FoodScope[] = ['일정 근처', 'AI 강추', '전체'];
// v1.3: 종류 칩은 데이터 분류 이름 그대로 (관광공사 음식점 분류를 AtoA 분류로)
const CATS = ['전체', '한식', '카페·디저트', '양식', '중식', '일식', '베이커리'] as const;
// v1.3: 찾기를 열면 보이는 대표 음식 빠른 칩 (v2.1: 사진 있는 식당에 결과가 있는 것만)
const QUICK = ['초당순두부', '짬뽕순두부', '장칼국수', '감자옹심이', '커피', '막국수'];

const line2 = (p: Place) => [p.hours, p.menu].filter(Boolean).join(' · ') || undefined;
export const foodRow = (p: Place, sub?: string): PRow => ({ name: p.name, sub: sub || `${p.cat} · ${p.area}`, tags: p.tags, note: line2(p) });

// ⑧ 배지 (참고안의 추천 이유 표시)
const BDG: Record<string, [string, string, IconName]> = {
  group: ['#0F62A3', '#E1EEF8', 'users'], route: ['#0B7A55', '#DFF5EC', 'road'], time: ['#6B3FA0', '#F0E8FA', 'clock'],
  season: ['#0E7490', '#DDF3F8', 'snow'], local: ['#8A5A00', '#FBF0D9', 'star'], diet: ['#B4471B', '#FDEBDD', 'food'],
};
const Bdg = ({ k, children }: { k: string; children: ReactNode }) => (
  <span className="tag" style={{ background: BDG[k][1], color: BDG[k][0], fontWeight: 600 }}><Ic n={BDG[k][2]} s={13} w={2.2} />{children}</span>
);

// v2.1: 실제 식당 3곳 (사진 있는 곳 가운데). 시각 · 메뉴는 관광공사 정보, 거리는 좌표로 셈
const BEST: [string, string, string, [string, string][], string][] = [
  ['고기랑조개랑', '한식', '정동진 · 모래시계공원에서 도보 4분', [['group', '일행 좋아요 3/3'], ['time', '22시까지 · 연중무휴']], '1일차 저녁 · 온천 뒤 숙소에서 차로 약 15분 · 모래시계공원 바로 옆'],
  ['정동진밥집', '한식', '정동진 · 모래시계공원에서 도보 4분', [['local', '생선구이 정식'], ['time', '준비시간 15–16시']], '1일차 점심 · 요트 세일링 뒤 · 15–16시 준비시간만 피하면 돼요'],
  ['정동진 바다마을횟집', '한식', '정동진 · 정동진 해변에서 차로 4분', [['time', '10시에 열어요'], ['route', '돌아가는 길']], '2일차 점심 · 체크아웃 뒤 시내로 올라가는 길 · 모듬회'],
];

function BigCard({ rank, name, cat, line, badges, reason }: { rank: number; name: string; cat: string; line: string; badges: [string, string][]; reason: string }) {
  const nav = useNav();
  const { s, d } = useStore();
  const ph = photoOf(name)!;
  const picked = isPicked(s, name);
  return (
    <div className="card col" style={S('padding: 0; gap: 0; overflow: hidden; flex: none')}>
      <a onClick={() => nav.go('s08b', { name })} role="img" aria-label={`${name} 사진`} style={{ ...bg(ph), display: 'block', height: 'calc(var(--u)*132px)', backgroundSize: 'cover', backgroundPosition: 'center' }} />
      <div className="col" style={S('padding: 8u 12u 12u; gap: 6u')}>
        <div className="row" style={S('gap: 8u')}>
          <span style={S('width: 24u; height: 24u; border-radius: 8u; background: #0E1C2B; color: #FFFFFF; font-size: 13u; font-weight: 700; display: flex; align-items: center; justify-content: center; flex: none')}>{rank}</span>
          <a className="h3" onClick={() => nav.go('s08b', { name })} style={{ color: 'inherit' }}>{name}</a>
          <Tag k="o">{cat}</Tag>
          <span className="grow" />
          <Heart on={iLike(s, name)} n={likers(s, name).length} onClick={() => d({ t: 'like', name })} />
        </div>
        <span className="wrap" style={S('gap: 4u')}>{badges.map(([k, t]) => <Bdg key={t} k={k}>{t}</Bdg>)}</span>
        <span className="t13 row ink" style={S('gap: 4u; align-items: flex-start')}>
          <span style={S('display: flex; flex: none; padding-top: 2u')}><Ic n="spark" s={14} /></span><span>{reason}</span>
        </span>
        <div className="row" style={S('gap: 8u')}>
          <span className="t13 sec grow">{line}</span>
          {picked ? <button type="button" className="btn s m" onClick={() => d({ t: 'unpick', name })}><Ic n="check" s={16} w={2.6} />추가</button>
            : <button type="button" className="btn p m" onClick={() => d({ t: 'pick', name })}>추가</button>}
        </div>
      </div>
    </div>
  );
}

const HOW: [string, string, string][] = [
  ['group', '일행 취향', '취향 고르기와 좋아요에서 3명이 많이 고른 음식'],
  ['route', '우리 동선', '추가한 일정 · 숙소에서 가깝고 끼니 시간에 맞는 곳'],
  ['time', '영업 시간', '12.31 · 1.1에 열고 브레이크타임을 피하는 곳'],
  ['diet', '못 먹는 음식', '일행 모두 먹을 수 있는 메뉴가 있는 곳'],
  ['season', '제철 · 지역 메뉴', '겨울 제철 생선, 초당 순두부처럼 강릉에서 먹는 것'],
  ['local', '공공데이터', '관광공사 음식점 정보 · 백년가게 목록'],
];

function HowSheet({ onClose }: { onClose: () => void }) {
  return (
    <>
      <div className="scrim fadein" onClick={onClose} />
      <section className="sheet slidein" aria-label="AI 강추 기준">
        <span className="grab" />
        <div className="col" style={S('gap: 2u')}>
          <h2 className="h3">AI 강추는 이렇게 골라요</h2>
          <span className="t13 sec">여행방에서 정한 것과 추가한 것을 함께 봐요</span>
        </div>
        {HOW.map(([k, t, dsc]) => (
          <div key={k} className="row" style={S('gap: 12u; align-items: flex-start')}>
            <span style={{ ...S('width: 36u; height: 36u; border-radius: 10u; display: flex; align-items: center; justify-content: center; flex: none'), background: BDG[k][1], color: BDG[k][0] }}>
              <Ic n={BDG[k][2]} s={20} />
            </span>
            <div className="col" style={S('gap: 1u')}><span className="b6">{t}</span><span className="t13 sec">{dsc}</span></div>
          </div>
        ))}
        <div className="flat col" style={S('gap: 2u; padding: 10u 12u')}>
          <span className="t13 b6">나중에 붙일 데이터</span>
          <span className="t13 sec">다녀온 여행자 기록의 리뷰 키워드, 최근 방문 증가(제휴)</span>
        </div>
        <span className="t13 sec row" style={S('gap: 6u; align-items: flex-start')}>
          <span style={S('display: flex; flex: none; padding-top: 2u')}><Ic n="info" s={14} /></span>
          <span>광고 순위가 아니에요. 돈을 받고 올린 자리는 "광고"로 따로 표시해요</span>
        </span>
        <Btn k="p" style={{ flex: 'none' }} onClick={onClose}>알겠어요</Btn>
      </section>
    </>
  );
}

// ---- ⑧ 10-4 일정 근처: 추가한 일정마다 가장 가까운 맛집을 묶음
export const PLAN_ORDER: [string, string][] = [['경포대', '1일차 10:30'], ['강릉항 요트 세일링', '1일차 11:40'], ['모래시계공원', '1일차 14:30'], ['정동진 해변', '2일차 07:10'], ['정동진 레일바이크', '2일차 08:45']];
export const NEAR_KM = 1.5; // v2.0: 걸어서 15분쯤 (예전 2.5)

export function useSchedule() {
  const { s } = useStore();
  return useMemo(() => {
    const acts = pickedActs(s).map(([n]) => n);
    const ordered = [...PLAN_ORDER.map(([n]) => n).filter((n) => acts.includes(n)), ...acts.filter((n) => !PLAN_ORDER.some(([m]) => m === n))];
    const out: string[] = [];
    for (const n of ordered) {
      const p = place(n);
      if (km(p, HOTEL) < 0.3) continue; // 숙소 근처 탭이 맡음
      if (out.some((m) => km(place(m), p) < 0.3)) continue;
      out.push(n);
    }
    return out;
  }, [s]);
}

export const short = (n: string) => place(n).short || n;

function Near() {
  const { s } = useStore();
  const sched = useSchedule();
  // v0.9: 두 층 칩 — area(지역 묶음 이름, null = 전체 일정) → chip(일정, null = 그 지역 전체)
  const areas = useMemo(() => clusterAreas(sched), [sched]);
  const [area, setArea] = useState<string | null>(null);
  const [chip, setChip] = useState<string | null>(null);

  const [cat, setCat] = useState<'전체' | '내 취향' | '한식' | '카페·디저트' | '양식'>('전체');
  const assign = useMemo(() => {
    const m: Record<string, { p: Place; d: number }[]> = {};
    for (const r of RESTAURANTS) {
      let best: { n: string; d: number } | null = null;
      for (const n of sched) {
        const d = km(r, place(n));
        if (d <= NEAR_KM && (!best || d < best.d)) best = { n, d };
      }
      if (best) (m[best.n] ||= []).push({ p: r, d: best.d });
    }
    Object.values(m).forEach((v) => v.sort((a, b) => a.d - b.d));
    return m;
  }, [sched]);
  const catOk = (p: Place) => cat === '전체' || (cat === '내 취향' ? iLike(s, p.name) : p.cat === cat);
  const inArea = area ? areas.find((a) => a.label === area)?.names ?? [] : sched;
  // 일정 하나로 좁히면 그 일정에서 가까운 맛집 모두(다른 일정 묶음에 들어간 것도). 아니면 일정마다 가장 가까운 묶음
  const groups = chip
    ? [[chip, RESTAURANTS.map((p) => ({ p, d: km(p, place(chip)) })).filter(({ p, d }) => d <= NEAR_KM && catOk(p)).sort((a, b) => a.d - b.d)] as const].filter(([, v]) => v.length)
    : inArea.map((n) => [n, (assign[n] || []).filter(({ p }) => catOk(p))] as const).filter(([, v]) => v.length);
  // 지역 안에서 묶음이 비었지만 근처 맛집이 있는 일정: 가까운 일정 묶음에 함께 있다고 알림 (시안 10-4-2)
  const merged = !chip && area ? inArea.filter((n) => !groups.some(([g]) => g === n) && RESTAURANTS.some((p) => catOk(p) && km(p, place(n)) <= NEAR_KM)) : [];
  const mergedInto = (n: string) => {
    const r = [...RESTAURANTS].filter(catOk).sort((a, b) => km(a, place(n)) - km(b, place(n)))[0];
    return groups.find(([, v]) => v.some(({ p }) => p.name === r?.name))?.[0];
  };
  const cats = ['전체', '내 취향', '한식', '카페·디저트', '양식'] as const;
  const sub = area ? areas.find((a) => a.label === area)?.names ?? [] : [];
  const pickArea = (a: string | null) => { setArea(a); setChip(null); };
  const total = Object.values(assign).reduce((a, b) => a + b.length, 0);
  return (
    <>
      <div className="col" style={S('gap: 2u')}>
        <div className="row" style={S('gap: 8u')}>
          <span className="ink" style={{ display: 'flex' }}><Ic n="spark" s={18} /></span>
          <h2 className="h3 grow">우리 일정 기준 맛집 <span className="sec" style={{ fontWeight: 500 }}>{total}</span></h2>
        </div>
        <span className="t13 sec">일행이 추가한 일정 {pickedActs(s).length}곳 근처 · 일정이 쌓일수록 더 잘 맞춰요</span>
      </div>
      <div className="row hsc chipx" role="group" aria-label="지역" style={S('gap: 6u')}>
        <button type="button" className={'chip' + (area ? '' : ' on')} aria-pressed={!area} style={{ flex: 'none', ...S('padding: 0 12u') }} onClick={() => pickArea(null)}>전체 일정</button>
        {areas.map((a) => {
          const on = area === a.label;
          return (
            <button key={a.label} type="button" className={'chip' + (on ? ' on' : '')} aria-pressed={on} style={{ flex: 'none', ...S('gap: 4u; padding: 0 11u') }} onClick={() => pickArea(on ? null : a.label)}>
              <Ic n="pin" s={14} />{a.label}<span style={{ fontWeight: 500, opacity: on ? 0.85 : 0.6 }}>{a.names.length}</span>
            </button>
          );
        })}
      </div>
      {area && sub.length > 1 ? (
        <div className="row hsc" role="group" aria-label={`${area}의 일정`} style={S('gap: 6u; padding: 6u; border-radius: 14u; background: #EAF3FB; flex: none')}>
          <button type="button" className={'chip' + (chip ? ' pl' : ' on')} aria-pressed={!chip} style={{ flex: 'none', ...(chip ? S('padding: 0 12u') : {}) }} onClick={() => setChip(null)}>{area} 전체</button>
          {sub.map((n) => {
            const on = chip === n;
            return on ? (
              <button key={n} type="button" className="chip on" aria-pressed style={{ flex: 'none' }} onClick={() => setChip(null)}>{short(n)}</button>
            ) : (
              <button key={n} type="button" className="chip pl" aria-pressed={false} style={{ flex: 'none' }} onClick={() => setChip(n)}>
                <Circ size={26} photo={photoOf(n)} />{short(n)}
              </button>
            );
          })}
        </div>
      ) : null}
      <Chips items={cats} on={cat} onPick={setCat} render={(t) => (t === '내 취향' ? <><Ic n="heart" s={15} />내 취향</> : t)} />
      {groups.length ? groups.map(([n, list]) => (
        <section key={n} className="col" style={S('gap: 12u; padding-top: 4u')}>
          <div className="row" style={S('gap: 8u')}>
            <Sq size={30} name={n} style={{ boxShadow: '0 0 0 calc(var(--u)*2px) #0B7A55' }} />
            <h2 className="h3">{place(n).short || n} 주변 맛집 <span className="sec" style={{ fontWeight: 500 }}>{list.length}</span></h2>
          </div>
          <More grid items={list} step={6} render={({ p, d }) => <FoodCard key={p.name} p={p} sub={`${p.cat} · ${short(n)}에서 ${moveText(d)}`} />} />
        </section>
      )) : <div className="flat t13 sec">이 조건에 맞는 맛집이 아직 없어요.</div>}
      {merged.length ? (
        <span className="t13 sec" style={{ textAlign: 'center' }}>
          {merged.length === 1 && mergedInto(merged[0]) ? `${short(merged[0])} 근처 맛집은 ${josa(short(mergedInto(merged[0])!), '과')} 겹쳐 위에 함께 있어요` : `${merged.map(short).join(' · ')} 근처 맛집은 가까운 일정 묶음에 함께 있어요`}
        </span>
      ) : null}
    </>
  );
}

// v2.0: 두 칸 사진 카드 — 사진(→08-2) 위에 추가 버튼, 아래에 이름 · 하트 · 종류 / 메뉴 · 위치(일정에서 걸리는 시간, 없으면 권역)
function FoodCard({ p, sub }: { p: Place; sub?: string }) {
  const nav = useNav();
  const { s, d } = useStore();
  const picked = isPicked(s, p.name);
  const open = () => nav.go('s08b', { name: p.name });
  const dist = (sub || '').split(' · ').slice(1).join(' · ');
  return (
    <div className="col" style={S('gap: 4u; min-width: 0')}>
      <div onClick={open} role="img" aria-label={`${p.name} 사진`}
        style={{ ...bg(photoOf(p.name) || 'market'), position: 'relative', display: 'block', aspectRatio: '16 / 10', borderRadius: 'calc(var(--u)*12px)', backgroundSize: 'cover', backgroundPosition: 'center', cursor: 'pointer' }}>
        <button type="button" aria-label={picked ? `${p.name} 추가 취소` : `${p.name} 여행에 추가`}
          onClick={(e) => { e.stopPropagation(); d({ t: picked ? 'unpick' : 'pick', name: p.name }); }}
          style={{ ...S('position: absolute; right: 6u; bottom: 6u; height: 30u; padding: 0 10u 0 8u; border-radius: 999px; font-size: 12u; font-weight: 700; gap: 3u; display: flex; align-items: center; border: 0; box-shadow: 0 1px 4px rgba(14,28,43,.25)'), background: picked ? '#1470B8' : 'rgba(255,255,255,.96)', color: picked ? '#FFFFFF' : '#1470B8' }}>
          <Ic n={picked ? 'check' : 'plus'} s={13} w={2.8} />추가
        </button>
      </div>
      <div className="row" style={S('gap: 2u; align-items: flex-start; padding-top: 4u')}>
        <a onClick={open} style={{ ...S('font-size: 15u; font-weight: 700; line-height: 20u; color: #0E1C2B; flex: 1; min-width: 0'), display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{p.name}</a>
        <span style={S('margin: -10u -8u -10u 0; flex: none')}>
          <Heart on={iLike(s, p.name)} n={likers(s, p.name).length} onClick={() => d({ t: 'like', name: p.name })} />
        </span>
      </div>
      <span className="t13 sec el">{[p.cat, p.menu].filter(Boolean).join(' / ')}</span>
      <span className="row t13 b6" style={S('gap: 3u; color: #1470B8; min-width: 0')}><Ic n="pin" s={13} w={2.2} /><span className="el">{dist || p.area}</span></span>
    </div>
  );
}

// v2.5: 강릉이 아닌 데이터의 여행방(커뮤니티 코스로 시작한 봉화·영양·청송 방)은 군별 목록만 — 숙소 · 일정 기준 탭은 강릉 방 시나리오에 맞춘 것
function FoodOther() {
  const nav = useNav();
  const { s } = useStore();
  const t = TRIPS[s.trip];
  const list = tripPlaces(s.trip).filter((p) => p.kind === 'food');
  const areas = ['전체', ...t.areas] as const;
  const [area, setArea] = useState<string>('전체');
  const shown = list.filter((p) => area === '전체' || p.sgg === area || p.area === area);
  return (
    <Ph>
      <Hero photo={t.foodHero[0]} cap={<>{t.foodHero[1]}<br />{t.foodHero[2]}</>} title="맛집" onBack={nav.back} />
      <main className="body" style={S('gap: 12u; padding-top: 12u')}>
        <span className="t13 sec">{t.where} 맛집 {list.length}곳 · 관광공사 사진이 있는 곳만</span>
        <Chips items={areas} on={area} onPick={setArea} />
        {shown.length ? <More grid items={shown} render={(p) => <FoodCard key={p.name} p={p} />} /> : <span className="t13 sec">이 지역은 아직 실은 맛집이 없어요</span>}
        <span style={S('height: 76u; flex: none')} aria-hidden />
      </main>
      <EatsBar />
    </Ph>
  );
}

// 12/01 대표: '+ 추가'를 누르면 아래 요약 줄 (내가 추가한 맛집 수 · 확인 → 채팅방)
const myEats = (s: ReturnType<typeof useStore>['s']) => pickedEats(s).filter(([, w]) => w === '주용').map(([n]) => n);
function EatsBar() {
  const nav = useNav();
  const { s } = useStore();
  const mine = myEats(s);
  return <SumBar label="맛집" count={mine.length} thumbs={mine.map((n) => <Sq key={n} size={40} name={n} />)} onOk={() => nav.toRoom()} />;
}
export function Food() {
  const { s: s0 } = useStore();
  return TRIPS[s0.trip]?.data === 'gangneung' ? <FoodG /> : <FoodOther />;
}
function FoodG() {
  const nav = useNav();
  const { s, d } = useStore();
  const [how, setHow] = useState(false);
  const [q, setQ] = useState<string | null>(null);
  const [cat, setCat] = useState<(typeof CATS)[number]>('전체');
  const scope = s.foodScope;
  const byHotel = [...RESTAURANTS].sort((a, b) => km(a, HOTEL) - km(b, HOTEL));
  const catOk = (p: Place) => cat === '전체' || p.tcat === cat;
  let body: ReactNode;
  if (q !== null) {
    const t = q.trim();
    const hits = RESTAURANTS.filter((p) => !t || [p.name, p.cat, p.menu, p.area, ...(p.sig || [])].some((x) => x?.includes(t)));
    body = (
      <>
        <label className="row" style={S('height: 44u; border-radius: 999px; background: #FFFFFF; padding: 0 6u 0 14u; gap: 6u; box-shadow: inset 0 0 0 1u #E1E6EB; flex: none')}>
          <Ic n="search" s={18} />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="메뉴 · 식당 이름" aria-label="메뉴 · 식당 검색"
            style={S('flex: 1; min-width: 0; border: 0; background: transparent; font-size: 16u; outline: none; color: #0E1C2B')} />
          <button type="button" className="ib" aria-label="검색 닫기" style={S('width: 36u; height: 36u')} onClick={() => setQ(null)}><Ic n="x" s={18} /></button>
        </label>
        {t ? null : (
          <div className="row hsc chipx" role="group" aria-label="대표 음식으로 찾기" style={S('gap: 6u; flex: none')}>
            {QUICK.map((w) => <button key={w} type="button" className="chip" style={{ flex: 'none' }} onClick={() => setQ(w)}>{w}</button>)}
          </div>
        )}
        <span className="t13 sec">{hits.length}곳 · 숙소에서 가까운 순</span>
        {hits.length ? <More key={t} grid items={hits.sort((a, b) => km(a, HOTEL) - km(b, HOTEL))} render={(p) => <FoodCard key={p.name} p={p} />} />
          : <div className="flat t13 sec">찾는 맛집이 없어요. 사진이 있는 식당만 보여 드려요.</div>}
      </>
    );
  } else if (scope === 'AI 강추') {
    body = (
      <>
        <div className="col" style={S('gap: 2u')}>
          <div className="row" style={S('gap: 8u')}>
            <span className="ink" style={{ display: 'flex' }}><Ic n="spark" s={18} /></span>
            <h2 className="h3 grow">이번 여행 강추 <span className="sec" style={{ fontWeight: 500 }}>3</span></h2>
            <button type="button" className="chip" style={S('height: 32u; padding: 0 12u; font-size: 13u; flex: none')} onClick={() => setHow(true)}><Ic n="info" s={15} />어떻게 골랐나요?</button>
          </div>
          <span className="t13 sec">일행 취향 · 우리 동선 · 12.31–1.1 영업 · 제철로 골랐어요</span>
        </div>
        {BEST.map(([n, c, line, b, r], i) => <BigCard key={n} rank={i + 1} name={n} cat={c} line={line} badges={b} reason={r} />)}
      </>
    );
  } else if (scope === '일정 근처') {
    body = <Near />;
  } else {
    const list = (scope === '숙소 근처' ? byHotel.filter((p) => km(p, HOTEL) <= 3) : byHotel).filter(catOk);
    body = (
      <>
        <Chips items={CATS} on={cat} onPick={setCat} />
        <span className="t13 sec">12.31–1.1 · {scope === '숙소 근처' ? '탑스텐 호텔에서 가까운 순' : '강릉 전체 · 숙소에서 가까운 순'}</span>
        {list.length ? <More key={cat} grid items={list} render={(p) => <FoodCard key={p.name} p={p} />} /> : <div className="flat t13 sec">이 종류의 맛집은 아직 없어요. 종류는 관광공사 음식점 분류를 따라요.</div>}
      </>
    );
  }
  return (
    <Ph soft>
      {/* v2.0: 사진 띠 대신 뒤로 + 검색 줄 */}
      <header className="row" style={S('gap: 6u; padding: 10u 16u 2u; flex: none')}>
        <button type="button" className="ib" aria-label="뒤로" onClick={nav.back} style={S('width: 44u; height: 44u; flex: none; margin-left: -8u')}><Ic n="back" s={24} /></button>
        <a className="row grow" onClick={() => setQ('')} style={S('height: 44u; border-radius: 999px; background: #FFFFFF; box-shadow: inset 0 0 0 1u #E1E6EB; padding: 0 14u; gap: 8u; color: #66737F')}>
          <Ic n="search" s={18} /><span>강릉에서 메뉴 · 식당 검색</span>
        </a>
      </header>
      <main className="body" style={S(myEats(s).length ? 'padding-top: 8u; padding-bottom: 160u' : 'padding-top: 8u; padding-bottom: 88u')}>
        {q === null ? <Seg items={SEG3} on={scope} onPick={(v) => d({ t: 'set', v: { foodScope: v } })} /> : null}
        {body}
      </main>
      <a className="chip dk" onClick={() => nav.replace('s11')} style={S(`position: absolute; left: 50%; transform: translateX(-50%); bottom: ${myEats(s).length ? 96 : 24}u; height: 46u; padding: 0 18u; color: #FFFFFF; transition: bottom .2s`)}>
        <Ic n="map" s={18} />지도로 보기
      </a>
      <EatsBar />
      {how ? <HowSheet onClose={() => setHow(false)} /> : null}
    </Ph>
  );
}

function OurRow({ k, children }: { k: string; children: ReactNode }) {
  return (
    <span className="row t13" style={S('gap: 8u; align-items: flex-start')}>
      <span style={{ display: 'flex', flex: 'none', color: BDG[k][0], paddingTop: 'calc(var(--u)*1px)' }}><Ic n={BDG[k][2]} s={16} /></span>
      <span>{children}</span>
    </span>
  );
}

// v2.1: 시나리오 식당의 '우리 여행에서는' (시각 · 쉬는 날은 관광공사 정보, 거리는 좌표로 셈)
const OURS: Record<string, [string, string][]> = {
  '고기랑조개랑': [['route', '1일차 저녁 · 온천 뒤 차로 약 15분 · 모래시계공원 바로 옆'], ['diet', '3명 모두 먹을 수 있어요 · 못 먹는 음식 없음'], ['time', '11:00–22:00 · 연중무휴']],
  '정동진밥집': [['route', '1일차 점심 · 요트 세일링 뒤 · 모래시계공원 옆'], ['diet', '3명 모두 먹을 수 있어요 · 못 먹는 음식 없음'], ['time', '준비시간 15:00–16:00 · 점심은 14시 전에 (관광공사 정보)']],
  '정동진 바다마을횟집': [['route', '2일차 점심 · 체크아웃 뒤 차로 약 25분 · 돌아가는 길'], ['diet', '3명 모두 먹을 수 있어요 · 못 먹는 음식 없음'], ['time', '10:00부터 · 연중무휴 (관광공사 정보)']],
  '해마루': [['route', '안목 · 요트 세일링에서 차로 2분'], ['diet', '3명 모두 먹을 수 있어요 · 못 먹는 음식 없음'], ['time', '준비시간 15:00–17:00 (관광공사 정보)']],
};

const gTag = (p: Place): [string, string?][] => (p.grade ? [p.grade === '확인 필요' ? ['확인 필요', 'w'] : [p.grade]] : [['확인 필요', 'w']]);

export function FoodDetail({ name }: { name: string }) {
  const nav = useNav();
  const { s, d } = useStore();
  const p = place(name);
  const det = useDetail(name);
  const trip = TRIPS[p.trip];
  const HOTEL = trip.hotel;
  const ph = photoOf(name);
  const L = likers(s, name);
  const picked = isPicked(s, name);
  const ours = OURS[name] || (HOTEL ? [['route', `숙소에서 ${moveText(km(p, HOTEL))} · ${km(p, HOTEL).toFixed(1)}km`]] : [['route', `${p.area}`]]);
  const brk = p.breakFrom != null && p.breakTo != null ? `${hm(p.breakFrom)}–${hm(p.breakTo)}` : null;
  return (
    <Ph>
      <Bar title="맛집 정보" onBack={nav.back} right={<Heart on={iLike(s, name)} n={L.length} onClick={() => d({ t: 'like', name })} />} />
      {ph ? (
        <a onClick={() => nav.go('s09', { name })} className="flat" aria-label={`${name} 사진. 크게 보기`}
          style={{ ...bg(ph), aspectRatio: `${PHOTOS[ph].w} / ${PHOTOS[ph].h}`, display: 'block', backgroundSize: 'cover', backgroundPosition: 'center', borderRadius: 0, flex: 'none', maxHeight: '36%' }} />
      ) : (
        <div className="k-food" style={{ ...PHOTO_FB, height: 'calc(var(--u)*96px)', flexDirection: 'column', gap: 'calc(var(--u)*4px)' }}>
          <Ic n="food" s={30} w={1.6} /><span className="t12">관광공사 사진이 없어요 · 카카오맵에서 볼 수 있어요</span>
        </div>
      )}
      <main className="body" style={S('padding-top: 12u; gap: 10u')}>
        <div className="col" style={S('gap: 2u')}>
          <span className="row" style={S('gap: 6u')}><Tag k="o">식당</Tag><span className="t13 sec">{p.cat} · {p.area}</span></span>
          <h2 className="h2">{name}</h2>
        </div>
        <div className="col" style={S('gap: 6u; padding: 10u 12u; border-radius: 14u; background: #EAF3FB')}>
          <span className="t13 b6 ink">우리 여행에서는</span>
          {ours.slice(0, 2).map(([k, t]) => <OurRow key={t} k={k}>{t}</OurRow>)}
          <OurRow k="group">{L.length ? `${L.join(' · ')}${josaI(L[L.length - 1])} 좋아요` : '아직 좋아요가 없어요'}</OurRow>
          {ours.slice(2).map(([k, t]) => <OurRow key={t} k={k}>{t}</OurRow>)}
        </div>
        <div className="col" style={{ gap: 0 }}>
          {p.hours ? <IRow label="운영 시간" value={p.hours} tags={gTag(p)} /> : null}
          {p.rest ? <IRow label="쉬는 날" value={p.rest} tags={gTag(p)} /> : null}
          {brk ? <IRow label="준비시간" value={brk} tags={gTag(p)} /> : null}
          {p.menu ? <IRow label="대표 메뉴" value={p.menu} tags={gTag(p)} /> : null}
          {det?.menuAll && det.menuAll !== p.menu ? <IRow label="메뉴" value={det.menuAll} tags={gTag(p)} /> : null}
          {det?.tel ? <IRow label="전화" value={det.tel} tags={gTag(p)} /> : null}
          {det?.parking ? <IRow label="주차" value={det.parking} tags={gTag(p)} /> : null}
        </div>
        {det?.ov ? <span className="t13" style={{ whiteSpace: 'pre-line' }}>{det.ov}</span> : null}
        {det?.src ? <span className="t12 sec">출처 · {det.src}</span> : null}
      </main>
      <Foot>
        <a className="btn s" href={kakaoUrl(name)} target="_blank" rel="noreferrer"><Ic n="link" s={18} />카카오맵에서 보기</a>
        {picked ? <Btn k="s" icon="check" onClick={() => d({ t: 'unpick', name })}>추가</Btn> : <Btn k="p" onClick={() => d({ t: 'pick', name })}>추가</Btn>}
      </Foot>
    </Ph>
  );
}

const josaI = (w: string) => {
  const c = w.charCodeAt(w.length - 1);
  return (c - 0xac00) % 28 ? '이' : '가';
};
