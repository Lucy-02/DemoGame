// 순서표 토큰 모션 (0077). 장면을 다시 그릴 때마다 앞 장면의 토큰 자리 · 상태를 넘겨받아, 같은 이름의 토큰을 이어서 움직여요.
// 토큰은 순서가 바뀔 때만 자리를 옮기고, 상태(지나감 · 지금 차례 · 끊김)는 제자리에서 바뀌어요. 쉬는 동안 움직이는 것은 없어요.
import type * as Phaser from "phaser";
import { tokens } from "../../../design/tokens";
import { rgba } from "../../style/color";
import { cubicBezier, ms } from "../../style/ease";
import { opacityOf } from "../../style/opacity";
import { settingsOf } from "../../menu/hooks";
import { FAST, MOVE, reducedMotion } from "../../style/motion";
import type { BattleVM } from "../viewmodel";
import { drawHeldRing, drawOrderGhost, type OrderCursor, type OrderMark } from "./order";

const P = tokens.provisional.palette;
const M = tokens.provisional.motion;
const T = M.orderToken;

/** 앞 장면의 순서표: 토큰 이름마다 자리와 상태, 그리고 다시 그릴 수 있게 그때의 표 */
export interface OrderSnapshot {
  tokens: Record<string, { x: number; fade: number; past: boolean; cut: boolean; held: boolean; now: boolean; n?: number }>;
  cursorX?: number;
  vm?: BattleVM["order"];
}

export function snapshotOrder(marks: OrderMark[], cursor?: OrderCursor, vm?: BattleVM["order"]): OrderSnapshot {
  const out: OrderSnapshot = { tokens: {}, cursorX: cursor?.x, vm };
  for (const m of marks) if (m.key) out.tokens[m.key] = { x: m.x, fade: m.fade, past: m.past, cut: !!m.cut, held: !!m.held, now: !!m.now, n: m.n };
  return out;
}

/** 덩어리를 얼굴 가운데 기준으로 키워요 (덩어리 안 좌표가 화면 좌표라서 자리를 함께 옮겨요). dx = 가로로 밀린 만큼 */
function pose(m: OrderMark, scale: number, dx = 0) {
  m.node.setScale(scale).setPosition(m.x * (1 - scale) + dx, m.y * (1 - scale));
}

/** 토큰 불투명도를 from → to로 */
function fadeMark(scene: Phaser.Scene, m: OrderMark, from: number, to: number, duration: number, delay = 0) {
  const a = m.alpha();
  a.value = from;
  scene.tweens.addCounter({ from, to, duration, delay, ease: FAST.ease, onUpdate: (t) => { if (m.node.active) a.value = t.getValue() ?? to; } });
}

/** 든 카드 자리 토큰 (0077 1번): 흐리게 나타나요 */
export function showHeldMark(scene: Phaser.Scene, m: OrderMark) {
  fadeMark(scene, m, 0, m.fade, FAST.duration);
}

/** 든 카드를 되돌리면 (0077 1번): 든 자리 토큰이 흐려져 빠져요. 미리보기 필드는 곧 숨어서, 그 표(snap)에서 토큰만 다시 그려 layer에 둬요 */
export function dropHeldMark(scene: Phaser.Scene, held: OrderMark, snap: OrderSnapshot, layer: Phaser.GameObjects.Container) {
  if (!snap.vm) return;
  const ghost = drawOrderGhost(scene, snap.vm, (m) => m.key === held.key);
  layer.add(ghost.root);
  for (const m of ghost.marks) fadeMark(scene, m, m.fade, 0, ms(M.hand.leave));
  scene.time.delayedCall(ms(M.hand.leave), () => ghost.root.destroy());
}

/**
 * 앞 장면(prev)에서 지금 장면으로 이어 움직여요.
 * - 새 턴(이어지는 토큰이 없음): 지난 표가 흐려지고, 적 토큰이 ①부터 차례로 나타나요 (7번)
 * - 새로 놓인 카드: 든 자리였으면 점선 테가 빠지며 또렷해지고, 아니면 제자리에서 흐리게 나타나요 (1번)
 * - 빠진 토큰: 제자리에서 흐려진 뒤 빈자리가 닫혀요. 번호는 흐려지며 바뀌어요 (6번). 되돌린 카드는 더 짧게 흐려져요 (1번)
 * - 자리가 바뀐 토큰: 곧게 미끄러져요. 카드 토큰은 적 토큰 위를 지나요 (5번)
 * - 방금 행동한 토큰: 한 번 짚고 흐려지고, 지금 차례 흰 테는 다음 적에 조여 들며 나타나요 (3번)
 * - 방금 끊긴 적: 얼굴 위 보라 덮개가 채워졌다 빠져요 (4번)
 * - 재생 위치 선: 다음 자리로 미끄러지고, 재생 시작에는 제자리에서 세로로 자라요 (2번)
 * 모션 줄이기: 자리 옮김 · 크기 변화는 흐려짐으로 바꾸고, 색 · 투명도 변화는 남겨요.
 */
