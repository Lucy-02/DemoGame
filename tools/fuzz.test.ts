import { describe, expect, it } from "vitest";
import { fuzz } from "./fuzz";

describe("전투 퍼즈 (tools/fuzz.ts)", () => {
  it("아무렇게나 놓아도 미리보기는 전투를 안 바꾸고, 상태가 말이 되고, 운 없는 턴의 받을 피해가 맞아요: 모든 조우 × 파티 넷 × 단계 셋", () => {
    const { problems, checked } = fuzz(12);
    expect(problems.slice(0, 5)).toEqual([]);
    expect(checked).toBeGreaterThan(1000);
  }, 120_000);
});

describe("판 흐름 퍼즈 (tools/sessionFuzz.ts)", () => {
  it("세션 명령을 아무렇게나 보내도 골드 · HP · 덱 · 장비 약속이 지켜지고, 걸음마다 저장 복원이 같아요", async () => {
    const { fuzzRuns } = await import("./sessionFuzz");
    const r = fuzzRuns(24);
    expect(r.problems.slice(0, 5)).toEqual([]);
    expect(Object.keys(r.phases).sort()).toEqual(["battle", "event", "map", "rest", "reward", "shop"]);
  }, 120_000);
});

describe("게임 흐름 퍼즈 (tools/gameFuzz.ts)", () => {
  it("판을 여러 번 떠나고 돌아와도(깃들기 · 포기 · 메인으로 · 껐다 켜기 · 저장 실패) 정원과 판 저장이 맞아요", async () => {
    const { fuzzGames } = await import("./gameFuzz");
    const r = await fuzzGames(8);
    expect(r.problems.slice(0, 5)).toEqual([]);
    expect(r.runs).toBe(40);
    expect(r.midJoins).toBeGreaterThan(0);
    expect(r.reloads).toBeGreaterThan(0);
  }, 120_000);
});
