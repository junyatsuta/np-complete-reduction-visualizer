import type { ProblemDef } from '../../types';
import { adjacency, graphRefs, graphSchema, isPermutation, type Graph } from '../../shared/graph';
import { findHamiltonianPath } from '../../shared/solvers';
import { graphStats } from '../graph-common';

export type HamPathInstance = Graph;
export type HamPathCertificate = string[];

export const hamPathProblem: ProblemDef<HamPathInstance, HamPathCertificate> = {
  id: 'hamiltonian-path',
  name: { ja: 'ハミルトン経路', en: 'Hamiltonian Path' },
  category: 'graph',
  shape: 'graph',
  summary: {
    ja: '全頂点をちょうど1回ずつ通る道があるか（始点・終点は自由）',
    en: 'Is there a path that visits every vertex exactly once?',
  },
  schema: graphSchema,
  verify: (g, order) => {
    if (g.vertices.length === 0 || !isPermutation(g.vertices, order)) return false;
    const adj = adjacency(g);
    return order.every((v, i) => i === order.length - 1 || (adj.get(v)?.has(order[i + 1]) ?? false));
  },
  solveSmall: (g, o) => findHamiltonianPath(g, o?.budget),
  size: (g) => g.vertices.length + g.edges.length,
  refs: graphRefs,
  stats: graphStats,
};
