// 상수 하나의 민감도: constants.json 값을 이 프로세스 안에서만 바꿔 다섯 막 완주율을 재요 (데이터 · 코어는 그대로)
// 사용: pnpm exec tsx tools/knobSweep.ts <상수> <값,값,…> <파티 a,b,c> [판 수 400] [막 5] [smart|search]
//   예: pnpm exec tsx tools/knobSweep.ts opening_mult 1,1.25,1.5 fire_fox,glass_salamander,mist_cat 3000
//   ready_mult를 바꾸면 ready_mult_small도 같은 차이로 따라가요. 허점타 비율은 smart만 뜻이 있어요(search는 미리 굴려 보는 전투의 타격까지 세요)
import { Battle } from "../src/core/battle";
import { C } from "../src/core/data";
import { simulateRun, wilson } from "./runsim";

const [knob, valuesArg, partyArg, nArg, actsArg, botArg] = process.argv.slice(2);
const values = valuesArg.split(",").map(Number);
const party = partyArg.split(",");
const n = Number(nArg ?? 400), acts = Number(actsArg ?? 5);
const bot = (botArg ?? "smart") as "smart" | "search";
let opening = 0, dmgEv = 0;
const emit = (Battle.prototype as unknown as { emit: (ev: unknown) => void }).emit;
(Battle.prototype as unknown as { emit: (ev: unknown) => void }).emit = function (this: Battle, ev: unknown) {
  const d = ev as { k: string; ref?: { side: string }; opening?: boolean };
  if (d.k === "damage" && d.ref?.side === "e") { dmgEv++; if (d.opening) opening++; }
  return emit.call(this, ev);
};
const K = C as unknown as Record<string, number>;
const gap = C.ready_mult - C.ready_mult_small;
for (const v of values) {
  K[knob] = v;
  if (knob === "ready_mult") K.ready_mult_small = Math.max(1, v - gap);
  opening = 0; dmgEv = 0;
  let won = 0, actsSum = 0, battles = 0;
  for (let s = 1; s <= n; s++) {
    const r = simulateRun(s, bot, party, false, {}, undefined, acts);
    if (r.won) won++;
    actsSum += r.actsCleared;
    battles += r.battles;
  }
  const [lo, hi] = wilson(won, n);
  console.log(`${knob}=${v} ${knob === "ready_mult" ? `(small ${K.ready_mult_small}) ` : ""}party=${party.join("+")} bot=${bot} n=${n} 완주 ${(100 * won / n).toFixed(1)}% [${(100 * lo).toFixed(0)}~${(100 * hi).toFixed(0)}] 평균 막 ${(actsSum / n).toFixed(2)} ${bot === "smart" ? `허점타 비율 ${(100 * opening / Math.max(1, dmgEv)).toFixed(1)}% (전투당 ${(opening / Math.max(1, battles)).toFixed(2)}회)` : ""}`);
}
