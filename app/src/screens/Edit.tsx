// AtoA 시연 데모 · 19 편집 + AI 가이드 · 261124 v0.1
// 손잡이(≡)를 누른 채 끌면 순서가 바뀌고, 시각은 머무는 시간 + 이동 시간으로 다시 셈.
// 브레이크타임에 걸리면 그 줄을 노랗게, AI 가이드가 묻고 권하는 자리를 보여 줌 (시안 19)
import { useRef, useState, type PointerEvent as RPE, type ReactNode } from 'react';
import { useToast } from '../App';
import { useNav } from '../nav';
import { breakHit, dur, hm, retime, type EditRow } from '../data/plans';
import { isFood, likers, pickedActs, pickedEats, useStore } from '../state/store';
import { Btn, Circ, Ic, josa, Ph, S, Sq, Tag } from '../ui/kit';
import { RESTAURANTS } from './Food';
import { TRIPS } from '../data/places';

const lunchName = (n: string) => n.replace(/^점심 · /, '');

function retimeFrom(rows: EditRow[], i: number): EditRow[] {
  const head = rows.slice(0, i + 1);
  const tail = retime(rows.slice(i));
  return [...head, ...tail.slice(1)];
}

export function Edit() {
  const nav = useNav();
  const toast = useToast();
  const { s, d } = useStore();
  const rows = s.edit;
  const save = (r: EditRow[], extra?: Partial<typeof s>) => d({ t: 'set', v: { edit: r, ...extra } });
  const [sel, setSel] = useState<string[]>([]);
  const [sheet, setSheet] = useState<null | { k: 'time'; id: string } | { k: 'add' } | { k: 'swap'; id: string }>(null);

  // 브레이크타임에 걸린 점심과, 그 앞에 새로 넣어 점심을 밀어낸 곳
  const lunchIdx = rows.findIndex((r) => r.name.startsWith('점심 · ') && breakHit(r));
  const moverIdx = lunchIdx > 0 && rows[lunchIdx - 1].isNew ? lunchIdx - 1 : -1;
  const mover = moverIdx >= 0 ? rows[moverIdx] : null;
  const lunch = lunchIdx >= 0 ? rows[lunchIdx] : null;

  const moveAfterLunch = () => {
    if (moverIdx < 0) return;
    const r = [...rows];
    const [m] = r.splice(moverIdx, 1);
    r.splice(moverIdx + 1, 0, m);
    save(retime(r), { editGuide: 'fixed' });
    toast(`${josa(m.name, '을')} 점심 뒤로 옮겼어요`);
  };

  // ---- 끌어서 순서 바꾸기
  const rowEls = useRef(new Map<string, HTMLDivElement>());
  const dragInfo = useRef<{ idx: number; startY: number; rects: DOMRect[] } | null>(null);
  const [drag, setDrag] = useState<{ idx: number; dy: number; to: number } | null>(null);
  const onDown = (e: RPE<HTMLButtonElement>, idx: number) => {
    const rects = rows.map((r) => rowEls.current.get(r.id)!.getBoundingClientRect());
    e.currentTarget.setPointerCapture(e.pointerId);
    dragInfo.current = { idx, startY: e.clientY, rects };
    setDrag({ idx, dy: 0, to: idx });
  };
  const onMove = (e: RPE<HTMLButtonElement>) => {
    const g = dragInfo.current;
    if (!g) return;
    const dy = e.clientY - g.startY;
    const mid = g.rects[g.idx].top + g.rects[g.idx].height / 2 + dy;
    let to = g.rects.findIndex((r) => mid < r.top + r.height / 2);
    if (to < 0) to = g.rects.length - 1;
    else if (to > g.idx) to -= 1;
    setDrag({ idx: g.idx, dy, to });
  };
  const onUp = () => {
    const g = dragInfo.current;
    dragInfo.current = null;
    if (!g || !drag) return setDrag(null);
    const { idx, to } = drag;
    setDrag(null);
    if (idx === to) return;
    const r = [...rows];
    const [m] = r.splice(idx, 1);
    r.splice(to, 0, m);
    save(retime(r), { editGuide: 'ask' });
  };
  const shiftOf = (k: number) => {
    if (!drag || !dragInfo.current) return 0;
    const h = dragInfo.current.rects[drag.idx].height;
    if (k === drag.idx) return drag.dy;
    if (drag.idx < drag.to && k > drag.idx && k <= drag.to) return -h;
    if (drag.idx > drag.to && k >= drag.to && k < drag.idx) return h;
    return 0;
  };

  const tb = 'border: 0; background: none; padding: 0 2u; min-height: 32u; flex: none';
  return (
    <Ph>
      <header className="bar">
        <button type="button" className="ib" aria-label="뒤로" onClick={nav.back}><Ic n="back" s={24} /></button>
        <h1>편집 · {TRIPS[s.trip].datesLong.split(' – ')[0]}</h1>
        <a className="b6" style={S('padding: 0 12u')} onClick={nav.back}>닫기</a>
      </header>
      <main className="body" style={S('gap: 2u')}>
        <div className="row" style={S('justify-content: space-between; min-height: 32u; gap: 8u')}>
          <span className="t12 sec row" style={S('gap: 5u')}><Ic n="menu" s={14} w={1.8} />를 누른 채 끌면 순서가 바뀌어요</span>
          <span className="row" style={S('gap: 14u; flex: none')}>
            <button type="button" className="t13 ink b6 row" style={S(tb + '; gap: 3u')} onClick={() => setSheet({ k: 'add' })}><Ic n="plus" s={14} w={2.4} />일정 추가</button>
            <button type="button" className={'t13 b6 ' + (sel.length ? 'red' : 'sec')} style={S(tb)}
              onClick={() => {
                if (!sel.length) return toast('뺄 일정을 왼쪽 네모에서 골라 주세요');
                save(retime(rows.filter((r) => !sel.includes(r.id))));
                toast(`${sel.length}곳을 뺐어요`);
                setSel([]);
              }}>
              빼기{sel.length ? ` ${sel.length}` : ''}
            </button>
          </span>
        </div>
        {rows.map((r, k) => {
          const w = breakHit(r);
          const on = sel.includes(r.id);
          const isLunchWarn = k === lunchIdx;
          return (
            <div key={r.id}>
              <div ref={(el) => { if (el) rowEls.current.set(r.id, el); else rowEls.current.delete(r.id); }}
                className={'er' + (w ? ' warn' : '') + (drag?.idx === k ? ' drag' : '')}
                style={{ transform: `translateY(${shiftOf(k)}px)`, transition: drag && drag.idx !== k ? 'transform .15s' : 'none' }}>
                <button type="button" className={'cb' + (on ? ' on' : '')} aria-pressed={on} aria-label={`${r.name} 고르기`}
                  onClick={() => setSel(on ? sel.filter((x) => x !== r.id) : [...sel, r.id])}>
                  {on ? <Ic n="check" s={16} w={3} /> : null}
                </button>
                <Sq size={72} name={r.name} />
                <div className="col grow" style={S('gap: 4u')}>
                  <span className="row" style={S('justify-content: space-between; gap: 8u')}>
                    <span className="b6 el" style={S('font-size: 17u; line-height: 24u')}>{r.name}</span>
                    {r.isNew ? <Tag k="b">새로 넣음</Tag> : null}
                    {isLunchWarn ? (
                      <button type="button" className="t13 ink b6" style={S('border: 0; background: none; padding: 0 2u; min-height: 44u; margin: -10u 0; flex: none')}
                        onClick={() => setSheet({ k: 'swap', id: r.id })}>바꾸기</button>
                    ) : null}
                  </span>
                  <button type="button" className="tp" aria-label={`${hm(r.time)} 도착, ${dur(r.stay)} 머묾. 시간 고치기`} onClick={() => setSheet({ k: 'time', id: r.id })}>
                    <span><b className="b6">{hm(r.time)}</b><span className="sec">· {dur(r.stay)}</span><span className="sec" style={{ display: 'flex' }}><Ic n="edit" s={13} w={1.8} /></span></span>
                  </button>
                  {w ? (
                    <span className="row t13 amb" style={S('gap: 4u; align-items: flex-start')}>
                      <span style={S('flex: none; display: flex; padding-top: 2u')}><Ic n="alert" s={15} /></span><span>{w}</span>
                    </span>
                  ) : null}
                </div>
                <button type="button" className="hd" aria-label={`${r.name} 순서 바꾸기 손잡이`} onPointerDown={(e) => onDown(e, k)} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
                  <Ic n="menu" s={26} w={1.6} />
                </button>
              </div>
              {isLunchWarn && mover && !drag ? (
                <div className="slot" style={S('margin: 2u 0; padding: 10u 12u 10u 14u; gap: 10u')}>
                  <Ic n="spark" s={24} />
                  <div className="col grow" style={S('gap: 1u')}>
                    <span className="b6 ink" style={S('font-size: 16u')}>여기를 권해요</span>
                    <span className="t13 sec">점심 뒤{rows[lunchIdx + 1] ? `, ${rows[lunchIdx + 1].name} 전` : ''} · 이동 +8분</span>
                  </div>
                  <Btn k="p" m onClick={moveAfterLunch}>옮기기</Btn>
                </div>
              ) : null}
            </div>
          );
        })}
      </main>
      {lunch && s.editGuide !== 'ok' ? (
        <section className="card col slidein" aria-label="AI 가이드" style={S('margin: 0 12u 14u; gap: 6u; flex: none; box-shadow: 0 2px 6px rgba(14,28,43,.1), 0 10px 28px rgba(14,28,43,.16)')}>
          <div className="row" style={S('gap: 8u')}><Circ size={28} icon="spark" cls="tint" isz={16} /><span className="b6">AI 가이드</span></div>
          <p>점심 식당의 {breakHit(lunch)}이에요(관광공사 정보 기준). 괜찮으실까요?</p>
          <span className="t13 sec">
            {mover ? `${mover.name}에 머무는 시간에 따라 점심 도착이 달라져요. 시간을 고치거나 점심 뒤로 옮길 수 있어요 (이동 +8분).` : '점심 도착 시간을 고치거나 다른 식당으로 바꿀 수 있어요.'}
          </span>
          <div className="row" style={S('gap: 8u; margin-top: 4u')}>
            {mover ? <Btn k="p" m onClick={moveAfterLunch}>점심 뒤로 옮기기</Btn> : null}
            <Btn k="g" m onClick={() => d({ t: 'set', v: { editGuide: 'ok' } })}>괜찮아요</Btn>
            <Btn k="g" m onClick={() => setSheet({ k: 'swap', id: lunch.id })}>다른 방법</Btn>
          </div>
        </section>
      ) : null}
      {sheet?.k === 'time' ? <TimeSheet row={rows.find((r) => r.id === sheet.id)!} onClose={() => setSheet(null)}
        onSave={(t, st) => {
          const i = rows.findIndex((r) => r.id === sheet.id);
          const r = rows.map((x, j) => (j === i ? { ...x, time: t, stay: st } : x));
          save(retimeFrom(r, i), { editGuide: 'ask' });
          setSheet(null);
        }} /> : null}
      {sheet?.k === 'add' ? <AddSheet have={rows.map((r) => r.name.replace(/^(점심|저녁) · /, ''))} onClose={() => setSheet(null)}
        onAdd={(name) => {
          const r = [...rows];
          const at = r.findIndex((x) => x.name.includes('체크인'));
          const row: EditRow = { id: 'n' + Date.now(), name, time: 0, stay: 60, isNew: true };
          r.splice(at < 0 ? r.length : at, 0, row);
          save(retime(r), { editGuide: 'ask' });
          setSheet(null);
          toast(`${josa(name, '을')} 넣었어요`);
        }} /> : null}
      {sheet?.k === 'swap' ? <SwapSheet current={lunchName(rows.find((r) => r.id === sheet.id)!.name)} onClose={() => setSheet(null)}
        onPick={(name) => {
          const i = rows.findIndex((r) => r.id === sheet.id);
          const r = rows.map((x, j) => (j === i ? { ...x, name: '점심 · ' + name } : x));
          save(retime(r), { editGuide: 'ask' });
          setSheet(null);
          toast(`점심을 ${josa(name, '으로')} 바꿨어요`);
        }} /> : null}
    </Ph>
  );
}

