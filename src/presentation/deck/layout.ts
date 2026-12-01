// 덱 보기 (0012 A 정령별 세 줄 + 0069 전투 위 창, Lucy 2026-11-16 "나 좋다, 가로세로 여백 조정"). 값은 임시예요.
// 창은 내용을 감싸고 사방 여백이 같아요: 안쪽 여백 = 줄 사이 = 전투 위 창 안쪽 여백(24), 카드 사이 = 창 안 카드 사이(12).
import { HAND_CARD } from "../card/layout";
import { FRAME } from "../run/layout";

export const DECK_VIEW = {
  pad: 24, rowGap: 24, cardGap: 12,
  /** 한 줄에 놓는 카드 수. 넘치면 그 줄만 접어 내려요. 창 폭은 가장 긴 줄(이 수까지)에 맞춰요 */
  per: 9, minCols: 4,
  /** 줄 머리: 얼굴 26, 이름 · 장수 · +n 사이 10, 머리와 카드 사이 12 · 덱 기호 18 */
  head: { h: 26, face: 26, gap: 10, below: 12, icon: 18, iconGap: 6 },
  /** 닫기: 첫 줄 머리 오른쪽 끝 · 기호 18 */
  close: { icon: 18, gap: 6 },
  /** 창 위아래로 남기는 화면 여백. 내용이 더 길면 창 안에서 세로로 스크롤해요 */
  screenGap: 20, wheel: 0.5,
  card: { w: HAND_CARD.w, h: HAND_CARD.h },
  frame: FRAME,
};

/** 덱 보기 창의 자리: 정령 줄마다 카드 수를 받아 창 크기 · 줄 위치 · 스크롤 범위를 잡아요 */
export interface DeckFrame {
  cols: number;
  innerW: number;
  /** 내용 전체 높이 · 창 안에 보이는 높이 */
  contentH: number;
  viewH: number;
  win: { x: number; y: number; w: number; h: number };
  /** 내용 왼쪽 위 (창 안쪽 여백 안) */
  x0: number;
  y0: number;
  /** 줄마다 머리 위쪽 y */
  rowTops: number[];
  /** 세로 스크롤 최댓값 (넘치지 않으면 0) */
  maxScroll: number;
}

const lines = (n: number) => Math.max(1, Math.ceil(n / DECK_VIEW.per));

/** 줄 하나의 높이: 머리 + 접어 내린 카드 줄들 */
export const deckRowH = (n: number) => {
  const D = DECK_VIEW;
  return D.head.h + D.head.below + lines(n) * D.card.h + (lines(n) - 1) * D.cardGap;
};

export function deckFrame(counts: readonly number[]): DeckFrame {
  const D = DECK_VIEW;
  const cols = Math.max(D.minCols, Math.min(D.per, Math.max(0, ...counts)));
  const innerW = cols * D.card.w + (cols - 1) * D.cardGap;
  const contentH = counts.reduce((a, n) => a + deckRowH(n), 0) + Math.max(0, counts.length - 1) * D.rowGap;
  const viewH = Math.min(contentH, D.frame.h - 2 * D.screenGap - 2 * D.pad);
  const w = innerW + 2 * D.pad, h = viewH + 2 * D.pad;
  const win = { w, h, x: Math.round((D.frame.w - w) / 2), y: Math.round((D.frame.h - h) / 2) };
  const x0 = win.x + D.pad, y0 = win.y + D.pad;
  const rowTops: number[] = [];
  let y = y0;
  for (const n of counts) {
    rowTops.push(y);
    y += deckRowH(n) + D.rowGap;
  }
  return { cols, innerW, contentH, viewH, win, x0, y0, rowTops, maxScroll: contentH - viewH };
}

/** 스크롤 값을 0 ~ max 안으로 */
export const clampScroll = (max: number, v: number) => Math.max(0, Math.min(max, v));

/** 줄 안 j번째 카드의 왼쪽 위 (한 줄에 per장, 넘치면 아래로 접어요) */
export function deckCardAt(f: DeckFrame, row: number, j: number): { x: number; y: number } {
  const D = DECK_VIEW;
  return {
    x: f.x0 + (j % D.per) * (D.card.w + D.cardGap),
    y: f.rowTops[row] + D.head.h + D.head.below + Math.floor(j / D.per) * (D.card.h + D.cardGap),
  };
}
