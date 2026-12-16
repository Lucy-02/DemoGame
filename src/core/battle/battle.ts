import { C, applyTraits, cardDef, currentLocale, enemyDef, scaleEnemy, spiritDef } from "../data";
import { Rng } from "../rng";
import { activePersonality, maxHpOf, round } from "../stats";
import type {
  AuraId, CardDef, CardOp, DeckCard, Element, EnemyMove, EnemyScale, EnemyTargetRule, EnemyTrait, RunSpirit, StatKey,
} from "../types";
import { join } from "../clauses";
import { enTerm } from "../l10n";
import { ENEMY_ACTIONS, intentKind } from "./enemy-actions";
import { exhaustsAfterUse, handlerOf, resolveOp, usesReady, type EffectContext } from "./effects";
import type { Engine, HurtOptions, MultHook } from "./engine";
import { AURAS, allPassives, cardCostOf, passivesOf, type Passive } from "./passives";
import {
  ALLY_HIT_STAGES, CARD_TIME_STAGES, ENEMY_HIT_STAGES, ENEMY_TARGET_STAGES, INCOMING_STAGES, STAT_STAGES, byOrder, runStages, type Incoming,
} from "./pipelines";
import {
  STATUS_IDS, refOf, spendStatus, stackOf, statusN, statusStrength,
  type BCard, type BEnemy, type BSpirit, type BattleEvent, type BattleResult, type EnemySlot, type HoldChoice, type HoldState, type Intent,
  type Planned, type Ref, type StarState, type StatusId, type Zone,
} from "./state";
import { STATUSES, clearStatuses, readyMult, tickStatuses, vulnMult } from "./statuses";

/** 턴 흐름의 한 단계. order가 작은 것부터 차례로 돌아요. */
interface Step {
  id: string;
  order: number;
  run: () => void;
}

type Targets = { enemies: BEnemy[]; allies: BSpirit[] };

/** 미리 돌려 본 이번 턴 (받을 피해 미리보기) */
export interface Forecast {
  /** 아군마다 적 공격 · 방전으로 받을 피해 합계 (막기 전) */
  hit: Map<string, number>;
  /** 아군마다 이번 재생으로 깎일 HP (놓은 방어 · 회복까지 넣은 값) */
  lost: Map<string, number>;
  /** 적마다 이번 재생으로 깎일 HP (적 uid). 무작위로 고르는 카드의 몫은 몰라서 빠져요 */
  foe: Map<number, number>;
  /** 더 놓아 본 카드가 재생될 때 적마다 생긴 일 (적 uid). 그 카드가 재생되지 못하면 없어요 */
  card?: Map<number, CardOutcome>;
}

/** 카드 한 장이 재생되는 동안 적 하나에게 생긴 일 */
export interface CardOutcome {
  /** 타격마다 준 피해 (막기 전, 때린 순서대로) */
  hits: number[];
  /** 그 카드 직전 → 직후 */
  hp: { from: number; to: number };
  block: { from: number; to: number };
  /** 차징이 끊김 */
  cut: boolean;
}

/** 미리 돌려 보는 사본의 난수: 운에 맡긴 일은 일어나지 않은 것으로 봐요 (치명 없음). 운을 물었는지만 기억해요 */
class NoLuck extends Rng {
  asked = false;
  override next(): number {
    this.asked = true;
    return 1 - Number.EPSILON;
  }
}

export class Battle implements Engine {
  spirits: BSpirit[] = [];
  enemies: BEnemy[] = [];
  draw: BCard[] = [];
  hand: BCard[] = [];
  discard: BCard[] = [];
  exhaust: BCard[] = [];
  sealed: BCard[] = [];
  mana = 0;
  turn = 0;
  frontId: string;
  result: BattleResult = "ongoing";
  events: BattleEvent[] = [];
  playedThisTurn: BCard[] = [];
  playedByElement: Partial<Record<Element, number>> = {};
  nextTurnMana = 0;
  repeatNext: { maxCost: number } | null = null;
  replaying = false;
  /** 지금 재생 중인 계획 카드 */
  resolving: Planned | null = null;
  /** 이번 턴 계획한 아군 카드 (놓은 순서) */
  planned: Planned[] = [];
  /** 이번 턴 적 행동 칸 */
  slots: EnemySlot[] = [];
  /** 이번 턴 방전 칸 (2막) */
  zones: Zone[] = [];
  now = 0;
  stars: StarState = { count: 0, thresholdCut: 0, pendingFalls: 0, choice: null };
  hold: HoldState = { thisTurn: 0, picks: [], held: [], highTide: false, nextTurnDraw: 0 };
  /** 품을 카드를 화면이 물어요 (전투 세션이 켜요, 0075). 켜면 턴 종료가 품기 직전에 멈추고 confirmHold를 기다려요. 꺼져 있으면 자동 규칙대로 품어요 */
  askHold = false;
  /** 턴 끝에 열린 품기 고르기 (askHold) */
  holdChoice: HoldChoice | null = null;
  /** 적이 걸어 둔 다음 턴 손패 효과 */
  private pendingCostUp = 0;
  private pendingSeal = 0;
  /** 숨은 정령이 이번 턴 끌어온 공격 피해 (가장 큰 것) */
  private pulled = new Map<string, number>();
  private nextUid = 10000;
  /** 미리 돌려 보는 사본에서만 있어요: 아군마다 받은 피해(막기 전)를 모아요 */
  private tally: Map<string, number> | null = null;
  /** 놓은 카드를 되돌릴 수 있게 놓기 직전 상태를 남겨요 (전투 세션이 켜요, 0074 7번). 봇 · 시뮬레이션은 끈 채로 돌아요 */
  keepUndo = false;
  /** 되돌릴 수 있는 놓기마다 그 직전 상태 (놓은 순서) */
  private undos: object[] = [];
  /** 미리 돌려 보는 사본에서만: 지켜볼 카드와 그 카드가 재생되는 동안 적마다 생긴 일 */
  private watch: Planned | null = null;
  private watched: Map<number, CardOutcome> | null = null;

  constructor(
    runSpirits: RunSpirit[],
    deck: DeckCard[],
    enemyIds: string[],
    frontId: string,
    readonly rng: Rng,
    /** 출전 인원에 맞춘 적 세기 (0053). 없으면 데이터 그대로 */
    readonly scale?: EnemyScale,
    /** 정예에 붙는 거친 특성 (0062). 새끼에는 붙지 않아요 */
    traits: readonly EnemyTrait[] = [],
  ) {
    for (const rs of runSpirits) {
      this.spirits.push({
        id: rs.id, def: spiritDef(rs.id), run: rs, personality: activePersonality(rs),
        hp: rs.hp, maxHp: maxHpOf(rs), block: 0, status: {}, release: 0, releaseUsed: false,
        downed: rs.hp <= 0, auras: new Map(), playedThisTurn: 0, stubbornUsed: false,
      });
    }
    enemyIds.forEach((id, i) => {
      const base = enemyDef(id);
      const mine = base.tier === "minion" ? [] : [...traits];
      const def = applyTraits(scale ? scaleEnemy(base, scale) : base, mine);
      this.enemies.push({
        uid: i + 1, def, hp: def.hp, maxHp: def.hp, block: 0, status: {}, patternIdx: 0, phase: 1,
        charging: false, chargeTurn: 0, delayNext: 0, carryAt: null, dead: false,
        traits: mine, chargeDmg: 0, gapOpened: false, ramp: 0, reflected: false,
      });
    });
    this.frontId = this.aliveSpirits().some((s) => s.id === frontId) ? frontId : this.aliveSpirits()[0].id;
    this.draw = rng.shuffle(
      deck.map((d) => ({ ...d, tempCostDelta: 0, locked: false, isCopy: false, grow: 0, held: false, heldFast: false })),
    );
    for (const s of this.spirits) if (s.downed) this.sealCardsOf(s.id);
    this.log(`전투 시작: ${this.enemies.map((e) => e.def.name).join(", ")}`);
    this.startPlayerTurn();
  }

  // ───────────────────────── 조회 ─────────────────────────

