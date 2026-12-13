// AtoA 시연 데모 · 아래 탭 (홈 · 친구 · 채팅 · 커뮤니티 · MY) · 261125 v0.4
// 홈과 채팅 목록이 같이 씀. 채팅에 모든 여행방의 안 읽은 대화 수 (시안 v4.1 H1 · H2)
import { useToast } from '../App';
import { useNav } from '../nav';
import { useStore } from '../state/store';
import { totalUnread } from '../datecoord/model';
import type { IconName } from './iconData';
import { Ic } from './kit';

const TABS: [IconName, string][] = [['home', '홈'], ['users', '친구'], ['chat', '채팅'], ['grid', '커뮤니티'], ['user', 'MY']];

export function TabBar({ on }: { on: '홈' | '채팅' | '커뮤니티' }) {
  const nav = useNav();
  const toast = useToast();
  const { s } = useStore();
  const unread = totalUnread(s.dc);
  const go = (label: string) => {
    if (label === on) return;
    if (label === '홈') return nav.reset([{ id: 'home' }]);
    if (label === '채팅') return nav.reset([{ id: 'chats' }]);
    if (label === '커뮤니티') return nav.reset([{ id: 'cm' }]); // v2.5
    toast('준비 중입니다');
  };
  return (
    <nav className="tabbar" aria-label="아래 탭">
      {TABS.map(([icn, label]) => {
        const sel = label === on;
        return (
          <button key={label} type="button" className={sel ? 'on' : ''} aria-current={sel ? 'page' : undefined} onClick={() => go(label)}>
            <Ic n={icn} s={22} w={sel ? 2.2 : 1.8} />
            <span>{label}</span>
            {label === '채팅' && unread ? <span className="nbg" aria-label={`안 읽은 대화 ${unread}`}>{unread > 99 ? '99+' : unread}</span> : null}
          </button>
        );
      })}
    </nav>
  );
}
