import type { ElementRef, ReductionDef } from '../../types';
import { clauseWithLiterals, varRef, type Assignment, type Cnf } from '../../shared/cnf';
import { elementId, tripleId, type ThreeDmCertificate, type ThreeDmInstance } from '../../problems/3dm';
import { REFS, step } from '../helpers';

/**
 * 要素の番号（Garey & Johnson 1979 Theorem 3.2 の記号）。n 変数・m 節。
 * W：u_i[j] と ū_i[j]。X：a_i[j]、s1[j]、g1[k]。Y：b_i[j]、s2[j]、g2[k]（k = 1..m(n−1)）。
 */
function numbering(n: number, m: number) {
  return {
    q: 2 * m * n,
    u: (i: number, j: number) => 2 * ((i - 1) * m + (j - 1)) + 1,
    ubar: (i: number, j: number) => 2 * ((i - 1) * m + (j - 1)) + 2,
    a: (i: number, j: number) => (i - 1) * m + j,
    s: (j: number) => m * n + j,
    g: (k: number) => m * n + m + k,
  };
}

interface Built {
  instance: ThreeDmInstance;
  /** 変数 i の T_i^t（真を表す三つ組）の番号 */
  trueTriples: number[][];
  falseTriples: number[][];
  /** 節 j のリテラル k の三つ組の番号 */
  clauseTriples: number[][];
  /** ごみ集めの三つ組：garbage[k-1] の中で、W の要素 → 三つ組の番号 */
  garbage: Map<number, number>[];
}

function build(f: Cnf): Built {
  const n = f.numVars;
  const m = f.clauses.length;
  const N = numbering(n, m);
  const triples: [number, number, number][] = [];
  const add = (t: [number, number, number]) => triples.push(t) - 1;
  const trueTriples: number[][] = [];
  const falseTriples: number[][] = [];
  for (let i = 1; i <= n; i++) {
    const t: number[] = [];
    const fl: number[] = [];
    for (let j = 1; j <= m; j++) t.push(add([N.ubar(i, j), N.a(i, j), N.a(i, j)]));
    for (let j = 1; j <= m; j++) fl.push(add([N.u(i, j), N.a(i, (j % m) + 1), N.a(i, j)]));
    trueTriples.push(t);
    falseTriples.push(fl);
  }
  const clauseTriples = f.clauses.map((c, jj) => {
    const j = jj + 1;
    return c.map((lit) => add([lit > 0 ? N.u(lit, j) : N.ubar(-lit, j), N.s(j), N.s(j)]));
  });
  const garbage: Map<number, number>[] = [];
  for (let k = 1; k <= m * (n - 1); k++) {
    const map = new Map<number, number>();
    for (let i = 1; i <= n; i++)
      for (let j = 1; j <= m; j++) {
        map.set(N.u(i, j), add([N.u(i, j), N.g(k), N.g(k)]));
        map.set(N.ubar(i, j), add([N.ubar(i, j), N.g(k), N.g(k)]));
      }
    garbage.push(map);
  }
  return { instance: { q: N.q, triples }, trueTriples, falseTriples, clauseTriples, garbage };
}

/** 図に出す要素の名前（u_i[j] は変数名に合わせて x_i[j] と書く） */
function labels(n: number, m: number): Record<string, string> {
  const N = numbering(n, m);
  const out: Record<string, string> = {};
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++) {
      out[elementId(0, N.u(i, j))] = `x${i}[${j}]`;
      out[elementId(0, N.ubar(i, j))] = `¬x${i}[${j}]`;
      out[elementId(1, N.a(i, j))] = `a${i}[${j}]`;
      out[elementId(2, N.a(i, j))] = `b${i}[${j}]`;
    }
  for (let j = 1; j <= m; j++) {
    out[elementId(1, N.s(j))] = `s1[${j}]`;
    out[elementId(2, N.s(j))] = `s2[${j}]`;
  }
  for (let k = 1; k <= m * (n - 1); k++) {
    out[elementId(1, N.g(k))] = `g1[${k}]`;
    out[elementId(2, N.g(k))] = `g2[${k}]`;
  }
  return out;
}

const tripleRefs = (ids: number[]): ElementRef[] => ids.map((i) => ({ kind: 'item', id: tripleId(i) }));
const elementRefs = (dim: number, ids: number[]): ElementRef[] => ids.map((i) => ({ kind: 'vertex', id: elementId(dim, i) }));
const span = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

