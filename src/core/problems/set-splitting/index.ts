import type { ProblemDef } from '../../types';
import { makeBudget } from '../../errors';
import { familyRefs, familySchema, familySize, familyStats, type SetFamily } from '../set-family';

/**
 * 集合分割（Garey & Johnson [SP4] SET SPLITTING。ハイパーグラフの2彩色とも呼ぶ）。
 * 要素を2つの組 A と B に分けて、どの集合も A と B の両方の要素を含むようにできるか。
 */
export type SetSplittingInstance = SetFamily;
/** 組 A に入れる要素のID（残りは組 B） */
export type SetSplittingCertificate = string[];

/** A に入る要素の集まりで、どの集合も割れているか */
export function isSplit(f: SetFamily, side: Set<string>): boolean {
  return f.sets.every((s) => s.members.some((m) => side.has(m)) && s.members.some((m) => !side.has(m)));
}

/** 要素を前から順に A・B に決め、片側だけで埋まった集合ができたら戻る */
export function findSetSplitting(f: SetFamily, budget = 2_000_000): string[] | null {
  if (f.sets.some((s) => s.members.length < 2)) return null;
  const tick = makeBudget(budget, 'set splitting');
  const order = new Map(f.universe.map((e, i) => [e, i]));
  // 集合ごとに、最後に決まる要素の番号
  const lastOf = f.sets.map((s) => Math.max(...s.members.map((m) => order.get(m) ?? 0)));
  const closing = f.universe.map(() => [] as number[]);
  lastOf.forEach((i, j) => closing[i].push(j));
  const side = new Map<string, boolean>();
  const ok = (i: number) => closing[i].every((j) => new Set(f.sets[j].members.map((m) => side.get(m))).size === 2);
  const search = (i: number): boolean => {
    tick();
    if (i === f.universe.length) return true;
    // A と B を入れ替えても同じなので、最初の要素は A に決める
    for (const a of i === 0 ? [true] : [true, false]) {
      side.set(f.universe[i], a);
      if (ok(i) && search(i + 1)) return true;
    }
    side.delete(f.universe[i]);
    return false;
  };
  return search(0) ? f.universe.filter((e) => side.get(e)) : null;
}

export const setSplittingProblem: ProblemDef<SetSplittingInstance, SetSplittingCertificate> = {
  id: 'set-splitting',
  name: { ja: '集合分割', en: 'Set Splitting' },
  category: 'set',
  shape: 'sets',
  summary: {
    ja: '要素を2組に分けて、どの集合にも両方の組の要素が入るようにできるか',
    en: 'Can the elements be split into two groups so that every set has elements of both groups?',
  },
  schema: familySchema,
  verify: (f, ids) => {
    if (!Array.isArray(ids)) return false;
    const u = new Set(f.universe);
    const a = new Set<string>();
    for (const x of ids as unknown[]) {
      if (typeof x !== 'string' || !u.has(x) || a.has(x)) return false;
      a.add(x);
    }
    return isSplit(f, a);
  },
  solveSmall: (f, o) => findSetSplitting(f, o?.budget),
  size: familySize,
  refs: familyRefs,
  stats: familyStats,
};
