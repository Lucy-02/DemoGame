// 판 안 메뉴 · 설정: 문구 규칙, 메뉴 연결 고리, 볼륨 막대 값 (Phaser 장면 없이)
import type * as Phaser from "phaser";
import { describe, expect, it, vi } from "vitest";
import { tokens } from "../../design/tokens";
import { ms } from "../style/ease";
import { COPY } from "./copy";
import { RUN_MENU_KEY, SETTINGS_KEY, hasRunMenu, openRunMenu, playbackScale, settingsOf } from "./hooks";
import { GLOSSARY, SETTINGS } from "./layout";
import { sliderValue } from "./views/settings";

/** registry만 있는 가짜 장면 */
const sceneWith = (reg: Record<string, unknown>) => ({ game: { registry: { get: (k: string) => reg[k] } } }) as unknown as Phaser.Scene;

describe("판 안 메뉴 문구", () => {
  it("확인 창 제목은 `~할까요?`, 버튼은 행동 이름이에요 (9절 · 3절)", () => {
    expect(COPY.giveUpTitle).toMatch(/할까요\?$/);
    for (const v of [COPY.resume, COPY.settings, COPY.toHome, COPY.giveUp, COPY.glossary, COPY.close]) {
      expect(v).not.toMatch(/^(확인|예|아니요)$|요$/);
    }
  });

  it("버튼 호버 설명은 해요체 문장이에요 (8절)", () => {
    for (const v of Object.values(COPY.tip)) expect(v).toMatch(/요\.$/);
  });

  it("설정 줄 이름은 명사구, 숫자는 0~100 정수예요", () => {
    for (const v of [...Object.values(COPY.volume), COPY.fullscreen, COPY.speed, COPY.shake, ...Object.values(COPY.speeds)]) {
      expect(v).not.toMatch(/요$|[()]/);
    }
    expect([COPY.percent(0), COPY.percent(0.35), COPY.percent(1)]).toEqual(["0", "35", "100"]);
    expect(COPY.percent(0.15000000000000002)).toBe("15");
  });
});

describe("메뉴 연결 고리", () => {
  it("흐름이 없으면(고정 장면) 메뉴를 열 수 없고, 열기를 불러도 아무 일도 없어요", () => {
    const scene = sceneWith({});
    expect(hasRunMenu(scene)).toBe(false);
    expect(() => openRunMenu(scene)).not.toThrow();
    expect(settingsOf(scene)).toBeUndefined();
  });

  it("흐름이 올려 둔 메뉴 열기를 그 장면으로 불러요", () => {
    const open = vi.fn();
    const scene = sceneWith({ [RUN_MENU_KEY]: open });
    expect(hasRunMenu(scene)).toBe(true);
    openRunMenu(scene);
    expect(open).toHaveBeenCalledWith(scene);
  });

  it("재생 배속: 설정이 없거나 보통이면 1, 빠르게면 보통 시간 ÷ 빠른 시간이에요 (0084 7번)", () => {
    const M = tokens.provisional.motion.playback;
    expect(playbackScale(sceneWith({}))).toBe(1);
    expect(playbackScale(sceneWith({ [SETTINGS_KEY]: { state: { speed: "normal" } } }))).toBe(1);
    const fast = playbackScale(sceneWith({ [SETTINGS_KEY]: { state: { speed: "fast" } } }));
    expect(fast).toBe(ms(M.step) / ms(M.fastStep));
    expect(fast).toBeGreaterThan(1);
  });
});

describe("볼륨 막대", () => {
  const r = { x: 100, w: 200 };
  const k = SETTINGS.slider.knob;

  it("손잡이 반 폭 안쪽이 양 끝이에요: 왼쪽 끝 0, 오른쪽 끝 1, 가운데 0.5", () => {
    expect(sliderValue(r, r.x + k / 2)).toBe(0);
    expect(sliderValue(r, r.x + r.w - k / 2)).toBe(1);
    expect(sliderValue(r, r.x + r.w / 2)).toBeCloseTo(0.5, 10);
  });

  it("막대 밖을 끌어도 0 ~ 1 안이에요", () => {
    expect(sliderValue(r, -500)).toBe(0);
    expect(sliderValue(r, 5000)).toBe(1);
  });

  it("5 단위로 움직여요", () => {
    for (let px = r.x; px <= r.x + r.w; px += 7) {
      const v = sliderValue(r, px) * 100;
      expect(Math.abs(v - Math.round(v / 5) * 5)).toBeLessThan(1e-9);
    }
  });

  it("용어 모음 창은 설정 창과 같은 틀이에요 (0102)", () => {
    expect([GLOSSARY.w, GLOSSARY.pad, GLOSSARY.head]).toEqual([SETTINGS.w, SETTINGS.pad, SETTINGS.head]);
    expect(GLOSSARY.cell.h).toBe(SETTINGS.row.h);
  });
});
