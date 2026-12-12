/** 帰着グラフ（頂点＝問題、辺＝帰着）と経路探索 */
import type { ProblemId } from './types';
import { REDUCTIONS, type AnyReduction } from './registry';

/** 経路＝帰着IDの列 */
export type ReductionPath = string[];

/**
 * from から to への単純経路をすべて列挙する（短い順、同じ長さは登録順）。
 * from === to のときは空の経路1つ。
 */
export function findPaths(from: ProblemId, to: ProblemId, maxLength = 6, reductions: AnyReduction[] = REDUCTIONS): ReductionPath[] {
  if (from === to) return [[]];
  const out: ReductionPath[] = [];
  const visit = (at: ProblemId, visited: Set<ProblemId>, path: string[]) => {
    if (path.length > maxLength) return;
    for (const r of reductions) {
      if (r.from !== at || visited.has(r.to)) continue;
      const next = [...path, r.id];
      if (r.to === to) {
        out.push(next);
        continue;
      }
      visited.add(r.to);
      visit(r.to, visited, next);
      visited.delete(r.to);
    }
  };
  visit(from, new Set([from]), []);
  return out
    .map((p, i) => ({ p, i }))
    .sort((a, b) => a.p.length - b.p.length || a.i - b.i)
    .map(({ p }) => p);
}

/** from から到達できる問題 */
export function reachableFrom(from: ProblemId, reductions: AnyReduction[] = REDUCTIONS): ProblemId[] {
  const seen = new Set<ProblemId>([from]);
  const queue: ProblemId[] = [from];
  while (queue.length > 0) {
    const at = queue.shift() as ProblemId;
    for (const r of reductions)
      if (r.from === at && !seen.has(r.to)) {
        seen.add(r.to);
        queue.push(r.to);
      }
  }
  seen.delete(from);
  return [...seen];
}

/**
 * SAT からの帰着をまだ実装していない問題（オーナーの判断で一時的に許す例外）。
 * 途中の帰着を実装したら、ここから外すこと（src/lib/inputs.test.ts が確かめる）。
 * いまは空：ラテン方陣補完と数独は 3-SAT → 三部グラフの三角形分割 → ラテン方陣補完 でつながった。
 */
export const NOT_YET_FROM_SAT: readonly ProblemId[] = [];

/** SAT から problem までの最短の帰着の列（problem が SAT なら空）。届かなければ null */
export function pathFromSat(problem: ProblemId, reductions: AnyReduction[] = REDUCTIONS): ReductionPath | null {
  return findPaths('sat', problem, 6, reductions)[0] ?? null;
}
