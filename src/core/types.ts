export const ELEMENTS = ["fire", "water", "forest", "wind", "light", "earth", "electric", "ice", "shadow", "none"] as const;
export type Element = (typeof ELEMENTS)[number];
/** 능력치. 스피드는 카드 시간을 나누는 값이에요 (시간 = 카드 기본 시간 ÷ 스피드, 0036). */
export type StatKey = "hp" | "power" | "guard" | "focus" | "speed";
export const STAT_KEYS: readonly StatKey[] = ["hp", "power", "guard", "focus", "speed"];
export const RARITIES = ["basic", "common", "advanced", "rare"] as const;
export type Rarity = (typeof RARITIES)[number];
export const CARD_TARGETS = ["enemy", "allEnemies", "self", "ally", "allAllies"] as const;
export type CardTarget = (typeof CARD_TARGETS)[number];

export interface SpiritDef {
  id: string;
  name: string;
  nameEn?: string;
  etym: string;
  element: Element;
  role: string;
  body: string;
  motif: string;
  stats: Record<StatKey, number>;
  adultMain: StatKey[];
  /** 해방: 각성체가 전투마다 한 번 켜는 일시 변신 */
  release: { name: string; nameEn: string; desc: string };
}

export interface PersonalityDef {
  id: string;
  name: string;
  kind: "stat" | "gimmick";
  desc: string;
  stat?: StatKey;
  mult?: number;
  hpBelow?: number;
  value?: number;
}

