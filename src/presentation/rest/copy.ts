import { localized } from "../l10n";

// 휴식 화면 문구 (정리안 f6 · TEXT_RULES 3절 버튼 · 7절 선택지 이름). 공용 문구는 run/copy.ts.
export const COPY = localized("rest", {
  rest: "쉬기",
  upgrade: "카드 강화",
  /** 강화 확인 버튼 (행동 이름) */
  confirm: "강화",
}, {
  en: { rest: "Rest", upgrade: "Upgrade a Card", confirm: "Upgrade" },
});
