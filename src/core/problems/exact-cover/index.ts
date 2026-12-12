import type { ProblemDef } from '../../types';
import { familyRefs, familySchema, familySize, familyStats, findExactCover, pairwiseDisjoint, pickSets, unionOf, type SetFamily } from '../set-family';

/** 完全被覆（Karp 1972 の EXACT COVER）：交わらない集合を選んで、全体をちょうど1回ずつ覆えるか */
export type ExactCoverInstance = SetFamily;
export type ExactCoverCertificate = string[];

export const exactCoverProblem: ProblemDef<ExactCoverInstance, ExactCoverCertificate> = {
  id: 'exact-cover',
  name: { ja: '完全被覆', en: 'Exact Cover' },
  category: 'set',
  shape: 'sets',
  summary: {
    ja: '集合をいくつか選んで、どの要素もちょうど1つの集合に入るようにできるか',
    en: 'Can we pick sets so that every element lies in exactly one of them?',
  },
  schema: familySchema,
  verify: (f, ids) => {
    const sets = pickSets(f, ids);
    if (sets === null || !pairwiseDisjoint(sets)) return false;
    const u = unionOf(sets);
    return f.universe.every((e) => u.has(e));
  },
  solveSmall: (f, o) => findExactCover(f, o?.budget),
  size: familySize,
  refs: familyRefs,
  stats: familyStats,
};
