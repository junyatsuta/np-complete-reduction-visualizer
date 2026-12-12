import { z } from 'zod';
import type { Point, ProblemDef } from '../../types';
import { checkGraph, edgesSchema, graphRefs, verticesSchema, type Graph } from '../../shared/graph';
import { findThreeColoring } from '../../shared/solvers';
import { findDrawingConflict } from '../../shared/geometry';
import { threeColoringProblem, type ThreeColoringCertificate } from '../3-coloring';
import { graphStats } from '../graph-common';

/**
 * 平面グラフの3彩色（Garey, Johnson & Stockmeyer 1976 の PLANAR GRAPH 3-COLORABILITY）。
 * 平面的であることを多項式時間で確かめられるよう、辺が交わらない直線の描き方（頂点の座標）を一緒に持つ。
 */
export interface PlanarGraphInstance extends Graph {
  positions: Record<string, Point>;
}
export type Planar3ColoringCertificate = ThreeColoringCertificate;

const finite = z.number().refine((x) => Number.isFinite(x));

export const planarGraphSchema = z
  .object({
    vertices: verticesSchema,
    edges: edgesSchema,
    positions: z.record(z.string(), z.object({ x: finite, y: finite })),
  })
  .superRefine((g, ctx) => {
    checkGraph(g, ctx);
    if (g.vertices.some((v) => g.positions[v] === undefined)) {
      ctx.addIssue({ code: 'custom', message: 'missing position' });
      return;
    }
    const conflict = findDrawingConflict(g.vertices, g.edges, g.positions);
    if (conflict) ctx.addIssue({ code: 'custom', message: `not a planar drawing: ${conflict}` });
  }) as z.ZodType<PlanarGraphInstance>;

export const planar3ColoringProblem: ProblemDef<PlanarGraphInstance, Planar3ColoringCertificate> = {
  id: 'planar-3-coloring',
  name: { ja: '平面グラフの3彩色', en: 'Planar Graph 3-Coloring' },
  category: 'graph',
  shape: 'graph',
  summary: {
    ja: '辺を交差させずに描けるグラフを、隣り合う頂点が同じ色にならないよう3色で塗り分けられるか',
    en: 'Can a graph drawn without crossings be colored with 3 colors so that neighbors differ?',
  },
  schema: planarGraphSchema,
  verify: (g, col) => threeColoringProblem.verify(g, col),
  solveSmall: (g, o) => findThreeColoring(g, o?.budget),
  size: (g) => g.vertices.length + g.edges.length,
  refs: graphRefs,
  stats: graphStats,
};
