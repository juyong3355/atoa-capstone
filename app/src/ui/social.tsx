// AtoA 시연 데모 · 친구 · 프로필 · 정산 공통 부품 · 261127 v1.2
// 참고 「AtoA UI · Apple HIG 적용안」: 사람 원(첫 글자), 인셋 그룹, 알약 단추
import type { CSSProperties, ReactNode } from 'react';
import { person } from '../data/social';
import { Ic, S, Traveler, u } from './kit';

/** 사람 원: 이름 첫 글자 + 사람마다 정해진 색 */
export function Pav({ id, size = 40, style }: { id: string; size?: number; style?: CSSProperties }) {
  const p = person(id);
  return (
    <span className="pav" aria-hidden="true" style={{ width: u(size), height: u(size), background: p.color, overflow: 'hidden', ...style }}>
      <Traveler bg={p.color} who={id} />
    </span>
  );
}

/** 인셋 그룹 (흰 둥근 묶음). 머리글은 묶음 밖 위에 */
export function Group({ head, right, children, style }: { head?: ReactNode; right?: ReactNode; children: ReactNode; style?: CSSProperties }) {
  return (
    <section className="col" style={S('gap: 6u; flex: none')}>
      {head ? (
        <div className="row" style={S('justify-content: space-between; padding: 0 4u 0 0')}>
          <h2 className="gh">{head}</h2>
          {right}
        </div>
      ) : null}
      <div className="grp" style={style}>{children}</div>
    </section>
  );
}

/** 인셋 그룹의 한 줄. lead가 사람 원이면 inset으로 구분선을 글자에 맞춤 */
export function Row({ lead, title, sub, right, chev = false, onClick, inset = false, dim = false, label, nested = false }: { lead?: ReactNode; title: ReactNode; sub?: ReactNode; right?: ReactNode; chev?: boolean; onClick?: () => void; inset?: boolean; dim?: boolean; label?: string; nested?: boolean }) {
  const inner = (
    <>
      {lead}
      <span className="col grow" style={S('gap: 0; min-width: 0')}>
        <span className="el" style={{ fontSize: u(16), lineHeight: u(22), fontWeight: 500, color: dim ? '#4F5E6F' : undefined }}>{title}</span>
        {sub ? <span className="t13 sec el">{sub}</span> : null}
      </span>
      {right}
      {chev ? <span style={{ display: 'flex', flex: 'none', color: '#9AA6B2' }}><Ic n="chev" s={18} /></span> : null}
    </>
  );
  const cls = 'gr' + (inset ? ' ia' : '');
  if (!onClick) return <div className={cls}>{inner}</div>;
  // 줄 안에 단추(알약)가 또 있으면 button 안에 button이 되므로 div로 그린다
  if (nested) {
    return (
      <div className={cls} role="button" tabIndex={0} aria-label={label} style={{ cursor: 'pointer' }} onClick={onClick}
        onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) onClick(); }}>
        {inner}
      </div>
    );
  }
  return <button type="button" className={cls} onClick={onClick} aria-label={label}>{inner}</button>;
}

export function Pill({ children, k = 'g', l = false, onClick, disabled, style }: { children: ReactNode; k?: 'p' | 'g' | 's' | 'w'; l?: boolean; onClick?: () => void; disabled?: boolean; style?: CSSProperties }) {
  return (
    <button type="button" className={`pill ${k}${l ? ' l' : ''}`} disabled={disabled} style={style} onClick={(e) => { e.stopPropagation(); onClick?.(); }}>
      {children}
    </button>
  );
}

/** 금액 글자 (받을 돈은 파랑) */
export const Money = ({ children, ink = false }: { children: ReactNode; ink?: boolean }) => (
  <span style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: ink ? '#0F5E9C' : '#0E1C2B', whiteSpace: 'nowrap' }}>{children}</span>
);
