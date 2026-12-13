// AtoA 시연 데모 · 여행방 정산 · 261129 v2.3
// 앱 댓글(11/29 16:23): 채팅방에서 누른 정산은 그 방의 정산에 맞춘다 — 영수증 사진 올리기 → 누가 결제했나요? → 영수증을 읽어 숙박 · 교통 · 음식 · 항공 등으로 나눔,
// 위쪽에 내가 받을 돈 · 보낼 돈, 그 아래 나를 기준으로 어떤 항목을 누구에게 얼마 보내고 받는지, 보냈어요 · 받았어요로 지움. 애플 HIG 방식(큰 제목 · 인셋 그룹 · 시트)
// 홈에서 여는 정산(settle)은 모든 모임을 보는 곳으로 그대로 둠.
// 시연: 영수증 글자를 실제로 읽지 않는다. 사진은 그대로 붙이고, 분류 · 상호 · 금액은 예시 값으로 채워 사용자가 고쳐서 저장한다.
import { useRef, useState, type ReactNode } from 'react';
import { useToast } from '../App';
import { useNav } from '../nav';
import { MEMBERS, ME, TRIP, type Who } from '../data/places';
import { useStore } from '../state/store';
import { Av, Ic, Ph, S, u } from '../ui/kit';
import { Group, Money, Pill, Row } from '../ui/social';
import { Sheet } from '../datecoord/ui';
import { CAT_IMG, CATS, myLines, SAMPLES, shareOf, won, type Cat, type Line, type Receipt } from '../settle/trip';

const CatIcon = ({ cat, size = 40 }: { cat: Cat; size?: number }) => (
  <span style={{ width: u(size), height: u(size), borderRadius: u(size * 0.3), background: '#F1F4F7', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>
    <img src={`./img/ic-${CAT_IMG[cat]}.png`} alt="" style={{ width: u(size * 0.82), height: u(size * 0.82), objectFit: 'contain' }} />
  </span>
);

// 사진을 짧은 변 기준으로 줄여 data URL로 (기기에 저장할 수 있게 작게)
function shrink(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onerror = () => rej(fr.error);
    fr.onload = () => {
      const im = new Image();
      im.onerror = () => rej(new Error('이미지를 열 수 없어요'));
      im.onload = () => {
        const k = Math.min(1, 480 / Math.max(im.width, im.height));
        const c = document.createElement('canvas');
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', 0.72));
      };
      im.src = String(fr.result);
    };
    fr.readAsDataURL(file);
  });
}

type Step =
  | { k: 'payer' }
  | { k: 'reading'; payer: Who; img?: string }
  | { k: 'confirm'; payer: Who; img?: string; cat: Cat; title: string; amount: string; split: Who[] }
  | { k: 'receipt'; id: string };

const today = () => { const d = new Date(); return `${d.getMonth() + 1}.${d.getDate()}`; };

