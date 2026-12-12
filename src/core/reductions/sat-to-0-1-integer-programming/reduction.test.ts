import { expect, test } from 'vitest';
import fc from 'fast-check';
import { satToZeroOneIlp } from '.';
import { satProblem } from '../../problems/sat';
import { lhs, zeroOneIlpProblem } from '../../problems/0-1-integer-programming';
import { arbSat } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';
import { literalValue } from '../../shared/cnf';

describeReduction(satToZeroOneIlp, satProblem, zeroOneIlpProblem, arbSat(5, 6, 6), {
  numRuns: 300,
  maxSize: (f) => f.numVars * f.clauses.length,
});

test('各不等式の左辺 − 右辺 + 1 は、その節で真になるリテラルの数', () => {
  fc.assert(
    fc.property(arbSat(4, 5, 6), fc.array(fc.boolean(), { minLength: 4, maxLength: 4 }), (f, bits) => {
      const a = bits.slice(0, f.numVars);
      const x = a.map((v) => (v ? 1 : 0));
      const s = satToZeroOneIlp.reduce(f).instance;
      s.constraints.forEach((c, j) => {
        const trueLits = f.clauses[j].filter((l) => literalValue(l, a)).length;
        expect(lhs(c, x) - c.rhs + 1).toBe(trueLits);
      });
    }),
    { numRuns: 300 },
  );
});

test('Karp の係数：x は +1、¬x は −1、右辺は 1 −（否定の数）', () => {
  const s = satToZeroOneIlp.reduce({ numVars: 3, clauses: [[1, -2, 3], [-1, -3]] }).instance;
  expect(s.constraints).toEqual([
    { coeffs: [1, -1, 1], rhs: 0 },
    { coeffs: [-1, 0, -1], rhs: -1 },
  ]);
});

test('同じ節に x と ¬x があると係数は打ち消し合い、どの値でも満たされる', () => {
  const s = satToZeroOneIlp.reduce({ numVars: 1, clauses: [[1, -1]] }).instance;
  expect(s.constraints).toEqual([{ coeffs: [0], rhs: 0 }]);
});
