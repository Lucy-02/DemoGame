// 정원 세션: 명령 → 새 정원 · 알림, 저장 문자열 · 복원 검사 · 옛 저장 올리기
import { describe, expect, it, vi } from "vitest";
import { C, PERSONALITIES } from "../core/data";
import { GARDEN_VERSION, joinCandidates, newGarden } from "../core/garden";
import { GardenSession, upgradeGarden } from "./garden";

const fresh = () => new GardenSession(newGarden(7));

describe("정원 세션 명령", () => {
  it("새로 하기 정원은 시작 풀의 정령 하나로 시작해요", () => {
    const g = GardenSession.fresh(3).state;
    expect(g.version).toBe(GARDEN_VERSION);
    expect(g.spirits.length).toBe(1);
    expect(C.start_pool).toContain(g.spirits[0].id);
  });

  it("바뀐 명령만 알리고, 그대로인 명령은 알리지 않아요", () => {
    const s = fresh();
    const f = vi.fn();
    s.onChange(f);
    s.dispatch({ kind: "grantBattle", tier: "normal" });
    expect(f).not.toHaveBeenCalled();
    s.dispatch({ kind: "grantBattle", tier: "boss" });
    expect(f).toHaveBeenCalledTimes(1);
    expect(f).toHaveBeenLastCalledWith(s.state);
  });

  it("첫 보스는 한 번만 깃들기를 줘요 (0053)", () => {
    const s = new GardenSession(newGarden(7, [C.start_pool[0]]));
    s.dispatch({ kind: "grantBattle", tier: "boss" });
    expect([s.state.act1Boss, s.state.joins]).toEqual([true, 1]);
    const after = s.state;
    s.dispatch({ kind: "grantBattle", tier: "boss" });
    expect(s.state).toBe(after);
  });

  it("깃들기 후보를 고르면 그 성격으로 정령이 늘고, 후보가 아니면 그대로예요", () => {
    const s = new GardenSession(newGarden(7, [C.start_pool[0]]));
    s.dispatch({ kind: "endRun" });
    expect(s.state.joins).toBe(1);
    const before = s.state;
    s.dispatch({ kind: "join", id: "nobody" });
    expect(s.state).toBe(before);
    const pick = joinCandidates(s.state)[0];
    s.dispatch({ kind: "join", id: pick.id });
    expect(s.state.spirits.at(-1)).toEqual({ id: pick.id, personality: pick.personality });
    expect(s.state.joins).toBe(0);
  });

  it("앞열은 가진 정령만, 안내는 한 번만 적어요", () => {
    const s = fresh();
    const id = s.state.spirits[1].id;
    s.dispatch({ kind: "setFront", id });
    expect(s.state.front).toBe(id);
    const before = s.state;
    s.dispatch({ kind: "setFront", id: "nobody" });
    s.dispatch({ kind: "guide", id: "first" });
    s.dispatch({ kind: "guide", id: "first" });
    expect(before.front).toBe(id);
    expect(s.state.guides).toEqual(["first"]);
  });

  it("완주하면 그 판의 성격이 열리고, 연 성격만 고를 수 있어요 (0157)", () => {
    const s = fresh();
    const sp = s.state.spirits[0];
    const other = PERSONALITIES.find((p) => p.id !== sp.personality)!.id;
    s.dispatch({ kind: "endRun", done: { party: [{ id: sp.id, personality: other }], victory: true } });
    expect(s.state.spirits[0].cleared).toEqual([other]);
    const locked = PERSONALITIES.find((p) => p.id !== other && p.id !== s.state.spirits[0].personality)!.id;
    s.dispatch({ kind: "choosePersonality", id: sp.id, personality: locked });
    expect(s.state.spirits[0].personality).not.toBe(locked);
    s.dispatch({ kind: "choosePersonality", id: sp.id, personality: other });
    expect(s.state.spirits[0].personality).toBe(other);
  });

  it("알림을 끊으면 더 오지 않아요", () => {
    const s = fresh();
    const f = vi.fn();
    const off = s.onChange(f);
    off();
    s.dispatch({ kind: "endRun" });
    expect(f).not.toHaveBeenCalled();
  });
});

describe("정원 저장", () => {
  it("저장 문자열로 복원하면 같은 정원이에요", () => {
    const s = fresh();
    s.dispatch({ kind: "guide", id: "a" });
    expect(GardenSession.restore(s.snapshot()).state).toEqual(s.state);
  });

  it("정령이 없거나, 모르는 정령 · 성격이면 복원을 거부해요", () => {
    const g = newGarden(7);
    const bad = (patch: object) => JSON.stringify({ ...g, ...patch });
    expect(() => GardenSession.restore(bad({ spirits: [] }))).toThrow();
    expect(() => GardenSession.restore(bad({ spirits: [{ id: "nobody", personality: g.spirits[0].personality }] }))).toThrow();
    expect(() => GardenSession.restore(bad({ spirits: [{ id: g.spirits[0].id, personality: "nope" }] }))).toThrow();
    expect(() => GardenSession.restore(bad({ spirits: [{ ...g.spirits[0], cleared: "x" }] }))).toThrow();
    expect(() => GardenSession.restore("not json")).toThrow();
  });

  it("더 새 버전 저장은 거부해요", () => {
    expect(() => GardenSession.restore(JSON.stringify({ ...newGarden(7), version: GARDEN_VERSION + 1 }))).toThrow();
  });

  it("버전 1 정원은 줄과 성격만 남기고 올려요 (0157 · 0159)", () => {
    const p = PERSONALITIES[0].id;
    const old = { version: 1, act1Boss: true, material: 9, spirits: [{ id: "fire_fox", personality: p, exp: 300, stage: "adult", equipment: ["x"] }] };
    const up = upgradeGarden(old);
    expect(up).toEqual({ version: 2, act1Boss: true, spirits: [{ id: "fire_fox", personality: p }] });
    expect(GardenSession.restore(JSON.stringify(old)).state.spirits).toEqual([{ id: "fire_fox", personality: p }]);
  });
});
