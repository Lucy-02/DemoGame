// 화면 점검 (P3, 관문 6 "빈 상자 없이"): 화면 봇으로 데모 판을 돌며 장면이 처음 뜰 때마다 찍고,
// 없는 텍스처 · 빈 상자 · X 상자 · 글자 넘침을 세어 접촉 시트(PNG) 한 장과 목록(md)을 남겨요.
// 없는 텍스처(`__MISSING`)만 실패, 나머지는 보고만. 화면은 고치지 않아요.
// `pnpm audit:screens` (약 10~15분). 결과 폴더는 SCREEN_AUDIT_OUT, 없으면 test-results 아래.
// 봇이 열지 않는 창(메뉴 · 설정 · 용어 모음 · 덱)과, 판을 못 이겨 못 본 데모 끝은 견본 화면(?screen=)으로 찍어요.
import { expect, test, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Finding, Kind, Scanned } from "../../tools/screenAudit";

interface Tick { scene?: string; did?: string; wait?: string; runs: number; wins: number; act?: number; endedAct?: number; held?: string }
interface Shot { name: string; png: Buffer; findings: Finding[]; scanned: Scanned; note?: string }

const SEED = 7;
/** 이만큼 판을 끝낸 뒤 정령을 키운 채로 다시 켜요 (fullRun과 같은 길) */
const GROW_AFTER = 1;
/** 데모 끝을 못 봐도 이만큼 판을 돌면 멈춰요 */
const MAX_RUNS = 6;
/** 이만큼 지나면 판 도중이라도 찍은 데까지로 마쳐요 */
const BUDGET_MS = 20 * 60_000;
const STUCK_MS = 20_000;
/** 찍기 전에 등장 모션이 끝나길 기다리는 시간 */
const SETTLE_MS = 700;
/** 봇이 열지 않는 창 */
const FIXTURES = ["menu", "settings", "glossary", "deck"];
/** 봇이 못 거치면 견본 화면으로 대신 찍는 장면 (판 흐름의 장면 키 = 견본 이름) */
const FALLBACK = ["home", "depart", "map", "battle", "result", "shop", "event", "rest", "spirits", "runEnd", "demoEnd", "join"];
const KINDS: Kind[] = ["missing", "empty", "xbox", "overflow", "offscreen", "overlap", "todo"];
const KIND_NAME: Record<Kind, string> = {
  missing: "없는 텍스처", empty: "빈 상자", xbox: "X 상자", overflow: "글자 넘침(줄바꿈 폭)", offscreen: "글자 넘침(화면 밖)", overlap: "글자 겹침", todo: "TODO 글자",
};
/** 접촉 시트 표시 색 (점검 도구 전용, 게임 색 아님) */
const KIND_COLOR: Record<Kind, string> = {
  missing: "#ff2d2d", empty: "#e040fb", xbox: "#ff9800", overflow: "#2979ff", offscreen: "#00b0ff", overlap: "#00e5a0", todo: "#ffd600",
};

test.setTimeout(30 * 60_000);

