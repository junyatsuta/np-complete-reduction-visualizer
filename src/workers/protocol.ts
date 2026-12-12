/** Web Worker とのメッセージの型と、Worker の中で行う純粋な処理 */
import { runChain, solveChain, type ChainSolution, type Stage } from '@/core/chain';
import { findReduction, getReduction } from '@/core/registry';
import { checkInput, inputLayout, inputSpecFor } from '@/lib/inputs';
import { SOLVE_BUDGET } from '@/lib/limits';

export type WorkerRequestBody = { kind: 'run'; reductionId: string; instance: unknown } | { kind: 'solve' };

export type WorkerRequest = WorkerRequestBody & { requestId: number };

export type WorkerResponse =
  | { kind: 'run'; requestId: number; stages: Stage[] }
  | { kind: 'solve'; requestId: number; solution: ChainSolution }
  | { kind: 'error'; requestId: number; message: string };

/** 1つの帰着を実行する。入力はサイトの上限を満たしていなければならない */
export function runReduction(reductionId: string, instance: unknown): Stage[] {
  const r = findReduction(reductionId);
  const spec = r && inputSpecFor(r.id);
  if (!r || !spec) throw new Error('unknown reduction');
  if (checkInput(spec, instance).length > 0) throw new Error('invalid input');
  return runChain(r.from, instance, [r.id], inputLayout(spec, instance));
}

export function solveStages(stages: Stage[]): ChainSolution {
  // 念のため、すべての段が登録済みの帰着で作られていることを確かめる
  stages.slice(1).forEach((s) => getReduction(s.reductionId as string));
  return solveChain(stages, { budget: SOLVE_BUDGET });
}
