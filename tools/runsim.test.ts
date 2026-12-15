import { describe, expect, it } from "vitest";
import { combos, simulateRun } from "./runsim";

describe("runsim", () => {
  it("셋 파티 묶음: 일곱에서 셋은 35개, 겹치지 않아요", () => {
    const all = combos(["a", "b", "c", "d", "e", "f", "g"], 3);
    expect(all).toHaveLength(35);
    expect(new Set(all.map((x) => x.join())).size).toBe(35);
    expect(combos(["a", "b", "c", "d"], 3)).toEqual([["a", "b", "c"], ["a", "b", "d"], ["a", "c", "d"], ["b", "c", "d"]]);
  });

  it("같은 시드는 같은 판이에요 (--jobs로 나눠 돌려도 결과가 같은 근거)", () => {
    const a = simulateRun(3, "smart", ["fire_fox", "glass_salamander", "magma_ibex"], false, {}, undefined, 2);
    const b = simulateRun(3, "smart", ["fire_fox", "glass_salamander", "magma_ibex"], false, {}, undefined, 2);
    expect(b).toEqual(a);
  });

  it("판 저장: 칸마다 저장 → JSON → 불러오기가 판을 그대로 되살려요 (다섯 막, 혼자 판 포함)", () => {
    for (let seed = 0; seed < 6; seed++) for (const party of [undefined, ["fire_fox"], ["star_spirit", "magma_ibex", "pearl_oyster"]]) {
      expect(() => simulateRun(seed, "smart", party, false, {}, undefined, 5, false, { checkSave: true })).not.toThrow();
    }
  }, 60_000);

  it("이벤트 표: 선택지를 고정하면 그 이벤트를 만나기 전까지는 같은 판이에요 (짝지은 비교의 근거)", () => {
    const party = ["fire_fox", "glass_salamander", "magma_ibex"];
    const seed = [...Array(40).keys()].find((s) => simulateRun(s, "smart", party, false, {}, undefined, 2).events.length > 0)!;
    const base = simulateRun(seed, "smart", party, false, {}, undefined, 2);
    const first = base.events[0];
    const [a, b] = [0, 1].map((choice) => simulateRun(seed, "smart", party, false, {}, undefined, 2, false, { event: { id: first, choice } }));
    expect(a.events[0]).toBe(first);
    expect(b.events[0]).toBe(first);
  });

  it("인카운터 표: 치른 전투가 빠짐없이 남고, 진 판은 마지막 전투에서 졌어요", () => {
    for (let seed = 0; seed < 8; seed++) {
      const r = simulateRun(seed, "smart", ["fire_fox", "glass_salamander", "magma_ibex"], false, {}, undefined, 2);
      expect(r.fights).toHaveLength(r.battles);
      expect(r.fights.slice(0, -1).every((f) => f.won)).toBe(true);
      expect(r.fights.at(-1)!.won).toBe(r.won);
      if (!r.won) expect(r.fights.at(-1)!.id).toBe(r.endedAt);
      for (const f of r.fights) expect(f.hpLost).toBeLessThanOrEqual(1);
    }
  });

  it("휴식 표: 늘 강화로 돌면 휴식 칸에서 HP를 채우지 않고, 같은 시드라도 판이 갈라져요", () => {
    const party = ["fire_fox", "glass_salamander", "magma_ibex"];
    const seed = [...Array(40).keys()].find((s) => (simulateRun(s, "smart", party, false, {}, undefined, 2).nodes.rest ?? 0) > 0)!;
    const heal = simulateRun(seed, "smart", party, false, {}, undefined, 2, false, { rest: "heal" });
    const base = simulateRun(seed, "smart", party, false, {}, undefined, 2);
    const up = simulateRun(seed, "smart", party, false, {}, undefined, 2, false, { rest: "upgrade" });
    expect(base).toEqual(heal);
    expect(up).not.toEqual(heal);
  });

  it("상점 표: 기본은 카드를 사지 않고, buy는 사요", () => {
    const party = ["fire_fox", "glass_salamander", "magma_ibex"];
    let bought = 0;
    for (let seed = 0; seed < 12; seed++) {
      expect(simulateRun(seed, "smart", party, false, {}, undefined, 2).bought).toEqual([]);
      bought += simulateRun(seed, "smart", party, false, {}, undefined, 2, false, { shop: "buy" }).bought.length;
    }
    expect(bought).toBeGreaterThan(0);
  });
});

