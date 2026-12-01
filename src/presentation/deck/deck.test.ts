// 덱 보기: 정령별 줄 VM과 창 자리 · 스크롤 범위 (Phaser 없이)
import { describe, expect, it } from "vitest";
import { CARDS } from "../../core/data";
import { Run } from "../../core/run";
import { COPY } from "./copy";
import { DECKS, deckRun } from "./fixtures";
import { deckVM } from "./fromRun";
import { DECK_VIEW as D, clampScroll, deckCardAt, deckFrame, deckRowH } from "./layout";

/** 정령 순서대로 extra장씩 더 받은 판 */
function runWith(extra: number[]): Run {
  const run = new Run({ seed: 11, frontId: "", adult: false, unlockAll: true });
  run.spirits.forEach((s, i) => {
    const own = CARDS.filter((c) => c.spirit === s.id && c.obtain !== "generated");
    for (let k = 0; k < (extra[i] ?? 0); k++) run.addCard(own[k % own.length].id, s.id);
  });
  return run;
}

/** 꽉 찬 덱: 카드 40장 */
const full40 = () => {
  const run = runWith([0, 0, 0]);
  const start = run.deck.length;
  const left = 40 - start;
  const third = Math.floor(left / 3);
  return runWith([third, third, left - 2 * third]);
};

const maxViewH = D.frame.h - 2 * D.screenGap - 2 * D.pad;

describe("덱 보기 VM", () => {
  it("정령마다 한 줄, 파티 순서대로, 카드는 그 정령 것만이에요", () => {
    const run = deckRun("normal");
    const vm = deckVM(run);
    expect(vm.rows.map((r) => r.id)).toEqual(run.spirits.map((s) => s.id));
    for (const r of vm.rows) expect(r.cards.length).toBe(run.deck.filter((c) => c.owner === r.id).length);
    expect(vm.rows.reduce((a, r) => a + r.cards.length, 0)).toBe(run.deck.length);
  });

  it("줄 머리 +n은 이번 탐험에서 받은 수예요 (고정 장면의 더 받은 수와 같아요)", () => {
    for (const [name, extra] of Object.entries(DECKS)) {
      expect(deckVM(deckRun(name)).rows.map((r) => r.gained)).toEqual(extra);
    }
  });

  it("카드 키는 덱 카드마다 달라요 (같은 카드 두 장도 따로 그려요)", () => {
    const keys = deckVM(full40()).rows.flatMap((r) => r.cards.map((c) => c.key));
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.every((k) => /^d\d+$/.test(k))).toBe(true);
  });

  it("늘 보이는 글은 버튼 동사와 숫자뿐이에요 (0050)", () => {
    expect(COPY.close).toBe("닫기");
    expect(COPY.gained(3)).toBe("+3");
  });
});

describe("덱 보기 창 자리", () => {
  it("창은 화면 가운데, 안쪽 여백은 사방이 같아요", () => {
    const f = deckFrame([4, 5, 4]);
    expect(f.win.x * 2 + f.win.w).toBeGreaterThanOrEqual(D.frame.w - 1);
    expect(f.win.x * 2 + f.win.w).toBeLessThanOrEqual(D.frame.w + 1);
    expect(f.win.w).toBe(f.innerW + 2 * D.pad);
    expect(f.win.h).toBe(f.viewH + 2 * D.pad);
    expect([f.x0 - f.win.x, f.y0 - f.win.y]).toEqual([D.pad, D.pad]);
  });

  it("창 폭은 가장 긴 줄에 맞추되 최소 칸 수 ~ 한 줄 장수 안이에요", () => {
    expect(deckFrame([1, 2, 1]).cols).toBe(D.minCols);
    expect(deckFrame([4, 6, 4]).cols).toBe(6);
    expect(deckFrame([4, 30, 4]).cols).toBe(D.per);
    expect(deckFrame([4, 6, 4]).innerW).toBe(6 * D.card.w + 5 * D.cardGap);
  });

  it("한 줄 장수를 넘는 줄만 접어 내려요", () => {
    expect(deckRowH(D.per + 1) - deckRowH(D.per)).toBe(D.card.h + D.cardGap);
    expect(deckRowH(1)).toBe(deckRowH(D.per));
    // 빈 줄도 카드 한 줄 높이를 지켜요
    expect(deckRowH(0)).toBe(deckRowH(1));
  });

  it("카드는 왼쪽부터 한 줄에 per장, 다음 장은 아래 줄 첫 칸이에요", () => {
    const f = deckFrame([D.per + 2, 4, 4]);
    const first = deckCardAt(f, 0, 0), next = deckCardAt(f, 0, 1), wrap = deckCardAt(f, 0, D.per);
    expect(first.x).toBe(f.x0);
    expect(next.x - first.x).toBe(D.card.w + D.cardGap);
    expect(wrap).toEqual({ x: f.x0, y: first.y + D.card.h + D.cardGap });
    // 다음 정령 줄은 접힌 줄 아래, 줄 사이를 띄워요
    expect(f.rowTops[1] - f.rowTops[0]).toBe(deckRowH(D.per + 2) + D.rowGap);
  });

  it("보통 덱은 창 안에 다 들어가서 스크롤이 없어요", () => {
    const f = deckFrame(deckVM(deckRun("normal")).rows.map((r) => r.cards.length));
    expect(f.maxScroll).toBe(0);
    expect(f.viewH).toBe(f.contentH);
    expect(clampScroll(f.maxScroll, 120)).toBe(0);
  });

  it("꽉 찬 덱(40장)은 창이 화면 높이에서 멈추고 창 안에서 세로로 스크롤해요", () => {
    const run = full40();
    expect(run.deck.length).toBe(40);
    const f = deckFrame(deckVM(run).rows.map((r) => r.cards.length));
    expect(f.viewH).toBe(maxViewH);
    expect(f.win.h).toBe(D.frame.h - 2 * D.screenGap);
    expect(f.win.y).toBe(D.screenGap);
    expect(f.maxScroll).toBe(f.contentH - f.viewH);
    expect(f.maxScroll).toBeGreaterThan(0);
    // 가로 스크롤은 없어요: 창이 화면 폭 안
    expect(f.win.x).toBeGreaterThanOrEqual(0);
    expect(f.win.x + f.win.w).toBeLessThanOrEqual(D.frame.w);
  });

  it("40장 덱의 스크롤 범위: 0 ~ 끝, 끝까지 내리면 마지막 카드 아래가 창 아래와 맞아요", () => {
    const vm = deckVM(full40());
    const f = deckFrame(vm.rows.map((r) => r.cards.length));
    expect(clampScroll(f.maxScroll, -50)).toBe(0);
    expect(clampScroll(f.maxScroll, 1e6)).toBe(f.maxScroll);
    expect(clampScroll(f.maxScroll, f.maxScroll / 2)).toBe(f.maxScroll / 2);
    const last = vm.rows.length - 1;
    const bottom = deckCardAt(f, last, vm.rows[last].cards.length - 1).y + D.card.h;
    expect(bottom - f.y0).toBe(f.contentH);
    expect(bottom - (f.y0 + f.maxScroll)).toBe(f.viewH);
    // 휠 한 번(반 배수)씩 내려도 끝을 넘지 않아요
    let s = 0;
    for (let i = 0; i < 100; i++) s = clampScroll(f.maxScroll, s + 100 * D.wheel);
    expect(s).toBe(f.maxScroll);
  });
});
