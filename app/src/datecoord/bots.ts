// AtoA 시연 데모 · 날짜조율 봇 (수진 · 민수) · 261124 v0.2
// 방문자 혼자서도 조율 → 마감 → 추천안 → 투표 → 확정까지 볼 수 있게, 일행의 응답과 투표를 몇 초 뒤에 대신 넣는다 (명세 07 v0.2의 7.4)
import { useEffect, useRef } from 'react';
import { useStore } from '../state/store';
import { castVote, extendDeadline, getRoom, ME, SAMPLE, say, submitResponse, type Dc, type PersonId } from './model';

const BOTS: PersonId[] = ['수진', '민수'];

export function useDcBots() {
  const { s, d } = useStore();
  const planned = useRef(new Set<string>());
  useEffect(() => {
    const dc = s.dc;
    const epoch = dc.epoch;
    // 처음부터(초기화) 뒤에는 앞 판의 예약이 새 판을 건드리지 않게 판 번호(epoch)를 확인
    const plan = (key: string, ms: number, f: (x: Dc) => Dc) => {
      const id = `${epoch}:${key}`;
      if (planned.current.has(id)) return;
      planned.current.add(id);
      window.setTimeout(() => d({ t: 'dc', f: (x) => (x.epoch === epoch ? f(x) : x) }), ms);
    };
    for (const room of dc.rooms) {
      const c = room.coordination;
      if (!c) continue;
      const k = `${room.id}:${c.requestedAt}`;
      const stillCollecting = (x: Dc) => getRoom(x, room.id)?.coordination?.phase === 'collecting';
      if (c.phase === 'collecting') {
        if (c.starter === ME) {
          if (!('수진' in c.responses)) plan(`${k}:수진:r`, 3000, (x) => submitResponse(x, room.id, SAMPLE.수진, Date.now(), '수진', '나 입력했어!'));
          if (!('민수' in c.responses)) {
            // 시안의 지훈 역할: 근무표가 안 나와 마감을 3일 미루고, 수진이 재촉하고, 늦게 입력
            const waiting = (x: Dc) => stillCollecting(x) && !('민수' in getRoom(x, room.id)!.coordination!.responses);
            plan(`${k}:민수:ext`, 6000, (x) => (waiting(x) ? extendDeadline(x, room.id, 3, '근무표 대기', '민수') : x));
            plan(`${k}:수진:nudge`, 8500, (x) => (waiting(x) ? say(x, room.id, '수진', '민수야 근무표 나오면 바로 입력해 줘!') : x));
            plan(`${k}:민수:r`, 18000, (x) => submitResponse(x, room.id, SAMPLE.민수, Date.now(), '민수', '입력했어, 늦어서 미안'));
          }
        } else if (ME in c.responses) {
          // 다른 사람이 시작한 조율: 내가 입력을 마치면 남은 봇이 응답
          for (const b of BOTS) {
            if (!(b in c.responses)) plan(`${k}:${b}:r`, 4000, (x) => submitResponse(x, room.id, SAMPLE[b], Date.now(), b, '나도 입력했어'));
          }
        }
      }
      if (c.phase === 'voting' && c.result && c.result.items.length) {
        const n = c.result.items.length;
        if ('수진' in c.responses && !('수진' in c.votes)) plan(`${k}:수진:v`, 4000, (x) => castVote(x, room.id, 1, '수진'));
        if ('민수' in c.responses && !('민수' in c.votes)) plan(`${k}:민수:v`, 7000, (x) => castVote(x, room.id, n >= 2 ? 2 : 1, '민수'));
      }
    }
  }, [s.dc, d]);
}
