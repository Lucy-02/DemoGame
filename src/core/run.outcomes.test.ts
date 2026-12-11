// 이벤트 결과 (Run.applyOutcome): 경험 · 공명 · 갈래 카드 · 지도 칸 바꾸기 · 보스전 첫 턴 방어도
import { describe, expect, it } from "vitest";
import { Battle } from "./battle/battle";
import { CARDS, EVENTS, GROWTH, cardDef } from "./data";
import { Rng } from "./rng";
import { Run, type RunSave } from "./run";

const run = (seed = 1, opts: Partial<ConstructorParameters<typeof Run>[0]> = {}) =>
  new Run({ seed, frontId: "fire_fox", party: ["fire_fox", "glass_salamander", "mist_cat"], adult: false, unlockAll: false, ...opts });

describe("이벤트 결과", () => {
  it("경험: 앞열 정령만 · 모든 정령", () => {
    const r = run();
    r.applyOutcome({ type: "expFront", value: 30 });
    expect(r.spirits.map((s) => s.exp)).toEqual([30, 0, 0]);
    expect(r.spirit("fire_fox").level).toBeGreaterThan(1);
    r.applyOutcome({ type: "expAll", value: 10 });
    expect(r.spirits.map((s) => s.exp)).toEqual([40, 10, 10]);
  });

  it("공명: 올릴 수 있는 장비가 있을 때만 나오고, 파티 순서로 처음 장비 하나를 1 올려요", () => {
    const r = run();
    const ev = EVENTS.find((e) => e.id === "ev_resonance")!;
    expect(r.eventAllowed(ev)).toBe(false);
    r.spirit("glass_salamander").equipment.push({ id: "bronze_helmet", resonance: 1 });
    r.spirit("mist_cat").equipment.push({ id: "bone_sword", resonance: 1 });
    expect(r.eventAllowed(ev)).toBe(true);
    r.applyOutcome({ type: "raiseResonance" });
    expect(r.spirit("glass_salamander").equipment).toEqual([{ id: "bronze_helmet", resonance: 2 }]);
    expect(r.spirit("mist_cat").equipment).toEqual([{ id: "bone_sword", resonance: 1 }]);
    // 유체 상한(2)에 닿으면 다음 장비로
    r.applyOutcome({ type: "raiseResonance" });
    expect(r.spirit("mist_cat").equipment).toEqual([{ id: "bone_sword", resonance: 2 }]);
    expect(r.eventAllowed(ev)).toBe(false);
  });

  it("갈래 카드: 갈래를 정하지 않은 정령 하나의 갈래마다 한 장, 그 정령만 배워요", () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = run(seed);
      const ids = r.applyOutcome({ type: "branchCards" })!;
      expect(ids).toHaveLength(2);
      const defs = ids.map((id) => cardDef(id));
      const owner = defs[0].spirit!;
      expect(defs.every((c) => c.spirit === owner)).toBe(true);
      const branches = GROWTH.evolutions.filter((e) => e.spirit === owner && e.branch).map((e) => e.branch);
      expect(defs.map((c) => c.branch)).toEqual(branches);
      expect(ids.every((id) => r.learnersOf(id).map((s) => s.id).join() === owner)).toBe(true);
      expect(defs.every((c) => r.isUnlocked(c))).toBe(true);
    }
  });

  it("갈래 카드: 갈래를 정한 정령은 빠지고, 모두 정했으면 이벤트가 안 나와요", () => {
    const r = run(1, { party: ["fire_fox"] });
    const ev = EVENTS.find((e) => e.id === "ev_footprints")!;
    expect(r.eventAllowed(ev)).toBe(true);
    r.spirit("fire_fox").branch = "burst";
    expect(r.eventAllowed(ev)).toBe(false);
    expect(r.applyOutcome({ type: "branchCards" })).toEqual([]);
  });

  it("지도 칸 바꾸기: 다음 층의 갈 수 있는 전투 칸 하나만, 정예면 거친 특성까지", () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const r = run(seed);
      r.enter(r.reachable()[0]);
      const before = r.reachable().map((n) => ({ ...n }));
      const to = seed % 2 ? "rest" : "elite";
      const ev = EVENTS.find((e) => e.id === "ev_signpost")!;
      expect(r.eventAllowed(ev)).toBe(before.some((n) => n.type === "battle"));
      r.applyOutcome({ type: "convertNode", to });
      const changed = r.reachable().filter((n, i) => n.type !== before[i].type);
      if (!before.some((n) => n.type === "battle")) { expect(changed).toEqual([]); continue; }
      expect(changed).toHaveLength(1);
      expect(before.find((n) => n.id === changed[0].id)!.type).toBe("battle");
      expect(changed[0].type).toBe(to);
      if (to === "elite") expect(changed[0].trait).toBeDefined();
    }
  });

  it("보스전 첫 턴 방어도: 보스 칸에서만 붙고, 저장에 남고, 다음 막에서 지워져요", () => {
    const r = run();
    r.applyOutcome({ type: "bossStartBlock", value: 8 });
    const open = () => {
      const b = new Battle(r.spirits, r.battleDeck(), ["moss_slime"], r.frontId, new Rng(1));
      const before = b.spirits.map((s) => s.block);
      r.markBattle(b);
      return b.spirits.map((s, i) => s.block - before[i]);
    };
    r.current = r.map.get(r.reachable()[0].id)!;
    expect(open()).toEqual([0, 0, 0]);
    r.current = r.map.get("boss")!;
    expect(open()).toEqual([8, 8, 8]);
    const back = Run.load(JSON.parse(JSON.stringify(r.save())) as RunSave);
    expect(back.bossStartBlock).toBe(8);
    const old = r.save();
    delete old.bossStartBlock;
    expect(Run.load(old).bossStartBlock).toBe(0);
    r.nextAct();
    expect(r.bossStartBlock).toBe(0);
  });

  it("덱에서 고르는 결과는 판이 아니라 이벤트 세션이 맡아요", () => {
    expect(() => run().applyOutcome({ type: "removeCard" })).toThrow();
  });

  it("갈래 카드는 정령마다 갈래 둘 모두에 받을 수 있는 카드가 처음부터 있어요", () => {
    for (const s of ["fire_fox", "glass_salamander", "mist_cat", "star_spirit", "pearl_oyster", "magma_ibex", "prism_chameleon"]) {
      for (const e of GROWTH.evolutions.filter((x) => x.spirit === s && x.branch)) {
        expect(CARDS.some((c) => c.spirit === s && c.branch === e.branch && c.unlock === "start" && (c.obtain ?? "reward") === "reward"), `${s}:${e.branch}`).toBe(true);
      }
    }
  });
});
