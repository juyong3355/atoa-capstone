// AtoA 시연 데모 · 정산 (모달 시트) · 지출 내역 · 261127 v1.2
// 참고 「AtoA UI · Apple HIG 적용안」의 '정산 — 모달 시트(어느 탭에서 열어도 같은 화면)'.
// 참고안에 없던 이어지는 화면을 채움: 송금 시트(수단 → 보냈어요), 받을 돈 시트(다시 알림 · 받았어요), 완료 탭, 지난 내역, 새 정산, 지출 내역, 지출 추가
// 금액은 지출에서 계산한다 (settle/calc.ts). 시연 화면이라 실제 송금은 일어나지 않는다
import { useMemo, useState } from 'react';
import { useToast } from '../App';
import { useNav } from '../nav';
import { useStore } from '../state/store';
import { Bar, Btn, Foot, Ic, josa, Ph, S, Tag, u } from '../ui/kit';
import { Group, Money, Pav, Pill, Row } from '../ui/social';
import { ChoiceRow, RadioRow, Sheet } from '../datecoord/ui';
import { callName, ME_ID, SETTLE_PAST } from '../data/social';
import { balances, keyOf, sharesOf, won, type Payment, type Transfer } from '../settle/calc';
import { groupsOf, isNudged, myLeft, type GroupView } from '../settle/view';

type Open =
  | { k: 'pay' | 'recv'; g: string; t: Transfer }
  | { k: 'past' }
  | { k: 'new' }
  | { k: 'add'; g: string };

const Arrow = () => <span className="ar" style={S('padding: 0 3u')}>→</span>;
const who = (t: Pick<Transfer, 'from' | 'to'>) => <>{callName(t.from)}<Arrow />{callName(t.to)}</>;
// 앱 댓글 11/30: 제목 아래에는 날짜만 — 인원 · 총액 · 1인 금액은 제목 오른쪽 '>'(상세)에서
const groupSub = (g: GroupView) => g.when;

