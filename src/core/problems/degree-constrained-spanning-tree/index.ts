import type { ProblemDef } from '../../types';
import { makeBudget } from '../../errors';
import { edgeId, graphRefs, type Edge, type Graph } from '../../shared/graph';
import { kGraphSchema, kGraphStats } from '../graph-common';
import { withCondition } from '../condition';

/**
 * 次数制限つき全域木（Garey & Johnson [ND1] DEGREE-CONSTRAINED SPANNING TREE）。
 * すべての頂点を結ぶ木で、どの頂点の次数（木の中で接する辺の数）も k 以下のものがあるか。
 */
export interface DegreeSpanningTreeInstance extends Graph {
  k: number;
}
/** 木に使う辺のID（edgeId(u, v)） */
export type DegreeSpanningTreeCertificate = string[];

/** 辺のIDの並びが、次数 k 以下の全域木か */
export function isDegreeSpanningTree(g: DegreeSpanningTreeInstance, ids: unknown): boolean {
  if (!Array.isArray(ids) || g.vertices.length === 0) return false;
  const byId = new Map<string, Edge>(g.edges.map(([u, v]) => [edgeId(u, v), [u, v]]));
  const parent = new Map(g.vertices.map((v) => [v, v]));
  const find = (v: string): string => {
    let r = v;
    while (parent.get(r) !== r) r = parent.get(r) as string;
    return r;
  };
  const deg = new Map(g.vertices.map((v) => [v, 0]));
  const seen = new Set<string>();
  for (const x of ids as unknown[]) {
    if (typeof x !== 'string' || seen.has(x)) return false;
    const e = byId.get(x);
    if (!e) return false;
    seen.add(x);
    const [a, b] = [find(e[0]), find(e[1])];
    if (a === b) return false; // 閉路ができる
    parent.set(a, b);
    for (const v of e) deg.set(v, (deg.get(v) ?? 0) + 1);
  }
  return seen.size === g.vertices.length - 1 && [...deg.values()].every((d) => d <= g.k);
}

/**
 * 木を1頂点から育てる。木と外を結ぶ辺を1本選び「使う／使わない」で分ける（同じ木を2度数えない）。
 * 使える辺だけで全頂点に届かなくなったら戻る
 */
export function findDegreeSpanningTree(g: DegreeSpanningTreeInstance, budget = 2_000_000): string[] | null {
  const n = g.vertices.length;
  if (n === 0) return null;
  if (n === 1) return [];
  if (g.k < 1) return null;
  const tick = makeBudget(budget, 'degree-constrained spanning tree');
  const inTree = new Set([g.vertices[0]]);
  const deg = new Map(g.vertices.map((v) => [v, 0]));
  const banned = new Set<string>();
  const chosen: Edge[] = [];
  /** 向きによらない辺の鍵 */
  const key = (a: string, b: string) => (a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`);
  const original = new Map(g.edges.map(([a, b]) => [key(a, b), edgeId(a, b)]));
  const nbrs = new Map<string, string[]>(g.vertices.map((v) => [v, []]));
  for (const [a, b] of g.edges) {
    nbrs.get(a)?.push(b);
    nbrs.get(b)?.push(a);
  }
  const allReachable = (): boolean => {
    const seen = new Set<string>([...inTree].filter((v) => (deg.get(v) ?? 0) < g.k));
    const queue = [...seen];
    let reached = inTree.size;
    while (queue.length) {
      // 枝刈りの手間も手数に数える
      tick();
      const x = queue.pop() as string;
      for (const y of nbrs.get(x) ?? []) {
        if (banned.has(key(x, y))) continue;
        if (inTree.has(y) || seen.has(y)) continue;
        seen.add(y);
        reached++;
        queue.push(y);
      }
    }
    return reached === n;
  };
  const search = (): boolean => {
    tick();
    if (inTree.size === n) return true;
    if (!allReachable()) return false;
    // 外の頂点のうち、木につなぐ辺の候補が最も少ないものを選ぶ
    let best: Edge | null = null;
    let bestCount = Infinity;
    const count = new Map<string, number>();
    const firstOf = new Map<string, Edge>();
    for (const u of inTree) {
      tick();
      if ((deg.get(u) ?? 0) >= g.k) continue;
      for (const w of nbrs.get(u) ?? []) {
        if (inTree.has(w) || banned.has(key(u, w))) continue;
        count.set(w, (count.get(w) ?? 0) + 1);
        if (!firstOf.has(w)) firstOf.set(w, [u, w]);
      }
    }
    for (const [w, c] of count)
      if (c < bestCount) {
        bestCount = c;
        best = firstOf.get(w) as Edge;
      }
    if (best === null) return false;
    const [u, w] = best;
    // 使う
    inTree.add(w);
    deg.set(u, (deg.get(u) ?? 0) + 1);
    deg.set(w, 1);
    chosen.push(best);
    if (search()) return true;
    chosen.pop();
    deg.set(w, 0);
    deg.set(u, (deg.get(u) ?? 0) - 1);
    inTree.delete(w);
    // 使わない
    banned.add(key(u, w));
    if (search()) return true;
    banned.delete(key(u, w));
    return false;
  };
  return search() ? chosen.map(([u, v]) => original.get(key(u, v)) as string) : null;
}

export const degreeSpanningTreeProblem: ProblemDef<DegreeSpanningTreeInstance, DegreeSpanningTreeCertificate> = {
  id: 'degree-constrained-spanning-tree',
  ...withCondition({ ja: '次数制限つき全域木', en: 'Degree-Constrained Spanning Tree' }, { ja: '次数 k 以下', en: 'max degree ≤ k' }),
  category: 'graph',
  shape: 'graph',
  summary: {
    ja: 'すべての頂点を結ぶ木で、どの頂点にも木の辺が k 本以下しか接しないものがあるか',
    en: 'Is there a spanning tree in which every vertex has degree at most k?',
  },
  schema: kGraphSchema,
  verify: (g, ids) => isDegreeSpanningTree(g, ids),
  solveSmall: (g, o) => findDegreeSpanningTree(g, o?.budget),
  size: (g) => g.vertices.length + g.edges.length,
  refs: (g) => [...graphRefs(g), { kind: 'param', id: 'k' }],
  stats: kGraphStats,
};
