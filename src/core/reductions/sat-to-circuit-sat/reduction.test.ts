import { expect, test } from 'vitest';
import { satToCircuitSat } from '.';
import { satProblem } from '../../problems/sat';
import { circuitSatProblem, wireValues } from '../../problems/circuit-sat';
import { arbSat } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';
import fc from 'fast-check';
import { verifyCnf } from '../../shared/cnf';

describeReduction(satToCircuitSat, satProblem, circuitSatProblem, arbSat(5, 6, 6), {
  numRuns: 300,
  maxSize: (f) => {
    const lits = f.clauses.reduce((s, c) => s + c.length, 0);
    const m = f.clauses.length;
    // 入力 n、ゲート ≤ n + m + 1、配線 ≤ L + n + m
    return f.numVars + (f.numVars + m + 1) + (lits + f.numVars + m);
  },
});

test('回路の出力は、どの割り当てでも論理式の値と同じ', () => {
  fc.assert(
    fc.property(arbSat(4, 5, 5), fc.array(fc.boolean(), { minLength: 4, maxLength: 4 }), (f, bits) => {
      const a = bits.slice(0, f.numVars);
      const c = satToCircuitSat.reduce(f).instance;
      expect(wireValues(c, a).get(c.output)).toBe(verifyCnf(f, a));
    }),
    { numRuns: 300 },
  );
});

test('否定は変数ごとに NOT ゲート1つを共有し、重複したリテラルは1本の配線にする', () => {
  const c = satToCircuitSat.reduce({ numVars: 2, clauses: [[-1, -1, 2], [-1]] }).instance;
  expect(c.gates).toEqual([
    { op: 'not', inputs: ['x1'] },
    { op: 'or', inputs: ['g1', 'x2'] },
    { op: 'or', inputs: ['g1'] },
    { op: 'and', inputs: ['g2', 'g3'] },
  ]);
  expect(c.output).toBe('g4');
});

test('否定のない論理式では NOT ゲートの段がない', () => {
  const { instance, trace } = satToCircuitSat.reduce({ numVars: 2, clauses: [[1, 2]] });
  expect(instance.gates.some((g) => g.op === 'not')).toBe(false);
  expect(trace).toHaveLength(3);
});
