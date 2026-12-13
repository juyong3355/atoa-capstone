// AtoA 시연 데모 · 추천안 계산 도우미 · 261125 v1.1 (v1.1: 공동 계획은 계획하기 때의 안으로)
// 규칙 엔진 전 단계: 시안의 동선에서 13에서 뺀 곳을 지우고, 기준별 예시 숫자를 붙인다
import { place } from '../data/places';
import { N1, N2, N2_ALL, weightStats } from '../data/plans';
import { useStore, type State } from '../state/store';

export interface PlanView {
  i: number;
  order: string;
  name: string; // v2.3: 가중치 이름 (균형 · 이동시간 우선 …)
  w: number;
  desc: string;
  st: { n: number; move: string; fare: string; per: string; leftOut: boolean };
  n1: string[];
  n2: string[];
  leftOut: string[];
  why: string;
  included: number;
}

export const included = (s: State) => s.picks.filter(([n]) => !s.excluded.includes(n)).map(([n]) => n);

export function planOf(s: State, i: number): PlanView {
  // v2.3: 선택안 i의 가중치로 숫자를 셈
  const w = (s.wts || [50, 20, 80])[i];
  const base = weightStats(w);
  const inc = included(s);
  // 넣을 곳(13)에서 뺀 곳은 처음부터 없고, 기준에 따라 넣지 못한 곳(drop)은 '넣지 못한 곳'으로 알림
  const leftOut = base.drop.filter((n) => inc.includes(n));
  const keep = (n: string) => inc.includes(n) && !leftOut.includes(n);
  const n1 = N1.filter(keep);
  const n2 = (base.drop.length ? N2 : N2_ALL).filter(keep);
  return {
    i,
    order: `선택안 ${i + 1}`,
    name: base.label,
    w,
    desc: base.desc,
    st: { n: Math.max(0, inc.length - leftOut.length), move: base.move, fare: base.fare, per: base.per, leftOut: leftOut.length > 0 },
    n1,
    n2,
    leftOut,
    why: base.why,
    included: inc.length,
  };
}

export function usePlan(i?: number): PlanView {
  const { s } = useStore();
  return planOf(s, i ?? s.plan);
}

/** v1.1: 공동 계획 = '이 동선으로 계획하기'를 누른 때의 안 (그 뒤 AI 동선을 다시 둘러봐도 그대로). 없으면 지금 보는 안 */
export function groupPlanOf(s: State): PlanView {
  const g = s.gplan;
  return g ? planOf({ ...s, excluded: g.excluded, wts: g.wts || s.wts }, g.i) : planOf(s, s.plan);
}
export function useGroupPlan(): PlanView {
  const { s } = useStore();
  return groupPlanOf(s);
}

export const routeText = (names: string[]) => names.map((n) => place(n).short || n);