export type CardOp =
  // 공통
  | {
      op: "damage"; value: number; hits?: number; againIf?: "burned"; /** 대상의 별 하나마다 더해요 */ perStar?: number; /** 타격 수 = 대상의 별 수 */ hitsPerStar?: true;
      /** 대상이 화상 상태이면 더해요 */ burnedBonus?: number;
      /** 대상의 화상 1마다 더해요 (내림, perBurnMax까지) */ perBurn?: number; perBurnMax?: number;
      /** 받아칠 기회를 쓰면 끌어온 공격 피해의 이 비율만큼 더해요 (내림, pulledMax까지) */ perPulled?: number; pulledMax?: number;
    }
  | { op: "block"; value: number; /** 아군 대상: 모든 적의 별 하나마다 더해요 */ perStar?: number; /** 대상이 품었던 카드의 주인이면 이 값 */ heldOwner?: number }
  | { op: "heal"; value: number }
  | { op: "burn"; value: number }
  /** 대상의 화상이 atLeast 이상이면 이번 턴 끝에 화상이 줄지 않아요 */
  | { op: "burnHold"; atLeast: number }
  /** 다른 적 하나에게 화상. 다른 적이 없으면 대상에게 겹치고, 겹칠 때마다 decay배로 줄어요 */
  | { op: "burnSpread"; value: number; decay: number }
  /** 대상이 쓰러지면 남은 화상이 다음 적에게 옮겨 가요 */
  | { op: "burnCarry" }
  | { op: "ignite"; /** 화상 수치 × mult만큼 피해 */ mult?: number }
  | { op: "chill"; value: number; /** 이 냉기로 빙결시키면 넘친 냉기가 남아요 */ freezeKeep?: true; /** 이 냉기로 빙결시키면 이만큼 더 늦춰요 */ freezeDelayMs?: number; /** 이 냉기로 빙결시키면 약화 턴 */ freezeWeak?: number }
  /** HP가 가장 낮은 아군에게 방어도. frost: 이번 턴 그 아군을 때린 적에게 냉기 (한 번) */
  | { op: "blockLowest"; value: number; frost?: number }
  | { op: "freeze"; bossChill: number }
  | { op: "thorns"; value: number }
  | { op: "grow"; value: number }
  | { op: "draw"; value: number; /** 받아칠 기회가 있으면 이만큼 */ ifReady?: number; /** 품은 카드가 있으면 이만큼 */ ifHeld?: number }
  | { op: "vulnerable"; turns: number }
  | { op: "weak"; turns: number }
  | { op: "empower"; value: number }
  | { op: "taunt" }
  | { op: "moveFront" }
  | { op: "manaNextTurn"; value: number }
  | { op: "aura"; aura: AuraId; value: number }
  | { op: "damageFromBlock"; /** 쓴 방어도를 없애요 */ spend?: true }
  | { op: "burnMultiply"; value: number }
  /** 화상 부여. 대상이 이미 화상이면 ifBurned만큼 더 */
  | { op: "burnMore"; value: number; ifBurned: number }
  /** 무작위 적에게 피해 value를 hits번, 맞힐 때마다 화상 burn */
  | { op: "randomHits"; value: number; hits: number; burn: number }
  /** 대상 화상의 pct만큼 다른 적 모두에게. 적이 하나뿐이면 대신 이번 턴 끝에 대상의 화상이 줄지 않아요 */
  | { op: "burnShare"; pct: number }
  /** 대상의 다음 행동을 ms만큼 늦춰요 */
  | { op: "delayNext"; ms: number }
  /** 대상의 냉기를 모두 써서 냉기 1마다 다음 행동을 perMs만큼 늦춰요 */
  | { op: "chillToDelay"; perMs: number }
  /** 이번 턴 이미 늦춰진 적이면 한 번 더 ms만큼 늦춰요. 한 턴에 cap번까지 */
  | { op: "delayAgain"; ms: number; cap: number }
  /** 냉기가 있는 적 하나마다 카드 1장 (최대 max) */
  | { op: "drawPerChilled"; max: number }
  /** 모든 아군: 이번 턴 그 아군을 공격한 적에게 냉기 value (한 번) */
  | { op: "frostGuardAll"; value: number }
  | { op: "damagePerPlayed"; element: Element; value: number }
  | { op: "repeatNext"; maxCost: number }
  | { op: "combo"; n: number; then: CardOp[] }
  /** 다음 타격 hits번에 value를 더해요 */
  | { op: "hitBonus"; value: number; hits: number; /** 별을 새긴 적을 칠 때만 */ vsStarred?: true }
  // 별 정령
  /** 대상 아군의 다음 타격 hits번이 맞힌 적에게 별을 새겨요 */
  | { op: "starlight"; hits: number }
  /** 대상 아군의 다음 타격이 맞힌 적에게 별을 value 새겨요 */
  | { op: "starAim"; value: number }
  /** 모든 적의 별을 지우고, 지운 별 하나마다 대상 아군의 다음 타격 피해 +value */
  | { op: "starsToHitBonus"; value: number }
  /** 대상 적에게 별을 새겨요. ifStarred: 별이 있는 적에게만 */
  | { op: "star"; value: number; ifStarred?: true }
  | { op: "clearStars" }
  | { op: "starThresholdCut"; value: number }
  /** 지금 낙하를 골라요 (문턱 무관) */
  | { op: "fallNow" }
  /** 다음 턴 시작에 같은 적에게 피해 */
  | { op: "delayedHit"; value: number }
  // 유리 도롱뇽
  | { op: "wall"; value: number }
  /** 이번 턴 이 정령의 벽이 아군을 대신 막으면 다음 턴 시작에 벽을 얻어요 */
  | { op: "wallEcho"; value: number }
  /** 이번 턴 벽이 깨지면 깬 적에게 피해. direct: 직접 맞아 방어도가 다 떨어져도 */
  | { op: "wallBurst"; value: number; direct?: true }
  | { op: "wallHeat"; value: number }
  | { op: "afterglow"; value: number }
  /** 이번 턴 벽이 막은 피해의 pct만큼 그 적에게 */
  | { op: "ricochet"; pct: number }
  /** 이번 턴 벽이 막은 피해의 pct만큼 다음 턴에 얻는 벽이 늘어나요 */
  | { op: "tempered"; pct: number }
  // 진주조개
  | { op: "hold"; value: number }
  | { op: "highTide" }
  /** 이 카드를 품을 때마다 수치가 value 늘어나요 */
  | { op: "growOnHold"; value: number }
  /** 품은 카드의 주인에게 방어도 */
  | { op: "blockHeldOwners"; value: number }
  // 산양
  /** 차징 중인 적이면 브레이크 + 휘청 onBreak, 아니고 허점 창이면 휘청 value */
  | { op: "ram"; value: number; onBreak: number }
  | { op: "staggerIfOpening"; value: number; /** 살아 있는 적이 하나면 휘청 이만큼 더 */ solo?: number }
  /** 휘청 중인 적 하나마다 방어도 */
  | { op: "blockPerStaggered"; value: number }
  | { op: "staggerIfStaggered"; value: number }
  | { op: "timeCutNext"; value: number }
  | { op: "breakCharging" }
  | { op: "cancelNext" }
  // 카멜레온
  /** 숨어요. readyTo: 받아칠 기회를 고른 아군이 받아요 */
  | { op: "hide"; readyTo?: "target" }
  /** 이 카드는 받아칠 기회를 쓰지 않아요 */
  | { op: "keepReady" }
  | { op: "passReady" };

