// 용어 사전 (0102): 용어 이름 · 기호 · 풀이가 한 곳에 있어요. 전투의 기호 호버, 카드 효과문의 용어 밑줄, 용어 모음 창이 여기서 읽어요.
// 풀이는 합니다체 1~2문장: 첫 문장은 무엇이 일어나는지(what), 둘째는 언제 줄거나 사라지는지(when). 걸린 쪽(주어)은 생략해요 (TEXT_RULES 2절).
// 숫자는 규칙 데이터(constants.json)에서 읽어요. 이름은 임시이고, 기호가 없는 용어는 자리만 둬요 (TODO_ICON).
// 영어 풀이는 `EN`에 같은 틀로 있어요(무엇 · 언제). 영어 이름은 `enTerm()`이 읽고, Lucy가 정하기 전에는 `[burn]`처럼 보여요.
import { C, currentLocale } from "../../core/data";
import { enTerm } from "../../core/l10n";

export type TermGroup = "status" | "card" | "battle";

export interface Term {
  id: string;
  name: string;
  group: TermGroup;
  /** 정본 기호 id */
  icon?: string;
  /** 기호가 없을 때 전투에서 쓰는 표지: weak = 약점 조준 테, release = 해방 ✦, opening = 허점 노란 테, downed = 쓰러진 정령의 붉은 점선 테 (0105). 둘 다 없으면 점선 칸 (TODO_ICON) */
  mark?: "weak" | "release" | "opening" | "downed";
  what: string;
  when?: string;
  /** 효과문에서 점선 밑줄로 표시하는 용어 */
  inText?: boolean;
}

const pct = (mult: number) => Math.round(Math.abs(mult - 1) * 100);
const CHILL = C.chill_threshold as Record<"normal" | "elite" | "boss", number>;
const START_TURN = "내 턴 시작 시 사라집니다.";
const EACH_TURN = "턴이 끝날 때마다 1 줄어듭니다.";

/** 사전의 한 줄 (기본 언어). 이름 · 풀이는 읽는 순간의 언어로 바뀌어요 */
type TermDef = Term;

const KO: readonly TermDef[] = [
  { id: "burn", name: "화상", group: "status", icon: "kw-burn", inText: true, what: "턴이 끝날 때 화상 수치만큼 피해를 입습니다.", when: "그 뒤 화상이 절반으로 줄어듭니다." },
  { id: "chill", name: "냉기", group: "status", icon: "kw-chill", inText: true, what: "일정 수치까지 쌓이면 빙결되고 냉기가 0이 됩니다.", when: `일반 적은 ${CHILL.normal}, 정예는 ${CHILL.elite}, 보스는 ${CHILL.boss}에서 빙결됩니다.` },
  { id: "freeze", name: "빙결", group: "status", icon: "kw-freeze", inText: true, what: "다음 행동이 늦어집니다.", when: "차징은 끊기지 않습니다." },
  { id: "vuln", name: "취약", group: "status", icon: "kw-vuln", inText: true, what: "받는 피해가 늘어납니다.", when: EACH_TURN },
  { id: "weak", name: "약화", group: "status", icon: "kw-weak", inText: true, what: `주는 피해가 ${pct(C.weak_mult)}% 줄어듭니다.`, when: EACH_TURN },
  { id: "thorns", name: "반격", group: "status", icon: "kw-thorns", inText: true, what: "적의 공격에 맞을 때마다 반격 수치만큼 피해를 되돌립니다.", when: START_TURN },
  { id: "taunt", name: "도발", group: "status", icon: "kw-taunt", inText: true, what: "적이 하나만 노리는 공격을 대신 받습니다.", when: START_TURN },
  { id: "empower", name: "기세", group: "status", icon: "kw-strength", what: "이번 턴에 입히는 타격 피해가 수치만큼 늘어납니다.", when: START_TURN },

  { id: "block", name: "방어도", group: "card", icon: "fx-block", inText: true, what: "받는 피해를 방어도만큼 막습니다.", when: START_TURN },
  { id: "wall", name: "벽", group: "card", what: "벽으로 얻은 방어도는 다른 아군이 받는 피해도 대신 막습니다." },
  { id: "exhaust", name: "소멸", group: "card", icon: "prop-exhaust", inText: true, what: "사용하면 이번 전투에서 사라집니다." },
  { id: "persist", name: "지속", group: "card", icon: "prop-persist", what: "사용하면 전투가 끝날 때까지 효과가 이어집니다." },
  { id: "hold", name: "품기", group: "card", what: "품은 카드는 다음 턴에 손으로 돌아옵니다.", when: `돌아온 카드는 효과가 ${pct(C.hold_mult)}% 늘고 더 빨리 끝납니다.` },
  { id: "fall", name: "낙하", group: "card", what: `적에게 새긴 별이 ${C.star_threshold}개 모이면 낙하 카드를 고릅니다.`, when: "고르고 쓰지 않은 낙하는 턴이 끝날 때 사라집니다." },

  { id: "charge", name: "차징", group: "battle", icon: "kw-charge", what: "적이 큰 행동을 준비합니다.", when: "브레이크로만 끊을 수 있습니다." },
  { id: "break", name: "브레이크", group: "battle", icon: "kw-break", inText: true, what: "차징 중인 적의 행동을 끊습니다." },
  { id: "opening", name: "허점", group: "battle", mark: "opening", what: `적이 행동하기 직전에 끝난 공격은 피해가 ${pct(C.opening_mult)}% 늘어납니다.` },
  { id: "gap", name: "틈", group: "battle", what: "큰 차징을 끊거나 늦추거나 몰아 치면 열립니다.", when: `틈이 열린 적은 모든 공격을 허점으로 받고 피해를 ${pct(C.gap.dmg_mult)}% 더 받습니다.` },
  { id: "weakness", name: "약점", group: "battle", mark: "weak", what: `약점 속성의 공격은 피해가 ${pct(C.affinity_weak)}% 늘어납니다.`, when: `저항하는 속성의 공격은 ${pct(C.affinity_resist)}% 줄어듭니다.` },
  { id: "front", name: "앞열", group: "battle", icon: "g-flag", what: "적이 앞열을 노리는 공격을 받습니다." },
  { id: "release", name: "해방", group: "battle", mark: "release", what: `각성체가 전투마다 한 번 ${C.release_duration}턴 동안 변신합니다.` },
  { id: "downed", name: "쓰러짐", group: "battle", mark: "downed", what: "그 전투 동안 카드가 봉인됩니다.", when: `전투가 끝나면 HP ${C.downed_return_hp}로 돌아옵니다.` },
];

