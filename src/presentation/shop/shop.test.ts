// 상점: 가격 · 살 수 없음 상태 · 빼기 · 치료 · 창 선 (Phaser 없이)
import { describe, expect, it } from "vitest";
import { C } from "../../core/data";
import { maxHpOf } from "../../core/stats";
import { COPY } from "./copy";
import { shopSession } from "./fixtures";
import { shopVM } from "./fromShop";
import { BUTTONS, STOCK, WINDOW, colX, span } from "./layout";

const PRICE = C.shop.price as Record<string, number>;

describe("상점 VM", () => {
  it("진열은 규칙의 장수, 값은 희귀도 값이에요", () => {
    const s = shopSession("normal");
    const vm = shopVM(s);
    expect(vm.cards.length).toBe(C.shop.card_count);
    vm.cards.forEach((c, i) => expect(c?.price).toBe(PRICE[s.offers[i].card.rarity] ?? PRICE.common));
  });

  it("골드가 값보다 적은 카드만 살 수 없어요", () => {
    const vm = shopVM(shopSession("normal"));
    for (const c of vm.cards) expect(c!.affordable).toBe(vm.gold >= c!.price);
    // 고정 장면은 비싼 카드 하나를 못 사게 맞춰 뒀어요
    expect(vm.cards.some((c) => !c!.affordable)).toBe(true);
    expect(vm.cards.some((c) => c!.affordable)).toBe(true);
  });

  it("빈손이면 카드 · 빼기 · 치료 모두 못 하고, 빼기 · 치료 값이 붉어요", () => {
    const vm = shopVM(shopSession("poor"));
    expect(vm.cards.every((c) => !c!.affordable)).toBe(true);
    expect([vm.remove.enabled, vm.remove.short, vm.heal.enabled, vm.heal.short]).toEqual([false, true, false, true]);
  });

  it("배울 정령이 하나면 카드에 그 정령 얼굴이 붙어요", () => {
    const vm = shopVM(shopSession("normal"));
    const one = vm.cards.find((c) => c!.learners.length === 1)!;
    const many = vm.cards.find((c) => c!.learners.length > 1)!;
    expect(one.card.owner).not.toBe("star");
    expect(many.card.owner).toBe("star");
  });

  it("카드를 사면 그 칸이 비고 골드가 줄며, 남은 칸의 살 수 있음이 다시 계산돼요", () => {
    const s = shopSession("normal");
    const before = shopVM(s);
    const slot = before.cards.findIndex((c) => c!.affordable);
    s.dispatch({ kind: "buy", slot, spirit: before.cards[slot]!.learners[0] });
    const after = shopVM(s);
    expect(after.cards[slot]).toBeUndefined();
    expect(after.gold).toBe(before.gold - before.cards[slot]!.price);
    for (const c of after.cards.filter(Boolean)) expect(c!.affordable).toBe(after.gold >= c!.price);
  });

  it("치료 미리보기는 줄마다 차는 HP이고, 치료한 뒤엔 다시 못 해요", () => {
    const s = shopSession("normal");
    const vm = shopVM(s);
    expect(Object.keys(vm.heal.gain)).toEqual(s.run.spirits.map((x) => x.id));
    for (const l of vm.lanes) {
      expect(vm.heal.gain[l.id]).toBeGreaterThan(0);
      expect(l.hp + vm.heal.gain[l.id]).toBeLessThanOrEqual(l.maxHp);
    }
    expect(vm.heal.price).toBe(C.shop.heal_price);
    s.dispatch({ kind: "heal" });
    const after = shopVM(s);
    expect([after.heal.used, after.heal.enabled]).toEqual([true, false]);
    expect(after.gold).toBe(vm.gold - vm.heal.price);
  });

  it("모두 HP가 가득하면 골드가 있어도 치료를 못 해요", () => {
    const s = shopSession("normal");
    s.run.spirits.forEach((x) => { x.hp = maxHpOf(x); });
    const vm = shopVM(s);
    expect(vm.heal.enabled).toBe(false);
    expect(vm.heal.short).toBe(false);
  });

  it("빼기 덱은 정령 줄마다 그 정령의 카드이고, 한 장 빼면 빼기가 꺼져요", () => {
    const s = shopSession("normal");
    const vm = shopVM(s);
    expect(Object.keys(vm.deck)).toEqual(vm.lanes.map((l) => l.id));
    expect(Object.values(vm.deck).flat().length).toBe(s.run.deck.length);
    expect(vm.lanes.map((l) => l.deck)).toEqual(vm.lanes.map((l) => vm.deck[l.id].length));
    s.dispatch({ kind: "remove", uid: vm.deck[vm.lanes[0].id][0].uid });
    const after = shopVM(s);
    expect([after.remove.used, after.remove.enabled]).toEqual([true, false]);
    expect(Object.values(after.deck).flat().length).toBe(s.run.deck.length);
  });
});

describe("상점 창 선", () => {
  it("창은 화면 가운데, 여섯 칸이 창 안쪽 폭을 꽉 채워요", () => {
    expect(span(STOCK.cols)).toBe(WINDOW.w - 2 * (colX(0) - WINDOW.x));
    expect(colX(STOCK.cols - 1) + STOCK.w).toBe(colX(0) + span(STOCK.cols));
  });

  it("버튼 줄은 진열 칸 끝선을 같이 써요: 떠나기 한 칸 · 빼기 두 칸 · 치료 두 칸", () => {
    expect([BUTTONS.leave.x, BUTTONS.leave.w]).toEqual([colX(0), span(1)]);
    expect(BUTTONS.remove.x).toBe(colX(1));
    expect(BUTTONS.heal.x).toBe(colX(1) + span(2) + (colX(1) - colX(0) - STOCK.w));
    expect(BUTTONS.heal.x + BUTTONS.heal.w).toBe(colX(4) + STOCK.w);
    expect(BUTTONS.y + BUTTONS.h).toBeLessThan(WINDOW.y + WINDOW.h);
  });

  it("버튼은 행동 이름이에요 (`확인` · `예` 금지)", () => {
    for (const v of [COPY.remove, COPY.heal, COPY.leave, COPY.cancel]) expect(v).not.toMatch(/^(확인|예)$|요$/);
  });
});
