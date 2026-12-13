// AtoA 시연 데모 · 261125 v0.8 · 11_날짜조율_개발테스트(261116 v0.1)의 domain/phrases.ts를 옮김 (v0.2)
// v0.8: 애매 → 비선호, '돼요' → '가능', 모두 가능한 안에 선호한 사람을 붙임 (날짜조율명세 v0.5)
// 추천안에 붙는 근거 문구 (docs/04 "근거 문구", 화면에 그려진 대로).

import { addDays, dayNumber, diffDays } from './dates';
import type { RecItem, Responses } from './recommend';

/** 사람들과 그 표시(비선호 · 선호). 한 사람이 하루뿐이면 날짜까지: "민수 19일 비선호" */
function markPhrase(item: RecItem, who: string[], mark: 'meh' | 'pref', word: string, responses: Responses): string {
  if (who.length === 1) {
    const person = who[0];
    const span = diffDays(item.start, item.end) + 1;
    const days = Array.from({ length: span }, (_, i) => addDays(item.start, i)).filter((d) => responses[person]?.[d] === mark);
    if (days.length === 1) return `${person} ${dayNumber(days[0])}일 ${word}`;
    return `${person} ${word}`;
  }
  return `${who.join('·')} ${word}`;
}
const mehPhrase = (item: RecItem, responses: Responses) => markPhrase(item, item.meh, 'meh', '비선호', responses);

/** 모두 가능한 안에 붙는 선호: 모두면 "모두 선호", 두 명까지 이름, 세 명부터 "N명 선호" */
function prefPhrase(item: RecItem, total: number, responses: Responses): string {
  const n = item.pref.length;
  if (n === 0) return '';
  if (n === total) return ' · 모두 선호';
  if (n >= 3) return ` · ${n}명 선호`;
  return ' · ' + markPhrase(item, item.pref, 'pref', '선호', responses);
}

/** 예: "3명 모두 가능 · 주용·민수 선호", "2명 가능 · 민수 19일 비선호", "민수 빠짐 · 나머지 2명 가능" */
export function reasonText(item: RecItem, responses: Responses): string {
  const total = Object.keys(responses).length;
  if (item.allOk) return `${total}명 모두 가능${prefPhrase(item, total, responses)}`;
  if (item.missing.length === 0) {
    return `${total - item.meh.length}명 가능 · ${mehPhrase(item, responses)}`;
  }
  if (item.missing.length === 1) {
    if (item.meh.length === 0) return `${item.missing[0]} 빠짐 · 나머지 ${total - 1}명 가능`;
    return `${item.missing[0]} 빠짐 · ${mehPhrase(item, responses)}`;
  }
  // 두 명 이상 빠지면 이름만 적는다 (디자인 Room-NoCommon)
  return `${item.missing.join(' · ')} 빠짐`;
}

const COUNT_WORDS = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'];

/** "한 명 빠짐", "두 명 빠짐" */
export function missingGroupLabel(count: number): string {
  const word = COUNT_WORDS[count];
  return word ? `${word} 명 빠짐` : `${count}명 빠짐`;
}
