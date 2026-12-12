import { z } from 'zod';
import type { ProblemDef } from '../../types';
import { TooLargeError, makeBudget } from '../../errors';
import { checkGraph, digraphRefs, edgesSchema, isVertexSubset, verticesSchema, type Digraph, type Edge } from '../../shared/graph';
import { withCondition } from '../condition';

/** 有向グラフ＋k（フィードバック頂点集合・フィードバック辺集合） */
export interface KDigraph extends Digraph {
  k: number;
}

export const kDigraphSchema = z
  .object({ vertices: verticesSchema, arcs: edgesSchema, k: z.number().int().min(0) })
  .superRefine((g, ctx) => checkGraph({ vertices: g.vertices, edges: g.arcs }, ctx, true));

/** 有向閉路がないか（入次数 0 の頂点を順に取り除く） */
export function isAcyclic(vertices: string[], arcs: Edge[]): boolean {
  const indeg = new Map(vertices.map((v) => [v, 0]));
  const out = new Map(vertices.map((v) => [v, [] as string[]]));
  for (const [u, v] of arcs) {
    if (!indeg.has(u) || !indeg.has(v)) continue;
    indeg.set(v, (indeg.get(v) ?? 0) + 1);
    out.get(u)?.push(v);
  }
  const queue = vertices.filter((v) => indeg.get(v) === 0);
  let seen = 0;
  while (queue.length) {
    const v = queue.pop() as string;
    seen++;
    for (const w of out.get(v) ?? []) {
      indeg.set(w, (indeg.get(w) ?? 0) - 1);
      if (indeg.get(w) === 0) queue.push(w);
    }
  }
  return seen === vertices.length;
}

export const kDigraphStats = (g: KDigraph) => [
  { label: { ja: '頂点', en: 'Vertices' }, value: g.vertices.length },
  { label: { ja: '有向辺', en: 'Arcs' }, value: g.arcs.length },
  { label: { ja: '上限 k', en: 'Limit k' }, value: g.k },
];

const SOLVE_MAX_VERTICES = 24;

/** 取り除くと有向閉路がなくなる、k 個以下の頂点（小さい順に総当たり） */
export function findFeedbackVertexSet(g: KDigraph, budget = 2_000_000): string[] | null {
  if (g.vertices.length > SOLVE_MAX_VERTICES) throw new TooLargeError('feedback vertex set: too large');
  const tick = makeBudget(budget, 'feedback vertex set');
  const n = g.vertices.length;
  const pick: number[] = [];
  const test = (): boolean => {
    tick();
    const removed = new Set(pick.map((i) => g.vertices[i]));
    return isAcyclic(
      g.vertices.filter((v) => !removed.has(v)),
      g.arcs.filter(([u, v]) => !removed.has(u) && !removed.has(v)),
    );
  };
  const choose = (from: number, left: number): boolean => {
    if (left === 0) return test();
    for (let i = from; i <= n - left; i++) {
      pick.push(i);
      if (choose(i + 1, left - 1)) return true;
      pick.pop();
    }
    return false;
  };
  for (let size = 0; size <= Math.min(g.k, n); size++) if (choose(0, size)) return pick.map((i) => g.vertices[i]);
  return null;
}

export const feedbackVertexSetProblem: ProblemDef<KDigraph, string[]> = {
  id: 'feedback-vertex-set',
  ...withCondition({ ja: 'フィードバック頂点集合', en: 'Feedback Vertex Set' }, { ja: 'k 頂点以下', en: '≤ k vertices' }),
  category: 'graph',
  shape: 'digraph',
  summary: {
    ja: '有向グラフから k 個以下の頂点を取り除いて、有向閉路をなくせるか',
    en: 'Can removing at most k vertices destroy every directed cycle?',
  },
  schema: kDigraphSchema,
  verify: (g, set) => {
    if (!Array.isArray(set) || !isVertexSubset(g.vertices, set) || set.length > g.k) return false;
    const r = new Set(set);
    return isAcyclic(
      g.vertices.filter((v) => !r.has(v)),
      g.arcs.filter(([u, v]) => !r.has(u) && !r.has(v)),
    );
  },
  solveSmall: (g, o) => findFeedbackVertexSet(g, o?.budget),
  size: (g) => g.vertices.length + g.arcs.length,
  refs: (g) => [...digraphRefs(g), { kind: 'param', id: 'k' }],
  stats: kDigraphStats,
};
