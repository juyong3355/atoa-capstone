// AtoA 시연 데모 · 04 선호 투표 · 261124 v0.1
// 다른 사람의 응답은 시안 값(수진: 정동진 바다마을횟집 좋아요, 해마루 나쁘지 않아요). 내 응답을 바꾸면 집계가 바로 바뀜
import { useToast } from '../App';
import { useNav } from '../nav';
import { Av, Bar, Btn, Foot, Ph, S, Sq } from '../ui/kit';
import { useStore } from '../state/store';

const LABELS = ['좋아요', '나쁘지 않아요', '별로예요'];
const OTHERS: Record<string, number> = { '정동진 바다마을횟집': 0, '해마루': 1 }; // 수진

function Opt({ name, sub }: { name: string; sub: string }) {
  const { s, d } = useStore();
  const mine = s.vote[name];
  const counts = [0, 0, 0];
  counts[OTHERS[name]]++;
  if (mine != null) counts[mine]++;
  return (
    <div className="card col" style={S('gap: 10u')}>
      <div className="row">
        <Sq size={56} name={name} />
        <div className="col grow" style={{ gap: 0 }}><span className="h3">{name}</span><span className="t13 sec">{sub}</span></div>
        <span className="row" style={S('gap: 3u')}><Av who="수진" small />{mine != null ? <Av who="주용" small /> : null}</span>
      </div>
      <div className="row" style={S('gap: 6u')}>
        {LABELS.map((l, i) => (
          <button key={l} type="button" className={`btn ${i === mine ? 'p' : 'g'} m`} style={S('font-size: 13u; padding: 0 4u; flex: 1')} aria-pressed={i === mine}
            onClick={() => d({ t: 'set', v: { vote: { ...s.vote, [name]: i } } })}>
            {l}
          </button>
        ))}
      </div>
      <span className="t12 sec">지금까지 {LABELS.map((l, i) => `${l} ${counts[i]}`).join(' · ')}</span>
    </div>
  );
}

export function Vote() {
  const nav = useNav();
  const toast = useToast();
  return (
    <Ph soft>
      <Bar title="맛집 선호 투표" onBack={nav.back} />
      <main className="body">
        <div className="col" style={S('gap: 6u')}>
          <h2 className="h2">1.1 점심, 어디가 좋을까요?</h2>
          <span className="t13 sec">주용 님이 올림 · 2/3명 응답</span>
        </div>
        <Opt name="정동진 바다마을횟집" sub="모듬회 · 정동진" />
        <Opt name="해마루" sub="모듬회 · 안목" />
        <div className="flat col t13 sec" style={S('gap: 4u')}>
          <span className="b6" style={{ color: '#0E1C2B' }}>선호도를 알아보는 투표예요</span>
          <span>결과로 정해지지 않아요. 서로의 마음을 보는 용도예요.</span>
          <span>응답은 언제든 바꿀 수 있어요.</span>
          <span>무엇을 넣을지는 동선을 만들 때 각자 골라요.</span>
        </div>
      </main>
      <Foot><Btn k="p" onClick={() => { toast('응답을 남겼어요'); nav.back(); }}>응답 남기기</Btn></Foot>
    </Ph>
  );
}
