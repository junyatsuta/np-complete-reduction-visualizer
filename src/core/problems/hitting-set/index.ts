import type { ProblemDef } from '../../types';
import { familyRefs, familySchema, familySize, familyStats, findExactHittingSet, type SetFamily } from '../set-family';

/**
 * ヒッティング集合（Karp 1972 の HITTING SET）。
 * Karp の定義では、要素の集まり W がどの集合ともちょうど1つの要素で交わること（|W ∩ U_i| = 1）を求める。
 * 「少なくとも1つ」で k 個以下を問う、今よく使われる形とは違う。
 */
export type HittingSetInstance = SetFamily;
/** 選んだ要素のID */
export type HittingSetCertificate = string[];

export const hittingSetProblem: ProblemDef<HittingSetInstance, HittingSetCertificate> = {
  id: 'hitting-set',
  name: { ja: 'ヒッティング集合（Karp の形）', en: 'Hitting Set (Karp’s version)' },
  category: 'set',
  shape: 'sets',
  summary: {
    ja: '要素をいくつか選んで、どの集合にも選んだ要素がちょうど1つずつ入るようにできるか',
    en: 'Can we pick elements so that every set contains exactly one of them?',
  },
  schema: familySchema,
  verify: (f, ids) => {
    if (!Array.isArray(ids)) return false;
    const u = new Set(f.universe);
    const w = new Set<string>();
    for (const x of ids as unknown[]) {
      if (typeof x !== 'string' || !u.has(x) || w.has(x)) return false;
      w.add(x);
    }
    return f.sets.every((s) => s.members.filter((m) => w.has(m)).length === 1);
  },
  solveSmall: (f, o) => findExactHittingSet(f, o?.budget),
  size: familySize,
  refs: familyRefs,
  stats: familyStats,
};
