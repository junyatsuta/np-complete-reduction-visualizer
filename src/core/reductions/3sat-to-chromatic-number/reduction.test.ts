import { describe, expect, test } from 'vitest';
import { threeSatToChromaticNumber } from '.';
import { threeSatProblem } from '../../problems/3sat';
import { chromaticNumberProblem } from '../../problems/chromatic-number';
import { arbThreeSat } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(threeSatToChromaticNumber, threeSatProblem, chromaticNumberProblem, arbThreeSat(5, 5), {
  numRuns: 150,
  maxSize: (f) => {
    const n = Math.max(f.numVars, 4);
    const m = f.clauses.length;
    return 3 * n + m + n + (n * (n - 1)) / 2 + 2 * n * (n - 1) + 2 * n * m;
  },
  timeout: 30_000,
});

describe('3sat-to-chromatic-number（手で作った例）', () => {
  test('変数が4個未満なら使わない変数を足して n = 4、k = 5', () => {
    const { instance } = threeSatToChromaticNumber.reduce({ numVars: 2, clauses: [[1, 2], [-1, -2]] });
    expect(instance.k).toBe(5);
    expect(instance.vertices.filter((v) => /^v\d$/.test(v))).toHaveLength(4);
  });
  test('x と ¬x だけの式（充足不能）は 5 色で塗れない', () => {
    const { instance } = threeSatToChromaticNumber.reduce({ numVars: 1, clauses: [[1], [-1]] });
    expect(chromaticNumberProblem.solveSmall?.(instance)).toBeNull();
  });
  test('論文に印刷された k = r + 1（r は節の数）では足りない例がある', () => {
    // 節1つ・変数4つ：r + 1 = 2 色では v₁ … v₄ すら塗れないが、式は充足可能
    const { instance } = threeSatToChromaticNumber.reduce({ numVars: 4, clauses: [[1, 2, 3]] });
    expect(chromaticNumberProblem.solveSmall?.({ ...instance, k: 2 })).toBeNull();
    expect(chromaticNumberProblem.solveSmall?.(instance)).not.toBeNull();
  });
});
