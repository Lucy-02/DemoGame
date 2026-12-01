// 화면 점검 (P3, 관문 6): 지금 떠 있는 장면들을 훑어 없는 텍스처 · 빈 상자 · X 상자 · 글자 넘침을 세요.
// 개발 서버의 페이지 안에서 불러 써요: `await import("/tools/screenAudit.ts")`. 화면을 바꾸지 않고 읽기만 해요.
// 구운 캔버스 · 렌더 텍스처 안에 그려진 것은 못 봐요(게임 오브젝트만 훑어요).
import type * as Phaser from "phaser";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Loose = any;

/** 찾은 것의 종류. missing만 실패, 나머지는 보고만 */
export type Kind =
  | "missing" // Phaser의 `__MISSING` 텍스처(없는 키)
  | "empty" // 그려지는 자리인데 그림이 없음: `__DEFAULT` 텍스처, 크기 0
  | "xbox" // 그림 자리표시 X 상자 (style/placeholder.ts, 0137)
  | "overflow" // 글자가 줄바꿈 폭보다 넓음
  | "offscreen" // 글자 일부가 1280×800 밖
  | "overlap" // 같은 장면의 다른 글자와 겹침
  | "todo"; // 화면에 보이는 TODO 글자

export interface Finding {
  kind: Kind;
  scene: string;
  label: string;
  /** 화면 좌표(1280×800) */
  x: number;
  y: number;
  w: number;
  h: number;
}

const W = 1280;
const H = 800;
const MOVE_TO = 5;
const LINE_TO = 4;
const STROKE_PATH = 9;
const BEGIN_PATH = 1;
/** 이보다 작은 X는 기호(닫기 ✕ 등)로 보고 세지 않아요 */
const XBOX_MIN = 6;
/** 겹친 넓이가 작은 쪽의 이만큼 넘으면 겹침 */
const OVERLAP = 0.25;

/** 자기와 모든 부모가 그려지는지 */
function shown(o: Loose): boolean {
  for (let x = o; x; x = x.parentContainer) {
    if (x.visible === false || x.alpha === 0) return false;
  }
  return true;
}

/** 장면의 모든 게임 오브젝트 (컨테이너 · 레이어 안까지) */
function walk(list: Loose[], out: Loose[] = []): Loose[] {
  for (const o of list) {
    out.push(o);
    if (Array.isArray(o.list)) walk(o.list, out);
  }
  return out;
}

/** 카메라 스크롤을 빼서 화면 좌표로 */
function toScreen(o: Loose, cam: Loose, x: number, y: number) {
  return { x: x - cam.scrollX * (o.scrollFactorX ?? 1), y: y - cam.scrollY * (o.scrollFactorY ?? 1) };
}

function boundsOf(o: Loose, cam: Loose) {
  // 파티클 · 렌더 필터처럼 테두리를 안 재는 것은 자리만
  const b = typeof o.getBounds === "function" ? o.getBounds() : { x: o.x ?? 0, y: o.y ?? 0, width: 0, height: 0 };
  const p = toScreen(o, cam, b.x, b.y);
  return { x: p.x, y: p.y, w: b.width, h: b.height };
}

/** 그래픽 명령에서 X 상자를 찾아요: 대각선 하나(x,y→x+w,y+h) 바로 뒤에 반대 대각선(x+w,y→x,y+h) */
function xboxes(g: Loose): { x: number; y: number; w: number; h: number }[] {
  const c: number[] = g.commandBuffer ?? [];
  const out: { x: number; y: number; w: number; h: number }[] = [];
  for (let i = 0; i + 13 < c.length; i++) {
    if (c[i] !== MOVE_TO || c[i + 3] !== LINE_TO || c[i + 6] !== STROKE_PATH || c[i + 7] !== BEGIN_PATH || c[i + 8] !== MOVE_TO || c[i + 11] !== LINE_TO) continue;
    const [x1, y1, x2, y2] = [c[i + 1], c[i + 2], c[i + 4], c[i + 5]];
    if (c[i + 9] !== x2 || c[i + 10] !== y1 || c[i + 12] !== x1 || c[i + 13] !== y2) continue;
    const w = x2 - x1;
    const h = y2 - y1;
    if (w < XBOX_MIN || h < XBOX_MIN) continue;
    out.push({ x: x1, y: y1, w, h });
  }
  return out;
}

