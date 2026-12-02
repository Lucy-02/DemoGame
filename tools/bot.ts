// 판단하는 자동 플레이 봇. 균형을 볼 때 써요 (runsim의 smart, 탐색 봇의 롤아웃).
// 골든 테스트는 예전 봇(autoplay.ts의 autoPlayTurn)을 그대로 써서 스냅샷이 흔들리지 않아요.
// 한 장씩 "지금 놓으면 가장 값진 카드와 대상"을 골라 마력이 떨어질 때까지 놓아요.
import type { Battle, BCard } from "../src/core/battle";
import { C, cardDef } from "../src/core/data";
import type { Rng } from "../src/core/rng";
import { readyMult } from "../src/core/battle/statuses";
import { statusN } from "../src/core/battle/state";
import { scale } from "../src/core/stats";
import type { CardOp } from "../src/core/types";

type Enemy = ReturnType<Battle["aliveEnemies"]>[number];
type Spirit = ReturnType<Battle["aliveSpirits"]>[number];
type Target = { side: "e"; uid: number } | { side: "s"; id: string } | undefined;

/** 값을 매길 때 쓰는 무게. 피해 1 = 1점이 기준이에요. */
const W = { block: 1.3, burn: 0.9, chill: 1, draw: 3, kill: 5, breakCharge: 1.2, hide: 0.5, setup: 4, small: 2, star: 2.5, freeze: 0.8, hold: 3 };

/** 이 정령이 손에 든 피해 카드 수 (별빛 · 별 겨누기를 받을 정령 고르기) */
const hitsInHand = (b: Battle, id: string) => b.hand.filter((c) => c.owner === id && cardDef(c.cardId).effects.some((o) => o.op === "damage")).length;

/** 이 적이 시각 at 뒤에 이번 턴 입힐 피해 (빙결로 밀 수 있는 몫) */
function threatAfter(b: Battle, e: Enemy, at: number): number {
  let v = 0;
  for (const q of b.moveQueue(e)) {
    if (q.at < at) continue;
    for (const a of q.move.actions) if (a.type === "attack" || a.type === "attackRamp") v += b.enemyDmgPreview(e, a.dmg + (a.type === "attackRamp" ? e.ramp * a.step : 0)) * (a.hits ?? 1);
  }
  return v;
}

interface Plan {
  /** 이번 턴 적 공격이 아군마다 입힐 피해 (막기 전) */
  incoming: Map<string, number>;
  /** 적마다 이번 턴 입힐 피해 합 */
  threat: Map<number, number>;
  /** 가장 이른 적 공격 시각 */
  firstHit: number;
  /** 이미 놓은 카드가 줄 피해 · 방어도 */
  dealt: Map<number, number>;
  guarded: Map<string, number>;
}

function readThreat(b: Battle): Plan {
  const plan: Plan = { incoming: new Map(), threat: new Map(), firstHit: Infinity, dealt: new Map(), guarded: new Map() };
  const spirits = b.aliveSpirits();
  const lowest = [...spirits].sort((a, z) => a.hp - z.hp)[0];
  const add = (s: Spirit | undefined, e: Enemy, v: number) => {
    if (!s) return;
    plan.incoming.set(s.id, (plan.incoming.get(s.id) ?? 0) + v);
    plan.threat.set(e.uid, (plan.threat.get(e.uid) ?? 0) + v);
  };
  for (const e of b.aliveEnemies()) {
    for (const { at, move } of b.moveQueue(e)) {
      for (const a of move.actions) {
        if (a.type === "detonateBurn") {
          plan.firstHit = Math.min(plan.firstHit, at);
          for (const s of spirits) add(s, e, (s.status.burn?.n ?? 0) * a.mult);
        }
        if (a.type !== "attack" && a.type !== "attackRamp") continue;
        const dmg = b.enemyDmgPreview(e, a.dmg + (a.type === "attackRamp" ? e.ramp * a.step : 0)) * (a.hits ?? 1);
        plan.firstHit = Math.min(plan.firstHit, at);
        if (a.target === "all") for (const s of spirits) add(s, e, dmg);
        else if (a.target === "front") add(spirits.find((s) => s.id === b.frontId) ?? spirits[0], e, dmg);
        else add(lowest, e, dmg);
      }
    }
  }
  return plan;
}

