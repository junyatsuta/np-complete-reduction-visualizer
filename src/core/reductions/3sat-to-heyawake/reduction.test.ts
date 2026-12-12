import { describe, expect, test } from 'vitest';
import { threeSatProblem } from '../../problems/3sat';
import { heyawakeProblem } from '../../problems/heyawake';
import { describeReduction } from '../../testing/reduction-harness';
import { arbThreeSat } from '../../testing/arbitraries';
import { threeSatToHeyawake } from './index';

describeReduction(threeSatToHeyawake, threeSatProblem, heyawakeProblem, arbThreeSat(3, 2), {
  maxRuns: 18,
  checkEquivalence: false,
  maxSize: ({ numVars, clauses }) => (280 * clauses.length + 21) * (56 * clauses.length + 14 * numVars + 91),
});

describe('へやわけの節と配線', () => {
  test.each([[1, 2, 3], [-1, 2, -3], [1, -2, 3]].map((clause) => ({ clause })))(
    '節 $clause で可能な割り当てはすべて塗り方に変換できる',
    ({ clause }) => {
      const formula = { numVars: 3, clauses: [clause] };
      const { instance } = threeSatToHeyawake.reduce(formula);
      for (let mask = 0; mask < 8; mask++) {
        const assignment = Array.from({ length: 3 }, (_, i) => (mask & (1 << i)) !== 0);
        const push = () => threeSatToHeyawake.pushCertificate!(formula, instance, assignment);
        if (threeSatProblem.verify(formula, assignment)) {
          const shading = push();
          expect(heyawakeProblem.verify(instance, shading)).toBe(true);
          expect(threeSatToHeyawake.liftCertificate(formula, instance, shading)).toEqual(assignment);
        } else {
          expect(push).toThrow('Could not extend the 3-SAT assignment');
        }
      }
    },
  );

  test('矛盾する単位節はどちらの値でも白マスが分断される', () => {
    const formula = { numVars: 1, clauses: [[1], [-1]] };
    const { instance } = threeSatToHeyawake.reduce(formula);
    expect(threeSatToHeyawake.reduce(formula).trace).toHaveLength(3);
    expect(heyawakeProblem.schema.safeParse(instance).success).toBe(true);
    for (const value of [false, true]) {
      expect(() => threeSatToHeyawake.pushCertificate!(formula, instance, [value]))
        .toThrow('Could not extend the 3-SAT assignment');
    }
  });

  test('空節は直接解のない盤面になる', () => {
    const { instance } = threeSatToHeyawake.reduce({ numVars: 1, clauses: [[]] });
    expect(heyawakeProblem.solveSmall!(instance)).toBeNull();
  });
});
