import type { ElementRef, ReductionDef } from '../../types';
import { constraintId, ilpVarId, type IlpConstraint, type IlpInstance } from '../../problems/0-1-integer-programming';
import { REFS, step } from '../helpers';

const item = (id: string): ElementRef => ({ kind: 'item', id });
const variable = (j: number): ElementRef => ({ kind: 'variable', id: ilpVarId(j) });

/** x_j ≥ 0 と −x_j ≥ −1（つまり x_j ≤ 1） */
export function boundConstraints(n: number, j: number): [IlpConstraint, IlpConstraint] {
  const unit = (a: number) => Array.from({ length: n }, (_, i) => (i === j - 1 ? a : 0));
  return [
    { coeffs: unit(1), rhs: 0 },
    { coeffs: unit(-1), rhs: -1 },
  ];
}

export const zeroOneIlpToIlp: ReductionDef<IlpInstance, number[], IlpInstance, number[]> = {
  id: '0-1-integer-programming-to-integer-programming',
  from: '0-1-integer-programming',
  to: 'integer-programming',
  name: { ja: '0-1整数計画 → 整数計画', en: '0-1 Integer Programming → Integer Programming' },
  summary: {
    ja: '制約はそのまま残し、各変数に 0 ≤ xⱼ ≤ 1 の2本の制約を足す。整数で 0 以上 1 以下なら 0 か 1 しかないので、0-1 整数計画は整数計画の特別な場合になる。',
    en: 'Keep every constraint and add 0 ≤ xⱼ ≤ 1 for each variable. An integer between 0 and 1 is 0 or 1, so 0-1 integer programming is a special case of integer programming.',
  },
  blowup: { ja: '変数 n、制約 m + 2n', en: 'n variables, m + 2n constraints' },
  references: [
    { ...REFS.gareyJohnson1979, locator: '[MP1] INTEGER PROGRAMMING（0-1 の場合を含む）' },
    { ...REFS.karp1972, locator: 'p. 97（0-1 INTEGER PROGRAMMING）' },
    {
      authors: 'Christos H. Papadimitriou',
      title: 'On the complexity of integer programming',
      year: 1981,
      venue: 'Journal of the ACM 28(4), pp. 765–768（整数計画が NP に属すること）',
    },
  ],
  reduce(s) {
    const n = s.numVars;
    const m = s.constraints.length;
    const bounds = Array.from({ length: n }, (_, i) => boundConstraints(n, i + 1)).flat();
    const instance: IlpInstance = {
      numVars: n,
      constraints: [...s.constraints.map((c) => ({ coeffs: [...c.coeffs], rhs: c.rhs })), ...bounds],
    };
    const vars = Array.from({ length: n }, (_, i) => variable(i + 1));
    const original = s.constraints.map((_, i) => item(constraintId(i + 1)));
    const added = bounds.map((_, i) => item(constraintId(m + i + 1)));
    return {
      instance,
      trace: [
        step(
          { ja: '変数と制約をそのまま写す', en: 'Copy the variables and constraints' },
          {
            ja: '不等式は1本も変えません。変わるのは「変数が取れる値」だけです。',
            en: 'No inequality changes; only the values a variable may take.',
          },
          [...vars, ...original],
          [...vars, ...original],
        ),
        step(
          { ja: '各変数に 0 ≤ xⱼ ≤ 1 を足す', en: 'Add 0 ≤ xⱼ ≤ 1 for each variable' },
          {
            ja: `xⱼ ≥ 0 と −xⱼ ≥ −1 の2本ずつ、合わせて ${2 * n} 本を足します。整数でこの範囲に入るのは 0 と 1 だけなので、解はもとの問題の解とまったく同じになります。`,
            en: `Add xⱼ ≥ 0 and −xⱼ ≥ −1 for each variable (${2 * n} constraints). The only integers in this range are 0 and 1, so the solutions are exactly those of the original problem.`,
          },
          vars,
          added,
        ),
      ],
    };
  },
  liftCertificate: (_s, _b, x) => [...x],
  pushCertificate: (_s, _b, x) => [...x],
};