export const AURA_IDS = [
  "blaze_wing", "deep_water", "root_down", "eye_of_storm",
  "eternal_lamp", "wildfire", "mist_veil",
  "milky_way", "astraea", "starfall",
  "bellows", "glass_citadel", "hall_of_mirrors",
  "najeon", "black_pearl", "dragon_palace",
  "obsidian_horn", "rockfall",
  "disguise_veil", "thousand_eyes", "rainbow",
] as const;
export type AuraId = (typeof AURA_IDS)[number];

/** 카드를 얻는 곳 (0040). reward: 전투 보상(기본). shop: 상점 · 이벤트만. start: 시작 덱만. generated: 전투 중 생기는 카드. equipment: 전용 무기가 대표 카드를 바꾼 기술 (0055) */
export const OBTAINS = ["reward", "shop", "start", "generated", "equipment"] as const;
export type Obtain = (typeof OBTAINS)[number];

/** 카드 데이터 파일(src/data/cards/*.json)의 한 줄. 이름 같은 문구는 언어별 표(src/data/locales)에 있어요. */
export interface CardData {
  id: string;
  element: Element;
  role: string;
  rarity: Rarity;
  cost: number;
  /** 기본 시간(ms). 실제 시간 = 기본 시간 × 기준 스피드 ÷ 정령 스피드 (0036) */
  ms: number;
  target: CardTarget;
  effects: CardOp[];
  exhaust?: boolean;
  start?: number;
  /** 시작 덱에서 이 카드를 배운 정령. 없으면 같은 속성의 첫 정령. */
  startOwner?: string;
  /** 파티의 모든 정령이 시작 덱에 이만큼씩 배워요 (할퀴기 · 막기) */
  startEach?: number;
  /** 이 정령만 배우는 전용 카드 (0041). 없으면 속성으로 정해요. */
  spirit?: string;
  /** 얻는 곳. 없으면 reward */
  obtain?: Obtain;
  unlock: string;
  /** 갈래 표시 (0027). 이 카드를 받으면 주인 정령의 이 갈래 쪽으로 세요. 갈래 id는 growth.json evolutions의 branch */
  branch?: string;
  /** 강화한 뒤의 효과 (0080). 없으면 숫자 효과마다 C.card_upgrade 규칙으로 올려요. 카드마다 손으로 값을 줄 때만 써요 */
  upgrade?: CardOp[];
}

/** 게임이 쓰는 카드 = 데이터 + 지금 언어의 문구 */
export interface CardDef extends CardData {
  name: string;
}

export type EnemyTargetRule = "front" | "random" | "lowest" | "all";

export type EnemyAction =
  | { type: "attack"; dmg: number; hits?: number; target: EnemyTargetRule; pierce?: boolean }
  | { type: "block"; value: number }
  | { type: "weak"; turns: number; target: EnemyTargetRule }
  | { type: "vulnerable"; turns: number; target: EnemyTargetRule }
  | { type: "burn"; value: number; target: EnemyTargetRule }
  | { type: "buffMinions"; value: number }
  | { type: "costUp"; value: number }
  | { type: "sealCards"; count: number }
  | { type: "sapHeal"; value: number }
  /** 쓸 때마다 step씩 세지는 화상 (0062) */
  | { type: "burnRamp"; value: number; step: number; target: EnemyTargetRule }
  /** 쓸 때마다 step씩 세지는 공격. 틈이 열리면 처음으로 돌아가요 (onBreak: resetRamp) */
  | { type: "attackRamp"; dmg: number; step: number; hits?: number; target: EnemyTargetRule }
  /** 아군마다 쌓인 화상 × mult만큼 피해 */
  | { type: "detonateBurn"; mult: number }
  /** 땅속으로 숨어요: 다음 행동 때까지 피해를 받지 않아요 (2막) */
  | { type: "burrow" }
  /** 앞열을 HP가 가장 낮은 다른 정령으로 바꿔요 */
  | { type: "swapFront" };

