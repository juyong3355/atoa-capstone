// AtoA 시연 데모 · 여행 도구 3D 아이콘 · 261129 v2.0 (디자인 기준 판)
// 홈 · 여행방 도구 패널이 같은 그림을 씀 (public/img/ic-*.png). 그림이 없는 도구는 넘겨받은 선 아이콘을 그대로 보여 줌.
import type { ReactNode } from 'react';

export const TOOL_IMG: Record<string, string> = {
  날짜조율: 'date', 여행지: 'dest', 숙소: 'stay', 교통: 'move', 항공권: 'air',
  맛집: 'food', 투어: 'tour', 액티비티: 'act', 위치공유: 'share', 정산: 'pay',
};

export const toolIcon = (label: string, fallback: ReactNode): ReactNode =>
  TOOL_IMG[label] ? <img src={`./img/ic-${TOOL_IMG[label]}.png`} alt="" className="ic3" /> : fallback;
