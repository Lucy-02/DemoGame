import { localized, term } from "../l10n";

// 저장 복구 · 오류 알림 문구 (0177). 시스템 오류는 해요체 두 문장: 일어난 일 → 할 일 (TEXT_RULES 11절). 버튼은 행동 이름(3절, `확인`·`예` 없음).
export const COPY = localized("notice", {
  backup: "정원 저장을 읽지 못해 직전 저장으로 되돌렸어요. 마지막에 한 일이 빠졌는지 살펴봐 주세요.",
  reset: "정원 저장을 읽지 못해 새 정원으로 시작해요. 읽지 못한 파일은 저장 폴더에서 지우지 말아 주세요.",
  dropped: "탐험 저장을 읽지 못해 진행 중이던 탐험을 닫았어요. 메인에서 새 탐험을 떠나 주세요.",
  saveFailed: "저장하지 못했어요. 디스크 공간을 확인해 주세요.",
  fatal: "문제가 생겨 멈췄어요. 다시 시작해 마지막 저장부터 이어 주세요.",
  continue: "계속",
  retry: "다시 저장",
  close: "닫기",
  restart: "다시 시작",
}, {
  en: {
    backup: `Couldn't read the ${term("garden")} save, so it was restored to the previous save. Please check whether your last actions are missing.`,
    reset: `Couldn't read the ${term("garden")} save, so a new ${term("garden")} has started. Please don't delete the unreadable file in the save folder.`,
    dropped: `Couldn't read the ${term("expedition")} save, so the ${term("expedition")} in progress was closed. Please start a new ${term("expedition")} from the main menu.`,
    saveFailed: "Couldn't save. Please check your disk space.",
    fatal: "Something went wrong and the game stopped. Please restart to continue from your last save.",
    continue: "Continue",
    retry: "Save Again",
    close: "Close",
    restart: "Restart",
  },
});