export function Settle() {
  const nav = useNav();
  const toast = useToast();
  const { s, d } = useStore();
  const x = s.social;
  const groups = useMemo(() => groupsOf(x), [x]);
  const mine = myLeft(groups);
  const [tab, setTab] = useState<'left' | 'done'>('left');
  const [open, setOpen] = useState<Open | null>(null);
  const live = groups.filter((g) => g.left.length || !g.expenses.length);
  const done: (Payment & { title: string })[] = [
    ...[...x.pays].reverse().map((p) => ({ ...p, title: groups.find((g) => g.id === p.g)?.title || '' })),
    ...groups.flatMap((g) => g.payments.map((p) => ({ ...p, title: g.title }))),
  ];
  const nudge = (g: GroupView, t: Transfer) => {
    d({ t: 'social', f: (v) => ({ ...v, nudged: [...v.nudged, keyOf(g.id, t)] }) });
    toast(`${t.from}님에게 알림을 보냈어요`);
  };
  const og = open && 'g' in open ? groups.find((g) => g.id === open.g) : undefined;

  return (
    <Ph style={{ background: '#0E1C2B' }}>
      <span className="under" aria-hidden="true" />
      <section className="modal slidein" role="dialog" aria-label="정산">
        <header className="row" style={S('padding: 12u 12u 6u; gap: 8u; flex: none')}>
          <button type="button" className="cbtn" aria-label="닫기" onClick={() => nav.back()}><Ic n="x" s={20} w={2.2} /></button>
          <h1 className="grow" style={S('text-align: center; font-size: 17u; line-height: 24u; font-weight: 700; padding-left: 36u')}>정산</h1>
          <Pill k="w" l onClick={() => setOpen({ k: 'past' })} style={S('padding: 0 14u; font-size: 14u')}>지난 내역</Pill>
        </header>
        <div style={S('padding: 6u 12u 8u; flex: none')}>
          <div className="segx" role="group" aria-label="정산 나눠 보기">
            <button type="button" className={tab === 'left' ? 'on' : ''} aria-pressed={tab === 'left'} onClick={() => setTab('left')}>남은 정산 {mine.list.length}</button>
            <button type="button" className={tab === 'done' ? 'on' : ''} aria-pressed={tab === 'done'} onClick={() => setTab('done')}>완료 {done.length}</button>
          </div>
        </div>

        {tab === 'left' ? (
          <main className="body" style={S('padding: 4u 12u 24u; gap: 16u')}>
            <div className="grp" style={S('flex-direction: row; padding: 14u 16u 16u; gap: 8u')}>
              <div className="col grow" style={S('gap: 2u')}>
                <span className="t13 sec">받을 돈{mine.recvN ? ` · ${mine.recvN}명` : ''}</span>
                <span className="big ink">{won(mine.recv)}</span>
              </div>
              <div className="col grow" style={S('gap: 2u')}>
                <span className="t13 sec">보낼 돈{mine.sendN ? ` · ${mine.sendN}명` : ''}</span>
                <span className="big">{won(mine.send)}</span>
              </div>
            </div>
            {!mine.list.length ? (
              <div className="row" style={S('gap: 8u; padding: 0 6u; color: #0B6B45; font-weight: 600')}>
                <span className="ok"><Ic n="check" s={14} w={3} /></span>내 정산은 모두 끝났어요
              </div>
            ) : null}

            {live.map((g) => (
              <section key={g.id} className="col" style={S('gap: 8u; flex: none')} aria-label={g.title}>
                {/* 앱 댓글 11/30: 제목 오른쪽 끝 '>' — 누르면 그 여행 정산의 상세(지출 내역) */}
                <div className="row" style={S('gap: 4u; padding: 0 0 0 6u')}>
                  <div className="col grow" style={S('gap: 0; min-width: 0')}>
                    <h2 style={S('font-size: 18u; line-height: 25u; font-weight: 700')}>{g.title}</h2>
                    <span className="t13 sec">{groupSub(g)}</span>
                  </div>
                  <button type="button" className="ib" aria-label={`${g.title} 정산 자세히 보기`} onClick={() => nav.go('expenses', { g: g.id })}><Ic n="chev" s={22} w={2.2} /></button>
                </div>
                {g.expenses.length ? (
                  <>
                    <div className="grp">
                      {g.left.map((t) => {
                        const recv = t.to === ME_ID, send = t.from === ME_ID;
                        const other = recv ? t.from : send ? t.to : t.from;
                        const asked = g.asked?.[`${t.from}>${t.to}`];
                        const nd = isNudged(x, g.id, t);
                        return (
                          <Row key={keyOf(g.id, t)} inset nested={recv || send} lead={<Pav id={other} size={36} />}
                            label={`${callName(t.from)}에서 ${callName(t.to)}에게 ${won(t.amount)}`}
                            title={<>{who(t)} <Money>{won(t.amount)}</Money></>}
                            sub={recv ? (nd ? '방금 알림을 보냈어요' : asked || '아직 요청하지 않았어요') : send ? '토스 · 카카오페이로 보내기' : '아직 정산 전이에요'}
                            onClick={recv || send ? () => setOpen({ k: recv ? 'recv' : 'pay', g: g.id, t }) : undefined}
                            right={recv ? <Pill k="g" disabled={nd} onClick={() => nudge(g, t)}>{nd ? '알림 보냄' : asked ? '다시 알림' : '요청하기'}</Pill>
                              : send ? <Pill k="p" onClick={() => setOpen({ k: 'pay', g: g.id, t })}>송금</Pill> : null} />
                        );
                      })}
                      {g.done.map((p, i) => (
                        <Row key={'d' + i} inset dim lead={<Pav id={p.from} size={36} style={{ opacity: 0.75 }} />}
                          title={<>{who(p)} {won(p.amount)}</>} sub={`${p.when} 정산 완료`}
                          right={<span className="ok" aria-label="완료"><Ic n="check" s={14} w={3} /></span>} />
                      ))}
                      <Row title="지출 내역" chev onClick={() => nav.go('expenses', { g: g.id })}
                        right={<span className="sec">{g.expenses.length}건</span>} />
                    </div>
                  </>
                ) : (
                  <div className="grp" style={S('flex-direction: row; align-items: center; padding: 14u 14u 14u 16u; gap: 12u')}>
                    <span className="grow sec" style={S('font-size: 14u; line-height: 20u')}>아직 지출이 없어요. 모임이 끝나면 여기서 나눠요.</span>
                    <Pill k="s" onClick={() => setOpen({ k: 'add', g: g.id })}>지출 추가</Pill>
                  </div>
                )}
              </section>
            ))}

            <button type="button" className="pill w l" style={S('align-self: stretch; height: 52u; border-radius: 18u; color: #0F5E9C')} onClick={() => setOpen({ k: 'new' })}>
              <Ic n="plus" s={18} w={2.4} />새 정산 만들기
            </button>
          </main>
        ) : (
          <main className="body" style={S('padding: 4u 12u 24u; gap: 12u')}>
            {done.length ? (
              <Group head="끝난 송금">
                {done.map((p, i) => (
                  <Row key={i} inset lead={<Pav id={p.from === ME_ID ? p.to : p.from} size={36} />}
                    title={<>{who(p)} <Money>{won(p.amount)}</Money></>} sub={`${p.title} · ${p.when} 정산 완료`}
                    right={<span className="ok" aria-label="완료"><Ic n="check" s={14} w={3} /></span>} />
                ))}
              </Group>
            ) : <span className="sec" style={S('padding: 24u 6u; text-align: center')}>아직 끝난 송금이 없어요</span>}
            <span className="t12 sec" style={S('padding: 0 6u')}>정산이 모두 끝난 여행은 '지난 내역'에 모여요.</span>
          </main>
        )}
      </section>

      {open?.k === 'pay' && og ? <PaySheet g={og} t={open.t} onClose={() => setOpen(null)} /> : null}
      {open?.k === 'recv' && og ? <RecvSheet g={og} t={open.t} nudged={isNudged(x, og.id, open.t)} onNudge={() => nudge(og, open.t)} onClose={() => setOpen(null)} /> : null}
      {open?.k === 'add' ? <AddExpenseSheet gid={open.g} onClose={() => setOpen(null)} /> : null}
      {open?.k === 'past' ? (
        <Sheet title="지난 내역" sub="정산이 모두 끝난 여행이에요" onClose={() => setOpen(null)}>
          <div className="col" style={S('gap: 0')}>
            {SETTLE_PAST.map((p) => (
              <div key={p.title} className="lr" style={S('min-height: 60u; gap: 12u; box-shadow: 0 1px 0 #EEF1F4')}>
                <span className="tool" style={S('width: 40u; height: 40u; border-radius: 12u; flex: none')}><Ic n="receipt" s={20} w={1.8} /></span>
                <span className="col grow" style={S('gap: 0; min-width: 0')}>
                  <span className="b6 el">{p.title}</span>
                  <span className="t13 sec el">{p.when} · {p.n}명 · 총 {won(p.total)}</span>
                </span>
                <Tag k="g">송금 {p.sends}건 완료</Tag>
              </div>
            ))}
          </div>
        </Sheet>
      ) : null}
      {open?.k === 'new' ? (
        <Sheet title="새 정산 만들기" sub="여행방을 고르면 일행이 그대로 들어와요" onClose={() => setOpen(null)}>
          <div className="col" style={S('gap: 8u')}>
            {s.dc.rooms.filter((r) => !r.solo).map((r) => {
              const id = 'sg-' + r.id;
              const has = groups.some((g) => g.id === id);
              return (
                <ChoiceRow key={r.id} icon="users" photo={r.photo} title={r.name} sub={`${r.members.length}명 · ${r.members.map((m) => callName(m)).join(', ')}`}
                  right={has ? <Tag k="b">정산 중</Tag> : null}
                  onClick={() => {
                    if (!has) d({ t: 'social', f: (v) => ({ ...v, sgroups: [...v.sgroups, { id, title: r.name, when: '오늘 만듦', members: [...r.members] }] }) });
                    setOpen({ k: 'add', g: id });
                  }} />
              );
            })}
          </div>
          <span className="t13 sec">여행방 없이 만드는 모임 정산은 준비 중이에요.</span>
        </Sheet>
      ) : null}
    </Ph>
  );
}

