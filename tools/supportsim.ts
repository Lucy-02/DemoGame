// 지원 정령 실험 (2026-12-01): 불여우 · 도롱뇽 + 정령 하나 파티에서 능력치 · 시작 카드 · 적 세기 · 보상 버릇을 판 동안만 바꿔 재요.
// 사용: npx tsx tools/supportsim.ts <판 수> <정령 id> [smart|search] <모드…>
//   모드는 +로 묶어요: base · sigdmg:N(시작 정령 카드에 피해 N, 적 대상 카드만) · swap:카드id(시작 정령 카드 2장 중 1장을 이 카드로) · pow:N(파워) · sigcost:N · cost:N(그 정령 카드 비용 -N) · val:M(그 정령 카드 숫자 ×M) · chillth:a/b/c(냉기 문턱 잡몹/정예/보스) · freeze:ms(빙결 늦춤) · stats(카멜레온 능력치) · power(파워만) · claw(시작 정령 카드 → 할퀴기) · duoscale(셋 파티 적 세기를 둘과 같게) · rbranch · rany(보상 버릇)
import { C, CARDS, cardDef, spiritDef } from "../src/core/data";
import { simulateRun, type BotKind, type RewardMode } from "./runsim";

const SIG: Record<string, string> = { mist_cat: "mist_breath", star_spirit: "starlight", pearl_oyster: "embrace", prism_chameleon: "camouflage" };
const [n0, who, kind0, ...modes] = process.argv.slice(2);
const n = Number(n0), kind = (kind0 ?? "smart") as BotKind;
const party = ["fire_fox", "glass_salamander", who];

function withPatch<T>(mode: string, f: () => T): T {
  const undo: (() => void)[] = [];
  const set = (o: any, k: string, v: any) => { const old = o[k]; o[k] = v; undo.push(() => { o[k] = old; }); };
  for (const m of mode.split("+")) {
    if (m === "base") continue;
    if (m === "stats") set(spiritDef(who), "stats", { ...spiritDef("prism_chameleon").stats });
    if (m === "power") set(spiritDef(who), "stats", { ...spiritDef(who).stats, power: spiritDef("prism_chameleon").stats.power });
    if (m === "claw") { const d = cardDef(SIG[who]), c = cardDef("basic_claw"); for (const k of ["effects", "ms", "target", "cost"]) set(d, k, structuredClone((c as any)[k])); }
    const [k, v] = m.split(":");
    if (k === "sigdmg") { const d = cardDef(SIG[who]); set(d, "effects", [{ op: "damage", value: Number(v) }, ...d.effects]); if (d.target !== "enemy") set(d, "target", "enemy"); }
    if (k === "swap") { set(cardDef(SIG[who]), "start", 1); const d = cardDef(v) as any; set(d, "start", 1); set(d, "startOwner", who); }
    if (k === "chillth") { const [n, e, b] = v.split("/").map(Number); set(C, "chill_threshold", { normal: n, elite: e, boss: b }); }
    if (k === "freeze") set(C, "freeze_delay_ms", Number(v));
    if (k === "pow") set(spiritDef(who), "stats", { ...spiritDef(who).stats, power: Number(v) });
    if (k === "sigcost") set(cardDef(SIG[who]), "cost", Number(v));
    if (k === "cost") for (const c of CARDS) if (c.spirit === who || c.startOwner === who) set(c, "cost", Math.max(0, c.cost - Number(v)));
    if (k === "val") for (const c of CARDS) if ((c.spirit === who || c.startOwner === who)) for (const e of c.effects as any[]) for (const f of ["value", "hits"]) if (typeof e[f] === "number") set(e, f, Math.ceil(e[f] * Number(v)));
    if (m === "duoscale") set(C.party_scale as any, "3", { hp: 0.85, dmg: 0.85 });
  }
  try { return f(); } finally { for (const u of undo.reverse()) u(); }
}

for (const mode of modes) {
  const r = withPatch(mode, () => {
    let w = 0; const acts = [0, 0, 0, 0, 0];
    for (let i = 0; i < n; i++) { const reward: RewardMode | undefined = mode.includes("rbranch") ? "branch" : mode.includes("rany") ? "any" : undefined;
      const x = simulateRun(i, kind, party, false, {}, undefined, 5, false, reward ? { reward } : {}); if (x.won) w++; for (let a = 0; a < x.actsCleared; a++) acts[a]++; }
    return { w, acts };
  });
  console.log(`${who.padEnd(16)} ${kind} ${mode.padEnd(14)} 완주 ${(r.w / n * 100).toFixed(1)}%  막 통과 ${r.acts.map((a) => (a / n * 100).toFixed(0)).join(" · ")}`);
}
