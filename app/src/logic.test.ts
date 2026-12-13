// AtoA 시연 데모 · 상태 · 계산 테스트 · 261129 v2.0 (v0.9: 일정 군집, v1.1: 공동 계획 저장, v2.0: 디자인 기준 판의 맛집 이름 · 위치 · 처음 담긴 곳에 맞춤, v2.1: 실제 데이터 — 사진 있는 강릉 장소만)
import { describe, expect, it } from 'vitest';
import { initial, reducer, isPicked, pickedEats, iLike } from './state/store';
import { EDIT0, breakHit, hm, retime, weightStats } from './data/plans';
import { HOTEL, km, moveText, PLACES, tripPlaces } from './data/places';
import { PHOTOS } from './data/photos';
import { clusterAreas } from './data/areas';
import { groupPlanOf } from './screens/planHooks';
import { planOf } from './screens/planHooks';
import { josa } from './ui/kit';

describe('담기 · 좋아요', () => {
  // 12/01 팀원 수정본(ps3): 원래 강릉 방은 정동진밥집 · 정동진 바다마을횟집을 빼고 시작 → 5곳, 맛집 1
  it('처음 담긴 곳은 5곳 — 맛집 2곳을 빼고 시작 (12/01)', () => {
    expect(initial.picks.length).toBe(5);
    expect(pickedEats(initial).length).toBe(1);
  });
  it('담기와 빼기', () => {
    let s = reducer(initial, { t: 'pick', name: '고기랑조개랑' });
    expect(isPicked(s, '고기랑조개랑')).toBe(true);
    expect(pickedEats(s).length).toBe(2);
    s = reducer(s, { t: 'unpick', name: '고기랑조개랑' });
    expect(isPicked(s, '고기랑조개랑')).toBe(false);
  });
  it('다른 사람이 담은 곳은 내가 뺄 수 없음', () => {
    const s = reducer(initial, { t: 'unpick', name: '경포대' });
    expect(isPicked(s, '경포대')).toBe(true);
  });
  it('좋아요는 눌렀다 떼기', () => {
    expect(iLike(initial, '경포대')).toBe(false); // 12/01: 주용의 좋아요는 비우고 시작
    const s = reducer(initial, { t: 'like', name: '경포대' });
    expect(iLike(s, '경포대')).toBe(true);
    expect(iLike(reducer(s, { t: 'like', name: '경포대' }), '경포대')).toBe(false);
  });
});

describe('편집 시간 계산', () => {
  it('시안 19의 시각을 그대로 다시 셈', () => {
    expect(retime(EDIT0).map((r) => hm(r.time))).toEqual(EDIT0.map((r) => hm(r.time)));
  });
  it('점심이 14:40이면 준비시간(15:00–16:00, 관광공사 정보)에 걸리고, 커피거리를 점심 뒤로 옮기면 풀림', () => {
    expect(breakHit(EDIT0[3])).toBe('브레이크타임 15:00–16:00');
    const r = [...EDIT0];
    const [m] = r.splice(2, 1);
    r.splice(3, 0, m);
    const t = retime(r);
    expect(t[2].name).toBe('점심 · 정동진밥집');
    expect(hm(t[2].time)).toBe('13:25');
    expect(breakHit(t[2])).toBeNull();
  });
});

describe('거리', () => {
  it('시나리오 식당의 실제 위치: 정동진밥집 · 고기랑조개랑은 모래시계공원 옆, 해마루는 요트 세일링 근처, 정동진 바다마을횟집은 정동진 해변에서 차로', () => {
    expect(km(PLACES['정동진밥집'], PLACES['모래시계공원'])).toBeLessThan(0.5);
    expect(km(PLACES['고기랑조개랑'], PLACES['모래시계공원'])).toBeLessThan(0.5);
    expect(km(PLACES['해마루'], PLACES['강릉항 요트 세일링'])).toBeLessThan(1.5);
    expect(km(PLACES['정동진 바다마을횟집'], PLACES['정동진 해변'])).toBeGreaterThan(1.5);
    expect(km(PLACES['고기랑조개랑'], HOTEL)).toBeGreaterThan(3);
  });
});

