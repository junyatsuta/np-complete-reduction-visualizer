import type { ProblemDef } from '../../types';
import { edgeId, graphRefs, graphSchema, type Graph } from '../../shared/graph';
import { findEdgeThreeColoringOf } from '../../shared/edge-coloring';
import { graphStats } from '../graph-common';

export type EdgeThreeColoringInstance = Graph;
/** 辺ID（`u--v`、インスタンスの辺の向きのまま）→ 色（0, 1, 2） */
export type EdgeThreeColoringCertificate = Record<string, number>;

export function verifyEdgeThreeColoring(g: Graph, col: EdgeThreeColoringCertificate): boolean {
  if (typeof col !== 'object' || col === null) return false;
  const used = new Map<string, Set<number>>();
  for (const [u, v] of g.edges) {
    const c = col[edgeId(u, v)];
    if (c !== 0 && c !== 1 && c !== 2) return false;
    for (const x of [u, v]) {
      const s = used.get(x) ?? new Set<number>();
      if (s.has(c)) return false;
      s.add(c);
      used.set(x, s);
    }
  }
  return true;
}

export function findEdgeThreeColoring(g: Graph, budget?: number): EdgeThreeColoringCertificate | null {
  const r = findEdgeThreeColoringOf(g.edges, budget);
  if (!r) return null;
  return Object.fromEntries(g.edges.map(([u, v], i) => [edgeId(u, v), r[i]]));
}

export const edgeThreeColoringProblem: ProblemDef<EdgeThreeColoringInstance, EdgeThreeColoringCertificate> = {
  id: 'edge-3-coloring',
  name: { ja: '辺の3彩色', en: 'Edge 3-Coloring' },
  category: 'graph',
  shape: 'graph',
  summary: {
    ja: '同じ頂点に集まる辺が同じ色にならないよう、辺を3色で塗り分けられるか',
    en: 'Can the edges be colored with 3 colors so that edges sharing a vertex differ?',
  },
  schema: graphSchema,
  verify: verifyEdgeThreeColoring,
  solveSmall: (g, o) => findEdgeThreeColoring(g, o?.budget),
  size: (g) => g.vertices.length + g.edges.length,
  refs: graphRefs,
  stats: graphStats,
};
