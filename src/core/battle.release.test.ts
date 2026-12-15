// 둘째 물결 정령의 해방 (0181, 작업 가정): 산양 휘청 ×2 · 별 정령 별 ×2 · 진주조개 품기 ×2 · 카멜레온 턴 끝까지 숨음
import { describe, expect, it } from "vitest";
import { Battle, statusN, type BCard } from "./battle";
import { C, cardDef } from "./data";
import { describeCard } from "./text";
import { Rng } from "./rng";
import { Run } from "./run";

const PARTY = ["magma_ibex", "star_spirit", "pearl_oyster"];

function setup(party = PARTY, enemies = ["moss_slime"]) {
  const run = new Run({ seed: 3, frontId: party[0], adult: false, unlockAll: true, party });
  for (const s of run.spirits) s.stage = "awakened";
  const b = new Battle(run.spirits, [], enemies, run.frontId, new Rng(3));
  b.hand = [];
  b.drain();
  return b;
}

/** 카드 하나를 지금 그 자리에서 재생해요 (시간축 없이 효과만) */
function resolveNow(b: Battle, cardId: string, owner: string, enemyUid = 1) {
  const card: BCard = { uid: 900, cardId, owner, grow: 0 } as BCard;
  const def = cardDef(cardId);
  const tg = { enemies: [b.enemy(enemyUid)], allies: [b.spirit(owner)] };
  (b as unknown as { effectContext: (...a: unknown[]) => { run: (ops: unknown) => void } }).effectContext(def, card, b.spirit(owner), tg, 0, 1).run(def.effects);
}

describe("둘째 물결 정령의 해방 (0181)", () => {
  it("산양: 해방 중에는 주는 휘청이 2배예요", () => {
    const gain = (released: boolean) => {
      const b = setup();
      if (released) b.spirit("magma_ibex").release = 2;
      b.addStatus(b.enemy(1), "stagger", 1);
      resolveNow(b, "locked_horns", "magma_ibex");
      // 휘청은 큰 쪽이 남아요(stack max)
      return statusN(b.enemy(1), "stagger");
    };
    expect(gain(false)).toBeGreaterThan(1);
    expect(gain(true)).toBe(gain(false) * 2);
  });

  it("별 정령: 해방 중에는 아군 누가 새기든 별이 2배예요. 쓰러진 별 정령은 늘리지 않아요", () => {
    const b = setup();
    b.markStar(b.spirit("magma_ibex"), b.enemy(1), 1);
    expect(statusN(b.enemy(1), "star")).toBe(1);
    b.spirit("star_spirit").release = 2;
    b.markStar(b.spirit("magma_ibex"), b.enemy(1), 1);
    expect(statusN(b.enemy(1), "star")).toBe(3);
    b.spirit("star_spirit").downed = true;
    b.markStar(b.spirit("magma_ibex"), b.enemy(1), 1);
    expect(statusN(b.enemy(1), "star")).toBe(4);
  });

  it("진주조개: 해방 중에는 품기 장 수가 2배예요", () => {
    const held = (released: boolean) => {
      const b = setup();
      if (released) b.spirit("pearl_oyster").release = 2;
      resolveNow(b, "embrace", "pearl_oyster");
      return b.hold.thisTurn;
    };
    expect(held(false)).toBeGreaterThan(0);
    expect(held(true)).toBe(held(false) * 2);
  });

  it("카멜레온: 해방 중에는 받아낸 뒤에도 턴 끝까지 숨어 있고, 받아낼 때마다 받아칠 기회를 얻어요", () => {
    const run = (released: boolean) => {
      const b = setup(["glass_salamander", "prism_chameleon", "fire_fox"], ["wisp", "wisp"]);
      const cham = b.spirit("prism_chameleon");
      if (released) cham.release = 2;
      b.addStatus(cham, "hidden", 1);
      const hp = new Map(b.spirits.map((s) => [s.id, s.hp]));
      b.endTurn();
      const hits = b.drain().filter((e) => e.k === "damage" && e.ref.side === "s");
      return { cham: hits.filter((e) => e.k === "damage" && e.ref.side === "s" && e.ref.id === "prism_chameleon").length, others: [...hp].filter(([id, h]) => id !== "prism_chameleon" && b.spirit(id).hp < h).length };
    };
    // 둘 다 무작위 대상 공격이에요. 해방 없이는 첫 공격만 끌어와요
    expect(run(false).cham).toBe(1);
    expect(run(true).cham).toBe(2);
    expect(run(true).others).toBe(0);
  });

  it("해방 중 카드 효과문은 휘청 · 품기 · 별 숫자도 배율만큼 보여요", () => {
    const base = { power: C.stat_base, guard: C.stat_base, focus: C.stat_base };
    const horns = describeCard(cardDef("locked_horns"), base), embrace = describeCard(cardDef("embrace"), base);
    expect(describeCard(cardDef("locked_horns"), { ...base, mult: { stagger: 2 } })).not.toBe(horns);
    expect(describeCard(cardDef("embrace"), { ...base, mult: { hold: 2 } })).not.toBe(embrace);
    expect(describeCard(cardDef("locked_horns"), { ...base, mult: { damage: 1 } })).toBe(horns);
    expect(describeCard(cardDef("stardust"), { ...base, mult: { star: 2 } })).toContain("별을 2");
  });
});
