'use client';

import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { ChainSolution, Stage } from '@/core/chain';
import type { WorkerRequest, WorkerRequestBody, WorkerResponse } from '@/workers/protocol';

type Pending = { resolve: (r: WorkerResponse) => void; reject: (e: Error) => void };

/** 帰着を Web Worker で実行し、終了時に未完了の要求を取り消す */
export function useReduceWorker() {
  const workerRef = useRef<Worker | null>(null);
  const pending = useRef(new Map<number, Pending>());
  const nextId = useRef(1);

  useEffect(() => {
    let w: Worker;
    try {
      w = new Worker(new URL('../../workers/reduce.worker.ts', import.meta.url));
    } catch {
      return;
    }
    const map = pending.current;
    const stop = (error: Error) => {
      w.terminate();
      workerRef.current = null;
      for (const p of map.values()) p.reject(error);
      map.clear();
    };
    w.onmessage = (ev: MessageEvent<WorkerResponse>) => {
      const p = map.get(ev.data.requestId);
      if (!p) return;
      map.delete(ev.data.requestId);
      if (ev.data.kind === 'error') p.reject(new Error(ev.data.message));
      else p.resolve(ev.data);
    };
    w.onerror = () => stop(new Error('worker error'));
    w.onmessageerror = () => stop(new Error('worker message error'));
    workerRef.current = w;
    return () => stop(new Error('worker stopped'));
  }, []);

  const send = useCallback((req: WorkerRequestBody): Promise<WorkerResponse> => {
    const w = workerRef.current;
    if (!w) return Promise.reject(new Error('worker not ready'));
    const requestId = nextId.current++;
    return new Promise((resolve, reject) => {
      pending.current.set(requestId, { resolve, reject });
      const msg: WorkerRequest = { ...req, requestId };
      try {
        w.postMessage(msg);
      } catch (error) {
        pending.current.delete(requestId);
        reject(error);
      }
    });
  }, []);

  const run = useCallback(
    async (reductionId: string, instance: unknown): Promise<Stage[]> => {
      const r = await send({ kind: 'run', reductionId, instance });
      if (r.kind !== 'run') throw new Error('unexpected response');
      return r.stages;
    },
    [send],
  );

  const solve = useCallback(async (): Promise<ChainSolution> => {
    const r = await send({ kind: 'solve' });
    if (r.kind !== 'solve') throw new Error('unexpected response');
    return r.solution;
  }, [send]);

  return useMemo(() => ({ run, solve }), [run, solve]);
}
