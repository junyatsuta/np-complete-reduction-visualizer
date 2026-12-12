/** 無向グラフ・有向グラフの共通処理 */
import { z } from 'zod';
import type { ElementRef } from '../types';

export type Edge = [string, string];

export interface Graph {
  vertices: string[];
  edges: Edge[];
}

export interface Digraph {
  vertices: string[];
  arcs: Edge[];
}

export const MAX_GRAPH_VERTICES = 20000;
export const MAX_GRAPH_EDGES = 400000;

export const edgeId = (u: string, v: string): string => `${u}--${v}`;
export const arcId = (u: string, v: string): string => `${u}->${v}`;
const pairKey = (u: string, v: string): string => (u < v ? `${u}\u0000${v}` : `${v}\u0000${u}`);

/** 頂点の重複、存在しない端点、自己ループ、多重辺（逆向き含む）を拒否する */
export function checkGraph(g: { vertices: string[]; edges: Edge[] }, ctx: z.RefinementCtx, directed = false): void {
  const vs = new Set<string>();
  for (const v of g.vertices) {
    if (vs.has(v)) {
      ctx.addIssue({ code: 'custom', message: `duplicate vertex ${v}` });
      return;
    }
    vs.add(v);
  }
  const seen = new Set<string>();
  for (const [u, v] of g.edges) {
    if (!vs.has(u) || !vs.has(v)) {
      ctx.addIssue({ code: 'custom', message: `unknown endpoint in ${u}-${v}` });
      return;
    }
    if (u === v) {
      ctx.addIssue({ code: 'custom', message: `self loop at ${u}` });
      return;
    }
    const key = directed ? `${u}\u0000${v}` : pairKey(u, v);
    if (seen.has(key)) {
      ctx.addIssue({ code: 'custom', message: `duplicate edge ${u}-${v}` });
      return;
    }
    seen.add(key);
  }
}

const vertexId = z.string().min(1).max(64);
const edgeSchema = z.tuple([vertexId, vertexId]);
export const verticesSchema = z.array(vertexId).max(MAX_GRAPH_VERTICES);
export const edgesSchema = z.array(edgeSchema).max(MAX_GRAPH_EDGES);

export const graphSchema = z
  .object({ vertices: verticesSchema, edges: edgesSchema })
  .superRefine((g, ctx) => checkGraph(g, ctx));

export const digraphSchema = z
  .object({ vertices: verticesSchema, arcs: edgesSchema })
  .superRefine((g, ctx) => checkGraph({ vertices: g.vertices, edges: g.arcs }, ctx, true));

/** 無向グラフの隣接集合 */
export function adjacency(g: { vertices: string[]; edges: Edge[] }): Map<string, Set<string>> {
  const adj = new Map<string, Set<string>>();
  for (const v of g.vertices) adj.set(v, new Set());
  for (const [u, v] of g.edges) {
    adj.get(u)?.add(v);
    adj.get(v)?.add(u);
  }
  return adj;
}

/** 有向グラフの出隣接 */
export function outAdjacency(g: Digraph): Map<string, Set<string>> {
  const adj = new Map<string, Set<string>>();
  for (const v of g.vertices) adj.set(v, new Set());
  for (const [u, v] of g.arcs) adj.get(u)?.add(v);
  return adj;
}

export function hasEdge(adj: Map<string, Set<string>>, u: string, v: string): boolean {
  return adj.get(u)?.has(v) ?? false;
}

export function graphRefs(g: Graph): ElementRef[] {
  return [
    ...g.vertices.map((id): ElementRef => ({ kind: 'vertex', id })),
    ...g.edges.map(([u, v]): ElementRef => ({ kind: 'edge', id: edgeId(u, v) })),
  ];
}

export function digraphRefs(g: Digraph): ElementRef[] {
  return [
    ...g.vertices.map((id): ElementRef => ({ kind: 'vertex', id })),
    ...g.arcs.map(([u, v]): ElementRef => ({ kind: 'edge', id: arcId(u, v) })),
  ];
}

export const vRef = (id: string): ElementRef => ({ kind: 'vertex', id });
export const eRef = (u: string, v: string): ElementRef => ({ kind: 'edge', id: edgeId(u, v) });
export const aRef = (u: string, v: string): ElementRef => ({ kind: 'edge', id: arcId(u, v) });

/** 頂点集合が重複なく、すべてグラフに含まれるか */
export function isVertexSubset(vertices: string[], subset: string[]): boolean {
  const vs = new Set(vertices);
  const seen = new Set<string>();
  for (const v of subset) {
    if (!vs.has(v) || seen.has(v)) return false;
    seen.add(v);
  }
  return true;
}

/** 頂点の並びが全頂点をちょうど1回ずつ含むか */
export function isPermutation(vertices: string[], order: string[]): boolean {
  return order.length === vertices.length && isVertexSubset(vertices, order);
}

/** 補グラフ（頂点の順序に従って決定的に辺を並べる） */
export function complementEdges(g: Graph): Edge[] {
  const adj = adjacency(g);
  const out: Edge[] = [];
  for (let i = 0; i < g.vertices.length; i++) {
    for (let j = i + 1; j < g.vertices.length; j++) {
      const u = g.vertices[i];
      const v = g.vertices[j];
      if (!hasEdge(adj, u, v)) out.push([u, v]);
    }
  }
  return out;
}
