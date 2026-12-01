import { localized } from "../l10n";

// 덱 보기 문구. 늘 보이는 글은 이름 · 숫자 · 버튼 동사만 (0050)
export const COPY = localized("deck", {
  close: "닫기",
  gained: (n: number) => `+${n}`,
}, {
  en: { close: "Close" },
});
