import { z } from 'zod';
import type { ElementRef, ProblemDef } from '../../types';
import { TooLargeError } from '../../errors';

/**
 * 0-1整数計画（Karp 1972 の 0-1 INTEGER PROGRAMMING）：
 * 整数の係数の不等式 Σ_j c_ij·x_j ≥ d_i をすべて満たす 0-1 の値 x_1 … x_n があるか。
 * 目的関数はない（決定問題として、制約を満たす点があるかだけを問う）。
 */
export interface IlpConstraint {
  /** 長さ numVars。coeffs[j] が x_{j+1} の係数 */
  coeffs: number[];
  rhs: number;
}
export interface IlpInstance {
  numVars: number;
  constraints: IlpConstraint[];
}
/** x_{j+1} の値（0 か 1） */
export type IlpCertificate = number[];

export const ilpVarId = (j: number): string => `x${j}`;
export const constraintId = (i: number): string => `r${i}`;

const MAX_ABS = 1_000_000;
const SOLVE_MAX_VARS = 20;

export const ilpSchema = z
  .object({
    numVars: z.number().int().min(1).max(5000),
    constraints: z
      .array(
        z.object({
          coeffs: z.array(z.number().int().min(-MAX_ABS).max(MAX_ABS)),
          rhs: z.number().int().min(-MAX_ABS).max(MAX_ABS),
        }),
      )
      .min(1)
      .max(20000),
  })
  .superRefine((s, ctx) => {
    if (s.constraints.some((c) => c.coeffs.length !== s.numVars)) ctx.addIssue({ code: 'custom', message: 'coefficient count' });
  }) as z.ZodType<IlpInstance>;

/** 左辺の値 Σ c_j x_j */
export const lhs = (c: IlpConstraint, x: IlpCertificate): number => c.coeffs.reduce((s, a, j) => s + a * (x[j] ?? 0), 0);

export function verifyIlp(s: IlpInstance, x: unknown): boolean {
  if (!Array.isArray(x) || x.length !== s.numVars || x.some((v) => v !== 0 && v !== 1)) return false;
  return s.constraints.every((c) => lhs(c, x as number[]) >= c.rhs);
}

export function solveIlpSmall(s: IlpInstance): IlpCertificate | null {
  if (s.numVars > SOLVE_MAX_VARS) throw new TooLargeError(`0-1 ILP: too many variables (${s.numVars})`);
  const n = s.numVars;
  const x = new Array<number>(n).fill(0);
  for (let mask = 0; mask < 2 ** n; mask++) {
    for (let j = 0; j < n; j++) x[j] = (mask >> j) & 1;
    if (s.constraints.every((c) => lhs(c, x) >= c.rhs)) return [...x];
  }
  return null;
}

export function ilpRefs(s: IlpInstance): ElementRef[] {
  return [
    ...Array.from({ length: s.numVars }, (_, j): ElementRef => ({ kind: 'variable', id: ilpVarId(j + 1) })),
    ...s.constraints.map((_, i): ElementRef => ({ kind: 'item', id: constraintId(i + 1) })),
  ];
}

export const zeroOneIlpProblem: ProblemDef<IlpInstance, IlpCertificate> = {
  id: '0-1-integer-programming',
  name: { ja: '0-1整数計画問題', en: '0-1 Integer Programming' },
  category: 'number',
  shape: 'ilp',
  summary: {
    ja: '整数係数の不等式をすべて満たすように、変数に 0 か 1 を選べるか',
    en: 'Can each variable be set to 0 or 1 so that every integer inequality holds?',
  },
  schema: ilpSchema,
  verify: verifyIlp,
  solveSmall: (s) => solveIlpSmall(s),
  size: (s) => s.numVars * s.constraints.length,
  refs: ilpRefs,
  stats: (s) => [
    { label: { ja: '変数', en: 'Variables' }, value: s.numVars },
    { label: { ja: '制約', en: 'Constraints' }, value: s.constraints.length },
  ],
};
