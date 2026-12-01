import { localized } from "../l10n";

// 출전 준비 문구 (TEXT_RULES: 버튼은 행동 이름, 설명은 호버)
export const COPY = localized("depart", {
  cancel: "취소",
  go: "떠나기",
  esc: "Esc",
  strong: "오늘 센 기운",
  /** 센 기운 호버 풀이 (0062) */
  strongDesc: (name: string) => `${name} 기운의 적이 자주 나오고, 보스도 ${name} 기운입니다.`,
}, {
  en: {
    cancel: "Cancel",
    go: "Depart",
    strong: "Today's Surge",
    strongDesc: (name: string) => `${name} enemies appear more often, and the boss is ${name} too.`,
  },
});
