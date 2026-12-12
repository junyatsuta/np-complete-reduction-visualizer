/**
 * 集合族の問題（集合パッキング・集合被覆・完全被覆・ヒッティング集合）に共通の表現と探索。
 * 要素は ElementRef の kind 'vertex'、集合は kind 'item' で参照する。
 */
import { z } from 'zod';
import type { ElementRef, StatEntry } from '../types';
import { makeBudget } from '../errors';

export interface SetMember {
  id: string;
  members: string[];
}
export interface SetFamily {
  /** 要素の全体（決定的な順序） */
  universe: string[];
  sets: SetMember[];
}

const id = z.string().min(1).max(64);

/** 要素・集合のIDの重複、全体にない要素、同じ集合の中の重複を拒否する */
export function checkFamily(f: SetFamily, ctx: z.RefinementCtx): void {
  const u = new Set(f.universe);
  if (u.size !== f.universe.length) ctx.addIssue({ code: 'custom', message: 'duplicate element' });
  if (new Set(f.sets.map((s) => s.id)).size !== f.sets.length) ctx.addIssue({ code: 'custom', message: 'duplicate set id' });
  for (const s of f.sets) {
    if (new Set(s.members).size !== s.members.length) ctx.addIssue({ code: 'custom', message: `duplicate member in ${s.id}` });
    if (s.members.some((m) => !u.has(m))) ctx.addIssue({ code: 'custom', message: `unknown member in ${s.id}` });
  }
}

const familyShape = {
  universe: z.array(id).max(20000),
  sets: z.array(z.object({ id, members: z.array(id).max(20000) })).max(20000),
};

export const familySchema = z.object(familyShape).superRefine(checkFamily);
export const kFamilySchema = z
  .object({ ...familyShape, k: z.number().int().min(0) })
  .superRefine((f, ctx) => checkFamily(f, ctx));

export function familyRefs(f: SetFamily): ElementRef[] {
  return [...f.universe.map((e): ElementRef => ({ kind: 'vertex', id: e })), ...f.sets.map((s): ElementRef => ({ kind: 'item', id: s.id }))];
}

export function familyStats(f: SetFamily): StatEntry[] {
  return [
    { label: { ja: '要素', en: 'Elements' }, value: f.universe.length },
    { label: { ja: '集合', en: 'Sets' }, value: f.sets.length },
  ];
}

export const familySize = (f: SetFamily): number => f.universe.length + f.sets.reduce((n, s) => n + s.members.length + 1, 0);

/** 集合のIDの並びを、重複なく集合の列に直す（知らないIDや重複があれば null） */
export function pickSets(f: SetFamily, ids: unknown): SetMember[] | null {
  if (!Array.isArray(ids)) return null;
  const byId = new Map(f.sets.map((s) => [s.id, s]));
  const seen = new Set<string>();
  const out: SetMember[] = [];
  for (const x of ids) {
    if (typeof x !== 'string' || seen.has(x)) return null;
    const s = byId.get(x);
    if (!s) return null;
    seen.add(x);
    out.push(s);
  }
  return out;
}

export function pairwiseDisjoint(sets: SetMember[]): boolean {
  const used = new Set<string>();
  for (const s of sets)
    for (const m of s.members) {
      if (used.has(m)) return false;
      used.add(m);
    }
  return true;
}

export const unionOf = (sets: SetMember[]): Set<string> => new Set(sets.flatMap((s) => s.members));

/** 要素 → それを含む集合の番号 */
function incidence(f: SetFamily): Map<string, number[]> {
  const inc = new Map(f.universe.map((e) => [e, [] as number[]]));
  f.sets.forEach((s, i) => s.members.forEach((m) => inc.get(m)?.push(i)));
  return inc;
}

