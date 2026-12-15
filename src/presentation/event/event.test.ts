// 이벤트: 선택지 판(얼굴 a→b · 기호 칩 · 효과문) · 덱 고르기 줄 · 문구 규칙 (Phaser 없이)
import { describe, expect, it } from "vitest";
import { EVENTS } from "../../core/data";
import type { DeckPickOutcome } from "../../core/types";
import { PICK_CONFIRM } from "./copy";
import { eventSession } from "./fixtures";
import { eventChoices, eventLanes, eventPickRows } from "./fromSession";

const choicesOf = (id: string) => {
  const s = eventSession(id);
  return { s, items: eventChoices(s, eventLanes(s)) };
};
const optionIndex = (pred: (types: string[]) => boolean) => {
  for (const e of EVENTS) {
    const i = e.options.findIndex((o) => pred(o.outcome.map((x) => x.type)));
    if (i >= 0) return { id: e.id, i };
  }
  throw new Error("그런 선택지가 없어요");
};

describe("이벤트 선택지 판", () => {
  it("선택지마다 판 하나, 이름은 선택지 이름 그대로예요", () => {
    for (const e of EVENTS) {
      const { items } = choicesOf(e.id);
      expect(items.map((c) => c.label)).toEqual(e.options.map((o) => o.label));
    }
  });

  it("효과문은 합니다체 완결문이고 괄호 조사가 없어요 (TEXT_RULES 1절)", () => {
    for (const e of EVENTS) for (const o of e.options) {
      expect(o.desc).toMatch(/니다\.$/);
      expect(o.desc).not.toMatch(/[이가을를은는과와]\([이가을를은는과와]\)|\((이|가|을|를|은|는|과|와)\)/);
      expect(o.desc).not.toMatch(/당신|여러분/);
    }
  });

  it("선택지 이름에 해요체 · 괄호 조사가 없어요 (7절)", () => {
    for (const e of EVENTS) for (const o of e.options) expect(o.label).not.toMatch(/요[.?]?$|\(.\)/);
  });

  it("칩 · 얼굴로 못 보이는 효과가 있을 때만 효과문을 그대로 보여요", () => {
    const shown = ["gold", "cardReward", "removeCard", "upgradeCard", "duplicateCard", "healPct", "damageAll", "damageFront", "maxHpAll"];
    for (const e of EVENTS) {
      const { items } = choicesOf(e.id);
      items.forEach((c, i) => {
        const o = e.options[i];
        const hidden = o.outcome.some((x) => !shown.includes(x.type));
        if (c.note) expect(c.note).toBe(o.desc);
        if (hidden) expect(c.note).toBe(o.desc);
        else if (c.fx.length || c.faces?.length) expect(c.note).toBeUndefined();
      });
    }
  });

  it("결과가 빈 선택지는 칩도 효과문도 없어요 (판이 `변화 없음`을 보여요)", () => {
    const { id, i } = optionIndex((t) => t.length === 0);
    const c = choicesOf(id).items[i];
    expect([c.fx, c.faces, c.note]).toEqual([[], [], undefined]);
  });

  it("최대 HP가 느는 선택지는 정령마다 최대 HP 칩 하나예요", () => {
    const { id, i } = optionIndex((t) => t.includes("maxHpAll"));
    const { s, items } = choicesOf(id);
    const faces = items[i].faces!;
    expect(faces.length).toBe(s.run.spirits.length);
    for (const f of faces) {
      expect(f.max).toBe(true);
      expect(f.to).toBeGreaterThan(f.from);
    }
  });

  it("모두 피해를 입는 선택지는 정령마다 HP가 줄어드는 얼굴이 붙어요", () => {
    const { id, i } = optionIndex((t) => t.includes("damageAll"));
    const { s, items } = choicesOf(id);
    const faces = items[i].faces!;
    expect(faces.length).toBe(s.run.spirits.length);
    for (const f of faces) expect(f.to).toBeLessThan(f.from);
  });

  it("회복은 덜 찬 정령만 얼굴이 붙고, 최대 HP를 넘지 않아요", () => {
    const { id, i } = optionIndex((t) => t.length === 1 && t[0] === "healPct");
    const s = eventSession(id);
    const lanes = eventLanes(s);
    const items = eventChoices(s, lanes);
    for (const f of items[i].faces!) {
      const l = lanes.find((x) => x.face === f.face)!;
      expect(f.from).toBe(l.hp);
      expect(f.to).toBeLessThanOrEqual(l.maxHp);
      expect(f.to).toBeGreaterThan(f.from);
    }
    expect(items[i].faces!.length).toBe(lanes.filter((l) => l.hp < l.maxHp).length);
  });

  it("강화할 카드가 하나도 없으면 강화 선택지는 고를 수 없어요", () => {
    const { id, i } = optionIndex((t) => t.includes("upgradeCard"));
    const s = eventSession(id);
    expect(eventChoices(s, eventLanes(s))[i].enabled).toBe(true);
    for (const c of [...s.run.deck]) if (s.run.canUpgrade(c.uid)) s.run.upgradeCard(c.uid);
    expect(eventChoices(s, eventLanes(s))[i].enabled).toBe(false);
  });
});

describe("이벤트 덱 고르기 줄", () => {
  const s = eventSession(EVENTS[0].id);
  const rows = (m: DeckPickOutcome) => eventPickRows(s, m);

  it("정령마다 그 정령의 카드가 한 줄이에요", () => {
    const r = rows("removeCard");
    expect(Object.keys(r)).toEqual(s.run.spirits.map((x) => x.id));
    expect(Object.values(r).flat().length).toBe(s.run.deck.length);
  });

  it("빼기는 옆에 끼는 카드가 없고, 복제는 같은 카드가, 강화는 강화할 수 있는 카드에만 강화한 모습이 껴요", () => {
    expect(Object.values(rows("removeCard")).flat().every((c) => !c.after)).toBe(true);
    for (const c of Object.values(rows("duplicateCard")).flat()) expect(c.after).toEqual(c.card);
    const ok = new Set(s.candidates("upgradeCard"));
    for (const c of Object.values(rows("upgradeCard")).flat()) {
      expect(!!c.after).toBe(ok.has(c.uid));
      if (c.after) expect(c.after.upgraded).toBe(true);
    }
  });

  it("오른쪽 얇은 줄은 정령마다 덱 장수를 들어요", () => {
    expect(eventLanes(s).map((l) => l.deck)).toEqual(s.run.spirits.map((x) => s.run.deck.filter((c) => c.owner === x.id).length));
  });

  it("고른 카드를 확인하는 버튼은 행동 이름이에요 (`확인` 금지)", () => {
    expect(Object.values(PICK_CONFIRM)).toEqual(["빼기", "강화", "복제"]);
  });

  it("칩 · 얼굴로 못 보이는 결과가 섞이면 효과문을 함께 보여요 (공명 + 피해)", () => {
    const s = eventSession("ev_resonance");
    s.run.spirit(s.run.frontId).equipment.push({ id: "bone_sword", resonance: 1 });
    const items = eventChoices(s, eventLanes(s));
    expect(items[0].faces?.length ?? 0).toBeGreaterThan(0);
    expect(items[0].note).toBe(s.event.options[0].desc);
    expect(items[1].note).toBeUndefined();
  });
});