// ---- 보낼 돈: 수단을 고르고 '보내기' → 완료 표시
function PaySheet({ g, t, onClose }: { g: GroupView; t: Transfer; onClose: () => void }) {
  const { d } = useStore();
  const [how, setHow] = useState<'토스' | '카카오페이' | '직접'>('토스');
  const [ok, setOk] = useState(false);
  const pay = () => {
    d({ t: 'social', f: (v) => ({ ...v, pays: [...v.pays, { g: g.id, from: t.from, to: t.to, amount: t.amount, when: '방금' }] }) });
    setOk(true);
  };
  if (ok) {
    return (
      <Sheet title="보냈어요" label="송금 완료" onClose={onClose}>
        <div className="col" style={S('align-items: center; gap: 10u; padding: 8u 0 4u')}>
          <span className="ok pop2" style={S('width: 64u; height: 64u')}><Ic n="check" s={34} w={3} /></span>
          <span className="big">{won(t.amount)}</span>
          <span className="sec" style={{ textAlign: 'center' }}>{t.to}님에게 {how === '직접' ? '보낸 것으로 표시했어요' : `${josa(how, '으로')} 보냈어요`}.<br />{g.title} 정산에 바로 반영돼요.</span>
        </div>
        <Btn onClick={onClose}>확인</Btn>
      </Sheet>
    );
  }
  return (
    <Sheet title={`${t.to}님에게 보내기`} sub={`${g.title} · ${g.when}`} onClose={onClose}>
      <div className="row" style={S('gap: 12u')}>
        <Pav id={t.to} size={48} />
        <div className="col grow" style={S('gap: 0')}>
          <span className="t13 sec">보낼 돈</span>
          <span className="big">{won(t.amount)}</span>
        </div>
      </div>
      <div className="col" role="radiogroup" aria-label="보내는 방법" style={S('gap: 8u')}>
        <RadioRow title="토스로 보내기" sub="토스 앱이 열려요" on={how === '토스'} onClick={() => setHow('토스')} />
        <RadioRow title="카카오페이로 보내기" sub="카카오톡 송금이 열려요" on={how === '카카오페이'} onClick={() => setHow('카카오페이')} />
        <RadioRow title="이미 직접 보냈어요" sub="계좌 이체 · 현금으로 보낸 것을 표시만 해요" on={how === '직접'} onClick={() => setHow('직접')} />
      </div>
      <span className="t12 sec">시연 화면이라 실제 송금은 일어나지 않아요.</span>
      <Btn onClick={pay}>{how === '직접' ? '보냈어요로 표시' : `${won(t.amount)} 보내기`}</Btn>
    </Sheet>
  );
}

