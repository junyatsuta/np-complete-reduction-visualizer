import type { ProblemDef } from '../../types';
import { cnfRefs, cnfSchema, cnfStats, solveCnfSmall, verifyCnf, type Assignment, type Cnf } from '../../shared/cnf';

/** 各節のリテラルが3個以下（同じ節に同じリテラルを重複させない）のCNF */
export type ThreeSatInstance = Cnf;
export type ThreeSatCertificate = Assignment;

export const threeSatProblem: ProblemDef<ThreeSatInstance, ThreeSatCertificate> = {
  id: '3sat',
  name: { ja: '3-SAT', en: '3-SAT' },
  category: 'logic',
  shape: 'formula',
  summary: {
    ja: '各節のリテラルが3個以下のCNF論理式を真にできるか',
    en: 'SAT where every clause has at most three literals',
  },
  schema: cnfSchema(3),
  verify: verifyCnf,
  solveSmall: (f) => solveCnfSmall(f),
  size: (f) => f.numVars + f.clauses.reduce((s, c) => s + c.length, 0),
  refs: cnfRefs,
  stats: cnfStats,
};
