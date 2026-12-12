import { z } from 'zod';
import type { ProblemDef } from '../../types';
import { checkFamily, familyRefs, familySize, familyStats, findExactCover, pairwiseDisjoint, pickSets, unionOf, type SetFamily } from '../set-family';

/**
 * 3つ組の完全被覆 X3C（Garey & Johnson [SP2] EXACT COVER BY 3-SETS）。
 * 要素が 3q 個の全体と、要素3個ずつの集合の族。交わらない q 個を選んで全体を覆えるか。
 */
export type X3cInstance = SetFamily;
export type X3cCertificate = string[];

export const x3cSchema = z
  .object({
    universe: z.array(z.string().min(1).max(64)).max(20000),
    sets: z.array(z.object({ id: z.string().min(1).max(64), members: z.array(z.string().min(1).max(64)).length(3) })).max(20000),
  })
  .superRefine((f, ctx) => {
    checkFamily(f, ctx);
    if (f.universe.length % 3 !== 0) ctx.addIssue({ code: 'custom', message: '|X| must be a multiple of 3' });
  });

export const x3cProblem: ProblemDef<X3cInstance, X3cCertificate> = {
  id: 'x3c',
  name: { ja: '3つ組の完全被覆（X3C）', en: 'Exact Cover by 3-Sets' },
  category: 'set',
  shape: 'sets',
  summary: {
    ja: '3個ずつの集合から交わらないものを選んで、全体をちょうど覆えるか',
    en: 'Can disjoint 3-element sets be picked to cover every element exactly once?',
  },
  schema: x3cSchema,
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
