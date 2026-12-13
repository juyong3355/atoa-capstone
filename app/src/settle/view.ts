// AtoA 시연 데모 · 정산 화면이 읽는 값 (처음 값 + 사용자가 더한 것 → 계산) · 261127 v1.2
import { ME_ID, SETTLE_GROUPS, type SettleGroup } from '../data/social';
import type { Social } from '../state/store';
import { balances, keyOf, ledger, mineOf, minTransfers, type Payment, type Transfer } from './calc';

export interface GroupView extends SettleGroup {
  total: number;
  perHead: number; // 전원이 똑같이 나눴을 때 1인 금액 (아니면 0)
  left: Transfer[]; // 남은 송금
  done: Payment[]; // 끝난 송금
  paid: Record<string, number>;
  share: Record<string, number>;
}

export function groupsOf(x: Social): GroupView[] {
  const all: SettleGroup[] = [
    ...SETTLE_GROUPS,
    ...x.sgroups.map((g) => ({ ...g, expenses: [], payments: [] })),
  ];
  return all.map((g) => {
    const expenses = [...g.expenses, ...(x.expenses[g.id] || [])];
    const done = [...g.payments, ...x.pays.filter((p) => p.g === g.id)];
    const { total, paid, share } = ledger(g.members, expenses);
    const even = expenses.every((e) => !e.among || e.among.length === g.members.length);
    return { ...g, expenses, total, paid, share, done, perHead: even && g.members.length ? Math.round(total / g.members.length) : 0, left: minTransfers(balances(g.members, expenses, done)) };
  });
}

/** 내가 받거나 보낼 것이 남은 송금 (모임 순서대로) */
export function myLeft(groups: GroupView[], me = ME_ID) {
  const list = groups.flatMap((g) => g.left.filter((t) => t.from === me || t.to === me).map((t) => ({ g, t })));
  return { list, ...mineOf(list.map((x) => x.t), me) };
}

/** 그 친구와 나 사이에 남은 송금 (프로필의 '우리 둘의 여행' 줄) */
export function between(g: GroupView | undefined, friend: string, me = ME_ID): { dir: 'recv' | 'send'; amount: number } | null {
  if (!g) return null;
  const r = g.left.find((t) => t.from === friend && t.to === me);
  if (r) return { dir: 'recv', amount: r.amount };
  const s = g.left.find((t) => t.from === me && t.to === friend);
  return s ? { dir: 'send', amount: s.amount } : null;
}

export const isNudged = (x: Social, g: string, t: Transfer) => x.nudged.includes(keyOf(g, t));
