// AtoA 시연 데모 · 커뮤니티 · v2.5: v1.4를 디자인 기준 판으로 옮김 (프로필 화면은 아직 없어 사람 이름을 눌러도 이동 안 함 · BYC 기본 방 없음)
// AtoA 시연 데모 · 커뮤니티 (안 B · 여행 피드) · 261129 v1.4
// 근거: 10_커뮤니티_기능명세_261128_v0.1 · v0.2, 11_커뮤니티_화면시안_기록 v0.2. 화면 ID는 명세 그대로
//   B1 피드(추천 · 팔로잉, 빈 팔로잉 = B4) · B2 후기 상세 · B3 축제 · 행사 · W1 · W2 후기 쓰기
//   C1 코스 상세 · C2 지자체 채널 · C3 가져오기 시트 · C4 장소 골라 추가 · C5 다시 짜기 결과 · C6 이 코스로 여행 시작 · C7 댓글 · C8 코스 찾기
// 숫자(좋아요 · 가져간 횟수 · 팔로워) · 후기 글 · 댓글 · 인플루언서 이름은 시연용 예시 (명세 7.4)
import { useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useToast } from '../App';
import { useNav } from '../nav';
import {
  channel, channelCourses, CHANNELS, COURSES2, course, coursePhoto, CREATOR_COLOR, EVENTS2, evWhen, md, nowEvents, placedStops, POSTS,
  SOURCE_LABEL, stopsOf, TODAY, whoName, evDates, type Comment, type Course, type Ev, type Post,
} from '../data/community';
import { recompose, type Recomposed } from '../data/recompose';
import { PLACES, TRIPS, type TripId } from '../data/places';
import { person } from '../data/social';
import { MapView, type LL, type LineSpec, type MarkerSpec } from '../map/MapView';
import { LPin, PPin } from '../map/pins';
import { Bar, bg, Btn, Chips, Circ, Foot, Heart, HeartIcon, Ic, josa, Ph, S, Seg, Sq, Sqf, Tag, Traveler } from '../ui/kit';
import { TabBar } from '../ui/TabBar';
import { isPicked, useStore, type Action, type State } from '../state/store';
import { GANGNEUNG } from '../datecoord/model';
import { GRID2, Hero } from './Places';
import { liveLeg, TRow } from './Group';
import { useLive } from '../api/live';
import { breakHit, dur, hm, legText, retime, type EditRow, type TItem } from '../data/plans';


const DAY_COLORS = ['#1470B8', '#D2640F', '#0B8F6A'];
const nights = (d: number) => (d === 1 ? '당일' : `${d - 1}박 ${d}일`);
const fmtWon = (n: number) => n.toLocaleString('ko-KR') + '원';

