// 게임 흐름 퍼즈: 한 플레이어가 정원에서 판을 여러 번 떠나고 돌아오는 길을 아무렇게나 걸어요 (GameSession).
// 첫 판 가운데 깃들기(0156), 판 끝 깃들기, 성격 고르기, 앞열 바꾸기, 포기, 메인으로 나가기, 껐다 켜기(저장소에서 다시 읽기)를 섞고 약속을 봐요:
//   정원 정령 겹침 없음, 판 정령 ⊆ 정원, 판이 닫힐 때마다 판 수 +1, 닫힌 판의 저장이 지워짐, 껐다 켜면 정원 · 판 저장이 그대로
// 저장 쓰기도 가끔 일부러 실패시키고, 화면처럼 다시 저장(retrySave)한 뒤 껐다 켜도 같은지 봐요 (0178)
// 판 안의 걸음은 판 흐름 퍼즈(sessionFuzz.stepRun)를 그대로 써요. 사용: pnpm fuzz:game [플레이어 수] (기본 20)
import { joinOffer } from "../src/core/garden";
import { Rng } from "../src/core/rng";
import { GameSession, SAVE_KEYS, type SaveStore } from "../src/session/game";
import { check, stepRun } from "./sessionFuzz";

class MemoryStore implements SaveStore {
  data = new Map<string, string>();
  async read(k: string) { return this.data.get(k) ?? null; }
  /** 남은 수만큼 다음 쓰기가 실패해요 (디스크가 가득 찼거나 다른 프로그램이 파일을 잡은 경우) */
  failing = 0;
  async write(k: string, t: string) {
    if (this.failing > 0) { this.failing--; throw new Error("쓰기 실패(퍼즈)"); }
    this.data.set(k, t);
  }
  async remove(k: string) { this.data.delete(k); }
}

export interface GameFuzzResult { problems: string[]; players: number; runs: number; steps: number; reloads: number; saveFails: number; midJoins: number; joins: number; maxSpirits: number }

export async function fuzzGames(n: number, seed0 = 1, runsEach = 5): Promise<GameFuzzResult> {
  const problems: string[] = [];
  // 일부러 낸 저장 실패는 game.ts가 console.error로 남겨요. 퍼즈 동안은 조용히 둬요
  const quiet = console.error;
  console.error = () => {};
  try {
    return await walk(n, seed0, runsEach, problems);
  } finally {
    console.error = quiet;
  }
}

