// 저장 복구 · 오류 알림 창 (0178, 시안 gaps-2026-12-02 ① 1-A): 지금 화면 위에 막는 가운데 창 하나.
// 제목 없이 기호 고리 + 두 문장, 줄이 둘이면 쌓아요. 버튼은 오른쪽 끝, 첫 버튼이 밝은 유리 판.
// 틀은 정원 밖 창의 가운데 유리 틀(drawWindow, 0047). 치명 오류는 바닥색으로 화면 전체를 덮어요(뒤 화면을 믿을 수 없어서).
import * as Phaser from "phaser";
import { tokens } from "../../design/tokens";
import { drawWindow } from "../result/views/window";
import { button, P, text } from "../spirits/views/parts";
import { box } from "../style/draw";
import { render, size, type Node } from "../style/flex";
import { icon, loadIcon } from "../style/icons";
import { ringTexture } from "../style/ring";
import { FRAME, NOTICE as N } from "./layout";
import { NOTICES, fatalNotice, saveFailedNotice, type NoticeAction, type NoticeTone, type NoticeVM } from "./viewmodel";

const T = tokens.provisional.text;

export const NOTICE_SCENE = "notice";

export interface NoticeSceneData {
  vm?: NoticeVM;
  /** 고정 장면 이름 (viewmodel NOTICES) */
  scene?: string;
  onAction?: (id: NoticeAction) => void;
}

const TONE: Record<NoticeTone, string> = { ink: P.ink, warn: P.warn, danger: P.danger };
const ICONS = ["g-back", "g-seed", "g-flag", "i-crack"];

/** 치명 오류 화면: 다른 장면을 모두 닫고 바닥색 위에 창 하나만 남겨요. 다시 시작은 onRestart */
export function showFatal(game: Phaser.Game, onRestart: () => void) {
  const scenes = game.scene;
  for (const s of scenes.getScenes(false)) if (s.sys.settings.key !== NOTICE_SCENE) scenes.stop(s.sys.settings.key);
  if (!scenes.getScene(NOTICE_SCENE)) scenes.add(NOTICE_SCENE, NoticeScene, false);
  scenes.stop(NOTICE_SCENE);
  scenes.start(NOTICE_SCENE, { vm: fatalNotice(), onAction: () => onRestart() } satisfies NoticeSceneData);
  scenes.bringToTop(NOTICE_SCENE);
}

export class NoticeScene extends Phaser.Scene {
  private vm!: NoticeVM;
  private onAction?: (id: NoticeAction) => void;

  constructor() {
    super(NOTICE_SCENE);
  }

  init(data: NoticeSceneData) {
    this.vm = data.vm ?? (NOTICES[data.scene ?? ""] ?? saveFailedNotice)();
    this.onAction = data.onAction;
  }

  preload() {
    for (const id of ICONS) loadIcon(this, id, N.ring.icon);
  }

  create() {
    const vm = this.vm;
    if (vm.kind === "fatal") box(this.add.graphics(), 0, 0, FRAME.w, FRAME.h, 0, { fill: P.floor });
    // 창 밖을 눌러도 닫히지 않아요: 버튼으로만
    this.add.zone(0, 0, FRAME.w, FRAME.h).setOrigin(0, 0).setInteractive();
    const inner = N.w - 2 * N.pad;
    const textW = inner - N.ring.d - N.gapX;
    const lines = vm.lines.map((l) => ({ line: l, node: text(l.text, T.runScreen.story, P.ink, { lh: N.lh, wrap: textW, keepAll: true }) }));
    const rowH = (n: Node) => Math.max(N.ring.d, N.textTop + size(n).h);
    const buttons: Node = {
      t: "row", gap: N.btn.gap,
      children: vm.actions.map((a, i) => button(a.label, { size: T.result.button, h: N.btn.h, radius: N.btn.radius, padX: N.btn.padX, plate: i === 0, onClick: () => this.onAction?.(a.id) })),
    };
    const btnSize = size(buttons);
    const h = lines.reduce((sum, l) => sum + rowH(l.node) + N.gapY, 0) + btnSize.h + 2 * N.pad;
    const win = { x: Math.round((FRAME.w - N.w) / 2), y: Math.round((FRAME.h - h) / 2), w: N.w, h };
    drawWindow(this, win);
    this.add.zone(win.x, win.y, win.w, win.h).setOrigin(0, 0).setInteractive();
    const x = win.x + N.pad;
    let y = win.y + N.pad;
    for (const { line, node } of lines) {
      const color = TONE[line.tone];
      const d = N.ring.d;
      this.add.image(x, y, ringTexture(this, `notice:ring:${d}:${color}`, { d, r: (d - N.ring.stroke) / 2, stroke: N.ring.stroke, track: { color }, arcs: [] })).setOrigin(0, 0);
      const k = (d - N.ring.icon) / 2;
      icon(this, x + k, y + k, line.icon, N.ring.icon, N.ring.icon, color);
      render(this, node, x + d + N.gapX, y + N.textTop);
      y += rowH(node) + N.gapY;
    }
    render(this, buttons, win.x + win.w - N.pad - btnSize.w, y);
    Object.assign(window, { __screenReady: NOTICE_SCENE });
  }
}
