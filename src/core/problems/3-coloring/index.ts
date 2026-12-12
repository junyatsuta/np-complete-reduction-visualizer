import type { ProblemDef } from '../../types';
import { graphRefs, graphSchema, type Graph } from '../../shared/graph';
import { findThreeColoring } from '../../shared/solvers';
import { graphStats } from '../graph-common';

export type ThreeColoringInstance = Graph;
/** 頂点ID → 色（0, 1, 2） */
export type ThreeColoringCertificate = Record<string, number>;

export const threeColoringProblem: ProblemDef<ThreeColoringInstance, ThreeColoringCertificate> = {
  id: '3-coloring',
  name: { ja: 'グラフ3彩色', en: 'Graph 3-Coloring' },
  category: 'graph',
  shape: 'graph',
  summary: {
    ja: '隣り合う頂点が同じ色にならないよう、3色で塗り分けられるか',
    en: 'Can the vertices be colored with 3 colors so that neighbors differ?',
  },
  schema: graphSchema,
  verify: (g, col) => {
    if (typeof col !== 'object' || col === null) return false;
    for (const v of g.vertices) {
      const c = col[v];
      if (c !== 0 && c !== 1 && c !== 2) return false;
    }
    return g.edges.every(([u, v]) => col[u] !== col[v]);
  },
  solveSmall: (g, o) => findThreeColoring(g, o?.budget),
  size: (g) => g.vertices.length + g.edges.length,
  refs: graphRefs,
  stats: graphStats,
};