/** 이 아군이 아직 못 막은 피해 */
const unblocked = (plan: Plan, s: Spirit) => Math.max(0, (plan.incoming.get(s.id) ?? 0) - s.block - (plan.guarded.get(s.id) ?? 0));

function scoreCard(b: Battle, c: BCard, plan: Plan, enemy?: Enemy, ally?: Spirit): number {
  const def = cardDef(c.cardId);
  // 적이 하나면 needsTarget이 null이라 대상이 안 넘어와요
  if (def.target === "enemy" && !enemy) enemy = b.aliveEnemies()[0];
  const owner = b.spirit(c.owner);
  const end = b.previewEnd(c);
  const enemies = def.target === "enemy" ? (enemy ? [enemy] : []) : b.aliveEnemies();
  const power = b.stat(owner, "power"), guard = b.stat(owner, "guard"), focus = b.stat(owner, "focus");
  const inTime = end <= plan.firstHit;
  let score = 0;
  const walk = (ops: CardOp[]) => {
    for (const op of ops) {
      switch (op.op) {
        case "damage": {
          // 받아칠 기회가 있으면 이 정령의 다음 카드가 세져요
          const ready = owner.playedThisTurn === 0 && (owner.status.ready?.n ?? 0) > 0 ? readyMult(owner.status.ready!.strength) : 1;
          // 별빛 · 별 겨누기를 지닌 정령의 타격은 별을 새겨요
          const marks = Math.min(op.hits ?? 1, statusN(owner, "starlight")) + statusN(owner, "starAim");
          score += marks * W.star;
          for (const e of def.target === "enemy" || def.target === "allEnemies" ? enemies : enemies.slice(0, 1)) {
            // 별 하나마다 늘거나(perStar) 별 수만큼 치는(hitsPerStar) 카드는 대상의 별을 세요
            const stars = statusN(e, "star");
            const hits = op.hitsPerStar ? stars : (op.hits ?? 1);
            const per = scale(op.value + c.grow + (op.perStar ?? 0) * stars, power) * hits * ready;
            const left = e.hp + e.block - (plan.dealt.get(e.uid) ?? 0);
            if (left <= 0) continue;
            const v = Math.min(per, left) * (b.inOpening(e, end) ? (C.opening_mult as number) : 1);
            score += v;
            if (per >= left) score += W.kill + (end <= plan.firstHit ? (plan.threat.get(e.uid) ?? 0) : 0);
          }
          break;
        }
        case "burn":
          score += scale(op.value, focus) * W.burn * Math.max(1, enemies.length);
          break;
        case "chill": {
          // 문턱을 채우면 빙결: 남은 행동을 늦춰요. 못 채우면 문턱까지 다가간 몫만
          const v = scale(op.value, focus);
          for (const e of enemies) {
            const th = b.chillThreshold(e), now = statusN(e, "chill");
            const later = threatAfter(b, e, end);
            score += now + v >= th ? v * W.chill + later * W.freeze : v * W.chill * 0.5 + (later * W.freeze * v) / th / 2;
          }
          break;
        }
        case "starlight": {
          const who = def.target === "allAllies" ? b.aliveSpirits() : [ally ?? owner];
          for (const s of who) score += Math.min(op.hits ?? 1, hitsInHand(b, s.id) + 1) * W.star;
          break;
        }
        case "starAim":
          score += (hitsInHand(b, (ally ?? owner).id) > 0 ? op.value : 0) * W.star;
          break;
        case "star":
          score += op.value * W.star;
          break;
        case "hold":
          score += op.value * W.hold;
          break;
        case "blockHeldOwners": {
          if (!inTime) break;
          const gain = scale(op.value, guard);
          for (const s of b.aliveSpirits()) if (b.holdsHeldCard(s)) score += Math.min(gain, unblocked(plan, s)) * W.block;
          break;
        }
        case "block": case "wall": {
          if (!inTime) break;
          const gain = scale(op.value, guard);
          const who = op.op === "wall" ? b.aliveSpirits() : [ally ?? owner];
          const need = who.reduce((a, s) => a + unblocked(plan, s), 0);
          score += Math.min(gain, need) * W.block;
          break;
        }
        case "ram": case "breakCharging": case "cancelNext": {
          const charging = (def.target === "enemy" ? enemies : b.aliveEnemies()).filter((e) => e.charging);
          for (const e of charging) {
            const hit = b.currentMove(e).actions.reduce((a, x) => a + (x.type === "attack" ? x.dmg * (x.hits ?? 1) : 0), 0);
            score += hit * W.breakCharge;
          }
          break;
        }
        case "hide":
          // 끌어온 공격을 절반만 받고, 다음 턴 카드가 세져요
          if (inTime && plan.firstHit < Infinity) score += Math.max(0, ...b.aliveSpirits().map((s) => unblocked(plan, s))) * W.hide + W.setup;
          break;
        case "draw":
          score += op.value * W.draw;
          break;
        case "heal": {
          const s = ally ?? owner;
          score += Math.min(scale(op.value, focus), s.maxHp - s.hp);
          break;
        }
        case "aura": case "empower": case "hitBonus": case "vulnerable":
          score += W.setup;
          break;
        case "weak":
          score += enemies.some((e) => (plan.threat.get(e.uid) ?? 0) > 0) ? W.setup : W.small;
          break;
        default:
          score += W.small;
      }
      if ("then" in op && Array.isArray(op.then)) walk(op.then as CardOp[]);
    }
  };
  walk(def.effects);
  return score;
}

