/**
 * 平面3-SAT の式を、10×10 の単位（gadgets.ts）を並べた交差のない回路にする。座標は単位の (行 ur, 列 uc)。
 *
 * - 変数の線：ur = 0 の行に、変数ごとにブロックを横に並べる。足を出す列は 2 単位おき（間の1単位は空ける）で、
 *   変数と変数の間も1単位空ける（ブロックが辺で接すると同じ値になるので、別の線どうしは接しないようにする）。
 * - 足：上の節（入れ子の深さ d）なら ur = −1 から −(d+1) まで、下の節なら 1 から d+1 まで、ブロックを縦に並べる。
 *   負のリテラルの足は、ur = ±1 を NOT にする。
 * - 節：足の先のブロックから、節の側へつなぎ（図9(b)）を出し、ur = ±(d+2) の単位の中を横に通る1行の領域にまとめる。
 *   領域の長さが n、足の数が k なら数字は n − k + 1（論文の 41 と 39）。足が1本なら長さ 3。
 */
import { planarLayout, type Side } from '../../problems/planar-3sat/layout';
import { normalizeClause } from '../planar-3sat-to-nurikabe/layout';
import { LINK_N, LINK_S, UNIT } from './gadgets';

export interface UnitLayout {
  blocks: { ur: number; uc: number; tag: string }[];
  nots: { ur: number; uc: number; tag: string }[];
  /** 足の先のブロックと、つなぎの向き */
  links: { ur: number; uc: number; dir: 'N' | 'S'; tag: string }[];
  /** 節の領域：マスの行 row、列 c0〜c1（単位 (0, 0) の左上を原点にしたマスの座標）、数字 */
  strips: { row: number; c0: number; c1: number; k: number; tag: string }[];
  /** 変数 → 値を読むブロックの位置 */
  sources: Map<number, { ur: number; uc: number }>;
}

export function buildUnitLayout(numVars: number, clauses: readonly number[][], sides: readonly Side[]): UnitLayout {
  const lits = clauses.map(normalizeClause);
  const pl = planarLayout(clauses, sides);
  const out: UnitLayout = { blocks: [], nots: [], links: [], strips: [], sources: new Map() };
  const used = new Set<string>();
  const claim = (ur: number, uc: number) => {
    const k = `${ur},${uc}`;
    if (used.has(k)) throw new Error(`juosan layout: two units at ${k}`);
    used.add(k);
  };
  const block = (ur: number, uc: number, tag: string) => {
    claim(ur, uc);
    out.blocks.push({ ur, uc, tag });
  };

  // ---- 変数の線と足の列 ----
  const legCol = new Map<string, number>();
  let col = 0;
  for (let v = 1; v <= numVars; v++) {
    const legs: number[] = [];
    for (const side of ['above', 'below'] as const) for (const j of pl[side].legs.get(v) ?? []) if (lits[j] !== null) legs.push(j);
    if (legs.length === 0) continue;
    const tag = `var:${v}`;
    out.sources.set(v, { ur: 0, uc: col });
    legs.forEach((j, i) => {
      legCol.set(`${j}:${v}`, col + 2 * i);
    });
    const last = col + 2 * (legs.length - 1);
    for (let uc = col; uc <= last; uc++) block(0, uc, tag);
    col = last + 2;
  }

  // ---- 足と節 ----
  clauses.forEach((_, j) => {
    const lj = lits[j];
    if (lj === null) return;
    const tag = `clause:${j}`;
    const up = sides[j] === 'above';
    const u = up ? -1 : 1;
    const d = (up ? pl.above : pl.below).depth[j];
    const R = u * (d + 2);
    const link = up ? LINK_N : LINK_S;
    const targets: number[] = [];
    let row = 0;
    for (const lit of lj) {
      const uc = legCol.get(`${j}:${Math.abs(lit)}`) as number;
      if (lit < 0) {
        claim(u, uc);
        out.nots.push({ ur: u, uc, tag });
      } else block(u, uc, tag);
      for (let ur = 2 * u; ur !== R; ur += u) block(ur, uc, tag);
      out.links.push({ ur: R - u, uc, dir: up ? 'N' : 'S', tag });
      row = (R - u) * UNIT + link.target[0];
      targets.push(uc * UNIT + link.target[1]);
    }
    const c0 = Math.min(...targets);
    const c1 = targets.length === 1 ? c0 + 2 : Math.max(...targets);
    const n = c1 - c0 + 1;
    out.strips.push({ row, c0, c1, k: n - lj.length + 1, tag });
  });
  return out;
}
