import type { ProblemDef } from '../../types';
import { cnfRefs, cnfSchema, cnfStats, solveCnfSmall, verifyCnf, type Assignment, type Cnf } from '../../shared/cnf';

export type SatInstance = Cnf;
export type SatCertificate = Assignment;

export const satProblem: ProblemDef<SatInstance, SatCertificate> = {
  id: 'sat',
  name: { ja: '充足可能性問題（SAT）', en: 'Boolean Satisfiability (SAT)' },
  category: 'logic',
  shape: 'formula',
  summary: {
    ja: 'CNF論理式を真にする変数の割り当てがあるか',
    en: 'Is there an assignment that makes a CNF formula true?',
  },
  schema: cnfSchema(),
  verify: verifyCnf,
  solveSmall: (f) => solveCnfSmall(f),
  size: (f) => f.numVars + f.clauses.reduce((s, c) => s + c.length, 0),
  refs: cnfRefs,
  stats: cnfStats,
};