// ---- 작은 부품
function SrcTag({ c }: { c: Course }) {
  const [t, fg, bgc] = SOURCE_LABEL[c.source];
  return <span className="tag" style={{ color: fg, background: bgc, fontWeight: 600 }}>{c.source === 'visited' ? c.sourceNote : t}</span>;
}
// v2.5: 군 채널 원 안의 그림 — 군마다 특징을 추가해 새로 그린 아이콘 (군청 로고 · CI가 아님. 채널은 시연용 예시)
const CH_ICON: Record<string, (c: string) => ReactNode> = {
  // 봉화: 산타마을 트리
  'ch-bh': (c) => <><path d="M12 3.2l1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3z" fill="#F2B705" /><path d="M12 8.5l4.2 5h-2.2l3.6 4.5H6.4l3.6-4.5H7.8z" fill={c} /><rect x="10.9" y="18" width="2.2" height="2.8" rx=".5" fill="#8A5A2B" /><circle cx="10.4" cy="14.6" r=".8" fill="#E5484D" /><circle cx="13.8" cy="16.6" r=".8" fill="#F2B705" /></>,
  // 영양: 별이 뜬 밤하늘
  'ch-yy': (c) => <><path d="M14.8 4.5a7.5 7.5 0 1 0 4.7 12.9A6.2 6.2 0 0 1 14.8 4.5z" fill={c} /><path d="M7.2 5.2l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5z" fill="#F2B705" /><path d="M18.6 8.4l.4 1 1 .4-1 .4-.4 1-.4-1-1-.4 1-.4z" fill="#F2B705" /><circle cx="5.4" cy="11.5" r=".7" fill="#F2B705" /></>,
  // 청송: 얼음골 폭포와 산
  'ch-cs': (c) => <><path d="M2.8 19.5l5.6-9 3.2 4.6 2.6-3.8 7 8.2z" fill={c} /><path d="M8.4 10.5l1.6 2.3-1.6-.6-1.4.8z" fill="#FFFFFF" /><path d="M14.2 11.3l1.5 1.8-1.3-.3-1.1.6z" fill="#FFFFFF" /><path d="M11.2 4.5h1.6v4.2l-.8 1.6-.8-1.6z" fill="#7CC4F2" /><path d="M9.2 5.5h1.2v2.6l-.6 1-.6-1z" fill="#7CC4F2" /><path d="M13.6 5.5h1.2v2.6l-.6 1-.6-1z" fill="#7CC4F2" /></>,
  // 영덕: 대게
  'ch-yd': (c) => <><ellipse cx="12" cy="13.5" rx="5" ry="3.6" fill={c} /><circle cx="10.2" cy="9.4" r=".9" fill={c} /><circle cx="13.8" cy="9.4" r=".9" fill={c} /><path d="M7.4 12.2L4 9.6M7.2 14.4L3.6 14.6M7.8 16.2L4.8 18.6M16.6 12.2L20 9.6M16.8 14.4l3.6.2M16.2 16.2l3 2.4" stroke={c} strokeWidth="1.3" strokeLinecap="round" /><path d="M4 9.6l-.6-2.2 1.9 1M20 9.6l.6-2.2-1.9 1" stroke={c} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" fill="none" /></>,
  // 울진: 바다와 해
  'ch-uj': (c) => <><circle cx="12" cy="10" r="3.6" fill="#F2B705" /><path d="M3 15.2c1.5 0 1.5-1.2 3-1.2s1.5 1.2 3 1.2 1.5-1.2 3-1.2 1.5 1.2 3 1.2 1.5-1.2 3-1.2 1.5 1.2 3 1.2" stroke={c} strokeWidth="1.6" fill="none" strokeLinecap="round" /><path d="M3 18.6c1.5 0 1.5-1.2 3-1.2s1.5 1.2 3 1.2 1.5-1.2 3-1.2 1.5 1.2 3 1.2 1.5-1.2 3-1.2 1.5 1.2 3 1.2" stroke={c} strokeWidth="1.6" fill="none" strokeLinecap="round" /></>,
};
function Who({ id, size = 36 }: { id: string; size?: number }) {
  const ch = channel(id);
  if (ch && CH_ICON[ch.id]) {
    return (
      <span className="av" aria-label={whoName(id)} style={{ width: `calc(var(--u)*${size}px)`, height: `calc(var(--u)*${size}px)`, background: '#FFFFFF', boxShadow: `inset 0 0 0 calc(var(--u)*2px) ${ch.color}`, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <svg viewBox="0 0 24 24" width="66%" height="66%" aria-hidden>{CH_ICON[ch.id](ch.color)}</svg>
      </span>
    );
  }
  const color = ch ? ch.color : CREATOR_COLOR[id] || person(id).color;
  const label = ch ? ch.name[0] : id[0];
  return (
    <span className="av" aria-label={whoName(id)} style={{ width: `calc(var(--u)*${size}px)`, height: `calc(var(--u)*${size}px)`, background: ch ? '#FFFFFF' : color, color: ch ? color : '#FFFFFF', boxShadow: ch ? `inset 0 0 0 calc(var(--u)*2px) ${color}` : undefined, flex: 'none' }}>
      {ch ? label : <Traveler fg={ch ? color : '#FFFFFF'} bg={color} who={id} />}
    </span>
  );
}
function FollowBtn({ id }: { id: string }) {
  const { s, d } = useStore();
  const on = s.social.following.includes(id);
  return (
    <button type="button" className={'btn m ' + (on ? 's' : 'p')} style={S('height: 32u; padding: 0 12u; flex: none')}
      onClick={() => d({ t: 'social', f: (x) => ({ ...x, following: on ? x.following.filter((y) => y !== id) : [...x.following, id] }) })}>
      {on ? '팔로잉' : '팔로우'}
    </button>
  );
}
function useCourseState(c: Course) {
  const { s, d } = useStore();
  const x = s.social;
  const liked = x.likedCourses.includes(c.id);
  const saved = x.savedCourses.includes(c.id);
  const tog = (k: 'likedCourses' | 'savedCourses') => d({ t: 'social', f: (y) => ({ ...y, [k]: y[k].includes(c.id) ? y[k].filter((z) => z !== c.id) : [...y[k], c.id] }) });
  return { liked, saved, likes: c.likes + (liked ? 1 : 0), taken: c.taken + (x.taken[c.id] || 0), comments: (x.comments[c.id] || []).length, like: () => tog('likedCourses'), save: () => tog('savedCourses') };
}
function Reactions({ c, onComment, commentN }: { c: Course; onComment?: () => void; commentN?: number }) {
  const st = useCourseState(c);
  return (
    <div className="row" style={S('gap: 14u; flex-wrap: wrap')}>
      <Heart on={st.liked} n={st.likes} onClick={st.like} />
      {onComment ? <button type="button" className="row t13" style={S('gap: 4u; border: 0; background: none; color: inherit; min-height: 44u')} onClick={onComment}><Ic n="chat" s={18} w={1.8} />{commentN ?? st.comments}</button> : null}
      <button type="button" className="row t13" style={S('gap: 4u; border: 0; background: none; color: inherit; min-height: 44u')} onClick={st.save} aria-pressed={st.saved}>
        <Ic n="bookmark" s={18} w={1.8} fill={st.saved} />{st.saved ? '저장함' : '저장'}
      </button>
      <span className="t13 sec">여행방 {st.taken}곳이 가져감</span>
    </div>
  );
}
function CourseCard({ c, room }: { c: Course; room?: string }) {
  const nav = useNav();
  const ph = coursePhoto(c);
  return (
    <a className="card row" onClick={() => nav.go('cmc1', room ? { c: c.id, room } : { c: c.id })} style={S('gap: 12u; color: inherit; align-items: flex-start')}>
      <Sq size={72} name={stopsOf(c).find((n) => PLACES[n]?.photo) || stopsOf(c)[0]} photo={ph} />
      <span className="col grow" style={S('gap: 3u')}>
        <span><SrcTag c={c} /></span>
        <span className="h3">{c.title}</span>
        <span className="t13 sec">{nights(c.days)} · 장소 {stopsOf(c).length}곳 · {c.region.join(' · ')}</span>
        <span className="t13 sec">{whoName(c.by)}</span>
      </span>
    </a>
  );
}
export function EvCard({ e, wide = false }: { e: Ev; wide?: boolean }) {
  const nav = useNav();
  const ph = e.img || (e.photo ? PLACES[e.photo]?.photo : undefined);
  const ok = e.status === '확정';
  if (!wide) {
    // v2.5: 피드의 '지금 떠날 이유' 줄은 1:1 카드 — 사진 위에 시기 표시, 아래쪽 어둡게 깔고 이름 · 기간 (앱 댓글)
    return (
      <a onClick={() => nav.go('cmev', { e: e.id })} aria-label={e.name}
        style={{ ...(ph ? bg(ph) : { background: 'linear-gradient(135deg,#1470B8,#0A7F73)' }), position: 'relative', flex: 'none', width: 'calc(var(--u)*156px)', aspectRatio: '1 / 1', borderRadius: 'calc(var(--u)*16px)', overflow: 'hidden', backgroundSize: 'cover', backgroundPosition: 'center', color: '#FFFFFF', display: 'block' }}>
        {!ph ? <span style={{ position: 'absolute', right: 'calc(var(--u)*10px)', top: 'calc(var(--u)*40px)', opacity: 0.35 }}><Ic n="cal" s={44} w={1.5} /></span> : null}
        <span className="tag" style={{ position: 'absolute', left: 'calc(var(--u)*8px)', top: 'calc(var(--u)*8px)', background: ok ? '#DFF5EC' : 'rgba(255,255,255,.92)', color: ok ? '#0B6B45' : '#4F5E6F', fontWeight: 700 }}>{evWhen(e)}</span>
        <span className="col" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 'calc(var(--u)*28px) calc(var(--u)*10px) calc(var(--u)*10px)', background: 'linear-gradient(to top, rgba(14,28,43,.82), rgba(14,28,43,0))', gap: 'calc(var(--u)*2px)' }}>
          <span style={{ ...S('font-size: 14u; font-weight: 700; line-height: 18u'), display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{e.name}</span>
          <span style={S('font-size: 12u; line-height: 16u; opacity: .9')}>{evDates(e)} · {e.region}</span>
        </span>
      </a>
    );
  }
  return (
    <a className="card col" onClick={() => nav.go('cmev', { e: e.id })} style={{ ...S(`gap: 6u; padding: 0; overflow: hidden; color: inherit; flex: none; width: ${wide ? 'auto' : '220u'}`) }}>
      <span style={{ ...(ph ? bg(ph) : { background: '#EAF3FB' }), aspectRatio: '16 / 9', flex: 'none', /* 앱 댓글 11/30: 사진 16:9 */ backgroundSize: 'cover', backgroundPosition: 'center', display: 'flex', alignItems: 'flex-start', padding: 'calc(var(--u)*8px)' }}>
        <span className="tag" style={{ background: ok ? '#DFF5EC' : '#EEF1F4', color: ok ? '#0B6B45' : '#4F5E6F', fontWeight: 600 }}>{evWhen(e)}</span>
      </span>
      <span className="col" style={S('gap: 2u; padding: 0 10u 10u')}>
        <span className="b6 el">{e.name}</span>
        <span className="t13 sec" style={ok ? undefined : { opacity: 0.75 }}>{evDates(e)} · {e.region}{ok || e.status === '예년 시기' ? '' : ' · 올해 일정 발표 전'}</span>
      </span>
    </a>
  );
}

// ---- C7 댓글 시트
function Comments({ id, base, onClose }: { id: string; base: Comment[]; onClose: () => void }) {
  const { s, d } = useStore();
  const [t, setT] = useState('');
  const mine = s.social.comments[id] || [];
  const all = [...base, ...mine];
  const send = () => {
    const text = t.trim();
    if (!text) return;
    d({ t: 'social', f: (x) => ({ ...x, comments: { ...x.comments, [id]: [...(x.comments[id] || []), { id: 'my' + Date.now(), by: '주용', text, at: TODAY }] } }) });
    setT('');
  };
  // 11/30 대표: 피드 글 안에서 열면 글 틀 안에 갇혀 잘렸음 → 화면(.ph) 맨 위에 띄움 (아래 탭보다 위)
  const host = typeof document !== 'undefined' ? document.querySelector('.ph') : null;
  const ui = (
    <>
      <div className="scrim fadein" onClick={onClose} style={{ zIndex: 40 }} />
      <section className="sheet slidein" aria-label="댓글" style={{ zIndex: 41 }}>
        <span className="grab" />
        <h2 className="h3">댓글 {all.length}</h2>
        <div className="col" style={S('gap: 10u; max-height: 300u; overflow-y: auto')}>
          {all.length ? all.map((k) => (
            <div key={k.id} className="row" style={S('gap: 10u; align-items: flex-start')}>
              <Who id={k.by} size={30} />
              <span className="col grow" style={{ gap: 0 }}><span className="t13 b6">{k.by} <span className="sec" style={{ fontWeight: 400 }}>{md(k.at)}</span></span><span className="t13">{k.text}</span></span>
              {k.by === '주용' ? <button type="button" className="t12 sec" style={S('border: 0; background: none; min-height: 44u')}
                onClick={() => d({ t: 'social', f: (x) => ({ ...x, comments: { ...x.comments, [id]: (x.comments[id] || []).filter((z) => z.id !== k.id) } }) })}>지우기</button> : null}
            </div>
          )) : <span className="t13 sec">아직 댓글이 없어요.</span>}
        </div>
        <label className="row" style={S('height: 44u; border-radius: 999px; background: #F1F3F5; padding: 0 6u 0 14u; gap: 6u; flex: none')}>
          <input value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} placeholder="댓글 달기" aria-label="댓글 달기"
            style={S('flex: 1; min-width: 0; border: 0; background: transparent; font-size: 16u; outline: none; color: #0E1C2B')} />
          <button type="button" className="ib" aria-label="보내기" onClick={send}><Ic n="send" s={18} w={2.4} /></button>
        </label>
      </section>
    </>
  );
  return host ? createPortal(ui, host) : ui;
}

// ---- B1 피드 (+ B4 팔로잉이 비었을 때)
// v2.5: 후기는 인스타그램 피드처럼 — 카드 틀 없이 화면 폭 가득, 머리줄 · 넘겨 보는 사진(1/N) · 반응 줄 · 글 (앱 피드백 261129)
function PostCard({ p, full = false }: { p: Post; full?: boolean }) {
  const nav = useNav();
  const { s, d } = useStore();
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(full);
  const [idx, setIdx] = useState(0);
  const c = course(p.courseId)!;
  const st = useCourseState(c);
  const liked = s.social.likedPosts.includes(p.id);
  const cm = p.comments.length + (s.social.comments[p.id] || []).length;
  const mine = p.by === '주용';
  const followed = s.social.following.includes(p.by);
  const ib = S('width: 40u; height: 40u; border: 0; background: none; color: #0E1C2B; display: flex; align-items: center; justify-content: center; padding: 0');
  return (
    <article className="col" style={{ ...S('gap: 0; margin: 0 -16u; padding: 10u 0 14u'), background: '#FFFFFF', borderTop: '1px solid #EEF1F4' }}>
      <div className="row" style={S('gap: 10u; padding: 0 12u 10u 14u')}>
        <a onClick={() => (channel(p.by) ? nav.go('cmch', { id: p.by }) : undefined)}><Who id={p.by} size={34} /></a>
        <a className="col grow" onClick={() => nav.go('cmc1', { c: c.id })} style={{ gap: 0, minWidth: 0, color: 'inherit' }}>
          <span className="b6 el" style={S('font-size: 15u')}>{whoName(p.by)}</span>
          <span className="t12 sec el">{c.title}</span>{/* 앱 댓글 11/30: '다녀옴' 같은 출처 글자는 뺌 */}
        </a>
        {mine ? <span className="t12 sec">내 후기</span> : (
          <button type="button" className="t13 b6" style={{ ...S('height: 32u; padding: 0 12u; border: 0; border-radius: 8u; flex: none'), background: followed ? '#EEF1F4' : '#1470B8', color: followed ? '#0E1C2B' : '#FFFFFF' }}
            onClick={() => d({ t: 'social', f: (x) => ({ ...x, following: followed ? x.following.filter((y) => y !== p.by) : [...x.following, p.by] }) })}>{followed ? '팔로잉' : '팔로우'}</button>
        )}
      </div>
      <div style={{ position: 'relative' }}>
        <div className="row" onScroll={(e) => { const el = e.currentTarget; setIdx(Math.round(el.scrollLeft / el.clientWidth)); }}
          style={{ display: 'flex', overflowX: 'auto', scrollSnapType: 'x mandatory', scrollbarWidth: 'none', gap: 0 }}>
          {p.photos.map((n) => (
            <div key={n} onClick={() => !full && nav.go('cmpost', { id: p.id })} role="img" aria-label={n}
              style={{ ...bg(n.startsWith('img:') ? n.slice(4) : PLACES[n]?.photo || 'hero'), flex: '0 0 100%', aspectRatio: '1 / 1', backgroundSize: 'cover', backgroundPosition: 'center', scrollSnapAlign: 'start', position: 'relative' }}>
              <span className="t12 b6" style={{ ...S('position: absolute; left: 10u; bottom: 10u; padding: 3u 8u; border-radius: 999u'), background: 'rgba(14,28,43,.55)', color: '#FFFFFF' }}>{n.startsWith('img:') ? '2027 UIAA 청송 아이스클라이밍 월드컵' : n}</span>
            </div>
          ))}
        </div>
        {p.photos.length > 1 ? <span className="t12 b6" style={{ ...S('position: absolute; top: 10u; right: 10u; padding: 3u 9u; border-radius: 999u'), background: 'rgba(14,28,43,.6)', color: '#FFFFFF' }}>{idx + 1}/{p.photos.length}</span> : null}
        {/* v2.5: 사진 점은 사진 중앙 하단에 (앱 댓글) */}
        {p.photos.length > 1 ? (
          <span className="row" aria-hidden style={{ position: 'absolute', left: '50%', bottom: 'calc(var(--u)*12px)', transform: 'translateX(-50%)', gap: 'calc(var(--u)*5px)', padding: 'calc(var(--u)*4px) calc(var(--u)*7px)', borderRadius: 999, background: 'rgba(14,28,43,.35)' }}>
            {p.photos.map((n, i) => <span key={n} style={{ width: 6, height: 6, borderRadius: 3, background: i === idx ? '#FFFFFF' : 'rgba(255,255,255,.5)' }} />)}
          </span>
        ) : null}
      </div>
      <div className="row" style={S('gap: 2u; padding: 4u 8u 0')}>
        <button type="button" style={ib} aria-pressed={liked} aria-label="좋아요"
          onClick={() => d({ t: 'social', f: (x) => ({ ...x, likedPosts: liked ? x.likedPosts.filter((y) => y !== p.id) : [...x.likedPosts, p.id] }) })}>
          <span style={{ color: liked ? '#E5484D' : '#0E1C2B', display: 'flex' }}><HeartIcon size={24} on={liked} /></span>
        </button>
        <span className="b6 t13" style={S('margin-right: 6u')}>{p.likes + (liked ? 1 : 0)}</span>
        <button type="button" style={ib} aria-label="댓글" onClick={() => setOpen(true)}><Ic n="chat" s={23} w={1.8} /></button>
        <span className="b6 t13" style={S('margin-right: 6u')}>{cm}</span>
        <button type="button" style={ib} aria-label="코스 가져오기" onClick={() => nav.go('cmc1', { c: c.id })}><Ic n="share" s={22} w={1.8} /></button>
        <span className="grow" />
        <button type="button" style={ib} aria-pressed={st.saved} aria-label="코스 저장" onClick={st.save}><Ic n="bookmark" s={23} w={1.8} fill={st.saved} /></button>
      </div>
      <div className="col" style={S('gap: 4u; padding: 2u 16u 0')}>
        <span className="t13" style={more ? undefined : { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
          <b>{whoName(p.by)}</b> {p.text || '사진만 올렸어요'}
        </span>
        {!more && (p.text || '').length > 40 ? <a className="t13 sec" onClick={() => setMore(true)}>더 보기</a> : null}
        {/* v2.5: 글 아래 '동선 보기' — 이 후기의 코스 상세(지도 · 일차별 동선)로 (앱 피드백) */}
        <button type="button" className="row" onClick={() => nav.go('cmc1', { c: c.id })}
          style={{ ...S('gap: 8u; margin: 6u 0 2u; padding: 10u 12u; border: 0; border-radius: 12u; width: 100%; text-align: left; font: inherit'), background: '#EAF3FB', color: '#0E1C2B' }}>
          <span style={{ display: 'flex', color: '#1470B8' }}><Ic n="map" s={20} w={1.9} /></span>
          <span className="col grow" style={{ gap: 0, minWidth: 0 }}><span className="b6 t13">동선 보기</span><span className="t12 sec el">{c.title} · {nights(c.days)} · 장소 {stopsOf(c).length}곳</span></span>
          <Ic n="chev" s={18} />
        </button>
        <a className="t13 sec" onClick={() => setOpen(true)}>{cm ? `댓글 ${cm}개 모두 보기` : '댓글 달기'}</a>
        <span className="t12 sec">{md(p.at)} · 여행방 {c.taken + (s.social.taken[c.id] || 0)}곳이 이 코스를 가져감</span>
      </div>
      {open ? <Comments id={p.id} base={p.comments} onClose={() => setOpen(false)} /> : null}
    </article>
  );
}
export function CmFeed() {
  const nav = useNav();
  const { s } = useStore();
  const [tab, setTab] = useState<'추천' | '팔로잉'>('추천');
  const posts = [...s.social.myPosts, ...POSTS];
  const fol = s.social.following;
  const shown = tab === '추천' ? posts : posts.filter((p) => fol.includes(p.by) || p.by === '주용');
  const evs = nowEvents();
  return (
    <Ph soft>
      <header className="bar" style={S('padding: 0 6u 0 16u')}>
        <h1 style={S('font-size: 21u; line-height: 28u; font-weight: 700')}>커뮤니티</h1>
        <button type="button" className="ib" aria-label="코스 찾기" onClick={() => nav.go('cmsearch')}><Ic n="search" s={22} /></button>
        <button type="button" className="ib" aria-label="후기 쓰기" onClick={() => nav.go('cmw1')}><Ic n="plus" s={22} w={2.2} /></button>
      </header>
      <main className="body" style={S('gap: 14u; padding-top: 4u')}>
        <Seg items={['추천', '팔로잉'] as const} on={tab} onPick={setTab} />
        {tab === '추천' ? (
          <>
            <div className="row hsc" role="group" aria-label="지자체 채널" style={S('gap: 14u')}>
              {CHANNELS.map((ch) => (
                <a key={ch.id} className="tc" onClick={() => nav.go('cmch', { id: ch.id })} style={S('font-size: 12u; line-height: 16u; gap: 4u; color: #0E1C2B; flex: none; width: 64u')}>
                  <Who id={ch.id} size={56} />{ch.name}
                </a>
              ))}
            </div>
            {evs.length ? (
              <section className="col" style={S('gap: 8u')}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <h2 className="h3">지금 떠날 이유</h2>
                  <a className="t13 b6" onClick={() => nav.go('cmev')}>전체</a>
                </div>
                <div className="row hsc" style={S('gap: 10u; align-items: stretch')}>{evs.map((e) => <EvCard key={e.id} e={e} />)}</div>
              </section>
            ) : null}
          </>
        ) : null}
        {tab === '팔로잉' && !fol.length ? (
          <section className="card col" style={S('gap: 10u')}>
            <h2 className="h3">아직 팔로우한 곳이 없어요</h2>
            <span className="t13 sec">팔로우하면 그곳의 후기가 여기에 바로 보여요</span>
            {[...CHANNELS.filter((c) => c.ready), { id: '지훈', name: '지훈' }, { id: '민지', name: '민지' }].map((x) => (
              <div key={x.id} className="row" style={S('gap: 10u')}><Who id={x.id} /><span className="b6 grow">{whoName(x.id)}</span><FollowBtn id={x.id} /></div>
            ))}
          </section>
        ) : null}
        <div className="col" style={S('gap: 0')}>{shown.map((p) => <PostCard key={p.id} p={p} />)}</div>
        <span className="t12 sec" style={{ textAlign: 'center' }}>후기 글 · 숫자 · 인플루언서 이름은 시연용 예시예요. 장소 값은 수집한 데이터예요.</span>
      </main>
      <TabBar on="커뮤니티" />
    </Ph>
  );
}

// ---- B2 후기 상세
export function CmPost({ id }: { id: string }) {
  const nav = useNav();
  const { s } = useStore();
  const p = [...s.social.myPosts, ...POSTS].find((x) => x.id === id) || POSTS[0];
  return (
    <Ph soft>
      <Bar title="후기" onBack={nav.back} />
      <main className="body" style={S('gap: 12u')}><PostCard p={p} full /></main>
      <Foot><Btn k="p" onClick={() => nav.go('cmc1', { c: p.courseId })}>이 코스 보기</Btn></Foot>
    </Ph>
  );
}

// ---- B3 축제 · 행사
// v2.5: '지금 떠날 이유' 두 칸 카드 — 맛집 목록(FoodCard)과 같은 틀: 사진 16:10 위에 시기 표시, 아래 이름 · 기간 · 장소
function EvTile({ e, onOpen }: { e: Ev; onOpen: () => void }) {
  const ph = e.img || (e.photo ? PLACES[e.photo]?.photo : undefined);
  const ok = e.status === '확정';
  return (
    <a className="col" onClick={onOpen} style={{ ...S('gap: 4u; min-width: 0'), color: 'inherit' }}>
      <span style={{ ...(ph ? bg(ph) : { background: 'linear-gradient(135deg,#EAF3FB,#E0F4F0)' }), position: 'relative', display: 'block', aspectRatio: '16 / 10', borderRadius: 'calc(var(--u)*12px)', backgroundSize: 'cover', backgroundPosition: 'center' }}>
        {!ph ? <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#1470B8', opacity: 0.55 }}><Ic n="cal" s={30} w={1.6} /></span> : null}
        <span className="tag" style={{ position: 'absolute', left: 'calc(var(--u)*6px)', top: 'calc(var(--u)*6px)', background: ok ? '#DFF5EC' : '#FFFFFF', color: ok ? '#0B6B45' : '#4F5E6F', fontWeight: 700 }}>{evWhen(e)}</span>
      </span>
      <span style={{ ...S('font-size: 15u; font-weight: 700; line-height: 20u; padding-top: 4u'), display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{e.name}</span>
      <span className="t13 sec el">{evDates(e)}{e.status === '지난해 기준' ? ' · 지난해' : ''}</span>
      <span className="row t13 b6" style={S('gap: 3u; color: #1470B8; min-width: 0')}><Ic n="pin" s={13} w={2.2} /><span className="el">{e.venue ? `${e.region} · ${e.venue}` : e.region}</span></span>
    </a>
  );
}
function EvSheet({ e, onClose }: { e: Ev; onClose: () => void }) {
  return (
    <>
      <div className="scrim fadein" onClick={onClose} />
      <section className="sheet slidein" aria-label={e.name}>
        <span className="grab" />
        <div style={{ flex: 'none', display: 'flex', flexDirection: 'column' }}><EvCard e={e} wide /></div>
        <div className="col" style={S('gap: 6u; flex: none')}>
          <span className="row t13" style={S('gap: 6u')}><Ic n="cal" s={15} w={1.9} /><span>{evDates(e)}{e.status === '확정' ? ' · 확정' : e.status === '지난해 기준' ? ' · 지난해 기준, 올해 일정 발표 전' : ' · 해마다 열리는 시기'}</span></span>
          <span className="row t13" style={S('gap: 6u')}><Ic n="pin" s={15} w={1.9} /><span>{e.venue ? `${e.venue} · ${e.region}` : e.region}</span></span>
          {e.note ? <span className="row t13" style={S('gap: 6u')}><Ic n="info" s={15} w={1.9} /><span>{e.note}</span></span> : null}
          {e.desc ? <span className="t13 sec" style={S('padding-top: 2u')}>{e.desc}</span> : null}
        </div>
        {/* 12/01 대표 자료: 상세 안내 · 프로그램 표 · 출처 (확인일 2026.11.30) */}
        {e.info?.length ? (
          <div className="col" style={S('gap: 6u; padding-top: 10u; border-top: 1px solid #EEF1F4; flex: none')}>
            {e.info.map(([k, v]) => <div key={k} className="row t13" style={S('gap: 10u; align-items: flex-start')}><span className="sec" style={S('width: 72u; flex: none')}>{k}</span><span className="grow">{v}</span></div>)}
          </div>
        ) : null}
        {e.rows?.length ? (
          <div className="col" style={S('gap: 0; border-radius: 12u; overflow: hidden; box-shadow: inset 0 0 0 1px #E6EAEE; flex: none')}>
            {e.rowsHead ? <div className="row t12 b6 sec" style={S('gap: 10u; padding: 8u 12u; background: #F4F5F7')}><span style={S('width: 112u; flex: none')}>{e.rowsHead[0]}</span><span>{e.rowsHead[1]}</span></div> : null}
            {e.rows.map(([k, v]) => <div key={k} className="row t13" style={S('gap: 10u; padding: 9u 12u; align-items: flex-start; border-top: 1px solid #EEF1F4')}><span className="b6" style={S('width: 112u; flex: none')}>{k}</span><span className="grow">{v}</span></div>)}
          </div>
        ) : null}
        {e.links?.length ? (
          <div className="col" style={S('gap: 4u; flex: none')}>
            <span className="t12 sec">출처 · 2026.11.30 확인</span>
            {e.links.map(([t, href]) => <a key={href} className="row t13 b6" href={href} target="_blank" rel="noopener noreferrer" style={S('gap: 4u; color: #0F5E9C')}><Ic n="chev" s={14} w={2.2} />{t}</a>)}
          </div>
        ) : null}
      </section>
    </>
  );
}
export function CmEvents({ e: focus }: { e?: string }) {
  const nav = useNav();
  const [tab, setTab] = useState<'전체' | '12월' | '1월'>('전체');
  const inMonth = (e: Ev, m: string) => !!e.start && !!e.end && (e.start.slice(5, 7) <= m && e.end.slice(5, 7) >= m || e.start.slice(0, 7) < `2027-${m}` && e.end.slice(0, 7) >= `2027-${m}` || e.status !== '확정' && (e.start.slice(5, 7) === m || e.end.slice(5, 7) === m));
  const list = EVENTS2.filter((e) => tab === '전체' || inMonth(e, tab === '12월' ? '12' : '01'));
  const sorted = focus ? [...list.filter((e) => e.id === focus), ...list.filter((e) => e.id !== focus)] : list;
  const [open, setOpen] = useState<Ev | null>(focus ? EVENTS2.find((e) => e.id === focus) || null : null);
  return (
    <Ph soft>
      <Bar title="지금 떠날 이유" onBack={nav.back} />
      <main className="body" style={S('gap: 12u')}>
        <Seg items={['전체', '12월', '1월'] as const} on={tab} onPick={setTab} />
        {/* v2.5: 개인 코스는 빼고 축제 · 행사 정보만, 맛집 목록처럼 두 칸 사진 카드 (앱 댓글 · 피드백). 누르면 자세한 정보 시트 */}
        <div className="g2m" style={GRID2}>
          {sorted.map((e) => <EvTile key={e.id} e={e} onOpen={() => setOpen(e)} />)}
        </div>
      </main>
      {open ? <EvSheet e={open} onClose={() => setOpen(null)} /> : null}
    </Ph>
  );
}

// ---- C8 코스 찾기 (여행방 도구 입구면 그 여행지로 걸러 엶)
export function CmSearch({ room }: { room?: string }) {
  const nav = useNav();
  const t = room ? TRIPS[room] : undefined;
  const [q, setQ] = useState('');
  const [reg, setReg] = useState(t && !t.noDest ? (t.data === 'byc' ? '경북' : '강릉') : '전체'); // v2.5: 여행지 미정 방은 모든 지역
  const [len, setLen] = useState('전체');
  const [src, setSrc] = useState('전체');
  const srcOf: Record<string, string> = { '지자체 공식 추천': 'gov', 'AtoA 팀 조사': 'team', 다녀옴: 'visited', 인플루언서: 'creator' };
  const list = COURSES2.filter((c) => !c.mine && (reg === '전체' || (reg === '강릉' ? c.data === 'gangneung' : c.data === 'byc'))
    && (len === '전체' || nights(c.days) === len) && (src === '전체' || c.source === srcOf[src])
    && (!q.trim() || [c.title, ...c.region, ...stopsOf(c)].some((x) => x.includes(q.trim()))))
    .sort((a, b) => b.at.localeCompare(a.at)); // 새 코스 먼저 (가져간 횟수 순 아님)
  return (
    <Ph soft>
      <Bar title="코스 찾기" onBack={nav.back} />
      <main className="body" style={S('gap: 10u')}>
        {t ? <div className="flat row" style={S('gap: 8u; background: #EAF3FB')}><Ic n="map" s={18} /><span className="t13 b6">{josa(t.name, '으로')} 가져올 코스{t.noDest ? ' · 가져온 코스의 지역이 여행지가 돼요' : ''}</span></div> : null}
        <label className="row" style={S('height: 44u; border-radius: 999px; background: #FFFFFF; padding: 0 14u; gap: 6u; box-shadow: inset 0 0 0 1u #E1E6EB; flex: none')}>
          <Ic n="search" s={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="코스 · 지역 · 장소 이름" aria-label="코스 찾기"
            style={S('flex: 1; min-width: 0; border: 0; background: transparent; font-size: 16u; outline: none; color: #0E1C2B')} />
        </label>
        <Chips items={['전체', '강릉', '경북']} on={reg} onPick={setReg} />
        <Chips items={['전체', '당일', '1박 2일', '2박 3일']} on={len} onPick={setLen} />
        <Chips items={['전체', '지자체 공식 추천', 'AtoA 팀 조사', '다녀옴', '인플루언서']} on={src} onPick={setSrc} />
        <span className="t13 sec">{list.length}개 · 새 코스 먼저</span>
        {list.length ? list.map((c) => <CourseCard key={c.id} c={c} room={room} />) : (
          <div className="flat col" style={S('gap: 8u')}><span className="t13 sec">조건에 맞는 코스가 없어요</span><Btn k="s" onClick={() => { setQ(''); setReg('전체'); setLen('전체'); setSrc('전체'); }}>조건 지우기</Btn></div>
        )}
      </main>
    </Ph>
  );
}

// ---- 코스 지도
function courseMap(days: string[][], dim?: number) {
  const markers: MarkerSpec[] = [];
  const lines: LineSpec[] = [];
  const fit: LL[] = [];
  days.forEach((d, di) => {
    const pts: LL[] = [];
    d.forEach((n, i) => {
      const x = PLACES[n];
      if (!x) return;
      const ll: LL = [x.lon, x.lat];
      pts.push(ll); fit.push(ll);
      const on = dim == null || dim === di;
      markers.push({ id: `${di}-${i}-${n}`, ll, z: on ? 4 : 2,
        node: i === 0 && on ? <LPin label={`${di + 1}일차 · ${x.short || n}`}><PPin photo={x.photo || 'hero'} ring={di === 1 ? 'r2' : 'r1'} size={34} /></LPin>
          : <span className="pin" style={{ opacity: on ? 1 : 0.45 }}><PPin photo={x.photo || 'hero'} ring={di === 1 ? 'r2' : 'r1'} size={on ? 28 : 22} /></span> });
    });
    if (pts.length > 1) lines.push({ id: 'd' + di, coords: pts, color: DAY_COLORS[di % 3], opacity: dim == null || dim === di ? 1 : 0.3 });
  });
  if (fit.length === 1) fit.push([fit[0][0] + 0.01, fit[0][1] + 0.01]);
  return { markers, lines, fit };
}
function StopRow({ n, i, di, mark }: { n: string; i: number; di: number; mark?: string }) {
  const nav = useNav();
  const x = PLACES[n];
  const info = x ? [x.hours, x.fee && /원|무료/.test(x.fee) ? x.fee.replace(/^- /, '').split(' - ')[0] : null].filter(Boolean).join(' · ') : '위치 확인 필요';
  return (
    <a className="ti" onClick={() => x && nav.go(x.kind === 'food' ? 's08b' : 's08', { name: n })} style={{ color: 'inherit' }}>
      <span className="num" style={{ marginTop: 'calc(var(--u)*10px)', background: DAY_COLORS[di % 3], color: '#FFFFFF' }}>{i + 1}</span>
      <Sq size={44} name={n} />
      <div className="col grow" style={S('gap: 2u')}>
        <span className="h3">{n}</span>
        <span className="t13 sec el">{info || x?.area || ''}</span>
        {mark ? <span><Tag k="b">{mark}</Tag></span> : null}
      </div>
    </a>
  );
}

// ---- C3 가져오기 시트
const tripRooms = (s: State): TripId[] => [...new Set([GANGNEUNG, ...s.social.trips.map((t) => t.id)])].filter((id) => TRIPS[id]); // v2.5: BYC 기본 방은 없음 · 날짜만 정해진 방 포함
/** v2.5: 날짜만 정해진 방에 코스를 가져오면 그 코스의 지역이 여행지가 됨 */
const settleDest = (d: (a: Action) => void, room: string, c: Course) => {
  const t = TRIPS[room];
  if (t?.noDest) d({ t: 'regtrip', trip: { id: room, name: t.name, data: c.data, start: t.start, end: t.end, courseId: c.id, members: 3, fromDates: true, where: c.region.join('·') } });
};
function ImportSheet({ c, room0, onClose }: { c: Course; room0?: string; onClose: () => void }) {
  const nav = useNav();
  const { s } = useStore();
  const [room, setRoom] = useState<string | undefined>(room0);
  const rooms = tripRooms(s);
  const t = room ? TRIPS[room] : undefined;
  return (
    <>
      <div className="scrim fadein" onClick={onClose} />
      <section className="sheet slidein" aria-label="여행방으로 가져오기">
        <span className="grab" />
        {!t ? (
          <>
            <h2 className="h3">어느 여행방으로 가져올까요?</h2>
            {rooms.map((id) => {
              const x = TRIPS[id];
              const ok = !!x.noDest || x.data === c.data;
              return (
                <button key={id} type="button" className="opt" disabled={!ok} onClick={() => setRoom(id)} style={S(`padding: 12u; gap: 12u${ok ? '' : '; opacity: .5'}`)}>
                  <Circ size={40} photo={x.hero} />
                  <span className="col grow" style={{ gap: 0, textAlign: 'left' }}><span className="b6">{x.name}</span><span className="t13 sec">{x.dates} · {x.noDest ? `여행지 미정 · 3명 — ${josa(c.region.join('·'), '으로')} 정해져요` : ok ? '3명' : '여행지가 달라요'}</span></span>
                  <Ic n="chev" s={18} />
                </button>
              );
            })}
          </>
        ) : (
          <>
            <h2 className="h3">{t.name}으로 어떻게 가져올까요?</h2>
            <button type="button" className="opt" onClick={() => { onClose(); nav.go('cmre', { c: c.id, room: t.id }); }} style={S('padding: 12u; gap: 12u')}>
              <span className="tool nx" style={S('width: 40u; height: 40u; border-radius: 12u; flex: none')}><Ic n="spark" s={20} w={1.8} /></span>
              <span className="col grow" style={{ gap: 0, textAlign: 'left' }}><span className="b6">우리 조건에 맞게 다시 짜기</span><span className="t13 sec">{t.dates} · 3명에 맞춰 순서를 다시 짜요</span></span>
            </button>
            <button type="button" className="opt" onClick={() => { onClose(); nav.go('cmpick', { c: c.id, room: t.id }); }} style={S('padding: 12u; gap: 12u')}>
              <span className="tool" style={S('width: 40u; height: 40u; border-radius: 12u; flex: none')}><Ic n="check" s={20} w={1.8} /></span>
              <span className="col grow" style={{ gap: 0, textAlign: 'left' }}><span className="b6">장소만 골라 추가</span><span className="t13 sec">마음에 드는 곳만 추가한 곳에 넣어요</span></span>
            </button>
          </>
        )}
      </section>
    </>
  );
}

// ---- C1 코스 상세
export function CmCourse({ id, room }: { id: string; room?: string }) {
  const nav = useNav();
  const { d } = useStore();
  const c = course(id) || COURSES2[0];
  const [day, setDay] = useState(0);
  const [sheet, setSheet] = useState(false);
  const [cmt, setCmt] = useState(false);
  const days = c.plan.map((x) => x.map((y) => y.name));
  const map = useMemo(() => courseMap(days, day), [c.id, day]); // eslint-disable-line react-hooks/exhaustive-deps
  const ph = coursePhoto(c) || 'hero';
  const start = () => {
    d({ t: 'social', f: (x) => ({ ...x, pendingCourse: c.id }) });
    nav.go('dcpick');
  };
  return (
    <Ph soft>
      <Hero photo={ph} cap={<>{c.title}</>} title="코스" onBack={nav.back} />
      <main className="body" style={S('gap: 12u; padding-top: 12u; padding-bottom: 12u')}>
        <div className="col" style={S('gap: 6u')}>
          <span className="row" style={S('gap: 6u; flex-wrap: wrap')}><SrcTag c={c} /><span className="t13 sec">{nights(c.days)} · 장소 {stopsOf(c).length}곳 · {c.region.join(' · ')}</span></span>
          <div className="row" style={S('gap: 10u')}>
            <a onClick={() => (channel(c.by) ? nav.go('cmch', { id: c.by }) : undefined)}><Who id={c.by} /></a>
            <span className="col grow" style={{ gap: 0 }}><span className="b6">{whoName(c.by)}</span><span className="t12 sec">{c.sourceNote}</span></span>
            {c.by !== '강릉시' ? <FollowBtn id={c.by} /> : null}
          </div>
          <Reactions c={c} onComment={() => setCmt(true)} />
        </div>
        <MapView style={{ aspectRatio: '567 / 300', flex: 'none', borderRadius: 'calc(var(--u)*14px)', overflow: 'hidden' }} fit={map.fit} fitKey={c.id + day} pad={{ top: 30, bottom: 20, left: 30, right: 30 }} markers={map.markers} lines={map.lines} label={{ right: 8, top: 8 }} />
        {c.days > 1 ? <Seg items={days.map((_, i) => `${i + 1}일차`)} on={`${day + 1}일차`} onPick={(v) => setDay(Number(v[0]) - 1)} /> : null}
        <div className="col" style={S('gap: 4u')}>{days[day].map((n, i) => <StopRow key={n + i} n={n} i={i} di={day} />)}</div>
        {c.refs?.length ? <span className="t13 row" style={S('gap: 8u; flex-wrap: wrap')}><span className="sec">원 출처</span>{c.refs.map((r) => <a key={r.url} href={r.url} target="_blank" rel="noreferrer">{r.title}</a>)}</span> : null}
      </main>
      <Foot>
        <Btn k="s" onClick={start}>이 코스로 여행 시작</Btn>
        <Btn k="p" onClick={() => setSheet(true)}>여행방으로 가져오기</Btn>
      </Foot>
      {sheet ? <ImportSheet c={c} room0={room} onClose={() => setSheet(false)} /> : null}
      {cmt ? <Comments id={c.id} base={[]} onClose={() => setCmt(false)} /> : null}
    </Ph>
  );
}

// ---- C2 지자체 채널
export function CmChannel({ id }: { id: string }) {
  const nav = useNav();
  const ch = channel(id) || CHANNELS[0];
  const cs = channelCourses(ch);
  const evs = EVENTS2.filter((e) => e.region === ch.sgg);
  const sights = Object.values(PLACES).filter((p) => p.sgg === ch.sgg && p.kind === 'pin').sort((a, b) => Number(!!b.photo) - Number(!!a.photo)).slice(0, 10);
  return (
    <Ph soft>
      <Bar title={ch.name} onBack={nav.back} />
      <main className="body" style={S('gap: 14u')}>
        <div className="card col" style={S('gap: 8u; align-items: center; text-align: center')}>
          <Who id={ch.id} size={64} />
          <h2 className="h2">{ch.name}</h2>
          <span className="t13 sec">{ch.one}</span>
          <span className="row" style={S('gap: 10u')}><span className="t13 sec">팔로워 {ch.followers.toLocaleString('ko-KR')}</span><FollowBtn id={ch.id} /></span>
          <span className="t12 sec">채널은 시연용 예시예요. 코스와 장소는 AtoA 팀 조사 · 수집 데이터예요.</span>
        </div>
        {!ch.ready ? <div className="flat t13 sec">첫 코스가 올라오면 알려 드려요</div> : (
          <>
            {evs.length ? <section className="col" style={S('gap: 8u')}><h2 className="h3">곧 있을 축제 · 행사</h2><div className="row hsc" style={S('gap: 10u; align-items: stretch')}>{evs.map((e) => <EvCard key={e.id} e={e} />)}</div></section> : null}
            <section className="col" style={S('gap: 8u')}><h2 className="h3">이 지역 코스 <span className="sec" style={{ fontWeight: 500 }}>{cs.length}</span></h2>{cs.map((c) => <CourseCard key={c.id} c={c} />)}</section>
            <section className="col" style={S('gap: 8u')}>
              <h2 className="h3">볼거리</h2>
              <div className="row hsc" style={S('gap: 10u')}>
                {sights.map((p) => (
                  <a key={p.name} className="col" onClick={() => nav.go('s08', { name: p.name })} style={S('width: 120u; flex: none; gap: 4u; color: inherit')}>
                    <Sqf name={p.name} /><span className="t13 b6 el">{p.short || p.name}</span>
                  </a>
                ))}
              </div>
            </section>
          </>
        )}
      </main>
    </Ph>
  );
}

// ---- C4 장소 골라 추가
export function CmPick({ c: cid, room }: { c: string; room: string }) {
  const nav = useNav();
  const toast = useToast();
  const { s, d } = useStore();
  const c = course(cid)!;
  const target = room === s.trip ? s : { ...s, ...(s.byTrip[room] || {}) } as State;
  const has = (n: string) => isPicked(target, n);
  const all = placedStops(c).filter((n) => !has(n));
  const [sel, setSel] = useState<string[]>(all);
  const go = () => {
    if (!sel.length) return toast('추가할 곳을 골라 주세요');
    settleDest(d, room, c);
    d({ t: 'trip', id: room });
    d({ t: 'picks', names: sel });
    d({ t: 'set', v: { fromCourse: [...new Set([...(room === s.trip ? s.fromCourse : target.fromCourse || []), ...sel])] } });
    d({ t: 'social', f: (x) => ({ ...x, taken: { ...x.taken, [c.id]: (x.taken[c.id] || 0) + 1 } }) });
    toast(`코스에서 ${sel.length}곳을 추가했어요`);
    nav.reset([{ id: 'home' }, { id: 's01' }]);
  };
  return (
    <Ph soft>
      <Bar title="장소 골라 추가" onBack={nav.back} />
      <main className="body" style={S('gap: 10u')}>
        <span className="t13 sec">{TRIPS[room].name}의 추가한 곳에 넣어요</span>
        <button type="button" className="chip" style={{ alignSelf: 'flex-start' }} onClick={() => setSel(sel.length === all.length ? [] : all)}>{sel.length === all.length ? '모두 빼기' : '전체 고르기'}</button>
        {c.plan.map((dd, di) => (
          <section key={di} className="col" style={S('gap: 6u')}>
            {c.days > 1 ? <h2 className="h3">{di + 1}일차</h2> : null}
            {dd.map(({ name }) => {
              const ok = !!PLACES[name];
              const done = ok && has(name);
              const on = sel.includes(name);
              return (
                <button key={name} type="button" className="opt" disabled={!ok || done} onClick={() => setSel(on ? sel.filter((x) => x !== name) : [...sel, name])} style={S(`padding: 10u; gap: 12u${!ok || done ? '; opacity: .6' : ''}`)}>
                  <Sq size={44} name={name} />
                  <span className="col grow" style={{ gap: 0, textAlign: 'left' }}><span className="b6">{name}</span><span className="t13 sec">{done ? '이미 추가됨' : PLACES[name].area}</span></span>
                  {ok && !done ? <span className={'tool' + (on ? ' nx' : '')} style={S('width: 28u; height: 28u; border-radius: 8u; flex: none')}>{on ? <Ic n="check" s={16} w={2.6} /> : null}</span> : null}
                </button>
              );
            })}
          </section>
        ))}
      </main>
      <Foot><Btn k="p" onClick={go}>추가 ({sel.length}곳)</Btn></Foot>
    </Ph>
  );
}

// ---- C5 다시 짜기 결과
const KIND_STYLE: Record<string, [string, string]> = { 옮김: ['#0F5E9C', '#E1EEF8'], 빠짐: ['#9A2B1B', '#FBE4DF'], '확인 필요': ['#8A5A00', '#FBF0D9'], 알림: ['#6B3FA0', '#F0E8FA'], '비어 있음': ['#4F5E6F', '#EEF1F4'] };
export function RecomposeView({ r, c }: { r: Recomposed; c: Course }) {
  const [day, setDay] = useState(0);
  const map = useMemo(() => courseMap(r.days, day), [r, day]);
  const moved = new Set(r.days.flat().filter((n, _, a) => { const di = r.days.findIndex((d) => d.includes(n)); const oi = c.plan.findIndex((d) => d.some((x) => x.name === n)); return di !== oi || a.indexOf(n) === -1; }));
  const ds = r.days.map((_, i) => { const x = new Date(Date.parse(r.start + 'T00:00:00Z') + i * 86400000).toISOString().slice(0, 10); return `${md(x)}`; });
  return (
    <>
      <MapView style={{ aspectRatio: '567 / 280', flex: 'none', borderRadius: 'calc(var(--u)*14px)', overflow: 'hidden' }} fit={map.fit.length ? map.fit : [[128.9, 37.75], [129.05, 37.65]]} fitKey={r.courseId + day} pad={{ top: 30, bottom: 20, left: 30, right: 30 }} markers={map.markers} lines={map.lines} label={{ right: 8, top: 8 }} />
      <section className="card col" style={S('gap: 8u')}>
        <h2 className="h3">달라진 것</h2>
        {r.changes.filter((x) => x.kind !== '확인 필요').map((x, i) => ( // v2.5 시연판: 확인 필요 줄은 내지 않음
          <div key={i} className="row" style={S('gap: 8u; align-items: flex-start')}>
            <span className="tag" style={{ color: KIND_STYLE[x.kind][0], background: KIND_STYLE[x.kind][1], fontWeight: 600, flex: 'none' }}>{x.kind}</span>
            <span className="t13">{x.text}</span>
          </div>
        ))}
      </section>
      {r.days.length > 1 ? <Seg items={ds.map((x, i) => `${i + 1}일차 · ${x}`)} on={`${day + 1}일차 · ${ds[day]}`} onPick={(v) => setDay(Number(v[0]) - 1)} /> : null}
      <div className="col" style={S('gap: 4u')}>
        {r.days[day].length ? r.days[day].map((n, i) => <StopRow key={n} n={n} i={i} di={day} mark={moved.has(n) ? '옮김' : undefined} />) : <div className="flat t13 sec">비어 있어요</div>}
      </div>
      <section className="flat col" style={S('gap: 2u')}>
        <span className="b6">{r.people}명 기준 입장료 {fmtWon(r.fee.total)} · 1인 {fmtWon(r.fee.per)}</span>
        <span className="t13 sec">성인 요금 · 관광공사 정보</span>
      </section>
    </>
  );
}
export function CmRe({ c: cid, room }: { c: string; room: string }) {
  const nav = useNav();
  const toast = useToast();
  const { s, d } = useStore();
  const c = course(cid)!;
  const t = TRIPS[room];
  const r = useMemo(() => recompose(c, t.start, t.end, 3), [c, t]);
  const target = room === s.trip ? s : { ...s, ...(s.byTrip[room] || {}) } as State;
  const [ask, setAsk] = useState(false);
  const plan = () => {
    settleDest(d, room, c);
    d({ t: 'trip', id: room });
    d({ t: 'picks', names: r.days.flat() });
    d({ t: 'set', v: { cplan: r, group: true, shared: true, fromCourse: [...new Set([...(target.fromCourse || []), ...r.days.flat()])] } });
    d({ t: 'social', f: (x) => ({ ...x, taken: { ...x.taken, [c.id]: (x.taken[c.id] || 0) + 1 } }) });
    nav.reset([{ id: 'home' }, { id: 's01' }, { id: 's18' }]);
  };
  return (
    <Ph soft>
      <Bar title="우리 조건에 맞게 다시 짰어요" onBack={nav.back} />
      <main className="body" style={S('gap: 12u')}>
        <div className="flat row" style={S('gap: 8u; background: #EAF3FB')}><Ic n="cal" s={18} /><span className="t13 b6">{t.name} · {t.datesLong} · 3명에 맞춘 결과예요</span></div>
        <span className="t13 sec">원래 코스 · {c.title} ({whoName(c.by)}). 결과는 '이 동선으로 계획하기'를 누르기 전까지 나만 봐요.</span>
        <RecomposeView r={r} c={c} />
      </main>
      <Foot>
        <Btn k="s" icon="share" onClick={() => { d({ t: 'trip', id: room }); d({ t: 'set', v: { cshared: c.id } }); toast('여행방에 공유했어요'); nav.reset([{ id: 'home' }, { id: 's01' }]); }}>여행방에 공유</Btn>
        <Btn k="p" onClick={() => (target.group ? setAsk(true) : plan())}>이 동선으로 계획하기</Btn>
      </Foot>
      {ask ? (
        <>
          <div className="scrim fadein" onClick={() => setAsk(false)} />
          <section className="sheet slidein" aria-label="계획 바꾸기 확인">
            <span className="grab" />
            <h2 className="h3">지금 계획을 이 동선으로 바꿀까요?</h2>
            <span className="t13 sec">{t.name}에는 이미 공동 계획이 있어요.</span>
            <div className="row" style={S('gap: 8u')}><Btn k="s" onClick={() => setAsk(false)}>그대로 두기</Btn><Btn k="p" onClick={plan}>바꾸기</Btn></div>
          </section>
        </>
      ) : null}
    </Ph>
  );
}

// ---- 18 공동 계획 (코스를 다시 짜 계획한 여행방)
// v2.5: 코스로 정한 공동 계획도 강릉 방의 여행현황(18)과 같은 모양 — 지도 · 일차 · 시각 있는 타임라인 · 편집(19) · AI 동선 다시 만들기 (앱 피드백 261129)
const coursePlace = (n: string) => PLACES[n];
function courseRows(names: string[], start: number): EditRow[] {
  return retime(names.filter(coursePlace).map((n, i) => ({ id: `c${i}-${n}`, name: n, time: start, stay: coursePlace(n)?.stay || 60 })));
}
export function CourseGroup() {
  const nav = useNav();
  const { s, d } = useStore();
  const r = s.cplan!;
  const c = course(r.courseId)!;
  useLive(); // v2.6: 구간 이동을 카카오 길찾기 실제 값으로 (응답 전 · 실패면 추정 문구)
  const [day, setDay] = useState(0);
  const map = useMemo(() => courseMap(r.days, day), [r, day]);
  const dayRows = (i: number): EditRow[] => (i === 0 && r.edited && s.edit.length ? s.edit : courseRows(r.days[i] || [], i === 0 ? 10 * 60 : 9 * 60));
  const rows = dayRows(day);
  const items: TItem[] = rows.map((x, i) => {
    const nx = rows[i + 1];
    const w = breakHit(x);
    return { n: String(i + 1), time: hm(x.time), name: x.name, sub: w || `머묾 ${dur(x.stay)}`, tags: x.isNew ? [['새로 넣음', 'b']] : undefined, leg: nx ? legText(x.name, nx.name) : undefined };
  });
  const ds = r.days.map((_, i) => md(new Date(Date.parse(r.start + 'T00:00:00Z') + i * 86400000).toISOString().slice(0, 10)));
  const edit = () => {
    // 1일차를 편집 화면(19)으로 — 처음 편집이면 코스 1일차로 채움
    if (!r.edited) d({ t: 'set', v: { edit: dayRows(0), editGuide: 'ok', cplan: { ...r, edited: true } } });
    nav.go('s19');
  };
  return (
    <Ph>
      <Bar title="여행현황" onBack={nav.back} right={<button type="button" className="ib" aria-label="편집" onClick={edit}><Ic n="edit" s={22} /></button>} />
      <MapView style={{ aspectRatio: '567 / 320', flex: 'none' }} fit={map.fit} fitKey={`cg-${day}`} pad={{ top: 40, bottom: 20, left: 30, right: 30 }} markers={map.markers} lines={map.lines} label={{ right: 8, top: 8 }} />
      <main className="body" style={S('padding-top: 12u; gap: 10u')}>
        <div className="flat row" style={{ alignItems: 'flex-start', background: '#E0F4F0' }}>
          <span style={{ display: 'flex', flex: 'none', color: '#0A7F73' }}><Ic n="users" s={20} w={1.8} /></span>
          <div className="col grow" style={S('gap: 1u')}>
            <span className="row" style={S('gap: 6u; flex-wrap: wrap')}><span className="b6">공동 계획</span><Tag k="b">코스에서 가져옴 · {c.title}</Tag></span>
            <span className="t13 sec">주용 님이 이 동선으로 계획했어요. 누구나 고칠 수 있어요.</span>
            {r.fee.total ? <span className="t13">입장료 {r.people}명 {fmtWon(r.fee.total)} · 1인 {fmtWon(r.fee.per)}</span> : null}
          </div>
        </div>
        {r.days.length > 1 ? <Seg items={ds.map((x, i) => `${i + 1}일차 · ${x}`)} on={`${day + 1}일차 · ${ds[day]}`} onPick={(v) => setDay(Number(v[0]) - 1)} /> : null}
        <div className="col" style={S('gap: 4u')}>
          {items.length ? items.map((it, i) => (
            <div key={it.n + it.name}>
              <TRow it={it} day={(day % 2 ? 2 : 1) as 1 | 2} />
              {it.leg ? <div className="leg" style={S('padding-left: 132u')}><Ic n="car" s={14} w={1.8} />{liveLeg(it, items[i + 1], 'car')}</div> : null}
            </div>
          )) : <div className="flat t13 sec">이 날은 아직 일정이 없어요</div>}
        </div>
      </main>
      <Foot>
        <Btn k="s" icon="edit" onClick={edit}>편집</Btn>
        <Btn k="g" onClick={() => nav.go('s13')}>AI 동선 다시 만들기</Btn>
      </Foot>
    </Ph>
  );
}

// ---- W1 · W2 후기 쓰기
const PAST = [
  { id: 'gn-done', name: '강릉 해맞이 여행', when: '2026.12.31–2027.1.1', n: 3, places: 9, photos: ['정동진 해변', '강릉항 요트 세일링', '모래시계공원', '경포대'], course: 'c-my-gn', title: '강릉 해맞이 1박 2일' },
  { id: 'sokcho', name: '늦가을 속초 1박 2일', when: '2026.11', n: 3, places: 7, photos: [], course: '', title: '늦가을 속초 1박 2일' },
];
export function CmW1() {
  const nav = useNav();
  return (
    <Ph soft>
      <Bar title="후기 쓰기" onBack={nav.back} />
      <main className="body" style={S('gap: 10u')}>
        <h2 className="h2">어느 여행의 후기인가요?</h2>
        <span className="t13 sec">다녀온 여행에서만 쓸 수 있어요. 시연에서는 강릉 해맞이 여행을 다녀온 뒤의 모습으로 보여 드려요.</span>
        {PAST.map((p) => (
          <button key={p.id} type="button" className="opt" disabled={!p.course} onClick={() => nav.go('cmw2', { id: p.id })} style={S(`padding: 12u; gap: 12u${p.course ? '' : '; opacity: .55'}`)}>
            <Ic n="map" s={22} w={1.8} />
            <span className="col grow" style={{ gap: 0, textAlign: 'left' }}><span className="b6">{p.name}</span><span className="t13 sec">{p.when} · {p.n}명 · 장소 {p.places}곳{p.course ? '' : ' · 시연 준비 중'}</span></span>
            <Ic n="chev" s={18} />
          </button>
        ))}
        <span className="t13 sec" style={{ textAlign: 'center' }}>계획 중인 여행은 다녀온 뒤에 후기를 쓸 수 있어요</span>
      </main>
    </Ph>
  );
}
export function CmW2({ id }: { id: string }) {
  const nav = useNav();
  const toast = useToast();
  const { d } = useStore();
  const p = PAST.find((x) => x.id === id) || PAST[0];
  const [sel, setSel] = useState<string[]>(p.photos.slice(0, 3));
  const [text, setText] = useState('');
  const [cmOn, setCmOn] = useState(true);
  const post = () => {
    const np: Post = { id: 'my-' + Date.now(), by: '주용', courseId: p.course, text: text.trim(), photos: sel, at: TODAY, likes: 0, comments: [] };
    d({ t: 'social', f: (x) => ({ ...x, myPosts: [np, ...x.myPosts] }) });
    toast('후기를 올렸어요');
    nav.reset([{ id: 'cm' }]);
  };
  return (
    <Ph soft>
      <Bar title="후기 쓰기" onBack={nav.back} />
      <main className="body" style={S('gap: 12u')}>
        <section className="col" style={S('gap: 6u')}>
          <h2 className="h3">사진 <span className="sec" style={{ fontWeight: 500 }}>{sel.length}/10 · 첫 사진이 대표</span></h2>
          <div className="g3" style={S('gap: 8u')}>
            {p.photos.map((n) => {
              const on = sel.includes(n);
              return (
                <button key={n} type="button" onClick={() => setSel(on ? sel.filter((x) => x !== n) : sel.length < 10 ? [...sel, n] : sel)} aria-pressed={on} style={{ border: 0, padding: 0, background: 'none', position: 'relative', opacity: on ? 1 : 0.5 }}>
                  <Sqf name={n} />
                  {on ? <span className="tag" style={{ position: 'absolute', top: 6, left: 6, background: '#1470B8', color: '#fff' }}>{sel.indexOf(n) + 1}</span> : null}
                </button>
              );
            })}
          </div>
          <span className="t12 sec">여행방에 모인 사진에서 골라요. 시연에서는 강릉 사진을 넣어 두었어요.</span>
        </section>
        <label className="col" style={S('gap: 4u')}>
          <span className="h3">글 <span className="sec" style={{ fontWeight: 500 }}>{text.length}/500</span></span>
          <textarea value={text} maxLength={500} onChange={(e) => setText(e.target.value)} placeholder="없어도 올릴 수 있어요" rows={4}
            style={S('border: 0; border-radius: 14u; padding: 12u; font: inherit; font-size: 16u; background: #FFFFFF; box-shadow: inset 0 0 0 1u #E1E6EB; resize: none')} />
        </label>
        <section className="card col" style={S('gap: 4u')}>
          <span className="t13 sec">딸린 코스</span>
          <span className="b6">{p.title}</span>
          <span className="t13 sec">장소 {p.places}곳 · 출처 표시 '다녀옴 · 2027.1'이 자동으로 붙어요</span>
          <span className="t13 sec">일행 이름 · 각자 출발한 곳 · 쓴 돈은 자동으로 빠지고, 숙소는 '숙소'로 보여요</span>
        </section>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="b6">댓글 받기</span>
          <button type="button" className="sw" role="switch" aria-checked={cmOn} aria-label="댓글 받기" style={cmOn ? undefined : { background: '#C5CDD5', justifyContent: 'flex-start' }} onClick={() => setCmOn(!cmOn)}><span /></button>
        </div>
      </main>
      <Foot><Btn k="p" disabled={!sel.length} onClick={post}>올리기</Btn></Foot>
    </Ph>
  );
}

/** 여행방 도구 아래 넓은 줄 (명세 8장) */
export function ImportRow({ onGo }: { onGo: () => void }): ReactNode {
  return (
    <button type="button" className="flat row" onClick={onGo} style={S('border: 0; gap: 10u; padding: 12u; text-align: left; width: 100%')}>
      <span className="tool" style={S('width: 40u; height: 40u; border-radius: 12u; flex: none')}><Ic n="users" s={20} w={1.8} /></span>
      <span className="col grow" style={{ gap: 0 }}><span className="b6">다른 사람의 코스 가져오기</span><span className="t13 sec">지자체 · 다녀온 사람 · 팀이 엮은 코스</span></span>
      <Ic n="chev" s={18} />
    </button>
  );
}
