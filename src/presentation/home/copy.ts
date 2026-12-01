import { localized, term } from "../l10n";

// 타이틀 겸 메인 화면 문구. 버튼은 명사구·~기 (문구 규칙 3절). 이름은 모두 임시예요.
export const COPY = localized("home", {
  /** 게임 이름은 아직 없어요 (브랜딩 결정 대기) */
  title: "[게임 이름]",
  depart: "탐험 떠나기",
  continue: "이어하기",
  /** 정령 관리 진입점. 낱말은 Lucy 확인 대기 (0054) */
  spirits: "정령 보기",
  codex: "도감",
  /** 용어 모음 (0102). 이름은 임시예요 */
  glossary: "용어 모음",
  settings: "설정",
  quit: "종료",
  new: "N",
  floor: (n: number) => `${n}층`,
  version: (v: string) => `v${v}`,
  grow: (n: number) => `키우기 ${n}`,
  branch: (n: number) => `갈래 고르기 ${n}`,
  newSpirit: (n: number) => `새 정령 ${n}`,
  newCard: (n: number) => `새 카드 ${n}`,
  /** 두 사실을 한 줄에 (문구 규칙: 가운뎃점 앞뒤 띄움) */
  join: (parts: string[]) => parts.join(" · "),
}, {
  en: {
    title: term("gameTitle"),
    depart: `Start ${term("expedition")}`,
    continue: "Continue",
    spirits: "Spirits",
    codex: term("codex"),
    glossary: term("glossary"),
    settings: "Settings",
    quit: "Quit",
    floor: (n: number) => `Floor ${n}`,
    grow: (n: number) => `Grow ${n}`,
    branch: (n: number) => `Pick ${term("branch")} ${n}`,
    newSpirit: (n: number) => `New Spirit ${n}`,
    newCard: (n: number) => `New Card ${n}`,
  },
});
