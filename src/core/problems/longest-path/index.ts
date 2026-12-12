import type { ProblemDef } from '../../types';
import { makeBudget } from '../../errors';
import { adjacency, graphRefs, type Graph } from '../../shared/graph';
import { kGraphSchema, kGraphStats } from '../graph-common';
import { withCondition } from '../condition';

/**
 * 最長路（Garey & Johnson [ND29] LONGEST PATH の、始点・終点を決めない版）。
 * 同じ頂点を2度通らない道で、辺を k 本以上使うものがあるか。
 */
export interface LongestPathInstance extends Graph {
  k: number;
}
/** 道の頂点を順に並べたもの */
export type LongestPathCertificate = string[];

export function isSimplePath(g: Graph, order: unknown): order is string[] {
  if (!Array.isArray(order) || order.length === 0) return false;
  const vs = new Set(g.vertices);
  const seen = new Set<string>();
  for (const v of order as unknown[]) {
    if (typeof v !== 'string' || !vs.has(v) || seen.has(v)) return false;
    seen.add(v);
  }
  const adj = adjacency(g);
  return (order as string[]).every((v, i) => i === order.length - 1 || (adj.get(v)?.has(order[i + 1] as string) ?? false));
}

/** 辺 k 本以上の道を探す（頂点数 k+1 に届いたら止める） */
export function findLongPath(g: LongestPathInstance, budget = 2_000_000): string[] | null {
  if (g.vertices.length === 0) return null;
  if (g.k === 0) return [g.vertices[0]];
  const tick = makeBudget(budget, 'longest path');
  const adj = adjacency(g);
  const path: string[] = [];
  const used = new Set<string>();
  const dfs = (v: string): boolean => {
    tick();
    path.push(v);
    used.add(v);
    if (path.length - 1 >= g.k) return true;
    for (const u of adj.get(v) ?? []) if (!used.has(u) && dfs(u)) return true;
    path.pop();
    used.delete(v);
    return false;
  };
  for (const s of g.vertices) if (dfs(s)) return [...path];
  return null;
}

export const longestPathProblem: ProblemDef<LongestPathInstance, LongestPathCertificate> = {
  id: 'longest-path',
  ...withCondition({ ja: '最長路', en: 'Longest Path' }, { ja: '辺 k 本以上の経路', en: 'path with ≥ k edges' }),
  category: 'graph',
  shape: 'graph',
  summary: {
    ja: '同じ頂点を2度通らずに、辺を k 本以上たどれるか',
    en: 'Is there a simple path with at least k edges?',
  },
  schema: kGraphSchema,
  verify: (g, order) => isSimplePath(g, order) && order.length - 1 >= g.k,
  solveSmall: (g, o) => findLongPath(g, o?.budget),
  size: (g) => g.vertices.length + g.edges.length,
  refs: (g) => [...graphRefs(g), { kind: 'param', id: 'k' }],
  stats: kGraphStats,
};
