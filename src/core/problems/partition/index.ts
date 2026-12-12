import { z } from 'zod';
import type { ElementRef, ProblemDef } from '../../types';
import { TooLargeError, makeBudget } from '../../errors';
import { pickItems } from '../subset-sum';

/** 分割問題（Karp 1972 の PARTITION）：数を2組に分けて、合計を等しくできるか。Karp に合わせて負の数も許す */
export interface PartitionItem {
  id: string;
  value: bigint;
}
export interface PartitionInstance {
  items: PartitionItem[];
}
/** 一方の組に入れる数のID */
export type PartitionCertificate = string[];

export const partitionSchema = z
  .object({ items: z.array(z.object({ id: z.string().min(1).max(64), value: z.bigint() })).max(20000) })
  .superRefine((s, ctx) => {
    if (new Set(s.items.map((i) => i.id)).size !== s.items.length) ctx.addIssue({ code: 'custom', message: 'duplicate item id' });
  });

const sumOf = (xs: PartitionItem[]) => xs.reduce((a, i) => a + i.value, 0n);

const SOLVE_MAX_ITEMS = 22;

export function findPartition(s: PartitionInstance, budget = 4_200_000): string[] | null {
  const n = s.items.length;
  if (n > SOLVE_MAX_ITEMS) throw new TooLargeError('partition: too many numbers');
  const total = sumOf(s.items);
  if (total % 2n !== 0n) return null;
  const half = total / 2n;
  const tick = makeBudget(budget, 'partition');
  // 片方の組の合計が half になる選び方を総当たり（数は少ない）
  for (let mask = 0; mask < 1 << n; mask++) {
    tick();
    let sum = 0n;
    for (let i = 0; i < n; i++) if (mask & (1 << i)) sum += s.items[i].value;
    if (sum === half) return s.items.filter((_, i) => mask & (1 << i)).map((i) => i.id);
  }
  return null;
}

export const partitionProblem: ProblemDef<PartitionInstance, PartitionCertificate> = {
  id: 'partition',
  name: { ja: '分割問題', en: 'Partition' },
  category: 'number',
  shape: 'numbers',
  summary: {
    ja: '数を2つの組に分けて、両方の合計を等しくできるか',
    en: 'Can the numbers be split into two groups with equal sums?',
  },
  schema: partitionSchema,
  verify: (s, ids) => {
    if (!Array.isArray(ids)) return false;
    const chosen = pickItems(s.items, ids);
    return chosen !== null && 2n * sumOf(chosen) === sumOf(s.items);
  },
  solveSmall: (s, o) => findPartition(s, o?.budget),
  size: (s) => s.items.length,
  refs: (s) => s.items.map((i): ElementRef => ({ kind: 'item', id: i.id })),
  stats: (s) => [
    { label: { ja: '数の個数', en: 'Numbers' }, value: s.items.length },
    { label: { ja: '合計', en: 'Total' }, value: sumOf(s.items).toString() },
  ],
};
