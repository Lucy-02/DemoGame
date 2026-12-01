// 깨진 저장 스모크 (관문 1): 저장 폴더를 경우마다 망가뜨려 두고 실제 앱을 띄워요.
// 모두 메인 화면까지 뜨고, 못 읽은 파일은 `*.broken.json`으로 치워지고, 복구 내용(GameSession.recovery)과 오류 기록 한 줄이 남는지 봐요.
// 복구가 화면에 어떻게 보일지는 아직 안 정했어요(시안 따로). 여기서는 파일과 기록만 봐요. 패키지된 앱은 DEMOGAME_EXE로 (launch.ts).
import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { launch } from "./launch";

/** 지금 버전으로 실제 쓴 저장 (src/session/saves). 정원과 판이 서로 맞아요 */
const fixture = (name: string) => readFileSync(join(import.meta.dirname, "../../src/session/saves", `${name}.json`), "utf8");
const GARDEN = fixture("garden-v2");
const RUN = fixture("run-v2");
/** 판에 나간 정령(glass_salamander)이 없는 정원 */
const OTHER_GARDEN = JSON.stringify({ ...JSON.parse(GARDEN), spirits: [{ id: "fire_fox", personality: "sturdy" }], front: "fire_fox" });

type Recovery = { garden?: "backup" | "reset"; run?: "dropped" };
interface Case {
  name: string;
  /** saves/ 안에 미리 둘 파일 */
  files: Record<string, string>;
  recovery: Recovery;
  /** 켠 뒤 saves/에 남는 파일 (정렬) */
  after: string[];
  /** 켠 뒤 garden.json 내용: 직전 저장(bak) 그대로, 원래 정원 그대로, 새 정원 */
  garden: "bak" | "kept" | "fresh";
  /** 오류 기록에 남는 저장 줄 (없으면 기록 없음) */
  log?: RegExp;
}

const truncated = GARDEN.slice(0, 40);
const CASES: Case[] = [
  { name: "정원 잘림 · 직전 저장 있음", files: { "garden.json": truncated, "garden.bak.json": GARDEN, "run.json": RUN },
    recovery: { garden: "backup" }, after: ["garden.bak.json", "garden.broken.json", "garden.json", "run.json"], garden: "bak", log: /save 정원 저장을 못 읽었어요/ },
  { name: "정원 빈 파일 · 직전 저장 있음", files: { "garden.json": "", "garden.bak.json": GARDEN },
    recovery: { garden: "backup" }, after: ["garden.bak.json", "garden.broken.json", "garden.json"], garden: "bak", log: /save 정원 저장을 못 읽었어요/ },
  { name: "정원 쓰레기 JSON · 직전 저장 있음", files: { "garden.json": '{"spirits":"???","version":2}', "garden.bak.json": GARDEN },
    recovery: { garden: "backup" }, after: ["garden.bak.json", "garden.broken.json", "garden.json"], garden: "bak", log: /save 정원 저장을 못 읽었어요/ },
  { name: "정원 쓰레기 · 직전 저장 없음", files: { "garden.json": "\u0000\u0000ÿ쓰레기", "run.json": RUN },
    recovery: { garden: "reset", run: "dropped" }, after: ["garden.broken.json", "garden.json", "run.broken.json"], garden: "fresh", log: /save 판 저장을 못 읽었어요\. 정원과 맞지 않는 판이에요/ },
  { name: "판만 깨짐", files: { "garden.json": GARDEN, "run.json": RUN.slice(0, 200) },
    recovery: { run: "dropped" }, after: ["garden.json", "run.broken.json"], garden: "kept", log: /save 판 저장을 못 읽었어요/ },
  { name: "정원과 맞지 않는 판", files: { "garden.json": OTHER_GARDEN, "run.json": RUN },
    recovery: { run: "dropped" }, after: ["garden.json", "run.broken.json"], garden: "kept", log: /save 판 저장을 못 읽었어요\. 정원과 맞지 않는 판이에요/ },
  { name: "미래 버전 정원", files: { "garden.json": JSON.stringify({ ...JSON.parse(GARDEN), version: 99 }) },
    recovery: { garden: "reset" }, after: ["garden.broken.json", "garden.json"], garden: "fresh", log: /save 정원 저장을 못 읽었어요\. 정원 저장 형식이 달라요: 99/ },
  { name: "미래 버전 판", files: { "garden.json": GARDEN, "run.json": JSON.stringify({ ...JSON.parse(RUN), version: 99 }) },
    recovery: { run: "dropped" }, after: ["garden.json", "run.broken.json"], garden: "kept", log: /save 판 저장을 못 읽었어요\. 판 저장 형식이 달라요: 99/ },
  { name: "임시 파일만 남음 (첫 쓰기 중 꺼짐)", files: { "garden.json.tmp": GARDEN.slice(0, 60) },
    recovery: {}, after: ["garden.json"], garden: "fresh" },
  { name: "임시 파일 · 직전 저장만 남음 (치운 뒤 다시 쓰기 전에 꺼짐)", files: { "garden.json.tmp": GARDEN, "garden.bak.json": GARDEN, "garden.broken.json": truncated },
    recovery: { garden: "backup" }, after: ["garden.bak.json", "garden.broken.json", "garden.json"], garden: "bak", log: /save 정원 저장이 없어 직전 저장으로 되돌렸어요/ },
];

for (const c of CASES) {
  test(`깨진 저장: ${c.name} → 메인 화면까지 뜬다`, async () => {
    const userData = await mkdtemp(join(tmpdir(), "demogame-saves-"));
    const saves = join(userData, "saves");
    await mkdir(saves, { recursive: true });
    for (const [name, text] of Object.entries(c.files)) await writeFile(join(saves, name), text, "utf8");
    const { app } = await launch(userData);
    try {
      const page = await app.firstWindow();
      await page.waitForFunction(() => (window as { __screenReady?: string }).__screenReady === "home", undefined, { timeout: 30_000 });
      expect(await page.evaluate(() => (window as { __saveRecovery?: unknown }).__saveRecovery)).toEqual(c.recovery);

      // 다시 쓴 정원까지 기다려요 (쓰기는 줄을 서요)
      await expect.poll(async () => (await readdir(saves)).sort(), { timeout: 10_000 }).toEqual(c.after);
      const garden = JSON.parse(await readFile(join(saves, "garden.json"), "utf8"));
      if (c.garden === "bak") expect(garden).toEqual(JSON.parse(GARDEN));
      if (c.garden === "kept") expect(garden).toEqual(JSON.parse(c.files["garden.json"]));
      if (c.garden === "fresh") expect(garden.spirits).toHaveLength(1);

      // 못 읽은 파일은 그대로 치워 둬요
      for (const key of ["garden", "run"]) {
        if (c.after.includes(`${key}.broken.json`) && c.files[`${key}.json`] !== undefined) {
          expect(await readFile(join(saves, `${key}.broken.json`), "utf8")).toBe(c.files[`${key}.json`]);
        }
      }
      // 판을 이은 경우는 판 저장이 그대로예요
      if (c.after.includes("run.json")) expect(await readFile(join(saves, "run.json"), "utf8")).toBe(RUN);

      const log = () => readFile(join(userData, "logs", "error.log"), "utf8").catch(() => "");
      if (c.log) await expect.poll(log, { timeout: 5_000 }).toMatch(new RegExp(`v\\d+\\.\\d+\\.\\d+(-demo)? ${c.log.source}`));
      else expect(await log()).not.toMatch(/ save /);
    } finally {
      await app.close();
    }
  });
}
