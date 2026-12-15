import type { ElementRef, ReductionDef } from '../../types';
import { clauseWithLiterals, formatLiteral, varRef, type Assignment } from '../../shared/cnf';
import type { Nae3SatInstance } from '../../problems/nae-3sat';
import type { SetSplittingInstance } from '../../problems/set-splitting';
import { REFS, firstAndRest, step } from '../helpers';

/** リテラル x_i（pos）と ¬x_i（neg）の要素 */
export const litElem = (lit: number): string => (lit > 0 ? `p${lit}` : `n${-lit}`);
const varSet = (i: number) => `V${i}`;
const clauseSet = (j: number) => `C${j}`;

export const nae3SatToSetSplitting: ReductionDef<Nae3SatInstance, Assignment, SetSplittingInstance, string[]> = {
  id: 'nae-3sat-to-set-splitting',
  from: 'nae-3sat',
  to: 'set-splitting',
  name: { ja: 'NAE-3SAT → 集合分割', en: 'NAE-3SAT → Set Splitting' },
  summary: {
    ja: 'リテラル x_i と ¬x_i を要素にする。{x_i, ¬x_i} と、節ごとの「節のリテラルの集合」を作る。組 A を「真のリテラル」と読むと、どの集合も割れる ⇔ どの節にも真と偽のリテラルがある。',
    en: 'Make the literals x_i and ¬x_i the elements. Add {x_i, ¬x_i} and, per clause, the set of its literals. Reading group A as “true literals”, every set is split ⇔ every clause has a true and a false literal.',
  },
  blowup: { ja: '要素 2n、集合 n + m', en: '2n elements, n + m sets' },
  references: [
    { ...REFS.gareyJohnson1979, locator: '[SP4] SET SPLITTING（NOT-ALL-EQUAL 3SAT から。Lovász 1973）' },
    {
      authors: 'László Lovász',
      title: 'Coverings and colorings of hypergraphs',
      year: 1973,
      venue: 'Proc. 4th Southeastern Conference on Combinatorics, Graph Theory, and Computing, pp. 3–12',
    },
  ],
  reduce(f) {
    const vars = Array.from({ length: f.numVars }, (_, i) => i + 1);
    const universe = vars.flatMap((i) => [litElem(i), litElem(-i)]);
    const labels: Record<string, string> = {};
    for (const i of vars) {
      labels[litElem(i)] = formatLiteral(i);
      labels[litElem(-i)] = formatLiteral(-i);
      labels[varSet(i)] = `V${i}`;
    }
    const clauseSets = f.clauses.map((c, j) => {
      labels[clauseSet(j + 1)] = `C${j + 1}`;
      return { id: clauseSet(j + 1), members: [...new Set(c.map(litElem))] };
    });
    const instance: SetSplittingInstance = {
      universe,
      sets: [...vars.map((i) => ({ id: varSet(i), members: [litElem(i), litElem(-i)] })), ...clauseSets],
    };
    const elem = (id: string): ElementRef => ({ kind: 'vertex', id });
    const item = (id: string): ElementRef => ({ kind: 'item', id });
    const [first, rest] = firstAndRest(f.clauses.map((_, j) => j + 1));
    const short = f.clauses.filter((c) => new Set(c).size < 2).length;
    return {
      instance,
      layoutHint: { type: 'labels', labels },
      trace: [
        step(
          { ja: 'リテラルを要素にする', en: 'Literals become elements' },
          {
            ja: `変数ごとに、x_i と ¬x_i の2つの要素を作ります（${universe.length} 個）。組 A に入った要素を「真のリテラル」、組 B に入った要素を「偽のリテラル」と読みます。`,
            en: `Each variable gives two elements, x_i and ¬x_i (${universe.length} in all). Elements in group A are read as true literals, those in group B as false ones.`,
          },
          vars.map(varRef),
          universe.map(elem),
        ),
        step(
          { ja: '変数ごとに {x_i, ¬x_i} を作る', en: 'A set {x_i, ¬x_i} per variable' },
          {
            ja: 'この集合が割れることは、x_i と ¬x_i が別の組に入ること、つまり x_i と ¬x_i の一方だけが真であることです。こうして組の分け方が、変数の割り当てと1対1に対応します。',
            en: 'Splitting this set puts x_i and ¬x_i in different groups: exactly one of them is true. So splittings correspond one-to-one to assignments.',
          },
          vars.map(varRef),
          vars.map((i) => item(varSet(i))),
        ),
        step(
          { ja: '節ごとに、そのリテラルの集合を作る', en: 'A set of literals per clause' },
          {
            ja:
              `節 C${first.join('')} のリテラルを集めた集合を作ります。この集合が割れる ⇔ 節に真のリテラルと偽のリテラルの両方がある、つまり NAE の条件です。` +
              (short > 0 ? `リテラルが1種類しかない節は集合の要素が1つになり、決して割れません（NAE でも満たせないので、答えは変わりません）。` : ''),
            en:
              `The literals of clause C${first.join('')} form a set. It is split ⇔ the clause has both a true and a false literal, which is exactly the NAE condition.` +
              (short > 0 ? ' A clause with only one distinct literal gives a one-element set, which can never be split (nor can the clause be NAE-satisfied).' : ''),
          },
          first.flatMap((j) => clauseWithLiterals(f, j)),
          first.map((j) => item(clauseSet(j))),
        ),
        ...(rest.length
          ? [
              step(
                { ja: '残りの節も同じように', en: 'The same for the other clauses' },
                {
                  ja: `集合は全部で ${instance.sets.length} 個です。すべてが割れる分け方 ⇔ NAE の条件を満たす割り当て。`,
                  en: `There are ${instance.sets.length} sets in all. A splitting of all of them ⇔ an NAE-satisfying assignment.`,
                },
                rest.flatMap((j) => clauseWithLiterals(f, j)),
                rest.map((j) => item(clauseSet(j))),
              ),
            ]
          : []),
      ],
    };
  },
  // 組 A に x_i が入っていれば x_i は真
  liftCertificate: (f, _b, side) => {
    const a = new Set(side);
    return Array.from({ length: f.numVars }, (_, i) => a.has(litElem(i + 1)));
  },
  pushCertificate: (f, _b, assignment) => Array.from({ length: f.numVars }, (_, i) => litElem(assignment[i] ? i + 1 : -(i + 1))),
};
