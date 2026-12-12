/** CNF論理式の共通処理。リテラルは DIMACS と同じく ±(変数番号, 1始まり) */
import { z } from 'zod';
import type { ElementRef, StatEntry } from '../types';
import { TooLargeError } from '../errors';

export interface Cnf {
  numVars: number;
  clauses: number[][];
}

/** 割り当て：index i が変数 x_{i+1} の真偽 */
export type Assignment = boolean[];

export const MAX_CNF_VARS = 5000;
export const MAX_CNF_CLAUSES = 20000;

export function cnfSchema(maxLiteralsPerClause?: number) {
  return z
    .object({
      numVars: z.number().int().min(1).max(MAX_CNF_VARS),
      clauses: z
        .array(z.array(z.number().int()).min(1).max(maxLiteralsPerClause ?? MAX_CNF_VARS * 2))
        .min(1)
        .max(MAX_CNF_CLAUSES),
    })
    .superRefine((f, ctx) => {
      for (const clause of f.clauses) {
        const seen = new Set<number>();
        for (const lit of clause) {
          if (lit === 0 || Math.abs(lit) > f.numVars) {
            ctx.addIssue({ code: 'custom', message: `literal ${lit} out of range` });
            return;
          }
          if (maxLiteralsPerClause !== undefined && seen.has(lit)) {
            ctx.addIssue({ code: 'custom', message: `duplicate literal ${lit} in clause` });
            return;
          }
          seen.add(lit);
        }
      }
    });
}

export const literalValue = (lit: number, a: Assignment): boolean =>
  lit > 0 ? a[lit - 1] === true : a[-lit - 1] === false;

export function verifyCnf(f: Cnf, a: Assignment): boolean {
  if (!Array.isArray(a) || a.length !== f.numVars) return false;
  if (a.some((v) => typeof v !== 'boolean')) return false;
  return f.clauses.every((c) => c.some((lit) => literalValue(lit, a)));
}

export function solveCnfSmall(f: Cnf, maxVars = 22): Assignment | null {
  if (f.numVars > maxVars) {
    throw new TooLargeError(`too many variables: ${f.numVars}`);
  }
  const n = f.numVars;
  const a: Assignment = new Array<boolean>(n).fill(false);
  for (let mask = 0; mask < 2 ** n; mask++) {
    for (let i = 0; i < n; i++) a[i] = ((mask >> i) & 1) === 1;
    if (f.clauses.every((c) => c.some((lit) => literalValue(lit, a)))) return [...a];
  }
  return null;
}

export const varId = (i: number): string => `x${i}`;
export const clauseId = (j: number): string => `c${j}`;
export const literalId = (j: number, k: number): string => `c${j}:l${k}`;

export const varRef = (i: number): ElementRef => ({ kind: 'variable', id: varId(i) });
export const clauseRef = (j: number): ElementRef => ({ kind: 'clause', id: clauseId(j) });
export const literalRef = (j: number, k: number): ElementRef => ({ kind: 'literal', id: literalId(j, k) });

/** 節 j（1始まり）とそのリテラルの参照 */
export function clauseWithLiterals(f: Cnf, j: number): ElementRef[] {
  return [clauseRef(j), ...f.clauses[j - 1].map((_, k) => literalRef(j, k + 1))];
}

export function cnfRefs(f: Cnf): ElementRef[] {
  const out: ElementRef[] = [];
  for (let i = 1; i <= f.numVars; i++) out.push(varRef(i));
  f.clauses.forEach((_, j) => out.push(...clauseWithLiterals(f, j + 1)));
  return out;
}

export function cnfStats(f: Cnf): StatEntry[] {
  return [
    { label: { ja: '変数', en: 'Variables' }, value: f.numVars },
    { label: { ja: '節', en: 'Clauses' }, value: f.clauses.length },
    { label: { ja: 'リテラル', en: 'Literals' }, value: f.clauses.reduce((s, c) => s + c.length, 0) },
  ];
}

export const formatLiteral = (lit: number): string => (lit > 0 ? `x${lit}` : `¬x${-lit}`);
export const formatClause = (c: number[]): string => `(${c.map(formatLiteral).join(' ∨ ')})`;

/**
 * 単位伝播つきの DPLL。総当たりより大きな論理式（帰着で作った数十〜数百変数）を解くため。
 * 決定的（変数は番号の小さい順に、真→偽の順で試す）。手数が budget を超えたら TooLargeError。
 */
export function solveCnfDpll(f: Cnf, budget = 200_000): Assignment | null {
  const n = f.numVars;
  // 0: 未定, 1: 真, -1: 偽
  const val = new Int8Array(n + 1);
  const trail: number[] = [];
  let steps = 0;
  const tick = () => {
    steps += 1;
    if (steps > budget) throw new TooLargeError('DPLL: search budget exceeded');
  };
  const litVal = (lit: number): number => (lit > 0 ? val[lit] : -val[-lit]);
  const assign = (lit: number) => {
    val[Math.abs(lit)] = lit > 0 ? 1 : -1;
    trail.push(Math.abs(lit));
  };
  /** 単位伝播。矛盾したら false */
  const propagate = (): boolean => {
    for (;;) {
      tick();
      let changed = false;
      for (const c of f.clauses) {
        let unassigned = 0;
        let last = 0;
        let sat = false;
        for (const lit of c) {
          const v = litVal(lit);
          if (v > 0) {
            sat = true;
            break;
          }
          if (v === 0) {
            unassigned += 1;
            last = lit;
          }
        }
        if (sat) continue;
        if (unassigned === 0) return false;
        if (unassigned === 1) {
          assign(last);
          changed = true;
        }
      }
      if (!changed) return true;
    }
  };
  const undoTo = (len: number) => {
    while (trail.length > len) val[trail.pop() as number] = 0;
  };
  const search = (): boolean => {
    if (!propagate()) return false;
    let pick = 0;
    for (let i = 1; i <= n; i++) {
      if (val[i] === 0) {
        pick = i;
        break;
      }
    }
    if (pick === 0) return true;
    for (const lit of [pick, -pick]) {
      const mark = trail.length;
      assign(lit);
      if (search()) return true;
      undoTo(mark);
    }
    return false;
  };
  if (!search()) return null;
  return Array.from({ length: n }, (_, i) => val[i + 1] > 0);
}