test("화면 점검: 장면마다 찍어 없는 텍스처 · 빈 상자 · X 상자 · 글자 넘침을 세요 @audit", async ({ browser }) => {
  const out = process.env.SCREEN_AUDIT_OUT || test.info().outputPath("screen-audit");
  mkdirSync(join(out, "scenes"), { recursive: true });
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
  const errors: string[] = [];
  const warnings: string[] = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    // 못 불러온 파일은 주소를 붙여요
    if (m.type() === "error") errors.push(`console: ${m.text()}${m.text().startsWith("Failed to load resource") ? ` ${m.location().url}` : ""}`);
    // Phaser는 없는 프레임 · 텍스처를 경고로 알려요
    if (m.type() === "warning" && /texture|frame/i.test(m.text())) warnings.push(m.text());
  });
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(`${r.status()}: ${r.url()}`);
  });

  const shots = new Map<string, Shot>();
  const shoot = async (name: string, note?: string) => {
    await page.waitForTimeout(SETTLE_MS);
    const { findings, scanned } = await page.evaluate(() => (window as unknown as { __audit: () => { findings: Finding[]; scanned: Scanned } }).__audit());
    const png = await page.locator("#game canvas").screenshot();
    // 같은 이름은 나중 것으로 바꿔요(손이 더 찬 전투). 차례는 처음 찍은 자리 그대로
    shots.set(name, { name, png, findings, scanned, note });
  };

  /** 찍은 이름과 전투 최댓값: 다시 켜도(?grown) 이어 가요 */
  let memo: { seen: string[]; best: { hand: number; three: number } } = { seen: [], best: { hand: 0, three: -1 } };
  const boot = async (waitAtHome: number) => {
    await expect(page.locator("#game canvas")).toBeVisible({ timeout: 30_000 });
    await page.waitForFunction(() => "game" in window && "session" in window);
    await page.evaluate(async ({ waitAtHome, memo }) => {
      const bot = await import(/* @vite-ignore */ "/tools/screenBot.ts" as string);
      const { audit } = await import(/* @vite-ignore */ "/tools/screenAudit.ts" as string);
      bot.setWaitAtHome(waitAtHome);
      // 찍을 장면의 이름. 같은 장면은 처음 한 번만, 전투는 막마다 · 적 셋 · 손이 가장 찬 때
      const seen = new Set<string>(memo.seen);
      const best = memo.best;
      Object.assign(window, { __memo: () => ({ seen: [...seen], best }) });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const loose = window as any;
      bot.setHold(({ scene, did }: { scene: string; did: string }) => {
        const d = did.replace(/ \(다시\)$/, "");
        if (d.startsWith("턴 ") || d === "재생 건너뛰기" || d === "판 결과 넘기기" || (d.startsWith("지도 ") && !d.startsWith("지도 보임"))) return undefined;
        const act = loose.session.run?.run.act ?? 1;
        const names: string[] = [];
        if (scene === "battle" && d === "카드 놓기") {
          const b = loose.game.scene.getScene("battle").session.battle;
          const hand: number = b.hand.length;
          const foes: number = b.aliveEnemies().length;
          if (!seen.has(`battle-${act}막`)) names.push(`battle-${act}막`);
          if (foes >= 3 && hand > best.three) { best.three = hand; names.push("battle-적셋"); }
          if (hand > best.hand) { best.hand = hand; names.push("battle-손최대"); }
        } else {
          const name = d.startsWith("지도 보임") ? `map-${act}막` : `${scene}-${d}`;
          if (!seen.has(name)) names.push(name);
        }
        names.forEach((n) => seen.add(n));
        return names.length ? names.join(",") : undefined;
      });
      Object.assign(window, { __tick: bot.tick, __audit: audit });
    }, { waitAtHome, memo });
  };

  await page.goto(`/?demo&seed=${SEED}`);
  await boot(GROW_AFTER);
  let grown = false;
  let state: Tick = { runs: 0, wins: 0 };
  let reached = 0;
  let last = Date.now();
  let waitingFor: string | undefined;
  const began = Date.now();
  const trail: string[] = [];
  const done = () => [...shots.keys()].some((k) => k.startsWith("demoEnd")) || state.runs >= MAX_RUNS;
  while (!(reached >= 2 && state.scene === "home" && done()) && Date.now() - began < BUDGET_MS) {
    state = await page.evaluate(() => (window as unknown as { __tick: () => Tick }).__tick());
    if (state.held) {
      for (const name of state.held.split(",")) await shoot(name);
      last = Date.now();
      continue;
    }
    if (state.did || state.wait !== waitingFor) {
      last = Date.now();
      waitingFor = state.wait;
    }
    if (!grown && state.runs >= GROW_AFTER && state.scene === "home" && !state.did) {
      grown = true;
      await page.evaluate(() => (window as unknown as { session: { flush(): Promise<void> } }).session.flush());
      memo = await page.evaluate(() => (window as unknown as { __memo: () => typeof memo }).__memo());
      await page.goto(`/?demo&seed=${SEED}&grown`);
      await boot(Infinity);
      continue;
    }
    if (state.did) {
      trail.push(`${state.scene}:${state.did}`);
      reached = Math.max(reached, state.endedAct ?? 0);
    } else {
      if (Date.now() - last > STUCK_MS) throw new Error(`막혔어요 (${state.scene ?? "장면 없음"}, ${state.wait}) ${trail.slice(-12).join(" → ")}`);
      await page.waitForTimeout(15);
    }
  }
  const botMinutes = (Date.now() - began) / 60_000;

  // 봇이 못 연 창은 견본 화면으로
  const fixtures = [...FIXTURES, ...FALLBACK.filter((k) => ![...shots.keys()].some((n) => n.startsWith(`${k}-`)))];
  for (const screen of fixtures) {
    await page.goto(`/?demo&screen=${screen}`);
    await expect(page.locator("#game canvas")).toBeVisible({ timeout: 30_000 });
    // 불러오기(그림 · 글꼴)가 끝나 장면이 돌기 시작할 때까지
    await page.waitForFunction(() => "game" in window && (window as unknown as { game: { scene: { getScenes(active: boolean): unknown[] } } }).game.scene.getScenes(true).length > 0, undefined, { timeout: 30_000 });
    await page.evaluate(async () => {
      const { audit } = await import(/* @vite-ignore */ "/tools/screenAudit.ts" as string);
      Object.assign(window, { __audit: audit });
    });
    // 견본 화면은 불러오기 · 등장이 끝날 때까지 조금 더 기다려요
    await page.waitForTimeout(1500);
    await shoot(`견본-${screen}`, "견본 화면(?screen=)");
  }

  const list = [...shots.values()];
  await writeSheet(page, list, out);
  writeFileSync(join(out, "README.md"), report(list, { botMinutes, runs: state.runs, reached, errors, warnings }));
  console.log(`화면 점검: ${list.length}장, ${KINDS.map((k) => `${KIND_NAME[k]} ${count(list, k)}`).join(" · ")} → ${out}`);
  await page.context().close();
  const missing = list.flatMap((s) => s.findings.filter((f) => f.kind === "missing").map((f) => `${s.name}: ${f.label}`));
  expect(missing, "없는 텍스처").toEqual([]);
});

