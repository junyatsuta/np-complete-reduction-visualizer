import { describe, expect, test } from 'vitest';
import { threeSatToOneInThreeSat } from '.';
import { threeSatProblem } from '../../problems/3sat';
import { oneInThreeSatProblem } from '../../problems/1-in-3-sat';
import { arbThreeSat } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(threeSatToOneInThreeSat, threeSatProblem, oneInThreeSatProblem, arbThreeSat(4, 5), {
  numRuns: 300,
  maxSize: (f) => f.numVars + 4 * f.clauses.length + 2 + 3 * (3 * f.clauses.length + 1),
});

describe('3sat-to-1-in-3-sat（手で作った例）', () => {
  test('3つとも偽のとき、ガジェットは満たせない', () => {
    // (x1 ∨ x2 ∨ x3) ∧ ¬x1 ∧ ¬x2 ∧ ¬x3
    const f = { numVars: 3, clauses: [[1, 2, 3], [-1], [-2], [-3]] };
    expect(oneInThreeSatProblem.solveSmall?.(threeSatToOneInThreeSat.reduce(f).instance)).toBeNull();
  });
  test('リテラル2個の節は G で3個にそろえる', () => {
    const f = { numVars: 2, clauses: [[1, -2]] };
    const { instance } = threeSatToOneInThreeSat.reduce(f);
    expect(instance.clauses[0]).toEqual([3, -3, 4]);
    expect(oneInThreeSatProblem.solveSmall?.(instance)).not.toBeNull();
  });
});
