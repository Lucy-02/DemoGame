import { afterEach, describe, expect, it } from "vitest";
import { setLocale } from "../core/data";
import { DEFAULT_LOCALE, LOCALE_IDS, enTermIds } from "../core/l10n";
import { COPY as BATTLE } from "./battle/copy";
import { COPY as DEMO_END } from "./demoEnd/copy";
import { COPY as SHOP } from "./shop/copy";
import { COPY_TABLES, localized, missingKeys } from "./l10n";
// 모든 화면 문구 표를 불러 등록해요
const tables = import.meta.glob("./**/copy.ts", { eager: true });

const HANGUL = /[가-힣]/;
/** 한글이 든 기본 언어 칸만 번역이 필요해요 ("/" · "Esc" · `Lv ${n}`처럼 언어와 상관없는 칸은 빼요) */
function needsText(ko: object, path: string): boolean {
  const v = path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], ko);
  return HANGUL.test(typeof v === "function" ? v.toString() : String(v));
}

describe("화면 문구 언어", () => {
  afterEach(() => setLocale(DEFAULT_LOCALE));

  it("읽는 순간의 언어로 고르고, 없는 칸은 기본 언어로 보여요", () => {
    const copy = localized("test", { a: "가", nest: { b: "나", c: "다" }, f: (n: number) => `${n}개` }, { en: { nest: { b: "B" }, f: (n: number) => `${n} pcs` } });
    expect(copy.nest.b).toBe("나");
    setLocale("en");
    expect(copy.a).toBe("가");
    expect(copy.nest.b).toBe("B");
    expect(copy.nest.c).toBe("다");
    expect(copy.f(2)).toBe("2 pcs");
    expect(Object.entries(copy.nest)).toEqual([["b", "B"], ["c", "다"]]);
    COPY_TABLES.pop();
  });

  it("부르는 쪽은 그대로예요: 같은 COPY가 언어를 따라가요", () => {
    expect(BATTLE.endTurn).toBe("턴 종료");
    setLocale("en");
    expect(BATTLE.endTurn).toBe("End Turn");
    expect(BATTLE.pick.fall(2)).toMatch(/^Pick 2 /);
  });

  it("다른 화면의 문구를 빌려 쓰는 칸도 언어를 따라가요", () => {
    setLocale("en");
    expect(SHOP.leave).toBe("Leave");
    expect(DEMO_END.slots).toEqual(["[Wishlist]", "[Feedback]"]);
  });

  it("모든 화면 문구 표에 다른 언어 칸이 다 있어요 (새 문구를 더하면 영어 칸도 더해요)", () => {
    expect(Object.keys(tables).length).toBeGreaterThan(10);
    for (const locale of LOCALE_IDS.filter((l) => l !== DEFAULT_LOCALE)) {
      const missing = COPY_TABLES.flatMap((t) => missingKeys(t.ko, t.others[locale]).filter((p) => needsText(t.ko, p)).map((p) => `${locale} ${t.name}.${p}`));
      expect(missing).toEqual([]);
    }
  });

  it("영어 칸에 한글이 남지 않아요", () => {
    setLocale("en");
    const leaks: string[] = [];
    const walk = (o: object, path: string) => {
      for (const [k, v] of Object.entries(o)) {
        if (typeof v === "string" && HANGUL.test(v)) leaks.push(`${path}.${k}`);
        else if (typeof v === "function" && v.length <= 1 && HANGUL.test(String(v(2)))) leaks.push(`${path}.${k}`);
        else if (typeof v === "object" && v && !Array.isArray(v)) walk(v, `${path}.${k}`);
      }
    };
    for (const t of COPY_TABLES) if (t.others.en) walk(t.others.en, t.name);
    expect(leaks).toEqual([]);
  });

  it("정하지 않은 영어 용어 이름은 [id] 자리로 보여요", () => {
    expect(enTermIds()).toContain("burn");
    setLocale("en");
    expect(BATTLE.pick.confirmHold).toMatch(/^\[hold\]$|^[A-Z]/);
  });
});
