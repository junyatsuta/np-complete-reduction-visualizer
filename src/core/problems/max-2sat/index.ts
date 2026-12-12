import { z } from 'zod';
import type { ProblemDef } from '../../types';
import { cnfRefs, cnfSchema, cnfStats, type Assignment, type Cnf } from '../../shared/cnf';
import { countSatisfied, solveMaxSat } from '../../shared/clause-search';
import { withCondition } from '../condition';

/**
 * MAX 2-SAT（Garey & Johnson [LO5] MAXIMUM 2-SATISFIABILITY）。
 * リテラル2個以下の節の並びと数 k。節を k 個以上同時に満たせるか。
 */
export interface Max2SatInstance extends Cnf {
  k: number;
}
export type Max2SatCertificate = Assignment;

export const max2SatSchema = z
  .object({ numVars: z.number().int(), clauses: z.array(z.array(z.number().int())), k: z.number().int().min(0) })
  .superRefine((f, ctx) => {
    const r = cnfSchema(2).safeParse({ numVars: f.numVars, clauses: f.clauses });
    if (!r.success) ctx.addIssue({ code: 'custom', message: 'invalid 2-CNF' });
    if (f.k > f.clauses.length) ctx.addIssue({ code: 'custom', message: 'k exceeds the number of clauses' });
  }) as z.ZodType<Max2SatInstance>;

export const max2SatProblem: ProblemDef<Max2SatInstance, Max2SatCertificate> = {
  id: 'max-2sat',
  ...withCondition({ ja: 'MAX 2-SAT', en: 'MAX 2-SAT' }, { ja: 'k 個以上の節を満たす', en: '≥ k clauses satisfied' }),
  category: 'logic',
  shape: 'formula',
  summary: {
    ja: 'リテラル2個以下の節のうち、k 個以上を同時に真にできるか',
    en: 'Can at least k of the 2-literal clauses be satisfied at once?',
  },
  schema: max2SatSchema,
  verify: (f, a) =>
    Array.isArray(a) && a.length === f.numVars && a.every((v) => typeof v === 'boolean') && countSatisfied(f, a) >= f.k,
  solveSmall: (f, o) => solveMaxSat(f, f.k, o?.budget),
  size: (f) => f.numVars + f.clauses.reduce((s, c) => s + c.length, 0),
  refs: (f) => [...cnfRefs(f), { kind: 'param', id: 'k' }],
  stats: (f) => [...cnfStats(f), { label: { ja: '目標 k', en: 'Target k' }, value: f.k }],
};
