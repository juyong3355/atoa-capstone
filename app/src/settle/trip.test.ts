// AtoA 시연 데모 · 여행방 정산 계산 테스트 · 261129 v2.3
import { describe, expect, it } from 'vitest';
import { myLines, shareOf, TRIP_SETTLE0, type Receipt } from './trip';

describe('여행방 정산 (나를 기준)', () => {
  it('처음 영수증: 숙박은 내가 내서 수진 · 민수에게 받고, 렌터카는 수진이 내서 수진에게 보냄', () => {
    const ls = myLines(TRIP_SETTLE0.receipts);
    expect(ls.filter((l) => l.dir === 'recv').map((l) => [l.from, l.amount])).toEqual([['수진', 78670], ['민수', 78670]]);
    expect(ls.filter((l) => l.dir === 'send').map((l) => [l.to, l.amount])).toEqual([['수진', 39330]]);
  });
  it('내가 나누지 않은 영수증은 내 목록에 없음', () => {
    const r: Receipt = { id: 'x', payer: '수진', cat: '음식', title: '야식', amount: 20000, split: ['수진', '민수'], when: '' };
    expect(myLines([r])).toEqual([]);
    expect(shareOf(r)).toBe(10000);
  });
});
