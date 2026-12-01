// 저장 복구 · 오류 알림 (0178): 경우마다 무엇을 보이는지, 창 차례
import { describe, expect, it } from "vitest";
import { NoticeQueue } from "./queue";
import { NOTICES, fatalNotice, recoveryNotice, saveFailedNotice, type NoticeVM } from "./viewmodel";

const labels = (vm: NoticeVM) => vm.actions.map((a) => a.label);

describe("알림 창 내용", () => {
  it("복구한 게 없으면 창을 띄우지 않아요", () => {
    expect(recoveryNotice({})).toBeUndefined();
  });

  it("직전 저장 · 새 정원 · 탐험 버림은 기호 하나와 두 문장, 버튼은 계속 하나", () => {
    expect(recoveryNotice({ garden: "backup" })!.lines.map((l) => l.icon)).toEqual(["g-back"]);
    expect(recoveryNotice({ garden: "reset" })!.lines.map((l) => [l.icon, l.tone])).toEqual([["g-seed", "warn"]]);
    expect(recoveryNotice({ run: "dropped" })!.lines.map((l) => l.icon)).toEqual(["g-flag"]);
    expect(labels(recoveryNotice({ garden: "backup" })!)).toEqual(["계속"]);
  });

  it("새 정원과 탐험 버림이 함께 오면 한 창에 두 줄로 쌓아요 (정원 먼저)", () => {
    const vm = recoveryNotice({ garden: "reset", run: "dropped" })!;
    expect(vm.kind).toBe("recovery");
    expect(vm.lines.map((l) => l.icon)).toEqual(["g-seed", "g-flag"]);
  });

  it("저장 실패는 다시 저장 · 닫기, 치명 오류는 다시 시작 하나", () => {
    expect(labels(saveFailedNotice())).toEqual(["다시 저장", "닫기"]);
    expect(fatalNotice().lines[0].tone).toBe("danger");
    expect(labels(fatalNotice())).toEqual(["다시 시작"]);
  });

  it("문구는 해요체 두 문장(일어난 일 → 할 일)이고, 버튼에 확인 · 예 · 폴더 열기가 없어요", () => {
    for (const make of Object.values(NOTICES)) {
      const vm = make();
      for (const l of vm.lines) {
        const sentences = l.text.split(/(?<=\.)\s+/);
        expect(sentences).toHaveLength(2);
        expect(sentences[1]).toMatch(/주세요\.$/);
      }
      for (const label of labels(vm)) expect(label).not.toMatch(/^(확인|예)$|폴더/);
    }
  });
});

describe("알림 창 차례", () => {
  it("한 번에 하나, 떠 있는 동안 온 알림은 닫은 뒤에 띄워요", () => {
    const shown: string[] = [];
    const q = new NoticeQueue((vm) => shown.push(vm.kind));
    q.push(recoveryNotice({ garden: "backup" })!);
    q.push(saveFailedNotice());
    expect(shown).toEqual(["recovery"]);
    q.close();
    expect(shown).toEqual(["recovery", "save"]);
    expect(q.current?.kind).toBe("save");
  });

  it("저장 실패는 떠 있으면 겹치지 않고, 닫은 뒤 같은 판에서 또 실패하면 다시 띄워요", () => {
    const shown: string[] = [];
    const q = new NoticeQueue((vm) => shown.push(vm.kind));
    q.push(saveFailedNotice());
    q.push(saveFailedNotice());
    expect(shown).toEqual(["save"]);
    q.close();
    expect(q.current).toBeUndefined();
    q.push(saveFailedNotice());
    expect(shown).toEqual(["save", "save"]);
  });
});
