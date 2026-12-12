import type { ProblemDef } from '../../types';
import { digraphRefs, digraphSchema, isPermutation, outAdjacency, type Digraph } from '../../shared/graph';
import { findDirectedHamiltonianPath } from '../../shared/solvers';

/**
 * 有向ハミルトン経路。矢印に沿って全頂点をちょうど1回ずつ通る道があるか。
 * 無向のハミルトン経路と同じく、始点・終点は決めない（Sipser の HAMPATH は始点 s・終点 t を与える版）。
 */
export type DirectedHamPathInstance = Digraph;
/** 頂点を訪れる順 */
export type DirectedHamPathCertificate = string[];

export const directedHamPathProblem: ProblemDef<DirectedHamPathInstance, DirectedHamPathCertificate> = {
  id: 'directed-hamiltonian-path',
  name: { ja: '有向ハミルトン経路', en: 'Directed Hamiltonian Path' },
  category: 'graph',
  shape: 'digraph',
  summary: {
    ja: '有向グラフで、矢印に沿って全頂点を1回ずつ通る道があるか（始点・終点は自由）',
    en: 'Is there a directed path that visits every vertex exactly once?',
  },
  schema: digraphSchema,
  verify: (g, order) => {
    if (g.vertices.length === 0 || !isPermutation(g.vertices, order)) return false;
    const out = outAdjacency(g);
    return order.every((v, i) => i === order.length - 1 || (out.get(v)?.has(order[i + 1]) ?? false));
  },
  solveSmall: (g, o) => findDirectedHamiltonianPath(g, o?.budget),
  size: (g) => g.vertices.length + g.arcs.length,
  refs: digraphRefs,
  stats: (g) => [
    { label: { ja: '頂点', en: 'Vertices' }, value: g.vertices.length },
    { label: { ja: '有向辺', en: 'Arcs' }, value: g.arcs.length },
  ],
};
