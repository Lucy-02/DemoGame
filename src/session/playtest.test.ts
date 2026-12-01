// 플레이테스트 판 기록: 판 하나 동안 센 것과 옛 기록(v1) 읽기 (docs/release/PLAYTEST.md)
import { afterEach, describe, expect, it, vi } from "vitest";
import { GameSession, SAVE_KEYS, type SaveStore } from "./game";
import { BattleSession } from "./battle";
import { RunNotes, noteHover, readRunLog } from "./playtest";

class MemoryStore implements SaveStore {
  data = new Map<string, string>();
  async read(k: string) { return this.data.get(k) ?? null; }
  async write(k: string, t: string) { this.data.set(k, t); }
  async remove(k: string) { this.data.delete(k); }
}

let seed = 300;
const seeds = () => seed++;

afterEach(() => vi.useRealTimers());

describe("플레이테스트 판 기록", () => {
  it("옛 기록(v1)은 그대로 읽고, 깨진 기록 · 모양이 안 맞는 줄은 버려요", () => {
    const v1 = { at: "2026-11-29T09:40:00.000Z", seed: 7, party: ["mist_cat"], act: 1, floor: 5, fights: 4, end: "defeat", lastAct: 2 };
    expect(readRunLog(JSON.stringify([v1]))).toEqual([v1]);
    expect(readRunLog("{깨짐")).toEqual([]);
    expect(readRunLog(null)).toEqual([]);
    expect(readRunLog(JSON.stringify({ not: "list" }))).toEqual([]);
    expect(readRunLog(JSON.stringify([v1, { at: 1 }, null]))).toHaveLength(1);
    // v1 줄의 엉뚱한 v2 칸은 읽지 않아요
    expect(readRunLog(JSON.stringify([{ ...v1, hovers: 3 }]))[0].hovers).toBeUndefined();
    const v2 = { ...v1, v: 2, ms: 1000, firstCardMs: 200, hovers: 1, battles: [{ enemies: ["wisp"], turns: 3, won: true, reorders: 1 }] };
    expect(readRunLog(JSON.stringify([v2]))).toEqual([v2]);
  });

  it("같은 풀이를 잇달아 다시 그린 것은 한 번으로 세요", () => {
    let t = 0;
    const notes = new RunNotes(false, () => t);
    notes.hover("a");
    t += 100;
    notes.hover("a");
    notes.hover("b");
    t += 5000;
    notes.hover("b");
    expect(notes.entry().hovers).toBe(3);
  });

  it("전투 세션은 턴 · 되돌림 · 첫 카드까지 시간을 결과에 담아요", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const game = await GameSession.load(new MemoryStore(), seeds);
    const run = game.startRun();
    run.enter(run.run.reachable()[0].id);
    if (run.phase.kind !== "battle") throw new Error("첫 칸은 전투예요");
    const battle = new BattleSession(run.run, run.phase.enemies);
    vi.setSystemTime(4000);
    const b = battle.battle;
    const card = b.hand.find((c) => b.canPlay(c).ok)!;
    const need = b.needsTarget(card);
    battle.dispatch({ kind: "play", uid: card.uid, target: need === "enemy" ? { side: "e", uid: b.aliveEnemies()[0].uid } : need === "ally" ? { side: "s", id: card.owner } : undefined });
    expect(b.hand.includes(card)).toBe(false);
    battle.dispatch({ kind: "undo" });
    expect(b.hand.some((c) => c.uid === card.uid)).toBe(true);
    battle.dispatch({ kind: "endTurn" });
    // 끝까지 싸우지 않고 셈만 봐요
    expect(battle.stats()).toEqual({ turns: battle.battle.turn, reorders: 1, firstCardMs: 4000 });
  });

  it("판이 닫히면 판 시간 · 첫 카드 · 전투별 턴과 적 · 순서 바꿈 · 호버 풀이를 한 줄에 남겨요", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(10_000);
    const store = new MemoryStore();
    // 옛 기록 한 줄이 이미 있어요
    const old = { at: "2026-11-29T09:40:00.000Z", seed: 7, party: ["mist_cat"], act: 1, floor: 5, fights: 4, end: "defeat", lastAct: 2 };
    store.data.set(SAVE_KEYS.runLog, JSON.stringify([old]));
    const game = await GameSession.load(store, seeds);
    // 판 밖의 호버는 세지 않아요
    noteHover("메인");
    const run = game.startRun();
    noteHover("풀이 하나");
    noteHover("풀이 둘");
    run.enter(run.run.reachable()[0].id);
    if (run.phase.kind !== "battle") throw new Error("첫 칸은 전투예요");
    const enemies = [...run.phase.enemies];
    vi.setSystemTime(70_000);
    game.finishBattle({ won: false, spirits: run.run.spirits.map((s) => ({ id: s.id, hp: 0, downed: true })), stats: { turns: 5, reorders: 2, firstCardMs: 3000 } });
    noteHover("판 결과");
    await game.flush();
    const log = readRunLog(store.data.get(SAVE_KEYS.runLog));
    expect(log[0]).toEqual(old);
    expect(log[1]).toMatchObject({ v: 2, end: "defeat", ms: 60_000, firstCardMs: 3000, hovers: 2, battles: [{ enemies, turns: 5, won: false, reorders: 2 }] });
    expect(log[1].resumed).toBeUndefined();
  });

  it("껐다 켜서 이은 판은 이어함으로 적고, 시간은 다시 켠 때부터예요", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const store = new MemoryStore();
    const first = await GameSession.load(store, seeds);
    first.startRun();
    await first.flush();
    vi.setSystemTime(100_000);
    const game = await GameSession.load(store, seeds);
    await game.flush();
    vi.setSystemTime(130_000);
    game.abandonRun();
    await game.flush();
    const [entry] = readRunLog(store.data.get(SAVE_KEYS.runLog));
    expect(entry).toMatchObject({ v: 2, end: "abandon", resumed: true, ms: 30_000, battles: [], hovers: 0 });
  });
});