export interface EnemyMove {
  name: string;
  /** 턴 안에서 이 행동이 일어나는 시각(ms). 없으면 등급 기본값 C.enemy_at (0036) */
  at?: number;
  charge?: boolean;
  /** 큰 차징: 끊거나 늦추거나 차징 중에 몰아 때리면 틈이 열려요 (0062) */
  big?: boolean;
  /** 틈이 열렸을 때. clearBurn = 세기가 처음으로 돌아가고, 끊어서 열었으면 아군의 화상도 꺼져요. resetRamp = 세기만 처음으로 */
  onBreak?: "clearBurn" | "resetRamp";
  /** 방전 칸: 이 행동을 앞둔 턴에 시간축에 깔리는 구간 [시작, 끝)(ms). 그 안에서 끝나는 카드의 주인이 zoneDmg를 받아요 (2막) */
  zones?: [number, number][];
  zoneDmg?: number;
  actions: EnemyAction[];
}

/** 정예에 붙는 거친 특성 (0062) */
export const ENEMY_TRAITS = ["burning", "sturdy", "swift", "heavy"] as const;
export type EnemyTrait = (typeof ENEMY_TRAITS)[number];

export type EnemyTier = "normal" | "elite" | "boss" | "minion";

export interface EnemyDef {
  id: string;
  name: string;
  tier: EnemyTier;
  element: Element;
  hp: number;
  desc?: string;
  /** 한 턴에 여러 번 움직이는 적: 턴마다 돌아가며 쓰는 행동 시각 목록(ms). 없으면 한 번 (0062) */
  acts?: number[][];
  /** 살아 있는 동안 다른 적의 행동이 이만큼(ms) 빨라져요 (2막) */
  haste?: number;
  /** 턴마다 처음 받은 타격을 되돌려요: 그 피해의 이 비율을 적 대신 때린 정령이 받아요 (2막) */
  reflectFirst?: number;
  pattern: EnemyMove[];
  phase2?: { hpBelow: number; turnStartBlock: number; pattern: EnemyMove[] };
}

export interface EncounterDef {
  id: string;
  tier: "normal" | "elite" | "boss";
  /** 일반 편성: 처음 몇 전투는 weak, 그 뒤는 strong (0062). first는 첫 판의 첫 전투에만 나오는 고정 편성 (0088) */
  pool?: "weak" | "strong" | "first";
  /** 이 편성이 나오는 막 (1부터). 없으면 1막 */
  act?: number;
  /** 이 편성의 기운. 오늘 센 기운과 같으면 더 자주 나오고, 보스는 센 기운의 보스가 나와요 */
  element: Element;
  enemies: string[];
}

/** 출전 인원에 맞춘 적 세기 (0053). HP · 방어 · 회복에 hp, 피해에 dmg를 곱해요 */
export interface EnemyScale {
  hp: number;
  dmg: number;
}

