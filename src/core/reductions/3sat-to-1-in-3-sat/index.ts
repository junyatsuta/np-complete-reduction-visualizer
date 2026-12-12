import type { ElementRef, ReductionDef } from '../../types';
import { clauseWithLiterals, varRef, type Assignment, type Cnf } from '../../shared/cnf';
import { ONE_IN_THREE_RULE, clauseValues } from '../../shared/clause-search';
import type { OneInThreeSatInstance } from '../../problems/1-in-3-sat';
import { REFS, firstAndRest, step } from '../helpers';
import { FormulaBuilder, varRefs } from '../formula-build';

interface Gadget {
  /** もとの節の番号（0始まり） */
  j: number;
  /** 新しい変数 a, b, c, d の番号 */
  vars: [number, number, number, number];
  /** 変換先の節の番号（0始まり）3つ */
  clauses: number[];
}

/** 変換先の変数：x1..xn、（2リテラルの節があれば）F と G、節ごとの a, b, c, d */
function build(f: Cnf) {
  const b = new FormulaBuilder(f.numVars);
  const needPad = f.clauses.some((c) => c.length === 2);
  const pad: ElementRef[] = [];
  let G = 0;
  if (needPad) {
    const F = b.newVar('F');
    G = b.newVar('G');
    pad.push(varRef(F), varRef(G), ...b.add([F, -F, G]));
  }
  const units: { src: ElementRef[]; made: ElementRef[] } = { src: [], made: [] };
  const gadgets: Gadget[] = [];
  const gadgetRefs = new Map<number, ElementRef[]>();
  f.clauses.forEach((c, j) => {
    if (c.length === 1) {
      units.src.push(...clauseWithLiterals(f, j + 1));
      units.made.push(...b.add([c[0]]));
      return;
    }
    const [x, y, z] = c.length === 3 ? c : [c[0], c[1], G];
    const vs = ['a', 'b', 'c', 'd'].map((n) => b.newVar(`${n}${j + 1}`)) as [number, number, number, number];
    const [va, vb, vc, vd] = vs;
    const start = b.clauses.length;
    const refs = [...vs.map(varRef), ...b.add([-x, va, vb]), ...b.add([vb, y, vc]), ...b.add([vc, vd, -z])];
    gadgets.push({ j, vars: vs, clauses: [start, start + 1, start + 2] });
    gadgetRefs.set(j, refs);
  });
  return { b, pad, units, gadgets, gadgetRefs };
}

