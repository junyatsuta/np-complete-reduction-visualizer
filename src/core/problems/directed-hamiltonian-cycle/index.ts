import type { ProblemDef } from '../../types';
import { digraphRefs, digraphSchema, isPermutation, outAdjacency, type Digraph } from '../../shared/graph';
import { findDirectedHamiltonianCycle } from '../../shared/solvers';

export type DirectedHamCycleInstance = Digraph;
/** 頂点を訪れる順（最後の頂点から最初の頂点へ戻る） */
export type DirectedHamCycleCertificate = string[];

export const directedHamCycleProblem: ProblemDef<DirectedHamCycleInstance, DirectedHamCycleCertificate> = {
  id: 'directed-hamiltonian-cycle',
  name: { ja: '有向ハミルトン閉路', en: 'Directed Hamiltonian Cycle' },
  category: 'graph',
  shape: 'digraph',
  summary: {
    ja: '有向グラフで、矢印に沿って全頂点を1回ずつ通って戻れるか',
    en: 'Is there a directed cycle visiting every vertex exactly once?',
  },
  schema: digraphSchema.refine((g) => g.vertices.length >= 2, { message: 'at least 2 vertices' }),
  verify: (g, order) => {
    if (g.vertices.length < 2 || !isPermutation(g.vertices, order)) return false;
    const out = outAdjacency(g);
    return order.every((v, i) => out.get(v)?.has(order[(i + 1) % order.length]) ?? false);
  },
  solveSmall: (g, o) => findDirectedHamiltonianCycle(g, o?.budget),
  size: (g) => g.vertices.length + g.arcs.length,
  refs: digraphRefs,
  stats: (g) => [
    { label: { ja: '頂点', en: 'Vertices' }, value: g.vertices.length },
    { label: { ja: '有向辺', en: 'Arcs' }, value: g.arcs.length },
  ],
};
