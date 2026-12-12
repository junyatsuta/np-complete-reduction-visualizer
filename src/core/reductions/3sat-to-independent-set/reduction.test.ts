import { expect, test } from 'vitest';
import { threeSatToIndependentSet } from '.';
import { threeSatProblem } from '../../problems/3sat';
import { independentSetProblem } from '../../problems/independent-set';
import { arbThreeSat } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(threeSatToIndependentSet, threeSatProblem, independentSetProblem, arbThreeSat(4, 5), {
  numRuns: 300,
  maxSize: (f) => {
    const m = f.clauses.length;
    return 3 * m + 3 * m + (9 * m * m) / 2;
  },
});

test('(x1 ∨ x2)(¬x1) の例', () => {
  const { instance } = threeSatToIndependentSet.reduce({ numVars: 2, clauses: [[1, 2], [-1]] });
  expect(instance.vertices).toEqual(['c1:l1', 'c1:l2', 'c2:l1']);
  expect(instance.edges).toEqual([
    ['c1:l1', 'c1:l2'],
    ['c1:l1', 'c2:l1'],
  ]);
  expect(instance.k).toBe(2);
});
