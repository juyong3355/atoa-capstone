// AtoA 시연 데모 · 261124 v0.2 · 11_날짜조율_개발테스트(261116 v0.1)의 domain/dates.ts를 그대로 옮김
// 날짜 도우미. 날짜는 'YYYY-MM-DD' 문자열, 시각은 ms(epoch)로 다룬다.
// 화면의 시각은 브라우저 시간대와 무관하게 한국 시간(+09:00)으로 보여 준다.

export const DAY_MS = 24 * 60 * 60 * 1000;
export const HOUR_MS = 60 * 60 * 1000;
export const MIN_MS = 60 * 1000; // v0.4 (시연 앱에서 더함)
const KST_OFFSET = 9 * HOUR_MS;
const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const DOW_LONG = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];

const pad = (n: number) => String(n).padStart(2, '0');

export function parseISO(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function toISO(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function addDays(iso: string, n: number): string {
  return toISO(parseISO(iso) + n * DAY_MS);
}

export function diffDays(start: string, end: string): number {
  return Math.round((parseISO(end) - parseISO(start)) / DAY_MS);
}

export function dowIndex(iso: string): number {
  return new Date(parseISO(iso)).getUTCDay();
}

const monthOf = (iso: string) => Number(iso.slice(5, 7));
const dayOf = (iso: string) => Number(iso.slice(8, 10));

/** "12.12" */
export function md(iso: string): string {
  return `${monthOf(iso)}.${dayOf(iso)}`;
}

/** "12.12 (토)" */
export function mdDow(iso: string): string {
  return `${md(iso)} (${DOW[dowIndex(iso)]})`;
}

/** 확정 카드의 큰 글자: "12.12 (토) – 12.13 (일)" */
export function rangeLong(start: string, end: string): string {
  return `${mdDow(start)} – ${mdDow(end)}`;
}

/** 추천안 줄: "12.12 (토) – 13 (일)". 달이 바뀌면 "12.31 (목) – 1.1 (금)" */
export function rangeCard(start: string, end: string): string {
  if (monthOf(start) === monthOf(end)) {
    return `${mdDow(start)} – ${dayOf(end)} (${DOW[dowIndex(end)]})`;
  }
  return rangeLong(start, end);
}

/** 짧은 표기: "12.12–13". 달이 바뀌면 "12.31–1.1" */
export function rangeShort(start: string, end: string): string {
  if (start === end) return md(start);
  if (monthOf(start) === monthOf(end)) return `${md(start)}–${dayOf(end)}`;
  return `${md(start)}–${md(end)}`;
}

/** "1박 2일" */
export function nightsLabel(nights: number): string {
  return `${nights}박 ${nights + 1}일`;
}

/** "12월 26일 (토)" */
export function monthDayLabel(iso: string): string {
  return `${monthOf(iso)}월 ${dayOf(iso)}일 (${DOW[dowIndex(iso)]})`;
}

/** 읽기 도구용: "12월 26일 토요일" */
export function ariaDay(iso: string): string {
  return `${monthOf(iso)}월 ${dayOf(iso)}일 ${DOW_LONG[dowIndex(iso)]}`;
}

export function dayNumber(iso: string): number {
  return dayOf(iso);
}

// ── 달(YYYY-MM) ──

export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

/** "2026년 12월" */
export function monthTitle(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return `${y}년 ${m}월`;
}

export function daysOfMonth(month: string): string[] {
  const [y, m] = month.split('-').map(Number);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => `${month}-${pad(i + 1)}`);
}

// ── 시각 (한국 시간) ──

/** 그 시각의 한국 날짜 'YYYY-MM-DD' */
export function kstDate(ms: number): string {
  return toISO(ms + KST_OFFSET);
}

function kstTime(ms: number): string {
  const d = new Date(ms + KST_OFFSET);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** "11.17 (화) 21:10" */
export function dateTimeLabel(ms: number): string {
  return `${mdDow(kstDate(ms))} ${kstTime(ms)}`;
}

/** "11.20 (금)" */
export function dateLabel(ms: number): string {
  return mdDow(kstDate(ms));
}

/** "23시간 남음". 1시간 미만은 분, 이틀 이상은 일 단위 */
export function remainLabel(deadline: number, now: number): string {
  const left = Math.max(0, deadline - now);
  if (left < HOUR_MS) return `${Math.max(1, Math.ceil(left / 60000))}분 남음`;
  if (left < 2 * DAY_MS) return `${Math.floor(left / HOUR_MS)}시간 남음`;
  return `${Math.floor(left / DAY_MS)}일 남음`;
}

// ── v0.4 시연 앱에서 더함: 채팅 목록의 시각 ──
/** 오늘이면 "오후 5:21", 어제면 "어제", 그 전이면 "11.22" (한국 시간) */
export function chatTime(ms: number, now: number): string {
  const d = kstDate(ms);
  const t = kstDate(now);
  if (d === t) {
    const k = new Date(ms + 9 * HOUR_MS);
    const h = k.getUTCHours();
    const m = String(k.getUTCMinutes()).padStart(2, '0');
    return `${h < 12 ? '오전' : '오후'} ${h % 12 === 0 ? 12 : h % 12}:${m}`;
  }
  if (addDays(d, 1) === t) return '어제';
  return md(d);
}