export function RoomSettle() {
  const nav = useNav();
  const toast = useToast();
  const { s, d } = useStore();
  const ts = s.social.trip;
  const [step, setStep] = useState<Step | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [openCat, setOpenCat] = useState<Cat | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const payerRef = useRef<Who>(ME);
  const sampleN = useRef(Math.max(0, ts.receipts.length - 2)); // 처음 영수증 2장 다음부터 예시를 차례로

  const all = myLines(ts.receipts);
  const left = all.filter((l) => !ts.cleared.includes(l.key));
  const done = all.filter((l) => ts.cleared.includes(l.key));
  const send = left.filter((l) => l.dir === 'send');
  const recv = left.filter((l) => l.dir === 'recv');
  const sum = (ls: Line[]) => ls.reduce((a, l) => a + l.amount, 0);
  const total = ts.receipts.reduce((a, r) => a + r.amount, 0);
  const setTrip = (f: (t: typeof ts) => typeof ts) => d({ t: 'social', f: (v) => ({ ...v, trip: f(v.trip) }) });

  // 영수증 읽기 (시연: 1.4초 뒤 예시 값으로 채움)
  const read = (payer: Who, img?: string) => {
    setStep({ k: 'reading', payer, img });
    window.setTimeout(() => {
      const smp = SAMPLES[sampleN.current++ % SAMPLES.length];
      setStep({ k: 'confirm', payer, img, cat: smp.cat, title: smp.title, amount: String(smp.amount), split: [...MEMBERS] });
    }, 1400);
  };
  const pickPayer = (w: Who) => {
    payerRef.current = w;
    file.current?.click(); // 사람을 고르면 바로 사진 고르기 (누른 손길 안에서 열어야 함)
  };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try { read(payerRef.current, await shrink(f)); } catch { toast('사진을 열지 못했어요. 다른 사진을 골라 주세요'); }
  };
  const save = (c: Extract<Step, { k: 'confirm' }>) => {
    const amount = Number(c.amount.replace(/[^0-9]/g, ''));
    if (!amount) return toast('금액을 적어 주세요');
    if (!c.split.length) return toast('나눌 사람을 한 명 이상 골라 주세요');
    const r: Receipt = { id: 'r' + Date.now(), payer: c.payer, cat: c.cat, title: c.title.trim() || c.cat, amount, split: c.split, img: c.img, when: today(), sample: true };
    setTrip((t) => ({ ...t, receipts: [...t.receipts, r] }));
    setStep(null);
    toast(`${c.cat} ${won(amount)}을 나눴어요`);
  };
  const clear = (l: Line) => {
    setTrip((t) => ({ ...t, cleared: [...t.cleared, l.key] }));
    toast(l.dir === 'send' ? `${l.to}님에게 보냈어요로 표시했어요` : `${l.from}님에게 받았어요로 표시했어요`);
  };
  const undo = (l: Line) => setTrip((t) => ({ ...t, cleared: t.cleared.filter((k) => k !== l.key) }));
  const remove = (id: string) => {
    setTrip((t) => ({ receipts: t.receipts.filter((r) => r.id !== id), cleared: t.cleared.filter((k) => !k.startsWith(id + ':')) }));
    setStep(null);
    toast('영수증을 지웠어요');
  };

  const lineRow = (l: Line) => (
    <Row key={l.key} nested onClick={() => setStep({ k: 'receipt', id: l.r.id })} label={`${l.r.title} 영수증 보기`}
      lead={<CatIcon cat={l.r.cat} />}
      title={<>{l.dir === 'send' ? `${l.to}님에게 ` : `${l.from}님이 `}<Money ink={l.dir === 'recv'}>{won(l.amount)}</Money></>}
      sub={`${l.r.cat} · ${l.r.title}`}
      right={<Pill k={l.dir === 'send' ? 'p' : 's'} onClick={() => clear(l)}>{l.dir === 'send' ? '보냈어요' : '받았어요'}</Pill>} />
  );

  const byCat = CATS.map((c) => [c, ts.receipts.filter((r) => r.cat === c)] as const).filter(([, rs]) => rs.length);
  const st = step;
  const rcp = st?.k === 'receipt' ? ts.receipts.find((r) => r.id === st.id) : undefined;

  return (
    <Ph soft>
      <header className="row" style={S('padding: 8u 12u 0; gap: 8u; flex: none')}>
        <button type="button" className="cbtn" aria-label="뒤로" onClick={() => nav.back()}><Ic n="back" s={20} w={2.2} /></button>
        <span className="grow" />
        <span className="t13 sec">{TRIP.name} · {MEMBERS.length}명</span>
      </header>
      <main className="body" style={S('padding: 6u 16u 120u; gap: 18u')}>
        <h1 className="lt" style={S('padding: 0 4u')}>정산</h1>

        {/* 히어로: 내가 받을 돈 · 보낼 돈 */}
        <section className="grp" style={S('padding: 16u 18u 14u; gap: 12u')} aria-label="내 정산">
          <div className="row" style={S('gap: 12u; align-items: flex-start')}>
            <div className="col grow" style={S('gap: 2u')}>
              <span className="t13 sec">받을 돈{recv.length ? ` · ${recv.length}건` : ''}</span>
              <span className="big ink">{won(sum(recv))}</span>
            </div>
            <span style={{ width: 1, alignSelf: 'stretch', background: '#E9EDF1' }} />
            <div className="col grow" style={S('gap: 2u; padding-left: 4u')}>
              <span className="t13 sec">보낼 돈{send.length ? ` · ${send.length}건` : ''}</span>
              <span className="big">{won(sum(send))}</span>
            </div>
          </div>
          {/* 앱 댓글 11/30: 총 지출 · 영수증 수를 한 줄씩 세로로 */}
          <div className="col" style={S('gap: 4u; padding-top: 10u; border-top: 1px solid #E9EDF1')}>
            <span className="row t13" style={S('justify-content: space-between')}><span className="sec">총 지출</span><b>{won(total)}</b></span>
            <span className="row t13" style={S('justify-content: space-between')}><span className="sec">첨부 영수증</span><b>{ts.receipts.length}장</b></span>
          </div>
        </section>

        {/* 나를 기준 목록 */}
        {left.length ? (
          <>
            {send.length ? <Group head="내가 보낼 돈">{send.map(lineRow)}</Group> : null}
            {recv.length ? <Group head="내가 받을 돈">{recv.map(lineRow)}</Group> : null}
          </>
        ) : (
          <div className="row" style={S('gap: 8u; padding: 0 6u; color: #0B6B45; font-weight: 600')}>
            <span className="ok"><Ic n="check" s={14} w={3} /></span>{ts.receipts.length ? '나와 관련된 정산이 모두 끝났어요' : '영수증을 올리면 여기서 나눠 보여 드려요'}
          </div>
        )}
        {done.length ? (
          <section className="col" style={S('gap: 6u; flex: none')}>
            <button type="button" className="gh row" onClick={() => setShowDone(!showDone)} style={{ border: 0, background: 'none', textAlign: 'left', gap: u(4), cursor: 'pointer' }}>
              끝난 정산 {done.length}건 <span style={{ display: 'flex', transform: showDone ? 'rotate(90deg)' : undefined }}><Ic n="chev" s={14} /></span>
            </button>
            {showDone ? (
              <div className="grp">
                {done.map((l) => (
                  <Row key={l.key} dim lead={<CatIcon cat={l.r.cat} />} title={`${l.dir === 'send' ? `${l.to}님에게` : `${l.from}님이`} ${won(l.amount)}`}
                    sub={`${l.r.cat} · ${l.dir === 'send' ? '보냈어요' : '받았어요'}`} right={<Pill k="g" onClick={() => undo(l)}>되돌리기</Pill>} />
                ))}
              </div>
            ) : null}
          </section>
        ) : null}

        {/* 항목별 지출 */}
        {byCat.length ? (
          <Group head="항목별 지출">
            {byCat.map(([c, rs]) => (
              <Fold key={c} open={openCat === c} onToggle={() => setOpenCat(openCat === c ? null : c)}
                head={<Row nested onClick={() => setOpenCat(openCat === c ? null : c)} lead={<CatIcon cat={c} />} title={c} sub={`영수증 ${rs.length}장`}
                  right={<Money>{won(rs.reduce((a, r) => a + r.amount, 0))}</Money>} chev />}>
                {rs.map((r) => (
                  <Row key={r.id} onClick={() => setStep({ k: 'receipt', id: r.id })} inset
                    lead={r.img ? <img src={r.img} alt="" style={{ width: u(40), height: u(40), borderRadius: u(10), objectFit: 'cover', flex: 'none' }} /> : <span style={{ width: u(40), flex: 'none' }} />}
                    title={r.title} sub={`${r.payer === ME ? '내가' : r.payer + '님이'} 결제 · ${r.split.length}명이 나눔 · ${r.when}`} right={<Money>{won(r.amount)}</Money>} />
                ))}
              </Fold>
            ))}
          </Group>
        ) : null}
        <span className="t12 sec" style={S('padding: 0 6u')}>한 사람 몫은 10원 단위로 맞추고, 남는 돈은 결제한 사람이 안아요. 시연 화면이라 실제 송금은 일어나지 않아요.</span>
      </main>

      {/* 영수증 올리기 (시트가 열려 있으면 숨김) */}
      {step ? null : <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: `${u(12)} ${u(16)} ${u(22)}`, background: 'linear-gradient(rgba(244,245,247,0), #F4F5F7 35%)', zIndex: 5 }}>
        <button type="button" className="pill p l" style={{ width: '100%', gap: u(8), boxShadow: '0 6px 18px rgba(20,112,184,.32)' }} onClick={() => setStep({ k: 'payer' })}>
          <Ic n="img" s={20} w={2} />영수증 올리기
        </button>
      </div>}
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />

      {st?.k === 'payer' ? (
        <Sheet title="누가 결제했나요?" sub="고르면 영수증 사진을 올려요 · 캡처나 찍은 사진" onClose={() => setStep(null)}>
          <div className="grp" style={{ background: '#F4F5F7' }}>
            {MEMBERS.map((w) => (
              <Row key={w} onClick={() => pickPayer(w)} lead={<Av who={w} />} title={w === ME ? `${w} (나)` : w} chev />
            ))}
          </div>
          <button type="button" className="t13 b6 ink" style={S('border: 0; background: none; padding: 4u 0; text-align: center')} onClick={() => read(ME)}>
            사진 없이 예시 영수증으로 해 보기
          </button>
        </Sheet>
      ) : null}

      {st?.k === 'reading' ? (
        <Sheet title="영수증을 읽고 있어요" sub={`${st.payer === ME ? '내가' : st.payer + '님이'} 결제한 영수증`} onClose={() => setStep(null)}>
          <div className="col" style={S('align-items: center; gap: 14u; padding: 8u 0 12u')}>
            {st.img ? <img src={st.img} alt="올린 영수증" style={{ maxHeight: u(180), maxWidth: '70%', borderRadius: u(14), boxShadow: '0 4px 16px rgba(14,28,43,.15)' }} /> : null}
            <span className="row t13 sec" style={S('gap: 8u')}><span className="spin" />상호 · 금액 · 분류를 찾는 중</span>
          </div>
        </Sheet>
      ) : null}

      {st?.k === 'confirm' ? (
        <Sheet title="이렇게 나눌까요?" sub={`${st.payer === ME ? '내가' : st.payer + '님이'} 결제 · 맞지 않으면 고쳐 주세요`} onClose={() => setStep(null)}>
          <div className="col" style={S('gap: 14u; overflow-y: auto; max-height: 60vh')}>
            <div className="row" style={S('gap: 12u; align-items: flex-start')}>
              {st.img ? <img src={st.img} alt="올린 영수증" style={{ width: u(72), height: u(96), objectFit: 'cover', borderRadius: u(12), flex: 'none' }} /> : null}
              <div className="col grow" style={S('gap: 8u; min-width: 0')}>
                <input className="fld" value={st.title} aria-label="상호 · 내용" placeholder="상호 · 내용" onChange={(e) => setStep({ ...st, title: e.target.value })} />
                <input className="fld amt" value={st.amount ? Number(st.amount.replace(/[^0-9]/g, '') || 0).toLocaleString('ko-KR') : ''} inputMode="numeric" aria-label="금액"
                  onChange={(e) => setStep({ ...st, amount: e.target.value.replace(/[^0-9]/g, '') })} />
              </div>
            </div>
            <div className="col" style={S('gap: 8u')}>
              <span className="t13 b6 sec">분류</span>
              <div className="row" style={S('gap: 6u; flex-wrap: wrap')}>
                {CATS.map((c) => (
                  <button key={c} type="button" className={'tog' + (st.cat === c ? ' on' : '')} aria-pressed={st.cat === c} onClick={() => setStep({ ...st, cat: c })}>
                    <img src={`./img/ic-${CAT_IMG[c]}.png`} alt="" style={{ width: u(26), height: u(26), objectFit: 'contain' }} />{c}
                  </button>
                ))}
              </div>
            </div>
            <div className="col" style={S('gap: 8u')}>
              <span className="t13 b6 sec">누구와 나눴나요</span>
              <div className="row" style={S('gap: 6u; flex-wrap: wrap')}>
                {MEMBERS.map((w) => {
                  const on = st.split.includes(w);
                  return (
                    <button key={w} type="button" className={'tog' + (on ? ' on' : '')} aria-pressed={on}
                      onClick={() => setStep({ ...st, split: on ? st.split.filter((x) => x !== w) : [...st.split, w] })}>
                      <Av who={w} small />{w === ME ? '나' : w}
                    </button>
                  );
                })}
              </div>
              {st.split.length && Number(st.amount) ? (
                <span className="t13 sec">{st.split.length}명이 나눠요 · 1인 {won(shareOf({ amount: Number(st.amount), split: st.split } as Receipt))}</span>
              ) : null}
            </div>
            <span className="t12 sec row" style={S('gap: 6u; align-items: flex-start')}>
              <span style={S('display: flex; flex: none; padding-top: 1u')}><Ic n="info" s={13} /></span>
              <span>시연 화면이라 영수증 글자를 실제로 읽지 않고 예시 값으로 채웠어요. 영수증과 다르면 고쳐서 저장하세요.</span>
            </span>
          </div>
          <button type="button" className="pill p l" style={{ width: '100%', flex: 'none' }} onClick={() => save(st)}>나누기</button>
        </Sheet>
      ) : null}

      {rcp ? (
        <Sheet title={rcp.title} sub={`${rcp.cat} · ${rcp.when} · ${rcp.payer === ME ? '내가' : rcp.payer + '님이'} 결제`} onClose={() => setStep(null)}>
          <div className="col" style={S('gap: 12u')}>
            {rcp.img ? <img src={rcp.img} alt="영수증 사진" style={{ maxHeight: u(220), maxWidth: '100%', alignSelf: 'center', borderRadius: u(14) }} /> : null}
            <div className="grp" style={{ background: '#F4F5F7' }}>
              <Row title="금액" right={<Money>{won(rcp.amount)}</Money>} />
              <Row title="나눈 사람" right={<span className="row" style={S('gap: 4u')}>{rcp.split.map((w) => <Av key={w} who={w} small />)}</span>} />
              <Row title="1인 몫" right={<Money>{won(shareOf(rcp))}</Money>} />
            </div>
          </div>
          <div className="row" style={S('gap: 8u; flex: none')}>
            <Pill k="g" l style={{ flex: 1 }} onClick={() => remove(rcp.id)}>영수증 지우기</Pill>
            <Pill k="p" l style={{ flex: 1 }} onClick={() => setStep(null)}>확인</Pill>
          </div>
        </Sheet>
      ) : null}
    </Ph>
  );
}

function Fold({ head, open, children }: { head: ReactNode; open: boolean; onToggle: () => void; children: ReactNode }) {
  return <>{head}{open ? children : null}</>;
}
