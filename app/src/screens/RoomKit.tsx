// AtoA 시연 데모 · 여행방 공통 틀 · 261129 v2.7
// 대표 의견 (11/29): 시나리오가 달라도 채팅방 디자인 · 애니메이션은 '강릉 해맞이 여행(발표 시나리오)' 방과 같게, 오른쪽 위 방 메뉴(초기화 포함)도 모든 방에
// 기준 방(Room.tsx)의 머리줄 · 여행현황 띠(두 줄: 여행현황 + 큰 단추 / 진행 칩) · 입력창 아래 여행 도구 패널(3D 아이콘) · 방 메뉴 서랍 · 일행이 말을 건네는 효과(입력 중 → 말풍선)를 그대로 옮김
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNav } from '../nav';
import { person } from '../data/social';
import type { IconName } from '../ui/iconData';
import { Btn, Circ, Ic, S, Tag, Traveler, u } from '../ui/kit';
import { toolIcon } from '../ui/toolIcon';
import { useStore } from '../state/store';
import type { PhotoKey } from '../data/photos';

// ---- 머리줄 (기준 방 ChatHead와 같음)
export function RoomHead({ title, n, onMenu }: { title: string; n: number; onMenu: () => void }) {
  const nav = useNav();
  return (
    <header className="bar">
      <button type="button" className="ib" aria-label="뒤로" onClick={() => (nav.depth > 1 ? nav.back() : nav.root())}><Ic n="back" s={24} /></button>
      <h1 className="el">{title} <span className="sec" style={{ fontWeight: 500 }}>{n}</span></h1>
      <button type="button" className="ib" aria-label="방 메뉴" onClick={onMenu}><Ic n="menu" s={24} /></button>
    </header>
  );
}

// ---- 여행현황 띠 (기준 방 Band와 같은 두 줄). steps: [이름, 수] — 수가 -1이면 정함(파란 칩), 아니면 수 칩
const DONE_CHIP = S('height: 26u; padding: 0 9u 0 7u; border-radius: 999px; font-size: 12u; font-weight: 700; gap: 2u');
const COUNT_CHIP = S('height: 26u; padding: 0 9u; border-radius: 999px; font-size: 12u; font-weight: 600; gap: 3u');
export type Step = [string, number | string | null]; // -1 정함(체크) · 숫자/글자 함께 · null 이름만
export function RoomBand({ line, onOpen, action, steps, hl = false, icon = 'map' }: {
  line: string; onOpen: () => void; action?: { label: string; icon?: IconName; onClick: () => void }; steps: Step[]; hl?: boolean; icon?: IconName;
}) {
  return (
    <div className="band" style={S('flex-direction: column; align-items: stretch; gap: 10u')}>
      <div className="row" style={S('gap: 10u')}>
        <a className="row grow" onClick={onOpen} style={S('gap: 10u; color: inherit; min-width: 0')}>
          <Circ size={36} icon={icon} cls="wh" isz={18} />
          <span className="col grow" style={{ gap: 0, minWidth: 0 }}>
            <span className="row b6" style={S('gap: 2u')}>여행현황<Ic n="chev" s={16} /></span>
            <span className="t13 sec el">{line}</span>
          </span>
        </a>
        {action ? <Btn k="p" icon={action.icon || 'spark'} m onClick={action.onClick} style={hl ? { boxShadow: '0 0 0 3px #FFFFFF, 0 0 0 6px #0E1C2B' } : undefined}>{action.label}</Btn> : null}
      </div>
      <div className="row" style={S('gap: 4u; flex-wrap: wrap')}>
        {steps.map(([l, c]) => (c === -1 ? (
          <span key={l} className="row" style={{ ...DONE_CHIP, background: '#1470B8', color: '#FFFFFF' }}><Ic n="check" s={12} w={3} />{l}</span>
        ) : c === null ? (
          <span key={l} className="row" style={{ ...COUNT_CHIP, background: '#FFFFFF', color: '#6A7886', boxShadow: 'inset 0 0 0 1px #B9C6D3' }}>{l}</span>
        ) : (
          <span key={l} className="row" style={{ ...COUNT_CHIP, background: '#FFFFFF', color: c ? '#0F5E9C' : '#6A7886', boxShadow: `inset 0 0 0 1px ${c ? '#9CC3E4' : '#B9C6D3'}` }}>
            {l}<span style={{ fontWeight: 800 }}>{c}</span>
          </span>
        )))}
      </div>
    </div>
  );
}