describe('실제 데이터 (v2.1)', () => {
  const all = tripPlaces('gangneung');
  it('사진이 없는 곳은 싣지 않음 — 모든 장소에 사진이 있고 그 사진이 목록에 있음', () => {
    expect(all.length).toBeGreaterThan(300);
    expect(all.filter((p) => !p.photo || !PHOTOS[p.photo])).toEqual([]);
  });
  it('맛집은 120곳, 자리 표시 이름(두부 정식집 등)은 없음', () => {
    const food = all.filter((p) => p.kind === 'food');
    expect(food.length).toBe(120);
    for (const n of ['두부 정식집', '금진 물회집', '생선구이집', '횟집', '오션뷰 카페', '식당 A']) expect(PLACES[n]).toBeUndefined();
  });
  it('처음 담긴 곳 · 좋아요 · 시나리오 식당은 모두 데이터에 있는 곳', () => {
    for (const [n] of initial.picks) expect(PLACES[n], n).toBeDefined();
    for (const n of Object.keys(initial.likes)) expect(PLACES[n], n).toBeDefined();
    for (const n of ['정동진밥집', '고기랑조개랑', '정동진 바다마을횟집', '해마루', '태백산맥식당', '강릉짬뽕순두부 동화가든 본점']) expect(PLACES[n]?.kind).toBe('food');
  });
  it('가까우면 도보, 멀면 차로', () => {
    expect(moveText(0.45)).toMatch(/^도보/);
    expect(moveText(1.6)).toBe('차로 4분');
  });
});

describe('추천안', () => {
  it('뺀 곳은 동선에서도 빠짐', () => {
    let s = reducer(initial, { t: 'pick', name: '정동진밥집' });
    s = reducer(s, { t: 'exclude', name: '경포대' });
    const p = planOf(s, 0);
    expect(p.n1).not.toContain('경포대');
    expect(p.n1).toContain('정동진밥집');
  });
});

describe('조사', () => {
  it('받침에 따라 을/를, 으로/로', () => {
    expect(josa('금진온천', '을')).toBe('금진온천을');
    expect(josa('안목 커피거리', '을')).toBe('안목 커피거리를');
    expect(josa('고기랑조개랑', '으로')).toBe('고기랑조개랑으로');
    expect(josa('경포대', '으로')).toBe('경포대로');
    expect(josa('모래시계공원', '으로')).toBe('모래시계공원으로');
  });
});

// v0.9: 일정 군집 (10-4 지역 칩)
describe('일정 군집 (v0.9)', () => {
  it('3km 안끼리 묶고 권역 이름: 경포 · 안목 · 정동진', () => {
    const g = clusterAreas(['경포대', '강릉항 요트 세일링', '모래시계공원', '정동진 해변', '스카이베이 경포 사우나']);
    expect(g).toEqual([
      { label: '경포', names: ['경포대', '스카이베이 경포 사우나'] },
      { label: '안목', names: ['강릉항 요트 세일링'] },
      { label: '정동진', names: ['모래시계공원', '정동진 해변'] },
    ]);
  });
  it('하슬라아트월드는 정동진 묶음, 안목 커피거리는 안목 묶음', () => {
    const g = clusterAreas(['정동진 해변', '하슬라아트월드', '안목 커피거리', '강릉항 요트 세일링']);
    expect(g.map((x) => [x.label, x.names.length])).toEqual([['정동진', 2], ['안목', 2]]);
  });
  it('일정이 없으면 묶음도 없음', () => {
    expect(clusterAreas([])).toEqual([]);
  });
});

// v1.1: 공동 계획은 계획하기 때의 안으로 (그 뒤 둘러봐도 그대로)
describe('공동 계획 저장 (v1.1)', () => {
  it('계획하기 뒤 다른 안을 보거나 넣을 곳을 바꿔도 공동 계획은 그대로', () => {
    const s0 = { ...initial, plan: 1 };
    const s1 = reducer(s0, { t: 'set', v: { group: true, gplan: { i: 1, excluded: [], crit2: s0.crit2, crit3: s0.crit3, wts: s0.wts } } });
    const g = groupPlanOf(s1);
    const s2 = reducer(reducer(s1, { t: 'set', v: { plan: 2, wts: [0, 100, 100] } }), { t: 'exclude', name: '경포대' });
    expect(groupPlanOf(s2)).toEqual(g);
    expect(g.order).toBe('선택안 2');
    expect(g.name).toBe(weightStats(s0.wts[1]).label);
  });
  it('v2.3 가중치: 이동시간 쪽일수록 이동이 짧고, 가성비 쪽일수록 1인 비용이 적음', () => {
    const t = weightStats(0), v = weightStats(100);
    expect(t.move < v.move).toBe(true);
    expect(Number(v.per.replace(/[^0-9]/g, ''))).toBeLessThan(Number(t.per.replace(/[^0-9]/g, '')));
    expect(t.drop).toEqual(['해마루']);
    expect(v.drop).toEqual([]);
  });
});

