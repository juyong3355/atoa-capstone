// AtoA 시연 데모 · 날짜조율 공통 부품 (달력 · 시트 · 줄 단추) · 261125 v0.8 (v0.8: 응답 4단계 색)
// 배치는 날짜조율 시안(261117 v0.8), 색 · 글자 · 그림자는 시연 데모 시안(v3.9)의 부품을 씀
import type { CSSProperties, ReactNode } from 'react';
import { Circ, Ic, S, u } from '../ui/kit';
import type { PhotoKey } from '../data/photos';
import type { IconName } from '../ui/iconData';
import { addMonths, daysOfMonth, dowIndex, monthTitle } from './dates';
import { holidays, useLive } from '../api/live';

// v1.2: 공휴일 (한국천문연구원 특일 정보). 못 받으면 undefined → 일요일만 빨강 (원래대로)
const holi = (iso: string): string | undefined => holidays(Number(iso.slice(0, 4)))?.[iso];

// 응답 4단계 색 (시안 v4.5 D1 · D2): 선호 = 진한 파랑 채움, 가능 = 옅은 파랑 채움, 비선호 = 노랑 바탕 + 점선, 불가능 = 표시 없음
export const DC = {
  blue: '#1470B8',
  ink: '#0F5E9C',
  tint: '#E1EEF8',
  okBg: '#CFE3F4',
  okText: '#2F6FA8',
  mehBg: '#FFF1D6',
  mehLine: '#D99A2B',
  mehText: '#7A4B00',
  otherOk: '#7FB0D8',
  good: '#0B6B45',
  sunday: '#C2352B',
  line: '#E6EAEE',
} as const;

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** 달력: 일요일 시작. 날짜 칸 모양은 화면마다 달라 renderDay로 받는다 */
export function Calendar({ month, minMonth, onMonth, renderDay, label }: { month: string; minMonth: string; onMonth: (m: string) => void; renderDay: (iso: string) => ReactNode; label?: string }) {
  useLive();
  const days = daysOfMonth(month);
  const blanks = dowIndex(days[0]);
  const hs = days.map((iso) => [iso, holi(iso)] as const).filter(([, n]) => n);
  const atMin = month <= minMonth;
  return (
    <section className="card" aria-label={label ?? `${monthTitle(month)} 달력`} style={S('padding: 6u 10u 10u; flex: none')}>
      <div className="row" style={S('height: 44u; justify-content: space-between')}>
        <button type="button" className="ib" aria-label="이전 달" disabled={atMin} onClick={() => onMonth(addMonths(month, -1))}>
          <Ic n="back" s={20} />
        </button>
        <h2 className="h3">{monthTitle(month)}</h2>
        <button type="button" className="ib" aria-label="다음 달" onClick={() => onMonth(addMonths(month, 1))}>
          <Ic n="chev" s={20} />
        </button>
      </div>
      <div aria-hidden="true" style={S('display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); height: 24u; align-items: center; font-size: 13u; font-weight: 500')}>
        {WEEKDAYS.map((w, i) => <span key={w} style={{ textAlign: 'center', color: i === 0 ? DC.sunday : '#4F5E6F' }}>{w}</span>)}
      </div>
      <div style={S('display: grid; grid-template-columns: repeat(7, minmax(0, 1fr))')}>
        {Array.from({ length: blanks }, (_, i) => <span key={'b' + i} aria-hidden="true" style={S('height: 52u')} />)}
        {days.map((iso) => renderDay(iso))}
      </div>
      {hs.length ? (
        <div className="wrap t12" style={{ ...S('gap: 4u 10u; padding: 6u 4u 0'), color: DC.sunday }}>
          {hs.map(([iso, n]) => <span key={iso}>{Number(iso.slice(5, 7))}.{Number(iso.slice(8))} {n}</span>)}
        </div>
      ) : null}
    </section>
  );
}

/** 달력 날짜 칸 (원 44u + 아래 점 줄) */
export function DayCell({ label, disabled, onClick, look, dots, children }: { label: string; disabled?: boolean; onClick?: () => void; look: CSSProperties; dots?: ReactNode; children: ReactNode }) {
  return (
    <div style={S('height: 52u; display: flex; flex-direction: column; align-items: center; gap: 1u')}>
      <button type="button" aria-label={label} disabled={disabled} onClick={onClick}
        style={{ width: u(42), height: u(42), boxSizing: 'border-box', padding: 0, borderRadius: 999, fontSize: u(16), fontFamily: 'inherit', ...look }}>
        {children}
      </button>
      <span aria-hidden="true" style={S('height: 6u; display: flex; gap: 3u; justify-content: center')}>{dots}</span>
    </div>
  );
}

