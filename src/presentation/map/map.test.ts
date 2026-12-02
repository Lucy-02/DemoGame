// 지도: 칸 종류 · 칸 상태(지나옴 · 지금 · 갈 수 있음 · 아직) · 길 · 칸 자리 · 펼친 줄 판 (Phaser 없이)
import { describe, expect, it } from "vitest";
import { TRAIT_NAME } from "../../core/data";
import type { NodeType } from "../../core/run";
import { COPY, KIND_ICON } from "./copy";
import { MAPS, mapRun } from "./fixtures";
import { START, mapVM, sheetVM } from "./fromRun";
import { PATH, nodeAt } from "./layout";

const KINDS: NodeType[] = ["battle", "elite", "event", "shop", "rest", "boss"];

describe("지도 VM", () => {
  it("출발 전: 출발 칸이 지금 자리, 1층 칸만 갈 수 있고, 지나온 길은 없어요", () => {
    const vm = mapVM(mapRun("start"));
    expect(vm.floor).toBe(0);
    expect(vm.nodes.find((n) => n.id === START)?.state).toBe("here");
    for (const n of vm.nodes.filter((n) => n.kind !== "start")) expect(n.state).toBe(n.floor === 1 ? "open" : "far");
    expect(vm.links.some((l) => l.walked)).toBe(false);
    // 출발에서 1층 칸마다 길이 하나씩
    expect(vm.links.filter((l) => l.from === START).length).toBe(vm.nodes.filter((n) => n.floor === 1).length);
  });

  it("몇 칸 걸은 뒤: 지금 칸 하나, 갈 수 있는 칸은 규칙의 다음 칸과 같아요", () => {
    const run = mapRun("mid");
    const vm = mapVM(run);
    const here = vm.nodes.filter((n) => n.state === "here");
    expect(here.map((n) => n.id)).toEqual([run.current!.id]);
    expect(vm.floor).toBe(run.current!.floor);
    expect(vm.nodes.filter((n) => n.state === "open").map((n) => n.id).sort()).toEqual(run.reachable().map((n) => n.id).sort());
    // 갈 수 있는 칸은 모두 지금 칸에서 이어져요
    for (const n of vm.nodes.filter((n) => n.state === "open")) expect(vm.links.some((l) => l.from === run.current!.id && l.to === n.id)).toBe(true);
  });

  it("지나온 칸은 출발과 걸어온 칸이고, 지나온 길은 출발부터 지금 칸까지 이어진 한 줄이에요", () => {
    const run = mapRun("mid");
    const vm = mapVM(run);
    expect(vm.nodes.filter((n) => n.state === "past").map((n) => n.id).sort()).toEqual([START, ...run.visited.slice(0, -1)].sort());
    const walked = vm.links.filter((l) => l.walked);
    expect(walked.length).toBe(MAPS.mid.steps);
    expect(walked.map((l) => l.to)).toEqual(run.visited);
    expect(walked[0].from).toBe(START);
  });

  it("보스는 맨 위 한 칸, 출발과 보스는 가로 가운데예요", () => {
    const vm = mapVM(mapRun("start"));
    const boss = vm.nodes.filter((n) => n.kind === "boss");
    expect(boss.length).toBe(1);
    expect(boss[0].floor).toBe(vm.top);
    expect(boss[0].col).toBe((vm.cols - 1) / 2);
    expect(vm.nodes.find((n) => n.kind === "start")?.col).toBe((vm.cols - 1) / 2);
    for (const n of vm.nodes.filter((n) => n.kind !== "boss" && n.kind !== "start")) {
      expect(n.col).toBeGreaterThanOrEqual(0);
      expect(n.col).toBeLessThan(vm.cols);
    }
  });

  it("정예 칸만 거친 특성 이름을 들고, 이름은 규칙의 특성 이름이에요", () => {
    const run = mapRun("start");
    const vm = mapVM(run);
    const elites = vm.nodes.filter((n) => n.kind === "elite");
    expect(elites.length).toBeGreaterThan(0);
    for (const n of elites) expect(n.trait).toBe(TRAIT_NAME[run.map.get(n.id)!.trait!]);
    expect(vm.nodes.filter((n) => n.kind !== "elite").every((n) => n.trait === undefined)).toBe(true);
  });

  it("보스 큰 차징은 미리 봤을 때만 보스 칸에 붙어요 (0079)", () => {
    expect(mapVM(mapRun("mid")).nodes.some((n) => n.peek)).toBe(false);
    const vm = mapVM(mapRun("peek"));
    const peeked = vm.nodes.filter((n) => n.peek);
    expect(peeked.map((n) => n.kind)).toEqual(["boss"]);
    expect(peeked[0].peek!.turn).toBeGreaterThan(0);
    expect(peeked[0].peek!.name.length).toBeGreaterThan(0);
  });

  it("골드와 파티 줄은 판 그대로예요", () => {
    const run = mapRun("boss");
    const vm = mapVM(run);
    expect(vm.gold).toBe(run.gold);
    expect(vm.party.map((l) => l.id)).toEqual(run.spirits.map((s) => s.id));
    expect(vm.party.map((l) => l.hp)).toEqual(run.spirits.map((s) => s.hp));
  });
});

