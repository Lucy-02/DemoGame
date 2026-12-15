// runsim을 여러 코어로 나눠 돌려요 (`--jobs N`). 판마다 시드가 정해져 있어서 한 코어로 돌린 것과 결과가 같아요.
// 표 함수들이 동기라서, 메인 스레드는 Atomics.wait로 기다리고 결과는 receiveMessageOnPort로 받아요.
import { MessageChannel, Worker, receiveMessageOnPort, type MessagePort } from "node:worker_threads";

export interface PoolTask<A> { args: A; seeds: number[] }

interface Slot { worker: Worker; port: MessagePort }

let pool: Slot[] = [];

/** 일꾼 파일(file)을 jobs개 띄워 둬요. 이미 있으면 그대로 써요 */
export function ensurePool(file: URL, jobs: number) {
  if (pool.length === jobs) return;
  for (const s of pool) void s.worker.terminate();
  pool = Array.from({ length: jobs }, () => {
    const { port1, port2 } = new MessageChannel();
    const worker = new Worker(file, { workerData: { port: port2 }, transferList: [port2] });
    worker.unref();
    port1.unref();
    return { worker, port: port1 };
  });
}

/** seeds를 일꾼마다 번갈아 나눠 돌리고, 시드 순서대로 모아 돌려줘요 */
export function runPooled<A, R>(args: A, n: number): R[] {
  const jobs = pool.length;
  const done = new Int32Array(new SharedArrayBuffer(4));
  pool.forEach((s, k) => s.worker.postMessage({ args, seeds: Array.from({ length: Math.ceil((n - k) / jobs) }, (_, j) => k + j * jobs), done }));
  for (let now = Atomics.load(done, 0); now < jobs; now = Atomics.load(done, 0)) Atomics.wait(done, 0, now);
  const out: R[] = new Array(n);
  for (const s of pool) {
    const msg = receiveMessageOnPort(s.port)?.message as { seeds: number[]; results: R[]; error?: string } | undefined;
    if (!msg) throw new Error("runsim 일꾼이 결과를 안 보냈어요");
    if (msg.error) throw new Error(`runsim 일꾼 오류: ${msg.error}`);
    msg.seeds.forEach((seed, i) => { out[seed] = msg.results[i]; });
  }
  return out;
}
