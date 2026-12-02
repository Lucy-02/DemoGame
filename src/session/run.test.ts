// 판 세션: 자리(phase) 넘기기 · 저장 알림 · 저장/복원 (화면 없이 명령만)
import { describe, expect, it, vi } from "vitest";
import { C } from "../core/data";
import { RUN_SAVE_VERSION, Run, type NodeType } from "../core/run";
import { returnHp } from "../core/stats";
import { RunSession, type RunPhase } from "./run";

const opts = { seed: 11, frontId: "", adult: false, unlockAll: true } as const;
const start = () => RunSession.start({ ...opts });
/** 지도 차례에 그 종류의 갈 수 있는 칸으로 들어가요 (없으면 첫 칸) */
const enterKind = (s: RunSession, kind?: NodeType) => {
  const next = s.run.reachable();
  return s.enter((next.find((n) => n.type === kind) ?? next[0]).id);
};
const alive = (s: RunSession) => s.run.spirits.map((x) => ({ id: x.id, hp: x.hp, downed: false }));
/** 지금 판을 이 자리로 이어요 */
const at = (run: Run, phase: RunPhase) => RunSession.restore({ version: RUN_SAVE_VERSION, run: run.save(), phase });

describe("판 세션 자리", () => {
  it("새 판은 지도에서 시작하고, 파티는 판의 정령 순서예요", () => {
    const s = start();
    expect(s.phase).toEqual({ kind: "map" });
    expect(s.party).toEqual(s.run.spirits.map((x) => x.id));
    expect(s.party.length).toBe(C.party_size);
  });

  it("전투 칸에 들어가면 편성을 뽑아 둬요", () => {
    const s = start();
    const ph = enterKind(s, "battle");
    expect(ph.kind).toBe("battle");
    if (ph.kind !== "battle") return;
    expect(ph.tier).toBe("normal");
    expect(ph.enemies.length).toBeGreaterThan(0);
    expect(s.run.visited.length).toBe(1);
  });

  it("갈 수 없는 칸이나 지도 차례가 아닐 때 들어가면 던져요", () => {
    const s = start();
    expect(() => s.enter("boss")).toThrow();
    enterKind(s);
    expect(() => s.enter(s.run.reachable()[0].id)).toThrow();
  });

  it("상점 · 이벤트 · 휴식 칸은 마치면 지도로 돌아가요. 지도에서 떠나기는 던져요", () => {
    for (const kind of ["shop", "event", "rest"] as const) {
      const s = at(new Run({ ...opts }), { kind });
      s.leave();
      expect(s.phase).toEqual({ kind: "map" });
      expect(() => s.leave()).toThrow();
    }
  });

  it("이벤트 칸은 들어올 때 이벤트를 뽑아 자리에 적어 둬요 (이어하기에도 같은 이벤트)", () => {
    const run = new Run({ ...opts });
    const ev = [...run.map.values()].find((n) => n.type === "event" && n.floor > 1)!;
    const prev = [...run.map.values()].find((n) => n.next.includes(ev.id))!;
    run.current = prev;
    const s = at(run, { kind: "map" });
    const ph = s.enter(ev.id);
    expect(ph.kind).toBe("event");
    if (ph.kind !== "event") return;
    expect(ph.eventId).toBeTruthy();
    expect(RunSession.restore(s.save()).phase).toEqual(ph);
  });
});

