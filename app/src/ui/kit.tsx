// AtoA 시연 데모 · 공통 부품 (시안 base.py의 함수들을 React로) · 261125 v0.5 (v0.2: Foot에 세로 쌓기, v0.5: Bar의 X 닫기)
import type { CSSProperties, ReactNode } from 'react';
import { ICON, type IconName } from './iconData';
import { img, PHOTOS, type PhotoKey } from '../data/photos';
import { AVC, type Kind, type Who, place, PLACES } from '../data/places';

// ---- 크기 단위: 시안의 'u' (화면 폭 390 기준 1px)
const U_RE = /(?<![\w#.])(-?\d+(?:\.\d+)?)u\b/g;
export const U = (s: string) => s.replace(U_RE, 'calc(var(--u)*$1px)');
export const u = (n: number) => `calc(var(--u)*${n}px)`;

// 시안의 인라인 style 문자열을 그대로 쓰기 위한 변환 ('gap: 6u; flex: none' → {gap, flex})
const cache = new Map<string, CSSProperties>();
export function S(css: string): CSSProperties {
  let v = cache.get(css);
  if (!v) {
    const o: Record<string, string> = {};
    for (const part of css.split(';')) {
      const i = part.indexOf(':');
      if (i < 0) continue;
      const k = part.slice(0, i).trim();
      const val = U(part.slice(i + 1).trim());
      if (!k) continue;
      const key = k.startsWith('--') ? k : k.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
      o[key === 'WebkitBackdropFilter' ? 'WebkitBackdropFilter' : key] = val;
    }
    v = o as CSSProperties;
    cache.set(css, v);
  }
  return v;
}
export const SX = (css: string, extra?: CSSProperties): CSSProperties => (extra ? { ...S(css), ...extra } : S(css));

export const bg = (k: PhotoKey): CSSProperties => ({ backgroundImage: `url(${img(k)})` });

// ---- 아이콘
function shape(s: string, i: number) {
  const k = s[0];
  const v = s.slice(2);
  if (k === 'P') return <path key={i} d={v} />;
  const a = v.split(',');
  if (k === 'C') return <circle key={i} cx={a[0]} cy={a[1]} r={a[2]} />;
  return <rect key={i} x={a[0]} y={a[1]} width={a[2]} height={a[3]} rx={a[4]} />;
}

export function Ic({ n, s = 20, w = 2, fill = false, style }: { n: IconName; s?: number; w?: number; fill?: boolean; style?: CSSProperties }) {
  return (
    <svg className="i" style={{ width: u(s), height: u(s), ...style }} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'}
      stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICON[n].split('|').map(shape)}
    </svg>
  );
}

// ---- 사람
/** 11/30 대표: 사람 원 아이콘 — 챙 모자를 쓴 여행자 상반신(직접 그림). 첫 글자 · 사람 아이콘 대신 앱 전체에서 씀
 *  fg: 그림 색(기본 흰색), bg: 깃 선 색(원 바탕색과 같게) */
// 12/01 팀원 수정본 반영: 사람마다 프로필 사진 (img/av). 없는 사람은 여행자 그림
export const AV_PHOTO: Record<string, string> = { 주용: 'juyong', 수진: 'sujin2', 민수: 'minsu4', 지훈: 'jihun', 하늘: 'haneul', 민지: 'minji3', 서연: 'seoyeon', 유나: 'yuna2' };
export function Traveler({ fg = '#FFFFFF', bg = '#0E1C2B', who }: { fg?: string; bg?: string; who?: string }) {
  const ph = who ? AV_PHOTO[who] : undefined;
  if (ph) return <img src={`./img/av/${ph}.jpg`} alt="" aria-hidden style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover' }} />;
  return (
    <svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden style={{ display: 'block' }}>
      <path d="M4.2 24.5C4.2 20.2 7.4 18.1 12 18.1S19.8 20.2 19.8 24.5Z" fill={fg} />
      <path d="M10 18.2 12 20.8 14 18.2" fill="none" stroke={bg} strokeWidth={0.9} strokeLinejoin="round" />
      <ellipse cx={12} cy={13.6} rx={3.5} ry={3.7} fill={fg} />
      <path d="M8.6 10.6C8.6 6.6 9.9 4.9 12 4.9S15.4 6.6 15.4 10.6Z" fill={fg} />
      <ellipse cx={12} cy={10.5} rx={7.4} ry={1.55} fill={fg} />
      <path d="M8.7 9.3H15.3" stroke={bg} strokeWidth={0.8} />
    </svg>
  );
}
export function Av({ who, small = false }: { who: Who; small?: boolean }) {
  return (
    <span className={'av' + (small ? ' s' : '')} style={{ background: AVC[who], overflow: 'hidden' }} aria-label={who}>
      <Traveler bg={AVC[who]} who={who} />
    </span>
  );
}
export function AvStack({ names }: { names: Who[] }) {
  return <span className="avs">{names.map((n) => <Av key={n} who={n} small />)}</span>;
}

// ---- 태그 (k: '' 회색, w 노랑, b 파랑, r 빨강, o 주황, g 초록)
export function Tag({ children, k = '', style }: { children: ReactNode; k?: string; style?: CSSProperties }) {
  return <span className={'tag' + (k ? ' ' + k : '')} style={style}>{children}</span>;
}
// v2.5 시연판: '확인 필요' · '위치 근사' 같은 검수 표시는 화면에 내지 않음 (대표 결정 261129 — 질문이 오면 말로 설명)
export const HIDE_TAG = /확인 필요|위치 근사|검수/;
export const Tags = ({ list }: { list?: [string, string?][] }) => <>{(list || []).filter(([t]) => !HIDE_TAG.test(t)).map(([t, k], i) => <Tag key={i} k={k}>{t}</Tag>)}</>;

// ---- 사진 원 · 둥근 사각형
export function Circ({ size, photo, icon = 'pin', cls = '', isz, style }: { size: number; photo?: PhotoKey; icon?: IconName; cls?: string; isz?: number; style?: CSSProperties }) {
  return (
    <span className={'circ' + (cls ? ' ' + cls : '')} style={{ width: u(size), height: u(size), ...(photo ? bg(photo) : {}), ...style }}>
      {photo ? null : <Ic n={icon} s={isz || Math.max(18, Math.floor(size * 0.36))} w={1.8} />}
    </span>
  );
}

export const photoOf = (name: string): PhotoKey | undefined => {
  try {
    return place(name).photo;
  } catch {
    return undefined;
  }
};
export const kindOf = (name: string): Kind => {
  if (name.includes('식당') || name.includes('점심') || name.includes('저녁')) return 'food';
  if (name.includes('온천') || name.includes('사우나')) return 'spa';
  if (name.includes('호텔') || name.includes('체크')) return 'bed';
  return PLACES[name]?.kind || 'pin';
};
const KIND_ICON: Record<Kind, IconName> = { pin: 'pin', food: 'food', spa: 'spa', bed: 'bed', shop: 'bookmark' };

export function Sq({ size, name, photo, style }: { size: number; name: string; photo?: PhotoKey; style?: CSSProperties }) {
  const ph = photo || photoOf(name);
  const kd = kindOf(name);
  const r = Math.min(16, Math.max(6, Math.round(size * 0.24)));
  return (
    <span className={'sq' + (ph ? '' : ' k-' + kd)} style={{ width: u(size), height: u(size), borderRadius: u(r), ...(ph ? bg(ph) : {}), ...style }}>
      {ph ? null : <Ic n={KIND_ICON[kd]} s={Math.max(14, Math.floor(size * 0.42))} w={1.7} />}
    </span>
  );
}
export function Sqf({ name, ratio = '1 / 1', photo }: { name: string; ratio?: string; photo?: PhotoKey }) {
  const ph = photo || photoOf(name);
  const kd = kindOf(name);
  return (
    <span className={'sq' + (ph ? '' : ' k-' + kd)} style={{ width: '100%', aspectRatio: ratio, borderRadius: u(14), ...(ph ? bg(ph) : {}) }}>
      {ph ? null : <Ic n={KIND_ICON[kd]} s={26} w={1.7} />}
    </span>
  );
}

// ---- 하트 (좋아요)
export function HeartIcon({ size, on }: { size: number; on: boolean }) {
  return <Ic n="heart" s={size} w={1.8} fill={on} />;
}
export function Heart({ on, n = 0, onClick, variant = 'n' }: { on: boolean; n?: number; onClick: () => void; variant?: 'n' | 'sm' | 'e' }) {
  const cls = 'hb' + (variant === 'sm' ? ' sm' : variant === 'e' ? ' e' : '') + (on ? ' on' : '');
  return (
    <button type="button" className={cls} aria-pressed={on} aria-label="좋아요" onClick={(e) => { e.stopPropagation(); onClick(); }}>
      <HeartIcon size={variant === 'e' ? 22 : 20} on={on} />
      {variant === 'n' && n && false ? <span>{n}</span> : null /* 12/01 팀원 수정본(ps3) 반영: 하트 옆 숫자 숨김 */}
    </button>
  );
}

// ---- 카드 덱 (여행방의 추가한 곳 묶음)
function DeckCard({ name, w, h, ang, front, sub = '', counter = '' }: { name: string; w: number; h: number; ang: number; front: boolean; sub?: string; counter?: string }) {
  const ph = photoOf(name);
  const kd = kindOf(name);
  return (
    <span className="dkc" style={{ width: u(w), height: u(h), transform: `rotate(${ang}deg)` }}>
      <span className={'dkp' + (ph ? '' : ' k-' + kd)} style={ph ? bg(ph) : undefined}>{ph ? null : <Ic n={KIND_ICON[kd]} s={28} w={1.7} />}</span>
      <span className="dkl">
        {front ? (
          <>
            <span className="row" style={S('justify-content: space-between; gap: 6u')}>
              <span className="nm el" style={{ flex: 1, minWidth: 0 }}>{name}</span>
              <span className="t12 sec" style={{ flex: 'none' }}>{counter}</span>
            </span>
            <span className="t12 sec el">{sub}</span>
          </>
        ) : null}
      </span>
    </span>
  );
}
export function Deck({ names, w, h, sub = '', total, maxBack = 2, step = 7 }: { names: string[]; w: number; h: number; sub?: string; total?: number; maxBack?: number; step?: number }) {
  const back = names.slice(1, 1 + maxBack);
  const n = back.length;
  const mx = ((step * n) * Math.PI) / 180;
  const W = Math.round(w + h * Math.sin(mx)) + 2;
  const H = Math.round(h + w * Math.sin(mx)) + 2;
  return (
    <span className="deck" style={{ width: u(W), height: u(H) }}>
      {[...back].reverse().map((nm, i) => <DeckCard key={nm + i} name={nm} w={w} h={h} ang={step * (n - i)} front={false} />)}
      <DeckCard name={names[0]} w={w} h={h} ang={0} front sub={sub} counter={`1/${total || names.length}`} />
    </span>
  );
}

// ---- 단추 · 머리줄 · 바닥줄
export function Btn({ children, k = 'p', icon, m = false, onClick, style, disabled }: { children: ReactNode; k?: 'p' | 's' | 'g'; icon?: IconName; m?: boolean; onClick?: () => void; style?: CSSProperties; disabled?: boolean }) {
  return (
    <button type="button" className={`btn ${k}${m ? ' m' : ''}`} onClick={onClick} style={style} disabled={disabled}>
      {icon ? <Ic n={icon} s={18} /> : null}
      {children}
    </button>
  );
}

// v0.5: 여러 단계 작업(AI 동선 만들기)의 머리. 첫 단계는 왼쪽 X(lead='x'), 다음 단계부터는 ‹ 이전 + 오른쪽 X(onClose). 시안 v4.2
export function Bar({ title, right, onBack, back = '뒤로', step, lead = 'back', onClose }: { title: ReactNode; right?: ReactNode; onBack?: () => void; back?: string; step?: string; lead?: 'back' | 'x'; onClose?: () => void }) {
  return (
    <header className="bar">
      <button type="button" className="ib" aria-label={lead === 'x' ? '닫기' : back} onClick={onBack}>
        <Ic n={lead === 'x' ? 'x' : 'back'} s={24} />
      </button>
      <h1>{title}</h1>
      {step ? <span className="t13 sec" style={S(onClose ? 'padding: 0 2u 0 0' : 'padding: 0 10u 0 0')}>{step}</span> : null}
      {right}
      {onClose ? <button type="button" className="ib" aria-label="닫기" onClick={onClose}><Ic n="x" s={24} /></button> : null}
    </header>
  );
}

export const Foot = ({ children, style, col = false }: { children: ReactNode; style?: CSSProperties; col?: boolean }) => <footer className={'foot' + (col ? ' vc' : '')} style={style}>{children}</footer>;

export function Seg<T extends string>({ items, on, onPick, mini = false, render }: { items: readonly T[]; on: T; onPick: (v: T) => void; mini?: boolean; render?: (v: T) => ReactNode }) {
  return (
    <div className={'seg' + (mini ? ' mini' : '')}>
      {items.map((t) => (
        <button key={t} type="button" className={t === on ? 'on' : ''} aria-pressed={t === on} onClick={() => onPick(t)}>
          {render ? render(t) : t}
        </button>
      ))}
    </div>
  );
}

export function Chips<T extends string>({ items, on, onPick, render, style }: { items: readonly T[]; on: T; onPick: (v: T) => void; render?: (v: T) => ReactNode; style?: CSSProperties }) {
  return (
    <div className="row hsc chipx" style={{ gap: u(8), ...style }}>
      {items.map((t) => (
        <button key={t} type="button" className={'chip' + (t === on ? ' on' : '')} aria-pressed={t === on} onClick={() => onPick(t)}>
          {render ? render(t) : t}
        </button>
      ))}
    </div>
  );
}

export const Dv = ({ style }: { style?: CSSProperties }) => <div className="dv" style={style} />;

export const photoMeta = (k: PhotoKey) => PHOTOS[k];

// ---- 화면 틀 (시안 .ph · .ph.soft)
export const Ph = ({ soft = false, children, style }: { soft?: boolean; children: ReactNode; style?: CSSProperties }) => (
  <div className={'ph' + (soft ? ' soft' : '')} style={style}>{children}</div>
);

// 을/를 · 이/가 고르기 (마지막 글자 받침)
export function josa(word: string, a: '을' | '이' | '은' | '과' | '으로'): string {
  const c = word.charCodeAt(word.length - 1);
  const jong = c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 : /[A-Za-z]$/.test(word) ? 0 : /[136780]$/.test(word) ? 1 : 0;
  if (a === '으로') return word + (jong && jong !== 8 ? '으로' : '로');
  const pair = { 을: ['을', '를'], 이: ['이', '가'], 은: ['은', '는'], 과: ['과', '와'] }[a];
  return word + (jong ? pair[0] : pair[1]);
}
