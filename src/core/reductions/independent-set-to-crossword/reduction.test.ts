import { describe, expect, test } from 'vitest';
import { independentSetToCrossword } from '.';
import { independentSetProblem } from '../../problems/independent-set';
import { crosswordProblem } from '../../problems/crossword';
import { arbKGraph } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(independentSetToCrossword, independentSetProblem, crosswordProblem, arbKGraph(1, 6), {
  numRuns: 200,
  // 枠 k + m、語 n + k + 1（三角形を足すと n + 3、m + 3、k + 1）
  maxSize: (g) => g.k + 1 + g.edges.length + 3 + g.vertices.length + 3 + g.k + 2,
});

describe('independent-set-to-crossword（境界例）', () => {
  const run = (n: number, pairs: [number, number][], k: number) => {
    const g = { vertices: Array.from({ length: n }, (_, i) => `v${i + 1}`), edges: pairs.map(([a, b]): [string, string] => [`v${a}`, `v${b}`]), k };
    const c = independentSetToCrossword.reduce(g).instance;
    return { g, c, sol: crosswordProblem.solveSmall?.(c) ?? null };
  };

  test('辺の数と k が等しい（道 v1–v2–v3、k = 2）：三角形を足しても答えは「あり」', () => {
    const { c, sol } = run(3, [[1, 2], [2, 3]], 2);
    expect(c.slots.length).toBe(3 + 5);
    expect(sol).not.toBeNull();
  });

  test('孤立点だけで足りる・足りない', () => {
    expect(run(3, [], 2).sol).not.toBeNull();
    expect(run(2, [], 3).sol).toBeNull();
  });

  test('辺1本の成分の両端は同じ語になるので、1つにまとめる', () => {
    const { c } = run(4, [[1, 2], [3, 4]], 1);
    expect(new Set(c.words).size).toBe(c.words.length);
  });
});