// ---- 입력창 + 여행 도구 패널 (기준 방 InBar · ToolsPanel과 같음)
export type ToolSt = 'done' | 'soon' | 'next' | 'open';
export interface Tool { icn: IconName; label: string; st: ToolSt; onClick: () => void }
export function ToolGrid({ tools, children }: { tools: Tool[]; children?: ReactNode }) {
  return (
    <div className="kpan" role="group" aria-label="여행 도구">
      <div className="g5" style={S('gap: 16u 4u')}>
        {tools.map(({ icn, label, st, onClick }) => (
          <button key={label} type="button" className="tc"
            style={{ ...S('font-size: 12u; line-height: 16u; gap: 6u; font-weight: 600; color: #0E1C2B'), opacity: st === 'next' || st === 'open' ? 1 : st === 'done' ? 0.5 : 0.3 }}
            onClick={onClick}>
            <span className={'tool t3' + (st === 'next' ? ' nx' : '')} style={S('width: 52u; height: 52u')}>{toolIcon(label, <Ic n={icn} s={24} w={1.8} />)}</span>
            <span>{label}</span>
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}
export function RoomInBar({ open, onToggle, hl, panel }: { open: boolean; onToggle: () => void; hl: boolean; panel: ReactNode }) {
  return (
    <div className="kwrap">
      <div className="inbar">
        <button type="button" className={'plus' + (hl ? ' hl' : '') + (open ? ' open' : '')} aria-label={open ? '여행 도구 닫기' : '여행 도구 열기'} aria-expanded={open} onClick={onToggle}>
          <Ic n="plus" s={22} w={2.4} />
        </button>
        <label>
          <input aria-label="메시지 입력" placeholder="메시지" />
          <button type="button" className="ib" aria-label="보내기" style={S('width: 36u; height: 36u')}><Ic n="send" s={18} w={2.4} /></button>
        </label>
      </div>
      {open ? panel : null}
    </div>
  );
}

// ---- 일행 말풍선: 새로 올라온 말은 '입력 중'(점 세 개) 뒤 말풍선이 올라옴 (기준 방 useSay와 같은 효과)
export function Face({ who, size = 32 }: { who: string; size?: number }) {
  return <span className="av" style={{ background: person(who).color, flex: 'none', width: `calc(var(--u)*${size}px)`, height: `calc(var(--u)*${size}px)`, overflow: 'hidden' }} aria-label={who}><Traveler bg={person(who).color} who={who} /></span>;
}
const Typing = () => <div className="bub tdots" aria-label="입력 중"><span><i /><i /><i /></span></div>;
export function LiveMsg({ who, live, children, delay = 0, extra }: { who: string; live: boolean; children: ReactNode; delay?: number; extra?: ReactNode }) {
  // v: 0 아직, 1 입력 중, 2 방금 올라옴(올라오는 효과), 3 이미 본 말
  const [v, setV] = useState(live ? 0 : 3);
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!live) return;
    const ts = [window.setTimeout(() => setV(1), delay), window.setTimeout(() => setV(2), delay + 1000)];
    return () => ts.forEach((t) => window.clearTimeout(t));
  }, []);
  // 입력 중 · 말풍선이 올라오면 대화 맨 아래로 (기준 방처럼 부드럽게)
  useEffect(() => {
    if (live && (v === 1 || v === 2)) el.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [v]);
  if (v === 0) return null;
  return (
    <div className="msg" ref={el}>
      <Face who={who} />
      <div className="col" style={S('gap: 4u; max-width: 82%')}>
        <span className="t12 sec">{who}</span>
        {v === 1 ? <Typing /> : <div className={v === 2 ? 'bub nin' : 'bub'} style={{ maxWidth: '100%' }}>{children}</div>}
        {v >= 2 && extra ? <div className={v === 2 ? 'nin' : undefined}>{extra}</div> : null}
      </div>
    </div>
  );
}
/** 화면을 연 뒤에 더해진 줄인지 (처음 열 때 이미 있던 줄은 효과 없이) */
export function useLiveFrom(len: number): number {
  const r = useRef(len);
  return r.current;
}
/** 이 방을 처음 여는 것인지 (방마다 한 번, 앱을 새로 열면 다시) */
const seen = new Set<string>();
export function useFirstVisit(id: string): boolean {
  const r = useRef(!seen.has(id));
  useEffect(() => { seen.add(id); }, [id]);
  return r.current;
}

// ---- 방 메뉴 서랍 (기준 방 MenuDrawer와 같은 틀). children: 그 방의 시연 내용, onResetRoom: 이 방만 처음부터
export function RoomDrawer({ title, sub, photo, icon = 'users', members, children, onClose, onResetRoom, scenario }: {
  title: string; sub: string; photo?: PhotoKey; icon?: IconName; members: string[]; children?: ReactNode; onClose: () => void; onResetRoom?: () => void; scenario?: string;
}) {
  const nav = useNav();
  const { s, d } = useStore();
  return (
    <>
      <div className="scrim fadein" onClick={onClose} />
      <aside className="drawer" aria-label="방 메뉴" style={S('gap: 12u; overflow-y: auto')}>
        <div className="row">
          {photo ? <Circ size={48} photo={photo} /> : <span className="circ" style={S('width: 48u; height: 48u; background-color: #E1EEF8; color: #0F5E9C')}><Ic n={icon} s={22} w={1.9} /></span>}
          <div className="col grow" style={{ gap: 0, minWidth: 0 }}>
            <h2 className="h3">{title}</h2>
            <span className="t13 sec">{sub}</span>
          </div>
          <button type="button" className="ib" aria-label="닫기" onClick={onClose}><Ic n="x" s={22} /></button>
        </div>
        {scenario ? <div className="flat row" style={S('gap: 8u; padding: 10u 12u')}><Ic n="flag" s={18} w={2} /><span className="t13"><b>시연</b> · {scenario}</span></div> : null}
        {children}
        <div className="dv" />
        <div className="col" style={S('gap: 8u')}>
          <h3 className="h3">대화상대 {members.length}</h3>
          <div className="row" style={S('gap: 14u; flex-wrap: wrap')}>
            {members.map((m) => <span key={m} className="row" style={S('gap: 6u')}><Face who={m} size={28} /><span>{m}</span>{m === '주용' ? <Tag>나</Tag> : null}</span>)}
          </div>
        </div>
        <div className="col" style={S('margin-top: auto; gap: 8u')}>
          <div className="dv" />
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="col" style={{ gap: 0 }}><span className="b6">따라하기 안내</span><span className="t12 sec">다음에 누를 곳을 표시해요</span></span>
            <button type="button" className="sw" role="switch" aria-checked={s.guide} aria-label="따라하기 안내"
              style={s.guide ? undefined : { background: '#C5CDD5', justifyContent: 'flex-start' }} onClick={() => d({ t: 'set', v: { guide: !s.guide } })}>
              <span />
            </button>
          </div>
          {onResetRoom ? (
            <button type="button" className="btn s" onClick={() => { onResetRoom(); onClose(); }}><Ic n="turn" s={18} />이 방 처음부터</button>
          ) : null}
          <span className="t12 sec row" style={S('gap: 10u; flex-wrap: wrap')}>
            <span>AtoA 시연 v2.7</span>
            <a className="ink b6" onClick={() => { d({ t: 'reset' }); nav.root(); }}>전체 처음부터</a>
          </span>
        </div>
      </aside>
    </>
  );
}

// 12/01 대표: 맛집 · 액티비티 · 여행지에서 '+ 추가'를 누르면 아래에 요약 줄 — 몇 곳 추가했는지 + 확인(채팅방으로)
export function SumBar({ label, count, thumbs, onOk, extra }: { label: string; count: number; thumbs: ReactNode[]; onOk: () => void; extra?: ReactNode }) {
  if (!count) return null;
  return (
    <div className="sumbar slidein" role="status" aria-live="polite">
      <span className="row" style={{ flex: 'none' }}>{thumbs.slice(-3).map((t, i) => <span key={i} style={{ display: 'flex', marginLeft: i ? u(-12) : 0, borderRadius: u(12), boxShadow: '0 0 0 2px #FFFFFF' }}>{t}</span>)}</span>
      <span className="col grow" style={{ gap: 0, minWidth: 0 }}><span className="b6 el">{label} {count}곳 추가</span><span className="t12 sec el">확인을 누르면 채팅방에 알려요</span></span>
      {extra}
      <Btn k="p" m onClick={onOk} style={{ flex: 'none' }}>확인</Btn>
    </div>
  );
}
