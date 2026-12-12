import { describe, expect, test } from 'vitest';
import { threeSatToEdgeThreeColoring } from '.';
import { threeSatProblem } from '../../problems/3sat';
import { edgeThreeColoringProblem } from '../../problems/edge-3-coloring';
import { arbThreeSat } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

// 頂点 ≤ 2(91m + 14n)、3正則なので辺は頂点の 3/2 倍
describeReduction(threeSatToEdgeThreeColoring, threeSatProblem, edgeThreeColoringProblem, arbThreeSat(3, 2), {
  numRuns: 80,
  timeout: 120_000,
  maxSize: (f) => 5 * (91 * f.clauses.length + 14 * f.numVars),
});

describe('3sat-to-edge-3-coloring（境界例）', () => {
  const reduce = (clauses: number[][], numVars: number) => threeSatToEdgeThreeColoring.reduce({ numVars, clauses }).instance;

  test('できるグラフは3正則', () => {
    const g = reduce([[1, -2, 3], [-1, 2], [3]], 3);
    const deg = new Map<string, number>();
    for (const [u, v] of g.edges) for (const x of [u, v]) deg.set(x, (deg.get(x) ?? 0) + 1);
    expect(g.vertices.every((v) => deg.get(v) === 3)).toBe(true);
  });

  test('x と ¬x の2つの節（解なし）は塗れない', () => {
    expect(edgeThreeColoringProblem.solveSmall?.(reduce([[1], [-1]], 1))).toBeNull();
  });

  test('出現が1回だけの変数も、真と偽のどちらにもできる', () => {
    // 各変数がちょうど1回ずつ現れる。充足する7通りの割り当てがすべて送れる
    const f = { numVars: 3, clauses: [[1, -2, 3]] };
    const g = threeSatToEdgeThreeColoring.reduce(f).instance;
    for (let bits = 0; bits < 8; bits++) {
      const a = [0, 1, 2].map((i) => ((bits >> i) & 1) === 1);
      if (!threeSatProblem.verify(f, a)) continue;
      const cb = threeSatToEdgeThreeColoring.pushCertificate?.(f, g, a);
      expect(cb && edgeThreeColoringProblem.verify(g, cb)).toBe(true);
      expect(cb && threeSatToEdgeThreeColoring.liftCertificate(f, g, cb)).toEqual(a);
    }
  });
});
