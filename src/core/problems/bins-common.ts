/**
 * ビンパッキングとマルチプロセッサスケジューリングに共通の形。
 * どちらも「正の数を、合計が容量を超えない k 個以下の組に分けられるか」で、呼び方だけが違う
 * （ビンパッキング：品物の大きさ・箱の容量・箱の数、スケジューリング：仕事の長さ・締切・機械の数）。
 */
import { z } from 'zod';
import type { ElementRef, LocalizedText, ProblemDef, ProblemId, StatEntry } from '../types';
import { TooLargeError, makeBudget } from '../errors';

export interface BinItem {
  id: string;
  value: bigint;
}
export interface BinsInstance {
  items: BinItem[];
  /** 1つの組の合計の上限（箱の容量・締切） */
  capacity: bigint;
  /** 組の数の上限（箱の数・機械の数） */
  bins: number;
}
/** 組ごとの品物の ID（組の数は bins 以下） */
export type BinsCertificate = string[][];

export const binsSchema = z
  .object({
    items: z.array(z.object({ id: z.string().min(1).max(64), value: z.bigint().positive() })).max(20000),
    capacity: z.bigint().nonnegative(),
    bins: z.number().int().min(1).max(1000),
  })
  .superRefine((s, ctx) => {
    if (new Set(s.items.map((i) => i.id)).size !== s.items.length) ctx.addIssue({ code: 'custom', message: 'duplicate item id' });
  }) as z.ZodType<BinsInstance>;

export function verifyBins(s: BinsInstance, cert: unknown): boolean {
  if (!Array.isArray(cert) || cert.length > s.bins) return false;
  const byId = new Map(s.items.map((i) => [i.id, i.value]));
  const used = new Set<string>();
  for (const bin of cert as unknown[]) {
    if (!Array.isArray(bin)) return false;
    let sum = 0n;
    for (const id of bin as unknown[]) {
      if (typeof id !== 'string' || used.has(id)) return false;
      const v = byId.get(id);
      if (v === undefined) return false;
      used.add(id);
      sum += v;
    }
    if (sum > s.capacity) return false;
  }
  return used.size === s.items.length;
}

const SOLVE_MAX_ITEMS = 16;

/** 大きい順に、空いている組へ入れていく総当たり（同じ残り容量の組は1つだけ試す） */
export function findBins(s: BinsInstance, budget = 2_000_000): BinsCertificate | null {
  if (s.items.length > SOLVE_MAX_ITEMS) throw new TooLargeError('bins: too many items');
  if (s.items.some((i) => i.value > s.capacity)) return null;
  const tick = makeBudget(budget, 'bin packing');
  const order = [...s.items].sort((a, b) => (a.value > b.value ? -1 : a.value < b.value ? 1 : 0));
  const k = Math.min(s.bins, Math.max(order.length, 1));
  const load = new Array<bigint>(k).fill(0n);
  const groups: string[][] = Array.from({ length: k }, () => []);
  const place = (idx: number): boolean => {
    tick();
    if (idx === order.length) return true;
    const it = order[idx];
    const tried = new Set<bigint>();
    for (let b = 0; b < k; b++) {
      if (load[b] + it.value > s.capacity || tried.has(load[b])) continue;
      tried.add(load[b]);
      load[b] += it.value;
      groups[b].push(it.id);
      if (place(idx + 1)) return true;
      groups[b].pop();
      load[b] -= it.value;
    }
    return false;
  };
  if (!place(0)) return null;
  return groups.filter((g) => g.length > 0);
}

export function binsProblem(
  id: ProblemId,
  naming: Pick<ProblemDef<BinsInstance, BinsCertificate>, 'name' | 'condition'>,
  summary: LocalizedText,
  labels: { items: LocalizedText; capacity: LocalizedText; bins: LocalizedText },
): ProblemDef<BinsInstance, BinsCertificate> {
  return {
    id,
    ...naming,
    category: 'number',
    shape: 'bins',
    summary,
    schema: binsSchema,
    verify: verifyBins,
    solveSmall: (s, o) => findBins(s, o?.budget),
    size: (s) => s.items.length,
    refs: (s) => [
      ...s.items.map((i): ElementRef => ({ kind: 'item', id: i.id })),
      { kind: 'param', id: 'capacity' },
      { kind: 'param', id: 'bins' },
    ],
    stats: (s): StatEntry[] => [
      { label: labels.items, value: s.items.length },
      { label: labels.capacity, value: s.capacity.toString() },
      { label: labels.bins, value: s.bins },
    ],
  };
}