// ---- 받을 돈: 왜 이 금액인지 + 다시 알림 · 받았어요
function RecvSheet({ g, t, nudged, onNudge, onClose }: { g: GroupView; t: Transfer; nudged: boolean; onNudge: () => void; onClose: () => void }) {
  const { d } = useStore();
  const toast = useToast();
  const got = () => {
    d({ t: 'social', f: (v) => ({ ...v, pays: [...v.pays, { g: g.id, from: t.from, to: t.to, amount: t.amount, when: '방금' }] }) });
    toast(`${t.from}님과의 정산을 끝냈어요`);
    onClose();
  };
  const paid = g.paid[ME_ID] || 0, share = g.share[ME_ID] || 0;
  return (
    <Sheet title={`${t.from}님에게 받을 돈`} sub={`${g.title} · ${g.when}`} onClose={onClose}>
      <div className="row" style={S('gap: 12u')}>
        <Pav id={t.from} size={48} />
        <span className="big ink">{won(t.amount)}</span>
      </div>
      <div className="flat col" style={S('gap: 6u')}>
        <div className="row" style={{ justifyContent: 'space-between' }}><span className="sec">내가 낸 돈</span><Money>{won(paid)}</Money></div>
        <div className="row" style={{ justifyContent: 'space-between' }}><span className="sec">내 몫{g.perHead ? ` (1인)` : ''}</span><Money>− {won(share)}</Money></div>
        <div className="dv" />
        <div className="row" style={{ justifyContent: 'space-between' }}><span className="b6">더 낸 돈</span><Money ink>{won(paid - share)}</Money></div>
      </div>
      <span className="t13 sec">{t.from}님이 보냈다면 '받았어요'를 눌러 정산을 끝내요.</span>
      <div className="row" style={S('gap: 8u')}>
        <Btn k="g" disabled={nudged} onClick={onNudge}>{nudged ? '알림 보냄' : '다시 알림'}</Btn>
        <Btn onClick={got}>받았어요</Btn>
      </div>
    </Sheet>
  );
}

