// AtoA 시연 데모 · 정산 계산 테스트 · 261127 v1.2
import { describe, expect, it } from 'vitest';
import { balances, ledger, mineOf, minTransfers, sharesOf } from './calc';
import { ME_ID, SETTLE_GROUPS } from '../data/social';
import { SOCIAL0 } from '../state/store';
import { between, groupsOf, myLeft } from './view';

const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);

describe('지출 나누기', () => {
  it('전원이 똑같이, 남는 1원 단위는 낸 사람 몫', () => {
    const sh = sharesOf({ id: 'x', title: 't', amount: 10000, by: 'A' }, ['A', 'B', 'C']);
    expect(sh).toEqual({ A: 3334, B: 3333, C: 3333 });
    expect(sum(sh)).toBe(10000);
  });
  it('나눈 사람만 몫을 가짐', () => {
    const sh = sharesOf({ id: 'x', title: 't', amount: 9000, by: 'A', among: ['B', 'C'] }, ['A', 'B', 'C']);
    expect(sh).toEqual({ B: 4500, C: 4500 });
  });
  it('받을 돈과 보낼 돈의 합은 0', () => {
    const b = balances(['A', 'B', 'C'], [{ id: '1', title: 't', amount: 10000, by: 'A' }, { id: '2', title: 't', amount: 7001, by: 'B', among: ['A', 'B'] }]);
    expect(sum(b)).toBe(0);
  });
});

describe('송금 횟수 줄이기', () => {
  it('금액이 딱 맞는 짝을 먼저 이음', () => {
    const t = minTransfers({ A: 18500, B: -18500, C: 12000, D: -12000 });
    expect(t).toEqual([{ from: 'B', to: 'A', amount: 18500 }, { from: 'D', to: 'C', amount: 12000 }]);
  });
  it('사람 수 - 1번을 넘지 않고, 다 보내면 0', () => {
    const bal = { A: 30000, B: -5000, C: -10000, D: -15000 };
    const t = minTransfers(bal);
    expect(t.length).toBeLessThanOrEqual(3);
    const after = balances(['A', 'B', 'C', 'D'], [], t);
    for (const k of Object.keys(bal)) expect(bal[k as 'A'] + after[k]).toBe(0);
  });
  it('남은 것이 없으면 빈 목록', () => {
    expect(minTransfers({ A: 0, B: 0 })).toEqual([]);
  });
});

describe('시연 값 (참고 디자인의 금액)', () => {
  const groups = groupsOf(SOCIAL0);
  const sokcho = groups.find((g) => g.id === 'sokcho')!;
  it('속초 여행: 12건 · 총 512,000원 · 1인 128,000원', () => {
    expect(sokcho.expenses.length).toBe(12);
    expect(sokcho.total).toBe(512000);
    expect(sokcho.perHead).toBe(128000);
    expect(ledger(sokcho.members, sokcho.expenses).paid[ME_ID]).toBe(146500);
  });
  it('속초 여행: 남은 송금은 지훈 → 나 18,500원 하나 (서연 → 민지는 끝남)', () => {
    expect(sokcho.left).toEqual([{ from: '지훈', to: ME_ID, amount: 18500 }]);
    expect(sokcho.done.length).toBe(1);
  });
  it('내 남은 정산: 받을 돈 18,500원 1명 · 보낼 돈 6,000원 1명', () => {
    const m = myLeft(groups);
    expect([m.recv, m.recvN, m.send, m.sendN]).toEqual([18500, 1, 6000, 1]);
    expect(between(sokcho, '지훈')).toEqual({ dir: 'recv', amount: 18500 });
    expect(between(groups.find((g) => g.id === 'euljiro'), '민지')).toEqual({ dir: 'send', amount: 6000 });
  });
  it('보냈어요를 누르면 남은 정산에서 빠짐', () => {
    const after = groupsOf({ ...SOCIAL0, pays: [{ g: 'euljiro', from: ME_ID, to: '민지', amount: 6000, when: '방금' }] });
    expect(myLeft(after).send).toBe(0);
    expect(after.find((g) => g.id === 'euljiro')!.left).toEqual([]);
  });
  it('지출을 더하면 그 모임의 송금이 생김', () => {
    const after = groupsOf({ ...SOCIAL0, expenses: { friday: [{ id: 'n1', title: '저녁', amount: 80000, by: ME_ID }] } });
    const fri = after.find((g) => g.id === 'friday')!;
    expect(fri.left.length).toBe(3);
    expect(mineOf(fri.left, ME_ID).recv).toBe(60000);
  });
  it('처음 값의 모임마다 받을 돈과 보낼 돈이 맞아떨어짐', () => {
    for (const g of SETTLE_GROUPS) expect(sum(balances(g.members, g.expenses, g.payments))).toBe(0);
  });
});
