// 전투 퍼즈: 아무렇게나 놓는 봇으로 모든 조우를 돌며 규칙의 약속을 확인해요.
//   1. 미리보기(forecast)는 전투를 바꾸지 않아요 (상태 · 난수)
//   2. 상태가 말이 돼요: HP 0 ~ 최대, 방어도 · 마력 ≥ 0, 숫자에 NaN 없음, 카드가 사라지거나 복제되지 않음
//   3. 운이 끼지 않은 턴이면, 미리 돌려 본 받을 피해와 실제로 받은 피해가 같아요
// 사용: pnpm fuzz [시드 수] (기본 20)
import { Battle, type BCard } from "../src/core/battle";
import { CARDS, ENCOUNTERS, EQUIPMENT } from "../src/core/data";
import { Rng } from "../src/core/rng";
import { Run } from "../src/core/run";
import { ENEMY_TRAITS, type Stage } from "../src/core/types";

export interface FuzzProblem { where: string; what: string }

const PARTIES = [
  ["fire_fox", "glass_salamander", "mist_cat"],
  ["star_spirit", "magma_ibex", "pearl_oyster"],
  ["prism_chameleon", "fire_fox", "pearl_oyster"],
  ["magma_ibex", "star_spirit", "prism_chameleon"],
];

const snap = (b: Battle) => JSON.stringify(
  Object.entries(b).filter(([k, v]) => !["events", "undos", "rng"].includes(k) && typeof v !== "function"),
  (k, v) => (k === "run" || k === "def" ? undefined : v instanceof Map ? [...v] : v),
);

/** 무작위 대상 · 무작위 효과가 있는 아군 카드 (미리보기가 모르는 것) */
const LUCKY = new Set(CARDS.filter((c) => /random/i.test(JSON.stringify(c.effects))).map((c) => c.id));

function invariants(b: Battle, where: string, out: FuzzProblem[]) {
  const bad = (what: string) => out.push({ where, what });
  for (const s of b.spirits) {
    if (!(s.hp >= 0 && s.hp <= s.maxHp)) bad(`${s.id} HP ${s.hp}/${s.maxHp}`);
    if (!(s.block >= 0)) bad(`${s.id} 방어도 ${s.block}`);
  }
  for (const e of b.enemies) {
    if (!(e.hp <= e.maxHp) || Number.isNaN(e.hp)) bad(`${e.def.id}#${e.uid} HP ${e.hp}/${e.maxHp}`);
    if (!(e.block >= 0)) bad(`${e.def.id} 방어도 ${e.block}`);
  }
  if (!(b.mana >= 0)) bad(`마력 ${b.mana}`);
  const pile = [...b.draw, ...b.hand, ...b.discard, ...b.exhaust, ...b.sealed, ...b.planned.map((p) => p.card).filter(Boolean)] as BCard[];
  const uids = pile.map((c) => c.uid);
  // 전투가 끝나면 재생을 멈춘 자리의 계획 목록이 남아요(이미 버린 카드 포함). 끝난 전투는 더미를 안 봐요
  if (b.result === "ongoing" && new Set(uids).size !== uids.length) {
    const where2 = (u: number) => Object.entries({ draw: b.draw, hand: b.hand, discard: b.discard, exhaust: b.exhaust, sealed: b.sealed, planned: b.planned.map((p) => p.card).filter(Boolean) as BCard[] }).filter(([, v]) => v.some((c) => c.uid === u)).map(([k, v]) => `${k}:${v.filter((c) => c.uid === u).map((c) => c.cardId).join("/")}`);
    const dup = uids.filter((u, i) => uids.indexOf(u) !== i);
    bad(`카드 uid 겹침 (${dup.map((u) => where2(u).join("+")).join(", ")})`);
  }
}

