// 이벤트 세션 → 이벤트 화면 값 (선택지 판 · 덱 고르기 줄). 장면은 이 값을 그리기만 해요.
import { upgradedId } from "../../core/data";
import type { DeckPickOutcome, EventOutcome } from "../../core/types";
import type { EventSession } from "../../session/event";
import type { ChoiceVM, FaceFx } from "../run/choices";
import { cardVM, deckCardVM, lane } from "../run/fromCore";
import { outcomeFx, outcomesFx } from "../run/outcomes";
import type { DeckCardVM, LaneVM } from "../run/viewmodel";

/** 정령 얼굴 + a→b로 보이는 결과 */
const FACE_OUTCOMES: readonly EventOutcome["type"][] = ["healPct", "damageAll", "damageFront", "maxHpAll"];

/** 오른쪽 얇은 정령 줄 */
export function eventLanes(s: EventSession): LaneVM[] {
  const run = s.run;
  return run.spirits.map((rs) => lane(rs, { exp: { before: 0, after: 0 }, deck: run.deck.filter((c) => c.owner === rs.id).length }));
}

/** 선택지마다 판 하나: HP 효과는 정령 얼굴 + a→b, 나머지는 기호 칩, 칩으로 못 보이는 효과는 효과문 */
export function eventChoices(s: EventSession, lanes: LaneVM[]): ChoiceVM[] {
  return s.event.options.map((o, i): ChoiceVM => {
    const v = s.preview(i);
    // 최대 HP가 바뀌는 정령은 최대 HP 칩 하나로 (HP도 같이 오르면 줄 미리보기가 보여줘요)
    const faces = lanes.flatMap((l): FaceFx[] => {
      const max = v.maxHp[l.id], hp = v.hp[l.id];
      if (max) return [{ face: l.face, from: max.from, to: max.to, max: true }];
      return hp ? [{ face: l.face, from: hp.from, to: hp.to }] : [];
    });
    const fx = outcomesFx(o.outcome);
    // 칩 · 얼굴로 못 보이는 효과(정예 특성 다시 뽑기 · 보스 차징 알기 · 틈 늘리기 · 경험 · 공명 · 지도 칸 · 갈래 카드)가 하나라도 있으면 효과문을 그대로 보여요.
    // `변화 없음`은 결과가 빈 선택지에만 (P3-04)
    const hidden = o.outcome.some((x) => !outcomeFx(x) && !FACE_OUTCOMES.includes(x.type));
    const note = hidden || (o.outcome.length && !fx.length && !faces.length) ? o.desc : undefined;
    return { label: o.label, faces, fx, note, enabled: s.canChoose(i) };
  });
}

/** 덱 고르기 줄: 정령마다 그 정령의 카드. 강화는 강화한 모습, 복제는 같은 카드 한 장이 옆에 끼어요 */
export function eventPickRows(s: EventSession, mode: DeckPickOutcome): Record<string, DeckCardVM[]> {
  const run = s.run;
  const ok = new Set(s.candidates(mode));
  return Object.fromEntries(run.spirits.map((rs) => [rs.id, run.deck.filter((c) => c.owner === rs.id).map((c): DeckCardVM => ({
    uid: c.uid, card: deckCardVM(c),
    after: mode === "upgradeCard" ? (ok.has(c.uid) ? cardVM(upgradedId(c.cardId), c.owner) : undefined) : mode === "duplicateCard" ? deckCardVM(c) : undefined,
  }))]));
}
