import { describe, expect, test } from 'vitest';
import { threeSatToPlanar3Sat as red } from '.';
import { threeSatProblem } from '../../problems/3sat';
import { planar3SatProblem } from '../../problems/planar-3sat';
import { solveCnfSmall, type Cnf } from '../../shared/cnf';
import { arbThreeSat } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';
import { GADGET_CLAUSES, GADGET_ROLES, type GadgetRole } from './build';

describeReduction(red, threeSatProblem, planar3SatProblem, arbThreeSat(4, 4), {
  numRuns: 150,
  // 変数 n、節 m のとき、行は節ごとに高々 2n+2 本、1行の点は高々 n+10 個
  maxSize: (f) => {
    const n = f.numVars;
    const m = f.clauses.length;
    return 8 * (1 + m * (2 * n + 2)) * (n + 10) * 3;
  },
});

describe('交差ガジェット', () => {
  test('a1 = a2 かつ b1 = b2 のときだけ、ガジェットの節をすべて満たせる', () => {
    const idx = new Map<GadgetRole, number>(GADGET_ROLES.map((r, i) => [r, i + 1]));
    const clauses = GADGET_CLAUSES.map((c) => c.lits.map(([r, pos]) => (pos ? 1 : -1) * (idx.get(r) as number)));
    for (let t = 0; t < 16; t++) {
      const [a1, b1, a2, b2] = [0, 1, 2, 3].map((i) => ((t >> i) & 1) === 1);
      const fixed = (r: GadgetRole, v: boolean) => [v ? (idx.get(r) as number) : -(idx.get(r) as number)];
      const f: Cnf = {
        numVars: GADGET_ROLES.length,
        clauses: [...clauses, fixed('a1', a1), fixed('b1', b1), fixed('a2', a2), fixed('b2', b2)],
      };
      expect(solveCnfSmall(f) !== null, `a1=${a1} b1=${b1} a2=${a2} b2=${b2}`).toBe(a1 === a2 && b1 === b2);
    }
  });
});

describe('3-SAT → 平面3-SAT の例', () => {
  const cases: [string, Cnf, boolean][] = [
    ['3変数の節1つ', { numVars: 3, clauses: [[1, 2, 3]] }, true],
    ['離れた2変数', { numVars: 3, clauses: [[1, 3], [-1], [-3]] }, false],
    ['すべての割り当てを禁止', { numVars: 2, clauses: [[1, 2], [1, -2], [-1, 2], [-1, -2]] }, false],
    ['同じ変数の正負', { numVars: 2, clauses: [[1, -1, 2], [-2]] }, true],
    ['入れ替えが続く', { numVars: 4, clauses: [[1, 4, 2], [-4, 3, -1], [2, -3]] }, true],
  ];
  test.each(cases)('%s', (_, f, sat) => {
    const g = red.reduce(f).instance;
    expect(planar3SatProblem.schema.safeParse(g).success).toBe(true);
    const sol = planar3SatProblem.solveSmall?.(g) ?? null;
    expect(sol !== null).toBe(sat);
    if (sol) expect(threeSatProblem.verify(f, red.liftCertificate(f, g, sol))).toBe(true);
  });
});
