import { localized, term } from "../l10n";

// 전투 결과 화면 문구. 공용 문구는 run/copy.ts.
export const COPY = localized("result", {
  skip: "넘기기",
  /** 다시 뽑기 (0171). 풀이는 버튼 호버 안내라 해요체 (TEXT_RULES 2절 끝줄 · 8절) */
  reroll: "다시 뽑기",
  rerollTip: "보상 카드를 모두 새로 받아요. 판마다 다시 채워져요.",
  /** 공명 줄 (0170 · 라운드 H3): 새 장비 대신 받는 물건 */
  raise: "공명 +1",
  /** 장비 말풍선 (0064). 문구는 Lucy 확인 전이에요 */
}, {
  en: {
    skip: "Skip",
    reroll: "Reroll",
    rerollTip: "Get a fresh set of reward cards. Refills every run.",
    raise: `${term("resonance")} +1`,
  },
});
