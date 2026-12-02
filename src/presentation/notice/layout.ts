// 저장 복구 · 오류 알림 창 배치 (0178). 틀은 정원 밖 창의 가운데 유리 틀(0047, result/views/window의 drawWindow),
// 버튼 높이 · 둥글기 · 사이는 포기 확인 창(menu/layout CONFIRM) 값을 그대로 써요.
// 나머지는 시안 gaps-2026-12-02 ① 1-A에서 옮긴 임시 값이에요 (TODO_TOKEN, Lucy 확인 전).
import { CONFIRM, FRAME } from "../menu/layout";
import { STORY } from "../run/layout";

export { FRAME };

export const NOTICE = {
  /** 시안 .win width 560 (TODO_TOKEN). 안쪽 여백은 가운데 유리 틀 값 */
  w: 560, pad: CONFIRM.pad,
  /** 시안 .ring 56 · border 2 · 기호 26 (TODO_TOKEN) */
  ring: { d: 56, stroke: 2, icon: 26 },
  /** 시안 기호와 글 사이 22, 글 padding-top 4 · 18px/1.6 (상황 글과 같은 줄 높이) */
  gapX: 22, textTop: 4, lh: STORY.lh,
  /** 시안 버튼 줄 margin-top 26. 두 줄 쌓기 사이는 시안에 없어 같은 값 (TODO_TOKEN) */
  gapY: 26,
  /** 버튼: 포기 확인 창과 같은 높이 · 둥글기 · 사이, 좌우 여백은 시안 .btn padding 22 */
  btn: { h: CONFIRM.btnH, radius: CONFIRM.radius, gap: CONFIRM.btnGap, padX: 22 },
};
