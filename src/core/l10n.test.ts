import { afterEach, describe, expect, it } from "vitest";
import { CARDS, EQUIPMENT, cardDef, setLocale } from "./data";
import { DEFAULT_LOCALE, cardText, enTerm } from "./l10n";
import { EQUIP_PASSIVE_TEXT, describeCard, describeEquipTier, describeSignatureSwap, setCardTextWriter } from "./text";
import { EN_PASSIVE_IDS, writeCardEn } from "./textEn";

const HANGUL = /[가-힣]/;

describe("언어별 문구", () => {
  afterEach(() => setLocale(DEFAULT_LOCALE));

  it("언어를 바꾸면 카드 이름이 그 언어로 바뀌어요", () => {
    expect(cardDef("fire_claw").name).toBe("불꽃 발톱");
    setLocale("en");
    expect(cardDef("fire_claw").name).toBe("Flame Claw");
    expect(CARDS.every((c) => c.name.length > 0)).toBe(true);
  });

  it("다른 언어는 효과 종류와 보정된 수치를 받아 자기 틀로 효과문을 써요", () => {
    const def = cardDef("fire_claw");
    const ko = describeCard(def, null);
    setCardTextWriter("en", (d, n) => d.effects.map((op) => `${op.op}:${"value" in op && typeof op.value === "number" ? n.main(op.value) : ""}`).join(" "));
    setLocale("en");
    expect(describeCard(def, null)).toMatch(/^damage:\d+/);
    setLocale(DEFAULT_LOCALE);
    expect(describeCard(def, null)).toBe(ko);
    setCardTextWriter("en", undefined);
    setLocale("en");
    expect(describeCard(def, null)).toBe(ko);
    setCardTextWriter("en", writeCardEn);
  });

  it("영어 효과문: 모든 카드가 영어 틀로 써지고 한글이 남지 않아요", () => {
    setLocale("en");
    for (const c of CARDS) {
      const text = describeCard(c, null);
      expect(text, c.id).toMatch(/\.$/);
      expect(HANGUL.test(text), `${c.id}: ${text}`).toBe(false);
    }
    expect(describeCard(cardDef("double_strike"), null)).toBe("Deal 5 damage twice.");
    expect(describeCard(cardDef("fire_storm"), null)).toBe(`Deal 8 damage to all enemies. Apply 5 ${enTerm("burn")} to all enemies.`);
  });

  it("영어 효과문은 시전 정령 능력치를 한국어와 똑같이 반영해요", () => {
    const st = { power: 15, guard: 10, focus: 10 };
    const def = cardDef("fire_claw");
    const ko = describeCard(def, st).match(/\d+/)?.[0];
    setLocale("en");
    expect(describeCard(def, st).match(/\d+/)?.[0]).toBe(ko);
  });

  it("영어 장비 효과문: 모든 장비 효과에 영어 문장이 있어요", () => {
    expect([...EN_PASSIVE_IDS].sort()).toEqual(Object.keys(EQUIP_PASSIVE_TEXT).sort());
    setLocale("en");
    for (const e of EQUIPMENT)
      for (const tier of [...e.tiers, ...(e.downside ? [e.downside] : [])])
        for (const line of describeEquipTier(tier)) expect(HANGUL.test(line), `${e.id}: ${line}`).toBe(false);
    expect(describeSignatureSwap("fire_claw", "fire_storm")).toBe(`${cardDef("fire_claw").name} becomes ${cardDef("fire_storm").name}.`);
  });

  it("정하지 않은 영어 용어 이름은 [id] 자리로 보이고, 없는 용어는 오류예요", () => {
    expect(enTerm("burn")).toMatch(/^\[burn\]$|^[A-Z]/);
    expect(() => enTerm("no_such_term")).toThrow();
  });

  it("없는 id는 오류예요", () => {
    expect(() => cardText("no_such_card")).toThrow();
  });
});
