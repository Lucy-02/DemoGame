// 메인 화면: 떠나기 · 이어하기 강조 줄과 메뉴 줄 (Phaser 없이)
import { describe, expect, it } from "vitest";
import { Run } from "../../core/run";
import { COPY } from "./copy";
import { HOMES } from "./fixtures";
import { homeVM } from "./fromGame";
import { MENU, PRIMARY, VERSION } from "./layout";

const newRun = () => new Run({ seed: 11, frontId: "", adult: false, unlockAll: true });

describe("메인 화면 VM", () => {
  it("진행 중인 판이 없으면 강조 줄은 탐험 떠나기예요", () => {
    expect(homeVM().primary).toEqual({ kind: "depart", label: COPY.depart });
  });

  it("진행 중인 판이 있으면 이어하기: 파티 순서대로 얼굴과 id, 지금 층", () => {
    const run = newRun();
    const p = homeVM(run).primary;
    expect(p.kind).toBe("continue");
    if (p.kind !== "continue") return;
    expect(p.label).toBe(COPY.continue);
    expect(p.ids).toEqual(run.spirits.map((s) => s.id));
    expect(p.faces.length).toBe(run.spirits.length);
  });

  it("지도에서 아직 칸에 들어가지 않았으면 1층, 들어갔으면 그 칸의 층이에요", () => {
    const run = newRun();
    expect(homeVM(run).primary).toMatchObject({ floor: COPY.floor(1) });
    for (let i = 0; i < 3; i++) run.enter(run.reachable()[0]);
    expect(homeVM(run).primary).toMatchObject({ floor: COPY.floor(3) });
  });

  it("보스 칸은 마지막 층 다음 층이에요", () => {
    const run = newRun();
    run.current = run.map.get("boss")!;
    expect(homeVM(run).primary).toMatchObject({ floor: COPY.floor(run.floors + 1) });
  });

  it("메뉴 줄은 정령 보기 · 용어 모음 · 설정 · 종료 순서예요 (도감은 화면이 생기면)", () => {
    expect(homeVM().items.map((i) => i.id)).toEqual(["spirits", "glossary", "settings", "quit"]);
    expect(homeVM().items.map((i) => i.label)).toEqual([COPY.spirits, COPY.glossary, COPY.settings, COPY.quit]);
  });

  it("버전은 받았을 때만 구석에 v를 붙여 적어요", () => {
    expect(homeVM(undefined, "0.1.0").version).toBe("v0.1.0");
    expect(homeVM().version).toBeUndefined();
  });

  it("뱃지 숫자가 있으면 말풍선 줄의 할 일 수와 같아요 (고정 장면)", () => {
    const spirits = HOMES.full.items.find((i) => i.id === "spirits")!;
    expect(spirits.badge).toEqual({ kind: "count", n: 4 });
    const n = spirits.tip!.lines.join(" ").match(/\d+/g)!.slice(0, 2).map(Number).reduce((a, b) => a + b, 0);
    expect(n).toBe(4);
  });
});

describe("메인 화면 문구 · 배치", () => {
  it("버튼은 명사구 · ~기, 해요체 · 괄호 조사가 없어요 (3절)", () => {
    for (const v of [COPY.depart, COPY.continue, COPY.spirits, COPY.glossary, COPY.settings, COPY.quit]) {
      expect(v).not.toMatch(/요$|\(.\)|^(확인|예)$/);
    }
    expect(COPY.join(["키우기 3", "갈래 고르기 1"])).toBe("키우기 3 · 갈래 고르기 1");
  });

  it("강조 줄은 메뉴와 같은 폭이고, 버전은 메뉴와 같은 왼쪽 여백이에요", () => {
    expect(PRIMARY.h).toBeGreaterThan(MENU.row.h);
    expect(VERSION.x).toBe(MENU.x);
    expect(VERSION.bottom).toBe(MENU.x);
  });
});
