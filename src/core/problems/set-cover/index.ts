import type { ProblemDef } from '../../types';
import { familyRefs, familySize, familyStats, findSetCover, kFamilySchema, pickSets, unionOf, type SetFamily } from '../set-family';
import { withCondition } from '../condition';

/** 集合被覆（Karp 1972 の SET COVERING）：k 個以下の集合で全体を覆えるか */
export interface SetCoverInstance extends SetFamily {
  k: number;
}
export type SetCoverCertificate = string[];

export const setCoverProblem: ProblemDef<SetCoverInstance, SetCoverCertificate> = {
  id: 'set-cover',
  ...withCondition({ ja: '集合被覆', en: 'Set Cover' }, { ja: 'k 個以下の集合', en: '≤ k sets' }),
  category: 'set',
  shape: 'sets',
  summary: {
    ja: 'k 個以下の集合を選んで、すべての要素をどれかに含められるか',
    en: 'Can at most k of the sets together contain every element?',
  },
  schema: kFamilySchema,
  verify: (f, ids) => {
    const sets = pickSets(f, ids);
    if (sets === null || sets.length > f.k) return false;
    const u = unionOf(sets);
    return f.universe.every((e) => u.has(e));
  },
  solveSmall: (f, o) => findSetCover(f, f.k, o?.budget),
  size: familySize,
  refs: (f) => [...familyRefs(f), { kind: 'param', id: 'k' }],
  stats: (f) => [...familyStats(f), { label: { ja: '上限 k', en: 'Limit k' }, value: f.k }],
};
