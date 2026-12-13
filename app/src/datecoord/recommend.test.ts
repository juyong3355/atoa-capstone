// 날짜조율 추천 계산 · 투표 확정 테스트 (11_날짜조율_개발테스트의 사례 그대로) · 261125 v0.8 (v0.4: 채팅 목록, v0.8: 응답 4단계)
import { describe, expect, it } from 'vitest';
import cases from './recommend_cases.json';
import { decide, recommend, SCORE, type Responses } from './recommend';
import { missingGroupLabel, reasonText } from './phrases';
import { castVote, closeByStarter, initialDc, startCoordination, submitResponse, SAMPLE, getRoom, dateStatus, lastAt, markSeen, previewOf, stamp, totalUnread, unreadOf } from './model';
import { chatTime } from './dates';

describe('추천 계산 (recommend_cases.json)', () => {
  for (const c of cases.recommend) {
    it(c.name, () => {
      expect(recommend(c.responses as Responses, c.nights)).toEqual(c.expected);
    });
  }
});

describe('투표 확정 (recommend_cases.json)', () => {
  for (const c of cases.vote) {
    it(c.name, () => {
      expect(decide(c.votes, c.count)).toBe(c.expected);
    });
  }
});

describe('근거 문구', () => {
  const texts = (index: number) => {
    const c = cases.recommend[index];
    const responses = c.responses as Responses;
    return recommend(responses, c.nights).items.map((item) => reasonText(item, responses));
  };
  it('4명 모두 입력 (Room-Vote)', () => {
    expect(texts(0)).toEqual(['4명 모두 가능', '3명 가능 · 민수 19일 비선호', '2명 가능 · 수진·지훈 비선호']);
  });
  it('빠지는 사람 수 묶음 이름', () => {
    expect(missingGroupLabel(1)).toBe('한 명 빠짐');
  });
});

describe('응답 4단계 (v0.8, 날짜조율명세 v0.5)', () => {
  const R = SAMPLE as unknown as Responses;
  it('점수: 선호 4 · 가능 3 · 비선호 2 · 불가능 0', () => {
    expect(SCORE).toEqual({ pref: 4, ok: 3, meh: 2, no: 0 });
  });
  it('우정여행 3명 예시: 12.12–13(21) → 12.19–20(19) → 12.5–6(17), 민수가 빠지는 12.26–27은 없음', () => {
    const r = recommend(R, 1);
    expect(r.noCommonDate).toBe(false);
    expect(r.items.map((i) => [i.start, i.score, i.missing.length])).toEqual([['2026-12-12', 21, 0], ['2026-12-19', 19, 0], ['2026-12-05', 17, 0]]);
    expect(r.items.map((i) => reasonText(i, R))).toEqual(['3명 모두 가능 · 주용·민수 선호', '2명 가능 · 민수 19일 비선호', '2명 가능 · 수진 5일 비선호']);
  });
  it('선호는 빠지는 사람 수를 넘지 못함: 모두 선호여도 한 명 빠지면 아래로', () => {
    const r = recommend({ 가: { '2026-12-01': 'pref', '2026-12-02': 'pref', '2026-12-08': 'meh', '2026-12-09': 'meh' }, 나: { '2026-12-01': 'pref', '2026-12-02': 'pref', '2026-12-08': 'meh', '2026-12-09': 'meh' }, 다: { '2026-12-08': 'ok', '2026-12-09': 'ok' } }, 1);
    expect(r.items[0]).toMatchObject({ start: '2026-12-08', score: 14, missing: [], meh: ['가', '나'] });
    expect(r.items.find((i) => i.start === '2026-12-01')).toBeUndefined(); // 모두 가능한 날이 있으면 빠지는 날은 안 보임
  });
  it('모두 선호면 "모두 선호", 셋 이상이면 "N명 선호", 비선호는 섞이면 모두 가능이 아님', () => {
    const all = { 가: { '2026-12-01': 'pref', '2026-12-02': 'pref' }, 나: { '2026-12-01': 'pref', '2026-12-02': 'pref' } } as Responses;
    expect(reasonText(recommend(all, 1).items[0], all)).toBe('2명 모두 가능 · 모두 선호');
    const four = { 가: { '2026-12-01': 'pref', '2026-12-02': 'ok' }, 나: { '2026-12-01': 'pref', '2026-12-02': 'ok' }, 다: { '2026-12-01': 'ok', '2026-12-02': 'pref' }, 라: { '2026-12-01': 'ok', '2026-12-02': 'ok' } } as Responses;
    const it4 = recommend(four, 1).items[0];
    expect([it4.allOk, it4.score, reasonText(it4, four)]).toEqual([true, 27, '4명 모두 가능 · 3명 선호']);
    const mixed = { 가: { '2026-12-01': 'pref', '2026-12-02': 'meh' }, 나: { '2026-12-01': 'ok', '2026-12-02': 'ok' } } as Responses;
    const im = recommend(mixed, 1).items[0];
    expect([im.allOk, im.pref, reasonText(im, mixed)]).toEqual([false, [], '1명 가능 · 가 2일 비선호']);
  });
});

