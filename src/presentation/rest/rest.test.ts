// 휴식: 쉬기(회복) · 카드 강화 갈림, 떠나기, 강화 고르기 줄 (Phaser 없이)
import { describe, expect, it } from "vitest";
import { maxHpOf } from "../../core/stats";
import { lane } from "../run/fromCore";
import { COPY } from "./copy";
import { restSession } from "./fixtures";
import { REST_PICK, restChoices, restRows } from "./fromSession";

const view = (name: string) => {
  const s = restSession(name);
  const lanes = s.run.spirits.map((rs) => lane(rs));
  return { s, lanes, items: restChoices(s, lanes) };
};
const upgradeAll = (s: ReturnType<typeof restSession>) => {
  for (const c of [...s.run.deck]) if (s.run.canUpgrade(c.uid)) s.run.upgradeCard(c.uid);
};

describe("휴식 선택지", () => {
  it("판은 쉬기 · 카드 강화 순서예요", () => {
    const { items } = view("normal");
    expect(items[REST_PICK.Rest].label).toBe(COPY.rest);
    expect(items[REST_PICK.Upgrade].label).toBe(COPY.upgrade);
  });

  it("다쳤으면 쉬기에 회복하는 정령 얼굴 + HP a→b가 붙고, 최대 HP를 넘지 않아요", () => {
    const { s, lanes, items } = view("normal");
    const heal = s.healPreview();
    const rest = items[REST_PICK.Rest];
    expect(rest.enabled).toBe(true);
    expect(rest.faces!.length).toBe(lanes.filter((l) => heal[l.id] > 0).length);
    rest.faces!.forEach((f) => {
      const l = lanes.find((x) => x.face === f.face)!;
      expect(f.from).toBe(l.hp);
      expect(f.to).toBe(Math.min(l.maxHp, l.hp + heal[l.id]));
    });
  });

  it("카드 강화는 기호 칩 하나예요", () => {
    const up = view("normal").items[REST_PICK.Upgrade];
    expect(up.fx.length).toBe(1);
    expect(up.fx[0].icon).toBe("g-up");
    expect(up.enabled).toBe(true);
  });

  it("모두 HP가 가득하면 쉬기는 꺼지고 얼굴이 없지만, 강화가 남아 떠나기는 안 보여요", () => {
    const { s, items } = view("full");
    expect(items[REST_PICK.Rest].enabled).toBe(false);
    expect(items[REST_PICK.Rest].faces).toEqual([]);
    expect(items[REST_PICK.Upgrade].enabled).toBe(true);
    expect(s.canLeaveEmpty()).toBe(false);
  });

  it("다쳤는데 강화할 카드가 없으면 강화만 꺼져요", () => {
    const s = restSession("normal");
    upgradeAll(s);
    const items = restChoices(s, s.run.spirits.map((rs) => lane(rs)));
    expect([items[0].enabled, items[1].enabled]).toEqual([true, false]);
    expect(s.canLeaveEmpty()).toBe(false);
  });

  it("둘 다 할 것이 없을 때만 떠날 수 있어요", () => {
    const s = restSession("full");
    upgradeAll(s);
    const items = restChoices(s, s.run.spirits.map((rs) => lane(rs)));
    expect(items.map((c) => c.enabled)).toEqual([false, false]);
    expect(s.canLeaveEmpty()).toBe(true);
  });

  it("쉬고 나면 둘 다 꺼지고, 정령 HP는 미리 본 만큼 찼어요", () => {
    const s = restSession("normal");
    const heal = s.healPreview();
    const before = s.run.spirits.map((x) => x.hp);
    expect(s.dispatch({ kind: "rest" })).toBe(true);
    s.run.spirits.forEach((x, i) => {
      expect(x.hp).toBe(before[i] + heal[x.id]);
      expect(x.hp).toBeLessThanOrEqual(maxHpOf(x));
    });
    expect(restChoices(s, s.run.spirits.map((rs) => lane(rs))).map((c) => c.enabled)).toEqual([false, false]);
  });
});

describe("휴식 강화 고르기 줄", () => {
  it("정령마다 그 정령의 덱이고, 강화할 수 있는 카드에만 강화한 모습이 껴요", () => {
    const s = restSession("full");
    const rows = restRows(s.run);
    expect(Object.keys(rows)).toEqual(s.run.spirits.map((x) => x.id));
    const all = Object.values(rows).flat();
    expect(all.length).toBe(s.run.deck.length);
    for (const c of all) expect(!!c.after).toBe(s.run.canUpgrade(c.uid));
    // 고정 장면은 일부 카드를 이미 강화해 둬서, 회색 카드가 있어요
    expect(all.some((c) => !c.after)).toBe(true);
    expect(all.filter((c) => c.after).every((c) => c.after!.upgraded)).toBe(true);
  });

  it("강화하면 그 카드는 더 강화할 수 없어 강화한 모습이 빠져요", () => {
    const s = restSession("normal");
    const uid = s.upgradable()[0];
    expect(s.dispatch({ kind: "upgrade", uid })).toBe(true);
    expect(Object.values(restRows(s.run)).flat().find((c) => c.uid === uid)?.after).toBeUndefined();
  });

  it("버튼과 선택지 이름은 행동 이름이에요 (해요체 · `확인` 금지)", () => {
    for (const v of [COPY.rest, COPY.upgrade, COPY.confirm]) expect(v).not.toMatch(/^(확인|예)$|요$/);
  });
});
