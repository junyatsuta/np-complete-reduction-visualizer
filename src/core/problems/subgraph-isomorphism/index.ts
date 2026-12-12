import { z } from 'zod';
import type { ElementRef, ProblemDef } from '../../types';
import { TooLargeError } from '../../errors';
import { adjacency, checkGraph, edgesSchema, graphRefs, verticesSchema, type Edge } from '../../shared/graph';

/**
 * 部分グラフ同型（Garey & Johnson [GT48] SUBGRAPH ISOMORPHISM）：
 * グラフ G とパターン H が与えられたとき、H と同型な部分グラフが G にあるか。
 * 描画しやすいように、H と G を1つのグラフとして持つ。pattern に入っている頂点が H、残りが G。
 * H と G の間に辺はない。
 */
export interface SubgraphIsoInstance {
  vertices: string[];
  edges: Edge[];
  /** H の頂点 */
  pattern: string[];
}
/** H の頂点 → G の頂点（互いに異なる） */
export type SubgraphIsoCertificate = Record<string, string>;

export const subgraphIsoSchema = z
  .object({ vertices: verticesSchema, edges: edgesSchema, pattern: verticesSchema })
  .superRefine((s, ctx) => {
    checkGraph(s, ctx);
    const vs = new Set(s.vertices);
    const ps = new Set(s.pattern);
    if (ps.size !== s.pattern.length || s.pattern.some((p) => !vs.has(p))) {
      ctx.addIssue({ code: 'custom', message: 'pattern must be distinct vertices' });
      return;
    }
    if (s.edges.some(([u, v]) => ps.has(u) !== ps.has(v))) ctx.addIssue({ code: 'custom', message: 'no edges between H and G' });
  }) as z.ZodType<SubgraphIsoInstance>;

/** H と G を分けて返す */
export function splitPattern(s: SubgraphIsoInstance): { h: string[]; g: string[]; hEdges: Edge[]; gEdges: Edge[] } {
  const ps = new Set(s.pattern);
  return {
    h: s.pattern,
    g: s.vertices.filter((v) => !ps.has(v)),
    hEdges: s.edges.filter(([u]) => ps.has(u)),
    gEdges: s.edges.filter(([u]) => !ps.has(u)),
  };
}

export function verifySubgraphIso(s: SubgraphIsoInstance, cert: unknown): boolean {
  if (typeof cert !== 'object' || cert === null || Array.isArray(cert)) return false;
  const f = cert as Record<string, unknown>;
  const { h, g, hEdges } = splitPattern(s);
  const gs = new Set(g);
  const used = new Set<string>();
  for (const p of h) {
    const t = f[p];
    if (typeof t !== 'string' || !gs.has(t) || used.has(t)) return false;
    used.add(t);
  }
  const adj = adjacency(s);
  return hEdges.every(([u, v]) => adj.get(f[u] as string)?.has(f[v] as string) === true);
}

/** H の頂点を次数の大きい順に、G の頂点へ割り当てていく総当たり */
export function findSubgraphIso(s: SubgraphIsoInstance, budget = 2_000_000): SubgraphIsoCertificate | null {
  const { h, g } = splitPattern(s);
  if (h.length > g.length) return null;
  const adj = adjacency(s);
  const order = [...h].sort((a, b) => (adj.get(b)?.size ?? 0) - (adj.get(a)?.size ?? 0));
  const map = new Map<string, string>();
  const used = new Set<string>();
  let steps = 0;
  const go = (i: number): boolean => {
    if (i === order.length) return true;
    const p = order[i];
    const need = adj.get(p) ?? new Set<string>();
    for (const t of g) {
      if (++steps > budget) throw new TooLargeError('subgraph isomorphism: search budget exceeded');
      if (used.has(t) || (adj.get(t)?.size ?? 0) < need.size) continue;
      let ok = true;
      for (const q of need) {
        const tq = map.get(q);
        if (tq !== undefined && !adj.get(t)?.has(tq)) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      map.set(p, t);
      used.add(t);
      if (go(i + 1)) return true;
      map.delete(p);
      used.delete(t);
    }
    return false;
  };
  return go(0) ? Object.fromEntries(h.map((p) => [p, map.get(p) as string])) : null;
}

export const subgraphIsoProblem: ProblemDef<SubgraphIsoInstance, SubgraphIsoCertificate> = {
  id: 'subgraph-isomorphism',
  name: { ja: '部分グラフ同型', en: 'Subgraph Isomorphism' },
  category: 'graph',
  shape: 'graph',
  summary: {
    ja: 'グラフ G の中に、パターン H と同じ形の部分グラフがあるか',
    en: 'Does graph G contain a subgraph with the same shape as pattern H?',
  },
  schema: subgraphIsoSchema,
  verify: verifySubgraphIso,
  solveSmall: (s, o) => findSubgraphIso(s, o?.budget),
  size: (s) => s.vertices.length + s.edges.length,
  refs: (s): ElementRef[] => graphRefs(s),
  stats: (s) => {
    const { h, g, hEdges, gEdges } = splitPattern(s);
    return [
      { label: { ja: 'H の頂点', en: 'H vertices' }, value: h.length },
      { label: { ja: 'H の辺', en: 'H edges' }, value: hEdges.length },
      { label: { ja: 'G の頂点', en: 'G vertices' }, value: g.length },
      { label: { ja: 'G の辺', en: 'G edges' }, value: gEdges.length },
    ];
  },
};
