import { describe, expect, test } from 'vitest';
import fc from 'fast-check';
import { planar3SatToPlanarPositive1In3Sat as red } from '.';
import { planar3SatProblem, type Planar3SatInstance } from '../../problems/planar-3sat';
import { planarPositiveOneInThreeProblem } from '../../problems/planar-positive-1-in-3-sat';
import { arbPlanar3Sat } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(red, planar3SatProblem, planarPositiveOneInThreeProblem, arbPlanar3Sat(4, 4), {
  numRuns: 150,
  timeout: 120_000,
  maxSize: (f) => 40 * (f.numVars + 4 * f.clauses.length) + 120 * f.clauses.length + 20,
});

describe('境界の例', () => {
  const cases: [string, Planar3SatInstance, boolean][] = [
    ['x と ¬x（解なし）', { numVars: 1, clauses: [[1], [-1]], sides: ['above', 'below'] }, false],
    ['2リテラルの節', { numVars: 2, clauses: [[1, 2], [-1, -2]], sides: ['above', 'below'] }, true],
    ['常に真の節だけ', { numVars: 2, clauses: [[1, -1, 2]], sides: ['above'] }, true],
    ['同じ側に入れ子', { numVars: 5, clauses: [[1, 3, 5], [1, -2, 3], [-3, 4, -5]], sides: ['above', 'above', 'above'] }, true],
    ['両側の足が交互', { numVars: 3, clauses: [[1, 2, 3], [-1, 2, -3], [1, -2]], sides: ['above', 'below', 'above'] }, true],
  ];
  test.each(cases)('%s', (_n, f, sat) => {
    expect(planar3SatProblem.schema.safeParse(f).success).toBe(true);
    const { instance } = red.reduce(f);
    const parsed = planarPositiveOneInThreeProblem.schema.safeParse(instance);
    if (!parsed.success) throw new Error(JSON.stringify(parsed.error.issues.slice(0, 2)));
    expect(planarPositiveOneInThreeProblem.solveSmall?.(instance) !== null).toBe(sat);
  });

  test('節を上下どちらに置いても交差しない（大きめの入力）', () => {
    fc.assert(
      fc.property(arbPlanar3Sat(6, 8), (f) => {
        const r = planarPositiveOneInThreeProblem.schema.safeParse(red.reduce(f).instance);
        if (!r.success) throw new Error(JSON.stringify(r.error.issues.slice(0, 2)));
      }),
      { numRuns: 300 },
    );
  });
});