// ---- 지출 추가: 금액 · 무엇 · 누가 냈나 · 누구와 나눴나
const QUICK = [1000, 5000, 10000, 50000];
export function AddExpenseSheet({ gid, onClose }: { gid: string; onClose: () => void }) {
  const { s, d } = useStore();
  const toast = useToast();
  const g = groupsOf(s.social).find((v) => v.id === gid);
  const members = g?.members || [];
  const [amount, setAmount] = useState(0);
  const [title, setTitle] = useState('');
  const [by, setBy] = useState(ME_ID);
  const [among, setAmong] = useState<string[]>(members);
  if (!g) return null;
  const each = among.length ? sharesOf({ id: '', title: '', amount, by, among }, members) : {};
  const per = among.length ? Math.floor(amount / among.length) : 0;
  const can = amount > 0 && title.trim().length > 0 && among.length > 0;
  const save = () => {
    const e = { id: 'n' + Date.now(), title: title.trim(), amount, by, day: '방금 추가', ...(among.length === members.length ? {} : { among }) };
    d({ t: 'social', f: (v) => ({ ...v, expenses: { ...v.expenses, [gid]: [...(v.expenses[gid] || []), e] } }) });
    toast(`${e.title} ${won(amount)}을 더했어요`);
    onClose();
  };
  return (
    <Sheet title="지출 추가" sub={`${g.title} · ${members.length}명`} onClose={onClose}>
      <div className="col" style={S('gap: 8u')}>
        <input className="fld amt" inputMode="numeric" aria-label="금액" placeholder="0원" value={amount ? won(amount) : ''}
          onChange={(e) => setAmount(Math.min(99999999, Number(e.target.value.replace(/\D/g, '')) || 0))} />
        <div className="row hsc chipx" style={S('gap: 6u')}>
          {QUICK.map((q) => <Pill key={q} k="g" onClick={() => setAmount((a) => Math.min(99999999, a + q))}>+{q >= 10000 ? `${q / 10000}만` : `${q / 1000}천`}</Pill>)}
          {amount ? <Pill k="w" onClick={() => setAmount(0)}>지우기</Pill> : null}
        </div>
      </div>
      <input className="fld" aria-label="무엇에 썼나요" placeholder="무엇에 썼나요? (예: 저녁 식사)" maxLength={20} value={title} onChange={(e) => setTitle(e.target.value)} />
      <div className="col" style={S('gap: 8u')}>
        <span className="t13 sec b6">누가 냈나요</span>
        <div className="wrap" role="radiogroup" aria-label="낸 사람">
          {members.map((m) => (
            <button key={m} type="button" role="radio" aria-checked={by === m} className={'tog' + (by === m ? ' on' : '')} onClick={() => setBy(m)}>
              <Pav id={m} size={28} />{callName(m)}
            </button>
          ))}
        </div>
      </div>
      <div className="col" style={S('gap: 8u')}>
        <span className="t13 sec b6">누구와 나눴나요</span>
        <div className="wrap" role="group" aria-label="나눈 사람">
          {members.map((m) => {
            const on = among.includes(m);
            return (
              <button key={m} type="button" aria-pressed={on} className={'tog' + (on ? ' on' : '')}
                onClick={() => setAmong((a) => (on ? a.filter((v) => v !== m) : members.filter((v) => v === m || a.includes(v))))}>
                <Pav id={m} size={28} />{callName(m)}
              </button>
            );
          })}
        </div>
        <span className="t13 sec">{among.length ? `${among.length}명이 나눠요 · 1인 ${won(per)}${amount && per * among.length !== amount ? ` (남는 ${won(amount - per * among.length)}은 ${callName(Object.keys(each).find((k) => each[k] !== per) || by)} 몫)` : ''}` : '나눌 사람을 한 명 이상 골라 주세요'}</span>
      </div>
      <Btn disabled={!can} onClick={save}>더하기</Btn>
    </Sheet>
  );
}