function Sheet({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <>
      <div className="scrim fadein" style={{ zIndex: 20 }} onClick={onClose} />
      <section className="sheet slidein" style={{ zIndex: 21 }} aria-label={title}>
        <span className="grab" />
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2 className="h3">{title}</h2>
          <button type="button" className="ib" aria-label="닫기" onClick={onClose}><Ic n="x" s={20} /></button>
        </div>
        {children}
      </section>
    </>
  );
}

function Stepper({ label, value, onMinus, onPlus }: { label: string; value: string; onMinus: () => void; onPlus: () => void }) {
  return (
    <div className="row" style={S('justify-content: space-between; min-height: 52u')}>
      <span className="sec">{label}</span>
      <span className="row" style={S('gap: 8u')}>
        <button type="button" className="btn g m" aria-label={`${label} 10분 줄이기`} onClick={onMinus}>−10분</button>
        <b style={S('min-width: 76u; text-align: center; font-size: 17u; font-variant-numeric: tabular-nums')}>{value}</b>
        <button type="button" className="btn g m" aria-label={`${label} 10분 늘리기`} onClick={onPlus}>+10분</button>
      </span>
    </div>
  );
}

function TimeSheet({ row, onSave, onClose }: { row: EditRow; onSave: (t: number, stay: number) => void; onClose: () => void }) {
  const [t, setT] = useState(row.time);
  const [st, setSt] = useState(row.stay);
  return (
    <Sheet title={`${row.name} · 시간 고치기`} onClose={onClose}>
      <Stepper label="도착" value={hm(t)} onMinus={() => setT(Math.max(6 * 60, t - 10))} onPlus={() => setT(Math.min(22 * 60, t + 10))} />
      <Stepper label="머묾" value={dur(st)} onMinus={() => setSt(Math.max(10, st - 10))} onPlus={() => setSt(Math.min(300, st + 10))} />
      <span className="t13 sec">뒤에 있는 일정의 도착 시각도 함께 바뀌어요.</span>
      <Btn k="p" style={{ flex: 'none' }} onClick={() => onSave(t, st)}>고치기</Btn>
    </Sheet>
  );
}

