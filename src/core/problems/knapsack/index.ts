import { z } from 'zod';
import type { ElementRef, ProblemDef } from '../../types';
import { findKnapsack } from '../../shared/solvers';
import { pickItems } from '../subset-sum';
import { withCondition } from '../condition';

export interface KnapsackItem {
  id: string;
  weight: bigint;
  value: bigint;
}
/** 決定問題：重さの合計 ≤ capacity で、価値の合計 ≥ goal にできるか */
export interface KnapsackInstance {
  items: KnapsackItem[];
  capacity: bigint;
  goal: bigint;
}
export type KnapsackCertificate = string[];

export const knapsackSchema = z
  .object({
    items: z
      .array(z.object({ id: z.string().min(1).max(64), weight: z.bigint().nonnegative(), value: z.bigint().nonnegative() }))
      .max(20000),
    capacity: z.bigint().nonnegative(),
    goal: z.bigint().nonnegative(),
  })
  .superRefine((s, ctx) => {
    if (new Set(s.items.map((i) => i.id)).size !== s.items.length)
      ctx.addIssue({ code: 'custom', message: 'duplicate item id' });
  });

export const knapsackProblem: ProblemDef<KnapsackInstance, KnapsackCertificate> = {
  id: 'knapsack',
  ...withCondition({ ja: 'ナップサック問題', en: 'Knapsack' }, { ja: '重さの上限内で価値が目標以上', en: 'value ≥ goal within the capacity' }),
  category: 'number',
  shape: 'numbers',
  summary: {
    ja: '重さの上限を守りながら、価値の合計を目標以上にできるか',
    en: 'Can we reach the value goal without exceeding the weight capacity?',
  },
  schema: knapsackSchema,
  verify: (s, ids) => {
    const chosen = pickItems(s.items, ids);
    if (chosen === null) return false;
    const w = chosen.reduce((a, i) => a + i.weight, 0n);
    const v = chosen.reduce((a, i) => a + i.value, 0n);
    return w <= s.capacity && v >= s.goal;
  },
  solveSmall: (s, o) => {
    const r = findKnapsack(s.items, s.capacity, s.goal, o?.budget);
    return r === null ? null : r.map((i) => s.items[i].id);
  },
  size: (s) => s.items.length,
  refs: (s) => [
    ...s.items.map((i): ElementRef => ({ kind: 'item', id: i.id })),
    { kind: 'param', id: 'capacity' },
    { kind: 'param', id: 'goal' },
  ],
  stats: (s) => [
    { label: { ja: '品物の数', en: 'Items' }, value: s.items.length },
    { label: { ja: '容量の桁数', en: 'Digits of capacity' }, value: s.capacity.toString().length },
  ],
};
