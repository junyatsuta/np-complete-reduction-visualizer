import { z } from 'zod';
import type { ElementRef, ProblemDef } from '../../types';
import { TooLargeError, makeBudget } from '../../errors';

/**
 * 3次元マッチング。W = {w1..wq}, X = {x1..xq}, Y = {y1..yq} と、三つ組の集合 M ⊆ W×X×Y。
 * 三つ組は要素の番号（1 始まり）で持つ。三つ組の ID は m1, m2, …（並び順）。
 */
export interface ThreeDmInstance {
  q: number;
  triples: [number, number, number][];
}
/** 選んだ三つ組の ID（q 個で、どの要素もちょうど1回ずつ覆う） */
export type ThreeDmCertificate = string[];

export const DIMENSIONS = ['w', 'x', 'y'] as const;
export const tripleId = (i: number): string => `m${i + 1}`;
export const elementId = (dim: number, i: number): string => `${DIMENSIONS[dim]}${i}`;

export const threeDmSchema = z
  .object({
    q: z.number().int().min(1).max(500),
    triples: z.array(z.tuple([z.number().int(), z.number().int(), z.number().int()])).max(100_000),
  })
  .superRefine((s, ctx) => {
    if (s.triples.some((t) => t.some((v) => v < 1 || v > s.q))) ctx.addIssue({ code: 'custom', message: 'element out of range' });
    if (new Set(s.triples.map((t) => t.join(','))).size !== s.triples.length) ctx.addIssue({ code: 'custom', message: 'duplicate triple' });
  }) as z.ZodType<ThreeDmInstance>;

export function verifyThreeDm(s: ThreeDmInstance, cert: unknown): boolean {
  if (!Array.isArray(cert) || cert.length !== s.q) return false;
  const byId = new Map(s.triples.map((t, i) => [tripleId(i), t]));
  const used = DIMENSIONS.map(() => new Set<number>());
  const seen = new Set<string>();
  for (const id of cert as unknown[]) {
    if (typeof id !== 'string' || seen.has(id)) return false;
    seen.add(id);
    const t = byId.get(id);
    if (!t) return false;
    for (let d = 0; d < 3; d++) {
      if (used[d].has(t[d])) return false;
      used[d].add(t[d]);
    }
  }
  return used.every((u) => u.size === s.q);
}

/**
 * 完全マッチングを探す。まだ覆われていない要素のうち、使える三つ組が最も少ないものから決める。
 */
export function findThreeDm(s: ThreeDmInstance, budget = 2_000_000): ThreeDmCertificate | null {
  const tick = makeBudget(budget, '3-dimensional matching');
  // 要素（次元 d・番号 v）→ それを含む三つ組の番号
  const incident = DIMENSIONS.map(() => Array.from({ length: s.q + 1 }, () => [] as number[]));
  s.triples.forEach((t, i) => t.forEach((v, d) => incident[d][v].push(i)));
  const covered = DIMENSIONS.map(() => new Array<boolean>(s.q + 1).fill(false));
  const usable = (i: number) => s.triples[i].every((v, d) => !covered[d][v]);
  const chosen: number[] = [];

  const search = (): boolean => {
    tick();
    if (chosen.length === s.q) return true;
    let best: number[] | null = null;
    for (let d = 0; d < 3 && best?.length !== 0; d++)
      for (let v = 1; v <= s.q; v++) {
        if (covered[d][v]) continue;
        const opts = incident[d][v].filter(usable);
        if (best === null || opts.length < best.length) best = opts;
        if (opts.length === 0) break;
      }
    if (!best || best.length === 0) return false;
    for (const i of best) {
      s.triples[i].forEach((v, d) => (covered[d][v] = true));
      chosen.push(i);
      if (search()) return true;
      chosen.pop();
      s.triples[i].forEach((v, d) => (covered[d][v] = false));
    }
    return false;
  };
  return search() ? chosen.sort((a, b) => a - b).map(tripleId) : null;
}

const SOLVE_MAX_Q = 16;
const SOLVE_MAX_TRIPLES = 120;

export const threeDmProblem: ProblemDef<ThreeDmInstance, ThreeDmCertificate> = {
  id: '3dm',
  name: { ja: '3次元マッチング', en: '3-Dimensional Matching' },
  category: 'set',
  shape: 'triples',
  summary: {
    ja: '三つ組をいくつか選んで、3つのグループのどの要素もちょうど1回ずつ使えるか',
    en: 'Can we pick triples that use every element of the three groups exactly once?',
  },
  schema: threeDmSchema,
  verify: verifyThreeDm,
  solveSmall: (s, o) => {
    // 3-SAT（変数3・節2）からの出力（三つ組 70 個ほど）まで。それより大きいものは探索に時間がかかるので断る
    if (s.q > SOLVE_MAX_Q || s.triples.length > SOLVE_MAX_TRIPLES) throw new TooLargeError('3dm: too large for exhaustive search');
    return findThreeDm(s, o?.budget);
  },
  size: (s) => 3 * s.q + s.triples.length,
  refs: (s) => [
    ...DIMENSIONS.flatMap((_, d) => Array.from({ length: s.q }, (_, i): ElementRef => ({ kind: 'vertex', id: elementId(d, i + 1) }))),
    ...s.triples.map((_, i): ElementRef => ({ kind: 'item', id: tripleId(i) })),
  ],
  stats: (s) => [
    { label: { ja: '各グループの要素', en: 'Elements per group' }, value: s.q },
    { label: { ja: '三つ組', en: 'Triples' }, value: s.triples.length },
  ],
};
