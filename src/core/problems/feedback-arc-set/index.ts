import type { ProblemDef } from '../../types';
import { TooLargeError, makeBudget } from '../../errors';
import { arcId, digraphRefs } from '../../shared/graph';
import { isAcyclic, kDigraphSchema, kDigraphStats, type KDigraph } from '../feedback-vertex-set';
import { withCondition } from '../condition';

/** 選んだ有向辺のID（'u->v'） */
export type FeedbackArcSetCertificate = string[];

const SOLVE_MAX_VERTICES = 20;

/**
 * k 本以下の有向辺で、どの有向閉路にも1本は含まれるもの。
 * 頂点を一列に並べたとき、後ろから前へ向かう辺を取り除けば閉路はなくなる。
 * その本数が最小になる並べ方を、頂点の部分集合の動的計画法で求める。
 */
export function findFeedbackArcSet(g: KDigraph, budget = 4_000_000): string[] | null {
  const n = g.vertices.length;
  if (n > SOLVE_MAX_VERTICES) throw new TooLargeError('feedback arc set: too large');
  const tick = makeBudget(budget, 'feedback arc set');
  const index = new Map(g.vertices.map((v, i) => [v, i]));
  // outMask[v]：v から出る辺の行き先
  const outMask = new Array<number>(n).fill(0);
  for (const [u, v] of g.arcs) outMask[index.get(u) as number] |= 1 << (index.get(v) as number);
  const popcount = (x: number) => {
    let c = 0;
    for (let y = x; y; y &= y - 1) c++;
    return c;
  };
  const size = 1 << n;
  const best = new Int32Array(size).fill(0x3fffffff);
  const last = new Int8Array(size).fill(-1);
  best[0] = 0;
  for (let s = 0; s < size; s++) {
    if (best[s] === 0x3fffffff) continue;
    tick();
    for (let v = 0; v < n; v++) {
      if (s & (1 << v)) continue;
      // v を s の後ろに置くと、v から s へ向かう辺が「後ろ向き」になる
      const t = s | (1 << v);
      const c = best[s] + popcount(outMask[v] & s);
      if (c < best[t]) {
        best[t] = c;
        last[t] = v;
      }
    }
  }
  if (best[size - 1] > g.k) return null;
  const order: number[] = [];
  for (let s = size - 1; s; s &= ~(1 << last[s])) order.unshift(last[s]);
  const pos = new Map(order.map((v, i) => [v, i]));
  return g.arcs.filter(([u, v]) => (pos.get(index.get(u) as number) as number) > (pos.get(index.get(v) as number) as number)).map(([u, v]) => arcId(u, v));
}

export const feedbackArcSetProblem: ProblemDef<KDigraph, FeedbackArcSetCertificate> = {
  id: 'feedback-arc-set',
  ...withCondition({ ja: 'フィードバック辺集合', en: 'Feedback Arc Set' }, { ja: 'k 本以下', en: '≤ k arcs' }),
  category: 'graph',
  shape: 'digraph',
  summary: {
    ja: '有向グラフから k 本以下の辺を取り除いて、有向閉路をなくせるか',
    en: 'Can removing at most k arcs destroy every directed cycle?',
  },
  schema: kDigraphSchema,
  verify: (g, ids) => {
    if (!Array.isArray(ids) || ids.length > g.k) return false;
    const all = new Set(g.arcs.map(([u, v]) => arcId(u, v)));
    const r = new Set<string>();
    for (const x of ids as unknown[]) {
      if (typeof x !== 'string' || !all.has(x) || r.has(x)) return false;
      r.add(x);
    }
    return isAcyclic(
      g.vertices,
      g.arcs.filter(([u, v]) => !r.has(arcId(u, v))),
    );
  },
  solveSmall: (g, o) => findFeedbackArcSet(g, o?.budget),
  size: (g) => g.vertices.length + g.arcs.length,
  refs: (g) => [...digraphRefs(g), { kind: 'param', id: 'k' }],
  stats: kDigraphStats,
};
