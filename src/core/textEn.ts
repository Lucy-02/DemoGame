// 영어 효과문 문장 틀 (번역 경계: `text.ts`의 CardTextWriter). 한국어 문장(`battle/effects.ts`의 describe)과 같은 효과 · 같은 수치를 영어 어순으로 써요.
// 틀: [Condition,] [verb] [amount] [thing] [to target]. 한 효과에 한 문장, 처리 순서대로. 수치는 시전 정령 능력치를 반영한 최종 값이에요.
// 게임 용어 이름(화상 · 방어도 · 낙하 …)은 Lucy가 정해요: `enTerm()`이 읽고, 정하기 전에는 `[burn]`처럼 보여요.
import { C, cardDef } from "./data";
import { enTerm as T } from "./l10n";
import type { AuraId, CardDef, CardOp, CardTarget, EquipStat, EquipTier, StatCondition } from "./types";

/** 효과문에 들어가는 수치 (text.ts의 CardNumbers와 같은 꼴) */
interface Numbers {
  sc: (v: number, k: "power" | "guard" | "focus") => number;
  dmg: (v: number) => number;
  amt: (v: number, kind: "burn" | "chill" | "heal") => number;
  times: (v: number, kind: "stagger" | "hold" | "star") => number;
  main: (v: number) => number;
}

type OpId = CardOp["op"];
type OpOf<K extends OpId> = Extract<CardOp, { op: K }>;

