import { z } from 'zod';
import type { ProblemDef } from '../../types';
import { makeBudget } from '../../errors';
import { checkGraph, edgeId, edgesSchema, graphRefs, isPermutation, verticesSchema, type Graph } from '../../shared/graph';
import { withCondition } from '../condition';

/**
 * 巡回セールスマン問題（決定版、Garey & Johnson [ND22] TRAVELING SALESMAN）。
 * 辺に正の長さのあるグラフで、全頂点を1回ずつ回って戻る巡回路のうち、長さの合計が k 以下のものがあるか。
 * 教科書どおり完全グラフを想定するが、ここでは辺のない2頂点の間は通れないものとして扱う。
 */
export interface TspInstance extends Graph {
  /** 辺ID（edgeId(u, v)）→ 長さ */
  weights: Record<string, number>;
  k: number;
}
/** 頂点を訪れる順（最後の頂点から最初の頂点へ戻る） */
export type TspCertificate = string[];

export const tspSchema = z
  .object({
    vertices: verticesSchema,
    edges: edgesSchema,
    weights: z.record(z.string(), z.number().int().min(1)),
    k: z.number().int().min(0),
  })
  .superRefine((g, ctx) => {
    checkGraph(g, ctx);
    if (g.vertices.length < 3) ctx.addIssue({ code: 'custom', message: 'at least 3 vertices' });
    if (g.edges.some(([u, v]) => g.weights[edgeId(u, v)] === undefined)) ctx.addIssue({ code: 'custom', message: 'missing weight' });
    if (Object.keys(g.weights).length !== g.edges.length) ctx.addIssue({ code: 'custom', message: 'extra weight' });
  });

/** 頂点の組 → 長さ（どちら向きでも引ける） */
export function weightMap(g: TspInstance): Map<string, number> {
  const w = new Map<string, number>();
  for (const [u, v] of g.edges) {
    const x = g.weights[edgeId(u, v)];
    w.set(`${u}\u0000${v}`, x);
    w.set(`${v}\u0000${u}`, x);
  }
  return w;
}

/** 巡回路の長さ（通れない区間があれば null） */
export function tourLength(g: TspInstance, order: unknown): number | null {
  if (!Array.isArray(order) || g.vertices.length < 3 || !isPermutation(g.vertices, order as string[])) return null;
  const w = weightMap(g);
  let total = 0;
  for (let i = 0; i < order.length; i++) {
    const x = w.get(`${order[i]}\u0000${order[(i + 1) % order.length]}`);
    if (x === undefined) return null;
    total += x;
  }
  return total;
}

/** 長さ k 以下の巡回路を探す（最初の頂点を固定して深さ優先。長さが k を超えたら打ち切る） */
export function findTour(g: TspInstance, budget = 2_000_000): string[] | null {
  const n = g.vertices.length;
  if (n < 3) return null;
  const tick = makeBudget(budget, 'traveling salesman');
  const w = weightMap(g);
  const start = g.vertices[0];
  const path = [start];
  const used = new Set(path);
  const dfs = (len: number): boolean => {
    tick();
    const last = path[path.length - 1];
    if (path.length === n) {
      const back = w.get(`${last}\u0000${start}`);
      return back !== undefined && len + back <= g.k;
    }
    for (const v of g.vertices) {
      if (used.has(v)) continue;
      const x = w.get(`${last}\u0000${v}`);
      if (x === undefined || len + x > g.k) continue;
      used.add(v);
      path.push(v);
      if (dfs(len + x)) return true;
      path.pop();
      used.delete(v);
    }
    return false;
  };
  return dfs(0) ? [...path] : null;
}

export const tspProblem: ProblemDef<TspInstance, TspCertificate> = {
  id: 'tsp',
  ...withCondition({ ja: '巡回セールスマン問題', en: 'Traveling Salesman' }, { ja: '長さ k 以下の巡回路', en: 'tour of length ≤ k' }),
  category: 'graph',
  shape: 'graph',
  summary: {
    ja: '全部の町を1回ずつ回って戻る道のりを、合計 k 以下にできるか',
    en: 'Is there a tour through every city of total length at most k?',
  },
  schema: tspSchema,
  verify: (g, order) => {
    const len = tourLength(g, order);
    return len !== null && len <= g.k;
  },
  solveSmall: (g, o) => findTour(g, o?.budget),
  size: (g) => g.vertices.length + g.edges.length,
  refs: (g) => [...graphRefs(g), { kind: 'param', id: 'k' }],
  stats: (g) => [
    { label: { ja: '町（頂点）', en: 'Cities' }, value: g.vertices.length },
    { label: { ja: '道（辺）', en: 'Roads' }, value: g.edges.length },
    { label: { ja: '上限 k', en: 'Bound k' }, value: g.k },
  ],
};