export type EventOutcome =
  | { type: "healPct"; value: number }
  | { type: "gold"; value: number }
  | { type: "damageAll"; value: number }
  | { type: "damageFront"; value: number }
  | { type: "cardReward"; rarity?: Rarity }
  /** 덱에서 고른 카드 한 장: 빼기 · 강화(0080) · 복제. 이 셋은 고르기를 마쳐야 선택지 전체가 적용돼요 */
  | { type: "removeCard" }
  | { type: "upgradeCard" }
  | { type: "duplicateCard" }
  | { type: "maxHpAll"; value: number }
  /** 남은 정예 칸의 거친 특성을 다시 뽑아요 (0079) */
  | { type: "rerollEliteTraits" }
  /** 보스의 큰 차징이 몇 턴째인지 알려 줘요. 화면은 `Run.bossPeek()`를 읽어요 (0079) */
  | { type: "peekBossCharge" }
  /** 보스전에서 처음 열리는 틈이 그만큼 길어져요 (0079) */
  | { type: "extendBossGap"; turns: number }
  /** 앞열 정령 · 모든 정령이 경험을 얻어요. 진화는 다음 전투 보상 뒤 정령 화면에서 해요 */
  | { type: "expFront"; value: number }
  | { type: "expAll"; value: number }
  /** 공명을 올릴 수 있는 장비 하나(파티 순서로 처음 것)의 공명을 1 올려요 (0159 상한 안) */
  | { type: "raiseResonance" }
  /** 갈래를 아직 정하지 않은 정령 하나를 뽑아, 그 정령의 갈래 카드를 갈래마다 한 장씩 보여 주고 하나를 받아요 (0157 · 0176) */
  | { type: "branchCards" }
  /** 다음 층의 일반 전투 칸 하나가 이 칸으로 바뀌어요. 정예면 거친 특성도 뽑아요 */
  | { type: "convertNode"; to: "rest" | "elite" }
  /** 이번 막 보스전 첫 턴에 모든 정령이 방어도를 얻어요 */
  | { type: "bossStartBlock"; value: number };

/** 덱에서 카드를 골라야 하는 이벤트 결과 */
export type DeckPickOutcome = Extract<EventOutcome, { type: "removeCard" | "upgradeCard" | "duplicateCard" }>["type"];

/**
 * 이벤트가 나오는 조건 (0177). 모두 맞아야 나와요.
 * hasEquip: 정령 가운데 누구든 장비를 하나 이상 지녔어요 · canRaise: 공명을 더 올릴 수 있는 장비가 있어요 (0159)
 * branchOpen: 갈래를 아직 정하지 않은 정령이 있어요 · nextBattle: 다음 층에 갈 수 있는 일반 전투 칸이 있어요
 */
export const EVENT_CONDITIONS = ["hasEquip", "canRaise", "branchOpen", "nextBattle"] as const;
export type EventCondition = { type: (typeof EVENT_CONDITIONS)[number] };

export interface EventDef {
  id: string;
  title: string;
  text: string;
  /** 나오는 막 (1부터). 없으면 모든 막 (0177) */
  acts?: number[];
  /** 나오는 조건. 없으면 늘 나와요 (0177) */
  requires?: EventCondition[];
  options: { label: string; desc: string; outcome: EventOutcome[] }[];
}

/** 런 동안 유지되는 카드 한 장. owner는 이 카드를 배운 정령. */
export interface DeckCard {
  uid: number;
  cardId: string;
  owner: string;
  /** 휴식·이벤트에서 강화했어요 (0080). 전투에는 강화한 카드 id(`<id>+`)로 들고 가요 */
  upgraded?: boolean;
}

/** 성장 단계 (결정 0021) */
export type Stage = "baby" | "adult" | "awakened";
export const STAGES: readonly Stage[] = ["baby", "adult", "awakened"];

/** 런 동안 유지되는 정령 상태. */
export interface RunSpirit {
  id: string;
  hp: number;
  maxHpBonus: number;
  stage: Stage;
  /** 이 판에서 쌓은 경험 (0157). 레벨은 여기서 나와요 (growth.levelOf) */
  exp: number;
  level: number;
  /** 다음 진화의 자람 조건 누적값. 진화하면 0으로 */
  deed: number;
  personality: string;
  /** 성체에서 고른 갈래 (0027). 유체이거나 아직 갈래가 없으면 비어요. 고르면 그 판에서는 못 바꿔요 (0157) */
  branch?: string;
  /** 이번 판에 지닌 장비 (0048 · 0049 · 0056 · 0159). 길이 ≤ 단계별 칸 수 */
  equipment: RunEquip[];
}

// ───────────────────────── 장비 (0048 · 0049 · 0055 · 0056) ─────────────────────────

