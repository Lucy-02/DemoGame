// 판 흐름 퍼즈: 화면이 보내는 세션 명령(지도 · 전투 · 보상 · 상점 · 이벤트 · 휴식 · 키우기)을 아무렇게나 보내며 한 판을 끝까지 돌아요.
// 받지 않아야 할 명령(값이 모자란 구매, 남의 정령에게 주기, 엉뚱한 자리의 명령)도 섞어 보내고, 걸음마다 약속을 봐요:
//   골드 ≥ 0, 판 밖 HP 1 ~ 최대, 덱 uid 겹침 없음, 장비 칸 · 공명 상한, 저장 → JSON → 복원 → 저장이 같음
// 사용: pnpm fuzz:run [판 수] (기본 50)
import { cardDef } from "../src/core/data";
import { Rng } from "../src/core/rng";
import { equipSlots, maxHpOf, resonanceLimit } from "../src/core/stats";
import { BattleSession } from "../src/session/battle";
import { EventSession } from "../src/session/event";
import { RestSession } from "../src/session/rest";
import { RewardSession, type RewardSource } from "../src/session/reward";
import { RunSession, type BattleOutcome } from "../src/session/run";
import { ShopSession } from "../src/session/shop";
import { smartPlayTurn } from "./bot";

export interface RunFuzzResult { problems: string[]; runs: number; steps: number; acts: number[]; phases: Record<string, number> }

const PARTIES: (string[] | undefined)[] = [undefined, ["fire_fox"], ["magma_ibex", "prism_chameleon", "star_spirit"], ["pearl_oyster", "glass_salamander", "mist_cat"]];

export function check(s: RunSession, where: string, out: string[]) {
  const run = s.run;
  const bad = (w: string) => out.push(`${where}: ${w}`);
  if (!(run.gold >= 0)) bad(`골드 ${run.gold}`);
  for (const sp of run.spirits) {
    const max = maxHpOf(sp);
    if (!(sp.hp >= 1 && sp.hp <= max) && s.phase.kind !== "over") bad(`${sp.id} HP ${sp.hp}/${max}`);
    if (sp.equipment.length > equipSlots(sp.stage)) bad(`${sp.id} 장비 ${sp.equipment.length}칸 > ${equipSlots(sp.stage)}`);
    for (const e of sp.equipment) if (e.resonance < 1 || e.resonance > resonanceLimit(sp.stage, e.id)) bad(`${sp.id} ${e.id} 공명 ${e.resonance}`);
  }
  const uids = run.deck.map((c) => c.uid);
  if (new Set(uids).size !== uids.length) bad("덱 uid 겹침");
  for (const c of run.deck) if (!run.spirits.some((sp) => sp.id === c.owner)) bad(`주인 없는 카드 ${c.cardId}(${c.owner})`);
  const a = JSON.stringify(s.save());
  const b = JSON.stringify(RunSession.restore(JSON.parse(a)).save());
  if (a !== b) bad("저장 → 복원 → 저장이 달라요");
}

/** 보상 화면: 아무 명령이나 보내다가, 끝나지 않으면 받을 수 있는 명령으로 마무리해요 */
function reward(rs: RewardSession, rng: Rng) {
  const spirits = rs.run.spirits.map((s) => s.id);
  for (let i = 0; i < 12 && !rs.done; i++) {
    const offer = rs.offers.length ? rng.pick(rs.offers) : undefined;
    const raise = rs.raisable.length ? rng.pick(rs.raisable) : undefined;
    const pick = rng.int(0, 6);
    if (pick === 0 && offer) rs.dispatch({ kind: "take", cardId: offer.cardId, spirit: rng.pick(spirits) });
    else if (pick === 1 && offer) rs.dispatch({ kind: "take", cardId: offer.cardId, spirit: rng.pick(offer.learners) });
    else if (pick === 2) rs.dispatch({ kind: "skip" });
    else if (pick === 3) rs.dispatch({ kind: "reroll" });
    else if (pick === 4) {
      const sp = rs.run.spirit(rng.pick(spirits));
      rs.dispatch({ kind: "equip", spirit: sp.id, replace: sp.equipment[0]?.id });
    } else if (pick === 5 && raise) rs.dispatch({ kind: "raise", ...raise });
    else rs.dispatch({ kind: "skipEquip" });
  }
  // 아직 남았으면: 카드는 넘기고, 장비는 받을 수 있는 정령에게
  if (rs.phase === "cards") rs.dispatch({ kind: "skip" });
  for (let i = 0; i < 3 && rs.phase === "equip"; i++) {
    if (rs.canSkipEquip) rs.dispatch({ kind: "skipEquip" });
    else for (const sp of rs.run.spirits) if (rs.dispatch({ kind: "equip", spirit: sp.id, replace: sp.equipment[0]?.id })) break;
  }
}