interface Ctx extends Numbers {
  target: CardTarget;
  /** 적에게 가는 효과의 꼬리 (" to all enemies" 또는 빈 문자열) */
  foe: string;
  /** "the target's" · "all enemies'" */
  foeOf: string;
  /** 적을 고르는 카드인지 */
  enemies: boolean;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
const pct = (v: number) => Math.round(v * 100);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const el = (id: string) => T(`element.${id}`);
const lines = (...s: (string | false | 0 | undefined)[]) => s.filter(Boolean).join(" ");

/** 아군에게 가는 효과: 자기 자신은 "Gain", 아군 하나는 "Give an ally", 모든 아군은 "All allies gain" */
function allyGain(x: Ctx, what: string): string {
  if (x.target === "ally") return `Give an ally ${what}.`;
  if (x.target === "allAllies") return `All allies gain ${what}.`;
  return `Gain ${what}.`;
}
/** 다른 아군을 고르는 카드에서 카드 주인에게만 가는 효과의 주어 */
const self = (x: Ctx) => (x.target === "ally" || x.target === "allAllies" ? "This spirit gains" : "Gain");
/** "next hit marks" · "next 3 hits mark": 수에 맞춰 동사를 고르는 다음 타격 주어 */
const nextHits = (x: Ctx, n: number, verb: string) => `${allyWho(x)} next ${n === 1 ? `hit ${verb}s` : `${n} hits ${verb}`}`;
const allyWho = (x: Ctx) => (x.target === "ally" ? "The chosen ally's" : x.target === "allAllies" ? "All allies'" : "Your");

/** 지속 효과 (AURAS의 text와 같은 내용) */
const AURA_EN: Record<AuraId, (v: number, sc: Numbers["sc"]) => string> = {
  blaze_wing: (v) => `Whenever this spirit applies ${T("burn")}, apply ${v} more.`,
  deep_water: (v, sc) => `At the start of your turn, gain ${sc(v, "guard")} ${T("block")}.`,
  root_down: (v, sc) => `At the end of your turn, restore ${sc(v, "focus")} HP to the ally with the lowest HP.`,
  eye_of_storm: (v) => `The card you use ${ordinal(v)} each turn costs 0.`,
  eternal_lamp: () => `Enemy ${T("burn")} does not decrease when it burns.`,
  wildfire: (v) => `Whenever an enemy's ${T("burn")} burns, move ${v} ${T("burn")} to another enemy. If there is no other enemy, that enemy's ${T("burn")} decreases by ${v} less.`,
  mist_veil: (v, sc) => `Apply ${sc(v, "focus")} ${T("chill")} to enemies that attack an ally.`,
  milky_way: (v) => `Allies that mark a ${T("star")} gain ${v} ${T("block")}.`,
  astraea: (v) => `Enemies with a ${T("star")} deal ${v} less damage to allies.`,
  starfall: (v) => `When you pick a ${T("fall")}, get ${v} more.`,
  bellows: (v) => `Whenever this spirit gains ${T("wall")}, gain ${v} ${T("thorns")}.`,
  glass_citadel: () => `Half of this spirit's ${T("wall")} remains at the start of your turn.`,
  hall_of_mirrors: (v, sc) => `When this spirit's ${T("wall")} breaks, deal ${sc(v, "guard")} damage to all enemies.`,
  najeon: (v) => `Whenever you use a ${T("hold")} card, its owner gains ${v} ${T("block")}.`,
  black_pearl: (v) => `At the end of the turn, ${T("hold")} ${plural(v, "more card", "more cards")}.`,
  dragon_palace: (v) => `The owner of a ${T("hold")} card takes ${v} less damage until that card is used.`,
  obsidian_horn: (v) => `Allies deal ${v} more damage to enemies with ${T("stagger")}.`,
  rockfall: (v) => `When an enemy with ${T("stagger")} falls, all other enemies receive ${v} ${T("stagger")}.`,
  disguise_veil: (v) => `Other allies with ${T("ready")} take ${v} less damage.`,
  thousand_eyes: () => `${cap(T("ready"))} stacks.`,
  rainbow: () => `When another ally gains ${T("ready")}, this ally gains the same.`,
};

function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${s}`;
}

const EN: { [K in OpId]: (op: OpOf<K>, x: Ctx) => string } = {
  damage(op, x) {
    const d = x.dmg(x.main(op.value));
    if (op.hitsPerStar) return `Deal ${d} damage${x.foe} for each ${T("star")} on the target.`;
    const many = op.hits && op.hits > 1 ? ` ${times(op.hits)}` : "";
    const hits = `${d} damage${many}`;
    if (op.againIf === "burned") return `Deal ${hits}${x.foe}. If the target has ${T("burn")}, deal ${d} more damage${many}.`;
    return lines(
      `Deal ${hits}${x.foe}.`,
      op.perStar && `Damage increases by ${op.perStar} for each ${T("star")} on the target.`,
      op.burnedBonus && `If the target has ${T("burn")}, damage increases by ${op.burnedBonus}.`,
      op.perBurn && `Damage increases by 1 for every ${Math.round(1 / op.perBurn)} ${T("burn")} on the target.${op.perBurnMax ? ` Up to ${op.perBurnMax} extra damage.` : ""}`,
      op.perPulled && `If you use ${T("ready")}, damage increases by ${pct(op.perPulled)}% of the pulled attack's damage.${op.pulledMax ? ` Up to ${op.pulledMax} extra damage.` : ""}`,
    );
  },
  damageFromBlock: (op, x) =>
    `${op.spend ? `Spend all your ${T("block")} and deal that much damage` : `Deal damage equal to your ${T("block")}`}${x.foe}. Not affected by ${T("power")}.`,
  damagePerPlayed: (op, x) => `Deal ${op.value} damage${x.foe} for each ${el(op.element)} card used this combat.`,
  block(op, x) {
    return lines(
      allyGain(x, `${x.sc(x.main(op.value), "guard")} ${T("block")}`),
      op.perStar && `Increases by ${op.perStar} for each ${T("star")} on all enemies.`,
      op.heldOwner !== undefined && `If the target owns a ${T("hold")} card, give ${x.sc(op.heldOwner, "guard")} ${T("block")} instead.`,
    );
  },
  heal(op, x) {
    const v = x.amt(x.main(op.value), "heal");
    if (x.target === "ally") return `Restore ${v} HP to an ally.`;
    if (x.target === "allAllies") return `Restore ${v} HP to all allies.`;
    return `Restore ${v} HP.`;
  },
  burn: (op, x) => `Apply ${x.amt(x.main(op.value), "burn")} ${T("burn")}${x.foe}.`,
  burnHold: (op) => `If the target has ${op.atLeast} or more ${T("burn")}, it does not decrease at the end of this turn.`,
  burnSpread: (op, x) => `Apply ${x.amt(op.value, "burn")} ${T("burn")} to another enemy. If there is none, apply it to the target. The amount decreases each time.`,
  burnCarry: () => `If the target falls, its remaining ${T("burn")} moves to the next enemy.`,
  ignite: (op, x) => `Deal damage equal to ${op.mult && op.mult !== 1 ? `${op.mult} times ` : ""}${T("burn")}${x.foe}, then remove all ${T("burn")}.`,
  burnMore: (op, x) => `Apply ${x.amt(x.main(op.value), "burn")} ${T("burn")}${x.foe}. If the target already has ${T("burn")}, apply ${op.ifBurned} more.`,
  randomHits: (op, x) => `Deal ${x.dmg(x.main(op.value))} damage to a random enemy ${times(op.hits)}. Each hit applies ${x.amt(op.burn, "burn")} ${T("burn")}.`,
  burnShare: (op) => `Apply ${pct(op.pct)}% of the target's ${T("burn")} to every other enemy. If there is no other enemy, the target's ${T("burn")} does not decrease at the end of this turn.`,
  burnMultiply: (op, x) => `Multiply ${x.foeOf} ${T("burn")} by ${op.value}.`,
  chill(op, x) {
    return lines(
      `Apply ${x.amt(x.main(op.value), "chill")} ${T("chill")}${x.foe}.`,
      op.freezeKeep && `If this card causes ${T("freeze")}, excess ${T("chill")} remains.`,
      op.freezeDelayMs && `If this card causes ${T("freeze")}, delay by ${op.freezeDelayMs}ms more.`,
      op.freezeWeak && `If this card causes ${T("freeze")}, apply ${T("weak")} for ${plural(op.freezeWeak, "turn")}.`,
    );
  },
  blockLowest: (op, x) =>
    lines(
      `Give the ally with the lowest HP ${x.sc(op.value, "guard")} ${T("block")}.`,
      op.frost && `Apply ${op.frost} ${T("chill")} to an enemy that attacks that ally this turn. Triggers once.`,
    ),
  delayNext: (op) => `Delay the target's next action by ${op.ms}ms.`,
  chillToDelay: (op) => `Consume all of the target's ${T("chill")}. Delay its next action by ${op.perMs}ms for each ${T("chill")}.`,
  delayAgain: (op) => `If the target was delayed this turn, delay its next action by ${op.ms}ms more. Can be delayed up to ${times(op.cap)} per turn.`,
  drawPerChilled: (op) => `Draw 1 card for each enemy with ${T("chill")}. Up to ${plural(op.max, "card")}.`,
  frostGuardAll: (op, x) => `Apply ${x.sc(op.value, "focus")} ${T("chill")} to enemies that attack an ally this turn. Triggers once per ally.`,
  freeze: (op, x) => `Cause ${T("freeze")}${x.foe}. Against a boss, apply ${op.bossChill} ${T("chill")} instead.`,
  thorns: (op, x) => allyGain(x, `${x.sc(x.main(op.value), "guard")} ${T("thorns")}`),
  grow: (op) => `This card's numbers increase by ${op.value} for this combat.`,
  draw: (op) =>
    lines(
      `Draw ${plural(op.value, "card")}.`,
      op.ifReady !== undefined && `If you have ${T("ready")}, draw ${op.ifReady}.`,
      op.ifReady === undefined && op.ifHeld !== undefined && `If a ${T("hold")} card is in your hand, draw ${op.ifHeld}.`,
    ),
  vulnerable: (op, x) => `Apply ${T("vuln")} for ${plural(op.turns, "turn")}${x.foe}.`,
  weak: (op, x) => `Apply ${T("weak")} for ${plural(op.turns, "turn")}${x.foe}.`,
  empower(op, x) {
    const what = `${x.sc(x.main(op.value), "focus")} ${T("empower")}`;
    if (x.target === "ally") return `Apply ${what} to an ally.`;
    if (x.target === "allAllies") return `Apply ${what} to all allies.`;
    return `Gain ${what}.`;
  },
  taunt: (_op, x) => `${self(x)} ${T("taunt")}.`,
  moveFront: () => `This spirit moves to the ${T("front")}.`,
  manaNextTurn: (op) => `Gain ${op.value} more ${T("mana")} next turn.`,
  aura: (op, x) => `${cap(T("persist"))}. ${AURA_EN[op.aura](op.value, x.sc)}`,
  repeatNext: (op) => `The next card you use this turn that costs ${op.maxCost} or less triggers twice.`,
  combo: (op, x) => `${cap(T("combo"))} ${op.n}: ${op.then.map((o) => describeOpEn(o, x)).join(" ")}`,
  hitBonus: (op, x) =>
    op.vsStarred
      ? `${allyWho(x)} next ${op.hits === 1 ? "hit" : `${op.hits} hits`} against enemies with a ${T("star")} ${op.hits === 1 ? "deals" : "deal"} ${op.value} more damage.`
      : `${nextHits(x, op.hits, "deal")} ${op.value} more damage.`,
  starlight: (op, x) => `${nextHits(x, op.hits, "mark")} 1 ${T("star")} on the enemy hit.`,
  starAim: (op, x) => `${allyWho(x)} next hit marks ${op.value} ${T("star")} on the enemy hit.`,
  starsToHitBonus: (op, x) => `Remove all ${T("star")} from all enemies. ${allyWho(x)} next hit deals ${op.value} more damage for each ${T("star")} removed.`,
  star: (op, x) => lines(`Mark ${x.times(op.value, "star")} ${T("star")}${x.foe}.`, op.ifStarred && `Does not mark enemies without a ${T("star")}.`),
  clearStars: (_op, x) => `Remove all ${T("star")} from ${x.enemies ? (x.target === "allEnemies" ? "all enemies" : "the target") : "all enemies"}.`,
  starThresholdCut: (op) => `${cap(T("fall"))} needs ${op.value} fewer ${T("star")} for this combat.`,
  fallNow: () => `Remove all ${T("star")} from all enemies. Pick a ${T("fall")} now and add it to your hand.`,
  delayedHit: (op, x) => `Deal ${op.value} damage${x.foe} at the start of next turn.`,
  wall: (op, x) => `Gain ${x.sc(x.main(op.value), "guard")} ${T("wall")} ${T("block")}.`,
  wallEcho: (op, x) => `If this spirit's ${T("wall")} protects an ally this turn, gain ${x.sc(op.value, "guard")} ${T("wall")} ${T("block")} at the start of next turn.`,
  wallBurst: (op, x) =>
    lines(
      `If your ${T("wall")} breaks this turn, deal ${x.sc(op.value, "guard")} damage to the enemy that broke it.`,
      op.direct && `Also triggers if this spirit is hit directly and loses all ${T("block")}.`,
    ),
  wallHeat: (op) => `The next ${T("wall")} you gain this turn increases by ${op.value}.`,
  afterglow: (op, x) => `If your ${T("wall")} breaks this turn, gain ${x.sc(op.value, "guard")} ${T("wall")} ${T("block")} at the start of next turn.`,
  ricochet: (op) => `Return ${pct(op.pct)}% of the damage your ${T("wall")} blocked this turn to the attacking enemy.`,
  tempered: (op) => `The ${T("wall")} you gain next turn increases by ${pct(op.pct)}% of the damage your ${T("wall")} blocked this turn.`,
  hold: (op, x) => `At the end of this turn, ${T("hold")} ${plural(x.times(op.value, "hold"), "card")} left in your hand.`,
  blockHeldOwners: (op, x) => `All allies with a ${T("hold")} card in your hand gain ${x.sc(x.main(op.value), "guard")} ${T("block")}.`,
  highTide: () => `${cap(T("hold"))} cards returning next turn have their base time halved.`,
  growOnHold: (op) => `Whenever this card is ${T("hold")}, its numbers increase by ${op.value} for this combat.`,
  ram: (op, x) => `If it lands in an ${T("opening")}, the target receives ${x.times(op.value, "stagger")} ${T("stagger")}. If the enemy is in ${T("charge")}, ${T("break")} it and apply ${x.times(op.onBreak, "stagger")} ${T("stagger")}.`,
  staggerIfOpening: (op, x) =>
    lines(
      `If it lands in an ${T("opening")}, ${x.target === "allEnemies" ? `all enemies in an ${T("opening")} receive` : "the target receives"} ${x.times(op.value, "stagger")} ${T("stagger")}.`,
      op.solo && `If there is only one enemy, it receives ${x.times(op.solo, "stagger")} more ${T("stagger")}.`,
    ),
  staggerIfStaggered: (op, x) => `If the target has ${T("stagger")}, it receives ${x.times(op.value, "stagger")} more ${T("stagger")}.`,
  timeCutNext: (op) => `This spirit's next card takes ${op.value}ms less time.`,
  blockPerStaggered: (op, x) => `Gain ${x.sc(x.main(op.value), "guard")} ${T("block")} for each enemy with ${T("stagger")}.`,
  breakCharging: () => `${cap(T("break"))} all enemies in ${T("charge")}.`,
  cancelNext: () => `Cancel the target's next action.`,
  hide: (op) =>
    `This spirit hides. It pulls the next enemy attack and takes only half. If it holds, ${op.readyTo === "target" ? "the chosen ally gains" : "it gains"} ${T("ready")}.`,
  keepReady: () => `Does not use ${T("ready")}.`,
  passReady: () => `Pass this spirit's ${T("ready")} to the chosen ally.`,
};