const count = (list: Shot[], k: Kind) => list.reduce((a, s) => a + s.findings.filter((f) => f.kind === k).length, 0);
const file = (i: number, name: string) => `${String(i + 1).padStart(2, "0")}-${name.replace(/[\s/\\:]+/g, "_")}.png`;

/** 접촉 시트 한 장과, 장면마다 표시를 얹은 원본 크기 그림을 브라우저 캔버스로 그려요 */
async function writeSheet(page: Page, list: Shot[], out: string) {
  await page.goto("about:blank");
  const data = list.map((s) => ({ name: s.name, note: s.note, src: `data:image/png;base64,${s.png.toString("base64")}`, findings: s.findings }));
  const pngs = await page.evaluate(async ({ data, KINDS, KIND_NAME, KIND_COLOR }) => {
    const W = 1280;
    const H = 800;
    const load = (src: string) => new Promise<HTMLImageElement>((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
    const mark = (ctx: CanvasRenderingContext2D, f: Finding, k: number, ox: number, oy: number) => {
      ctx.strokeStyle = KIND_COLOR[f.kind];
      ctx.lineWidth = f.kind === "missing" ? 3 : 2;
      ctx.strokeRect(ox + f.x * k, oy + f.y * k, Math.max(2, f.w * k), Math.max(2, f.h * k));
      if (f.kind === "missing" || f.kind === "empty") {
        ctx.fillStyle = `${KIND_COLOR[f.kind]}55`;
        ctx.fillRect(ox + f.x * k, oy + f.y * k, f.w * k, f.h * k);
      }
    };
    const images = await Promise.all(data.map((d) => load(d.src)));
    // 장면마다 원본 크기 + 표시
    const scenes = images.map((img, i) => {
      const c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(img, 0, 0, W, H);
      for (const f of data[i].findings) mark(ctx, f, 1, 0, 0);
      return c.toDataURL("image/png");
    });
    // 접촉 시트
    const COLS = 4;
    const TW = 400;
    const TH = 250;
    const LABEL = 40;
    const GAP = 12;
    const HEAD = 56;
    const rows = Math.ceil(images.length / COLS);
    const c = document.createElement("canvas");
    c.width = GAP + COLS * (TW + GAP);
    c.height = HEAD + rows * (TH + LABEL + GAP) + GAP;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#16161a";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.font = "15px sans-serif";
    let lx = GAP;
    for (const k of KINDS) {
      ctx.fillStyle = KIND_COLOR[k];
      ctx.fillRect(lx, 20, 14, 14);
      ctx.fillStyle = "#eee";
      const n = data.reduce((a, d) => a + d.findings.filter((f) => f.kind === k).length, 0);
      const t = `${KIND_NAME[k]} ${n}`;
      ctx.fillText(t, lx + 20, 32);
      lx += 20 + ctx.measureText(t).width + 22;
    }
    images.forEach((img, i) => {
      const x = GAP + (i % COLS) * (TW + GAP);
      const y = HEAD + Math.floor(i / COLS) * (TH + LABEL + GAP);
      ctx.drawImage(img, x, y, TW, TH);
      for (const f of data[i].findings) mark(ctx, f, TW / W, x, y);
      const bad = data[i].findings.some((f) => f.kind === "missing");
      ctx.fillStyle = bad ? "#5a1414" : "#26262c";
      ctx.fillRect(x, y + TH, TW, LABEL);
      ctx.fillStyle = "#fff";
      ctx.font = "bold 14px sans-serif";
      ctx.fillText(`${i + 1}. ${data[i].name}${data[i].note ? " (견본)" : ""}`, x + 8, y + TH + 17);
      ctx.font = "12px sans-serif";
      let cx = x + 8;
      for (const k of KINDS) {
        const n = data[i].findings.filter((f) => f.kind === k).length;
        if (!n) continue;
        ctx.fillStyle = KIND_COLOR[k];
        const t = `${KIND_NAME[k].replace(/\(.*\)/, "")} ${n}`;
        ctx.fillText(t, cx, y + TH + 34);
        cx += ctx.measureText(t).width + 10;
      }
    });
    return { sheet: c.toDataURL("image/png"), scenes };
  }, { data, KINDS, KIND_NAME, KIND_COLOR });
  const buf = (u: string) => Buffer.from(u.split(",")[1], "base64");
  writeFileSync(join(out, "contact-sheet.png"), buf(pngs.sheet));
  pngs.scenes.forEach((u, i) => writeFileSync(join(out, "scenes", file(i, list[i].name)), buf(u)));
}

/** 목록: 위는 종류별로 여러 장면에 걸친 것부터, 아래는 장면마다 */
function report(list: Shot[], run: { botMinutes: number; runs: number; reached: number; errors: string[]; warnings: string[] }): string {
  const lines: string[] = [];
  lines.push("# 데모 화면 점검", "");
  lines.push(`봇 ${run.botMinutes.toFixed(1)}분 · 판 ${run.runs}번 · 가장 멀리 ${run.reached}막 · 찍은 화면 ${list.length}장. 접촉 시트: \`contact-sheet.png\`, 장면별 표시 그림: \`scenes/\`.`, "");
  lines.push("없는 텍스처만 실패, 나머지는 보고만. 구운 캔버스 · 렌더 텍스처 안은 못 봐요.", "");
  lines.push(`| 종류 | 수 |`, `|---|---|`);
  for (const k of KINDS) lines.push(`| ${KIND_NAME[k]} | ${count(list, k)} |`);
  lines.push("");
  // 같은 종류 · 같은 이름(숫자 뺀)을 모아 몇 장면에 나오는지
  const groups = new Map<string, { kind: Kind; label: string; scenes: Set<string>; n: number }>();
  for (const s of list) {
    for (const f of s.findings) {
      const label = f.label;
      const key = `${f.kind}|${label}`;
      const g = groups.get(key) ?? { kind: f.kind, label, scenes: new Set<string>(), n: 0 };
      g.scenes.add(s.name);
      g.n++;
      groups.set(key, g);
    }
  }
  const order = (k: Kind) => KINDS.indexOf(k);
  const top = [...groups.values()].sort((a, b) => order(a.kind) - order(b.kind) || b.scenes.size - a.scenes.size || b.n - a.n);
  lines.push("## 모아 보기", "", "| 종류 | 무엇 | 장면 수 | 개수 | 장면 |", "|---|---|---|---|---|");
  for (const g of top) lines.push(`| ${KIND_NAME[g.kind]} | ${g.label.replace(/\|/g, "\\|")} | ${g.scenes.size} | ${g.n} | ${[...g.scenes].slice(0, 6).join(", ")}${g.scenes.size > 6 ? " …" : ""} |`);
  lines.push("", "## 장면마다", "");
  list.forEach((s, i) => {
    const counts = KINDS.map((k) => [k, s.findings.filter((f) => f.kind === k).length] as const).filter(([, n]) => n);
    const sc = s.scanned;
    lines.push(`### ${i + 1}. ${s.name}${s.note ? ` (${s.note})` : ""}`, "", `\`scenes/${file(i, s.name)}\` · ${counts.map(([k, n]) => `${KIND_NAME[k]} ${n}`).join(" · ") || "찾은 것 없음"} · 훑은 것: 장면 ${sc.scenes.join("+")}, 글자 ${sc.texts} · 그림 ${sc.images} · 그래픽 ${sc.graphics}`, "");
    for (const f of s.findings) lines.push(`- ${KIND_NAME[f.kind]} · ${f.label} · (${Math.round(f.x)}, ${Math.round(f.y)}) ${Math.round(f.w)}×${Math.round(f.h)}`);
    if (s.findings.length) lines.push("");
  });
  if (run.errors.length || run.warnings.length) {
    lines.push("## 콘솔", "");
    // 같은 말은 숫자 · 키를 빼고 한 줄로 모아요
    const said = new Map<string, { first: string; n: number }>();
    for (const e of [...run.errors, ...run.warnings]) {
      const line = e.split("\n")[0];
      const key = line.replace(/: \S+$/, "");
      const s = said.get(key) ?? { first: line, n: 0 };
      s.n++;
      said.set(key, s);
    }
    for (const { first, n } of said.values()) lines.push(`- ${first}${n > 1 ? ` (외 ${n - 1}건 같은 말)` : ""}`);
    lines.push("");
  }
  return lines.join("\n");
}
