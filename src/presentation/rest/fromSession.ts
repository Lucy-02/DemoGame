// 휴식 세션 → 휴식 화면 값 (쉬기 · 카드 강화 판, 강화 고르기 줄). 장면은 이 값을 그리기만 해요.
import { upgradedId } from "../../core/data";
import type { Run } from "../../core/run";
import type { RestSession } from "../../session/rest";
import type { ChoiceVM } from "../run/choices";
import { cardVM, deckCardVM } from "../run/fromCore";
import { outcomeFx } from "../run/outcomes";
import type { DeckCardVM, LaneVM } from "../run/viewmodel";
import { COPY } from "./copy";

/** 선택지 판 순서 */
export const REST_PICK = { Rest: 0, Upgrade: 1 } as const;

/** 쉬기(회복하는 정령 얼굴 + HP a→b) · 카드 강화(기호 칩) */
export function restChoices(s: RestSession, lanes: LaneVM[]): ChoiceVM[] {
  const heal = s.healPreview();
  return [
    { label: COPY.rest, faces: lanes.filter((l) => heal[l.id]).map((l) => ({ face: l.face, from: l.hp, to: Math.min(l.maxHp, l.hp + heal[l.id]) })), fx: [], enabled: s.canRest() },
    { label: COPY.upgrade, fx: [outcomeFx({ type: "upgradeCard" })!], enabled: s.canUpgrade() },
  ];
}

/** 정령마다 그 정령의 덱. 강화할 수 있는 카드는 강화한 모습을 함께 */
export function restRows(run: Run): Record<string, DeckCardVM[]> {
  return Object.fromEntries(run.spirits.map((rs) => [rs.id, run.deck.filter((c) => c.owner === rs.id).map((c): DeckCardVM => ({
    uid: c.uid, card: deckCardVM(c),
    after: run.canUpgrade(c.uid) ? cardVM(upgradedId(c.cardId), c.owner) : undefined,
  }))]));
}
