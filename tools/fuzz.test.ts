import { describe, expect, it } from "vitest";
import { fuzz } from "./fuzz";

describe("전투 퍼즈 (tools/fuzz.ts)", () => {
  it("아무렇게나 놓아도 미리보기는 전투를 안 바꾸고, 상태가 말이 되고, 운 없는 턴의 받을 피해가 맞아요: 모든 조우 × 파티 넷 × 단계 셋", () => {
    const { problems, checked } = fuzz(12);
    expect(problems.slice(0, 5)).toEqual([]);
    expect(checked).toBeGreaterThan(1000);
  }, 120_000);
});