const N = (id: string) => enTerm(id);
const START_TURN_EN = "Removed at the start of your turn.";
const EACH_TURN_EN = "Decreases by 1 at the end of each turn.";

/** 영어 풀이 (무엇 · 언제). 용어 이름은 enTerm */
const EN: Record<string, { what: string; when?: string }> = {
  burn: { what: `Take damage equal to ${N("burn")} at the end of the turn.`, when: `Then ${N("burn")} is halved.` },
  chill: { what: `When it builds up enough, ${N("freeze")} and reset ${N("chill")} to 0.`, when: `Normal enemies ${N("freeze")} at ${CHILL.normal}, elites at ${CHILL.elite}, bosses at ${CHILL.boss}.` },
  freeze: { what: "The next action is delayed.", when: `Does not cancel a ${N("charge")}.` },
  vuln: { what: "Take more damage.", when: EACH_TURN_EN },
  weak: { what: `Deal ${pct(C.weak_mult)}% less damage.`, when: EACH_TURN_EN },
  thorns: { what: `Each time an enemy attack hits, deal damage back equal to ${N("thorns")}.`, when: START_TURN_EN },
  taunt: { what: "Take attacks aimed at a single ally instead.", when: START_TURN_EN },
  empower: { what: "Hits deal that much more damage this turn.", when: START_TURN_EN },
  block: { what: `Prevents damage equal to ${N("block")}.`, when: START_TURN_EN },
  wall: { what: `${N("block")} gained as ${N("wall")} also prevents damage to other allies.` },
  exhaust: { what: "Removed for the rest of this battle after use." },
  persist: { what: "After use, the effect lasts until the end of the battle." },
  hold: { what: `Cards you ${N("hold")} return to your hand next turn.`, when: `Returned cards are ${pct(C.hold_mult)}% stronger and end sooner.` },
  fall: { what: `When ${C.star_threshold} ${N("star")} marks gather on enemies, pick a ${N("fall")} card.`, when: `A ${N("fall")} you do not use is removed at the end of the turn.` },
  charge: { what: "The enemy prepares a big action.", when: `Only ${N("break")} can cancel it.` },
  break: { what: `Cancels the action of an enemy that is in ${N("charge")}.` },
  opening: { what: `Attacks that end just before an enemy acts deal ${pct(C.opening_mult)}% more damage.` },
  gap: { what: `Opens when you cancel, delay or overwhelm a big ${N("charge")}.`, when: `An enemy with a ${N("gap")} takes every attack as an ${N("opening")} and takes ${pct(C.gap.dmg_mult)}% more damage.` },
  weakness: { what: `Attacks of the ${N("weakness")} element deal ${pct(C.affinity_weak)}% more damage.`, when: `Attacks of a resisted element deal ${pct(C.affinity_resist)}% less.` },
  front: { what: `Takes the attacks enemies aim at the ${N("front")}.` },
  release: { what: `Once per battle, an awakened spirit transforms for ${C.release_duration} turns.` },
  downed: { what: "Its cards are sealed for the rest of the battle.", when: `Returns with ${C.downed_return_hp} HP after the battle.` },
};

const en = () => currentLocale() === "en";

/** 읽는 순간의 언어로 이름 · 풀이를 내주는 용어 */
function localizedTerm(def: TermDef): Term {
  const e = EN[def.id];
  return {
    id: def.id, group: def.group, icon: def.icon, mark: def.mark, inText: def.inText,
    get name() { return en() ? enTerm(def.id) : def.name; },
    get what() { return en() && e ? e.what : def.what; },
    get when() { return en() && e ? e.when : def.when; },
  };
}

export const TERMS: readonly Term[] = KO.map(localizedTerm);

/** 영어 풀이가 있는 용어 (검사용) */
export const EN_TERM_IDS: readonly string[] = Object.keys(EN);

export const GROUPS: readonly TermGroup[] = ["status", "card", "battle"];

const BY_ICON = new Map(TERMS.filter((t) => t.icon).map((t) => [t.icon!, t]));

/** 기호 → 용어. 사전에 없는 기호는 풀이를 띄우지 않아요 */
export const termOfIcon = (icon: string): Term | undefined => BY_ICON.get(icon);

/** 이름 → 용어 (효과문의 밑줄 용어). 읽는 순간의 언어 이름으로 찾아요 */
export const termOfName = (name: string): Term | undefined => TERMS.find((t) => t.name === name);

/** 효과문에서 밑줄로 표시할 용어 이름 (읽는 순간의 언어) */
export const textTerms = (): readonly string[] => TERMS.filter((t) => t.inText).map((t) => t.name);

/** 풀이 전체: 한두 문장을 한 칸 띄워 이어요 */
export const termBody = (t: Term): string => (t.when ? `${t.what} ${t.when}` : t.what);