async function walk(n: number, seed0: number, runsEach: number, problems: string[]): Promise<GameFuzzResult> {
  let runs = 0, steps = 0, reloads = 0, saveFails = 0, midJoins = 0, joins = 0, maxSpirits = 0;
  for (let i = 0; i < n; i++) {
    const rng = new Rng((seed0 + i) * 7907 + 3);
    let seq = (seed0 + i) * 1000;
    const newSeed = () => ++seq;
    const store = new MemoryStore();
    let game = await GameSession.load(store, newSeed);
    let saveErrors = 0, totalSaveErrors = 0;
    const listen = () => game.onSaveError(() => { saveErrors++; totalSaveErrors++; });
    listen();
    const bad = (where: string, w: string) => problems.push(`플레이어${seed0 + i} ${where}: ${w}`);
    const reload = async (where: string) => {
      await game.flush();
      // 저장을 못 썼으면 화면의 저장 실패 창처럼 다시 저장해요 (0178)
      if (saveErrors) { saveErrors = 0; game.retrySave(); await game.flush(); }
      const garden = game.garden.snapshot();
      const run = game.run ? JSON.stringify(game.run.save()) : undefined;
      game = await GameSession.load(store, newSeed);
      listen();
      reloads++;
      if (game.recovery.garden || game.recovery.run) bad(where, `다시 켜니 복구함 ${JSON.stringify(game.recovery)}`);
      if (game.garden.snapshot() !== garden) bad(where, "다시 켜니 정원이 달라요");
      // 판은 마지막 저장(그 칸에 들어온 때)으로 돌아가요. 지도에서 껐으면 그대로예요
      const again = game.run ? JSON.stringify(game.run.save()) : undefined;
      if (!!run !== !!again) bad(where, `다시 켜니 판이 ${run ? "사라졌어요" : "생겼어요"}`);
    };
    const gardenCheck = (where: string) => {
      const g = game.garden.state;
      const ids = g.spirits.map((s) => s.id);
      if (new Set(ids).size !== ids.length) bad(where, `정원 정령 겹침 ${ids}`);
      if ((g.joins ?? 0) < 0) bad(where, `깃들기 ${g.joins}`);
      const run = game.run;
      if (run) for (const s of run.run.spirits) if (!ids.includes(s.id)) bad(where, `정원에 없는 정령 ${s.id}이 판에`);
      maxSpirits = Math.max(maxSpirits, ids.length);
    };
    for (let r = 0; r < runsEach; r++) {
      // 정원: 깃들기 → 성격 → 출전 준비
      while (game.joinPending) {
        const offer = joinOffer(game.garden.state);
        if (!offer.length) { bad(`${r}판 앞`, "깃들기가 남았는데 후보가 없어요"); break; }
        game.garden.dispatch({ kind: "join", id: "nope" });
        if (rng.next() < 0.2) await reload(`${r}판 앞 깃들기 고르는 중`);
        game.garden.dispatch({ kind: "join", id: rng.pick(offer) });
        joins++;
      }
      for (const s of game.garden.state.spirits) if (s.cleared?.length && rng.next() < 0.5) game.garden.dispatch({ kind: "choosePersonality", id: s.id, personality: rng.pick(s.cleared) });
      gardenCheck(`${r}판 앞`);
      if (!game.run) {
        const plan = game.planRun();
        game.startRun(plan, rng.pick(plan.party));
      }
      const before = game.garden.state.runs ?? 0;
      const logBefore = JSON.parse((await game.flush(), store.data.get(SAVE_KEYS.runLog)) ?? "[]").length;
      runs++;
      for (let g = 0; g < 250 && game.run; g++) {
        const s = game.run;
        const where = `${r}판 ${s.run.act}막 ${s.run.current?.floor ?? 0}층 ${s.phase.kind}`;
        steps++;
        try {
          if (game.midJoinDue) {
            game.beginMidJoin();
            midJoins++;
            if (!game.joinPending) bad(where, "첫 판 가운데 깃들기가 걸리지 않았어요");
            if (rng.next() < 0.3) await reload(`${where} 가운데 깃들기 고르는 중`);
            game.garden.dispatch({ kind: "join", id: rng.pick(joinOffer(game.garden.state)) });
            if (rng.next() < 0.3) await reload(`${where} 가운데 깃든 뒤`);
            if (!game.joinMidRun()) bad(where, "가운데 깃든 정령이 판에 합류하지 않았어요");
            if (game.run && game.run.run.spirits.length !== 2) bad(where, `가운데 합류 뒤 판 정령 ${game.run.run.spirits.length}`);
            continue;
          }
          if (rng.next() < 0.02) store.failing = rng.int(1, 3);
          const roll = rng.next();
          if (roll < 0.004) { game.abandonRun(); break; }
          if (roll < 0.03) { game.suspendRun(); continue; }
          if (roll < 0.05 && s.phase.kind === "map") { await reload(where); continue; }
          stepRun(s, rng, problems, `플레이어${seed0 + i} ${where}`, (o) => game.finishBattle(o), () => game.abandonRun());
          if (game.run) check(game.run, `플레이어${seed0 + i} ${where}`, problems);
          gardenCheck(where);
        } catch (e) {
          bad(where, `던짐 ${(e as Error).message}`);
          if (game.run) game.abandonRun();
          break;
        }
      }
      if (game.run) { bad(`${r}판`, "250걸음 안에 끝나지 않았어요"); game.abandonRun(); }
      await game.flush();
      store.failing = 0;
      if (saveErrors) { saveErrors = 0; game.retrySave(); await game.flush(); }
      if ((game.garden.state.runs ?? 0) !== before + 1) bad(`${r}판 뒤`, `판 수 ${before} → ${game.garden.state.runs}`);
      if (store.data.has(SAVE_KEYS.run)) bad(`${r}판 뒤`, "닫힌 판의 저장이 남았어요");
      const logAfter = JSON.parse(store.data.get(SAVE_KEYS.runLog) ?? "[]").length;
      if (logAfter !== logBefore + 1) bad(`${r}판 뒤`, `기록 ${logBefore} → ${logAfter}`);
      if (!game.lastRun) bad(`${r}판 뒤`, "끝난 판 결과가 없어요");
      gardenCheck(`${r}판 뒤`);
      if (rng.next() < 0.3) await reload(`${r}판 뒤`);
    }
    saveFails += totalSaveErrors;
  }
  return { problems, players: n, runs, steps, reloads, saveFails, midJoins, joins, maxSpirits };
}

if (process.argv[1]?.endsWith("gameFuzz.ts")) {
  const n = Number(process.argv[2] ?? 20);
  const r = await fuzzGames(n);
  console.log(`게임 흐름 퍼즈: 플레이어 ${r.players} · 판 ${r.runs} · 걸음 ${r.steps} · 다시 켜기 ${r.reloads} · 저장 실패 ${r.saveFails} · 가운데 깃들기 ${r.midJoins} · 판 끝 깃들기 ${r.joins} · 정원 정령 최대 ${r.maxSpirits}, 문제 ${r.problems.length}건`);
  for (const p of r.problems.slice(0, 30)) console.log("  " + p);
  process.exit(r.problems.length ? 1 : 0);
}