const area = (r: { w: number; h: number }) => Math.max(0, r.w) * Math.max(0, r.h);
function intersect(a: Finding | { x: number; y: number; w: number; h: number }, b: typeof a) {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  return area({ w: Math.min(a.x + a.w, b.x + b.w) - x, h: Math.min(a.y + a.h, b.y + b.h) - y });
}
const short = (s: string) => s.replace(/\s+/g, " ").slice(0, 40);

/** 훑은 것의 수 (점검이 실제로 무엇을 봤는지) */
export interface Scanned {
  scenes: string[];
  texts: number;
  images: number;
  graphics: number;
}

/** 지금 그려지는 장면 전부를 훑어요 */
export function audit(): { findings: Finding[]; scanned: Scanned } {
  const game = (window as unknown as { game: Phaser.Game }).game;
  const found: Finding[] = [];
  const scanned: Scanned = { scenes: [], texts: 0, images: 0, graphics: 0 };
  for (const scene of game.scene.getScenes(true) as Loose[]) {
    if (!scene.sys.isVisible()) continue;
    const key: string = scene.sys.settings.key;
    scanned.scenes.push(key);
    const cam = scene.cameras.main;
    const texts: { o: Loose; r: Finding }[] = [];
    for (const o of walk(scene.children.list)) {
      if (!shown(o)) continue;
      const tex: string | undefined = o.texture?.key;
      const isText = o.type === "Text";
      if (tex && !isText) {
        scanned.images++;
        const frame = o.frame?.name;
        const r = boundsOf(o, cam);
        const name = `${o.type} ${tex}${frame && frame !== "__BASE" ? `/${frame}` : ""}${o.name ? ` (${o.name})` : ""}`;
        if (tex === "__MISSING") found.push({ kind: "missing", scene: key, label: name, ...r });
        else if (tex === "__DEFAULT") found.push({ kind: "empty", scene: key, label: name, ...r });
        else if ((o.displayWidth === 0 || o.displayHeight === 0) && o.type !== "Container") found.push({ kind: "empty", scene: key, label: `${name} 크기 0`, ...r });
      }
      if (o.type === "Graphics") {
        scanned.graphics++;
        const m = o.getWorldTransformMatrix();
        for (const b of xboxes(o)) {
          const p = m.transformPoint(b.x, b.y);
          const q = m.transformPoint(b.x + b.w, b.y + b.h);
          const s = toScreen(o, cam, Math.min(p.x, q.x), Math.min(p.y, q.y));
          found.push({ kind: "xbox", scene: key, label: `X 상자 ${Math.round(b.w)}×${Math.round(b.h)}${o.name ? ` (${o.name})` : ""}`, ...s, w: Math.abs(q.x - p.x), h: Math.abs(q.y - p.y) });
        }
      }
      if (isText && o.text?.trim()) {
        const r: Finding = { kind: "overflow", scene: key, label: short(o.text), ...boundsOf(o, cam) };
        texts.push({ o, r });
        scanned.texts++;
        const wrap: number | null = o.style?.wordWrapWidth ?? null;
        const pad = (o.padding?.left ?? 0) + (o.padding?.right ?? 0);
        if (wrap && o.width - pad > wrap + 1) found.push({ ...r, label: `${r.label} (폭 ${Math.round(o.width - pad)} > 줄바꿈 ${wrap})` });
        const inside = intersect(r, { x: 0, y: 0, w: W, h: H });
        if (inside > 0 && inside < area(r) - 1) found.push({ ...r, kind: "offscreen" });
        if (/TODO/.test(o.text)) found.push({ ...r, kind: "todo" });
      }
    }
    // 같은 장면 안 다른 글자끼리 겹침 (그림자처럼 같은 글자를 겹쳐 그린 것은 빼요)
    for (let i = 0; i < texts.length; i++) {
      for (let j = i + 1; j < texts.length; j++) {
        const a = texts[i];
        const b = texts[j];
        if (a.o.text === b.o.text) continue;
        const min = Math.min(area(a.r), area(b.r));
        if (min > 0 && intersect(a.r, b.r) / min > OVERLAP) {
          const x = Math.min(a.r.x, b.r.x);
          const y = Math.min(a.r.y, b.r.y);
          found.push({ kind: "overlap", scene: key, label: `"${a.r.label}" ↔ "${b.r.label}"`, x, y, w: Math.max(a.r.x + a.r.w, b.r.x + b.r.w) - x, h: Math.max(a.r.y + a.r.h, b.r.y + b.r.h) - y });
        }
      }
    }
  }
  return { findings: found, scanned };
}