export function playOrderMotion(scene: Phaser.Scene, prev: OrderSnapshot | undefined, marks: OrderMark[], cursor?: OrderCursor, playing = false) {
  if (!prev) return;
  const still = reducedMotion();
  const keyed = marks.filter((m) => m.key);
  const shared = keyed.filter((m) => prev.tokens[m.key!]);
  const gone = Object.keys(prev.tokens).filter((k) => !prev.tokens[k].held && !keyed.some((m) => m.key === k));
  // 재생 중 표에서 빠지면 160ms, 내가 되돌린 카드는 120ms 흐려져요
  const leave = playing ? ms(T.leave.duration) : ms(M.hand.leave);
  const wait = gone.length && shared.length ? leave : 0;

  if (!shared.length) {
    // 새 턴: 지난 표가 흐려지고
    if (prev.vm && Object.keys(prev.tokens).length) {
      const ghost = drawOrderGhost(scene, prev.vm);
      const op = opacityOf(ghost.root);
      scene.tweens.addCounter({ from: 1, to: 0, ...FAST, onUpdate: (t) => { if (ghost.root.active) op.value = t.getValue() ?? 0; }, onComplete: () => ghost.root.destroy() });
    }
    const E = T.enter;
    keyed.filter((m) => m.kind === "enemy").forEach((m, i) => {
      const delay = ms(E.delay) + i * ms(E.stagger);
      fadeMark(scene, m, 0, m.fade, ms(E.duration), delay);
      if (still) return;
      pose(m, E.from);
      scene.tweens.addCounter({ from: E.from, to: 1, duration: ms(E.duration), delay, ease: cubicBezier(E.easing), onUpdate: (t) => pose(m, t.getValue() ?? 1) });
    });
    return;
  }

  // 빠진 토큰: 앞 장면 자리에서 흐려져요
  if (gone.length && prev.vm) {
    const ghost = drawOrderGhost(scene, prev.vm, (m) => gone.includes(m.key!));
    for (const m of ghost.marks) fadeMark(scene, m, m.fade, 0, leave);
    scene.time.delayedCall(leave, () => ghost.root.destroy());
  }

  for (const m of keyed) {
    const was = prev.tokens[m.key!];
    if (!was) {
      // 새로 놓인 카드
      fadeMark(scene, m, 0, m.fade, FAST.duration);
      continue;
    }
    const dx = was.x - m.x;
    if (dx) {
      if (still) fadeMark(scene, m, 0, m.fade, FAST.duration, wait);
      else {
        // 늦춰져 자리가 바뀐 카드 토큰은 적 토큰 위를 지나요 (5번)
        if (m.kind === "ally") {
          if (m.node.parentContainer) m.node.parentContainer.bringToTop(m.node);
          else scene.children.bringToTop(m.node);
        }
        pose(m, 1, dx);
        scene.tweens.addCounter({ from: dx, to: 0, duration: MOVE.duration, delay: wait, ease: MOVE.ease, onUpdate: (t) => pose(m, 1, t.getValue() ?? 0) });
      }
    }
    if (was.held && !m.held) {
      // 놓기: 흰 점선 테가 빠지며 또렷해져요
      fadeMark(scene, m, was.fade, m.fade, FAST.duration);
      const ring = drawHeldRing(scene, m.x, m.y, m.d);
      if (m.node.active) m.node.add(ring);
      scene.tweens.add({ targets: ring, alpha: 0, duration: ms(M.hand.leave), ease: FAST.ease, onComplete: () => ring.destroy() });
    }
    if (m.n !== undefined && was.n !== undefined && m.n !== was.n && m.num && m.numAt) {
      // 번호: 앞 번호가 흐려지며 새 번호가 나타나요 (6번). 빈자리가 닫히기 시작할 때
      const old = m.numAt(was.n);
      m.node.add(old);
      const nu = m.num;
      nu.setAlpha(0);
      scene.tweens.add({ targets: nu, alpha: 1, duration: FAST.duration, delay: wait, ease: FAST.ease });
      scene.tweens.add({ targets: old, alpha: 0, duration: FAST.duration, delay: wait, ease: FAST.ease, onComplete: () => old.destroy() });
    }
    if (m.past && !was.past) {
      // 행동: 밝은 채로 한 번 짚고, 끝나며 흐려져요
      const d = ms(T.act.duration);
      fadeMark(scene, m, 1, m.fade, d, d);
      if (!still) scene.tweens.addCounter({ from: 0, to: 1, duration: d, ease: "Sine.easeInOut", onUpdate: (t) => pose(m, 1 + (T.act.scale - 1) * Math.sin(Math.PI * (t.getValue() ?? 1))) });
    }
    if (m.now && !was.now && m.ring) {
      // 지금 차례 흰 테: 다음 적에 조여 들며 나타나요 (3번 나). 짚기와 같은 시간
      const ring = m.ring;
      ring.setAlpha(0);
      if (!still) ring.setScale(T.now.from);
      scene.tweens.add({ targets: ring, alpha: 1, scale: 1, duration: ms(T.act.duration), ease: MOVE.ease });
    }
    // 끊김 번쩍임 (0077). 설정에서 화면 흔들림을 끄면 번쩍이지 않아요: 끊김은 흐린 얼굴과 배지로 남아요 (0090 8번)
    if (m.cut && !was.cut && settingsOf(scene)?.shake !== false) {
      const c = rgba(P.accHi);
      const veil = scene.add.circle(m.x, m.y, m.d / 2, c.color).setAlpha(0);
      scene.tweens.add({ targets: veil, alpha: T.cut.peak, duration: ms(T.cut.duration) / 2, yoyo: true, ease: "Sine.easeInOut", onComplete: () => veil.destroy() });
    }
  }

  if (cursor) {
    if (prev.cursorX === undefined) {
      if (!still) {
        cursor.bar.setScale(1, 0);
        scene.tweens.add({ targets: cursor.bar, scaleY: 1, duration: ms(T.cursor.grow), ease: FAST.ease });
      }
    } else if (prev.cursorX !== cursor.x) {
      if (still) {
        cursor.bar.setAlpha(0);
        scene.tweens.add({ targets: cursor.bar, alpha: 1, ...FAST });
      } else {
        cursor.bar.x = prev.cursorX;
        scene.tweens.add({ targets: cursor.bar, x: cursor.x, duration: MOVE.duration, ease: MOVE.ease });
      }
    }
  }
}
