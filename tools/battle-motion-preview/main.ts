// 전투 모션 미리보기 (시험용, 게임에 안 들어가요). ?p=<퍼핏 id>:<누끼 그림 url>,...&base=<퍼핏 폴더>&h=150&act=1
// 윗줄 = 그림 한 장을 통째로 움직임, 아랫줄 = 퍼핏 리그(대기 움직임) 위에 같은 동작. 동작 값은 전부 임시예요.
import * as Phaser from "phaser";
import { createPuppet, queuePuppet } from "../../src/presentation/puppet/loadPuppet";
import type { PuppetObject } from "../../src/presentation/puppet/puppetRenderer";

const q = new URLSearchParams(location.search);
const items = (q.get("p") ?? "mist-cat:assets/spirits/mist-cat/awakened.webp").split(",").map((s) => { const [id, img] = s.split(":"); return { id, img }; });
const base = q.get("base") ?? "assets/puppets";
const H = Number(q.get("h") ?? 150), act = q.get("act") ?? "1";
const XS = [230, 400, 570], ROWS = [250, 650];
const label = document.getElementById("m") as HTMLElement;

type Pose = { dx: number; dy: number; rot: number; sx: number; sy: number; a: number };
const REST: Pose = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, a: 1 };
const out = (t: number) => 1 - (1 - t) ** 3, io = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const mix = (a: Pose, b: Pose, t: number): Pose => ({ dx: a.dx + (b.dx - a.dx) * t, dy: a.dy + (b.dy - a.dy) * t, rot: a.rot + (b.rot - a.rot) * t, sx: a.sx + (b.sx - a.sx) * t, sy: a.sy + (b.sy - a.sy) * t, a: a.a + (b.a - a.a) * t });
// [이름, 시작 s, 목표 자세, 가는 시간, 머무는 시간, 돌아오는 시간]
const MOVES: [string, number, Pose, number, number, number][] = [
  ["공격", 2.0, { ...REST, dx: 36, rot: 0.07, sx: 1.02, sy: 0.99 }, 0.16, 0.11, 0.24],
  ["피격", 3.6, { ...REST, dx: -18, rot: -0.09, sx: 0.98, sy: 0.97 }, 0.11, 0.08, 0.32],
  ["시전", 5.2, { ...REST, dy: -8, rot: -0.03, sx: 1.03, sy: 1.03 }, 0.24, 0.4, 0.24],
  ["쓰러짐", 7.2, { ...REST, dx: -10, dy: 6, rot: -0.35, sy: 0.9, a: 0.35 }, 0.45, 1.2, 0.3],
];
const CYCLE = 10;
function poseAt(t: number): [Pose, string] {
  for (const [name, t0, to, tin, hold, tout] of MOVES) {
    const u = t - t0;
    if (u < 0 || u > tin + hold + tout) continue;
    if (u < tin) return [mix(REST, to, out(u / tin)), name];
    if (u < tin + hold) return [to, name];
    return [mix(to, REST, io((u - tin - hold) / tout)), name];
  }
  return [REST, "대기"];
}

class Preview extends Phaser.Scene {
  private stat: { o: Phaser.GameObjects.Image; x: number; y: number; k: number }[] = [];
  private pups: { o: PuppetObject; x: number; y: number; k: number; fx: number; fy: number }[] = [];
  preload() {
    this.load.image("far", `assets/stages/act${act}/far.webp`);
    this.load.image("ground", `assets/stages/act${act}/ground.webp`);
    items.forEach((it, i) => { if (it.id !== "-") queuePuppet(this, it.id, base); if (it.img !== "-") this.load.image(`img:${i}`, it.img); });
  }
  create() {
    for (const y0 of [0, 400]) for (const k of ["far", "ground"]) { const im = this.add.image(0, y0 - 88, k).setOrigin(0, 0); im.setScale(1280 / im.width); im.setCrop(0, 176, im.width, 800); }
    items.forEach((it, i) => {
      this.add.ellipse(XS[i % 3], ROWS[it.img !== "-" ? 0 : 1], 96, 14, 0x000000, 0.28);
      if (it.img !== "-") {
        const im = this.add.image(XS[i % 3], ROWS[0], `img:${i}`).setOrigin(0.5, 1);
        this.stat.push({ o: im, x: XS[i % 3], y: ROWS[0], k: H / im.height });
      }
      if (it.id === "-") return;
      const p = createPuppet(this, it.id, { seed: 7 + i });
      const bb = (p.core.rig as unknown as { art: { bbox: number[] } }).art.bbox;
      this.pups.push({ o: p, x: XS[i % 3], y: ROWS[1], k: H / (bb[3] - bb[1]), fx: (bb[0] + bb[2]) / 2, fy: bb[3] });
    });
  }
  update(time: number) {
    const [ps, name] = poseAt((time / 1000) % CYCLE);
    label.textContent = name;
    for (const s of this.stat) s.o.setPosition(s.x + ps.dx, s.y + ps.dy).setRotation(ps.rot).setScale(s.k * ps.sx, s.k * ps.sy).setAlpha(ps.a);
    for (const p of this.pups) {
      const sx = p.k * ps.sx, sy = p.k * ps.sy, c = Math.cos(ps.rot), n = Math.sin(ps.rot);
      p.o.setScale(sx, sy).setRotation(ps.rot).setAlpha(ps.a);
      p.o.setPosition(p.x + ps.dx - (c * sx * p.fx - n * sy * p.fy), p.y + ps.dy - (n * sx * p.fx + c * sy * p.fy));
    }
  }
}
new Phaser.Game({ type: Phaser.WEBGL, parent: "stage", width: 1280, height: 800, backgroundColor: "#262a38", scene: Preview, banner: false });
