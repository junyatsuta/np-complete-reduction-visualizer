import type { ElementRef, ReductionDef } from '../../types';
import { clauseWithLiterals, literalValue, varRef, type Assignment, type Cnf } from '../../shared/cnf';
import type { Max2SatInstance } from '../../problems/max-2sat';
import { REFS, firstAndRest, param, step } from '../helpers';
import { FormulaBuilder, varRefs } from '../formula-build';

/** 変換先の変数：x1..xn、3リテラルの節ごとの d */
function build(f: Cnf) {
  const b = new FormulaBuilder(f.numVars);
  const gadgets: { j: number; d: number; refs: ElementRef[] }[] = [];
  const small: { src: ElementRef[]; made: ElementRef[] } = { src: [], made: [] };
  f.clauses.forEach((c, j) => {
    if (c.length <= 2) {
      small.src.push(...clauseWithLiterals(f, j + 1));
      small.made.push(...b.add([...c]));
      return;
    }
    const [x, y, z] = c;
    const d = b.newVar(`d${j + 1}`);
    const refs: ElementRef[] = [varRef(d)];
    for (const cl of [[x], [y], [z], [d], [-x, -y], [-x, -z], [-y, -z], [x, -d], [y, -d], [z, -d]]) refs.push(...b.add(cl));
    gadgets.push({ j, d, refs });
  });
  const k = 7 * gadgets.length + small.made.filter((r) => r.kind === 'clause').length;
  return { b, gadgets, small, k };
}

export const threeSatToMax2Sat: ReductionDef<Cnf, Assignment, Max2SatInstance, Assignment> = {
  id: '3sat-to-max-2sat',
  from: '3sat',
  to: 'max-2sat',
  name: { ja: '3-SAT → MAX 2-SAT', en: '3-SAT → MAX 2-SAT' },
  summary: {
    ja: '3リテラルの節を、新しい変数 d を使った10個の短い節に置き換える。もとの節が真なら10個のうち最大7個、偽なら最大6個しか満たせない。k = 7 ×（3リテラルの節の数）+（短い節の数）。',
    en: 'Replace each 3-literal clause by ten short clauses with a new variable d. At most 7 of the ten can hold if the clause is true, at most 6 if it is false. k = 7·(3-literal clauses) + (short clauses).',
  },
  blowup: { ja: '変数 n + m、節 ≤ 10m', en: 'n + m variables, ≤ 10m clauses' },
  references: [
    { ...REFS.gjs1976, locator: 'Theorem 1.1（3SAT ∝ MAX 2SAT）' },
    { ...REFS.gareyJohnson1979, locator: '[LO5] MAXIMUM 2-SATISFIABILITY' },
  ],
  reduce(f) {
    const { b, gadgets, small, k } = build(f);
    const instance: Max2SatInstance = { numVars: b.numVars, clauses: b.clauses, k };
    const trace = [
      step(
        { ja: 'もとの変数をそのまま使う', en: 'Keep the original variables' },
        { ja: '変数 x1〜xn はそのまま変換先でも使います。', en: 'Variables x1…xn are kept as they are.' },
        varRefs(1, f.numVars),
        varRefs(1, f.numVars),
      ),
    ];
    const [first, rest] = firstAndRest(gadgets);
    if (first.length > 0)
      trace.push(
        step(
          { ja: `節 C${first[0].j + 1} を10個の短い節にする`, en: `Turn C${first[0].j + 1} into ten short clauses` },
          {
            ja: '(a ∨ b ∨ c) に新しい d を用意し、(a)(b)(c)(d)(¬a ∨ ¬b)(¬a ∨ ¬c)(¬b ∨ ¬c)(a ∨ ¬d)(b ∨ ¬d)(c ∨ ¬d) を作ります。a, b, c のどれかが真なら d をうまく選んで7個満たせますが、3つとも偽だとどう選んでも6個までです。',
            en: 'For (a ∨ b ∨ c) add a new d and the clauses (a)(b)(c)(d)(¬a ∨ ¬b)(¬a ∨ ¬c)(¬b ∨ ¬c)(a ∨ ¬d)(b ∨ ¬d)(c ∨ ¬d). If any of a, b, c is true, a good d satisfies 7 of them; if all are false, at most 6.',
          },
          clauseWithLiterals(f, first[0].j + 1),
          first[0].refs,
        ),
      );
    if (rest.length > 0)
      trace.push(
        step(
          { ja: '残りの3リテラルの節も同じようにする', en: 'Do the same for the other 3-literal clauses' },
          { ja: '節ごとに別々の d を使います。', en: 'Each clause gets its own d.' },
          rest.flatMap((g) => clauseWithLiterals(f, g.j + 1)),
          rest.flatMap((g) => g.refs),
        ),
      );
    if (small.made.length > 0)
      trace.push(
        step(
          { ja: 'リテラル2個以下の節はそのまま', en: 'Keep clauses with at most two literals' },
          {
            ja: 'もともと2-SATの節なので、そのまま写します。満たせば1個、満たさなければ0個です。',
            en: 'They are already 2-SAT clauses: worth 1 if satisfied, 0 otherwise.',
          },
          small.src,
          small.made,
        ),
      );
    trace.push(
      step(
        { ja: `k = ${k} にする`, en: `Set k = ${k}` },
        {
          ja: `3リテラルの節ごとに最大7個、短い節ごとに最大1個なので、合計 ${k} 個に届く ⇔ どの節もいちばん良い値をとれる ⇔ もとの節がすべて真。`,
          en: `Each 3-literal clause contributes at most 7 and each short clause at most 1, so reaching ${k} ⇔ every gadget is at its best ⇔ every original clause is true.`,
        },
        [],
        [param('k')],
      ),
    );
    return { instance, trace, layoutHint: { type: 'labels', labels: b.labels } };
  },
  liftCertificate: (f, _g, a) => a.slice(0, f.numVars),
  pushCertificate(f, g, a) {
    const { gadgets } = build(f);
    const out: Assignment = [...a];
    while (out.length < g.numVars) out.push(false);
    for (const gd of gadgets) {
      const trues = f.clauses[gd.j].filter((lit) => literalValue(lit, a)).length;
      out[gd.d - 1] = trues >= 2;
    }
    return out;
  },
};