/** 完全被覆（Knuth の Algorithm X と同じ考え方：選び方の最も少ない要素から決める） */
export function findExactCover(f: SetFamily, budget = 2_000_000): string[] | null {
  const tick = makeBudget(budget, 'exact cover');
  const inc = incidence(f);
  const covered = new Set<string>();
  const chosen: number[] = [];
  const usable = (i: number) => f.sets[i].members.every((m) => !covered.has(m));
  const search = (): boolean => {
    tick();
    let best: number[] | null = null;
    for (const e of f.universe) {
      if (covered.has(e)) continue;
      const opts = (inc.get(e) ?? []).filter(usable);
      if (best === null || opts.length < best.length) best = opts;
      if (opts.length === 0) break;
    }
    if (best === null) return true;
    for (const i of best) {
      f.sets[i].members.forEach((m) => covered.add(m));
      chosen.push(i);
      if (search()) return true;
      chosen.pop();
      f.sets[i].members.forEach((m) => covered.delete(m));
    }
    return false;
  };
  return search() ? chosen.sort((a, b) => a - b).map((i) => f.sets[i].id) : null;
}

/** k 個以下の集合で全体を覆う */
export function findSetCover(f: SetFamily, k: number, budget = 2_000_000): string[] | null {
  const tick = makeBudget(budget, 'set cover');
  const inc = incidence(f);
  const count = new Map(f.universe.map((e) => [e, 0]));
  const chosen: number[] = [];
  const search = (): boolean => {
    tick();
    let best: number[] | null = null;
    for (const e of f.universe) {
      if ((count.get(e) ?? 0) > 0) continue;
      const opts = inc.get(e) ?? [];
      if (best === null || opts.length < best.length) best = opts;
    }
    if (best === null) return true;
    if (chosen.length >= k) return false;
    for (const i of best) {
      f.sets[i].members.forEach((m) => count.set(m, (count.get(m) ?? 0) + 1));
      chosen.push(i);
      if (search()) return true;
      chosen.pop();
      f.sets[i].members.forEach((m) => count.set(m, (count.get(m) ?? 0) - 1));
    }
    return false;
  };
  return search() ? chosen.sort((a, b) => a - b).map((i) => f.sets[i].id) : null;
}

/** 互いに交わらない集合を k 個選ぶ */
export function findSetPacking(f: SetFamily, k: number, budget = 2_000_000): string[] | null {
  if (k <= 0) return [];
  const tick = makeBudget(budget, 'set packing');
  const used = new Set<string>();
  const chosen: number[] = [];
  const search = (from: number): boolean => {
    tick();
    if (chosen.length >= k) return true;
    if (chosen.length + (f.sets.length - from) < k) return false;
    for (let i = from; i < f.sets.length; i++) {
      const s = f.sets[i];
      if (s.members.some((m) => used.has(m))) continue;
      s.members.forEach((m) => used.add(m));
      chosen.push(i);
      if (search(i + 1)) return true;
      chosen.pop();
      s.members.forEach((m) => used.delete(m));
    }
    return false;
  };
  return search(0) ? chosen.map((i) => f.sets[i].id) : null;
}

/** どの集合ともちょうど1つの要素で交わる要素の集まり W（Karp の HITTING SET） */
export function findExactHittingSet(f: SetFamily, budget = 2_000_000): string[] | null {
  const tick = makeBudget(budget, 'hitting set');
  // 要素 → それを含む集合の番号
  const inc = incidence(f);
  const hit = new Array<boolean>(f.sets.length).fill(false);
  const chosen: string[] = [];
  // 要素 e を選べるのは、e を含む集合がどれもまだ当たっていないとき
  const usable = (e: string) => (inc.get(e) ?? []).every((i) => !hit[i]);
  const search = (): boolean => {
    tick();
    let best: string[] | null = null;
    for (let i = 0; i < f.sets.length; i++) {
      if (hit[i]) continue;
      const opts = f.sets[i].members.filter(usable);
      if (best === null || opts.length < best.length) best = opts;
      if (opts.length === 0) break;
    }
    if (best === null) return true;
    for (const e of best) {
      const sets = inc.get(e) ?? [];
      sets.forEach((i) => (hit[i] = true));
      chosen.push(e);
      if (search()) return true;
      chosen.pop();
      sets.forEach((i) => (hit[i] = false));
    }
    return false;
  };
  if (!search()) return null;
  const order = new Map(f.universe.map((e, i) => [e, i]));
  return chosen.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
}
