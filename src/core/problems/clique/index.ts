import type { ProblemDef } from '../../types';
import { adjacency, complementEdges, graphRefs, isVertexSubset, type Graph } from '../../shared/graph';
import { findIndependentSet } from '../../shared/solvers';
import { kGraphSchema, kGraphStats } from '../graph-common';
import { withCondition } from '../condition';

export interface CliqueInstance extends Graph {
  k: number;
}
export type CliqueCertificate = string[];

export function isClique(g: Graph, set: string[]): boolean {
  const adj = adjacency(g);
  for (let i = 0; i < set.length; i++)
    for (let j = i + 1; j < set.length; j++) if (!adj.get(set[i])?.has(set[j])) return false;
  return true;
}

export const cliqueProblem: ProblemDef<CliqueInstance, CliqueCertificate> = {
  id: 'clique',
  ...withCondition({ ja: 'クリーク', en: 'Clique' }, { ja: 'k 頂点以上', en: 'size ≥ k' }),
  category: 'graph',
  shape: 'graph',
  summary: {
    ja: 'どの2つも辺で結ばれている k 個の頂点を選べるか',
    en: 'Are there k vertices that are pairwise adjacent?',
  },
  schema: kGraphSchema,
  verify: (g, s) => isVertexSubset(g.vertices, s) && s.length >= g.k && isClique(g, s),
  // クリーク ⇔ 補グラフの独立集合
  solveSmall: (g, o) => findIndependentSet({ vertices: g.vertices, edges: complementEdges(g) }, g.k, o?.budget),
  size: (g) => g.vertices.length + g.edges.length,
  refs: (g) => [...graphRefs(g), { kind: 'param', id: 'k' }],
  stats: kGraphStats,
};
