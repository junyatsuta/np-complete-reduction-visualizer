import { describe, expect, test } from 'vitest';
import { chromaticNumberToExactCover } from '.';
import { chromaticNumberProblem } from '../../problems/chromatic-number';
import { exactCoverProblem } from '../../problems/exact-cover';
import { arbKColorGraph } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(chromaticNumberToExactCover, chromaticNumberProblem, exactCoverProblem, arbKColorGraph(0, 5, 3), {
  numRuns: 200,
  maxSize: (g) => {
    const [n, m, k] = [g.vertices.length, g.edges.length, g.k];
    return n + m + 2 * m * k + k * (n + 2 * m) + n * k + m * k * (k - 1) * (2 * k + 1);
  },
  timeout: 30_000,
});

describe('chromatic-number-to-exact-cover（手で作った例）', () => {
  test('三角形は 2 色では覆えず、3 色なら覆える', () => {
    const tri = { vertices: ['a', 'b', 'c'], edges: [['a', 'b'], ['b', 'c'], ['a', 'c']] as [string, string][] };
    expect(exactCoverProblem.solveSmall?.(chromaticNumberToExactCover.reduce({ ...tri, k: 2 }).instance)).toBeNull();
    expect(exactCoverProblem.solveSmall?.(chromaticNumberToExactCover.reduce({ ...tri, k: 3 }).instance)).not.toBeNull();
  });
});
