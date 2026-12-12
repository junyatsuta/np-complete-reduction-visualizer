import { z } from 'zod';
import type { ProblemDef } from '../../types';
import { TooLargeError, makeBudget } from '../../errors';
import { checkGraph, edgeId, edgesSchema, graphRefs, verticesSchema, type Edge, type Graph } from '../../shared/graph';
import { withCondition } from '../condition';

/**
 * シュタイナー木（Karp 1972 の STEINER TREE）。辺に重みのあるグラフ、残したい頂点の集合 R、上限 k。
 * R をすべて含む部分木で、重みの合計が k 以下のものがあるか。重みは 0 以上の整数にしている。
 */
export interface SteinerTreeInstance extends Graph {
  /** 辺ID（edgeId(u, v)）→ 重み */
  weights: Record<string, number>;
  /** 木に必ず含める頂点（ターミナル） */
  terminals: string[];
  k: number;
}
/** 木に使う辺のID */
export type SteinerTreeCertificate = string[];

export const steinerTreeSchema = z
  .object({
    vertices: verticesSchema,
    edges: edgesSchema,
    weights: z.record(z.string(), z.number().int().min(0)),
    terminals: z.array(z.string()),
    k: z.number().int().min(0),
  })
  .superRefine((g, ctx) => {
    checkGraph(g, ctx);
    const vs = new Set(g.vertices);
    if (g.terminals.some((t) => !vs.has(t)) || new Set(g.terminals).size !== g.terminals.length)
      ctx.addIssue({ code: 'custom', message: 'bad terminals' });
    if (g.edges.some(([u, v]) => g.weights[edgeId(u, v)] === undefined)) ctx.addIssue({ code: 'custom', message: 'missing weight' });
    if (Object.keys(g.weights).length !== g.edges.length) ctx.addIssue({ code: 'custom', message: 'extra weight' });
  });

/** 辺の集まりが木になっていて、R をすべて含むなら、その重みの合計。そうでなければ null */
export function treeWeight(g: SteinerTreeInstance, ids: unknown): number | null {
  if (!Array.isArray(ids)) return null;
  const byId = new Map<string, Edge>(g.edges.map(([u, v]) => [edgeId(u, v), [u, v]]));
  const chosen: Edge[] = [];
  const seen = new Set<string>();
  for (const x of ids as unknown[]) {
    if (typeof x !== 'string' || seen.has(x)) return null;
    const e = byId.get(x);
    if (!e) return null;
    seen.add(x);
    chosen.push(e);
  }
  const nodes = new Set<string>(g.terminals);
  for (const [u, v] of chosen) nodes.add(u).add(v);
  if (nodes.size === 0) return 0;
  if (chosen.length !== nodes.size - 1) return null;
  // 辺の数が頂点数 − 1 で連結なら木
  const parent = new Map([...nodes].map((v) => [v, v]));
  const find = (v: string): string => {
    let r = v;
    while (parent.get(r) !== r) r = parent.get(r) as string;
    parent.set(v, r);
    return r;
  };
  let parts = nodes.size;
  for (const [u, v] of chosen) {
    const a = find(u);
    const b = find(v);
    if (a === b) return null;
    parent.set(a, b);
    parts--;
  }
  if (parts !== 1) return null;
  return chosen.reduce((s, [u, v]) => s + g.weights[edgeId(u, v)], 0);
}

const SOLVE_MAX_STEINER = 16;

/** R 以外の頂点の選び方を総当たりし、選んだ頂点と R の上の最小全域木を比べる */
export function findSteinerTree(g: SteinerTreeInstance, budget = 2_000_000): string[] | null {
  const term = new Set(g.terminals);
  const others = g.vertices.filter((v) => !term.has(v));
  if (others.length > SOLVE_MAX_STEINER) throw new TooLargeError('steiner tree: too many non-terminals');
  const tick = makeBudget(budget, 'steiner tree');
  if (g.terminals.length <= 1) return [];
  const sorted = [...g.edges].sort((a, b) => g.weights[edgeId(...a)] - g.weights[edgeId(...b)]);
  let best: { w: number; ids: string[] } | null = null;
  for (let mask = 0; mask < 1 << others.length; mask++) {
    tick();
    const nodes = new Set(term);
    others.forEach((v, i) => mask & (1 << i) && nodes.add(v));
    const parent = new Map([...nodes].map((v) => [v, v]));
    const find = (v: string): string => {
      let r = v;
      while (parent.get(r) !== r) r = parent.get(r) as string;
      return r;
    };
    let parts = nodes.size;
    let w = 0;
    const ids: string[] = [];
    for (const [u, v] of sorted) {
      if (!nodes.has(u) || !nodes.has(v)) continue;
      const a = find(u);
      const b = find(v);
      if (a === b) continue;
      parent.set(a, b);
      parts--;
      w += g.weights[edgeId(u, v)];
      ids.push(edgeId(u, v));
    }
    if (parts === 1 && (best === null || w < best.w)) best = { w, ids };
  }
  if (best === null || best.w > g.k) return null;
  const order = new Map(g.edges.map(([u, v], i) => [edgeId(u, v), i]));
  return best.ids.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
}

export const steinerTreeProblem: ProblemDef<SteinerTreeInstance, SteinerTreeCertificate> = {
  id: 'steiner-tree',
  ...withCondition({ ja: 'シュタイナー木', en: 'Steiner Tree' }, { ja: '重み k 以下', en: 'weight ≤ k' }),
  category: 'graph',
  shape: 'graph',
  summary: {
    ja: '印の付いた頂点をすべてつなぐ木を、辺の重みの合計 k 以下で作れるか',
    en: 'Is there a tree connecting all marked vertices with total weight at most k?',
  },
  schema: steinerTreeSchema,
  verify: (g, ids) => {
    const w = treeWeight(g, ids);
    return w !== null && w <= g.k;
  },
  solveSmall: (g, o) => findSteinerTree(g, o?.budget),
  size: (g) => g.vertices.length + g.edges.length,
  refs: (g) => [...graphRefs(g), { kind: 'param', id: 'k' }],
  stats: (g) => [
    { label: { ja: '頂点', en: 'Vertices' }, value: g.vertices.length },
    { label: { ja: '辺', en: 'Edges' }, value: g.edges.length },
    { label: { ja: '印の頂点', en: 'Terminals' }, value: g.terminals.length },
    { label: { ja: '上限 k', en: 'Limit k' }, value: g.k },
  ],
};
