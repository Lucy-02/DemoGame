// 이벤트 풀 규칙 (0177): 한 판에 다시 안 나옴 · 나오는 막 · 나오는 조건
import { afterEach, describe, expect, it } from "vitest";
import { EVENTS } from "./data";
import { Run, type RunSave } from "./run";
import type { EventDef } from "./types";

const REAL_EVENTS = [...EVENTS];
const useEvents = (list: EventDef[]) => void EVENTS.splice(0, EVENTS.length, ...list);
const ev = (id: string, extra: Partial<EventDef> = {}): EventDef => ({ id, title: id, text: "", options: [{ label: "", desc: "", outcome: [] }], ...extra });
const run = (seed = 1) => new Run({ seed, frontId: "fire_fox", adult: false, unlockAll: false });

describe("이벤트 풀 (0177)", () => {
  afterEach(() => useEvents(REAL_EVENTS));

  it("나올 수 있는 이벤트는 한 판에서 다 볼 때까지 겹치지 않아요", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const r = run(seed);
      const allowed = REAL_EVENTS.filter((e) => r.eventAllowed(e));
      const ids = allowed.map(() => r.pickEvent().id);
      expect(new Set(ids).size).toBe(allowed.length);
    }
  });

  it("풀이 바닥나면 다시 채우고, 바로 앞 이벤트는 이어서 안 나와요", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const r = run(seed);
      const first = REAL_EVENTS.filter((e) => r.eventAllowed(e)).map(() => r.pickEvent().id);
      const next = r.pickEvent().id;
      expect(next).not.toBe(first[first.length - 1]);
      expect(r.seenEvents).toEqual([next]);
    }
  });

  it("이벤트가 하나뿐이면 다시 채운 뒤에도 그 이벤트예요", () => {
    useEvents([ev("ev_only")]);
    const r = run();
    expect([r.pickEvent().id, r.pickEvent().id]).toEqual(["ev_only", "ev_only"]);
  });

  it("acts가 있으면 그 막에서만 나와요", () => {
    useEvents([ev("ev_any"), ev("ev_act2", { acts: [2] })]);
    const r = run();
    expect([r.pickEvent().id, r.pickEvent().id, r.pickEvent().id]).toEqual(["ev_any", "ev_any", "ev_any"]);
    r.act = 2;
    r.seenEvents = ["ev_any"];
    expect(r.pickEvent().id).toBe("ev_act2");
  });

  it("조건이 안 맞으면 안 나와요: 장비 있음", () => {
    useEvents([ev("ev_any"), ev("ev_equip", { requires: [{ type: "hasEquip" }] })]);
    const r = run();
    expect(r.eventAllowed(EVENTS[1])).toBe(false);
    expect([r.pickEvent().id, r.pickEvent().id]).toEqual(["ev_any", "ev_any"]);
    r.spirits[0].equipment.push({ id: "any", resonance: 1 });
    expect(r.eventAllowed(EVENTS[1])).toBe(true);
    expect(r.pickEvent().id).toBe("ev_equip");
  });

  it("나올 수 있는 이벤트가 없으면 던져요", () => {
    useEvents([ev("ev_act2", { acts: [2] })]);
    expect(() => run().pickEvent()).toThrow();
  });

  it("본 이벤트는 저장 · 이어하기에 남고, 예전 저장(본 목록 없음)은 빈 목록으로 이어요", () => {
    const r = run();
    const seen = [r.pickEvent().id, r.pickEvent().id];
    const back = Run.load(JSON.parse(JSON.stringify(r.save())) as RunSave);
    expect(back.seenEvents).toEqual(seen);
    expect(seen).not.toContain(back.pickEvent().id);

    const old = r.save();
    delete old.seenEvents;
    expect(Run.load(old).seenEvents).toEqual([]);
  });
});
