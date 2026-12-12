import { expect, test } from 'vitest';
import { satToClique } from '.';
import { satProblem } from '../../problems/sat';
import { cliqueProblem } from '../../problems/clique';
import { arbSat } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(satToClique, satProblem, cliqueProblem, arbSat(4, 5, 5), {
  numRuns: 300,
  maxSize: (f) => {
    const lits = f.clauses.reduce((s, c) => s + c.length, 0);
    return lits + (lits * lits) / 2;
  },
});

test('長い節（4リテラル以上）もそのまま頂点になり、k は節の数', () => {
  const { instance, layoutHint } = satToClique.reduce({ numVars: 4, clauses: [[1, 2, 3, 4], [-1, -2]] });
  expect(instance.vertices).toHaveLength(6);
  expect(instance.k).toBe(2);
  // 別の節で矛盾しない組だけ：4×2 − （x1,¬x1）−（x2,¬x2）= 6
  expect(instance.edges).toHaveLength(6);
  expect(layoutHint?.type).toBe('positions');
});

test('同じ節の重複したリテラルは別々の頂点になる（どちらを選んでもよい）', () => {
  const { instance } = satToClique.reduce({ numVars: 1, clauses: [[1, 1], [1]] });
  expect(instance.vertices).toHaveLength(3);
  expect(cliqueProblem.solveSmall?.(instance)).not.toBeNull();
});