export const threeSatTo3dm: ReductionDef<Cnf, Assignment, ThreeDmInstance, ThreeDmCertificate> = {
  id: '3sat-to-3dm',
  from: '3sat',
  to: '3dm',
  name: { ja: '3-SAT → 3次元マッチング', en: '3-SAT → 3-Dimensional Matching' },
  summary: {
    ja: '変数ごとに、三つ組の輪を作る。輪の三つ組を1つおきに取る2通りの取り方が真と偽に当たる。節ごとの三つ組は、真のリテラルの所だけで取れる。余った要素は「ごみ集め」の三つ組で覆う。',
    en: 'Each variable gets a ring of triples; the two ways of taking every other triple mean true and false. A clause triple can only use a true literal’s element, and leftover elements are absorbed by garbage-collection triples.',
  },
  blowup: { ja: '各グループ 2mn 要素、三つ組 2mn + （リテラル数）+ 2m²n(n−1) 個', en: '2mn elements per group and 2mn + (#literals) + 2m²n(n−1) triples' },
  references: [{ ...REFS.gareyJohnson1979, locator: '§3.1.2, Theorem 3.2' }, REFS.karp1972],
  reduce(f) {
    const n = f.numVars;
    const m = f.clauses.length;
    const N = numbering(n, m);
    const b = build(f);
    const vars = span(1, n);
    const ws = vars.flatMap((i) => span(1, m).flatMap((j) => [N.u(i, j), N.ubar(i, j)]));
    const as = vars.flatMap((i) => span(1, m).map((j) => N.a(i, j)));
    const ss = span(1, m).map(N.s);
    const gs = span(1, m * (n - 1)).map(N.g);
    const firstVar = b.trueTriples[0].concat(b.falseTriples[0]);
    const restVars = b.trueTriples.slice(1).flat().concat(b.falseTriples.slice(1).flat());
    const firstWs = span(1, m).flatMap((j) => [N.u(1, j), N.ubar(1, j)]);
    const firstAs = span(1, m).map((j) => N.a(1, j));
    const garbageTriples = b.garbage.flatMap((g) => [...g.values()]);
    return {
      instance: b.instance,
      layoutHint: { type: 'labels', labels: labels(n, m) },
      trace: [
        step(
          { ja: '変数 x1 の輪を作る', en: 'A ring for x1' },
          {
            ja: `節の数 m = ${m} だけ、x1[j]・¬x1[j]（W）、a1[j]（X）、b1[j]（Y）を作り、三つ組を輪につなぎます。a1[j]・b1[j] は輪の中でしか使えません。そのため、取り方は2通りです。(¬x1[j], a1[j], b1[j]) をすべて取る（x1 = 真）か、(x1[j], a1[j+1], b1[j]) をすべて取る（x1 = 偽）かです。取らなかった方の x1[j] または ¬x1[j] が余ります。`,
            en: `For each of the m = ${m} clauses make x1[j], ¬x1[j] (W), a1[j] (X) and b1[j] (Y), linked in a ring of triples. Since a1[j] and b1[j] appear nowhere else, we must take all (¬x1[j], a1[j], b1[j]) (x1 true) or all (x1[j], a1[j+1], b1[j]) (x1 false). The other side’s elements stay free.`,
          },
          [varRef(1)],
          [...elementRefs(0, firstWs), ...elementRefs(1, firstAs), ...elementRefs(2, firstAs), ...tripleRefs(firstVar)],
        ),
        step(
          { ja: '残りの変数の輪', en: 'Rings for the other variables' },
          { ja: 'ほかの変数にも同じ輪を作ります。', en: 'Every other variable gets the same ring.' },
          vars.slice(1).map(varRef),
          [
            ...elementRefs(0, ws.filter((w) => !firstWs.includes(w))),
            ...elementRefs(1, as.filter((x) => !firstAs.includes(x))),
            ...elementRefs(2, as.filter((x) => !firstAs.includes(x))),
            ...tripleRefs(restVars),
          ],
        ),
        step(
          { ja: '節ごとに s1[j]・s2[j] と三つ組を作る', en: 'Clause elements and triples' },
          {
            ja: '節 j に s1[j]（X）と s2[j]（Y）を作り、節のリテラルごとに (そのリテラルの [j] の要素, s1[j], s2[j]) を作ります。s1[j] を覆うには、輪で余った（＝真の）リテラルの要素を使うしかありません。',
            en: 'Clause j gets s1[j] (X) and s2[j] (Y), with a triple (literal’s [j] element, s1[j], s2[j]) for each of its literals. Covering s1[j] needs an element left free by its ring, i.e. a true literal.',
          },
          f.clauses.flatMap((_, j) => clauseWithLiterals(f, j + 1)),
          [...elementRefs(1, ss), ...elementRefs(2, ss), ...tripleRefs(b.clauseTriples.flat())],
        ),
        step(
          { ja: '余った要素を「ごみ集め」で覆う', en: 'Garbage collection' },
          {
            ja: `W の要素は 2mn 個で、輪と節で覆えるのは mn + m 個です。残る m(n−1) = ${m * (n - 1)} 個を覆うため、g1[k]（X）と g2[k]（Y）を同じ数だけ作り、(どの x_i[j] か ¬x_i[j], g1[k], g2[k]) をすべて三つ組にします。`,
            en: `W has 2mn elements; rings and clauses cover mn + m. The remaining m(n−1) = ${m * (n - 1)} are absorbed by g1[k] (X), g2[k] (Y) and all triples (any x_i[j] or ¬x_i[j], g1[k], g2[k]).`,
          },
          vars.map(varRef),
          [...elementRefs(1, gs), ...elementRefs(2, gs), ...tripleRefs(garbageTriples)],
        ),
      ],
    };
  },
  liftCertificate(f, _b, cb) {
    const b = build(f);
    const chosen = new Set(cb);
    return b.trueTriples.map((t) => chosen.has(tripleId(t[0])));
  },
  pushCertificate(f, _b, a) {
    const b = build(f);
    const N = numbering(f.numVars, f.clauses.length);
    const out: number[] = [];
    const usedW = new Set<number>();
    a.forEach((v, ii) => {
      const ts = v ? b.trueTriples[ii] : b.falseTriples[ii];
      for (const t of ts) {
        out.push(t);
        usedW.add(b.instance.triples[t][0]);
      }
    });
    f.clauses.forEach((c, jj) => {
      const k = c.findIndex((lit) => (lit > 0 ? a[lit - 1] : !a[-lit - 1]));
      const t = b.clauseTriples[jj][k];
      out.push(t);
      usedW.add(b.instance.triples[t][0]);
    });
    let k = 0;
    for (let w = 1; w <= N.q; w++) {
      if (usedW.has(w)) continue;
      out.push(b.garbage[k++].get(w) as number);
    }
    return out.sort((x, y) => x - y).map(tripleId);
  },
};