// ---- v2.4: 교통 (v1.5에서 옮김 · 교통기능 명세 6장 · 10장)
import { carOut, meet, recommendBack, recommendOut, rideOffer, PEOPLE4, arrMin, toMin, LAST } from './data/transit';
import { TR_ROOM, withTrRoom } from './datecoord/model';

describe('교통 규칙 (v2.4)', () => {
  it('수진(서울역): 첫 일정 10:30 경포대에 맞는 편 중 가장 늦게 떠나는 편, 그날 안에 닿는 편만', () => {
    const o = recommendOut(PEOPLE4[2].hub!);
    expect(o.late).toBe(false);
    expect(arrMin(o.rec!)).toBeLessThanOrEqual(toMin('10:30'));
    expect(o.alts.every((a) => toMin(a.leg.arr) >= toMin(a.leg.dep))).toBe(true);
  });
  it('주용(동대구역): 첫 열차로도 늦음 → 가장 일찍 닿는 편 + 늦음 표시, 지훈 차 동승은 우회 20분 안', () => {
    const o = recommendOut(PEOPLE4[0].hub!);
    expect(o.late).toBe(true);
    const r = rideOffer();
    expect(r.ok).toBe(true);
    expect(r.detour).toBeLessThanOrEqual(20);
    expect(carOut(true).arr).toBeLessThan(arrMin(o.rec!));
  });
  it('오는 편: 마지막 일정(1.1 12:40 정동진 바다마을횟집, 실제 데이터에 있는 곳) 뒤에 떠나는 가장 이른 편', () => {
    expect(PLACES[LAST.place]).toBeTruthy();
    const b = recommendBack(PEOPLE4[2].hub!);
    expect(toMin(b.rec!.dep)).toBeGreaterThan(toMin('12:40'));
  });
  it('모이기: 늦는 사람을 빼면 첫 일정에 맞는 곳에서 모임', () => {
    const s = recommendOut(PEOPLE4[2].hub!).rec!;
    const c = carOut(true);
    const m = meet([{ who: '수진', how: '', hub: '강릉역', arr: arrMin(s) }, { who: '지훈', how: '', arr: c.arr, car: { dep: c.dep, via: true } }], []);
    expect(m!.late).toBeUndefined();
  });
  it('교통 시연 방은 처음부터 있고 4명, 옛 저장에도 한 번만 끼워 넣음', () => {
    const r = initial.dc.rooms.find((x) => x.id === TR_ROOM)!;
    expect(r.members.length).toBe(4);
    const old = { ...initial.dc, rooms: initial.dc.rooms.filter((x) => x.id !== TR_ROOM) };
    const a = withTrRoom(old);
    expect(a.rooms.filter((x) => x.id === TR_ROOM).length).toBe(1);
    expect(withTrRoom(a)).toStrictEqual(a);
    expect(initial.tr).toBeNull();
  });
});

describe('교통 · AI 일정 수정안 (v2.4, 늦는 사람을 빼지 않고 첫 일정을 빼기 · 점심 뒤로 · 그 일정만 늦추기)', () => {
  it('민수가 늦으면 수정안 3개, 각 안의 첫 일정에 모두 모일 수 있고 AI 추천은 하나', async () => {
    const { fixPlans, readyAt, DAY1, FIRST, hhmm } = await import('./data/transit');
    const su = recommendOut(PEOPLE4[2].hub!).rec!;
    const mi = recommendOut(PEOPLE4[3].hub!).rec!;
    const c = carOut(true);
    const arrs = [
      { who: '수진', how: '', hub: '강릉역', arr: arrMin(su) },
      { who: '민수', how: '', hub: '정동진역', arr: arrMin(mi) },
      { who: '지훈', how: '', arr: c.arr, car: { dep: c.dep, via: true } },
    ];
    expect(meet(arrs, [])!.late?.who).toBe('민수');
    const ps = fixPlans(arrs);
    expect(ps.map((p) => p.id)).toEqual(['drop', 'after', 'late']);
    expect(ps.filter((p) => p.best).length).toBe(1);
    expect(ps[0].items.some((x) => x.name === FIRST.place)).toBe(false); // 첫 일정 빼기
    expect(ps[1].items.findIndex((x) => x.name === FIRST.place)).toBeGreaterThan(ps[1].items.findIndex((x) => x.meal)); // 점심 뒤
    expect(ps[2].items[0].name).toBe(FIRST.place);
    for (const p of ps) {
      expect(p.items[0].at).toBeGreaterThanOrEqual(readyAt(arrs, p.items[0].name)); // 첫 일정에 모두 모임
      for (let i = 1; i < p.items.length; i++) expect(p.items[i].at).toBeGreaterThanOrEqual(p.items[i - 1].at + p.items[i - 1].stay); // 겹치지 않음
      const f = { at: p.items[0].at, place: p.items[0].name };
      expect(meet(arrs, [], f)!.late).toBeUndefined();
    }
    console.log(ps.map((p) => `${p.best ? '*' : ' '}${p.title} (${p.score}) ` + p.items.map((x) => hhmm(x.at) + ' ' + x.name + '/' + x.stay).join(', ') + ' ' + p.flags.join(';')).join('\n'), DAY1.length);
  });
});

