import type { ProblemDef } from '../../types';
import { graphRefs, isVertexSubset, type Graph } from '../../shared/graph';
import { findIndependentSet } from '../../shared/solvers';
import { kGraphSchema, kGraphStats } from '../graph-common';
import { withCondition } from '../condition';

export interface VertexCoverInstance extends Graph {
  k: number;
}
export type VertexCoverCertificate = string[];

export function isCover(g: Graph, set: string[]): boolean {
  const s = new Set(set);
  return g.edges.every(([u, v]) => s.has(u) || s.has(v));
}

export const vertexCoverProblem: ProblemDef<VertexCoverInstance, VertexCoverCertificate> = {
  id: 'vertex-cover',
  ...withCondition({ ja: '頂点被覆', en: 'Vertex Cover' }, { ja: 'k 頂点以下', en: 'size ≤ k' }),
  category: 'graph',
  shape: 'graph',
  summary: {
    ja: 'k 個以下の頂点で、すべての辺の少なくとも一方の端を押さえられるか',
    en: 'Can at most k vertices touch every edge?',
  },
  schema: kGraphSchema,
  verify: (g, s) => isVertexSubset(g.vertices, s) && s.length <= g.k && isCover(g, s),
  solveSmall: (g, o) => {
    // 頂点被覆 C ⇔ V\C が独立集合
    const is = findIndependentSet(g, g.vertices.length - g.k, o?.budget);
    if (is === null) return null;
    const inIs = new Set(is);
    return g.vertices.filter((v) => !inIs.has(v));
  },
  size: (g) => g.vertices.length + g.edges.length,
  refs: (g) => [...graphRefs(g), { kind: 'param', id: 'k' }],
  stats: kGraphStats,
};
