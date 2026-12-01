// 저장 복구 · 오류 알림 (0177, 시안 gaps-2026-12-02 ① 1-A 가운데 창): 무엇을 알릴지만 정해요. 그리기는 NoticeScene.
// 다섯 경우: 직전 저장으로 되돌림 · 새 정원 · 탐험 버림(켤 때, GameSession.recovery) · 저장 실패(판 중) · 치명 오류(어디서든, 화면 전체).
// 켤 때 둘이 함께 오면(새 정원이면 판은 늘 버려져요) 한 창에 두 줄로 쌓아요.
import type { SaveRecovery } from "../../session/game";
import { COPY } from "./copy";

/** 기호 색: 잉크 · 경고 · 위험 (의미색은 기호와 테에만, 0050) */
export type NoticeTone = "ink" | "warn" | "danger";

export interface NoticeLine {
  /** 정본 기호 (뜻을 빌린 임시, 시안 그대로) */
  icon: string;
  tone: NoticeTone;
  text: string;
}

export type NoticeAction = "continue" | "retry" | "close" | "restart";

export interface NoticeVM {
  kind: "recovery" | "save" | "fatal";
  lines: NoticeLine[];
  /** 왼쪽부터. 첫 버튼이 강조 */
  actions: { id: NoticeAction; label: string }[];
}

/** 켤 때 저장을 복구했으면 알릴 창. 복구한 게 없으면 undefined */
export function recoveryNotice(r: SaveRecovery): NoticeVM | undefined {
  const lines: NoticeLine[] = [];
  if (r.garden === "backup") lines.push({ icon: "g-back", tone: "ink", text: COPY.backup });
  if (r.garden === "reset") lines.push({ icon: "g-seed", tone: "warn", text: COPY.reset });
  if (r.run === "dropped") lines.push({ icon: "g-flag", tone: "ink", text: COPY.dropped });
  if (!lines.length) return undefined;
  // 저장 폴더 열기는 플랫폼 손잡이가 없어서 넣지 않아요 (0177)
  return { kind: "recovery", lines, actions: [{ id: "continue", label: COPY.continue }] };
}

/** 판 중에 저장을 못 썼을 때 */
export const saveFailedNotice = (): NoticeVM => ({
  kind: "save",
  lines: [{ icon: "i-crack", tone: "warn", text: COPY.saveFailed }],
  actions: [{ id: "retry", label: COPY.retry }, { id: "close", label: COPY.close }],
});

/** 잡히지 않은 오류: 화면 전체를 덮어요. 기록 폴더 열기 · 기록 경로 글자는 없어요 (0177) */
export const fatalNotice = (): NoticeVM => ({
  kind: "fatal",
  lines: [{ icon: "i-crack", tone: "danger", text: COPY.fatal }],
  actions: [{ id: "restart", label: COPY.restart }],
});

/** 고정 장면 (?screen=notice&scene=…): 경우마다 하나, 켤 때 둘이 겹친 경우 하나 */
export const NOTICES: Record<string, () => NoticeVM> = {
  backup: () => recoveryNotice({ garden: "backup" })!,
  reset: () => recoveryNotice({ garden: "reset" })!,
  dropped: () => recoveryNotice({ run: "dropped" })!,
  resetDropped: () => recoveryNotice({ garden: "reset", run: "dropped" })!,
  save: saveFailedNotice,
  fatal: fatalNotice,
};
