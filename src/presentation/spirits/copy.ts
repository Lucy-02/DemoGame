// 정령 관리 화면 문구. 정본 R4 v5 문구 + 결정 0021의 탭·행동 이름.
// 카드 동사는 "사용"(0011), 제작 용어(기믹형·인간형)는 쓰지 않아요(0012 리뷰).
import { josa } from "../../core/korean";
import type { Stage } from "../../core/types";
import { localized, term } from "../l10n";
import type { TabId } from "./viewmodel";

export const COPY = localized("spirits", {
  garden: "정원",
  /** 판 안에서 열었을 때 돌아갈 곳 (0157, 작업 가정) */
  map: "지도",
  sep: "/",
  here: "정령",
  owned: "보유 정령",
  sort: "얻은 순",
  deployed: "출전",
  close: "닫기",
  personality: "성격",
  hidden: "???",
  stats: "능력치",
  legendBase: "기본",
  legendStage: "단계 보정",
  legendEquip: "장비",
  release: "해방",
  next: "다음 단계",
  final: "최종 단계",
  exclusive: "전용 카드",
  todo: "할 일",
  grow: "키우기",
  /** 레벨은 `Lv 4` 한 꼴 (문구 규칙 숫자 표기) */
  lv: (n: number) => `Lv ${n}`,
  exp: "경험",
  gate: (to: string) => josa(to, "으로/로"),
  /** 현재/최대: 빗금 앞뒤 붙이고 단위는 끝에 한 번 */
  ofCards: (total: number) => `/${total}장`,
  percent: "%",
  personalityOn: "성격 효과 시작",
  personalityLater: "성체가 되면 효과가 나요",
  maxLevel: "최대 레벨",
  now: "지금",
  /** 목업: 정하지 않은 숫자와 설명 */
  unknown: "?",
  undecided: "아직 정하지 않았어요",
  mock: "목업",
  pickStage: "눌러서 보기",
  /** 갈래 고르기 (0047 S15). 갈래 이름은 TODO_NAME */
  branchName: "TODO_NAME",
  growInto: (n: number) => `갈래 ${josa(String(n), "으로/로")} 키우기`,
  growLocked: "키우기",
  later: "나중에 고르기",
  esc: "Esc",
  opened: "열림",
  ofCardsShort: (need: number) => `/${need}장`,
}, {
  en: {
    garden: term("garden"),
    branchName: "TODO_NAME",
    map: "Map",
    here: term("spirit"),
    owned: "Spirits Owned",
    sort: "By Date",
    deployed: "Deployed",
    close: "Close",
    personality: term("personality"),
    stats: "Stats",
    legendBase: "Base",
    legendStage: "Stage Bonus",
    legendEquip: "Equipment",
    release: term("release"),
    next: "Next Stage",
    final: "Final Stage",
    exclusive: "Exclusive Card",
    todo: "To Do",
    grow: "Grow",
    exp: term("exp"),
    gate: (to: string) => `to ${to}`,
    ofCards: (total: number) => `/${total} cards`,
    personalityOn: `${term("personality")} active`,
    personalityLater: `Takes effect at ${term("stage.adult")}`,
    maxLevel: "Max Level",
    now: "Now",
    undecided: "Not decided yet",
    mock: "Mockup",
    pickStage: "Click to view",
    growInto: (n: number) => `Grow into ${term("branch")} ${n}`,
    growLocked: "Grow",
    later: "Decide Later",
    opened: "Unlocked",
    ofCardsShort: (need: number) => `/${need} cards`,
  },
});

export const TAB_LABEL = localized<Record<TabId, string>>("spirits.tab", {
  overview: "개요",
  growth: "성장 길",
}, {
  en: { overview: "Overview", growth: "Growth Path" },
});

export const STAGE_LABEL = localized<Record<Stage, string>>("spirits.stage", {
  baby: "유체",
  adult: "성체",
  awakened: "각성체",
}, {
  en: { baby: term("stage.baby"), adult: term("stage.adult"), awakened: term("stage.awakened") },
});

/** 자람 조건 이름 (0021 2절). 이름은 임시예요 */
export const DEED_LABEL = localized("spirits.deed", {
  dealt: "적에게 준 피해",
  blocked: "방어도로 막은 피해",
  freeze: "빙결",
} as const, {
  en: { dealt: "Damage dealt", blocked: `Damage blocked by ${term("block")}`, freeze: term("freeze") },
});
