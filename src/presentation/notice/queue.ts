// 알림 창 차례 (0178): 창은 한 번에 하나, 떠 있는 동안 온 알림은 닫은 뒤에 차례로 띄워요.
// 저장 실패는 떠 있거나 기다리는 게 있으면 겹쳐 쌓지 않아요. 닫은 뒤에 또 실패하면 다시 띄워요(같은 판이어도, 작업 가정).
import type { NoticeVM } from "./viewmodel";

export class NoticeQueue {
  private shown?: NoticeVM;
  private waiting: NoticeVM[] = [];

  constructor(private show: (vm: NoticeVM) => void) {}

  /** 지금 떠 있는 창 */
  get current(): NoticeVM | undefined {
    return this.shown;
  }

  push(vm: NoticeVM) {
    if (vm.kind === "save" && [this.shown, ...this.waiting].some((v) => v?.kind === "save")) return;
    if (this.shown) {
      this.waiting.push(vm);
      return;
    }
    this.shown = vm;
    this.show(vm);
  }

  /** 떠 있던 창을 닫았어요. 기다리던 알림이 있으면 띄워요 */
  close() {
    this.shown = undefined;
    const next = this.waiting.shift();
    if (next) this.push(next);
  }
}
