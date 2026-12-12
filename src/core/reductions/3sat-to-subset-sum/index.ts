import type { ElementRef, ReductionDef } from '../../types';
import { clauseWithLiterals, literalRef, literalValue, varRef, type Assignment, type Cnf } from '../../shared/cnf';
import type { SubsetSumInstance, SubsetSumItem } from '../../problems/subset-sum';
import { REFS, firstAndRest, param, step } from '../helpers';

const BASE = 10n;

/** 桁の並び：上位から x1…xn、C1…Cm */
function digitsToBigint(digits: number[]): bigint {
  return digits.reduce((acc, d) => acc * BASE + BigInt(d), 0n);
}

export const yId = (i: number): string => `y${i}`;
export const zId = (i: number): string => `z${i}`;
export const gId = (j: number): string => `g${j}`;
export const hId = (j: number): string => `h${j}`;

export const threeSatToSubsetSum: ReductionDef<Cnf, Assignment, SubsetSumInstance, string[]> = {
  id: '3sat-to-subset-sum',
  from: '3sat',
  to: 'subset-sum',
  name: { ja: '3-SAT → 部分和', en: '3-SAT → Subset Sum' },
  summary: {
    ja: '10進数の桁を「変数の桁」と「節の桁」に分け、リテラルを数にする。繰り上がりが起きないので、桁ごとに条件を確かめられる。',
    en: 'Give every variable and every clause its own decimal digit and encode literals as numbers. No carries occur, so each digit checks one condition.',
  },
  blowup: { ja: '数 2n + 2m 個、各 n + m 桁', en: '2n + 2m numbers of n + m digits' },
  references: [{ ...REFS.sipser, locator: 'Theorem 7.56（SUBSET-SUM is NP-complete）' }, { ...REFS.clrs, locator: '§34.5.5, Theorem 34.15' }],
  reduce(f) {
    const n = f.numVars;
    const m = f.clauses.length;
    const width = n + m;
    const digitVec = (): number[] => new Array<number>(width).fill(0);
    const items: SubsetSumItem[] = [];
    const varItems: SubsetSumItem[][] = [];
    for (let i = 1; i <= n; i++) {
      const y = digitVec();
      const z = digitVec();
      y[i - 1] = 1;
      z[i - 1] = 1;
      f.clauses.forEach((c, j) => {
        if (c.includes(i)) y[n + j] = 1;
        if (c.includes(-i)) z[n + j] = 1;
      });
      const pair = [
        { id: yId(i), value: digitsToBigint(y) },
        { id: zId(i), value: digitsToBigint(z) },
      ];
      varItems.push(pair);
      items.push(...pair);
    }
    const slackItems: SubsetSumItem[] = [];
    for (let j = 1; j <= m; j++) {
      const d = digitVec();
      d[n + j - 1] = 1;
      slackItems.push({ id: gId(j), value: digitsToBigint(d) }, { id: hId(j), value: digitsToBigint(d) });
    }
    items.push(...slackItems);
    const target = digitsToBigint([...new Array<number>(n).fill(1), ...new Array<number>(m).fill(3)]);
    const instance: SubsetSumInstance = { items, target };

    const occurrences = (i: number): ElementRef[] =>
      f.clauses.flatMap((c, j) => c.flatMap((lit, k) => (Math.abs(lit) === i ? [literalRef(j + 1, k + 1)] : [])));
    const itemRef = (it: SubsetSumItem): ElementRef => ({ kind: 'item', id: it.id });
    const [first, rest] = firstAndRest(Array.from({ length: n }, (_, i) => i + 1));
    const trace = [
      step(
        { ja: '変数 x1 に2つの数 y1, z1 を作る', en: 'Make two numbers y1, z1 for x1' },
        {
          ja: 'y1（x1 = 真）と z1（x1 = 偽）は、どちらも x1 の桁が 1。さらに y1 は x1 を含む節の桁、z1 は ¬x1 を含む節の桁が 1 です。',
          en: 'y1 (x1 = true) and z1 (x1 = false) both have a 1 in the x1 digit. y1 also has a 1 in every clause digit containing x1; z1 in those containing ¬x1.',
        },
        first.flatMap((i) => [varRef(i), ...occurrences(i)]),
        first.flatMap((i) => varItems[i - 1].map(itemRef)),
      ),
    ];
    if (rest.length > 0)
      trace.push(
        step(
          { ja: '残りの変数にも数を作る', en: 'Do the same for the other variables' },
          {
            ja: `x2〜x${n} についても yᵢ, zᵢ を作ります。変数の桁の目標は 1 なので、yᵢ と zᵢ のちょうど片方を選ぶ ＝ 真偽を決める、になります。`,
            en: `Create yᵢ, zᵢ for x2…x${n}. Each variable digit must sum to 1, so exactly one of yᵢ, zᵢ is chosen — a truth value.`,
          },
          rest.flatMap((i) => [varRef(i), ...occurrences(i)]),
          rest.flatMap((i) => varItems[i - 1].map(itemRef)),
        ),
      );
    trace.push(
      step(
        { ja: '節ごとに調整用の数 gⱼ, hⱼ を作る', en: 'Add slack numbers gⱼ, hⱼ per clause' },
        {
          ja: '節の桁だけが 1 の数を2つずつ用意します。真のリテラルが1〜3個あれば、これらを0〜2個足して節の桁をちょうど 3 にできます。0個だと最大でも 2 にしかなりません。',
          en: 'Add two numbers with a single 1 in the clause digit. With 1–3 true literals we can top the digit up to exactly 3; with none, at most 2 is reachable.',
        },
        f.clauses.flatMap((_, j) => clauseWithLiterals(f, j + 1)),
        slackItems.map(itemRef),
      ),
      step(
        { ja: '目標値を 1…1 3…3 にする', en: 'Set the target to 1…1 3…3' },
        {
          ja: `変数の桁は 1、節の桁は 3 にします（目標値 ${target.toString()}）。各桁の和は多くても 5 なので繰り上がりは起きません。`,
          en: `Variable digits are 1 and clause digits are 3 (target ${target.toString()}). No digit sum exceeds 5, so there are no carries.`,
        },
        [],
        [param('target')],
      ),
    );
    const columnLabels = [...Array.from({ length: n }, (_, i) => `x${i + 1}`), ...Array.from({ length: m }, (_, j) => `C${j + 1}`)];
    return { instance, trace, layoutHint: { type: 'table', columnLabels, base: 10 } };
  },
  liftCertificate: (f, _b, ids) => {
    const s = new Set(ids);
    return Array.from({ length: f.numVars }, (_, i) => s.has(yId(i + 1)));
  },
  pushCertificate(f, _b, a) {
    const ids: string[] = [];
    for (let i = 1; i <= f.numVars; i++) ids.push(a[i - 1] ? yId(i) : zId(i));
    f.clauses.forEach((c, j) => {
      const t = c.filter((lit) => literalValue(lit, a)).length;
      if (t <= 2) ids.push(gId(j + 1));
      if (t <= 1) ids.push(hId(j + 1));
    });
    return ids;
  },
};
