import { z } from 'zod';
import type { ElementRef, ProblemDef } from '../../types';
import { findSubsetSum } from '../../shared/solvers';

export interface SubsetSumItem {
  id: string;
  value: bigint;
}
export interface SubsetSumInstance {
  items: SubsetSumItem[];
  target: bigint;
}
/** 選んだ項目のID */
export type SubsetSumCertificate = string[];

const itemId = z.string().min(1).max(64);

export const subsetSumSchema = z
  .object({
    items: z.array(z.object({ id: itemId, value: z.bigint().nonnegative() })).max(20000),
    target: z.bigint().nonnegative(),
  })
  .superRefine((s, ctx) => {
    if (new Set(s.items.map((i) => i.id)).size !== s.items.length)
      ctx.addIssue({ code: 'custom', message: 'duplicate item id' });
  });

export function pickItems<T extends { id: string }>(items: T[], ids: string[]): T[] | null {
  const byId = new Map(items.map((i) => [i.id, i]));
  const seen = new Set<string>();
  const out: T[] = [];
  for (const id of ids) {
    const it = byId.get(id);
    if (!it || seen.has(id)) return null;
    seen.add(id);
    out.push(it);
  }
  return out;
}

export const subsetSumProblem: ProblemDef<SubsetSumInstance, SubsetSumCertificate> = {
  id: 'subset-sum',
  name: { ja: '部分和問題', en: 'Subset Sum' },
  category: 'number',
  shape: 'numbers',
  summary: {
    ja: 'いくつかの数を選んで、合計をちょうど目標値にできるか',
    en: 'Can some of the numbers add up exactly to the target?',
  },
  schema: subsetSumSchema,
  verify: (s, ids) => {
    const chosen = pickItems(s.items, ids);
    return chosen !== null && chosen.reduce((acc, i) => acc + i.value, 0n) === s.target;
  },
  solveSmall: (s, o) => {
    const r = findSubsetSum(
      s.items.map((i) => i.value),
      s.target,
      o?.budget,
    );
    return r === null ? null : r.map((i) => s.items[i].id);
  },
  size: (s) => s.items.length,
  refs: (s) => [...s.items.map((i): ElementRef => ({ kind: 'item', id: i.id })), { kind: 'param', id: 'target' }],
  stats: (s) => [
    { label: { ja: '数の個数', en: 'Numbers' }, value: s.items.length },
    { label: { ja: '目標値の桁数', en: 'Digits of target' }, value: s.target.toString().length },
  ],
};
