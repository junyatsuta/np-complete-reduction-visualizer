/**
 * 平面3-SAT の式を、美術館のタイル（tiles.ts）を並べた交差のない回路にする。
 *
 * タイルの座標（行 tr、列 tc）：変数の線は tr = 0。上の節は tr < 0、下の節は tr > 0。
 * - 変数：入力のタイルから右へ線を引き、節へ出す足ごとに分岐のタイルを置く（最後の足は曲がり角）。
 *   足は1列ずつ、足と足の間には1列あける（OR のタイルを置く場所）。
 * - 足：tr = ±1 に、値をそろえるための NOT（不要なら縦の線）を置き、節の高さまで縦に伸ばす。
 * - 節（入れ子の深さ d）：上なら tr = −2d と −2d−1、下なら 2d と 2d+1 を使う。
 *   1リテラル：足の先を「真でなければ解けない」止めにする。
 *   2リテラル：2本の足を内側へ曲げ、間の OR（出力を 0 で止めたもの）に左右から入れる。
 *   3リテラル：左の2本を OR でまとめて1段外へ出し、右へ曲げて、3本目の足と2つ目の OR（止めたもの）に入れる。
 * - 値の向き：タイルによっては値が反転する（tiles.ts の SEMANTICS）。足ごとに、節に着いたときに必要な値に
 *   なるよう、tr = ±1 の NOT の有無で合わせる。
 */
import { planarLayout, type Side } from '../../problems/planar-3sat/layout';
import { normalizeClause } from '../planar-3sat-to-nurikabe/layout';
import type { TileName } from './tiles';

export interface PlacedTile {
  name: TileName;
  /** 'var:2'（変数 x2 の線）、'clause:0'（節 C1 の足と OR） */
  tag: string;
}

export interface TileLayout {
  tiles: Map<string, PlacedTile & { tr: number; tc: number }>;
  /** 変数 → 入力のタイルの位置 */
  sources: Map<number, { tr: number; tc: number }>;
}

export const tileKey = (tr: number, tc: number): string => `${tr},${tc}`;

interface Leg {
  clause: number;
  side: Side;
}

export function buildTileLayout(numVars: number, clauses: readonly number[][], sides: readonly Side[]): TileLayout {
  const lits = clauses.map(normalizeClause);
  const pl = planarLayout(clauses, sides);
  const tiles: TileLayout['tiles'] = new Map();
  const sources: TileLayout['sources'] = new Map();
  const put = (tr: number, tc: number, name: TileName, tag: string) => {
    const k = tileKey(tr, tc);
    if (tiles.has(k)) throw new Error(`light-up layout: two tiles at ${k}`);
    tiles.set(k, { name, tag, tr, tc });
  };

  // ---- 変数の線と足の列 ----
  /** (節, 変数) → 足の列と、分岐から出たときの値の反転 */
  const legAt = new Map<string, { tc: number; flip: boolean }>();
  let col = 0;
  for (let v = 1; v <= numVars; v++) {
    const legs: Leg[] = [];
    for (const side of ['above', 'below'] as const) {
      for (const j of pl[side].legs.get(v) ?? []) if (lits[j] !== null) legs.push({ clause: j, side });
    }
    if (legs.length === 0) continue;
    const tag = `var:${v}`;
    sources.set(v, { tr: 0, tc: col });
    put(0, col, 'SRC', tag);
    put(0, col + 1, 'H', tag);
    col += 2;
    /** 線の値 = x ⊕ flip */
    let flip = false;
    legs.forEach((leg, i) => {
      const last = i === legs.length - 1;
      const up = leg.side === 'above';
      // 上へ出す分岐・曲がり角は値が反転する（BRN：N = ¬W、WN：N = ¬W）。下へは反転しない
      legAt.set(`${leg.clause}:${v}`, { tc: col, flip: up ? !flip : flip });
      put(0, col, last ? (up ? 'WN' : 'WS') : up ? 'BRN' : 'BRS', tag);
      if (!last) {
        put(0, col + 1, 'H', tag);
        flip = !flip; // 分岐の右の出口は入力の否定
      }
      col += 2;
    });
  }

  // ---- 節 ----
  clauses.forEach((_, j) => {
    const lj = lits[j];
    if (lj === null) return;
    const tag = `clause:${j}`;
    const up = sides[j] === 'above';
    const u = up ? -1 : 1;
    const d = (up ? pl.above : pl.below).depth[j];
    const R = u * 2 * d;
    const R2 = u * (2 * d + 1);
    const legs = lj
      .map((lit) => ({ lit, ...(legAt.get(`${j}:${Math.abs(lit)}`) as { tc: number; flip: boolean }) }))
      .sort((a, b) => a.tc - b.tc);
    const k = legs.length;
    // 節に着いたときに必要な値：上の2・3リテラルの節は「リテラルの否定」、それ以外は「リテラル」
    const wantNegated = up && k > 1;
    legs.forEach((leg, i) => {
      // 足の値 = x ⊕ leg.flip。必要な値 = x ⊕ (否定のリテラル) ⊕ wantNegated
      const need = (leg.lit < 0) !== wantNegated;
      put(u, leg.tc, leg.flip !== need ? 'NOTV' : 'V', tag);
      const top = k === 3 && i === 2 ? R2 : R;
      for (let tr = 2 * u; tr !== top; tr += u) put(tr, leg.tc, 'V', tag);
    });
    const [l1, l2, l3] = legs;
    if (k === 1) {
      put(R, l1.tc, up ? 'CAPS' : 'CAPN', tag);
      return;
    }
    // 1本目は右へ、2本目は左へ曲げて、間の OR に入れる
    put(R, l1.tc, up ? 'ES' : 'EN', tag);
    put(R, l2.tc, up ? 'WS' : 'WN', tag);
    const g1 = l1.tc + 1;
    for (let tc = g1 + 1; tc < l2.tc; tc++) put(R, tc, 'H', tag);
    if (k === 2) {
      put(R, g1, up ? 'ORT' : 'ORTB', tag);
      return;
    }
    // 3本：1段目の OR の出力を外へ出して右へ曲げ、3本目の足と2段目の OR に入れる
    put(R, g1, up ? 'ORN' : 'ORS', tag);
    put(R2, g1, up ? 'ES' : 'EN', tag);
    const g2 = l2.tc + 1;
    for (let tc = g1 + 1; tc < g2; tc++) put(R2, tc, 'H', tag);
    put(R2, g2, up ? 'ORT' : 'ORTB', tag);
    for (let tc = g2 + 1; tc < l3.tc; tc++) put(R2, tc, 'H', tag);
    put(R2, l3.tc, up ? 'WS' : 'WN', tag);
  });
  return { tiles, sources };
}
