import type { ProblemDef } from '../../types';
import { makeBudget } from '../../errors';
import { adjacency, graphRefs, graphSchema, type Graph } from '../../shared/graph';
import { graphStats } from '../graph-common';

/**
 * 三角形への分割（Garey & Johnson [GT11] PARTITION INTO TRIANGLES）。
 * 頂点が 3q 個のグラフを、互いに交わらない q 個の三角形に分けられるか。
 */
export type TrianglePartitionInstance = Graph;
/** 三角形（頂点3つの組）の並び */
export type TrianglePartitionCertificate = string[][];

export function isTrianglePartition(g: Graph, tris: unknown): boolean {
  if (!Array.isArray(tris) || g.vertices.length % 3 !== 0) return false;
  const adj = adjacency(g);
  const vs = new Set(g.vertices);
  const used = new Set<string>();
  for (const t of tris as unknown[]) {
    if (!Array.isArray(t) || t.length !== 3) return false;
    for (const v of t as unknown[]) {
      if (typeof v !== 'string' || !vs.has(v) || used.has(v)) return false;
      used.add(v);
    }
    const [a, b, c] = t as string[];
    if (!adj.get(a)?.has(b) || !adj.get(b)?.has(c) || !adj.get(a)?.has(c)) return false;
  }
  return used.size === g.vertices.length;
}

/** まだ使っていない頂点のうち、入れる三角形の候補が最も少ないものから決める */
export function findTrianglePartition(g: Graph, budget = 2_000_000): string[][] | null {
  if (g.vertices.length % 3 !== 0) return null;
  const tick = makeBudget(budget, 'partition into triangles');
  const adj = adjacency(g);
  const order = new Map(g.vertices.map((v, i) => [v, i]));
  const used = new Set<string>();
  const out: string[][] = [];
  const trianglesAt = (v: string): string[][] => {
    const ns = [...(adj.get(v) ?? [])].filter((u) => !used.has(u)).sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
    const ts: string[][] = [];
    for (let i = 0; i < ns.length; i++) for (let j = i + 1; j < ns.length; j++) if (adj.get(ns[i])?.has(ns[j])) ts.push([v, ns[i], ns[j]]);
    return ts;
  };
  const search = (): boolean => {
    tick();
    let best: string[][] | null = null;
    for (const v of g.vertices) {
      if (used.has(v)) continue;
      // 三角形の候補を数える手間も手数に数える
      tick();
      const ts = trianglesAt(v);
      if (best === null || ts.length < best.length) best = ts;
      if (ts.length === 0) return false;
    }
    if (best === null) return true;
    for (const t of best) {
      t.forEach((v) => used.add(v));
      out.push(t);
      if (search()) return true;
      out.pop();
      t.forEach((v) => used.delete(v));
    }
    return false;
  };
  return search() ? out : null;
}

export const trianglePartitionProblem: ProblemDef<TrianglePartitionInstance, TrianglePartitionCertificate> = {
  id: 'partition-into-triangles',
  name: { ja: '三角形への分割', en: 'Partition into Triangles' },
  category: 'graph',
  shape: 'graph',
  summary: {
    ja: 'グラフの頂点を、互いに重ならない三角形に分けられるか',
    en: 'Can the vertices be split into disjoint triangles?',
  },
  schema: graphSchema,
  verify: (g, tris) => isTrianglePartition(g, tris),
  solveSmall: (g, o) => findTrianglePartition(g, o?.budget),
  size: (g) => g.vertices.length + g.edges.length,
  refs: graphRefs,
  stats: graphStats,
};
