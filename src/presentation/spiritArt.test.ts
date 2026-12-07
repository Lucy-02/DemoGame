import { existsSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SPIRIT_STAGE_BG } from "./spiritArt";

describe("정령 그림 파일", () => {
  it("진화 무대 배경 목록이 public/assets/spirits의 background.webp와 같아요", () => {
    const dir = "public/assets/spirits";
    const onDisk = readdirSync(dir).filter((d) => existsSync(`${dir}/${d}/background.webp`)).map((d) => d.replaceAll("-", "_")).sort();
    expect([...SPIRIT_STAGE_BG].sort()).toEqual(onDisk);
  });
});
