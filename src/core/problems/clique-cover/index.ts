import type { ProblemDef } from '../../types';
import { adjacency, complementEdges, graphRefs, hasEdge, type Graph } from '../../shared/graph';
import { findColoring } from '../../shared/solvers';
import { kGraphStats } from '../graph-common';
import { isColorAssignment, kGraphAnySchema, type ColoringCertificate } from '../chromatic-number';
import { withCondition } from '../condition';

/** クリーク被覆（Karp 1972 の CLIQUE COVER）：頂点を k 個以下のクリークに分けられるか */
export interface CliqueCoverInstance extends Graph {
  k: number;
}
/** 頂点ID → クリークの番号（0 … k−1）。同じ番号の頂点どうしはすべて隣り合う */
export type CliqueCoverCertificate = ColoringCertificate;

export const cliqueCoverProblem: ProblemDef<CliqueCoverInstance, CliqueCoverCertificate> = {
  id: 'clique-cover',
  ...withCondition({ ja: 'クリーク被覆', en: 'Clique Cover' }, { ja: 'k 個以下のクリーク', en: '≤ k cliques' }),
  category: 'graph',
  shape: 'graph',
  summary: {
    ja: '頂点を k 個以下のグループに分けて、どのグループの中もすべて辺で結ばれているようにできるか',
    en: 'Can the vertices be split into at most k groups, each fully connected?',
  },
  schema: kGraphAnySchema,
  verify: (g, cls) => {
    if (!isColorAssignment(g, g.k, cls)) return false;
    const adj = adjacency(g);
    for (let i = 0; i < g.vertices.length; i++)
      for (let j = i + 1; j < g.vertices.length; j++) {
        const u = g.vertices[i];
        const v = g.vertices[j];
        if (cls[u] === cls[v] && !hasEdge(adj, u, v)) return false;
      }
    return true;
  },
  // クリークに分ける ⇔ 補グラフを塗り分ける
  solveSmall: (g, o) =>
    g.k <= 0 ? (g.vertices.length === 0 ? {} : null) : findColoring({ vertices: g.vertices, edges: complementEdges(g) }, g.k, o?.budget),
  size: (g) => g.vertices.length + g.edges.length,
  refs: (g) => [...graphRefs(g), { kind: 'param', id: 'k' }],
  stats: kGraphStats,
};