// ---- 지출 내역: 사람별 낸 돈 · 몫, 날짜별 지출
export function Expenses({ g: gid }: { g: string }) {
  const nav = useNav();
  const { s } = useStore();
  const [add, setAdd] = useState(false);
  const g = groupsOf(s.social).find((v) => v.id === gid);
  if (!g) {
    return (
      <Ph soft>
        <Bar title="지출 내역" onBack={() => nav.back()} />
        <main className="body"><span className="sec">정산을 찾지 못했어요</span></main>
      </Ph>
    );
  }
  const bal = balances(g.members, g.expenses, g.done);
  const days = [...new Set(g.expenses.map((e) => e.day || ''))];
  return (
    <Ph soft>
      <Bar title={`${g.title} 지출`} onBack={() => nav.back()} />
      <main className="body" style={S('padding: 4u 12u 16u; gap: 16u')}>
        <div className="grp" style={S('padding: 14u 16u 16u; gap: 2u')}>
          <span className="t13 sec">총 지출 · {g.expenses.length}건</span>
          <span className="big">{won(g.total)}</span>
          <span className="t13 sec">{[g.when, `${g.members.length}명`, g.perHead ? `1인 ${won(g.perHead)}` : ''].filter(Boolean).join(' · ')}</span>
        </div>
        <Group head="사람별">
          {g.members.map((m) => {
            const b = bal[m] || 0;
            const moved = (g.paid[m] || 0) !== (g.share[m] || 0);
            return (
              <Row key={m} inset lead={<Pav id={m} size={36} />} title={m === ME_ID ? '나' : m}
                sub={g.perHead ? `낸 돈 ${won(g.paid[m] || 0)}` : `낸 돈 ${won(g.paid[m] || 0)} · 몫 ${won(g.share[m] || 0)}`}
                right={b > 0 ? <Money ink>받을 돈 {won(b)}</Money> : b < 0 ? <Money>보낼 돈 {won(-b)}</Money> : g.expenses.length ? <Tag k="g">{moved ? '정산 끝' : '딱 맞아요'}</Tag> : null} />
            );
          })}
        </Group>
        {days.map((day) => (
          <Group key={day} head={day || '지출'}>
            {g.expenses.filter((e) => (e.day || '') === day).map((e) => {
              const n = e.among?.length || g.members.length;
              return (
                <Row key={e.id} lead={<span className="tool" style={{ width: u(36), height: u(36), borderRadius: u(11), flex: 'none' }}><Ic n="receipt" s={18} w={1.8} /></span>}
                  title={e.title} sub={`${callName(e.by)} 결제 · ${n}명이 나눔`} right={<Money>{won(e.amount)}</Money>} />
              );
            })}
          </Group>
        ))}
        {!g.expenses.length ? <span className="sec" style={S('text-align: center; padding: 20u 0')}>아직 지출이 없어요. 첫 지출을 더해 보세요.</span> : null}
      </main>
      <Foot><Btn icon="plus" onClick={() => setAdd(true)}>지출 추가</Btn></Foot>
      {add ? <AddExpenseSheet gid={gid} onClose={() => setAdd(false)} /> : null}
    </Ph>
  );
}