describe("전투 마치기", () => {
  it("지면 판이 패배로 끝나고 이긴 전투는 없어요", () => {
    const s = start();
    enterKind(s, "battle");
    const win = s.finishBattle({ won: false, spirits: s.run.spirits.map((x) => ({ id: x.id, hp: 0, downed: true })) });
    expect(win).toBeUndefined();
    expect(s.phase).toEqual({ kind: "over", victory: false });
  });

  it("쓰러진 정령은 돌아오는 HP로, 남은 정령은 남은 HP로 일어나요", () => {
    const s = start();
    enterKind(s, "battle");
    const [a, b] = s.run.spirits;
    s.finishBattle({ won: true, spirits: [{ id: a.id, hp: 0, downed: true }, { id: b.id, hp: 5, downed: false }] });
    expect(a.hp).toBe(returnHp(a));
    expect(b.hp).toBe(5);
  });

  it("보통 전투를 이기면 보상 자리로, 출전한 정령이 경험을 받고 BattleWin을 돌려줘요", () => {
    const s = start();
    enterKind(s, "battle");
    const gold = s.run.gold;
    const win = s.finishBattle({ won: true, spirits: alive(s) });
    expect(win).toEqual({ party: s.party, tier: "normal" });
    expect(s.phase.kind).toBe("reward");
    if (s.phase.kind !== "reward") return;
    expect(s.phase.reward.kind).toBe("battle");
    expect(Object.keys(s.phase.reward.growth ?? {})).toEqual(s.party);
    expect(s.run.gold).toBeGreaterThanOrEqual(gold);
    s.finishReward();
    expect(s.phase).toEqual({ kind: "map" });
  });

  it("정예를 이기면 정예 보상이에요", () => {
    const s = at(new Run({ ...opts }), { kind: "battle", tier: "elite", enemies: [] });
    s.finishBattle({ won: true, spirits: alive(s) });
    expect(s.phase.kind === "reward" && s.phase.reward.kind).toBe("elite");
  });

  it("마지막 막의 보스를 이기면 판이 완주로 끝나요", () => {
    const s = at(new Run({ ...opts, acts: 1 }), { kind: "battle", tier: "boss", enemies: [] });
    expect(s.finishBattle({ won: true, spirits: alive(s) })?.tier).toBe("boss");
    expect(s.phase).toEqual({ kind: "over", victory: true });
    expect(s.run.bossDefeated).toBe(true);
  });

  it("전투 자리가 아니면 전투를 마칠 수 없고, 보상 자리가 아니면 보상을 마칠 수 없어요", () => {
    const s = start();
    expect(() => s.finishBattle({ won: true, spirits: alive(s) })).toThrow();
    expect(() => s.finishReward()).toThrow();
  });
});

describe("포기 · 키우기 · 저장", () => {
  it("탐험 포기는 어느 자리에서든 패배로 끝내고, 끝난 판은 다시 포기할 수 없어요", () => {
    const s = at(new Run({ ...opts }), { kind: "shop" });
    s.abandon();
    expect(s.phase).toEqual({ kind: "over", victory: false });
    expect(() => s.abandon()).toThrow();
  });

  it("자리가 바뀔 때마다 저장 알림이 가고, 끊으면 더 오지 않아요", () => {
    const s = start();
    const f = vi.fn();
    const off = s.onSave(f);
    enterKind(s, "battle");
    expect(f).toHaveBeenCalledTimes(1);
    off();
    s.finishBattle({ won: true, spirits: alive(s) });
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("지도 차례가 아니면 키울 정령을 묻지 않고, 키우기는 던져요", () => {
    const s = at(new Run({ ...opts }), { kind: "rest" });
    expect(s.growDue()).toEqual([]);
    expect(() => s.evolve(s.party[0])).toThrow();
    // 키울 수 없는 정령이면 지도에서도 false
    expect(start().evolve(start().party[0])).toBe(false);
  });

  it("저장하고 복원하면 같은 자리 · 같은 판이에요 (저장은 자리의 복사본)", () => {
    const s = start();
    enterKind(s, "battle");
    const file = s.save();
    expect(file.version).toBe(RUN_SAVE_VERSION);
    const back = RunSession.restore(JSON.parse(JSON.stringify(file)));
    expect(back.phase).toEqual(s.phase);
    expect(back.run.save()).toEqual(s.run.save());
    // 저장한 뒤 자리가 바뀌어도 저장본은 그대로예요
    s.finishBattle({ won: false, spirits: alive(s) });
    expect(file.phase.kind).toBe("battle");
  });

  it("자리가 없거나 모양이 아닌 저장은 던져요", () => {
    const run = new Run({ ...opts });
    expect(() => RunSession.restore({ version: RUN_SAVE_VERSION, run: run.save() })).toThrow();
    expect(() => RunSession.restore(null)).toThrow();
    expect(() => RunSession.restore({ version: RUN_SAVE_VERSION + 1, run: run.save(), phase: { kind: "map" } })).toThrow();
  });
});