function describeOpEn(op: CardOp, x: Ctx): string {
  return (EN[op.op] as (op: CardOp, x: Ctx) => string)(op, x);
}

/** 영어 카드 효과문 (CardTextWriter) */
export function writeCardEn(def: CardDef, n: Numbers): string {
  const t = def.target;
  const x: Ctx = {
    ...n,
    target: t,
    foe: t === "allEnemies" ? " to all enemies" : "",
    foeOf: t === "allEnemies" ? "all enemies'" : "the target's",
    enemies: t === "enemy" || t === "allEnemies",
  };
  const body = def.effects.map((op) => describeOpEn(op, x)).join(" ");
  return def.exhaust ? `${body} ${cap(T("exhaust"))}.` : body;
}

// ───────────────────────── 장비 효과문 ─────────────────────────

const STAT_EN: Record<EquipStat, () => string> = {
  hp: () => "Max HP", power: () => cap(T("power")), guard: () => cap(T("guard")), focus: () => cap(T("focus")),
  speed: () => "Speed", crit_chance: () => "Critical chance", crit_mult: () => "Critical damage",
};
const TEXT_STATS: readonly EquipStat[] = ["speed", "crit_chance", "crit_mult"];
const RATIO_STATS: readonly EquipStat[] = ["crit_chance", "crit_mult"];

