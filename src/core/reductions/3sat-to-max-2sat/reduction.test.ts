import { describe, expect, test } from 'vitest';
import { threeSatToMax2Sat } from '.';
import { threeSatProblem } from '../../problems/3sat';
import { max2SatProblem } from '../../problems/max-2sat';
import { countSatisfied } from '../../shared/clause-search';
import { arbThreeSat } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(threeSatToMax2Sat, threeSatProblem, max2SatProblem, arbThreeSat(4, 5), {
  numRuns: 300,
  maxSize: (f) => f.numVars + f.clauses.length + 10 * f.clauses.length * 2,
});

describe('3sat-to-max-2sat（ガジェットの性質）', () => {
  test('3リテラルの節1つ：真なら7個、偽なら6個が最大', () => {
    const f = { numVars: 3, clauses: [[1, 2, 3]] };
    const { instance } = threeSatToMax2Sat.reduce(f);
    for (let mask = 0; mask < 8; mask++) {
      const base = [0, 1, 2].map((i) => ((mask >> i) & 1) === 1);
      const best = Math.max(...[false, true].map((d) => countSatisfied(instance, [...base, d])));
      expect(best).toBe(mask === 0 ? 6 : 7);
    }
  });
});
