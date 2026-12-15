// 전투가 쓰는 아군 몸 그림 층. 그림 방식을 바꿀 때는 이 줄만 바꿔요. 층의 약속은 layer.ts.
import type { AllyBodyLayer } from "./layer";
import { illustrationBody } from "./illustration";

export type { AllyBodyLayer, AllyBodyRef, AllyBodySlot } from "./layer";

export const allyBody: AllyBodyLayer = illustrationBody;