export const plainDay = (iso: string): CSSProperties => ({ border: '1.5px solid transparent', background: 'transparent', color: dowIndex(iso) === 0 || holi(iso) ? DC.sunday : '#0E1C2B', fontWeight: 400 });
/** 파랑 채움: 날짜 입력의 가는 날 · 오는 날, 가능한 날 입력의 선호 */
export const okDay: CSSProperties = { border: '1.5px solid transparent', background: DC.blue, color: '#fff', fontWeight: 600 };
export const prefDay = okDay;
export const availDay: CSSProperties = { border: '1.5px solid transparent', background: DC.okBg, color: DC.ink, fontWeight: 600 };
export const mehDay: CSSProperties = { border: `1.5px dashed ${DC.mehLine}`, background: DC.mehBg, color: DC.mehText, fontWeight: 600 };

/** 아래에서 올라오는 시트 (v3.9 .sheet) */
export function Sheet({ title, sub, onClose, children, label }: { title: string; sub?: string; onClose: () => void; children: ReactNode; label?: string }) {
  return (
    <>
      <div className="scrim fadein" onClick={onClose} />
      <section className="sheet slidein" role="dialog" aria-label={label ?? title} style={S('gap: 14u')}>
        <span className="grab" />
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <div className="col grow" style={S('gap: 2u')}>
            <h2 className="h2">{title}</h2>
            {sub ? <span className="t13 sec">{sub}</span> : null}
          </div>
          <button type="button" className="ib" aria-label="닫기" onClick={onClose} style={S('margin: -6u -8u 0 0')}><Ic n="x" s={22} /></button>
        </div>
        {children}
      </section>
    </>
  );
}

/** 아이콘 + 두 줄 + 화살표 줄 단추 (질문 시트의 답, 채팅방 고르기) */
export function ChoiceRow({ icon, photo, title, sub, onClick, right, tint = false }: { icon?: IconName; photo?: PhotoKey; title: ReactNode; sub?: ReactNode; onClick: () => void; right?: ReactNode; tint?: boolean }) {
  return (
    <button type="button" className="opt" onClick={onClick} style={S('padding: 12u 12u 12u 12u; gap: 12u')}>
      {photo ? <Circ size={44} photo={photo} /> : icon ? (
        <span className={'circ' + (tint ? ' tint' : '')} style={S('width: 44u; height: 44u; color: #0F5E9C; background-color: #E1EEF8')}><Ic n={icon} s={22} w={1.9} /></span>
      ) : null}
      <span className="col grow" style={S('gap: 1u; min-width: 0')}>
        <span className="h3">{title}</span>
        {sub ? <span className="t13 sec">{sub}</span> : null}
      </span>
      {right}
      <span className="sec" style={{ display: 'flex', flex: 'none' }}><Ic n="chev" s={18} /></span>
    </button>
  );
}

/** 값이 오른쪽에 붙는 설정 줄 (응답 마감 · 마감 미루기) */
export function SettingRow({ label, value, onClick, ink = false }: { label: string; value: string; onClick: () => void; ink?: boolean }) {
  return (
    <button type="button" className="opt" onClick={onClick} style={S('height: 48u; padding: 0 12u 0 14u')}>
      <span className="sec" style={{ whiteSpace: 'nowrap' }}>{label}</span>
      <span className="b6 grow el" style={{ textAlign: 'right', color: ink ? DC.ink : '#0E1C2B' }}>{value}</span>
      <span className="sec" style={{ display: 'flex', flex: 'none' }}><Ic n="chev" s={18} /></span>
    </button>
  );
}

/** 라디오 줄 (v3.9 .opt + .rdo) */
export function RadioRow({ title, sub, on, onClick }: { title: string; sub?: string; on: boolean; onClick: () => void }) {
  return (
    <button type="button" role="radio" aria-checked={on} className={'opt' + (on ? ' on' : '')} onClick={onClick} style={S('min-height: 52u; padding: 8u 14u')}>
      <span className="rdo" />
      <span className="col grow" style={{ gap: 0 }}>
        <span className="b6">{title}</span>
        {sub ? <span className="t13 sec">{sub}</span> : null}
      </span>
    </button>
  );
}

/** 카드 머리: 날짜조율 아이콘 + 제목 + 한 줄 */
export function CardHead({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="row" style={S('gap: 12u')}>
      <span className="tool" style={S('width: 44u; height: 44u; border-radius: 14u; background: #E1EEF8; color: #0F5E9C; flex: none')}><Ic n="cal" s={22} w={1.9} /></span>
      <div className="col grow" style={S('gap: 1u; min-width: 0')}>
        <h3 className="h3">{title}</h3>
        {sub ? <span className="t13 sec">{sub}</span> : null}
      </div>
    </div>
  );
}
