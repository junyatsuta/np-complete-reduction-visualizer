import type { ProblemDef } from '../../types';
import { cnfRefs, cnfSchema, cnfStats, type Assignment, type Cnf } from '../../shared/cnf';
import { ONE_IN_THREE_RULE, solveRule, verifyRule } from '../../shared/clause-search';

/**
 * 1-in-3 SAT（Garey & Johnson [LO4] ONE-IN-THREE 3SAT）。
 * 各節（リテラル3個以下）で、真のリテラルがちょうど1つになるようにできるか。
 */
export type OneInThreeSatInstance = Cnf;
export type OneInThreeSatCertificate = Assignment;

export const oneInThreeSatProblem: ProblemDef<OneInThreeSatInstance, OneInThreeSatCertificate> = {
  id: '1-in-3-sat',
  name: { ja: '1-in-3 SAT', en: '1-in-3 SAT' },
  category: 'logic',
  shape: 'formula',
  summary: {
    ja: 'どの節も、真のリテラルがちょうど1つになるようにできるか',
    en: 'Can every clause get exactly one true literal?',
  },
  schema: cnfSchema(3),
  verify: (f, a) => verifyRule(f, a, ONE_IN_THREE_RULE),
  solveSmall: (f, o) => solveRule(f, ONE_IN_THREE_RULE, o?.budget),
  size: (f) => f.numVars + f.clauses.reduce((s, c) => s + c.length, 0),
  refs: cnfRefs,
  stats: cnfStats,
};
