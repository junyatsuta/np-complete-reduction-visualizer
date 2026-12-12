import { describe, expect, test } from 'vitest';
import { threeSatTo3dm as red } from '.';
import { threeSatProblem } from '../../problems/3sat';
import { threeDmProblem } from '../../problems/3dm';
import { arbThreeSat } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(red, threeSatProblem, threeDmProblem, arbThreeSat(3, 2), {
  numRuns: 150,
  maxSize: (f) => {
    const q = 2 * f.numVars * f.clauses.length;
    return 3 * q + q + 3 * f.clauses.length + q * f.clauses.length * (f.numVars - 1);
  },
});

describe('3-SAT → 3次元マッチング の例', () => {
  test('要素の数は各グループ 2mn、ごみ集めの三つ組は 2mn·m(n−1)', () => {
    const f = { numVars: 3, clauses: [[1, -2, 3], [-1, 2]] };
    const b = red.reduce(f).instance;
    expect(b.q).toBe(12);
    expect(b.triples.length).toBe(12 + 5 + 12 * 4);
  });
  test('x と ¬x だけの式にはマッチングがない', () => {
    const b = red.reduce({ numVars: 1, clauses: [[1], [-1]] }).instance;
    expect(threeDmProblem.solveSmall?.(b)).toBeNull();
  });
});