function AddSheet({ have, onAdd, onClose }: { have: string[]; onAdd: (n: string) => void; onClose: () => void }) {
  const { s } = useStore();
  const picked = pickedActs(s).map(([n]) => n);
  const liked = Object.keys(s.likes).filter((n) => likers(s, n).length && !isFood(n));
  const list = [...new Set([...picked, ...liked, '안목 커피거리', '강문해변 솟대다리', '커피커퍼박물관'])].filter((n) => !have.includes(n)).slice(0, 8);
  return (
    <Sheet title="일정 추가" onClose={onClose}>
      <span className="t13 sec">추가한 곳과 좋아요를 누른 곳이에요.</span>
      {list.length ? list.map((n) => (
        <button key={n} type="button" className="opt" onClick={() => onAdd(n)}>
          <Sq size={44} name={n} />
          <span className="col grow" style={{ gap: 0 }}><span className="b6">{n}</span><span className="t13 sec">{picked.includes(n) ? '추가한 곳' : '좋아요'}</span></span>
          <Ic n="plus" s={18} w={2.4} />
        </button>
      )) : <div className="flat t13 sec">더 넣을 곳이 없어요.</div>}
    </Sheet>
  );
}

function SwapSheet({ current, onPick, onClose }: { current: string; onPick: (n: string) => void; onClose: () => void }) {
  const { s } = useStore();
  const picked = pickedEats(s).map(([n]) => n);
  const list = [...picked, ...RESTAURANTS.map((p) => p.name).filter((n) => !picked.includes(n))].filter((n) => n !== current);
  return (
    <Sheet title="점심 바꾸기" onClose={onClose}>
      <span className="t13 sec">추가한 맛집이 먼저 나와요. 브레이크타임이 없는 곳은 시간이 그대로예요.</span>
      {list.slice(0, 5).map((n) => {
        const r = RESTAURANTS.find((p) => p.name === n)!;
        return (
          <button key={n} type="button" className="opt" onClick={() => onPick(n)}>
            <Sq size={44} name={n} />
            <span className="col grow" style={{ gap: 0 }}>
              <span className="b6">{n}{picked.includes(n) ? <span className="t12 ink" style={{ marginLeft: 6 }}>추가한 곳</span> : null}</span>
              <span className="t13 sec">{r.cat} · {r.area} · {r.hours}{r.breakFrom ? ' · 브레이크타임 있음' : ''}</span>
            </span>
          </button>
        );
      })}
    </Sheet>
  );
}
