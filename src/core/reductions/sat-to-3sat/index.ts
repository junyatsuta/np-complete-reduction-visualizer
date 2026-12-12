import type { ElementRef, ReductionDef } from '../../types';
import {
  clauseWithLiterals,
  formatClause,
  literalValue,
  varRef,
  type Assignment,
  type Cnf,
} from '../../shared/cnf';
import { REFS, step } from '../helpers';

/** 節の中の重複リテラルを取り除く（最初の出現順を保つ） */
function dedupe(clause: number[]): number[] {
  return [...new Set(clause)];
}

interface SplitInfo {
  /** 元の節番号（1始まり） */
  source: number;
  /** 作られた節番号（1始まり）の範囲 */
  created: number[];
  /** 新しく導入した変数番号 */
  aux: number[];
}

function build(f: Cnf): { out: Cnf; kept: [number, number][]; splits: SplitInfo[] } {
  let next = f.numVars;
  const clauses: number[][] = [];
  const kept: [number, number][] = [];
  const splits: SplitInfo[] = [];
  f.clauses.forEach((raw, idx) => {
    const c = dedupe(raw);
    const j = idx + 1;
    if (c.length <= 3) {
      clauses.push(c);
      kept.push([j, clauses.length]);
      return;
    }
    // (l1 ∨ l2 ∨ y1)(¬y1 ∨ l3 ∨ y2)…(¬y_{k-3} ∨ l_{k-1} ∨ l_k)
    const k = c.length;
    const aux: number[] = [];
    for (let i = 0; i < k - 3; i++) aux.push(++next);
    const created: number[] = [];
    clauses.push([c[0], c[1], aux[0]]);
    created.push(clauses.length);
    for (let i = 1; i < k - 3; i++) {
      clauses.push([-aux[i - 1], c[i + 1], aux[i]]);
      created.push(clauses.length);
    }
    clauses.push([-aux[k - 4], c[k - 2], c[k - 1]]);
    created.push(clauses.length);
    splits.push({ source: j, created, aux });
  });
  return { out: { numVars: next, clauses }, kept, splits };
}

const MAX_DETAILED_SPLITS = 6;

export const satTo3Sat: ReductionDef<Cnf, Assignment, Cnf, Assignment> = {
  id: 'sat-to-3sat',
  from: 'sat',
  to: '3sat',
  name: { ja: 'SAT → 3-SAT', en: 'SAT → 3-SAT' },
  summary: {
    ja: '4つ以上のリテラルを持つ節を、新しい変数でつないだ3リテラルの節の鎖に分割する。',
    en: 'Split every clause with four or more literals into a chain of 3-literal clauses linked by fresh variables.',
  },
  blowup: { ja: '変数・節ともに O(元のリテラル数)', en: 'O(L) variables and clauses (L = number of literals)' },
  references: [
    { ...REFS.sipser, locator: 'Theorem 7.32 の証明の後半（任意のCNFを3CNFへ）' },
    { ...REFS.clrs, locator: '§34.4, Theorem 34.10' },
    REFS.karp1972,
  ],
  reduce(f) {
    const { out, kept, splits } = build(f);
    const created = (j: number): ElementRef[] => clauseWithLiterals(out, j);
    const trace = [
      step(
        { ja: '変数をそのまま写す', en: 'Copy the variables' },
        {
          ja: `元の変数 x1〜x${f.numVars} はそのまま使います。`,
          en: `The original variables x1…x${f.numVars} are kept as they are.`,
        },
        Array.from({ length: f.numVars }, (_, i) => varRef(i + 1)),
        Array.from({ length: f.numVars }, (_, i) => varRef(i + 1)),
      ),
    ];
    if (kept.length > 0) {
      trace.push(
        step(
          { ja: '3リテラル以下の節はそのまま', en: 'Short clauses stay as they are' },
          {
            ja: '長さが3以下の節は、すでに3-SATの形なので変えません（同じリテラルの重複は1つにまとめます）。',
            en: 'Clauses with at most three literals are already in 3-SAT form (duplicate literals are merged).',
          },
          kept.flatMap(([src]) => clauseWithLiterals(f, src)),
          kept.flatMap(([, dst]) => created(dst)),
        ),
      );
    }
    const detailed = splits.slice(0, MAX_DETAILED_SPLITS);
    const rest = splits.slice(MAX_DETAILED_SPLITS);
    for (const s of detailed) {
      const aux = s.aux.map((v) => `x${v}`).join(', ');
      const pieces = s.created.map((j) => formatClause(out.clauses[j - 1])).join(' ∧ ');
      trace.push(
        step(
          { ja: `節 C${s.source} を分割する`, en: `Split clause C${s.source}` },
          {
            ja: `${formatClause(f.clauses[s.source - 1])} は長いので、新しい変数 ${aux} でつないだ ${pieces} に置き換えます。元の節が真のときだけ、新しい変数をうまく選んで全部を真にできます。`,
            en: `${formatClause(f.clauses[s.source - 1])} is too long, so it becomes ${pieces}, chained by the fresh variables ${aux}. All pieces can be satisfied exactly when the original clause is.`,
          },
          clauseWithLiterals(f, s.source),
          [...s.aux.map(varRef), ...s.created.flatMap(created)],
        ),
      );
    }
    if (rest.length > 0) {
      trace.push(
        step(
          { ja: '残りの長い節も同様に分割する', en: 'Split the remaining long clauses the same way' },
          {
            ja: `残り ${rest.length} 個の長い節も、同じ方法で分割します。`,
            en: `The remaining ${rest.length} long clauses are split in the same way.`,
          },
          rest.flatMap((s) => clauseWithLiterals(f, s.source)),
          rest.flatMap((s) => [...s.aux.map(varRef), ...s.created.flatMap(created)]),
        ),
      );
    }
    return { instance: out, trace };
  },
  liftCertificate: (f, _g, a) => a.slice(0, f.numVars),
  pushCertificate(f, g, a) {
    const { splits } = build(f);
    const out = [...a, ...new Array<boolean>(g.numVars - f.numVars).fill(false)];
    for (const s of splits) {
      const c = dedupe(f.clauses[s.source - 1]);
      // y_i は「l1 … l_{i+1} がすべて偽」のとき真
      let anyTrue = false;
      s.aux.forEach((v, i) => {
        if (i === 0) anyTrue = literalValue(c[0], a) || literalValue(c[1], a);
        else anyTrue = anyTrue || literalValue(c[i + 1], a);
        out[v - 1] = !anyTrue;
      });
    }
    return out;
  },
};