/** 놓은 카드가 줄 피해 · 방어도를 적어 두어 넘치게 놓지 않아요 */
function note(b: Battle, c: BCard, plan: Plan, enemy?: Enemy, ally?: Spirit) {
  const def = cardDef(c.cardId);
  if (def.target === "enemy" && !enemy) enemy = b.aliveEnemies()[0];
  const owner = b.spirit(c.owner);
  for (const op of def.effects) {
    if (op.op === "damage") {
      const per = scale(op.value, b.stat(owner, "power")) * (op.hits ?? 1);
      for (const e of def.target === "enemy" ? (enemy ? [enemy] : []) : b.aliveEnemies()) plan.dealt.set(e.uid, (plan.dealt.get(e.uid) ?? 0) + per);
    } else if (op.op === "block" || op.op === "wall") {
      const gain = scale(op.value, b.stat(owner, "guard"));
      for (const s of op.op === "wall" ? b.aliveSpirits() : [ally ?? owner]) plan.guarded.set(s.id, (plan.guarded.get(s.id) ?? 0) + gain);
    }
  }
}

/** 카드가 끝나는 시각에 땅 위에 있는 적. 모두 땅속이면 살아 있는 적 전부 */
function reachable(b: Battle, c: BCard): Enemy[] {
  const end = b.laneEnd(c.owner) + b.cardTime(c);
  const up = b.aliveEnemies().filter((e) => !b.buriedAt(e, end));
  return up.length ? up : b.aliveEnemies();
}

export function smartPlayTurn(b: Battle, _rng: Rng) {
  for (const s of b.aliveSpirits()) if (b.canRelease(s.id)) b.release(s.id);
  while (b.stars.choice) b.chooseFall(["meteor", "comet", "meteor_shower", "star_veil"]);
  const plan = readThreat(b);
  for (let guard = 0; guard < 40 && b.result === "ongoing"; guard++) {
    let best: { c: BCard; score: number; target: Target; enemy?: Enemy; ally?: Spirit } | null = null;
    for (const c of b.hand) {
      if (!b.canPlay(c).ok) continue;
      const need = b.needsTarget(c);
      const options: { target: Target; enemy?: Enemy; ally?: Spirit }[] =
        need === "enemy" ? reachable(b, c).map((e) => ({ target: { side: "e" as const, uid: e.uid }, enemy: e }))
        : need === "ally" ? b.aliveSpirits().map((s) => ({ target: { side: "s" as const, id: s.id }, ally: s }))
        : [{ target: undefined }];
      for (const o of options) {
        // 방전 칸 안에서 끝나는 카드는 뒤로 미뤄요
        const end = b.laneEnd(c.owner) + b.cardTime(c);
        const shocked = b.zones.some((z) => !b.enemy(z.uid).dead && end >= z.from && end < z.to);
        const score = (scoreCard(b, c, plan, o.enemy, o.ally) / Math.max(0.5, b.cardCost(c))) * (shocked ? 0.3 : 1);
        if (!best || score > best.score) best = { c, score, ...o };
      }
    }
    if (!best) return;
    note(b, best.c, plan, best.enemy, best.ally);
    if (!b.play(best.c.uid, best.target)) return;
  }
}
