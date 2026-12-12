import type { ProblemDef } from '../../types';
import { adjacency, graphRefs, graphSchema, isPermutation, type Graph } from '../../shared/graph';
import { findHamiltonianCycle } from '../../shared/solvers';
import { graphStats } from '../graph-common';

export type HamCycleInstance = Graph;
export type HamCycleCertificate = string[];

export const hamCycleProblem: ProblemDef<HamCycleInstance, HamCycleCertificate> = {
  id: 'hamiltonian-cycle',
  name: { ja: 'ハミルトン閉路', en: 'Hamiltonian Cycle' },
  category: 'graph',
  shape: 'graph',
  summary: {
    ja: '全頂点を1回ずつ通って出発点に戻る閉路があるか',
    en: 'Is there a cycle that visits every vertex exactly once?',
  },
  // 3頂点未満の「閉路」は扱わない（ハミルトン経路への帰着が成り立たなくなるため）
  schema: graphSchema.refine((g) => g.vertices.length >= 3, { message: 'at least 3 vertices' }),
  verify: (g, order) => {
    if (g.vertices.length < 3 || !isPermutation(g.vertices, order)) return false;
    const adj = adjacency(g);
    return order.every((v, i) => adj.get(v)?.has(order[(i + 1) % order.length]) ?? false);
  },
  solveSmall: (g, o) => findHamiltonianCycle(g, o?.budget),
  size: (g) => g.vertices.length + g.edges.length,
  refs: graphRefs,
  stats: graphStats,
};
