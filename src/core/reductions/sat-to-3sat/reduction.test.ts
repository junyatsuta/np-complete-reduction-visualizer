import { expect, test } from 'vitest';
import { satTo3Sat } from '.';
import { satProblem } from '../../problems/sat';
import { threeSatProblem } from '../../problems/3sat';
import { arbSat } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(satTo3Sat, satProblem, threeSatProblem, arbSat(4, 5, 7), {
  numRuns: 300,
  maxSize: (f) => {
    const lits = f.clauses.reduce((s, c) => s + c.length, 0);
    return f.numVars + lits + 3 * lits; // 変数 ≤ n + L、リテラル ≤ 3L
  },
});

test('長さ5の節は3つの節に分割される', () => {
  const { instance } = satTo3Sat.reduce({ numVars: 5, clauses: [[1, 2, 3, 4, 5]] });
  expect(instance).toEqual({ numVars: 7, clauses: [[1, 2, 6], [-6, 3, 7], [-7, 4, 5]] });
});

test('重複したリテラルはまとめる', () => {
  const { instance } = satTo3Sat.reduce({ numVars: 2, clauses: [[1, 1, 2, 2, 1]] });
  expect(instance.clauses).toEqual([[1, 2]]);
});

test('変数1つ・節1つ', () => {
  const { instance } = satTo3Sat.reduce({ numVars: 1, clauses: [[-1]] });
  expect(instance).toEqual({ numVars: 1, clauses: [[-1]] });
});
