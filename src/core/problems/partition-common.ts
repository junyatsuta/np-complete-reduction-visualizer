/**
 * 3分割・4分割の共通部分。数の並び（部分和と同じ形）を、k 個ずつの組に分けて各組の合計を B にする。
 * Garey & Johnson の定義どおり、各数は B/(k+1) < a < B/(k−1)、合計は（組の数）×B とする。
 * target を B（各組の合計）として使う。
 */
import { z } from 'zod';
import type { ElementRef, ProblemDef, ProblemId, LocalizedText } from '../types';
import { TooLargeError, makeBudget } from '../errors';
import type { SubsetSumInstance } from './subset-sum';

export type PartitionInstance = SubsetSumInstance;
/** 組ごとの数の ID */
export type PartitionCertificate = string[][];

/** 数 a が範囲 B/(k+1) < a < B/(k−1) に入るか */
export const inPartitionRange = (a: bigint, bound: bigint, k: number): boolean =>
  a * BigInt(k + 1) > bound && a * BigInt(k - 1) < bound;

/** 定義の条件（個数・範囲・合計）のうち、満たしていないもの */
export function partitionProblems(s: PartitionInstance, k: number): ('count' | 'range' | 'sum')[] {
  const out: ('count' | 'range' | 'sum')[] = [];
  const n = s.items.length;
  if (n === 0 || n % k !== 0) out.push('count');
  if (s.items.some((i) => !inPartitionRange(i.value, s.target, k))) out.push('range');
  const sum = s.items.reduce((acc, i) => acc + i.value, 0n);
  if (n % k === 0 && sum !== BigInt(n / k) * s.target) out.push('sum');
  return out;
}

function partitionSchema(k: number) {
  return z
    .object({
      items: z.array(z.object({ id: z.string().min(1).max(64), value: z.bigint().positive() })).min(k).max(20000),
      target: z.bigint().positive(),
    })
    .superRefine((s, ctx) => {
      if (new Set(s.items.map((i) => i.id)).size !== s.items.length) ctx.addIssue({ code: 'custom', message: 'duplicate item id' });
      for (const p of partitionProblems(s, k)) ctx.addIssue({ code: 'custom', message: `partition condition: ${p}` });
    }) as z.ZodType<PartitionInstance>;
}

export function verifyPartition(s: PartitionInstance, cert: unknown, k: number): boolean {
  if (!Array.isArray(cert) || cert.length * k !== s.items.length) return false;
  const byId = new Map(s.items.map((i) => [i.id, i.value]));
  const used = new Set<string>();
  for (const g of cert as unknown[]) {
    if (!Array.isArray(g) || g.length !== k) return false;
    let sum = 0n;
    for (const id of g as unknown[]) {
      if (typeof id !== 'string' || used.has(id)) return false;
      const v = byId.get(id);
      if (v === undefined) return false;
      used.add(id);
      sum += v;
    }
    if (sum !== s.target) return false;
  }
  return used.size === s.items.length;
}

/**
 * k 個ずつの組に分ける。同じ値の数は区別せず（値ごとの個数で）探し、失敗した状態を覚えておく。
 * 残りの最大の数を含む組を、それ以下の値の組み合わせから選ぶ。
 */
export function findPartition(s: PartitionInstance, k: number, budget = 2_000_000): PartitionCertificate | null {
  if (s.items.length === 0 || s.items.length % k !== 0) return null;
  const tick = makeBudget(budget, `${k}-partition`);
  const values = [...new Set(s.items.map((i) => i.value))].sort((a, b) => (a > b ? -1 : a < b ? 1 : 0));
  const index = new Map(values.map((v, i) => [v, i]));
  const counts = values.map(() => 0);
  for (const it of s.items) counts[index.get(it.value) as number]++;
  const failed = new Set<string>();
  const groups: number[][] = [];

  /** 値の番号 from 以降から、合計 rest になる r 個（番号は広義単調増加）を選ぶ */
  const pick = (r: number, from: number, rest: bigint, acc: number[], out: number[][]) => {
    if (r === 0) {
      if (rest === 0n) out.push([...acc]);
      return;
    }
    for (let i = from; i < values.length; i++) {
      if (values[i] * BigInt(r) < rest) break; // これ以降の値は小さくなるだけなので届かない
      if (counts[i] === 0 || values[i] > rest) continue;
      counts[i]--;
      acc.push(i);
      pick(r - 1, i, rest - values[i], acc, out);
      acc.pop();
      counts[i]++;
    }
  };

  const search = (left: number): boolean => {
    tick();
    if (left === 0) return true;
    const key = counts.join(',');
    if (failed.has(key)) return false;
    const first = counts.findIndex((c) => c > 0);
    counts[first]--;
    const options: number[][] = [];
    pick(k - 1, first, s.target - values[first], [], options);
    for (const opt of options) {
      for (const i of opt) counts[i]--;
      groups.push([first, ...opt]);
      if (search(left - 1)) return true;
      groups.pop();
      for (const i of opt) counts[i]++;
    }
    counts[first]++;
    failed.add(key);
    return false;
  };
  if (!search(s.items.length / k)) return null;

  // 値の番号を、数の ID に戻す（同じ値の数は並び順に使う）
  const pools = values.map(() => [] as string[]);
  for (const it of s.items) pools[index.get(it.value) as number].push(it.id);
  return groups.map((g) => g.map((i) => pools[i].shift() as string));
}

/**
 * maxSolveItems：総当たりで解く数の個数の上限。サイトで変換先として出てくる大きさ
 * （3次元マッチング 8 組からの 4分割 32 個、4分割 8 個からの 3分割 90 個）が収まるように選ぶ。
 */
export function makePartitionProblem(
  id: ProblemId,
  k: number,
  name: LocalizedText,
  summary: LocalizedText,
  maxSolveItems: number,
): ProblemDef<PartitionInstance, PartitionCertificate> {
  return {
    id,
    name,
    category: 'number',
    shape: 'numbers',
    summary,
    schema: partitionSchema(k),
    verify: (s, c) => verifyPartition(s, c, k),
    solveSmall: (s, o) => {
      // 総当たりは数 maxSolveItems 個まで。それより大きいものは、帰着の連鎖では元の問題の解を送って使う
      if (s.items.length > maxSolveItems) throw new TooLargeError(`${id}: too large for exhaustive search`);
      return findPartition(s, k, o?.budget);
    },
    size: (s) => s.items.length,
    refs: (s) => [...s.items.map((i): ElementRef => ({ kind: 'item', id: i.id })), { kind: 'param', id: 'target' }],
    stats: (s) => [
      { label: { ja: '数の個数', en: 'Numbers' }, value: s.items.length },
      { label: { ja: '組の数', en: 'Groups' }, value: Math.floor(s.items.length / k) },
      { label: { ja: '各組の合計の桁数', en: 'Digits of the group sum' }, value: s.target.toString().length },
    ],
  };
}
