/**
 * マス目の問題（ラテン方陣補完・数独）に共通する型と処理。
 * 数字は 1 始まり。空きマスは null。
 */
import { z } from 'zod';
import type { ElementRef } from '../types';
import { makeBudget } from '../errors';

/** 空きマスを null とした正方形の盤面 */
export type GridCells = (number | null)[][];
/** すべてのマスが埋まった盤面（解） */
export type FilledGrid = number[][];

/** マスのID（1 始まり）。例：'r2c3' */
export const cellId = (row: number, col: number): string => `r${row + 1}c${col + 1}`;
export const cellRef = (row: number, col: number): ElementRef => ({ kind: 'cell', id: cellId(row, col) });

/** すべてのマスの参照（行優先） */
export function gridRefs(cells: GridCells): ElementRef[] {
  return cells.flatMap((row, r) => row.map((_, c) => cellRef(r, c)));
}

export const countBlanks = (cells: GridCells): number => cells.reduce((s, row) => s + row.filter((x) => x === null).length, 0);

/**
 * 同じ数字が2回現れてはいけないマスの組（行・列・必要ならブロック）。
 * box を与えると box×box のブロックも加える（数独）。
 */
export function constraintGroups(size: number, box?: number): [number, number][][] {
  const groups: [number, number][][] = [];
  for (let r = 0; r < size; r++) groups.push(Array.from({ length: size }, (_, c) => [r, c] as [number, number]));
  for (let c = 0; c < size; c++) groups.push(Array.from({ length: size }, (_, r) => [r, c] as [number, number]));
  if (box !== undefined)
    for (let br = 0; br < size; br += box)
      for (let bc = 0; bc < size; bc += box) {
        const g: [number, number][] = [];
        for (let r = br; r < br + box; r++) for (let c = bc; c < bc + box; c++) g.push([r, c]);
        groups.push(g);
      }
  return groups;
}

/** 盤面の形と値の範囲を確かめる zod の部品 */
export function gridCellsSchema(size: number) {
  return z
    .array(z.array(z.number().int().min(1).max(size).nullable()).length(size))
    .length(size);
}

/** 書かれた数字どうしが、同じ行・列・ブロックで重なっていないか */
export function givensConsistent(cells: GridCells, box?: number): boolean {
  for (const g of constraintGroups(cells.length, box)) {
    const seen = new Set<number>();
    for (const [r, c] of g) {
      const v = cells[r][c];
      if (v === null) continue;
      if (seen.has(v)) return false;
      seen.add(v);
    }
  }
  return true;
}

/** 解が、盤面の書かれた数字を保ち、すべての組で 1..size を1回ずつ使っているか */
export function verifyFilled(cells: GridCells, cert: unknown, box?: number): boolean {
  const n = cells.length;
  if (!Array.isArray(cert) || cert.length !== n) return false;
  for (let r = 0; r < n; r++) {
    const row: unknown = cert[r];
    if (!Array.isArray(row) || row.length !== n) return false;
    for (let c = 0; c < n; c++) {
      const v: unknown = row[c];
      if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > n) return false;
      if (cells[r][c] !== null && cells[r][c] !== v) return false;
    }
  }
  const filled = cert as FilledGrid;
  return constraintGroups(n, box).every((g) => new Set(g.map(([r, c]) => filled[r][c])).size === n);
}

/**
 * 空きマスを埋める（候補の最も少ないマスから試すバックトラック）。
 * 手数が budget を超えたら TooLargeError。
 */
export function completeGrid(cells: GridCells, box: number | undefined, budget = 2_000_000): FilledGrid | null {
  const n = cells.length;
  const tick = makeBudget(budget, 'grid completion');
  const groups = constraintGroups(n, box);
  // マス → 属する組の番号
  const groupsOf: number[][][] = Array.from({ length: n }, () => Array.from({ length: n }, () => []));
  groups.forEach((g, gi) => g.forEach(([r, c]) => groupsOf[r][c].push(gi)));
  // 組ごとに使用済みの数字（ビット）
  const used = new Array<number>(groups.length).fill(0);
  const grid: number[][] = cells.map((row) => row.map((v) => v ?? 0));
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      const v = grid[r][c];
      if (v === 0) continue;
      for (const gi of groupsOf[r][c]) {
        if (used[gi] & (1 << v)) return null;
        used[gi] |= 1 << v;
      }
    }
  const all = ((1 << (n + 1)) - 1) & ~1;
  const candidates = (r: number, c: number) => groupsOf[r][c].reduce((m, gi) => m & ~used[gi], all);
  const popcount = (x: number) => {
    let k = 0;
    for (let y = x; y; y &= y - 1) k++;
    return k;
  };

  const search = (): boolean => {
    tick();
    let best: [number, number] | null = null;
    let bestMask = 0;
    let bestCount = Infinity;
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++) {
        if (grid[r][c] !== 0) continue;
        const m = candidates(r, c);
        const k = popcount(m);
        if (k < bestCount) {
          best = [r, c];
          bestMask = m;
          bestCount = k;
          if (k === 0) return false;
        }
      }
    if (best === null) return true;
    const [r, c] = best;
    for (let v = 1; v <= n; v++) {
      if (!(bestMask & (1 << v))) continue;
      grid[r][c] = v;
      for (const gi of groupsOf[r][c]) used[gi] |= 1 << v;
      if (search()) return true;
      for (const gi of groupsOf[r][c]) used[gi] &= ~(1 << v);
      grid[r][c] = 0;
    }
    return false;
  };
  return search() ? grid : null;
}
