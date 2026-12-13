// AtoA 시연 데모 · 여행방 대화 흐름 표시 · 261129 v2.0 (디자인 기준 판)
// 일행이 말을 건네는 순서(입력 중 → 새 말풍선)와 여행현황 띠의 '추가했어요' 효과를 한 번씩만 보여 주려고 기억해 두는 값.
// 화면을 오가도 남아야 하고 저장할 필요는 없어서 상태(store) 밖에 둠. '처음부터'(reset)에서 함께 지움.
export const flow = {
  said0: 0, // 수진 "너도 하고 싶은 액티비티 있으면 골라 줘"를 이미 보여 줌
  said1: 0, // 민수 "너도 맛집 하나 골라 줘"를 이미 보여 줌
  said2: 0, // 수진 "AI한테 동선 짜 달라고 해 보자"를 이미 보여 줌
  visitedActs: 0, // 액티비티 화면에서 '채팅방'으로 돌아옴 (추가하지 않고 돌아와도 다음 말로 넘어감)
  seenActs: 0, // 띠 효과로 이미 알린 내 액티비티 수
  seenEats: 0, // 띠 효과로 이미 알린 내 맛집 수
};

export function resetFlow() {
  flow.said0 = flow.said1 = flow.said2 = flow.visitedActs = flow.seenActs = flow.seenEats = 0;
}
