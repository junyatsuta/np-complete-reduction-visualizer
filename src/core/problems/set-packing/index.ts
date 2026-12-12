import type { ProblemDef } from '../../types';
import { familyRefs, familySize, familyStats, findSetPacking, kFamilySchema, pairwiseDisjoint, pickSets, type SetFamily } from '../set-family';
import { withCondition } from '../condition';

/** 集合パッキング（Karp 1972 の SET PACKING）：互いに交わらない集合を k 個選べるか */
export interface SetPackingInstance extends SetFamily {
  k: number;
}
/** 選んだ集合のID */
export type SetPackingCertificate = string[];

export const setPackingProblem: ProblemDef<SetPackingInstance, SetPackingCertificate> = {
  id: 'set-packing',
  ...withCondition({ ja: '集合パッキング', en: 'Set Packing' }, { ja: 'k 個以上の集合', en: '≥ k sets' }),
  category: 'set',
  shape: 'sets',
  summary: {
    ja: '集合の中から、どの2つも共通の要素をもたないものを k 個選べるか',
    en: 'Can we pick k sets, no two of which share an element?',
  },
  schema: kFamilySchema,
  verify: (f, ids) => {
    const sets = pickSets(f, ids);
    return sets !== null && sets.length >= f.k && pairwiseDisjoint(sets);
  },
  solveSmall: (f, o) => findSetPacking(f, f.k, o?.budget),
  size: familySize,
  refs: (f) => [...familyRefs(f), { kind: 'param', id: 'k' }],
  stats: (f) => [...familyStats(f), { label: { ja: '目標 k', en: 'Target k' }, value: f.k }],
};
