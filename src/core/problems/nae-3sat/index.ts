import type { ProblemDef } from '../../types';
import { cnfRefs, cnfSchema, cnfStats, type Assignment, type Cnf } from '../../shared/cnf';
import { NAE_RULE, solveRule, verifyRule } from '../../shared/clause-search';

/**
 * NAE-3SAT（Garey & Johnson [LO3] NOT-ALL-EQUAL 3SAT）。
 * 各節（リテラル3個以下）に、真のリテラルと偽のリテラルが両方あるようにできるか。
 */
export type Nae3SatInstance = Cnf;
export type Nae3SatCertificate = Assignment;

export const nae3SatProblem: ProblemDef<Nae3SatInstance, Nae3SatCertificate> = {
  id: 'nae-3sat',
  name: { ja: 'NAE-3SAT', en: 'NAE-3SAT' },
  category: 'logic',
  shape: 'formula',
  summary: {
    ja: 'どの節にも、真のリテラルと偽のリテラルが両方あるようにできるか',
    en: 'Can every clause get at least one true and at least one false literal?',
  },
  schema: cnfSchema(3),
  verify: (f, a) => verifyRule(f, a, NAE_RULE),
  solveSmall: (f, o) => solveRule(f, NAE_RULE, o?.budget),
  size: (f) => f.numVars + f.clauses.reduce((s, c) => s + c.length, 0),
  refs: cnfRefs,
  stats: cnfStats,
};
