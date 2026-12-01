// 상점 화면 문구. 공용 문구는 run/copy.ts. 이름은 임시예요 (낱말 고르기 5~9번 대기).
import { localized } from "../l10n";
import { COPY as RUN_COPY } from "../run/copy";

export const COPY = localized("shop", {
  remove: "빼기",
  heal: "치료",
  get leave() {
    return RUN_COPY.leave;
  },
  get cancel() {
    return RUN_COPY.cancel;
  },
}, {
  en: { remove: "Remove", heal: "Heal" },
});