describe('강릉 3명 흐름 (우정여행)', () => {
  const now = Date.parse('2026-11-24T16:00:00+09:00');
  it('요청 → 수진 · 민수 응답 → 추천안 → 투표 → 1위 확정', () => {
    let dc = initialDc(now);
    dc = startCoordination(dc, 'woojeong', 1, 24, SAMPLE.주용, now);
    expect(dateStatus(getRoom(dc, 'woojeong')!)).toBe('collecting');
    dc = submitResponse(dc, 'woojeong', SAMPLE.수진, now, '수진');
    dc = submitResponse(dc, 'woojeong', SAMPLE.민수, now, '민수');
    const room = getRoom(dc, 'woojeong')!;
    expect(dateStatus(room)).toBe('voting');
    expect(room.coordination!.result!.items[0]).toMatchObject({ start: '2026-12-12', end: '2026-12-13', allOk: true });
    dc = castVote(dc, 'woojeong', 1, '수진');
    dc = castVote(dc, 'woojeong', 2, '민수');
    dc = castVote(dc, 'woojeong', 1, '주용');
    expect(getRoom(dc, 'woojeong')!.confirmed).toMatchObject({ start: '2026-12-12', how: 'vote', topVotes: 2, voters: 3 });
  });
  it('총무가 지금 마감하면 민수는 빠지고 투표도 못 함', () => {
    let dc = initialDc(now);
    dc = startCoordination(dc, 'woojeong', 1, 24, SAMPLE.주용, now);
    dc = submitResponse(dc, 'woojeong', SAMPLE.수진, now, '수진');
    dc = closeByStarter(dc, 'woojeong', now);
    const c = getRoom(dc, 'woojeong')!.coordination!;
    expect(c.closed).toMatchObject({ how: 'starter', excluded: ['민수'] });
    expect(castVote(dc, 'woojeong', 1, '민수')).toBe(dc);
  });
});

describe('채팅 목록 (v0.4)', () => {
  const now = Date.parse('2026-11-24T17:20:00+09:00');
  it('처음: 동기 여행 방은 없음(11/30), 우정여행 0, 마지막 줄', () => {
    const dc = initialDc(now);
    expect(getRoom(dc, 'dongi')).toBeUndefined();
    expect(unreadOf(dc, getRoom(dc, 'woojeong')!)).toBe(0);
    expect(totalUnread(dc)).toBe(0);
    expect(previewOf(getRoom(dc, 'woojeong')!)).toBe('내가 날짜조율 올릴게');
  });
  it('봇의 말은 안 읽은 수로, 방을 열면 읽음, 내 말은 세지 않음', () => {
    let dc = initialDc(now);
    dc = stamp(startCoordination(dc, 'woojeong', 1, 24, SAMPLE.주용, now), now);
    dc = markSeen(dc, 'woojeong');
    dc = stamp(submitResponse(dc, 'woojeong', SAMPLE.수진, now + 3000, '수진', '나 입력했어!'), now + 3000);
    const room = getRoom(dc, 'woojeong')!;
    expect(unreadOf(dc, room)).toBe(1);
    expect(previewOf(room)).toBe('수진: 나 입력했어!');
    expect(lastAt(room)).toBe(now + 3000);
    dc = markSeen(dc, 'woojeong');
    expect(unreadOf(dc, getRoom(dc, 'woojeong')!)).toBe(0);
    expect(markSeen(dc, 'woojeong')).toBe(dc);
  });
  it('시각 글자', () => {
    expect(chatTime(now, now)).toBe('오후 5:20');
    expect(chatTime(Date.parse('2026-11-24T09:05:00+09:00'), now)).toBe('오전 9:05');
    expect(chatTime(Date.parse('2026-11-23T23:00:00+09:00'), now)).toBe('어제');
    expect(chatTime(Date.parse('2026-11-20T10:00:00+09:00'), now)).toBe('11.20');
  });
});
