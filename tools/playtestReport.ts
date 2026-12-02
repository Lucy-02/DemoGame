// 플레이테스트 판 기록 모아 읽기 (docs/release/PLAYTEST.md). 여러 사람의 runlog.json을 읽어 마크다운 표로 내요.
// 사용: pnpm playtest:report <폴더>   폴더 아래(하위 폴더 포함)의 runlog*.json을 사람 하나씩으로 읽어요. 사람 이름은 파일이 든 폴더 이름(맨 위면 파일 이름).
// 옛 기록(v1: 막 · 층 · 결과뿐)도 읽어요. 없는 칸은 –로 보여요.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import { readRunLog, type RunLogEntry } from "../src/session/playtest";

export interface PlayerLog {
  person: string;
  runs: RunLogEntry[];
}

const DASH = "–";
const END_NAME: Record<RunLogEntry["end"], string> = { victory: "완주", defeat: "패배", abandon: "포기" };

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : undefined);
const fmtTime = (ms: number | undefined) => {
  if (ms === undefined) return DASH;
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s}초` : `${Math.floor(s / 60)}분 ${String(s % 60).padStart(2, "0")}초`;
};
const fmtNum = (x: number | undefined, digits = 1) => (x === undefined ? DASH : Number.isInteger(x) ? String(x) : x.toFixed(digits));
const fmtPct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}% (${n}/${d})` : DASH);
const where = (e: RunLogEntry) => `${e.act}막 · ${e.floor}층`;
const table = (head: string[], rows: string[][]) =>
  [`| ${head.join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
/** v2 줄의 한 칸 (v1 줄은 빼요) */
const v2 = <T>(runs: RunLogEntry[], f: (e: RunLogEntry) => T | undefined): T[] => runs.flatMap((e) => (e.v === 2 ? [f(e)] : [])).filter((x): x is T => x !== undefined);

/** 판 기록들을 마크다운 보고서로 */
export function buildReport(players: PlayerLog[]): string {
  const people = players.filter((p) => p.runs.length);
  const runs = people.flatMap((p) => p.runs);
  const out: string[] = ["# 플레이테스트 판 기록", ""];
  if (!runs.length) return [...out, "기록 없음", ""].join("\n");

  const again = people.filter((p) => p.runs.length > 1).length;
  const battles = v2(runs, (e) => e.battles).flat();
  const oldRuns = runs.filter((e) => e.v !== 2).length;
  out.push("## 요약", "");
  out.push(table(["사람", "판", "다시 떠남", "평균 판 시간", "첫 판 첫 카드까지", "전투당 턴", "판당 순서 바꿈", "판당 호버 풀이"], [[
    String(people.length),
    String(runs.length),
    fmtPct(again, people.length),
    fmtTime(avg(v2(runs, (e) => e.ms))),
    fmtTime(avg(v2(people.map((p) => p.runs[0]), (e) => e.firstCardMs))),
    fmtNum(avg(battles.map((b) => b.turns))),
    fmtNum(avg(v2(runs, (e) => e.battles && sum(e.battles.map((b) => b.reorders))))),
    fmtNum(avg(v2(runs, (e) => e.hovers))),
  ]]));
  if (oldRuns) out.push("", `옛 기록(v1) ${oldRuns}판: 시간 · 전투 · 순서 바꿈 · 호버 칸에서 빠짐`);

  out.push("", "## 사람별", "");
  out.push(table(["사람", "판", "첫 판 끝", "첫 판 시간", "첫 카드까지", "순서 바꿈", "호버 풀이", "끝난 곳 (순서대로)"], people.map((p) => {
    const first = p.runs[0];
    const isV2 = first.v === 2;
    return [
      p.person,
      String(p.runs.length),
      `${where(first)} ${END_NAME[first.end]}`,
      isV2 ? fmtTime(first.ms) + (first.resumed ? " (이어함)" : "") : DASH,
      isV2 ? fmtTime(first.firstCardMs) : DASH,
      isV2 && first.battles ? String(sum(first.battles.map((b) => b.reorders))) : DASH,
      isV2 ? fmtNum(first.hovers) : DASH,
      p.runs.map((e) => `${where(e)} ${END_NAME[e.end]}`).join(", "),
    ];
  })));

  out.push("", "## 막 · 층별 끝", "");
  const spots = new Map<string, { act: number; floor: number; n: Record<RunLogEntry["end"], number> }>();
  for (const e of runs) {
    const k = where(e);
    const s = spots.get(k) ?? { act: e.act, floor: e.floor, n: { victory: 0, defeat: 0, abandon: 0 } };
    s.n[e.end]++;
    spots.set(k, s);
  }
  const spotRows = [...spots.entries()].sort(([, a], [, b]) => a.act - b.act || a.floor - b.floor)
    .map(([k, s]) => [k, String(s.n.victory), String(s.n.defeat), String(s.n.abandon), String(s.n.victory + s.n.defeat + s.n.abandon)]);
  out.push(table(["막 · 층", "완주", "패배", "포기", "합"], spotRows));

  if (battles.length) {
    out.push("", "## 적 편성별 전투", "");
    const foes = new Map<string, { n: number; lost: number; turns: number[]; reorders: number }>();
    for (const b of battles) {
      const k = b.enemies.join(" + ") || DASH;
      const f = foes.get(k) ?? { n: 0, lost: 0, turns: [], reorders: 0 };
      f.n++;
      if (!b.won) f.lost++;
      f.turns.push(b.turns);
      f.reorders += b.reorders;
      foes.set(k, f);
    }
    const foeRows = [...foes.entries()].sort(([ka, a], [kb, b]) => b.n - a.n || ka.localeCompare(kb))
      .map(([k, f]) => [k, String(f.n), String(f.lost), fmtNum(avg(f.turns)), String(f.reorders)]);
    out.push(table(["적", "전투", "패배", "평균 턴", "순서 바꿈"], foeRows));
  }
  return [...out, ""].join("\n");
}

/** 폴더 아래의 runlog*.json을 모두 찾아요 */
export function findLogs(dir: string): string[] {
  const found: string[] = [];
  const walk = (d: string) => {
    for (const name of readdirSync(d).sort()) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (/^runlog.*\.json$/i.test(name)) found.push(p);
    }
  };
  walk(dir);
  return found;
}

/** 폴더의 기록을 사람별로 읽어요 */
export function readPlayers(dir: string): PlayerLog[] {
  return findLogs(dir).map((file) => {
    const rel = relative(dir, dirname(file));
    return { person: rel ? rel.split(/[\\/]/).join("/") : basename(file, ".json"), runs: readRunLog(readFileSync(file, "utf8")) };
  });
}

if (process.argv[1]?.endsWith("playtestReport.ts")) {
  const dir = process.argv[2];
  if (!dir) {
    console.error("사용: pnpm playtest:report <폴더>");
    process.exit(1);
  }
  process.stdout.write(buildReport(readPlayers(dir)));
}
