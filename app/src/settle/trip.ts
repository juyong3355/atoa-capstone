// AtoA 시연 데모 · 여행방 정산 계산 · 261129 v2.3
// 여행방(강릉 해맞이 여행)에서 올린 영수증마다 '누가 냈고 누구와 나눴는지'로 나를 기준 송금 줄을 만든다.
// 항목(영수증)마다 따로 보여 준다 — 어떤 항목에 대해 누구에게 얼마를 보내는지가 보이도록 (상계하지 않음)
import { ME, type Who } from '../data/places';

export type Cat = '숙박' | '교통' | '음식' | '항공' | '관광·체험' | '기타';
export const CATS: Cat[] = ['숙박', '교통', '음식', '항공', '관광·체험', '기타'];
// 분류 3D 아이콘 (public/img/ic-*.png)
export const CAT_IMG: Record<Cat, string> = { 숙박: 'stay', 교통: 'move', 음식: 'food', 항공: 'air', '관광·체험': 'act', 기타: 'pay' };

export interface Receipt {
  id: string;
  payer: Who;
  cat: Cat;
  title: string; // 상호 · 내용
  amount: number;
  split: Who[]; // 나눈 사람 (낸 사람 포함)
  img?: string; // 줄인 영수증 사진 (data URL, 이 기기에만)
  when: string;
  sample?: boolean; // 시연 예시 값으로 채운 것
}

export interface TripSettle { receipts: Receipt[]; cleared: string[] }

// 한 사람 몫: 10원 단위로 반올림. 남는 돈은 낸 사람이 안음
export const shareOf = (r: Receipt) => Math.round(r.amount / Math.max(1, r.split.length) / 10) * 10;

export interface Line { key: string; r: Receipt; from: Who; to: Who; amount: number; dir: 'send' | 'recv' }

/** 나를 기준 송금 줄 (낸 사람이 나면 다른 사람 → 나, 다른 사람이 냈고 내가 나눴으면 나 → 낸 사람) */
export function myLines(rs: Receipt[]): Line[] {
  const out: Line[] = [];
  for (const r of rs) {
    const a = shareOf(r);
    if (r.payer === ME) {
      for (const w of r.split) if (w !== ME) out.push({ key: `${r.id}:${w}>${ME}`, r, from: w, to: ME, amount: a, dir: 'recv' });
    } else if (r.split.includes(ME)) {
      out.push({ key: `${r.id}:${ME}>${r.payer}`, r, from: ME, to: r.payer, amount: a, dir: 'send' });
    }
  }
  return out;
}

// 처음 영수증 2장 (여행 전에 미리 낸 숙소 · 렌터카 예약). 금액은 시연 예시
export const TRIP_SETTLE0: TripSettle = {
  receipts: [
    { id: 'r0', payer: '주용', cat: '숙박', title: '탑스텐 호텔 · 12.31–1.1 객실', amount: 236000, split: ['주용', '수진', '민수'], when: '11.20', sample: true },
    { id: 'r1', payer: '수진', cat: '교통', title: '렌터카 · 1박 2일', amount: 118000, split: ['주용', '수진', '민수'], when: '11.24', sample: true },
  ],
  cleared: [],
};

// 영수증을 읽은 결과 대신 쓰는 예시 (시연: 사진 글자를 읽지 않고 차례로 채움 → 사용자가 고쳐서 저장)
export const SAMPLES: { cat: Cat; title: string; amount: number }[] = [
  { cat: '음식', title: '정동진밥집 · 생선구이 정식', amount: 48000 },
  { cat: '교통', title: '주유소 · 휘발유', amount: 52000 },
  { cat: '음식', title: '고기랑조개랑 · 세트', amount: 87000 },
  { cat: '관광·체험', title: '정동진 레일바이크', amount: 36000 },
  { cat: '음식', title: '카페 · 음료 3잔', amount: 18500 },
];

export const won = (n: number) => n.toLocaleString('ko-KR') + '원';
