import { describe, expect, test } from 'vitest';
import { nae3SatToMaxCut } from '.';
import { nae3SatProblem } from '../../problems/nae-3sat';
import { maxCutProblem } from '../../problems/max-cut';
import { arbThreeSat } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(nae3SatToMaxCut, nae3SatProblem, maxCutProblem, arbThreeSat(5, 6), {
  numRuns: 300,
  maxSize: (f) => 2 * f.numVars + f.numVars + 3 * f.clauses.length,
});

describe('NAE-3SAT → 最大カット：境界例', () => {
  const solve = (numVars: number, clauses: number[][]) => maxCutProblem.solveSmall?.(nae3SatToMaxCut.reduce({ numVars, clauses }).instance);

  test('リテラル1つの節は NAE を満たせないので解なし', () => {
    expect(solve(1, [[1]])).toBeNull();
  });

  test('x と ¬x を含む節はいつでも満たせる', () => {
    expect(solve(2, [[1, -1, 2]])).not.toBeNull();
  });

  test('同じリテラルが2回ある節 (x, x, y) は x ≠ y のとき満たせる', () => {
    expect(solve(2, [[1, 1, 2]])).not.toBeNull();
    expect(solve(2, [[1, 1, 2], [-1, -1, -2], [1, -2]])).toBeNull();
  });

  test('2つの節が同じ2頂点を結ぶと、辺の重みが足される', () => {
    const { instance } = nae3SatToMaxCut.reduce({ numVars: 3, clauses: [[1, 2, 3], [1, 2, -3]] });
    expect(instance.weights['x1:T--x2:T']).toBe(2n);
  });
});
