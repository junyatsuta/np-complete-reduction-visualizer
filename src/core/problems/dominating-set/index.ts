import type { ProblemDef } from '../../types';
import { makeBudget } from '../../errors';
import { adjacency, graphRefs, isVertexSubset, type Graph } from '../../shared/graph';
import { kGraphSchema, kGraphStats } from '../graph-common';
import { withCondition } from '../condition';

/** 支配集合（Garey & Johnson [GT2] DOMINATING SET）：k 個以下の頂点で、どの頂点も「選んだ頂点か、その隣」にできるか */
export interface DominatingSetInstance extends Graph {
  k: number;
}
export type DominatingSetCertificate = string[];

export function dominates(g: Graph, set: string[]): boolean {
  const s = new Set(set);
  const adj = adjacency(g);
  return g.vertices.every((v) => s.has(v) || [...(adj.get(v) ?? [])].some((u) => s.has(u)));
}

/** k 個以下の支配集合を探す。まだ支配されていない頂点のうち番号の小さいものを、自分か隣のどれかで支配する */
export function findDominatingSet(g: DominatingSetInstance, budget = 2_000_000): string[] | null {
  const tick = makeBudget(budget, 'dominating set');
  const adj = adjacency(g);
  const count = new Map(g.vertices.map((v) => [v, 0]));
  const chosen: string[] = [];
  const add = (v: string, d: number) => {
    count.set(v, (count.get(v) ?? 0) + d);
    for (const u of adj.get(v) ?? []) count.set(u, (count.get(u) ?? 0) + d);
  };
  const search = (): boolean => {
    tick();
    const free = g.vertices.find((v) => count.get(v) === 0);
    if (free === undefined) return true;
    if (chosen.length >= g.k) return false;
    for (const c of [free, ...(adj.get(free) ?? [])]) {
      if (chosen.includes(c)) continue;
      chosen.push(c);
      add(c, 1);
      if (search()) return true;
      add(c, -1);
      chosen.pop();
    }
    return false;
  };
  return search() ? [...chosen] : null;
}

export const dominatingSetProblem: ProblemDef<DominatingSetInstance, DominatingSetCertificate> = {
  id: 'dominating-set',
  ...withCondition({ ja: '支配集合', en: 'Dominating Set' }, { ja: 'k 頂点以下', en: 'size ≤ k' }),
  category: 'graph',
  shape: 'graph',
  summary: {
    ja: 'k 個以下の頂点を選んで、どの頂点も「選んだ頂点か、その隣」にできるか',
    en: 'Can at most k vertices be chosen so that every vertex is chosen or next to a chosen one?',
  },
  schema: kGraphSchema,
  verify: (g, s) => isVertexSubset(g.vertices, s) && s.length <= g.k && dominates(g, s),
  solveSmall: (g, o) => findDominatingSet(g, o?.budget),
  size: (g) => g.vertices.length + g.edges.length,
  refs: (g) => [...graphRefs(g), { kind: 'param', id: 'k' }],
  stats: kGraphStats,
};