// ---- v2.5: 커뮤니티 (v1.4에서 옮김 · 실제 데이터 판 값으로 고침)
import { recompose } from './data/recompose';
import { course as cmCourse, COURSES2, nowEvents } from './data/community';
import { stateFor } from './state/store';

describe('코스 다시 짜기 (v2.5)', () => {
  const r = recompose(cmCourse('c-gn')!, '2026-12-31', '2027-01-01', 3);
  it('지훈 코스 → 12.31–1.1: 정동진 해변이 1.1 아침 맨 앞', () => {
    expect(r.days[1][0]).toBe('정동진 해변');
    expect(r.days.flat().length).toBe(7);
  });
  it('해맞이 행사 알림이 붙음', () => {
    expect(r.changes.some((c) => c.kind === '알림' && c.text.includes('해맞이'))).toBe(true);
  });
  it('2박 3일 코스를 1박 2일 여행으로 가져오면 뒤 일차가 빠짐', () => {
    const x = recompose(cmCourse('c-byc')!, '2027-01-15', '2027-01-16', 3);
    expect(x.days.length).toBe(2);
    expect(x.changes.some((c) => c.kind === '빠짐')).toBe(true);
  });
  it('코스 9개(내 후기 코스 제외), 지금 떠날 이유는 확정 행사 먼저', () => {
    expect(COURSES2.filter((c) => !c.mine).length).toBe(9);
    expect(nowEvents()[0].status).toBe('확정');
  });
});

describe('코스로 시작한 새 여행방 (v2.5)', () => {
  it('날짜가 정해져 여행방이 되면 코스의 장소(사진 있는 곳)가 담긴 채로 들어가고, 강릉 방 값은 그대로', () => {
    const s = reducer(initial, { t: 'newtrip', trip: { id: 'room-9', name: '봉화 여행', data: 'byc', start: '2027-01-09', end: '2027-01-10', courseId: 'c-bh', members: 3 } });
    expect(s.trip).toBe('room-9');
    expect(isPicked(s, '분천 산타마을')).toBe(true);
    expect(s.fromCourse.length).toBeGreaterThan(3);
    expect(stateFor(s, 'gangneung').picks.length).toBe(initial.picks.length);
    const back = reducer(s, { t: 'trip', id: 'gangneung' });
    expect(back.picks).toEqual(initial.picks);
    expect(reducer(back, { t: 'trip', id: 'room-9' }).fromCourse).toEqual(s.fromCourse);
  });
});

describe('날짜만 정해진 여행방 (v2.5)', () => {
  it('처음엔 여행지 미정, 코스를 가져오면 그 코스의 지역 · 장소가 반영됨', async () => {
    const { TRIPS, DATES_ROOM } = await import('./data/places');
    expect(TRIPS[DATES_ROOM].noDest).toBe(true);
    expect(initial.dc.rooms.some((r) => r.id === DATES_ROOM)).toBe(false); // 11/30: 채팅 목록에서는 뺌 (여행 데이터는 남김)
    let s = reducer(initial, { t: 'regtrip', trip: { id: DATES_ROOM, name: '겨울 우정여행', data: 'byc', start: '2027-01-09', end: '2027-01-10', courseId: 'c-cs', members: 3, fromDates: true } });
    expect(TRIPS[DATES_ROOM].noDest).toBeFalsy();
    expect(TRIPS[DATES_ROOM].where).toBe('봉화·영양·청송'); // where를 넘기지 않으면 데이터 묶음 이름
    s = reducer(s, { t: 'trip', id: DATES_ROOM });
    s = reducer(s, { t: 'picks', names: ['청송 얼음골'] });
    expect(isPicked(s, '청송 얼음골')).toBe(true);
    expect(stateFor(s, 'gangneung').picks).toEqual(initial.picks);
  });
});