function battle(s: RunSession, enemies: string[], rng: Rng, out: string[], where: string, finish: (o: BattleOutcome) => void, abandon: () => void = () => s.abandon()) {
  const bs = new BattleSession(s.run, enemies);
  const b = bs.battle;
  for (let t = 0; t < 40 && !bs.over; t++) {
    if (b.stars.choice) bs.dispatch({ kind: "fall", cards: b.stars.choice.options.slice(0, b.stars.choice.picks) });
    if (rng.next() < 0.6) smartPlayTurn(b, rng);
    else for (let n = 0; n < 6 && !bs.over; n++) {
      const ok = b.hand.filter((c) => b.canPlay(c).ok);
      if (!ok.length) break;
      const c = rng.pick(ok);
      const need = bs.needsTarget(c);
      bs.dispatch({ kind: "play", uid: c.uid, target: need === "enemy" ? { side: "e", uid: rng.pick(b.aliveEnemies()).uid } : need === "ally" ? { side: "s", id: rng.pick(b.aliveSpirits()).id } : undefined });
      if (rng.next() < 0.15) bs.dispatch({ kind: "undo" });
    }
    for (const sp of b.aliveSpirits()) if (rng.next() < 0.3) bs.dispatch({ kind: "release", id: sp.id });
    b.drain();
    bs.dispatch({ kind: "endTurn" });
    if (b.holdChoice) bs.dispatch({ kind: "hold", uids: b.holdChoice.auto });
  }
  if (!bs.over) { abandon(); return; }
  finish(bs.outcome());
  if (b.result === "victory" && s.phase.kind === "over" && !s.phase.victory) out.push(`${where}: 이긴 전투가 진 판이 됨`);
}

