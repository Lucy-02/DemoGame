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
});
