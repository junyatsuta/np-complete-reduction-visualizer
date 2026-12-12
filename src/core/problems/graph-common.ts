import { z } from 'zod';
import type { StatEntry } from '../types';
import { checkGraph, edgesSchema, verticesSchema, type Graph } from '../shared/graph';

/** 独立集合・頂点被覆・クリークに共通の「グラフ＋k」のスキーマ */
export const kGraphSchema = z
  .object({ vertices: verticesSchema, edges: edgesSchema, k: z.number().int().min(0) })
  .superRefine((g, ctx) => {
    checkGraph(g, ctx);
    if (g.k > g.vertices.length) ctx.addIssue({ code: 'custom', message: 'k exceeds |V|' });
  });

export function graphStats(g: Graph): StatEntry[] {
  return [
    { label: { ja: '頂点', en: 'Vertices' }, value: g.vertices.length },
    { label: { ja: '辺', en: 'Edges' }, value: g.edges.length },
  ];
}

export function kGraphStats(g: Graph & { k: number }): StatEntry[] {
  return [...graphStats(g), { label: { ja: '目標 k', en: 'Target k' }, value: g.k }];
}