describe("지도 칸 자리", () => {
  const vm = mapVM(mapRun("start"));

  it("출발은 아래 끝, 보스는 위 끝이고 층 간격이 같아요", () => {
    const start = vm.nodes.find((n) => n.kind === "start")!, boss = vm.nodes.find((n) => n.kind === "boss")!;
    expect(nodeAt(start, vm.cols, vm.top)).toEqual({ x: PATH.cx, y: PATH.bottom });
    expect(nodeAt(boss, vm.cols, vm.top)).toEqual({ x: PATH.cx, y: PATH.top });
    const ys = Array.from({ length: vm.top + 1 }, (_, f) => nodeAt({ col: 0, floor: f }, vm.cols, vm.top).y);
    const steps = ys.slice(1).map((y, i) => ys[i] - y);
    expect(Math.max(...steps) - Math.min(...steps)).toBeLessThanOrEqual(1);
  });

  it("막의 층 수가 달라도 출발과 보스 자리는 같아요", () => {
    for (const top of [4, 6, 8]) {
      expect(nodeAt({ col: 1, floor: 0 }, 3, top).y).toBe(PATH.bottom);
      expect(nodeAt({ col: 1, floor: top }, 3, top).y).toBe(PATH.top);
    }
  });

  it("가로는 가운데를 중심으로 칸 간격씩 벌어져요", () => {
    const a = nodeAt({ col: 0, floor: 1 }, 4, 6), b = nodeAt({ col: 3, floor: 1 }, 4, 6);
    expect(b.x - a.x).toBe(3 * PATH.colStep);
    expect((a.x + b.x) / 2).toBe(PATH.cx);
  });
});

describe("펼친 정령 줄 판", () => {
  it("능력치마다 기본 · 단계 · 그 밖을 더하면 합계예요", () => {
    const run = mapRun("mid");
    for (const s of run.spirits) {
      const sheet = sheetVM(run, s.id)!;
      expect(sheet.stats.map((x) => x.id)).toEqual(["hp", "power", "guard", "focus"]);
      for (const st of sheet.stats) {
        expect(st.base + st.stage + st.rest).toBe(st.total);
        expect(st.detail.startsWith(`${COPY.source.base} `)).toBe(true);
      }
    }
  });

  it("이번 판에 받은 카드만 판에 실리고, 없는 정령이면 판이 없어요", () => {
    const run = mapRun("mid");
    const id = run.spirits[0].id;
    expect(sheetVM(run, id)!.cards.length).toBe(run.received.filter((c) => c.owner === id).length);
    expect(sheetVM(mapRun("start"), id)!.cards).toEqual([]);
    expect(sheetVM(run, "nobody")).toBeUndefined();
  });
});

describe("지도 문구 · 기호", () => {
  it("칸 종류마다 기호와 호버 이름이 있어요 (칸에는 기호만, 0050)", () => {
    for (const k of KINDS) {
      expect(KIND_ICON[k]).toBeTruthy();
      expect(COPY.kind[k]).toBeTruthy();
    }
    expect(KIND_ICON.start).toBeTruthy();
    expect(new Set(KINDS.map((k) => KIND_ICON[k])).size).toBe(KINDS.length);
  });

  it("호버 칩은 명사형이에요 (해요체 금지)", () => {
    expect(COPY.turn(3)).toBe("3턴");
    expect(COPY.more(2)).toBe("+2");
    for (const v of [...Object.values(COPY.kind), ...Object.values(COPY.stat), ...Object.values(COPY.source)]) expect(v).not.toMatch(/요$|[()]/);
  });
});
