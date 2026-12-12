import { describe, expect, test } from 'vitest';
import { threeSatProblem } from '../../problems/3sat';
import { numberlinkProblem, solveNumberlink } from '../../problems/numberlink';
import { describeReduction } from '../../testing/reduction-harness';
import { arbThreeSat } from '../../testing/arbitraries';
import { ROW_FALSE, ROW_TRUE } from './gadgets';
import { solveGadget, solveSplit } from './local';
import { threeSatToNumberlink, numberlinkBoardSize } from './index';

// 盤面全体の総当たりは解のある盤面で数十秒かかるので、ランダムな式では解の受け渡し（順方向・逆方向）を確かめる
describeReduction(threeSatToNumberlink, threeSatProblem, numberlinkProblem, arbThreeSat(3, 3), {
  maxRuns: 20,
  checkEquivalence: false,
  maxSize: numberlinkBoardSize,
});

describe('交差の部品（部品だけの盤面を解く）', () => {
  test.each([null, 'true', 'false'] as const)('ふさぐ組 %s：変数の線はどちらの行も通れ、節の線はふさがれた値のときだけ通れない', (block) => {
    for (const row of [ROW_FALSE, ROW_TRUE]) {
      expect(solveGadget(block, row, false)).not.toBeNull();
      const blocked = (block === 'true' && row === ROW_TRUE) || (block === 'false' && row === ROW_FALSE);
      expect(solveGadget(block, row, true) === null).toBe(blocked);
    }
  });

  test.each([null, 'true', 'false'] as const)('ふさぐ組 %s：変数の線は偽の行から真の行へ乗り換えられない', (block) => {
    for (const clause of [false, true]) expect(solveGadget(block, ROW_FALSE, clause, ROW_TRUE)).toBeNull();
  });

  test('節の線がなければ、真の行から偽の行へは乗り換えられる（論文の並べ方の穴。変数の線を輪にしてふさぐ）', () => {
    expect(solveGadget(null, ROW_TRUE, false, ROW_FALSE)).not.toBeNull();
  });

  test('分かれ道はどの出口へも出られる', () => {
    for (const e of [0, 1]) expect(solveSplit(2, e)).not.toBeNull();
    for (const e of [0, 1, 2]) expect(solveSplit(3, e)).not.toBeNull();
  });
});

describe('ナンバーリンクの盤面', () => {
  test.each([[1, 2, 3], [-1, 2, -3], [1, -2], [-2]].map((clause) => ({ clause })))(
    '節 $clause で、満たす割り当てだけが盤面の解になる',
    ({ clause }) => {
      const formula = { numVars: 3, clauses: [clause] };
      const { instance } = threeSatToNumberlink.reduce(formula);
      for (let mask = 0; mask < 8; mask++) {
        const assignment = Array.from({ length: 3 }, (_, i) => (mask & (1 << i)) !== 0);
        const push = () => threeSatToNumberlink.pushCertificate!(formula, instance, assignment);
        if (threeSatProblem.verify(formula, assignment)) {
          const cert = push();
          expect(numberlinkProblem.verify(instance, cert)).toBe(true);
          expect(threeSatToNumberlink.liftCertificate(formula, instance, cert)).toEqual(assignment);
        } else {
          expect(push).toThrow('Could not extend the 3-SAT assignment');
        }
      }
    },
  );

  test.each([
    { clauses: [[1], [-1]], numVars: 1 },
    { clauses: [[1, 1], [-1]], numVars: 1 },
    { clauses: [[1], [-1, 2], [-2]], numVars: 2 },
  ])('満たせない式 $clauses の盤面は、盤面全体を解いても解がない', (formula) => {
    const { instance } = threeSatToNumberlink.reduce(formula);
    expect(numberlinkProblem.schema.safeParse(instance).success).toBe(true);
    expect(solveNumberlink(instance, { budget: 50_000_000 })).toBeNull();
  }, 60_000);

  test('単位節1つの盤面は、盤面全体を解くと解があり、割り当てに戻せる', () => {
    const formula = { numVars: 1, clauses: [[1]] };
    const { instance } = threeSatToNumberlink.reduce(formula);
    const cert = solveNumberlink(instance, { budget: 50_000_000 });
    expect(cert).not.toBeNull();
    expect(threeSatToNumberlink.liftCertificate(formula, instance, cert!)).toEqual([true]);
  }, 60_000);

  test('空節は直接解のない盤面になる', () => {
    const { instance } = threeSatToNumberlink.reduce({ numVars: 1, clauses: [[]] });
    expect(numberlinkProblem.solveSmall!(instance)).toBeNull();
  });
});
