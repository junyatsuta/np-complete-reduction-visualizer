/**
 * 節ごとの条件（NAE・ちょうど1つ・満たす節の数）が違う論理式を、小さい範囲で総当たりする。
 * 変数を番号の小さい順に決め、決めた変数だけで「もう条件を満たせない」節が出たら引き返す。
 */
import { TooLargeError, makeBudget } from '../errors';
import type { Assignment, Cnf } from './cnf';

/** 節のリテラルの値：1 真、-1 偽、0 未定 */
export type LitState = (1 | -1 | 0)[];

/** 節の条件。partial は未定のリテラルがあるときに「まだ満たせる見込みがあるか」 */
export interface ClauseRule {
  ok(values: boolean[]): boolean;
  possible(states: LitState): boolean;
}

export const NAE_RULE: ClauseRule = {
  ok: (vs) => vs.some((v) => v) && vs.some((v) => !v),
  possible: (st) => !(st.every((x) => x === 1) || st.every((x) => x === -1)),
};

export const ONE_IN_THREE_RULE: ClauseRule = {
  ok: (vs) => vs.filter((v) => v).length === 1,
  possible: (st) => st.filter((x) => x === 1).length <= 1 && st.some((x) => x !== -1),
};

const litVal = (lit: number, a: (boolean | undefined)[]): boolean | undefined => {
  const v = a[Math.abs(lit) - 1];
  return v === undefined ? undefined : lit > 0 ? v : !v;
};

export function clauseValues(clause: number[], a: Assignment): boolean[] {
  return clause.map((lit) => (lit > 0 ? a[lit - 1] === true : a[-lit - 1] === false));
}

export function verifyRule(f: Cnf, a: unknown, rule: ClauseRule): boolean {
  if (!Array.isArray(a) || a.length !== f.numVars || a.some((v) => typeof v !== 'boolean')) return false;
  return f.clauses.every((c) => rule.ok(clauseValues(c, a as Assignment)));
}

/** 変数 → それを含む節の番号 */
function occurrences(f: Cnf): number[][] {
  const occ = Array.from({ length: f.numVars + 1 }, () => [] as number[]);
  f.clauses.forEach((c, j) => c.forEach((lit) => occ[Math.abs(lit)].push(j)));
  return occ;
}

export function solveRule(f: Cnf, rule: ClauseRule, budget = 2_000_000, maxVars = 400): Assignment | null {
  if (f.numVars > maxVars) throw new TooLargeError(`too many variables: ${f.numVars}`);
  const tick = makeBudget(budget, 'clause search');
  const occ = occurrences(f);
  const a: (boolean | undefined)[] = new Array(f.numVars).fill(undefined);
  const state = (c: number[]): LitState => c.map((lit) => {
    const v = litVal(lit, a);
    return v === undefined ? 0 : v ? 1 : -1;
  });
  const search = (i: number): boolean => {
    tick();
    if (i > f.numVars) return true;
    for (const val of [false, true]) {
      a[i - 1] = val;
      if (occ[i].every((j) => rule.possible(state(f.clauses[j]))) && search(i + 1)) return true;
    }
    a[i - 1] = undefined;
    return false;
  };
  return search(1) ? a.map((v) => v === true) : null;
}

/** 満たされる節の数 */
export function countSatisfied(f: Cnf, a: Assignment): number {
  return f.clauses.filter((c) => clauseValues(c, a).some((v) => v)).length;
}

/** 満たされる節が k 個以上の割り当てを探す（もう満たせない節が多すぎたら引き返す） */
export function solveMaxSat(f: Cnf, k: number, budget = 2_000_000, maxVars = 400): Assignment | null {
  if (f.numVars > maxVars) throw new TooLargeError(`too many variables: ${f.numVars}`);
  const tick = makeBudget(budget, 'max sat');
  const occ = occurrences(f);
  const a: (boolean | undefined)[] = new Array(f.numVars).fill(undefined);
  // 節 j が「もう満たせない」（リテラルがすべて偽に決まった）か
  const dead = (j: number) => f.clauses[j].every((lit) => litVal(lit, a) === false);
  let deadCount = 0;
  const limit = f.clauses.length - k;
  const search = (i: number): boolean => {
    tick();
    if (i > f.numVars) return true;
    for (const val of [true, false]) {
      a[i - 1] = val;
      const newly = occ[i].filter((j, idx, arr) => arr.indexOf(j) === idx && dead(j)).length;
      deadCount += newly;
      if (deadCount <= limit && search(i + 1)) return true;
      deadCount -= newly;
    }
    a[i - 1] = undefined;
    return false;
  };
  if (limit < 0) return null;
  return search(1) ? a.map((v) => v === true) : null;
}
