import type { ElementRef, ReductionDef } from '../../types';
import { clauseWithLiterals, formatLiteral, varRef, type Assignment, type Cnf } from '../../shared/cnf';
import { constraintId, ilpVarId, type IlpConstraint, type IlpInstance } from '../../problems/0-1-integer-programming';
import { REFS, step } from '../helpers';

/**
 * 節 C の不等式。真になるリテラルを数えると
 *   Σ_{x ∈ C} x + Σ_{¬x ∈ C} (1 − x) ≥ 1
 * これを整理して Σ_j (p_j − q_j)·x_j ≥ 1 − q。p_j・q_j は節の中の x_j・¬x_j の個数、q は否定のリテラルの個数。
 * 重複も x ∨ ¬x も、個数を数えるだけでそのまま正しい（Karp は重複のない節を仮定して c_ij = ±1 と書いている）。
 */
export function clauseConstraint(n: number, clause: number[]): IlpConstraint {
  const coeffs = new Array<number>(n).fill(0);
  let neg = 0;
  for (const lit of clause) {
    if (lit > 0) coeffs[lit - 1] += 1;
    else {
      coeffs[-lit - 1] -= 1;
      neg += 1;
    }
  }
  return { coeffs, rhs: 1 - neg };
}

const item = (id: string): ElementRef => ({ kind: 'item', id });

/** 「x1 + (1 − x2) ≥ 1」の形（整理する前） */
const countForm = (clause: number[]): string => `${clause.map((l) => (l > 0 ? `x${l}` : `(1 − x${-l})`)).join(' + ')} ≥ 1`;

export const satToZeroOneIlp: ReductionDef<Cnf, Assignment, IlpInstance, number[]> = {
  id: 'sat-to-0-1-integer-programming',
  from: 'sat',
  to: '0-1-integer-programming',
  name: { ja: 'SAT → 0-1整数計画', en: 'SAT → 0-1 Integer Programming' },
  summary: {
    ja: '真を 1、偽を 0 とし、各節を「真になるリテラルが1つ以上」という不等式にする。',
    en: 'Read true as 1 and false as 0, and turn each clause into the inequality "at least one literal is true".',
  },
  blowup: { ja: '変数 n、制約 m（係数は n·m 個）', en: 'n variables, m constraints (n·m coefficients)' },
  references: [{ ...REFS.karp1972, locator: 'Theorem（SATISFIABILITY ∝ 0-1 INTEGER PROGRAMMING）' }],
  reduce(f) {
    const n = f.numVars;
    const constraints = f.clauses.map((c) => clauseConstraint(n, c));
    const m = constraints.length;
    const labels = Object.fromEntries(f.clauses.map((_, j) => [constraintId(j + 1), `C${j + 1}`]));
    const c1 = f.clauses[0];
    const trace = [
      step(
        { ja: '変数を 0-1 の変数にする', en: 'Make each variable a 0-1 variable' },
        {
          ja: `論理式の変数 x1 … x${n} を、そのまま 0 か 1 をとる変数にします。1 が真、0 が偽です。¬x は 1 − x で表せます。`,
          en: `Each variable x1 … x${n} becomes a variable taking 0 or 1: 1 is true, 0 is false. ¬x is written 1 − x.`,
        },
        Array.from({ length: n }, (_, i) => varRef(i + 1)),
        Array.from({ length: n }, (_, i): ElementRef => ({ kind: 'variable', id: ilpVarId(i + 1) })),
      ),
      step(
        { ja: '節を不等式にする', en: 'Turn a clause into an inequality' },
        {
          ja: `節 C1 = (${c1.map(formatLiteral).join(' ∨ ')}) が真 ⇔ 真のリテラルが1つ以上 ⇔ ${countForm(c1)}。定数を右辺に移すと、右辺は 1 −（否定のリテラルの数）= ${constraints[0].rhs} になります。`,
          en: `C1 = (${c1.map(formatLiteral).join(' ∨ ')}) is true ⇔ at least one literal is true ⇔ ${countForm(c1)}. Moving the constants right gives the right-hand side 1 − (number of negated literals) = ${constraints[0].rhs}.`,
        },
        clauseWithLiterals(f, 1),
        [item(constraintId(1))],
      ),
      ...(m > 1
        ? [
            step(
              { ja: '残りの節も不等式に', en: 'The remaining clauses too' },
              {
                ja: `節 C2 … C${m} も同じように不等式にします。すべての不等式を満たす 0-1 の値 ⇔ すべての節を真にする割り当て。`,
                en: `Clauses C2 … C${m} become inequalities the same way. A 0-1 point satisfying all of them ⇔ an assignment satisfying every clause.`,
              },
              f.clauses.slice(1).flatMap((_, j) => clauseWithLiterals(f, j + 2)),
              constraints.slice(1).map((_, j) => item(constraintId(j + 2))),
            ),
          ]
        : []),
    ];
    return { instance: { numVars: n, constraints }, trace, layoutHint: { type: 'labels', labels } };
  },
  liftCertificate: (f, _s, x) => Array.from({ length: f.numVars }, (_, i) => x[i] === 1),
  pushCertificate: (f, _s, a) => Array.from({ length: f.numVars }, (_, i) => (a[i] ? 1 : 0)),
};
