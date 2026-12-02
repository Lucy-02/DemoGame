// 플레이테스트 판 기록 (docs/release/PLAYTEST.md "볼 것"). 이 기계의 저장 폴더에만 남고 어디로도 보내지 않아요.
// 판 하나 동안 센 것(전투 · 순서 바꿈 · 호버 풀이)을 모아 두었다가 판이 닫힐 때 한 줄로 남겨요. 화면에는 아무것도 보이지 않아요.

/** 끝난 전투 하나 */
export interface RunLogBattle {
  /** 편성된 적 id */
  enemies: string[];
  turns: number;
  won: boolean;
  /** 놓은 카드를 되돌린 횟수 (되돌린 뒤 다시 놓아 순서를 바꿈, 0074 7번) */
  reorders: number;
}

/**
 * 끝난 판 한 줄. v1(막 · 층 · 결과뿐)도 그대로 읽어요: v2 칸은 없을 수 있어요.
 */
export interface RunLogEntry {
  /** 형식 번호. 없으면 v1 */
  v?: 2;
  /** 끝난 시각 (ISO) */
  at: string;
  seed: number;
  party: string[];
  /** 끝난 막과 층 (지도에 들어서기 전이면 0층) */
  act: number;
  floor: number;
  /** 들어간 전투 칸 수 */
  fights: number;
  end: "victory" | "defeat" | "abandon";
  /** 이 판이 가는 마지막 막 (데모는 2) */
  lastAct: number;
  /** v2: 떠난 때(껐다 켰으면 다시 켠 때)부터 끝날 때까지 (ms) */
  ms?: number;
  /** v2: 이 판을 껐다 켜서 이었어요. ms · firstCardMs는 다시 켠 때부터예요 */
  resumed?: true;
  /** v2: 이 판 첫 전투가 열린 때부터 첫 카드를 놓기까지 (ms). 카드를 놓지 않았으면 없어요 */
  firstCardMs?: number;
  /** v2: 끝난 전투들 (순서대로) */
  battles?: RunLogBattle[];
  /** v2: 호버 풀이를 연 횟수 */
  hovers?: number;
}

/** 전투 세션이 센 것 (BattleOutcome.stats) */
export interface BattleStats {
  turns: number;
  reorders: number;
  /** 전투가 열린 때부터 첫 카드를 놓기까지 (ms) */
  firstCardMs?: number;
}

/** 같은 풀이가 이 사이 안에 다시 그려지면 한 번으로 세요 (포인터가 움직일 때마다 다시 그려요) */
const HOVER_REPEAT_MS = 1000;

/** 판 하나 동안 센 것. 판을 떠날 때 새로 시작해요 */
export class RunNotes {
  private startedAt: number;
  private battles: RunLogBattle[] = [];
  private firstCardMs?: number;
  private hovers = 0;
  private lastHover?: { key: string; at: number };

  constructor(
    private resumed = false,
    private now: () => number = Date.now,
  ) {
    this.startedAt = now();
  }

  /** 호버 풀이가 그려졌어요. 같은 풀이를 이어서 다시 그린 것은 세지 않아요 */
  hover(key: string) {
    const at = this.now();
    const last = this.lastHover;
    if (!last || last.key !== key || at - last.at > HOVER_REPEAT_MS) this.hovers++;
    this.lastHover = { key, at };
  }

  battle(enemies: string[], won: boolean, stats?: BattleStats) {
    this.battles.push({ enemies: [...enemies], turns: stats?.turns ?? 0, won, reorders: stats?.reorders ?? 0 });
    if (this.firstCardMs === undefined && stats?.firstCardMs !== undefined) this.firstCardMs = stats.firstCardMs;
  }

  /** 판 한 줄의 v2 칸 */
  entry(): Pick<RunLogEntry, "v" | "ms" | "resumed" | "firstCardMs" | "battles" | "hovers"> {
    return {
      v: 2,
      ms: Math.max(0, this.now() - this.startedAt),
      ...(this.resumed ? { resumed: true as const } : {}),
      ...(this.firstCardMs !== undefined ? { firstCardMs: this.firstCardMs } : {}),
      battles: this.battles.map((b) => ({ ...b, enemies: [...b.enemies] })),
      hovers: this.hovers,
    };
  }
}

/** 지금 판의 기록. 게임 세션이 판을 떠나거나 이을 때 바꿔 끼워요 */
let current: RunNotes | undefined;

export function setRunNotes(notes: RunNotes | undefined) {
  current = notes;
}

/** 화면이 호버 풀이를 그릴 때 불러요. key는 풀이 내용 (같은 풀이를 한 번으로 세는 데만 써요) */
export function noteHover(key: string) {
  current?.hover(key);
}

const isNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const ENDS = new Set(["victory", "defeat", "abandon"]);

/** 한 줄을 읽어요. 모양이 안 맞는 줄은 undefined */
function readEntry(raw: unknown): RunLogEntry | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  if (typeof r.at !== "string" || !isNum(r.act) || !isNum(r.floor) || typeof r.end !== "string" || !ENDS.has(r.end)) return undefined;
  const e: RunLogEntry = {
    at: r.at,
    seed: isNum(r.seed) ? r.seed : 0,
    party: Array.isArray(r.party) ? r.party.filter((p): p is string => typeof p === "string") : [],
    act: r.act,
    floor: r.floor,
    fights: isNum(r.fights) ? r.fights : 0,
    end: r.end as RunLogEntry["end"],
    lastAct: isNum(r.lastAct) ? r.lastAct : r.act,
  };
  if (r.v !== 2) return e;
  e.v = 2;
  if (isNum(r.ms)) e.ms = r.ms;
  if (r.resumed === true) e.resumed = true;
  if (isNum(r.firstCardMs)) e.firstCardMs = r.firstCardMs;
  if (isNum(r.hovers)) e.hovers = r.hovers;
  if (Array.isArray(r.battles)) {
    e.battles = r.battles.flatMap((b): RunLogBattle[] => {
      if (!b || typeof b !== "object") return [];
      const x = b as Record<string, unknown>;
      return [{
        enemies: Array.isArray(x.enemies) ? x.enemies.filter((id): id is string => typeof id === "string") : [],
        turns: isNum(x.turns) ? x.turns : 0,
        won: x.won === true,
        reorders: isNum(x.reorders) ? x.reorders : 0,
      }];
    });
  }
  return e;
}

/** 저장된 판 기록을 읽어요 (v1 · v2). 깨진 기록은 빈 목록, 모양이 안 맞는 줄은 건너뛰어요 */
export function readRunLog(text: string | null | undefined): RunLogEntry[] {
  if (!text) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed.flatMap((raw) => {
    const e = readEntry(raw);
    return e ? [e] : [];
  });
}
