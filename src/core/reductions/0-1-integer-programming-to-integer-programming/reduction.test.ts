import { describe, expect, test } from 'vitest';
import { zeroOneIlpToIlp } from '.';
import { zeroOneIlpProblem } from '../../problems/0-1-integer-programming';
import { integerProgrammingProblem, variableBounds } from '../../problems/integer-programming';
import { arbIlp } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(zeroOneIlpToIlp, zeroOneIlpProblem, integerProgrammingProblem, arbIlp(4, 4, 3), {
  numRuns: 300,
  maxSize: (s) => s.numVars * (s.constraints.length + 2 * s.numVars),
});

describe('0-1整数計画 → 整数計画：境界例', () => {
  test('整数なら解けても、0 か 1 では解けない例は、変換後も解なし', () => {
    // 2x1 ≥ 3 は x1 = 2 で満たせるが、0 か 1 では満たせない
    const s = { numVars: 1, constraints: [{ coeffs: [2], rhs: 3 }] };
    expect(integerProgrammingProblem.verify(s, [2])).toBe(true);
    expect(zeroOneIlpProblem.solveSmall?.(s)).toBeNull();
    expect(integerProgrammingProblem.solveSmall?.(zeroOneIlpToIlp.reduce(s).instance)).toBeNull();
  });

  test('足した制約から、各変数の範囲が 0 〜 1 と読める', () => {
    const b = zeroOneIlpToIlp.reduce({ numVars: 2, constraints: [{ coeffs: [1, 1], rhs: 1 }] }).instance;
    expect(variableBounds(b)).toEqual([
      { lo: 0, hi: 1 },
      { lo: 0, hi: 1 },
    ]);
  });

  test('範囲の決まらない変数があると、総当たりはしない', () => {
    expect(() => integerProgrammingProblem.solveSmall?.({ numVars: 1, constraints: [{ coeffs: [1], rhs: 0 }] })).toThrow();
  });
});
