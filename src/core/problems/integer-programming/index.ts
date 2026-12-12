import type { ProblemDef } from '../../types';
import { TooLargeError, makeBudget } from '../../errors';
import { ilpRefs, ilpSchema, lhs, type IlpInstance } from '../0-1-integer-programming';

/**
 * 整数計画（Garey & Johnson [MP1] INTEGER PROGRAMMING の、目的関数のない形）：
 * 整数の係数の不等式 Σ_j c_ij·x_j ≥ d_i をすべて満たす整数 x_1 … x_n があるか。
 * 0-1 整数計画と同じ形の制約で、変数は 0・1 に限らずどんな整数でもよい。
 * NP に属すること（解があれば、大きさが多項式で抑えられる解がある）は Papadimitriou 1981 による。
 */
export type IntegerProgrammingInstance = IlpInstance;
export type IntegerProgrammingCertificate = number[];

export function verifyIntegerProgram(s: IlpInstance, x: unknown): boolean {
  if (!Array.isArray(x) || x.length !== s.numVars || x.some((v) => !Number.isSafeInteger(v))) return false;
  return s.constraints.every((c) => lhs(c, x as number[]) >= c.rhs);
}

/**
 * 1つの変数だけを含む制約（a·x_j ≥ d）から、各変数の下限・上限を読む。
 * どれかの変数に上下の限りがなければ、総当たりできないので null。
 */
export function variableBounds(s: IlpInstance): { lo: number; hi: number }[] | null {
  const lo = new Array<number>(s.numVars).fill(-Infinity);
  const hi = new Array<number>(s.numVars).fill(Infinity);
  for (const c of s.constraints) {
    const nz = c.coeffs.flatMap((a, j) => (a !== 0 ? [j] : []));
    if (nz.length !== 1) continue;
    const j = nz[0];
    const a = c.coeffs[j];
    if (a > 0) lo[j] = Math.max(lo[j], Math.ceil(c.rhs / a));
    else hi[j] = Math.min(hi[j], Math.floor(c.rhs / a));
  }
  if (lo.some((x) => !Number.isFinite(x)) || hi.some((x) => !Number.isFinite(x))) return null;
  return lo.map((l, j) => ({ lo: l, hi: hi[j] }));
}

const SOLVE_MAX_BOX = 2_000_000;

export function solveIntegerProgramSmall(s: IlpInstance, budget = 2_000_000): IntegerProgrammingCertificate | null {
  const bounds = variableBounds(s);
  if (!bounds) throw new TooLargeError('integer programming: some variable is unbounded');
  if (bounds.some((b) => b.lo > b.hi)) return null;
  const box = bounds.reduce((p, b) => p * (b.hi - b.lo + 1), 1);
  if (box > SOLVE_MAX_BOX) throw new TooLargeError('integer programming: search box too large');
  const tick = makeBudget(budget, 'integer programming');
  const x = bounds.map((b) => b.lo);
  for (;;) {
    tick();
    if (s.constraints.every((c) => lhs(c, x) >= c.rhs)) return [...x];
    let j = 0;
    while (j < x.length && x[j] === bounds[j].hi) {
      x[j] = bounds[j].lo;
      j++;
    }
    if (j === x.length) return null;
    x[j]++;
  }
}

export const integerProgrammingProblem: ProblemDef<IntegerProgrammingInstance, IntegerProgrammingCertificate> = {
  id: 'integer-programming',
  name: { ja: '整数計画問題', en: 'Integer Programming' },
  category: 'number',
  shape: 'ilp',
  summary: {
    ja: '整数係数の不等式をすべて満たすように、変数に整数を選べるか',
    en: 'Can the variables be given integer values so that every integer inequality holds?',
  },
  schema: ilpSchema,
  verify: verifyIntegerProgram,
  solveSmall: (s, o) => solveIntegerProgramSmall(s, o?.budget),
  size: (s) => s.numVars * s.constraints.length,
  refs: ilpRefs,
  stats: (s) => [
    { label: { ja: '変数', en: 'Variables' }, value: s.numVars },
    { label: { ja: '制約', en: 'Constraints' }, value: s.constraints.length },
  ],
};
