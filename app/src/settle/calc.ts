// AtoA 시연 데모 · 정산 계산 · 261127 v1.2
// (지출, 보낸 돈) → 사람마다 받을 돈 · 보낼 돈 → 송금 횟수가 가장 적은 송금 목록. 화면과 분리된 순수 함수 (calc.test.ts)
// 돈은 원 단위 정수. 나누고 남는 1원 단위는 낸 사람 몫에 붙인다

export interface Expense {
  id: string;
  title: string;
  amount: number;
  by: string; // 낸 사람
  among?: string[]; // 나눈 사람. 비우면 모임 전원
  day?: string; // 화면에 묶어 보일 날짜 글자
}
export interface Payment { g: string; from: string; to: string; amount: number; when: string }
export interface Transfer { from: string; to: string; amount: number }
export type Balances = Record<string, number>; // + 받을 돈, − 보낼 돈

/** 지출 하나를 나눈 사람별 몫 */
export function sharesOf(e: Expense, members: string[]): Record<string, number> {
  const among = e.among && e.among.length ? e.among : members;
  const base = Math.floor(e.amount / among.length);
  const rest = e.amount - base * among.length;
  const holder = among.includes(e.by) ? e.by : among[0];
  const out: Record<string, number> = {};
  for (const m of among) out[m] = base + (m === holder ? rest : 0);
  return out;
}

/** 사람마다 낸 돈 · 내 몫 */
export function ledger(members: string[], expenses: Expense[]) {
  const paid: Record<string, number> = {};
  const share: Record<string, number> = {};
  for (const m of members) { paid[m] = 0; share[m] = 0; }
  let total = 0;
  for (const e of expenses) {
    total += e.amount;
    paid[e.by] = (paid[e.by] || 0) + e.amount;
    const sh = sharesOf(e, members);
    for (const m of Object.keys(sh)) share[m] = (share[m] || 0) + sh[m];
  }
  return { total, paid, share };
}

/** 받을 돈(+) · 보낼 돈(−). 이미 보낸 돈(payments)은 빼고 남은 것만 */
export function balances(members: string[], expenses: Expense[], payments: Pick<Payment, 'from' | 'to' | 'amount'>[] = []): Balances {
  const { paid, share } = ledger(members, expenses);
  const bal: Balances = {};
  for (const m of new Set([...members, ...Object.keys(paid), ...Object.keys(share)])) bal[m] = (paid[m] || 0) - (share[m] || 0);
  for (const p of payments) {
    bal[p.from] = (bal[p.from] || 0) + p.amount;
    bal[p.to] = (bal[p.to] || 0) - p.amount;
  }
  return bal;
}

/** 송금 횟수가 가장 적게: 금액이 딱 맞는 짝부터 잇고, 나머지는 큰 금액끼리 잇는다 */
export function minTransfers(bal: Balances): Transfer[] {
  const debt = Object.entries(bal).filter(([, v]) => v < 0).map(([who, v]) => ({ who, v: -v }));
  const cred = Object.entries(bal).filter(([, v]) => v > 0).map(([who, v]) => ({ who, v }));
  const out: Transfer[] = [];
  for (const d of debt) {
    const c = cred.find((x) => x.v === d.v && x.v > 0);
    if (c && d.v > 0) {
      out.push({ from: d.who, to: c.who, amount: d.v });
      c.v = 0;
      d.v = 0;
    }
  }
  const big = (a: { v: number }, b: { v: number }) => b.v - a.v;
  for (;;) {
    const d = debt.filter((x) => x.v > 0).sort(big)[0];
    const c = cred.filter((x) => x.v > 0).sort(big)[0];
    if (!d || !c) break;
    const amount = Math.min(d.v, c.v);
    out.push({ from: d.who, to: c.who, amount });
    d.v -= amount;
    c.v -= amount;
  }
  return out;
}

/** 한 사람 기준으로 남은 정산 모으기 */
export function mineOf(transfers: Transfer[], me: string) {
  let recv = 0, send = 0, recvN = 0, sendN = 0;
  for (const t of transfers) {
    if (t.to === me) { recv += t.amount; recvN += 1; }
    if (t.from === me) { send += t.amount; sendN += 1; }
  }
  return { recv, send, recvN, sendN };
}

export const won = (n: number) => n.toLocaleString('ko-KR') + '원';
export const keyOf = (g: string, t: Pick<Transfer, 'from' | 'to'>) => `${g}:${t.from}>${t.to}`;
