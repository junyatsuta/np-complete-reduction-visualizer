import { z } from 'zod';
import type { ProblemDef } from '../../types';
import { TooLargeError, makeBudget } from '../../errors';
import { checkGraph, edgeId, edgesSchema, graphRefs, isVertexSubset, verticesSchema, type Graph } from '../../shared/graph';
import { withCondition } from '../condition';

/**
 * 最大カット（Karp 1972 の MAX CUT）。辺に整数の重みのあるグラフと目標 k（Karp の W）。
 * 頂点を S と残りに分けて、間をまたぐ辺の重みの合計を k 以上にできるか。
 */
export interface MaxCutInstance extends Graph {
  /** 辺ID → 重み（大きくなりやすいので bigint） */
  weights: Record<string, bigint>;
  k: bigint;
}
/** S に入れる頂点 */
export type MaxCutCertificate = string[];

export const maxCutSchema = z
  .object({ vertices: verticesSchema, edges: edgesSchema, weights: z.record(z.string(), z.bigint()), k: z.bigint() })
  .superRefine((g, ctx) => {
    checkGraph(g, ctx);
    if (g.edges.some(([u, v]) => g.weights[edgeId(u, v)] === undefined)) ctx.addIssue({ code: 'custom', message: 'missing weight' });
    if (Object.keys(g.weights).length !== g.edges.length) ctx.addIssue({ code: 'custom', message: 'extra weight' });
  }) as z.ZodType<MaxCutInstance>;

export function cutWeight(g: MaxCutInstance, side: ReadonlySet<string>): bigint {
  let w = 0n;
  for (const [u, v] of g.edges) if (side.has(u) !== side.has(v)) w += g.weights[edgeId(u, v)];
  return w;
}

const SOLVE_MAX_VERTICES = 20;

export function findMaxCut(g: MaxCutInstance, budget = 2_000_000): string[] | null {
  const n = g.vertices.length;
  if (n > SOLVE_MAX_VERTICES) throw new TooLargeError('max cut: too large');
  const tick = makeBudget(budget, 'max cut');
  // 最初の頂点は S に入れないとしてよい（S と残りを入れ替えてもカットは同じ）
  const half = n === 0 ? 1 : 1 << (n - 1);
  for (let mask = 0; mask < half; mask++) {
    tick();
    const side = new Set(g.vertices.filter((_, i) => i > 0 && mask & (1 << (i - 1))));
    if (cutWeight(g, side) >= g.k) return g.vertices.filter((v) => side.has(v));
  }
  return null;
}

export const maxCutProblem: ProblemDef<MaxCutInstance, MaxCutCertificate> = {
  id: 'max-cut',
  ...withCondition({ ja: '最大カット', en: 'Max Cut' }, { ja: '重み k 以上', en: 'weight ≥ k' }),
  category: 'graph',
  shape: 'graph',
  summary: {
    ja: '頂点を2組に分けて、組をまたぐ辺の重みの合計を k 以上にできるか',
    en: 'Can the vertices be split in two so that the edges between the parts weigh at least k?',
  },
  schema: maxCutSchema,
  verify: (g, s) => Array.isArray(s) && isVertexSubset(g.vertices, s) && cutWeight(g, new Set(s)) >= g.k,
  solveSmall: (g, o) => findMaxCut(g, o?.budget),
  size: (g) => g.vertices.length + g.edges.length,
  refs: (g) => [...graphRefs(g), { kind: 'param', id: 'k' }],
  stats: (g) => [
    { label: { ja: '頂点', en: 'Vertices' }, value: g.vertices.length },
    { label: { ja: '辺', en: 'Edges' }, value: g.edges.length },
    { label: { ja: '目標 k', en: 'Target k' }, value: g.k.toString() },
  ],
};