// v2.7 여행지 추천 (기능명세 v0.1 6장 · v0.3)
import * as DS from './data/dest';
import { photoOf as dsPhoto } from './ui/kit';
describe('여행지 추천', () => {
  it('테마 7 · 세부 선택지 38(명세 목록 그대로), 모든 선택지에 맞는 정도가 있음', () => {
    expect(DS.THEMES.length).toBe(7);
    expect(DS.OPTS.length).toBe(38);
    for (const o of DS.OPTS) for (const r of DS.REGIONS) expect([0, 1, 2]).toContain(DS.level(r, o.name));
  });
  it('사진: 테마 · 지역 · 대표 장소 · 선택지 사진이 앱의 관광공사 사진에 있음', () => {
    for (const [, p] of DS.THEMES) expect(dsPhoto(p)).toBeTruthy();
    for (const r of DS.REGIONS) { expect(dsPhoto(DS.RINFO[r].photo)).toBeTruthy(); for (const p of DS.RINFO[r].places) expect(dsPhoto(p)).toBeTruthy(); }
    for (const o of DS.OPTS) if (o.photo) expect(dsPhoto(o.photo), o.name).toBeTruthy();
  });
  it('1월: 야구 · 축구 · 서핑 · 꽃·단풍은 비시즌, 농구 · 스키는 시즌', () => {
    expect(DS.offSeason('야구')).toBe(true);
    expect(DS.offSeason('서핑·수상레저')).toBe(true);
    expect(DS.offSeason('꽃·단풍')).toBe(true);
    expect(DS.offSeason('농구')).toBe(false);
    expect(DS.offSeason('스키·눈썰매')).toBe(false);
  });
  it('테마만 고르면 그 테마에서 가장 높은 값, 세부를 고르면 세부만 셈', () => {
    expect(DS.units({ themes: ['자연·풍경', '휴식·힐링'], items: ['바다·해안'] }).map((x) => x.key)).toEqual(['바다·해안', '휴식·힐링']);
    expect(DS.score('강릉', { themes: ['자연·풍경'], items: ['바다·해안'] }).v).toBe(1);
    expect(DS.score('청송', { themes: ['자연·풍경'], items: ['바다·해안'] }).v).toBe(0);
    expect(DS.score('청송', { themes: ['휴식·힐링'], items: [] }).v).toBe(1); // 온천·스파 대표
  });
  it('비시즌 선택지는 계산에서 뺌', () => {
    expect(DS.score('강릉', { themes: ['레저·체험'], items: ['서핑·수상레저'] }).n).toBe(0);
  });
  it('바다 · 해산물을 고르면 강릉, 민수(월드컵 · 온천)는 청송', () => {
    expect(DS.rank({ 주용: { themes: ['자연·풍경', '먹거리·카페'], items: ['바다·해안', '해산물'] } })[0].r).toBe('강릉');
    expect(DS.rank({ 민수: DS.BOT_PICKS.민수 })[0].r).toBe('청송');
  });
  it('이 날짜(1.16–1.17)의 행사: 청송 월드컵 확정만, 날짜 미발표 행사(지난해 기준 · 예년 시기)는 빠짐 (11/30)', () => {
    expect(DS.onlyNow().map((e) => e.region)).toEqual(['청송']);
    expect(DS.eventsOn('봉화').length).toBe(0);
    expect(DS.eventsOn('영양').length).toBe(0);
    expect(DS.eventsOn('청송').map((x) => x.e.id)).toEqual(['ev-worldcup']);
    expect(DS.eventsOn('강릉').length).toBe(0);
  });
  it('이동시간: 자차는 카카오 값, 가장 먼 사람', () => {
    expect(DS.times('수진', '강릉').기차).toBe(115);
    expect(DS.times('민수', '청송').기차).toBeNull();
    expect(DS.farthest('강릉').m).toBe('민수');
    expect(DS.hm(125)).toBe('2시간 5분');
  });
  it('여행지 상태: 담기 · 투표 · 정해짐', () => {
    let s = reducer(initial, { t: 'ds', f: (x) => ({ ...x, saved: [...x.saved, ['주용', '영양']] }) });
    expect(s.ds!.saved.length).toBe(3);
    s = reducer(s, { t: 'ds', f: (x) => ({ ...x, fixed: { r: '청송', how: 'vote' } }) });
    expect(s.ds!.fixed!.r).toBe('청송');
    s = reducer(s, { t: 'trip', id: 'gangneung' });
    expect(s.ds!.fixed!.r).toBe('청송'); // 앱 전체에 한 벌
  });
});
