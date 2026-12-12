/// <reference lib="webworker" />
/** 帰着をUIスレッドの外で実行する */
import { runReduction, solveStages, type WorkerRequest, type WorkerResponse } from './protocol';
import type { Stage } from '@/core/chain';

declare const self: DedicatedWorkerGlobalScope;

let lastStages: Stage[] | null = null;

self.onmessage = (ev: MessageEvent<WorkerRequest>) => {
  const req = ev.data;
  const reply = (res: WorkerResponse) => self.postMessage(res);
  try {
    if (req.kind === 'run') {
      lastStages = runReduction(req.reductionId, req.instance);
      reply({ kind: 'run', requestId: req.requestId, stages: lastStages });
    } else if (req.kind === 'solve') {
      if (!lastStages) throw new Error('nothing to solve');
      reply({ kind: 'solve', requestId: req.requestId, solution: solveStages(lastStages) });
    }
  } catch (e) {
    // 詳細はコンソールにだけ出す
    console.error(e);
    reply({ kind: 'error', requestId: req.requestId, message: e instanceof Error ? e.name : 'Error' });
  }
};
