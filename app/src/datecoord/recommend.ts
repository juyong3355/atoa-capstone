// AtoA 시연 데모 · 261125 v0.8 · 11_날짜조율_개발테스트(261116 v0.1)의 domain/recommend.ts를 옮김 (v0.2)
// v0.8: 응답 4단계(선호 · 가능 · 비선호 · 불가능), 점수 선호 4 · 가능 3 · 비선호 2 · 불가능 0 (날짜조율명세 v0.5, 앱 댓글 11/25)
// 추천 계산과 투표 확정 (명세 v0.5의 7.5, docs/04). 화면과 분리된 순수 함수다.
// data/recommend_reference.py 와 같은 입력에 같은 결과를 낸다.

import { addDays } from './dates';

/** 선호(pref) · 가능(ok) · 비선호(meh). 칠하지 않은 날은 불가능(no) */
export type Mark = 'pref' | 'ok' | 'meh';
/** 한 사람의 응답. 칠하지 않은 날은 불가능이다. */
export type Marks = Record<string, Mark>;
/** 응답을 마친 사람들의 응답. 응답하지 않아 빠진 사람은 넣지 않는다. */
export type Responses = Record<string, Marks>;

export interface RecItem {
  start: string;
  end: string;
  score: number;
  /** 빠지는 사람: 구간 중 하루라도 불가능 */
  missing: string[];
  /** 비선호가 섞인 사람 (빠지지는 않음) */
  meh: string[];
  /** 선호한 날이 있고 비선호 · 불가능이 없는 사람 */
  pref: string[];
  allOk: boolean;
}

export interface RecResult {
  noCommonDate: boolean;
  items: RecItem[];
}

export const SCORE = { pref: 4, ok: 3, meh: 2, no: 0 } as const; // 선호 4, 가능 3, 비선호 2, 불가능 0 (가능 · 비선호 · 불가능은 옛 돼요 · 애매해요 · 안 돼요와 같은 값)
export const MAX_RECOMMEND = 3;

export function recommend(responses: Responses, nights: number): RecResult {
  const people = Object.keys(responses);
  const painted = [...new Set(people.flatMap((p) => Object.keys(responses[p])))].sort();
  if (people.length === 0 || painted.length === 0) {
    return { noCommonDate: true, items: [] };
  }

  const span = nights + 1;
  // 임시 규칙: 후보의 범위는 누군가 칠한 가장 이른 날부터 가장 늦은 날까지다
  const first = painted[0];
  const last = painted[painted.length - 1];

  const items: RecItem[] = [];
  for (let start = first; addDays(start, span - 1) <= last; start = addDays(start, 1)) {
    const days = Array.from({ length: span }, (_, i) => addDays(start, i));
    let score = 0;
    const missing: string[] = [];
    const meh: string[] = [];
    const pref: string[] = [];
    for (const p of people) {
      const states: (Mark | 'no')[] = days.map((d) => responses[p][d] ?? 'no'); // 칠하지 않은 날은 불가능
      for (const s of states) score += SCORE[s];
      if (states.includes('no')) missing.push(p); // 하루라도 불가능이면 그 구간에서 빠짐
      else if (states.includes('meh')) meh.push(p); // 비선호는 빠지지 않고 점수만 낮다
      else if (states.includes('pref')) pref.push(p);
    }
    if (missing.length < people.length) {
      // 전원이 빠지는 구간은 후보가 아니다
      items.push({
        start: days[0],
        end: days[days.length - 1],
        score,
        missing,
        meh,
        pref,
        allOk: missing.length === 0 && meh.length === 0,
      });
    }
  }

  // 빠지는 사람이 적은 순 → 점수 높은 순 → 날짜 빠른 순
  items.sort(
    (a, b) =>
      a.missing.length - b.missing.length ||
      b.score - a.score ||
      (a.start < b.start ? -1 : a.start > b.start ? 1 : 0),
  );

  const common = items.filter((c) => c.missing.length === 0);
  if (common.length > 0) {
    // 임시 규칙: 모두 가능한 날짜만 최대 3개 보여 준다. 1개뿐이어도 다른 날짜로 채우지 않는다
    return { noCommonDate: false, items: common.slice(0, MAX_RECOMMEND) };
  }
  return { noCommonDate: true, items: items.slice(0, MAX_RECOMMEND) };
}

/**
 * votes: 각 투표자가 고른 추천안의 순위(1부터). count: 추천안 개수.
 * 표가 가장 많은 안이 확정된다. 동점이면 추천 순위가 높은(위쪽) 안. 반환: 확정된 순위.
 */
export function decide(votes: number[], count: number): number {
  const tally = Array.from({ length: count }, () => 0);
  for (const v of votes) tally[v - 1] += 1;
  const best = Math.max(...tally);
  return tally.indexOf(best) + 1;
}

/** 순위별 득표수 */
export function tallyVotes(votes: number[], count: number): number[] {
  const tally = Array.from({ length: count }, () => 0);
  for (const v of votes) tally[v - 1] += 1;
  return tally;
}