export function fuzz(seeds: number, stages: Stage[] = ["baby", "adult", "awakened"]): { problems: FuzzProblem[]; turns: number; checked: number } {
  const problems: FuzzProblem[] = [];
  let turns = 0, checked = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    const party = PARTIES[seed % PARTIES.length];
    const stage = stages[seed % stages.length];
    for (const enc of ENCOUNTERS) {
      const run = new Run({ seed, frontId: party[0], adult: stage !== "baby", unlockAll: true, party });
      if (stage === "awakened") for (const s of run.spirits) s.stage = "awakened";
      // 장비: 정령마다 지닐 수 있는 것 하나를 무작위 공명으로 (판 안 장비 0159)
      const gear = new Rng(seed * 7 + enc.id.length);
      for (const s of run.spirits) {
        const can = EQUIPMENT.filter((e) => run.equipTakers(e.id).some((t) => t.id === s.id));
        if (!can.length || gear.next() >= 0.7) continue;
        const id = gear.pick(can).id;
        for (let r = Math.floor(gear.next() * 3); r >= 0; r--) run.giveEquipment(id, s.id);
      }
      const rng = new Rng(seed * 31 + enc.id.length);
      // 정예 · 보스에는 거친 특성 하나를 번갈아 붙이고(0062), 시드마다 적 세기를 조금 바꿔요
      const traits = enc.tier === "normal" ? [] : [ENEMY_TRAITS[seed % ENEMY_TRAITS.length]];
      const scale = seed % 2 ? { hp: 1 + (seed % 5) * 0.1, dmg: 1 + (seed % 3) * 0.1 } : undefined;
      const b = new Battle(run.spirits, run.battleDeck(), enc.enemies, run.frontId, new Rng(seed), scale, traits);
      b.firstGapBonus = seed % 3 === 0 ? 1 : 0;
      b.drain();
      for (let t = 0; t < 25 && b.result === "ongoing"; t++) {
        const where = `${enc.id} 시드${seed} ${stage} ${t + 1}턴`;
        while (b.stars.choice) b.chooseFall(b.stars.choice.options.slice(0, b.stars.choice.picks));
        for (const s of b.aliveSpirits()) if (rng.next() < 0.5 && b.canRelease(s.id)) b.release(s.id);
        let lucky = false;
        for (let n = 0; n < 8 && b.result === "ongoing"; n++) {
          const ok = b.hand.filter((c) => b.canPlay(c).ok);
          if (!ok.length || rng.next() < 0.1) break;
          const c = rng.pick(ok);
          const need = b.needsTarget(c);
          const target = need === "enemy" ? { side: "e" as const, uid: rng.pick(b.aliveEnemies()).uid } : need === "ally" ? { side: "s" as const, id: rng.pick(b.aliveSpirits()).id } : undefined;
          // 1. 미리보기는 전투를 바꾸지 않아요
          const before = snap(b), r0 = b.rng.state;
          b.forecast({ uid: c.uid, target });
          if (snap(b) !== before || b.rng.state !== r0) problems.push({ where, what: `미리보기가 전투를 바꿈 (${c.cardId})` });
          if (LUCKY.has(c.cardId)) lucky = true;
          b.play(c.uid, target);
          invariants(b, where, problems);
        }
        if (b.result !== "ongoing") break;
        // 3. 미리 돌려 본 받을 피해 = 실제
        const fc = b.forecast();
        const hadBurn = b.spirits.some((s) => (s.status.burn?.n ?? 0) > 0);
        const hp = new Map(b.aliveSpirits().map((s) => [s.id, s.hp + s.block]));
        const hpOnly = new Map(b.aliveSpirits().map((s) => [s.id, s.hp]));
        const ev0 = b.events.length;
        b.endTurn();
        const evs = b.events.slice(ev0);
        if (b.holdChoice) b.confirmHold([]);
        turns++;
        invariants(b, where, problems);
        const crit = evs.some((e) => e.k === "damage" && (e as { crit?: boolean }).crit);
        // 아군 화상은 턴 끝 걸음이라 받을 피해 미리보기에 안 들어가요(행동자 없는 걸음으로 따로 보여요). 화상이 낀 턴은 빼요
        const burnt = hadBurn || b.spirits.some((s) => (s.status.burn?.n ?? 0) > 0) || evs.some((e) => e.k === "status" && e.ref.side === "s" && /화상/.test(e.text));
        if (!lucky && !crit && !burnt && b.result === "ongoing") {
          checked++;
          for (const [id, h] of hpOnly) {
            const real = h - b.spirit(id).hp;
            const said = fc.lost.get(id) ?? 0;
            // 다음 턴 시작에 일어난 일(화상 · 혜성 · 턴 시작 회복)이 섞일 수 있어 HP가 줄어든 쪽만 봐요
            if (said !== real && real >= 0 && !(said === 0 && real === 0)) problems.push({ where, what: `받을 피해 미리보기 ${id}: ${said} → 실제 ${real} (방어 포함 ${hp.get(id)})` });
          }
        }
        b.drain();
      }
    }
  }
  return { problems, turns, checked };
}

if (process.argv[1]?.endsWith("fuzz.ts")) {
  const n = Number(process.argv[2] ?? 20);
  const { problems, turns, checked } = fuzz(n);
  const kinds = new Map<string, { n: number; first: FuzzProblem }>();
  for (const p of problems) {
    const k = p.what.replace(/[0-9]+/g, "#").replace(/\(.*\)/, "");
    const x = kinds.get(k);
    if (x) x.n++;
    else kinds.set(k, { n: 1, first: p });
  }
  console.log(`전투 퍼즈: ${turns}턴, 미리보기 대조 ${checked}턴, 문제 ${problems.length}건 (${kinds.size}종)`);
  for (const [k, v] of kinds) console.log(`  ${v.n}× ${k}\n      예: ${v.first.where} — ${v.first.what}`);
  process.exit(problems.length ? 1 : 0);
}