/** 판 세션 한 걸음: 지금 자리에 맞는 명령을 아무렇게나 보내요. 전투가 끝나면 finish로 결과를 넘겨요(GameSession을 거치게 할 수 있어요) */
export function stepRun(s: RunSession, rng: Rng, problems: string[], where: string, finish: (o: BattleOutcome) => void, abandon: () => void = () => s.abandon()) {
  const ph = s.phase;
  // 엉뚱한 자리의 명령은 던져야 해요
  if (ph.kind !== "map" && rng.next() < 0.1) { let threw = false; try { s.enter("nope"); } catch { threw = true; } if (!threw) problems.push(`${where}: 지도 밖에서 칸에 들어감`); }
  if (ph.kind === "map") {
    for (const id of s.growDue()) {
      if (rng.next() < 0.3) { s.deferGrow(id); continue; }
      const open = s.run.evolveChoices(id).filter((c) => c.ok);
      if (open.length) s.evolve(id, rng.pick(open).evo.branch);
    }
    s.enter(rng.pick(s.run.reachable()).id);
  } else if (ph.kind === "battle") battle(s, ph.enemies, rng, problems, where, finish, abandon);
  else if (ph.kind === "reward") {
    reward(new RewardSession(s.run, { kind: "battle", reward: ph.reward } as RewardSource), rng);
    // 고르는 도중 저장 · 복원해도 이어져요
    check(s, `${where} 보상 뒤`, problems);
    s.finishReward();
  } else if (ph.kind === "shop") {
    const shop = new ShopSession(s.run);
    for (let k = 0; k < 6; k++) {
      const r = rng.int(0, 2);
      if (r === 0 && shop.offers.length) { const slot = rng.int(0, shop.offers.length - 1); shop.dispatch({ kind: "buy", slot, spirit: rng.pick(s.run.spirits).id }); }
      else if (r === 1) shop.dispatch({ kind: "heal" });
      else if (s.run.deck.length) shop.dispatch({ kind: "remove", uid: rng.pick(s.run.deck).uid });
    }
    s.leave();
  } else if (ph.kind === "rest") {
    const rest = new RestSession(s.run);
    if (rng.next() < 0.5 && rest.canUpgrade()) rest.dispatch({ kind: "upgrade", uid: rng.pick(rest.upgradable()) });
    else rest.dispatch({ kind: "rest" });
    s.leave();
  } else if (ph.kind === "event") {
    const ev = new EventSession(s.run, ph.eventId);
    const opts = ev.event.options.map((_, k) => k).filter((k) => ev.canChoose(k));
    if (opts.length) ev.choose(rng.pick(opts));
    const st = ev.step;
    if (st.kind === "pick") ev.pick(rng.pick(ev.candidates(st.mode)));
    const st2 = ev.step;
    if (st2.kind === "cards") { reward(new RewardSession(s.run, { kind: "cards", cardIds: st2.cardIds }), rng); ev.finishCards(); }
    s.leave();
  }
}

export function fuzzRuns(n: number, seed0 = 1): RunFuzzResult {
  const problems: string[] = [];
  const acts: number[] = [];
  const phases: Record<string, number> = {};
  let steps = 0;
  for (let i = 0; i < n; i++) {
    const seed = seed0 + i;
    const rng = new Rng(seed * 977 + 1);
    const party = PARTIES[i % PARTIES.length];
    const stageOpt = { adult: i % 5 === 3, awakened: i % 5 === 4 };
    const s = RunSession.start({ seed, frontId: party?.[0] ?? "fire_fox", party, unlockAll: false, ...stageOpt });
    for (let g = 0; g < 200 && s.phase.kind !== "over"; g++) {
      const ph = s.phase;
      const where = `판${seed} ${s.run.act}막 ${s.run.current?.floor ?? 0}층 ${ph.kind}`;
      phases[ph.kind] = (phases[ph.kind] ?? 0) + 1;
      steps++;
      try {
        stepRun(s, rng, problems, where, (o) => s.finishBattle(o));
      } catch (e) {
        problems.push(`${where}: 던짐 ${(e as Error).message}`);
        break;
      }
      check(s, where, problems);
      for (const c of s.run.deck) cardDef(c.cardId);
    }
    acts.push(s.run.act);
  }
  return { problems, runs: n, steps, acts, phases };
}

if (process.argv[1]?.endsWith("sessionFuzz.ts")) {
  const n = Number(process.argv[2] ?? 50);
  const r = fuzzRuns(n);
  const kinds = new Map<string, { n: number; first: string }>();
  for (const p of r.problems) { const k = p.replace(/^판\d+ \d막 \d층 /, "").replace(/\d+/g, "#"); const x = kinds.get(k); if (x) x.n++; else kinds.set(k, { n: 1, first: p }); }
  const byAct = [1, 2, 3, 4, 5].map((a) => r.acts.filter((x) => x >= a).length);
  console.log(`판 흐름 퍼즈: ${r.runs}판 ${r.steps}걸음 (막 도달 ${byAct.join(" · ")}), 자리 ${JSON.stringify(r.phases)}, 문제 ${r.problems.length}건 (${kinds.size}종)`);
  for (const [k, v] of kinds) console.log(`  ${v.n}× ${k}\n      예: ${v.first}`);
  process.exit(r.problems.length ? 1 : 0);
}