export const threeSatToOneInThreeSat: ReductionDef<Cnf, Assignment, OneInThreeSatInstance, Assignment> = {
  id: '3sat-to-1-in-3-sat',
  from: '3sat',
  to: '1-in-3-sat',
  name: { ja: '3-SAT → 1-in-3 SAT', en: '3-SAT → 1-in-3 SAT' },
  summary: {
    ja: '節 (x ∨ y ∨ z) を、新しい変数 a, b, c, d を使った3つの節 (¬x, a, b)・(b, y, c)・(c, d, ¬z) に置き換える。3つとも「真がちょうど1つ」にできる ⇔ x, y, z のどれかが真。',
    en: 'Replace (x ∨ y ∨ z) by (¬x, a, b), (b, y, c), (c, d, ¬z) with new a, b, c, d. All three can have exactly one true literal ⇔ one of x, y, z is true.',
  },
  blowup: { ja: '変数 ≤ n + 4m + 2、節 ≤ 3m + 1', en: '≤ n + 4m + 2 variables, ≤ 3m + 1 clauses' },
  references: [
    { ...REFS.gareyJohnson1979, locator: '[LO4] ONE-IN-THREE 3SAT（3SAT から。Schaefer 1978）' },
    {
      authors: 'Thomas J. Schaefer',
      title: 'The Complexity of Satisfiability Problems',
      year: 1978,
      venue: 'Proc. 10th ACM STOC, pp. 216–226',
    },
  ],
  reduce(f) {
    const { b, pad, units, gadgets, gadgetRefs } = build(f);
    const instance: OneInThreeSatInstance = { numVars: b.numVars, clauses: b.clauses };
    const trace = [
      step(
        { ja: 'もとの変数をそのまま使う', en: 'Keep the original variables' },
        { ja: '変数 x1〜xn はそのまま変換先でも使います。', en: 'Variables x1…xn are kept as they are.' },
        varRefs(1, f.numVars),
        varRefs(1, f.numVars),
      ),
    ];
    if (pad.length > 0)
      trace.push(
        step(
          { ja: '「偽」に決まる変数 G を作る', en: 'Make a variable G that must be false' },
          {
            ja: '節 (F, ¬F, G) では F と ¬F のどちらか一方が必ず真なので、G は偽になるしかありません。リテラル2個の節は、3つ目に G を入れて3個にそろえます。',
            en: 'In (F, ¬F, G) exactly one of F, ¬F is true, so G must be false. Two-literal clauses get G as their third literal.',
          },
          [],
          pad,
        ),
      );
    const [first, rest] = firstAndRest(gadgets);
    if (first.length > 0)
      trace.push(
        step(
          { ja: `節 C${first[0].j + 1} を3つの節に置き換える`, en: `Replace C${first[0].j + 1} by three clauses` },
          {
            ja: '(x ∨ y ∨ z) に新しい a, b, c, d を用意し、(¬x, a, b)・(b, y, c)・(c, d, ¬z) を作ります。x, y, z がすべて偽だと、1つ目から a = b = 偽、2つ目から c = 真、3つ目で c と ¬z が両方真になって破綻します。どれかが真なら a〜d をうまく選べます。',
            en: 'For (x ∨ y ∨ z) add new a, b, c, d and the clauses (¬x, a, b), (b, y, c), (c, d, ¬z). If x, y, z are all false, the first forces a = b = false, the second c = true, and the third then has two true literals. If any of them is true, suitable a…d exist.',
          },
          clauseWithLiterals(f, first[0].j + 1),
          gadgetRefs.get(first[0].j) ?? [],
        ),
      );
    if (rest.length > 0)
      trace.push(
        step(
          { ja: '残りの節も同じように置き換える', en: 'Replace the other clauses the same way' },
          {
            ja: '節ごとに別々の a, b, c, d を使います。',
            en: 'Each clause gets its own a, b, c, d.',
          },
          rest.flatMap((g) => clauseWithLiterals(f, g.j + 1)),
          rest.flatMap((g) => gadgetRefs.get(g.j) ?? []),
        ),
      );
    if (units.made.length > 0)
      trace.push(
        step(
          { ja: 'リテラル1個の節はそのまま', en: 'Keep one-literal clauses' },
          {
            ja: 'リテラルが1つだけの節では、「ちょうど1つが真」と「真になる」は同じです。',
            en: 'For a one-literal clause, “exactly one true” is the same as “true”.',
          },
          units.src,
          units.made,
        ),
      );
    return { instance, trace, layoutHint: { type: 'labels', labels: b.labels } };
  },
  liftCertificate: (f, _g, a) => a.slice(0, f.numVars),
  pushCertificate(f, g, a) {
    const { b, gadgets } = build(f);
    const out: Assignment = [...a];
    while (out.length < g.numVars) out.push(false);
    // F・G は偽のまま（(F, ¬F, G) は ¬F だけが真）
    for (const gd of gadgets) {
      // a〜d の16通りから、3つの節がすべて「ちょうど1つ」になるものを選ぶ
      for (let mask = 0; mask < 16; mask++) {
        gd.vars.forEach((v, i) => (out[v - 1] = ((mask >> i) & 1) === 1));
        if (gd.clauses.every((ci) => ONE_IN_THREE_RULE.ok(clauseValues(b.clauses[ci], out)))) break;
      }
    }
    return out;
  },
};
