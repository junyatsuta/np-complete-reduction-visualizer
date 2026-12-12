/**
 * 辺の3彩色の小規模ソルバー（テスト・デモ用）。
 * 論理式に直して CDCL で解く。変数 (辺 e, 色 c) は「辺 e を色 c で塗る」。
 */
import { solveCdcl } from './cdcl';
import type { Edge } from './graph';

const DEFAULT_BUDGET = 200_000;

/** 2本の辺の色についての追加の条件（same：同じ色、同じでなければ違う色） */
export interface PairConstraint {
  a: number;
  b: number;
  same: boolean;
}

/**
 * 辺の色（0, 1, 2）の配列を返す。塗れなければ null。
 * budget：CDCL の衝突の回数の上限。pairs：2本の辺の色が同じか違うかの追加の条件
 */
export function findEdgeThreeColoringOf(
  edges: readonly Edge[],
  budget: number = DEFAULT_BUDGET,
  pairs: readonly PairConstraint[] = [],
): number[] | null {
  const m = edges.length;
  const inc = new Map<string, number[]>();
  edges.forEach(([u, v], i) => {
    for (const x of [u, v]) {
      const l = inc.get(x);
      if (l) l.push(i);
      else inc.set(x, [i]);
    }
  });
  for (const l of inc.values()) if (l.length > 3) return null;
  if (m === 0) return [];

  const x = (e: number, c: number): number => 3 * e + c + 1;
  const clauses: number[][] = [];
  for (let e = 0; e < m; e++) {
    clauses.push([x(e, 0), x(e, 1), x(e, 2)]);
    for (let c = 0; c < 3; c++) for (let d = c + 1; d < 3; d++) clauses.push([-x(e, c), -x(e, d)]);
  }
  for (const l of inc.values()) {
    for (let i = 0; i < l.length; i++)
      for (let j = i + 1; j < l.length; j++) for (let c = 0; c < 3; c++) clauses.push([-x(l[i], c), -x(l[j], c)]);
    // 次数3の頂点では、3色とも使う（伝播を強めるための、なくてもよい節）
    if (l.length === 3) for (let c = 0; c < 3; c++) clauses.push(l.map((e) => x(e, c)));
  }
  for (const pc of pairs)
    for (let c = 0; c < 3; c++) {
      if (pc.same) clauses.push([-x(pc.a, c), x(pc.b, c)], [x(pc.a, c), -x(pc.b, c)]);
      else clauses.push([-x(pc.a, c), -x(pc.b, c)]);
    }
  // 色の入れ替えは解を変えないので、追加の条件がなければ最初の頂点の辺の色を決めておく
  if (pairs.length === 0) {
    const first = inc.get(edges[0][0]) ?? [0];
    first.forEach((e, c) => clauses.push([x(e, c)]));
  }
  const a = solveCdcl(3 * m, clauses, budget);
  if (!a) return null;
  return Array.from({ length: m }, (_, e) => (a[3 * e] ? 0 : a[3 * e + 1] ? 1 : 2));
}