  drain(): BattleEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }
  aliveSpirits() {
    return this.spirits.filter((s) => !s.downed);
  }
  aliveEnemies() {
    return this.enemies.filter((e) => !e.dead);
  }
  spirit(id: string) {
    return this.spirits.find((s) => s.id === id)!;
  }
  enemy(uid: number) {
    return this.enemies.find((e) => e.uid === uid)!;
  }
  cardDefOf(c: BCard): CardDef {
    return cardDef(c.cardId);
  }

  stat(s: BSpirit, k: StatKey): number {
    return runStages(STAT_STAGES, { s, k, value: 0 }).value;
  }

  cardCost(c: BCard): number {
    return cardCostOf(this, c);
  }

  canPlay(c: BCard): { ok: boolean; why?: string } {
    if (this.result !== "ongoing") return { ok: false, why: "전투 종료" };
    if (this.spirit(c.owner).downed) return { ok: false, why: "기절한 정령의 카드" };
    if (c.locked) return { ok: false, why: "봉인됨" };
    if (this.cardCost(c) > this.mana) return { ok: false, why: "마력 부족" };
    return { ok: true };
  }

  currentMove(e: BEnemy): EnemyMove {
    const pat = this.patternOf(e);
    return pat[e.patternIdx % pat.length];
  }

  /** 이번 턴 이 적의 남은 행동을 차례대로: 시각과 그때 쓸 행동 (0062) */
  moveQueue(e: BEnemy): { at: number; move: EnemyMove }[] {
    const pat = this.patternOf(e);
    return this.slots
      .filter((x) => x.uid === e.uid && !x.done)
      .sort((a, z) => a.at - z.at)
      .map((x, i) => ({ at: x.at, move: pat[(e.patternIdx + i) % pat.length] }));
  }

  chillThreshold(e: BEnemy): number {
    const t = C.chill_threshold as Record<string, number>;
    return t[e.def.tier] ?? t.normal;
  }

  /** 낙하에 필요한 별 수 */
  starThreshold(): number {
    return Math.max(1, C.star_threshold - this.stars.thresholdCut);
  }

  /** 단단한 특성의 방어도: 적 세기(HP 몫)를 따라가요. 혼자 온 정령도 기본 공격으로 뚫을 수 있게요 */
  sturdyBlock(): number {
    return Math.max(1, Math.round(C.traits.sturdy_block * (this.scale?.hp ?? 1)));
  }

  /** 이 시각에 이 적이 땅속에 있는지: 땅속이고, 그 전에 올라오는 행동이 없을 때 (2막) */
  buriedAt(e: BEnemy, t: number): boolean {
    if (statusN(e, "burrow") === 0) return false;
    const rises = !this.currentMove(e).actions.some((a) => a.type === "burrow");
    return !(rises && this.slots.some((x) => x.uid === e.uid && !x.done && x.at <= t));
  }

  intent(e: BEnemy): Intent {
    const move = this.currentMove(e);
    const slot = this.slots.find((x) => x.uid === e.uid && !x.done);
    const at = slot ? slot.at : null;
    const en = currentLocale() === "en";
    const n = move.zones?.length ?? 0, zd = move.zoneDmg ?? 0;
    const zone = !n ? [] : en
      ? [`Place ${n} ${enTerm("discharge")} ${n === 1 ? "zone" : "zones"}. Deal ${zd} damage to the owner of a card that ends on one.`]
      : [`방전 칸을 ${n}곳 깝니다. 방전 칸에서 끝난 카드의 주인에게 피해를 ${zd} 입힙니다.`];
    // 호버 풀이: 효과문 문장 틀 (TEXT_RULES 1절). 끊을 수 있는지는 화면이 `브레이크 가능` 칩으로 보여요
    const desc = en
      ? [...zone, ...move.actions.map((a) => ENEMY_ACTIONS[a.type].textEn(this, e, a as never))].join(" ")
      : join([...zone, ...move.actions.map((a) => ENEMY_ACTIONS[a.type].text(this, e, a as never))]);
    if (!slot && move.charge && e.charging) return { name: move.name, at, text: en ? `Acts next turn. ${desc}` : `다음 턴에 행동합니다. ${desc}`, kind: "charge" };
    if (!slot) return { name: move.name, at, text: en ? "Does not act this turn." : "이번 턴에는 행동하지 않습니다.", kind: "skip" };
    if (move.charge && e.charging) return { name: move.name, at, text: desc, kind: "chargeReady" };
    return { name: move.name, at, text: desc, kind: intentKind(move.actions) };
  }

  /** 적 공격 1타가 줄 피해 (막기 전). target을 주면 그 정령의 취약 · 숨음까지 넣은, 실제 타격과 같은 값이에요 */
  enemyDmgPreview(e: BEnemy, base: number, target: BSpirit | null = null): number {
    return runStages(ENEMY_HIT_STAGES, { b: this, attacker: e, target, base, amount: 0 }).amount;
  }

  passiveMult(s: BSpirit, hook: MultHook): number {
    let m = 1;
    for (const [p, v] of passivesOf(s)) m *= p[hook]?.(s, v) ?? 1;
    return m;
  }

  burnAmount(owner: BSpirit, v: number): number {
    for (const [p, pv] of passivesOf(owner)) v += p.burnBonus?.(owner, pv) ?? 0;
    return v * this.passiveMult(owner, "burnMult");
  }

  resolvingLongest(s: BSpirit): boolean {
    const mine = this.planned.filter((p) => p.owner === s.id);
    if (!this.resolving || !mine.length) return false;
    const longest = mine.reduce((a, p) => (p.end - p.start > a.end - a.start ? p : a));
    return this.resolving === longest;
  }

  linger(): number {
    for (const [p, v, s] of allPassives(this)) {
      const n = s.downed ? 0 : (p.linger?.(this, s, v) ?? 0);
      if (n > 0) return n;
    }
    return 0;
  }

  burnTick(e: BEnemy, burn: number): number {
    let kept = 0;
    for (const [p, v, s] of allPassives(this)) if (!s.downed) kept += p.burnTickAny?.(this, s, v, e, burn) ?? 0;
    return kept;
  }

  holdsHeldCard(s: BSpirit): boolean {
    return this.hand.some((c) => c.held && c.owner === s.id) || this.planned.some((p) => p.card?.held && p.owner === s.id);
  }

  private hookEach<K extends "turnStart" | "firstHand" | "afterHand" | "turnEnd" | "beforeDiscard">(s: BSpirit, hook: K) {
    for (const [p, v] of passivesOf(s)) (p[hook] as Passive[K])?.(this, s, v);
  }

  // ───────────────────────── 시간축 (0036) ─────────────────────────

  /** 이 카드가 이 주인 줄에서 걸리는 시간(ms) */
  cardTime(c: BCard): number {
    const owner = this.spirit(c.owner);
    return runStages(CARD_TIME_STAGES, { b: this, owner, card: c, base: cardDef(c.cardId).ms, ms: 0 }).ms;
  }

  /** 이 정령 줄에서 다음 카드가 시작하는 시각 */
  laneEnd(id: string): number {
    return this.planned.filter((p) => p.owner === id).reduce((m, p) => Math.max(m, p.end), 0);
  }

  /** 지금 놓으면 끝나는 시각 (미리보기) */
  previewEnd(c: BCard): number {
    return this.laneEnd(c.owner) + this.cardTime(c);
  }

  inOpening(e: BEnemy, t: number): boolean {
    return this.slots.some((x) => x.uid === e.uid && !x.done && x.at > t && x.at - t <= C.opening_window_ms);
  }

  private patternOf(e: BEnemy): EnemyMove[] {
    return e.phase === 2 && e.def.phase2 ? e.def.phase2.pattern : e.def.pattern;
  }

  /** 이번 턴 이 적이 움직이는 시각들. 한 번만 움직이는 적은 하나예요 (0062) */
  private moveTimes(e: BEnemy): number[] {
    const swift = e.traits.includes("swift") ? C.traits.swift_ms : 0;
    // 살아 있는 다른 적이 재촉하면 그만큼 빨라져요 (2막)
    const haste = this.aliveEnemies().reduce((a, x) => a + (x.uid === e.uid ? 0 : x.def.haste ?? 0), 0);
    const early = (t: number) => Math.max(200, t - swift - haste);
    if (e.def.acts?.length) return e.def.acts[(this.turn - 1) % e.def.acts.length].map(early);
    const def = (C.enemy_at as Record<string, number>)[e.def.tier] ?? C.enemy_at.normal;
    return [early(this.currentMove(e).at ?? def)];
  }

  inGap(e: BEnemy): boolean {
    return statusN(e, "gap") > 0;
  }

  setFront(id: string) {
    const s = this.spirit(id);
    if (s.downed || this.frontId === id) return;
    this.frontId = id;
    this.log(`${s.def.name}: 앞열로 끌려 나옴`);
  }

  /** 이 전투에서 처음 열리는 틈에 더할 턴 수 (이벤트, 0079). 한 번 쓰면 0이 돼요 */
  firstGapBonus = 0;

  /** 틈을 열어요: 큰 차징 하나에 한 번 (0062) */
  private openGap(e: BEnemy, reason: "break" | "delay" | "burst") {
    if (e.gapOpened) return;
    e.gapOpened = true;
    const turns = (reason === "break" ? C.gap.turns_break : reason === "delay" ? C.gap.turns_delay : C.gap.turns_burst) + this.firstGapBonus;
    this.firstGapBonus = 0;
    const st = stackOf(e, "gap");
    st.n = 1;
    // 턴을 재생하는 중에 열리면 이번 턴은 세지 않아요
    st.until = Math.max(st.until ?? 0, this.turn + turns - (this.replaying ? 0 : 1));
    this.emit({ k: "gap", uid: e.uid, turns, reason });
    this.emit({ k: "status", ref: refOf(e), text: "틈" });
    this.log(`${e.def.name}: 틈이 열림 (${turns}턴)`);
    // 틈이 열리면 꺼지는 불: 끊으면 아군의 화상까지 걷혀요
    if (this.patternOf(e).some((m) => m.big && m.onBreak === "resetRamp")) e.ramp = 0;
    if (this.patternOf(e).some((m) => m.big && m.onBreak === "clearBurn")) {
      e.ramp = 0;
      if (reason === "break") {
        for (const sp of this.aliveSpirits()) delete sp.status.burn;
        this.log("불길이 꺼짐: 아군의 화상이 사라짐");
      }
    }
  }

  private startCharge(e: BEnemy, move: EnemyMove) {
    e.charging = true;
    e.chargeTurn = this.turn;
    e.chargeDmg = 0;
    e.gapOpened = false;
    this.emit({ k: "charge", uid: e.uid, move: move.name });
    this.log(`${e.def.name}: ${move.name} 차징 시작`);
  }

  /** 턴 시작: 적 행동을 시간축에 박아요. 차징을 시작하는 적은 이번 턴엔 행동하지 않아요. 취소된 행동은 건너뛰어요. */
  private placeEnemySlots() {
    this.slots = [];
    this.zones = [];
    for (const e of this.aliveEnemies()) {
      if (statusN(e, "cancelNext") > 0) {
        delete e.status.cancelNext;
        this.skipMove(e, "cancel");
        continue;
      }
      const pat = this.patternOf(e);
      const ahead = this.currentMove(e);
      for (const [from, to] of ahead.zones ?? []) this.zones.push({ uid: e.uid, from, to, dmg: ahead.zoneDmg ?? 0 });
      const times = this.moveTimes(e);
      const delay = e.delayNext;
      e.delayNext = 0;
      // 지난 턴에서 밀려 온 행동이 먼저 일어나고, 나머지 행동은 그 뒤에 이어져요
      const carried = e.carryAt;
      e.carryAt = null;
      let last = -1;
      for (let i = 0; i < times.length; i++) {
        const move = pat[(e.patternIdx + i) % pat.length];
        const firing = i === 0 && e.charging;
        // 차징은 그 턴을 통째로 써요. 뒤 행동이 차징이면 거기서 멈추고 다음 턴에 차징을 시작해요
        if (move.charge && !firing) {
          if (i === 0) this.startCharge(e, move);
          break;
        }
        let at: number;
        if (i === 0 && carried !== null) at = carried;
        // 여러 번 움직이는 적의 차징은 그 턴의 마지막 시각에 터져요
        else at = (firing ? times[times.length - 1] : times[i]) + delay;
        at = Math.max(at, last + C.enemy_act_gap_ms);
        if (at >= C.axis_ms) {
          // 축을 넘긴 행동은 다음 턴으로 밀리고, 그 뒤 행동은 다음 턴에 이어져요
          e.carryAt = at - C.axis_ms;
          if (firing && move.big) this.openGap(e, "delay");
          break;
        }
        this.slots.push({ uid: e.uid, at, done: false, aim: this.rollAim(move) });
        last = at;
        if (firing) break;
      }
    }
  }

  /** 무작위 대상은 턴 시작에 뽑아 둬요: 행동 순서대로, 공격은 타격마다 하나씩 (0128) */
  private rollAim(move: EnemyMove): string[] | undefined {
    const alive = this.aliveSpirits();
    const n = move.actions.reduce((sum, a) => sum + (!("target" in a) || a.target !== "random" ? 0 : a.type === "attack" ? a.hits ?? 1 : 1), 0);
    return n && alive.length ? Array.from({ length: n }, () => this.rng.pick(alive).id) : undefined;
  }

  /** 이 행동이 무작위로 노리는 정령들 (미리 뽑은 차례에서 살아 있는 정령만, 겹침 없이) */
  aimOf(slot: EnemySlot): string[] {
    return [...new Set(slot.aim ?? [])].filter((id) => !this.spirit(id).downed);
  }

  /** 지금 행동을 없애고 다음 패턴으로 넘겨요 */
  private skipMove(e: BEnemy, reason: "break" | "cancel") {
    const move = this.currentMove(e);
    const pending = this.pendingSlots(e);
    const aims = pending.map((x) => x.aim);
    if (pending[0]) pending[0].done = true;
    // 없앤 것은 지금 행동이에요. 남은 칸은 다음 행동들의 대상을 이어받아요 (0128)
    pending.slice(1).forEach((x, i) => (x.aim = aims[i + 1]));
    e.carryAt = null;
    e.charging = false;
    e.patternIdx++;
    this.emit({ k: "cancel", uid: e.uid, reason });
    this.log(`${e.def.name}: ${move.name} ${reason === "break" ? "끊김" : "취소"}`);
  }

  breakCharge(e: BEnemy): boolean {
    if (!e.charging) return false;
    const big = !!this.currentMove(e).big;
    this.skipMove(e, "break");
    if (big) this.openGap(e, "break");
    if (e.traits.includes("heavy")) this.addStatus(e, "stagger", C.traits.heavy_stagger);
    return true;
  }

  cancelNextMove(e: BEnemy) {
    const slot = this.slots.find((x) => x.uid === e.uid && !x.done);
    if (slot || e.carryAt !== null) this.skipMove(e, "cancel");
    else this.addStatus(e, "cancelNext", 1);
  }

  freezeEnemy(e: BEnemy, extraMs = 0) {
    this.emit({ k: "freeze", uid: e.uid, ...this.by() });
    this.delayEnemy(e, C.freeze_delay_ms + extraMs, "빙결");
  }

  delayEnemy(e: BEnemy, d: number, why: string) {
    this.addStatus(e, "delayed", 1);
    // 늦추는 것은 지금 행동, 곧 가장 이른 칸이에요. 미리 뽑은 무작위 대상은 행동 순서대로 들고 있다가 다시 붙여요 (0128)
    const before = this.pendingSlots(e);
    const aims = before.map((x) => x.aim);
    const slot = before[0];
    if (slot) {
      const at = slot.at + d;
      if (at >= C.axis_ms) {
        slot.done = true;
        // 이미 밀린 행동이 있으면 더 늦은 쪽 하나만 남아요
        e.carryAt = Math.max(e.carryAt ?? 0, at - C.axis_ms);
        if (e.charging && this.currentMove(e).big) this.openGap(e, "delay");
        this.emit({ k: "delay", uid: e.uid, ms: d, nextTurn: true });
        this.log(`${e.def.name} ${why}: 행동이 다음 턴으로 밀림`);
      } else {
        slot.at = at;
        this.emit({ k: "delay", uid: e.uid, ms: d, nextTurn: false });
        this.log(`${e.def.name} ${why}: 행동 ${d}ms 늦어짐`);
      }
    } else {
      e.delayNext += d;
      this.emit({ k: "delay", uid: e.uid, ms: d, nextTurn: true });
      this.log(`${e.def.name} ${why}: 다음 턴 행동 ${d}ms 늦어짐`);
    }
    // 행동은 칸의 시각 순서대로 패턴을 따라가요(moveQueue). 칸 순서가 바뀌거나 칸이 다음 턴으로 밀려도 대상은 행동을 따라가요
    this.pendingSlots(e).forEach((x, i) => (x.aim = aims[i]));
  }

  /** 이 적의 이번 턴 남은 칸, 시각 순서대로 (차례대로 패턴의 행동을 맡아요) */
  private pendingSlots(e: BEnemy): EnemySlot[] {
    return this.slots.filter((x) => x.uid === e.uid && !x.done).sort((a, z) => a.at - z.at);
  }

  // ───────────────────────── 턴 흐름 ─────────────────────────

  /** 턴 시작 처리 목록 */
  private readonly turnStartSteps: Step[] = byOrder([
    {
      id: "header", order: 10,
      run: () => {
        this.turn++;
        this.replaying = false;
        this.playedThisTurn = [];
        this.repeatNext = null;
        this.log(`── ${this.turn}턴 ──`);
      },
    },
    {
      id: "resetAllies", order: 20,
      run: () => {
        for (const s of this.aliveSpirits()) {
          const keep = passivesOf(s).some(([p, v]) => p.keepsBlock?.(s, v));
          if (!keep) s.block = passivesOf(s).reduce((m, [p, v]) => Math.max(m, p.carryBlock?.(s, s.block, v) ?? 0), 0);
          clearStatuses(s, "clearsAtTurnStart");
          this.runStatusHook(s, "turnStart");
          s.playedThisTurn = 0;
          s.stubbornUsed = false;
          this.hookEach(s, "turnStart");
        }
      },
    },
    {
      id: "resetEnemies", order: 30,
      run: () => {
        for (const e of this.aliveEnemies()) {
          this.runStatusHook(e, "turnStart");
          if (e.dead) continue;
          e.block = 0;
          e.reflected = false;
          clearStatuses(e, "clearsAtTurnStart");
          const p2 = e.phase === 2 ? e.def.phase2 : undefined;
          const gain = this.inGap(e) ? 0 : (p2?.turnStartBlock ?? 0) + (e.traits.includes("sturdy") ? this.sturdyBlock() : 0);
          if (gain) {
            e.block = gain;
            this.emit({ k: "block", ref: refOf(e), amount: gain });
          }
        }
      },
    },
    {
      id: "timeline", order: 40,
      run: () => {
        this.planned = [];
        this.now = 0;
        this.placeEnemySlots();
      },
    },
    {
      id: "mana", order: 50,
      run: () => {
        this.mana = C.mana_per_turn + this.nextTurnMana;
        this.nextTurnMana = 0;
      },
    },
    {
      id: "draw", order: 60,
      run: () => {
        this.drawCards(C.hand_draw + this.hold.nextTurnDraw);
        this.hold.nextTurnDraw = 0;
      },
    },
    {
      id: "returnHeld", order: 65,
      run: () => {
        for (const c of this.hold.held) {
          c.held = true;
          c.heldFast = this.hold.highTide;
          this.hand.push(c);
          this.log(`${this.spirit(c.owner).def.name}: ${cardDef(c.cardId).name} 돌아옴`);
        }
        this.hold.held = [];
        this.hold.highTide = false;
      },
    },
    {
      id: "falls", order: 68,
      run: () => {
        const n = this.stars.pendingFalls;
        this.stars.pendingFalls = 0;
        for (let i = 0; i < n; i++) this.offerFall();
      },
    },
    {
      id: "firstHand", order: 70,
      run: () => {
        if (this.turn !== 1) return;
        for (const s of this.aliveSpirits()) this.hookEach(s, "firstHand");
      },
    },
    { id: "afterHand", order: 80, run: () => { for (const s of this.aliveSpirits()) this.hookEach(s, "afterHand"); } },
    {
      id: "enemyCostUp", order: 90,
      run: () => {
        if (this.pendingCostUp > 0 && this.hand.length) {
          const c = this.rng.pick(this.hand);
          c.tempCostDelta += this.pendingCostUp;
          this.log(`장난: ${cardDef(c.cardId).name} 비용 +${this.pendingCostUp}`);
        }
        this.pendingCostUp = 0;
      },
    },
    {
      id: "enemySeal", order: 100,
      run: () => {
        if (this.pendingSeal > 0) {
          const owners = this.aliveSpirits().filter((s) => this.hand.some((c) => c.owner === s.id));
          if (owners.length) {
            const s = this.rng.pick(owners);
            const cards = this.rng.shuffle(this.hand.filter((c) => c.owner === s.id)).slice(0, this.pendingSeal);
            cards.forEach((c) => (c.locked = true));
            this.log(`뿌리 휘감기: ${s.def.name} 카드 ${cards.length}장 봉인 (이번 턴)`);
          }
        }
        this.pendingSeal = 0;
      },
    },
  ]);

  /** 턴 끝 처리 목록 (재생이 끝난 뒤, 손을 버리기 전) */
  private readonly turnEndSteps: Step[] = byOrder([
    {
      id: "countStars", order: 5,
      run: () => {
        const falls = Math.floor(this.stars.count / this.starThreshold());
        if (falls <= 0) return;
        this.stars.count -= falls * this.starThreshold();
        this.stars.pendingFalls += falls;
        this.log(`별이 찼어요: 다음 턴 낙하 ${falls}`);
      },
    },
    {
      id: "allyStatuses", order: 10,
      run: () => {
        for (const s of this.aliveSpirits()) {
          this.runStatusHook(s, "turnEnd");
          this.hookEach(s, "turnEnd");
        }
      },
    },
    { id: "enemyStatuses", order: 20, run: () => { for (const e of this.enemies) if (!e.dead) this.runStatusHook(e, "turnEnd"); } },
    { id: "hold", order: 40, run: () => this.holdCards() },
    { id: "beforeDiscard", order: 50, run: () => { for (const s of this.aliveSpirits()) this.hookEach(s, "beforeDiscard"); } },
  ]);

  /** 라운드 끝 처리 목록 (손을 버린 뒤) */
  private readonly roundEndSteps: Step[] = byOrder([
    {
      id: "allies", order: 10,
      run: () => {
        for (const s of this.spirits) {
          tickStatuses(s, this.turn);
          if (s.release > 0) {
            s.release--;
            if (s.release === 0) {
              this.emit({ k: "releaseEnd", id: s.id });
              this.log(`${s.def.name} 해방 끝`);
            }
          }
        }
      },
    },
    { id: "enemies", order: 20, run: () => { for (const e of this.enemies) if (!e.dead) tickStatuses(e, this.turn, () => this.linger()); else tickStatuses(e, this.turn); } },
  ]);

  private runSteps(steps: readonly Step[]) {
    for (const st of steps) st.run();
  }

  /** 상태 표의 훅을 표 순서대로 */
  private runStatusHook(h: BSpirit | BEnemy, hook: "turnStart" | "turnEnd") {
    for (const id of STATUS_IDS) {
      const st = h.status[id];
      if (st && st.n > 0) STATUSES[id][hook]?.(this, h, st);
    }
  }

  private startPlayerTurn() {
    this.runSteps(this.turnStartSteps);
  }

  /** 턴 종료: 계획한 카드와 적 행동을 시각 순서로 재생해요. 같은 시각이면 아군 먼저 (0036). 고르지 않은 낙하는 사라져요. */
  endTurn() {
    if (this.result !== "ongoing" || this.replaying) return;
    this.undos = [];
    const left = this.replay();
    if (!left) return;
    // 재생이 끝나지 못한 카드(전투 종료)는 버린 더미로
    for (const p of left) if (p.card) this.discard.push(p.card);
    this.planned = [];
    this.emit({ k: "turnEnd" });
    this.finishTurn(0);
  }

  /** 이번 턴의 시간축을 재생해요. 전투가 끝나면 거기서 멈추고 null, 아니면 재생하지 못한 카드를 돌려줘요 */
  private replay(): Planned[] | null {
    this.replaying = true;
    this.stars.choice = null;
    const allies = this.planned.slice().sort((x, y) => x.end - y.end);
    let ai = 0;
    for (let guard = 0; guard < 500 && this.result === "ongoing"; guard++) {
      const nextAlly = allies[ai];
      const nextEnemy = this.slots.filter((x) => !x.done).sort((x, y) => x.at - y.at)[0];
      if (!nextAlly && !nextEnemy) break;
      if (nextAlly && (!nextEnemy || nextAlly.end <= nextEnemy.at)) {
        ai++;
        this.now = nextAlly.end;
        if (nextAlly === this.watch) this.observe(() => this.resolvePlanned(nextAlly));
        else this.resolvePlanned(nextAlly);
      } else {
        nextEnemy.done = true;
        this.now = nextEnemy.at;
        const e = this.enemy(nextEnemy.uid);
        if (!e.dead) this.enemyAct(e, nextEnemy);
      }
      if (this.checkEnd()) return null;
    }
    return allies.slice(ai);
  }

  // ───────────────────────── 미리보기 ─────────────────────────

  /**
   * 지금 놓아 둔 카드로 이번 턴을 사본에서 끝까지 재생해 보고, 아군마다 받을 피해를 돌려줘요. 이 전투는 바뀌지 않아요.
   * 실제 재생과 같은 코드를 타요. 다만 운은 몰라요: 치명은 없는 것으로, 무작위로 고르는 대상(적 공격 · 아군 카드)은 아무도 맞지 않는 것으로 봐요 (0072 4번, 0123).
   * 재생 뒤 턴 끝에 아군이 입는 화상 피해도 넣어요 (재생 중에 붙은 화상 포함).
   * play를 주면 그 카드를 사본에 더 놓아 보고, 그 카드가 재생될 때 적마다 생긴 일도 돌려줘요 (조준 결과 미리보기).
   */
  forecast(play?: { uid: number; target?: Ref }): Forecast {
    const out: Forecast = { hit: new Map(), lost: new Map(), foe: new Map() };
    if (this.result !== "ongoing" || this.replaying) return out;
    const f = this.fork();
    if (play) {
      if (!f.play(play.uid, play.target)) return out;
      f.watch = f.planned[f.planned.length - 1];
    }
    if (f.replay()) f.burnAllies();
    out.hit = f.tally ?? out.hit;
    if (f.watched) out.card = f.watched;
    for (const s of this.aliveSpirits()) {
      const lost = s.hp - f.spirit(s.id).hp;
      if (lost > 0) out.lost.set(s.id, lost);
    }
    for (const e of this.aliveEnemies()) {
      const lost = e.hp - f.enemy(e.uid).hp;
      if (lost > 0) out.foe.set(e.uid, lost);
    }
    return out;
  }

  /** 미리보기 사본에서만: 턴 끝 아군 화상을 실제 턴 끝 걸음과 같은 상태 훅으로 입혀요. 화상은 막기를 뚫어서 받을 피해에도 그대로 더해요 */
  private burnAllies() {
    for (const s of this.aliveSpirits()) {
      const st = s.status.burn;
      if (!st || st.n <= 0) continue;
      this.count(s, st.n);
      STATUSES.burn.turnEnd!(this, s, st);
    }
  }

  /** 지켜보는 카드가 재생되는 동안 적마다 생긴 일을 적어요 (피해 · 끊김 이벤트에서) */
  private observe(run: () => void) {
    const before = new Map(this.enemies.map((e) => [e.uid, { hp: e.hp, block: e.block }]));
    const from = this.events.length;
    run();
    const out = new Map<number, CardOutcome>();
    const of = (uid: number) => {
      const was = before.get(uid)!, e = this.enemy(uid);
      if (!out.has(uid)) out.set(uid, { hits: [], hp: { from: was.hp, to: e.hp }, block: { from: was.block, to: e.block }, cut: false });
      return out.get(uid)!;
    };
    for (const ev of this.events.slice(from)) {
      if (ev.k === "damage" && ev.ref.side === "e") of(ev.ref.uid).hits.push(ev.amount + ev.blocked);
      if (ev.k === "cancel" && ev.reason === "break") of(ev.uid).cut = true;
    }
    // 피해 없이 방어도 · HP만 바뀐 적도 넣어요
    for (const e of this.enemies) if (e.hp !== before.get(e.uid)!.hp || e.block !== before.get(e.uid)!.block) of(e.uid);
    this.watched = out;
  }

  /** 전투 상태의 사본. 턴 흐름 목록은 옮기지 않아서 재생(replay)만 할 수 있어요 */
  private fork(): Battle {
    return Object.assign(Object.create(Battle.prototype) as Battle, this.copyState(), { rng: new NoLuck(0), events: [], tally: new Map<string, number>(), keepUndo: false, undos: [] });
  }

  /** 지금 상태의 깊은 사본 (난수 · 이벤트 · 턴 흐름 목록 · 되돌리기 기록은 빼요) */
  private copyState(): object {
    const skip = ["rng", "events", "turnStartSteps", "turnEndSteps", "roundEndSteps", "undos"];
    return structuredClone(Object.fromEntries(Object.entries(this).filter(([k, v]) => !skip.includes(k) && typeof v !== "function")));
  }

  // ───────────────────────── 되돌리기 ─────────────────────────

  /** 놓기 직전: 되돌리기를 켰으면 지금 상태를 떠 둬요 */
  private beforePlace() {
    return this.keepUndo ? { state: this.copyState(), rng: this.rng.state, draw: this.draw.length } : null;
  }

  /** 놓은 뒤: 새 정보를 연 놓기(뽑기 · 난수 · 낙하 고르기)는 되돌릴 수 없고, 그 앞으로도 못 돌아가요 (0074 7번) */
  private afterPlace(before: ReturnType<Battle["beforePlace"]>) {
    if (!before) return;
    const opened = this.rng.state !== before.rng || this.draw.length !== before.draw || !!this.stars.choice || this.result !== "ongoing";
    if (opened) this.undos = [];
    else this.undos.push(before.state);
  }

  /** 마지막에 놓은 카드(해방 포함)를 되돌릴 수 있는지 */
  canUndo(): boolean {
    return this.result === "ongoing" && !this.replaying && !this.holdChoice && this.undos.length > 0;
  }

  /** 마지막에 놓은 카드를 되돌려요: 놓기 직전 상태로 돌아가요 (마력 · 손패 · 놓는 즉시 처리된 효과까지). 거꾸로 하나씩 되돌릴 수 있어요 */
  undo(): boolean {
    if (!this.canUndo()) return false;
    // 판의 정령(run)은 전투 밖과 이어져 있어서 지금 것을 그대로 써요
    const runs = new Map(this.spirits.map((s) => [s.id, s.run]));
    Object.assign(this, this.undos.pop());
    for (const s of this.spirits) s.run = runs.get(s.id)!;
    return true;
  }

  /**
   * 이 정령의 카드가 재생될 때의 모습 (카드 숫자를 미리 보여 줄 때만 써요).
   * 줄에 놓아 둔 해방이 그 카드보다 먼저 켜지면 해방 중으로 봐요. before: 이미 놓은 카드면 그 카드
   */
  casting(s: BSpirit, before?: Planned): BSpirit {
    if (s.release > 0) return s;
    const mine = this.planned.filter((p) => p.owner === s.id);
    const i = before ? mine.indexOf(before) : -1;
    const ahead = i < 0 ? mine : mine.slice(0, i);
    return ahead.some((p) => !p.card) ? { ...s, release: C.release_duration } : s;
  }

  /** 턴 끝 처리(from번째부터) → 손 버리기 → 라운드 끝 → 다음 턴. 품을 카드를 물어야 하면 품기 직전에 멈춰요 */
  private finishTurn(from: number) {
    for (let i = from; i < this.turnEndSteps.length; i++) {
      const st = this.turnEndSteps[i];
      if (st.id === "hold" && this.openHoldChoice(i)) return;
      st.run();
    }
    if (this.checkEnd()) return;
    for (const c of this.hand) {
      c.tempCostDelta = 0;
      c.locked = false;
      c.held = false;
      c.heldFast = false;
      // 고르고 안 쓴 낙하는 덱에 쌓이지 않고 사라져요 (0076)
      (c.isCopy || C.star_falls.includes(c.cardId) ? this.exhaust : this.discard).push(c);
    }
    this.hand = [];
    this.runSteps(this.roundEndSteps);
    if (this.checkEnd()) return;
    this.startPlayerTurn();
  }

  // ───────────────────────── 적 행동 ─────────────────────────

  /** 박힌 시각에 적 행동 하나 */
  private enemyAct(e: BEnemy, slot: EnemySlot) {
    const move = this.currentMove(e);
    e.charging = false;
    e.aim = slot.aim;
    // 땅속에 있던 적은 움직이면서 올라와요
    if (statusN(e, "burrow") > 0 && !move.actions.some((a) => a.type === "burrow")) delete e.status.burrow;
    this.emit({ k: "enemyAct", uid: e.uid, move: move.name });
    this.log(`${e.def.name}: ${move.name}`);
    for (const a of move.actions) {
      ENEMY_ACTIONS[a.type].run(this, e, a as never);
      if (this.aliveSpirits().length === 0 || e.dead) break;
    }
    e.patternIdx++;
  }

  pickTargets(rule: EnemyTargetRule, by?: BEnemy): BSpirit[] {
    const alive = this.aliveSpirits();
    if (!alive.length) return [];
    if (this.rng instanceof NoLuck) this.rng.asked = false;
    // 무작위 대상은 턴 시작에 뽑아 둔 차례에서 하나씩 꺼내요 (배열은 사본과 나눠 쓰니 고치지 않고 갈아 끼워요)
    const aimed = rule === "random" ? by?.aim?.[0] : undefined;
    if (aimed !== undefined && by) by.aim = by.aim!.slice(1);
    const picked = runStages(ENEMY_TARGET_STAGES, { b: this, rule, alive, aimed, picked: null }).picked ?? [];
    // 미리 돌려 볼 때: 운으로 고른 대상은 누가 맞을지 몰라요
    if (this.rng instanceof NoLuck && this.rng.asked && alive.length > 1) return [];
    return picked;
  }

  /** 적 공격 1타: 피해 파이프라인 → 피해 받기 → 맞은 뒤 반응(반격). 숨은 정령이 맞으면 받아낸 것으로 표시해요. */
  enemyHit(e: BEnemy, s: BSpirit, base: number, pierce: boolean) {
    const dmg = runStages(ENEMY_HIT_STAGES, { b: this, attacker: e, target: s, base, amount: 0 }).amount;
    const hidden = s.status.hidden;
    if (hidden) {
      hidden.strength = 1;
      this.pulled.set(s.id, Math.max(this.pulled.get(s.id) ?? 0, base));
    }
    this.hurtSpirit(s, dmg, pierce, { attacker: e });
    this.runAfterAttacked(s, e);
    for (const [p, v, h] of allPassives(this)) if (!h.downed) p.allyAttackedAny?.(this, h, v, s, e);
  }

  private runAfterAttacked(s: BSpirit, e: BEnemy) {
    for (const id of STATUS_IDS) {
      const st = s.status[id];
      if (st && st.n > 0) STATUSES[id].afterAttacked?.(this, s, e, st);
    }
  }

  settleHidden() {
    for (const s of this.spirits) {
      const st = s.status.hidden;
      if (!st || st.strength === 0) continue;
      // 해방 중인 카멜레온은 받아낸 뒤에도 턴 끝까지 숨어 있어요 (0181)
      if (passivesOf(s).some(([p, v]) => p.keepsHidden?.(s, v))) st.strength = 0;
      else delete s.status.hidden;
      if (s.downed) continue;
      this.log(`${s.def.name}: 받아냄`);
      const to = st.ref ? this.spirit(st.ref) : s;
      this.gainReady(to.downed ? s : to, this.pulled.get(s.id) ?? 0);
    }
    this.pulled.clear();
  }

  queueCostUp(v: number) {
    this.pendingCostUp += v;
  }
  queueSeal(n: number) {
    this.pendingSeal += n;
  }

  // ───────────────────────── 카드 사용 ─────────────────────────

  /** 대상이 필요한 카드인지: enemy → 적 선택, ally → 아군 선택 */
  needsTarget(c: BCard): "enemy" | "ally" | null {
    const t = cardDef(c.cardId).target;
    if (t === "enemy") return this.aliveEnemies().length > 1 ? "enemy" : null;
    if (t === "ally") return "ally";
    return null;
  }

  /** 카드를 그 주인 줄 끝에 계획해요. 효과는 턴 종료 때 끝나는 시각에 들어가요.
   *  놓는 즉시 처리하는 효과(핸들러의 immediate)는 여기서 처리해요 (0036). */
  play(uid: number, target?: Ref): boolean {
    const c = this.hand.find((x) => x.uid === uid);
    if (!c) return false;
    const chk = this.canPlay(c);
    if (!chk.ok) return false;
    const before = this.beforePlace();
    const def = cardDef(c.cardId);
    const owner = this.spirit(c.owner);
    const cost = this.cardCost(c);
    const time = this.cardTime(c);
    delete owner.status.footing;
    const start = this.laneEnd(owner.id);
    this.mana -= cost;
    this.hand.splice(this.hand.indexOf(c), 1);
    const comboCount = this.playedThisTurn.length;
    this.playedThisTurn.push(c);
    owner.playedThisTurn++;
    const repeat = !!this.repeatNext && def.id !== "ride_the_wind" && cost <= this.repeatNext.maxCost;
    if (repeat) this.repeatNext = null;
    this.planned.push({ card: c, owner: owner.id, target, start, end: start + time, comboCount, repeat });

    const ctx = this.effectContext(def, c, owner, this.cardTargets(def, target, owner), comboCount, 1);
    for (const op of def.effects) if (handlerOf(op).immediate) resolveOp(ctx, op);

    for (const [p, v] of passivesOf(owner)) p.afterPlay?.(this, owner, v, c, def);
    this.playedByElement[def.element] = (this.playedByElement[def.element] ?? 0) + 1;
    c.tempCostDelta = 0;
    this.afterPlace(before);
    return true;
  }

  /** 재생: 계획한 카드 하나가 끝나는 시각에 들어가요. 주인이 쓰러졌으면 봉인돼요.
   *  효과 배율 = 품었다 돌아온 카드 × hold_mult, 받아칠 기회를 쓰면 × ready_mult */
  private resolvePlanned(p: Planned) {
    if (!p.card) {
      this.resolveRelease(p.owner);
      return;
    }
    const c = p.card;
    const def = cardDef(c.cardId);
    const owner = this.spirit(p.owner);
    if (owner.downed) {
      this.sealed.push(c);
      return;
    }
    // 방전 칸 안에서 끝난 카드: 주인이 피해를 받고, 카드는 그대로 나가요 (2막)
    for (const z of this.zones) {
      const src = this.enemy(z.uid);
      if (src.dead || p.end < z.from || p.end >= z.to) continue;
      this.count(owner, z.dmg);
      this.hurtSpirit(owner, z.dmg, false, { src: "방전" });
      if (owner.downed) {
        this.sealed.push(c);
        return;
      }
    }
    this.resolving = p;
    this.emit({ k: "spiritAct", id: owner.id, card: def.name });
    this.log(`${owner.def.name}: ${def.name}`);
    let mult = c.held ? C.hold_mult : 1;
    p.pulled = 0;
    if (usesReady(def) && statusN(owner, "ready") > 0) {
      p.pulled = statusStrength(owner, "ready");
      spendStatus(owner, "ready");
      mult *= readyMult(p.pulled);
      this.log(`${owner.def.name}: 받아치기`);
    }
    this.resolve(def, c, owner, this.cardTargets(def, p.target, owner), p.comboCount, mult);
    if (p.repeat && this.result === "ongoing") {
      this.log(`제피로스: ${def.name} 한 번 더`);
      this.resolve(def, c, owner, this.cardTargets(def, p.target, owner), p.comboCount, mult);
    }
    this.resolving = null;
    for (const [ps, v, s] of allPassives(this)) ps.resolvedAny?.(this, s, v, owner, c, def);
    c.held = false;
    c.heldFast = false;
    (exhaustsAfterUse(def, c) ? this.exhaust : this.discard).push(c);
  }

  /** 카드 대상 규칙. 고른 대상이 없거나 쓰러졌으면 첫 적 · 카드 주인으로 바꿔요. */
  private cardTargets(def: CardDef, target: Ref | undefined, owner: BSpirit): Targets {
    if (def.target === "enemy") {
      let e = target?.side === "e" ? this.enemy(target.uid) : undefined;
      // 고르지 않았으면 땅 위에 있는 적부터
      if (!e || e.dead) e = this.aliveEnemies().find((x) => statusN(x, "burrow") === 0) ?? this.aliveEnemies()[0];
      return { enemies: e ? [e] : [], allies: [] };
    }
    if (def.target === "allEnemies") return { enemies: this.aliveEnemies(), allies: [] };
    if (def.target === "self") return { enemies: [], allies: [owner] };
    if (def.target === "ally") {
      let s = target?.side === "s" ? this.spirit(target.id) : undefined;
      if (!s || s.downed) s = owner;
      return { enemies: [], allies: [s] };
    }
    return { enemies: [], allies: this.aliveSpirits() };
  }

  private effectContext(def: CardDef, card: BCard, owner: BSpirit, tg: Targets, comboCount: number, mult: number): EffectContext {
    let mainUsed = false;
    const ctx: EffectContext = {
      b: this, card, def, owner, enemies: tg.enemies, allies: tg.allies, comboCount,
      main: (v) => {
        if (mainUsed) return v;
        mainUsed = true;
        return (v + card.grow) * mult;
      },
      run: (ops: CardOp[]) => {
        for (const op of ops) {
          if (this.result !== "ongoing") return;
          if (handlerOf(op).immediate) continue;
          resolveOp(ctx, op);
        }
      },
    };
    return ctx;
  }

  private resolve(def: CardDef, c: BCard, owner: BSpirit, tg: Targets, comboCount: number, mult: number) {
    this.effectContext(def, c, owner, tg, comboCount, mult).run(def.effects);
  }

  // ───────────────────────── 별 · 낙하 ─────────────────────────

  markStar(marker: BSpirit, e: BEnemy, n: number) {
    if (e.dead || n <= 0) return;
    // 해방 중인 별 정령이 있으면 누가 새기든 별이 늘어요 (0181)
    n = Math.round(n * this.starMult());
    this.addStatus(e, "star", n);
    this.stars.count += n;
    for (const [p, v, s] of allPassives(this)) p.starMarkedAny?.(this, s, v, marker, e);
  }

  /** 별 배율: 살아 있는 정령 가운데 가장 큰 starMult. 누가 새기든 같아요 (0181) */
  starMult(): number {
    return this.aliveSpirits().reduce((m, s) => Math.max(m, this.passiveMult(s, "starMult")), 1);
  }

  /** 낙하 카드의 주인: 낙하 카드의 전용 정령이 파티에 살아 있을 때 */
  private fallOwner(): BSpirit | null {
    const id = cardDef(C.star_falls[0]).spirit;
    const s = id ? this.spirits.find((x) => x.id === id) : undefined;
    return s && !s.downed ? s : null;
  }

  offerFall() {
    const owner = this.fallOwner();
    if (!owner) return;
    if (this.stars.choice) {
      this.stars.pendingFalls++;
      return;
    }
    let picks = 1;
    for (const [p, v] of allPassives(this)) picks += p.fallPicksAny?.(v) ?? 0;
    // 손패에 남은 칸만큼만 골라요. 칸이 없으면 이 낙하는 사라져요 (0076)
    picks = Math.min(picks, C.hand_max - this.hand.length);
    if (picks <= 0) return;
    this.stars.choice = { options: C.star_falls.slice(), picks, owner: owner.id };
    this.emit({ k: "fallOffer", owner: owner.id, picks });
  }

  /** 열린 낙하 고르기에서 카드를 받아요. 서로 다른 id를 picks만큼 골라요. */
  chooseFall(cardIds: string[]): boolean {
    const ch = this.stars.choice;
    if (!ch || this.replaying) return false;
    const ids = [...new Set(cardIds)].filter((id) => ch.options.includes(id)).slice(0, ch.picks);
    if (!ids.length) return false;
    this.undos = [];
    for (const id of ids) {
      this.hand.push({
        uid: this.newCardUid(), cardId: id, owner: ch.owner,
        tempCostDelta: 0, locked: false, isCopy: false, grow: 0, held: false, heldFast: false,
      });
      this.emit({ k: "fall", owner: ch.owner, card: cardDef(id).name });
      this.log(`${this.spirit(ch.owner).def.name}: ${cardDef(id).name} 받음`);
    }
    this.stars.choice = null;
    if (this.stars.pendingFalls > 0) {
      this.stars.pendingFalls--;
      this.offerFall();
    }
    return true;
  }

  // ───────────────────────── 품기 ─────────────────────────

  /** 품을 수 있는 카드: 복사본 · 생성 카드 · 쓰러진 정령의 카드는 못 품어요 */
  canHold(c: BCard): boolean {
    return !c.isCopy && cardDef(c.cardId).obtain !== "generated" && !this.spirit(c.owner).downed;
  }

  /** 턴 끝에 먼저 품을 카드를 골라 두거나 풀어요 */
  toggleHold(uid: number): boolean {
    const c = this.hand.find((x) => x.uid === uid);
    if (!c || !this.canHold(c)) return false;
    const i = this.hold.picks.indexOf(uid);
    if (i >= 0) this.hold.picks.splice(i, 1);
    else this.hold.picks.push(uid);
    return true;
  }

  /** 품을 순서: 골라 둔 카드부터, 모자라면 비싸고 긴 카드부터 */
  private holdOrder(picks: number[]): BCard[] {
    const eligible = this.hand.filter((c) => this.canHold(c));
    const chosen = picks.map((uid) => eligible.find((c) => c.uid === uid)).filter((c): c is BCard => !!c);
    const rest = eligible
      .filter((c) => !chosen.includes(c))
      .sort((a, b) => cardDef(b.cardId).cost - cardDef(a.cardId).cost || cardDef(b.cardId).ms - cardDef(a.cardId).ms);
    return [...chosen, ...rest];
  }

  /** 품을 카드를 물어야 하면 고르기를 열어요. 고를 것이 없으면(품을 장 수가 0이거나 남은 카드를 다 품으면) 열지 않아요 */
  private openHoldChoice(at: number): boolean {
    const n = this.hold.thisTurn;
    if (!this.askHold || n <= 0) return false;
    const order = this.holdOrder([]);
    if (order.length <= n) return false;
    this.holdChoice = { n, cards: order.map((c) => c.uid), auto: order.slice(0, n).map((c) => c.uid), at };
    return true;
  }

  /** 열린 품기 고르기를 닫고 턴 끝 처리를 이어 가요. 모자라게 고르면 자동 규칙이 채워요 */
  confirmHold(uids: number[]): boolean {
    const ch = this.holdChoice;
    if (!ch) return false;
    this.holdChoice = null;
    this.hold.picks = [...new Set(uids)].filter((uid) => ch.cards.includes(uid)).slice(0, ch.n);
    this.holdCards();
    this.finishTurn(ch.at + 1);
    return true;
  }

  /** 턴 끝: 골라 둔 카드부터, 모자라면 비싸고 긴 카드부터 품어요 */
  private holdCards() {
    const n = this.hold.thisTurn;
    this.hold.thisTurn = 0;
    const picks = this.hold.picks;
    this.hold.picks = [];
    if (n <= 0) return;
    for (const c of this.holdOrder(picks).slice(0, n)) {
      this.hand.splice(this.hand.indexOf(c), 1);
      for (const op of cardDef(c.cardId).effects) if (op.op === "growOnHold") c.grow += op.value;
      this.hold.held.push(c);
      this.emit({ k: "hold", owner: c.owner, card: cardDef(c.cardId).name });
      this.log(`품기: ${cardDef(c.cardId).name}`);
    }
  }

  // ───────────────────────── 받아칠 기회 ─────────────────────────

  /** 훅이 다시 준 기회에는 훅이 또 반응하지 않아요 */
  private echoingReady = false;

  /** pulled: 끌어온 공격 피해. 작으면 받아치기 배율이 작아요 (readyMult) */
  gainReady(s: BSpirit, pulled: number = C.ready_big_at) {
    const stacks = passivesOf(s).some(([p, v]) => p.readyStacks?.(v));
    const st = stackOf(s, "ready");
    st.n = stacks ? st.n + 1 : Math.max(st.n, 1);
    st.strength = Math.max(st.strength, pulled);
    st.until = this.turn + 1;
    this.emit({ k: "status", ref: refOf(s), text: STATUSES.ready.gainText(1, st.n) });
    this.emit({ k: "ready", id: s.id });
    if (this.echoingReady) return;
    this.echoingReady = true;
    for (const [p, v, h] of allPassives(this)) p.readyGainedAny?.(this, h, v, s);
    this.echoingReady = false;
  }

  // ───────────────────────── 규칙 원시 동작 ─────────────────────────

  hit(owner: BSpirit, e: BEnemy, base: number, element: Element, noPower: boolean) {
    const r = runStages(ALLY_HIT_STAGES, {
      b: this, attacker: owner, target: e, element, base, noPower,
      amount: 0, crit: false, weakHit: false, resist: false, opening: false,
    });
    stackOf(owner, "struck").n = 1;
    // 턴마다 처음 받은 타격을 되돌려요: 그 피해의 일부를 적 대신 때린 정령이 받아요 (2막)
    if (e.def.reflectFirst && !e.reflected && statusN(e, "burrow") === 0) {
      e.reflected = true;
      const back = round(r.amount * e.def.reflectFirst);
      r.amount -= back;
      this.log(`${e.def.name}: 첫 타격을 되돌림`);
      this.hurtSpirit(owner, back, false, { src: "되돌림" });
    }
    this.hurtEnemy(e, r.amount, false, { crit: r.crit, weakHit: r.weakHit, resist: r.resist, ...(r.opening ? { opening: true } : {}) });
    if (statusN(owner, "starlight") > 0) {
      spendStatus(owner, "starlight");
      this.markStar(owner, e, 1);
    }
    const aim = statusN(owner, "starAim");
    if (aim > 0) {
      delete owner.status.starAim;
      if (!e.dead) this.markStar(owner, e, aim);
    }
    if (e.traits.includes("burning") && !owner.downed) this.addStatus(owner, "burn", C.traits.burning_burn);
  }

  addStatus(h: BSpirit | BEnemy, id: StatusId, n: number, opts: { fresh?: boolean; strength?: number; ref?: string } = {}) {
    const def = STATUSES[id];
    const st = stackOf(h, id);
    st.n = def.stack === "max" ? Math.max(st.n, n) : st.n + n;
    if (opts.fresh !== undefined) st.fresh = opts.fresh;
    if (opts.strength !== undefined) st.strength = Math.max(st.strength, opts.strength);
    if (opts.ref !== undefined) st.ref = opts.ref;
    if (def.lasts) st.until = Math.max(st.until ?? 0, this.turn + (def.lasts === "nextTurn" ? 1 : 0));
    if (!def.silent) this.emit({ k: "status", ref: refOf(h), text: def.gainText(n, st.n) });
    def.onGain?.(this, h, st);
  }

  addAura(holder: BSpirit, id: AuraId, value: number) {
    holder.auras.set(id, (holder.auras.get(id) ?? 0) + value);
  }

  hurtEnemy(e: BEnemy, dmg: number, pierce: boolean, extra: { crit?: boolean; weakHit?: boolean; resist?: boolean; opening?: boolean } = {}) {
    // 땅속에 있는 적은 피해를 받지 않아요 (2막)
    if (statusN(e, "burrow") > 0) {
      this.emit({ k: "damage", ref: refOf(e), amount: 0, blocked: 0 });
      return;
    }
    const r = runStages<Incoming>(INCOMING_STAGES, { b: this, target: e, attacker: null, dmg, pierce, wall: 0, wallKeeper: null, blocked: 0, real: 0 });
    this.emit({ k: "damage", ref: refOf(e), amount: r.real, blocked: r.blocked, ...extra, ...this.by() });
    if (e.hp > 0 && e.charging && !e.gapOpened && this.currentMove(e).big) {
      e.chargeDmg += r.real;
      if (e.chargeDmg >= e.maxHp * C.gap.burst_pct) this.openGap(e, "burst");
    }
    if (e.hp <= 0) {
      e.dead = true;
      this.emit({ k: "enemyDead", uid: e.uid });
      this.log(`${e.def.name} 쓰러짐`);
      for (const [p, v, s] of allPassives(this)) p.enemyDiedAny?.(this, s, v, e);
      this.carryBurn(e);
      return;
    }
    const p2 = e.def.phase2;
    if (p2 && e.phase === 1 && e.hp < e.maxHp * p2.hpBelow) {
      e.phase = 2;
      e.patternIdx = 0;
      e.charging = false;
      this.emit({ k: "phase2", uid: e.uid });
      this.log(`${e.def.name} 분노: 2페이즈`);
    }
  }

  /** 무작위 적 하나. 미리 돌려 볼 때 적이 여럿이면 누가 맞을지 몰라서 고르지 않아요 */
  randomEnemy(): BEnemy | undefined {
    const alive = this.aliveEnemies();
    if (!alive.length || (this.rng instanceof NoLuck && alive.length > 1)) return undefined;
    return this.rng.pick(alive);
  }

  private count(s: BSpirit, dmg: number) {
    this.tally?.set(s.id, (this.tally.get(s.id) ?? 0) + dmg);
  }

  hurtSpirit(s: BSpirit, dmg: number, pierce: boolean, opts: HurtOptions = {}) {
    if (opts.attacker) this.count(s, dmg);
    const r = runStages<Incoming>(INCOMING_STAGES, {
      b: this, target: s, attacker: opts.attacker ?? null, dmg, pierce, wall: 0, wallKeeper: null, blocked: 0, real: 0,
    });
    this.emit({ k: "damage", ref: refOf(s), amount: r.real, blocked: r.blocked, ...(r.wall ? { wall: r.wall } : {}), ...(r.wallKeeper ? { keeper: r.wallKeeper.id } : {}) });
    if (r.wallKeeper && opts.attacker) {
      const keeper = r.wallKeeper;
      this.log(`${keeper.def.name}의 벽이 ${r.wall} 막음`);
      this.addStatus(opts.attacker, "wallTaken", r.wall);
      for (const [p, v] of passivesOf(keeper)) p.wallBlocked?.(this, keeper, v, opts.attacker, r.wall);
      const echo = keeper.status.wallEcho;
      if (echo) echo.strength = 1;
      if (keeper.block === 0 && statusN(keeper, "wallBroken") > 0) {
        this.burstWall(keeper, opts.attacker);
        for (const [p, v] of passivesOf(keeper)) p.wallBroke?.(this, keeper, v);
      }
      this.runAfterAttacked(keeper, opts.attacker);
    }
    if (opts.attacker && r.blocked > 0 && s.block === 0 && statusStrength(s, "wallBurst") > 0) this.burstWall(s, opts.attacker);
    if (opts.src) this.log(`${s.def.name} ${opts.src} 피해 ${r.real}`);
    if (s.hp <= 0) this.downSpirit(s);
  }

  /** 깨지는 유리: 벽을 깬 적에게 피해를 주고 사라져요 */
  private burstWall(s: BSpirit, attacker: BEnemy) {
    const n = statusN(s, "wallBurst");
    if (n === 0) return;
    delete s.status.wallBurst;
    if (attacker.dead) return;
    this.log(`${s.def.name}: 깨지는 유리 ${n}`);
    this.hurtEnemy(attacker, round(n * vulnMult(attacker)), false);
  }

  /** 옮겨붙음: 쓰러진 적의 남은 화상이 다음 적에게 옮겨 가요 */
  private carryBurn(e: BEnemy) {
    const burn = statusN(e, "burn");
    if (statusN(e, "burnCarry") === 0 || burn === 0) return;
    const next = this.aliveEnemies()[0];
    if (!next) return;
    this.log(`${e.def.name}의 화상 ${burn}이 ${next.def.name}에게 옮겨붙음`);
    this.addStatus(next, "burn", burn);
  }

  private downSpirit(s: BSpirit) {
    s.downed = true;
    s.block = 0;
    clearStatuses(s, "clearsWhenDowned");
    s.release = 0;
    this.emit({ k: "downed", id: s.id });
    this.log(`${s.def.name} 기절 · 카드 봉인`);
    this.sealCardsOf(s.id);
    if (this.frontId === s.id) {
      const next = this.aliveSpirits()[0];
      if (next) {
        this.frontId = next.id;
        this.log(`${next.def.name}: 앞열로 밀려남`);
      }
    }
  }

  private sealCardsOf(id: string) {
    for (const pile of [this.hand, this.draw, this.discard, this.hold.held]) {
      for (let i = pile.length - 1; i >= 0; i--) {
        if (pile[i].owner === id) this.sealed.push(...pile.splice(i, 1));
      }
    }
  }

  gainBlock(s: BSpirit, v: number) {
    if (s.downed) return;
    s.block += v;
    this.emit({ k: "block", ref: refOf(s), amount: v });
  }

  gainWall(s: BSpirit, v: number) {
    if (s.downed) return;
    const heat = statusN(s, "wallHeat");
    if (heat) {
      v += heat;
      delete s.status.wallHeat;
    }
    this.gainBlock(s, v);
    this.addStatus(s, "wall", 1);
    for (const [p, pv] of passivesOf(s)) p.wallGained?.(this, s, pv, v);
  }

  healSpirit(s: BSpirit, v: number) {
    if (s.downed) return;
    const amt = Math.min(v, s.maxHp - s.hp);
    s.hp += amt;
    this.emit({ k: "heal", ref: refOf(s), amount: amt });
  }

  /** 해방할 수 있는지: 각성체만, 전투마다 한 번, 내 턴에. 칸과 시간은 정령 공통 임시 값이에요 (0076, 정령별 값은 0036 4절). */
  canRelease(id: string): boolean {
    const s = this.spirit(id);
    return this.result === "ongoing" && !this.replaying && !s.downed && !s.releaseUsed && s.run.stage === "awakened" && this.mana >= C.release_cost;
  }

  /** 해방이 끝나는 시각 (미리보기) */
  releaseEnd(id: string): number {
    return this.laneEnd(id) + C.release_ms;
  }

  /** 해방을 그 정령 줄 끝에 계획해요. 끝나는 시각에 켜지고, 끊기지 않아요 (0036 4절). */
  release(id: string): boolean {
    if (!this.canRelease(id)) return false;
    const before = this.beforePlace();
    const s = this.spirit(id);
    s.releaseUsed = true;
    this.mana -= C.release_cost;
    const start = this.laneEnd(id);
    this.planned.push({ card: null, owner: id, start, end: start + C.release_ms, comboCount: this.playedThisTurn.length, repeat: false });
    this.afterPlace(before);
    return true;
  }

  private resolveRelease(id: string) {
    const s = this.spirit(id);
    if (s.downed) return;
    s.release = C.release_duration;
    this.emit({ k: "spiritAct", id: s.id, card: s.def.release.name });
    this.emit({ k: "release", id: s.id });
    this.log(`✦ ${s.def.name} 해방: ${s.def.release.name}`);
  }

  drawCards(n: number) {
    for (let i = 0; i < n; i++) {
      if (this.hand.length >= C.hand_max) return;
      if (!this.draw.length) {
        if (!this.discard.length) return;
        this.draw = this.rng.shuffle(this.discard);
        this.discard = [];
      }
      this.hand.push(this.draw.pop()!);
    }
  }

  newCardUid(): number {
    return this.nextUid++;
  }

  private checkEnd(): boolean {
    if (this.result !== "ongoing") return true;
    if (this.aliveEnemies().length === 0) {
      this.result = "victory";
      this.log("승리");
      return true;
    }
    if (this.aliveSpirits().length === 0) {
      this.result = "defeat";
      this.log("패배: 세 정령 모두 쓰러짐");
      return true;
    }
    return false;
  }

  /** 지금 재생 중인 카드의 주인 (이벤트의 출처 표시). 카드 밖에서 생긴 일(화상 · 턴 끝)에는 없어요 */
  private by(): { by?: string } {
    return this.resolving ? { by: this.resolving.owner } : {};
  }

  log(text: string) {
    this.events.push({ k: "log", text });
  }

  emit(e: BattleEvent) {
    this.events.push(e);
  }
}
