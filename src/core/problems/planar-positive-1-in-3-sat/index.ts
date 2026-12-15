import { z } from 'zod';
import type { ProblemDef } from '../../types';
import { cnfRefs, cnfSchema, cnfStats, type Assignment, type Cnf } from '../../shared/cnf';
import { solveCdcl } from '../../shared/cdcl';
import { TooLargeError } from '../../errors';
import { findCrossing, type Side } from '../planar-3sat/layout';

/**
 * 平面・正の 1-in-3 SAT（Mulzer–Rote 2008 の POSITIVE PLANAR 1-IN-3-SAT）。
 * 各節は異なる3つの変数（否定なし）で、変数を一直線に並べて節を線の上か下に描いたとき交差しない。
 * どの節でも、真の変数がちょうど1つになるようにできるか。
 */
export interface PlanarPositiveOneInThreeInstance extends Cnf {
  /** 節ごとに、線の上（above）か下（below）か */
  sides: Side[];
}
export type PlanarPositiveOneInThreeCertificate = Assignment;

const baseSchema = cnfSchema(3);

export const planarPositiveOneInThreeSchema = z
  .object({
    numVars: z.number(),
    clauses: z.array(z.array(z.number())),
    sides: z.array(z.enum(['above', 'below'])),
  })
  .superRefine((f, ctx) => {
    const base = baseSchema.safeParse({ numVars: f.numVars, clauses: f.clauses });
    if (!base.success) {
      for (const issue of base.error.issues) ctx.addIssue({ code: 'custom', message: issue.message, path: issue.path });
      return;
    }
    for (const [j, c] of f.clauses.entries()) {
      if (c.length !== 3 || c.some((l) => l < 0) || new Set(c).size !== 3) {
        ctx.addIssue({ code: 'custom', message: `clause ${j + 1} must have three different positive variables`, path: ['clauses', j] });
        return;
      }
    }
    if (f.sides.length !== f.clauses.length) {
      ctx.addIssue({ code: 'custom', message: 'sides must have one entry per clause', path: ['sides'] });
      return;
    }
    const bad = findCrossing(f.clauses, f.sides);
    if (bad) ctx.addIssue({ code: 'custom', message: `clauses ${bad[0] + 1} and ${bad[1] + 1} cross`, path: ['sides'] });
  });

export function verifyOneInThreePositive(f: Cnf, a: unknown): boolean {
  if (!Array.isArray(a) || a.length !== f.numVars || a.some((x) => typeof x !== 'boolean')) return false;
  return f.clauses.every((c) => c.filter((v) => a[v - 1] === true).length === 1);
}

/** 総当たり（CDCL）で解く変数の数の上限。SAT から上限いっぱいでつなぐと変数が十数万個になり、何時間もかかる */
export const MAX_ONE_IN_THREE_SOLVE_VARS = 20_000;

/** 「ちょうど1つ」を CNF（3変数の節と、2つずつの否定）にして解く */
export function solveOneInThreePositive(f: Cnf, budget = 2_000_000): Assignment | null {
  if (f.numVars > MAX_ONE_IN_THREE_SOLVE_VARS) throw new TooLargeError(`variables ${f.numVars} > ${MAX_ONE_IN_THREE_SOLVE_VARS}`);
  const cnf: number[][] = [];
  for (const [x, y, w] of f.clauses) cnf.push([x, y, w], [-x, -y], [-x, -w], [-y, -w]);
  return solveCdcl(f.numVars, cnf, budget);
}

export const planarPositiveOneInThreeProblem: ProblemDef<PlanarPositiveOneInThreeInstance, PlanarPositiveOneInThreeCertificate> = {
  id: 'planar-positive-1-in-3-sat',
  name: { ja: '平面・正の 1-in-3 SAT', en: 'Planar Positive 1-in-3 SAT' },
  category: 'logic',
  shape: 'formula',
  summary: {
    ja: '否定のない3変数の節を、変数の列の上下に交差なく描ける式で、どの節も真の変数をちょうど1つにできるか',
    en: 'Clauses of three un-negated variables drawn above or below a line of variables without crossings: can every clause get exactly one true variable?',
  },
  schema: planarPositiveOneInThreeSchema,
  verify: (f, a) => verifyOneInThreePositive(f, a),
  solveSmall: (f, o) => solveOneInThreePositive(f, o?.budget),
  size: (f) => f.numVars + 3 * f.clauses.length,
  refs: cnfRefs,
  stats: cnfStats,
};
