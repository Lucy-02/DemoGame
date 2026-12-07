// runsim 일꾼 (`tools/runsimPool.ts`). 받은 시드들을 돌려 결과를 포트로 보내요.
import { parentPort, workerData, type MessagePort } from "node:worker_threads";
import { GROWTH } from "../src/core/data";
import { simulateRun, type PooledArgs } from "./runsim";

const port = (workerData as { port: MessagePort }).port;
parentPort!.on("message", (task: { args: PooledArgs; seeds: number[]; done: Int32Array }) => {
  const { args: a, seeds, done } = task;
  try {
    if (a.rescap) GROWTH.equip_resonance_cap = a.rescap;
    const results = seeds.map((i) => simulateRun(i, a.kind, a.party, a.adult, a.branches, a.strong, a.acts, a.awakened, a.sim));
    port.postMessage({ seeds, results });
  } catch (e) {
    port.postMessage({ seeds, results: [], error: String((e as Error)?.stack ?? e) });
  }
  Atomics.add(done, 0, 1);
  Atomics.notify(done, 0);
});
