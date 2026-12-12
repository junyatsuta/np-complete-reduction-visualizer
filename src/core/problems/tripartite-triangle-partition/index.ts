import { z } from 'zod';
import type { ProblemDef } from '../../types';
import { makeBudget } from '../../errors';
import { adjacency, checkGraph, edgesSchema, graphRefs, verticesSchema, type Graph } from '../../shared/graph';
import { graphStats } from '../graph-common';

/** 三部グラフ。part は頂点ID → グループ（0, 1, 2）。辺は異なるグループの頂点を結ぶ */
export interface TripartiteGraph extends Graph {
  part: Record<string, number>;
}
export type Triangle = [string, string, string];
/** 辺を三角形に分けたもの（どの辺もちょうど1つの三角形に入る） */
export type TrianglePartition = Triangle[];

const pairKey = (u: string, v: string): string => (u < v ? `${u}\u0000${v}` : `${v}\u0000${u}`);

export const tripartiteSchema = z
  .object({ vertices: verticesSchema, edges: edgesSchema, part: z.record(z.string(), z.number().int().min(0).max(2)) })
  .superRefine((g, ctx) => {
    checkGraph(g, ctx);
    const vs = new Set(g.vertices);
    for (const v of g.vertices)
      if (!Object.prototype.hasOwnProperty.call(g.part, v)) ctx.addIssue({ code: 'custom', message: `vertex ${v} has no part` });
    for (const k of Object.keys(g.part)) if (!vs.has(k)) ctx.addIssue({ code: 'custom', message: `unknown vertex ${k} in part` });
    for (const [u, v] of g.edges)
      if (g.part[u] === g.part[v]) {
        ctx.addIssue({ code: 'custom', message: `edge ${u}-${v} inside one part` });
        return;
      }
  }) as z.ZodType<TripartiteGraph>;

/**
 * 「ほかの2つのグループへ出す辺の数がそろっていない」頂点（Colbourn の uniform でない頂点）。
 * 三角形に分けられるグラフでは、どの頂点もそろっている（三角形は、ほかの2グループに1本ずつ辺を使う）。
 */
export function nonUniformVertices(g: TripartiteGraph): string[] {
  const deg = new Map(g.vertices.map((v) => [v, [0, 0, 0]]));
  for (const [u, v] of g.edges) {
    const du = deg.get(u);
    const dv = deg.get(v);
    if (du) du[g.part[v]]++;
    if (dv) dv[g.part[u]]++;
  }
  return g.vertices.filter((v) => {
    const d = deg.get(v) as number[];
    const others = [0, 1, 2].filter((p) => p !== g.part[v]);
    return d[others[0]] !== d[others[1]];
  });
}

export const isUniform = (g: TripartiteGraph): boolean => nonUniformVertices(g).length === 0;

/** 証拠の検証：どの三角形も3本の辺がそろい、すべての辺がちょうど1回ずつ使われる */
export function verifyTrianglePartition(g: Graph, cert: unknown): boolean {
  if (!Array.isArray(cert) || cert.length * 3 !== g.edges.length) return false;
  const edges = new Set(g.edges.map(([u, v]) => pairKey(u, v)));
  const used = new Set<string>();
  for (const t of cert as unknown[]) {
    if (!Array.isArray(t) || t.length !== 3 || !t.every((x) => typeof x === 'string')) return false;
    const [a, b, c] = t as Triangle;
    for (const k of [pairKey(a, b), pairKey(b, c), pairKey(a, c)]) {
      if (!edges.has(k) || used.has(k)) return false;
      used.add(k);
    }
  }
  return used.size === edges.size;
}

/**
 * 辺を三角形に分ける（完全被覆の探索）。
 * 「まだ覆われていない辺のうち、使える三角形が最も少ないもの」から決めていく。
 * Holyer の格子では、ほとんどの辺の候補が1つに絞られるので速い。
 */
export function findTrianglePartition(g: Graph, budget = 2_000_000): TrianglePartition | null {
  const tick = makeBudget(budget, 'triangle partition');
  const order = new Map(g.vertices.map((v, i) => [v, i]));
  const edgeIndex = new Map<string, number>();
  g.edges.forEach(([u, v], i) => edgeIndex.set(pairKey(u, v), i));
  const adj = adjacency(g);

  // 三角形を列挙する（頂点の並びの順で1回ずつ）
  const tris: Triangle[] = [];
  const triEdges: number[][] = [];
  const byEdge: number[][] = g.edges.map(() => []);
  for (const [x, y] of g.edges) {
    const [u, v] = (order.get(x) as number) < (order.get(y) as number) ? [x, y] : [y, x];
    for (const w of adj.get(u) ?? []) {
      if ((order.get(w) as number) <= (order.get(v) as number) || !adj.get(v)?.has(w)) continue;
      const es = [pairKey(u, v), pairKey(v, w), pairKey(u, w)].map((k) => edgeIndex.get(k) as number);
      const t = tris.length;
      tris.push([u, v, w]);
      triEdges.push(es);
      for (const e of es) byEdge[e].push(t);
    }
  }

  const m = g.edges.length;
  if (m % 3 !== 0) return null;
  const covered = new Uint8Array(m);
  /** 三角形に含まれる、覆い済みの辺の数（0 なら使える） */
  const blocked = new Uint8Array(tris.length);
  /** 辺ごとの、使える三角形の数 */
  const live = Int32Array.from(byEdge, (ts) => ts.length);
  const chosen: number[] = [];

  const cover = (t: number) => {
    for (const e of triEdges[t]) {
      covered[e] = 1;
      for (const s of byEdge[e]) {
        if (blocked[s]++ === 0) for (const f of triEdges[s]) live[f]--;
      }
    }
  };
  const uncover = (t: number) => {
    for (let i = triEdges[t].length - 1; i >= 0; i--) {
      const e = triEdges[t][i];
      for (const s of byEdge[e]) {
        if (--blocked[s] === 0) for (const f of triEdges[s]) live[f]++;
      }
      covered[e] = 0;
    }
  };

  const search = (): boolean => {
    tick();
    let best = -1;
    for (let e = 0; e < m; e++) {
      if (covered[e]) continue;
      if (best === -1 || live[e] < live[best]) {
        best = e;
        if (live[e] <= 1) break;
      }
    }
    if (best === -1) return true;
    if (live[best] === 0) return false;
    for (const t of byEdge[best]) {
      if (blocked[t] !== 0) continue;
      cover(t);
      chosen.push(t);
      if (search()) return true;
      chosen.pop();
      uncover(t);
    }
    return false;
  };
  return search() ? chosen.map((t) => tris[t]) : null;
}

export const tripartiteTrianglePartitionProblem: ProblemDef<TripartiteGraph, TrianglePartition> = {
  id: 'tripartite-triangle-partition',
  name: { ja: '三部グラフの三角形分割', en: 'Triangle Partition of Tripartite Graphs' },
  category: 'graph',
  shape: 'graph',
  summary: {
    ja: '頂点が3つのグループに分かれたグラフの辺を、残らず三角形に分けられるか',
    en: 'Can the edges of a tripartite graph be split, with none left over, into triangles?',
  },
  schema: tripartiteSchema,
  verify: verifyTrianglePartition,
  solveSmall: (g, o) => findTrianglePartition(g, o?.budget),
  size: (g) => g.vertices.length + g.edges.length,
  refs: graphRefs,
  stats: graphStats,
};
