// 전투의 아군 정령 몸 그림 층. 그림 방식(지금은 일러스트 누끼, 나중에 Spine 등)이 정해지면 새 층을 만들어 body/index.ts에서 이 층만 바꿔요.
// 화면(views/units.ts)은 칸(가운데 x · 발 선 · 상자)만 넘기고, 무엇을 어떻게 세울지는 층이 정해요.
// 층이 undefined를 주면 화면이 빈 상자(자리표시)를 그려요. 그림자 · 정보 묶음 · 빛 · 흐림 · 재생 모션은 화면 몫이라 층이 바뀌어도 그대로예요.
// 전투 화면은 걸음마다 장면을 다시 시작해요. 움직이는 층(Spine 등)이 이어서 움직이려면 상태를 층 모듈 안에 들고 있어야 해요 (정령 화면의 퍼핏처럼).
import type * as Phaser from "phaser";
import type { Stage } from "../../../core/types";

/** 그릴 정령 하나 */
export interface AllyBodyRef {
  /** 정령 id */
  id: string;
  /** 성장 단계. 없으면 단계 모름 (고정 장면) */
  stage?: Stage;
}

/** 정령 하나를 세울 칸 */
export interface AllyBodySlot extends AllyBodyRef {
  /** 칸 가운데 x */
  cx: number;
  /** 발 선 y */
  feet: number;
  /** 칸 크기 (ALLY.body) */
  box: { w: number; h: number };
}

export interface AllyBodyLayer {
  /** preload에서 불러요: 이 정령들을 그리는 데 드는 파일을 큐에 넣어요 */
  preload(scene: Phaser.Scene, allies: readonly AllyBodyRef[]): void;
  /** 칸에 정령 몸을 장면에 바로 올려요. 그릴 것이 없으면 undefined (화면이 빈 상자를 그려요) */
  draw(scene: Phaser.Scene, slot: AllyBodySlot): Phaser.GameObjects.GameObject | undefined;
}