const WHEN_EN: Record<StatCondition["k"], (w: StatCondition) => string> = {
  hpBelow: (w) => (w.k === "hpBelow" && w.ratio !== 0.5 ? `While HP is ${pct(w.ratio)}% or less, ` : "While HP is half or less, "),
  released: () => `While in ${T("release")}, `,
  hurt: () => "While HP is not full, ",
};

const PASSIVE_EN: Record<string, (v: number) => string> = {
  start_block: (v) => `At the start of combat, gain ${v} ${T("block")}.`,
  start_block_return: (v) => `At the start of combat, gain ${v} ${T("block")}. When returning after falling, restore ${C.equip_return_hp} more HP.`,
  first_hit: (v) => `The first hit of your turn deals ${v} more damage.`,
  longest_card_hit: (v) => `Hits from this turn's longest card deal ${v} more damage.`,
  linger_once: (v) => `Once per combat, when an enemy's ${T("burn")}, ${T("weak")} or ${T("vuln")} decreases, it decreases by ${v} less.`,
  linger_turn: (v) => `Once per turn, when an enemy's ${T("burn")}, ${T("weak")} or ${T("vuln")} decreases, it decreases by ${v} less.`,
  first_card_time: (v) => `The first card of your turn takes ${v}ms less time.`,
  first_card_time_opening: (v) => `The first card of your turn takes ${v}ms less time. ${cap(T("opening"))} hits deal ${pct(C.equip_opening_bonus)}% more damage.`,
  crit_vs_full: (v) => `Critical chance is ${pct(v)}% higher against targets at full HP.`,
  crit_vs_healthy: (v) => `Critical chance is ${pct(v)}% higher against targets above half HP.`,
  first_card_cost: (v) => `The first card of your turn costs ${v} less.`,
  time_cut: (v) => `Cards take ${v}ms less time.`,
  carry_block: (v) => `At the start of your turn, keep ${pct(v)}% of your ${T("block")}.`,
};

