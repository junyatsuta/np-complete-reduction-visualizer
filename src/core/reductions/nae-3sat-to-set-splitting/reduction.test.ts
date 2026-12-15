import { describe, expect, test } from 'vitest';
import { nae3SatToSetSplitting } from '.';
import { nae3SatProblem } from '../../problems/nae-3sat';
import { setSplittingProblem } from '../../problems/set-splitting';
import { arbThreeSat } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(nae3SatToSetSplitting, nae3SatProblem, setSplittingProblem, arbThreeSat(5, 7), {
  numRuns: 300,
  maxSize: (f) => 2 * f.numVars + 3 * f.numVars + f.clauses.length * 4,
});

describe('nae-3sat-to-set-splitting（手で作った例）', () => {
  test('1リテラルの節は割れない集合になる', () => {
    const f = { numVars: 2, clauses: [[1], [1, 2]] };
    const { instance } = nae3SatToSetSplitting.reduce(f);
    expect(instance.sets.find((s) => s.id === 'C1')?.members).toEqual(['p1']);
    expect(setSplittingProblem.solveSmall?.(instance)).toBeNull();
  });
  test('(x1 ∨ x2) は x1 ≠ x2 で割れる', () => {
    const f = { numVars: 2, clauses: [[1, 2]] };
    const { instance } = nae3SatToSetSplitting.reduce(f);
    const side = setSplittingProblem.solveSmall?.(instance) as string[];
    const a = nae3SatToSetSplitting.liftCertificate(f, instance, side);
    expect(a[0]).not.toBe(a[1]);
  });
  test('x1, x2, x3 のすべての組に NAE をかけると解なし（3頂点の三角形は2色で塗れない）', () => {
    const f = { numVars: 3, clauses: [[1, 2], [2, 3], [1, 3]] };
    expect(setSplittingProblem.solveSmall?.(nae3SatToSetSplitting.reduce(f).instance)).toBeNull();
  });
});
