import { z } from 'zod';
import type { ElementRef, ProblemDef } from '../../types';
import { cnfRefs, cnfSchema, cnfStats, solveCnfDpll, verifyCnf, type Assignment, type Cnf } from '../../shared/cnf';
import { findCrossing, type Side } from './layout';

/**
 * 平面3-SAT（変数を一直線に並べた形）。
 * 変数 x1, x2, … をこの順に一直線に並べ、各節を線の上か下に描いたとき、同じ側の節どうしが交差しない3-SAT。
 * 変数と節を結んだグラフに「変数を順に通る閉路」を足しても平面的に描ける、という Lichtenstein の形と同じ。
 */
export interface Planar3SatInstance extends Cnf {
  /** 節ごとに、線の上（above）か下（below）か */
  sides: Side[];
}
export type Planar3SatCertificate = Assignment;

const baseSchema = cnfSchema(3);

export const planar3SatSchema = z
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
    if (f.sides.length !== f.clauses.length) {
      ctx.addIssue({ code: 'custom', message: 'sides must have one entry per clause', path: ['sides'] });
      return;
    }
    const bad = findCrossing(f.clauses, f.sides);
    if (bad) {
      ctx.addIssue({ code: 'custom', message: `clauses ${bad[0] + 1} and ${bad[1] + 1} cross`, path: ['sides'] });
    }
  });

export const planar3SatProblem: ProblemDef<Planar3SatInstance, Planar3SatCertificate> = {
  id: 'planar-3sat',
  name: { ja: '平面3-SAT', en: 'Planar 3-SAT' },
  category: 'logic',
  shape: 'formula',
  summary: {
    ja: '変数を一列に並べ、節を線の上下に交差なく描ける3-SATを真にできるか',
    en: '3-SAT whose clauses can be drawn above or below a line of variables without crossings',
  },
  schema: planar3SatSchema,
  verify: (f, a) => verifyCnf(f, a),
  solveSmall: (f, options) => solveCnfDpll(f, options?.budget),
  size: (f) => f.numVars + f.clauses.reduce((s, c) => s + c.length, 0),
  refs: (f): ElementRef[] => cnfRefs(f),
  stats: cnfStats,
};
