import type { ElementRef, ReductionDef } from '../../types';
import { clauseWithLiterals, literalValue, varRef, type Assignment, type Cnf } from '../../shared/cnf';
import type { Nae3SatInstance } from '../../problems/nae-3sat';
import { REFS, step } from '../helpers';
import { FormulaBuilder, varRefs } from '../formula-build';

/** 変換先の変数の並び：x1..xn（もとの変数）、z、節ごとの w（3リテラルの節だけ） */
function build(f: Cnf) {
  const b = new FormulaBuilder(f.numVars);
  const z = b.newVar('z');
  const short: ElementRef[] = [];
  const shortSrc: ElementRef[] = [];
  const split: ElementRef[] = [];
  const splitSrc: ElementRef[] = [];
  /** 3リテラルの節 j（0始まり）→ その w の変数番号 */
  const wOf = new Map<number, number>();
  f.clauses.forEach((c, j) => {
    if (c.length <= 2) {
      short.push(...b.add([...c, z]));
      shortSrc.push(...clauseWithLiterals(f, j + 1));
    } else {
      const w = b.newVar(`w${j + 1}`);
      wOf.set(j, w);
      split.push(varRef(w), ...b.add([c[0], c[1], w]), ...b.add([-w, c[2], z]));
      splitSrc.push(...clauseWithLiterals(f, j + 1));
    }
  });
  return { b, z, short, shortSrc, split, splitSrc, wOf };
}

export const threeSatToNae3Sat: ReductionDef<Cnf, Assignment, Nae3SatInstance, Assignment> = {
  id: '3sat-to-nae-3sat',
  from: '3sat',
  to: 'nae-3sat',
  name: { ja: '3-SAT → NAE-3SAT', en: '3-SAT → NAE-3SAT' },
  summary: {
    ja: '新しい変数 z を全部の節に足す（z は「偽」の役）。4つになった節は、つなぎの変数 w で2つの節に分ける。',
    en: 'Add one new variable z to every clause (z plays “false”). Clauses that now have four literals are split in two with a linking variable w.',
  },
  blowup: { ja: '変数 n + 1 + m、節 ≤ 2m', en: 'n + 1 + m variables, ≤ 2m clauses' },
  references: [
    { ...REFS.gareyJohnson1979, locator: '[LO3] NOT-ALL-EQUAL 3SAT（3SAT から。Schaefer 1978）' },
    {
      authors: 'Thomas J. Schaefer',
      title: 'The Complexity of Satisfiability Problems',
      year: 1978,
      venue: 'Proc. 10th ACM STOC, pp. 216–226',
    },
  ],
  reduce(f) {
    const { b, z, short, shortSrc, split, splitSrc } = build(f);
    const instance: Nae3SatInstance = { numVars: b.numVars, clauses: b.clauses };
    const trace = [
      step(
        { ja: 'もとの変数をそのまま使い、新しい変数 z を足す', en: 'Keep the variables and add a new one, z' },
        {
          ja: 'NAE では、割り当てを全部反転しても条件は変わりません。そこで z が偽になる向きで読むことにし、z を「偽の定数」として使います。',
          en: 'Flipping every variable keeps an NAE assignment valid, so we may read it with z = false and use z as the constant “false”.',
        },
        varRefs(1, f.numVars),
        varRefs(1, z),
      ),
    ];
    if (short.length > 0)
      trace.push(
        step(
          { ja: 'リテラル2個以下の節に z を足す', en: 'Add z to clauses with at most two literals' },
          {
            ja: 'z が偽なので、節に偽のリテラルは必ずあります。残る条件は「真のリテラルが1つはある」で、もとの節を満たすことと同じです。',
            en: 'With z false, the clause always has a false literal; the remaining condition — some literal is true — is exactly the original clause.',
          },
          shortSrc,
          short,
        ),
      );
    if (split.length > 0)
      trace.push(
        step(
          { ja: '3リテラルの節は w でつないで2つに分ける', en: 'Split 3-literal clauses with a linking w' },
          {
            ja: '(a ∨ b ∨ c ∨ z) はリテラルが4つになるので、(a, b, w) と (¬w, c, z) の2つに分けます。両方の NAE を満たす w がある ⇔ a, b, c, z がすべて同じ値ではない。',
            en: '(a ∨ b ∨ c ∨ z) has four literals, so split it into (a, b, w) and (¬w, c, z). Some w satisfies both NAE clauses ⇔ a, b, c, z are not all equal.',
          },
          splitSrc,
          split,
        ),
      );
    return { instance, trace, layoutHint: { type: 'labels', labels: b.labels } };
  },
  liftCertificate(f, _g, a) {
    const flip = a[f.numVars] === true;
    return a.slice(0, f.numVars).map((v) => (flip ? !v : v));
  },
  pushCertificate(f, g, a) {
    const { wOf } = build(f);
    const out: Assignment = [...a, false];
    while (out.length < g.numVars) out.push(false);
    for (const [j, w] of wOf) {
      const c = f.clauses[j];
      out[w - 1] = !(literalValue(c[0], a) || literalValue(c[1], a));
    }
    return out;
  },
};
