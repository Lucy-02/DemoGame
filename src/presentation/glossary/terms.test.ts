import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TERMS, textTerms, termBody, termOfIcon } from "./terms";

const ICONS = new Set(JSON.parse(readFileSync("public/assets/ui/icons/index.json", "utf8")) as string[]);

describe("용어 사전", () => {
  it("id와 이름이 겹치지 않아요", () => {
    expect(new Set(TERMS.map((t) => t.id)).size).toBe(TERMS.length);
    expect(new Set(TERMS.map((t) => t.name)).size).toBe(TERMS.length);
  });

  it("기호는 정본 세트에 있고, 기호로 용어를 찾아요", () => {
    for (const t of TERMS) if (t.icon) expect(ICONS.has(t.icon), t.icon).toBe(true);
    expect(termOfIcon("kw-strength")?.name).toBe("기세");
    expect(termOfIcon("el-fire")).toBeUndefined();
  });

  it("풀이는 합니다체 완결문 한두 문장이에요 (TEXT_RULES 2절)", () => {
    for (const t of TERMS) {
      for (const s of [t.what, ...(t.when ? [t.when] : [])]) expect(s, t.name).toMatch(/니다\.$/);
      expect(termBody(t)).not.toMatch(/[이가을를은는]\(|당신|여러분/);
    }
  });

  it("영어로 바꾸면 모든 용어의 이름 · 풀이가 영어예요 (이름은 정하기 전이면 [id])", async () => {
    const { setLocale } = await import("../../core/data");
    const { EN_TERM_IDS } = await import("./terms");
    expect([...EN_TERM_IDS].sort()).toEqual(TERMS.map((t) => t.id).sort());
    setLocale("en");
    try {
      for (const t of TERMS) {
        for (const s of [t.name, t.what, ...(t.when ? [t.when] : [])]) expect(/[가-힣]/.test(s), `${t.id}: ${s}`).toBe(false);
        expect(termBody(t), t.id).toMatch(/\.$/);
      }
      const { richText } = await import("../run/fromCore");
      const burn = TERMS.find((t) => t.id === "burn")!.name;
      expect(richText(`Apply 3 ${burn}.`)).toContainEqual({ text: burn, term: true });
    } finally {
      setLocale("ko");
    }
    expect(TERMS.find((t) => t.id === "burn")!.name).toBe("화상");
  });

  it("효과문에서 밑줄을 긋는 용어는 그대로예요", () => {
    expect([...textTerms()].sort()).toEqual(["화상", "냉기", "취약", "약화", "도발", "반격", "소멸", "빙결", "브레이크", "방어도"].sort());
  });
});

describe("카드 곁쪽지의 용어 풀이 (0105 · 0161)", () => {
  it("밑줄 용어마다 사전 풀이가 한 번씩, 주인 줄 뒤에 붙어요", async () => {
    const { cardNoteContent } = await import("../card/cardTip");
    const blocks = cardNoteContent({
      text: [{ text: "화상", term: true }, { text: "을 " }, { text: "2", strong: true }, { text: " 부여합니다. " }, { text: "화상", term: true }, { text: "소멸", term: true }],
      owner: "불여우",
    });
    const roles = blocks.map((b) => (b.kind === "text" ? b.role : b.kind));
    expect(roles).toEqual(["meta", "term", "term"]);
    expect(blocks[1]).toMatchObject({ text: [{ text: "화상", strong: true }, { text: expect.stringContaining("피해를 입습니다.") }] });
  });
});