/** 장비가 보정하는 수치. 치명 확률 · 치명 피해는 파생 수치예요 */
export const EQUIP_STATS = [...STAT_KEYS, "crit_chance", "crit_mult"] as const;
export type EquipStat = (typeof EQUIP_STATS)[number];
export const STAT_MOD_OPS = ["add", "pct"] as const;
export type StatModOp = (typeof STAT_MOD_OPS)[number];

/** 전투 중에만 보는 조건. 있으면 전투 조건부 층에서 적용돼요 */
/** hurt: HP가 가득이 아닐 때 */
export type StatCondition = { k: "hpBelow"; ratio: number } | { k: "released" } | { k: "hurt" };
export const STAT_CONDITION_KINDS = ["hpBelow", "released", "hurt"] as const;

export interface StatMod {
  stat: EquipStat;
  /** add: 고정값. pct: 비율(0.1 = +10%) */
  op: StatModOp;
  value: number;
  when?: StatCondition;
}

/** 정령의 동사를 바꾸는 효과: `EQUIP_PASSIVES`의 항목 하나 */
export interface EquipEffect {
  passive: string;
  value: number;
}

/** 공명 단계 하나 */
export interface EquipTier {
  stats?: StatMod[];
  effects?: EquipEffect[];
}

/** 희귀도 (0056). generic: 누구나, 능력치 위주(정예). exclusive: 정령 전용 무기, 대표 카드를 바꿈(정예). boss: 규칙을 건드리고 대가가 붙음(보스) */
export const EQUIP_RARITIES = ["generic", "exclusive", "boss"] as const;
export type EquipRarity = (typeof EQUIP_RARITIES)[number];

/** 전용 무기가 대표 카드 한 장을 무기의 기술로 바꿔요 (0055). 기술은 정령의 갈래를 따라요 (0056) */
export interface SignatureSwap {
  /** 바뀌는 대표 카드 id */
  card: string;
  /** 갈래 → 공명 단계별 기술 카드 id. 길이는 tiers와 같아요 */
  techniques: Record<string, string[]>;
}

export interface EquipDef {
  id: string;
  /** 전용 정령 id. null이면 누구나 */
  owner: string | null;
  rarity: EquipRarity;
  /** 공명 n이면 tiers[n-1]. 길이 = 공명 상한 */
  tiers: EquipTier[];
  /** 보스 장비의 대가. 공명과 무관하게 늘 적용 */
  downside?: EquipTier;
  /** 전용 무기만: 대표 카드 변형 */
  signature?: SignatureSwap;
  opensBranch?: { spirit: string; branch: string };
}

/** 지닌 장비 하나. 판이 끝나면 사라져요 (0159) */
export interface RunEquip {
  id: string;
  /** 공명. 1에서 시작하고, 같은 장비를 또 얻으면 1 올라요 (0056) */
  resonance: number;
}

/** 자람 조건: 전투 이벤트로 세는 행동 누적 (0021 2절) */
export interface DeedDef {
  kind: "dealt" | "blocked" | "freeze";
  n: number;
}

/** 진화 한 줄. 같은 정령·같은 from이 둘 이상이면 분기 (0015) */
export interface EvolutionDef {
  spirit: string;
  from: Stage;
  to: Stage;
  level: number;
  deed?: DeedDef;
  /** 분기 진화의 갈래 id (0027). 같은 정령·같은 전 단계 줄이 둘 이상이면 갈래 고르기예요 */
  branch?: string;
  /** 갈래가 열리는 조건. 없으면 늘 열려 있어요. cards = 그 판에서 이 갈래 표시 카드를 받은 수 (0058 · 0157) */
  opens?: { cards: number };
  /** 이 갈래의 주 성장 능력치 (0027: 갈래 차이는 능력치 배분). 없으면 정령의 adultMain */
  main?: StatKey[];
}

export interface GrowthDef {
  levels: number[];
  level_hp: number;
  exp: Record<"normal" | "elite" | "boss", number>;
  stage_main_bonus: number;
  stage_hp_main_bonus: number;
  /** 단계별(유체 · 성체 · 각성체) 장비 칸 수 (0056) */
  equip_slots: number[];
  /** 단계별 공명 상한 */
  equip_resonance_cap: number[];
  evolutions: EvolutionDef[];
}