/** 영어 장비 한 층 효과문 (한국어 describeEquipTier와 같은 줄 나눔) */
export function describeEquipTierEn(tier: EquipTier): string[] {
  const out: string[] = [];
  for (const m of tier.stats ?? []) {
    if (!m.when && !TEXT_STATS.includes(m.stat)) continue;
    const ratio = m.op === "pct" || RATIO_STATS.includes(m.stat);
    const n = `${ratio ? pct(Math.abs(m.value)) : Math.abs(m.value)}${ratio ? "%" : ""}`;
    const cond = m.when ? WHEN_EN[m.when.k](m.when) : "";
    const stat = STAT_EN[m.stat]();
    out.push(`${cond}${cond ? stat.charAt(0).toLowerCase() + stat.slice(1) : stat} is ${n} ${m.value < 0 ? "lower" : "higher"}.`);
  }
  for (const e of tier.effects ?? []) {
    const text = PASSIVE_EN[e.passive];
    if (!text) throw new Error(`no en text for equipment effect: ${e.passive}`);
    out.push(text(e.value));
  }
  return out;
}

/** 영어 대표 카드 바뀜 문장 (0055) */
export const describeSignatureSwapEn = (from: string, to: string) => `${cardDef(from).name} becomes ${cardDef(to).name}.`;

/** 검사용: 장비 효과의 영어 문장 id (한국어 EQUIP_PASSIVE_TEXT와 같아야 해요) */
export const EN_PASSIVE_IDS = Object.keys(PASSIVE_EN);
