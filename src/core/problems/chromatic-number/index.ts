import { z } from 'zod';
import type { ProblemDef } from '../../types';
import { checkGraph, edgesSchema, graphRefs, verticesSchema, type Graph } from '../../shared/graph';
import { findColoring } from '../../shared/solvers';
import { kGraphStats } from '../graph-common';
import { withCondition } from '../condition';

/** 彩色数（Karp 1972 の CHROMATIC NUMBER）：k 色で隣り合う頂点を塗り分けられるか */
export interface ChromaticNumberInstance extends Graph {
  k: number;
}
/** 頂点ID → 色（0 … k−1） */
export type ColoringCertificate = Record<string, number>;

/** 「グラフ＋k」で、k が頂点数を超えてもよいもの（彩色数・クリーク被覆） */
export const kGraphAnySchema = z
  .object({ vertices: verticesSchema, edges: edgesSchema, k: z.number().int().min(0).max(10000) })
  .superRefine((g, ctx) => checkGraph(g, ctx));

/** 各頂点に 0 … k−1 の色が付いているか */
export function isColorAssignment(g: Graph, k: number, col: unknown): col is Record<string, number> {
  if (typeof col !== 'object' || col === null) return false;
  const c = col as Record<string, unknown>;
  return g.vertices.every((v) => Number.isInteger(c[v]) && (c[v] as number) >= 0 && (c[v] as number) < k);
}

export const chromaticNumberProblem: ProblemDef<ChromaticNumberInstance, ColoringCertificate> = {
  id: 'chromatic-number',
  ...withCondition({ ja: '彩色数', en: 'Chromatic Number' }, { ja: 'k 色以下で塗り分け', en: '≤ k colors' }),
  category: 'graph',
  shape: 'graph',
  summary: {
    ja: '隣り合う頂点が同じ色にならないよう、k 色で塗り分けられるか',
    en: 'Can the vertices be colored with k colors so that neighbors differ?',
  },
  schema: kGraphAnySchema,
  verify: (g, col) => isColorAssignment(g, g.k, col) && g.edges.every(([u, v]) => col[u] !== col[v]),
  solveSmall: (g, o) => (g.k <= 0 ? (g.vertices.length === 0 ? {} : null) : findColoring(g, g.k, o?.budget)),
  size: (g) => g.vertices.length + g.edges.length,
  refs: (g) => [...graphRefs(g), { kind: 'param', id: 'k' }],
  stats: kGraphStats,
};
