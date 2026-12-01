// 플레이테스트 보고서: 견본 기록 셋(v2 둘 · v1 하나)으로 표가 나오는지
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { buildReport, readPlayers } from "./playtestReport";

const samples = fileURLToPath(new URL("./playtest-samples", import.meta.url));

describe("플레이테스트 보고서", () => {
  it("폴더의 runlog.json을 사람별로 읽어요 (옛 기록 포함)", () => {
    const players = readPlayers(samples);
    expect(players.map((p) => [p.person, p.runs.length])).toEqual([["a", 2], ["b", 1], ["c", 2]]);
  });

  it("막 · 층별 끝, 다시 떠난 비율, 평균 시간을 표로 내요", () => {
    const md = buildReport(readPlayers(samples));
    expect(md).toContain("| 3 | 5 | 67% (2/3) | 12분 25초 | 1분 30초 |");
    expect(md).toContain("옛 기록(v1) 2판");
    expect(md).toContain("| b | 1 | 1막 · 2층 포기 | 6분 28초 (이어함) | 2분 11초 | 0 | 0 |");
    expect(md).toContain("| c | 2 | 1막 · 5층 패배 | – | – | – | – |");
    expect(md).toContain("| 2막 · 7층 | 1 | 0 | 0 | 1 |");
    expect(md).toContain("| bog_witch | 2 | 1 | 5.5 | 3 |");
  });

  it("기록이 없으면 그렇게 적어요", () => {
    expect(buildReport([])).toContain("기록 없음");
  });
});
