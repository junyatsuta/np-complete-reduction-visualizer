import type { ProblemDef } from '../../types';
import { adjacency, graphRefs, isVertexSubset, type Graph } from '../../shared/graph';
import { findIndependentSet } from '../../shared/solvers';
import { kGraphSchema, kGraphStats } from '../graph-common';
import { withCondition } from '../condition';

export interface IndependentSetInstance extends Graph {
  k: number;
}
/** 選んだ頂点の集合 */
export type IndependentSetCertificate = string[];

export function isIndependent(g: Graph, set: string[]): boolean {
  const adj = adjacency(g);
  for (let i = 0; i < set.length; i++)
    for (let j = i + 1; j < set.length; j++) if (adj.get(set[i])?.has(set[j])) return false;
  return true;
}

export const independentSetProblem: ProblemDef<IndependentSetInstance, IndependentSetCertificate> = {
  id: 'independent-set',
  ...withCondition({ ja: '独立集合', en: 'Independent Set' }, { ja: 'k 頂点以上', en: 'size ≥ k' }),
  category: 'graph',
  shape: 'graph',
  summary: {
    ja: 'どの2つも辺で結ばれていない k 個の頂点を選べるか',
    en: 'Are there k vertices, no two of which are adjacent?',
  },
  schema: kGraphSchema,
  verify: (g, s) => isVertexSubset(g.vertices, s) && s.length >= g.k && isIndependent(g, s),
  solveSmall: (g, o) => findIndependentSet(g, g.k, o?.budget),
  size: (g) => g.vertices.length + g.edges.length,
  refs: (g) => [...graphRefs(g), { kind: 'param', id: 'k' }],
  stats: kGraphStats,
};
