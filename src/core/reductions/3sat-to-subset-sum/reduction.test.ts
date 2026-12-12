import { expect, test } from 'vitest';
import { threeSatToSubsetSum } from '.';
import { threeSatProblem } from '../../problems/3sat';
import { subsetSumProblem } from '../../problems/subset-sum';
import { arbThreeSat } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(threeSatToSubsetSum, threeSatProblem, subsetSumProblem, arbThreeSat(3, 4), {
  numRuns: 300,
  maxSize: (f) => 2 * f.numVars + 2 * f.clauses.length,
});

test('Sipser の表と同じ桁になる', () => {
  // (x1 ∨ ¬x2)
  const { instance } = threeSatToSubsetSum.reduce({ numVars: 2, clauses: [[1, -2]] });
  expect(instance.items.map((i) => [i.id, i.value.toString()])).toEqual([
    ['y1', '101'],
    ['z1', '100'],
    ['y2', '10'],
    ['z2', '11'],
    ['g1', '1'],
    ['h1', '1'],
  ]);
  expect(instance.target).toBe(113n);
});
