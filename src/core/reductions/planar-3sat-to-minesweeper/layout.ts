/**
 * 平面3-SAT の式を、マインスイーパのタイル（tiles.ts）を並べた交差のない回路にする。
 * 並べ方は美術館の帰着（planar-3sat-to-light-up/layout.ts）とほぼ同じで、3リテラルの節だけが違う。
 *
 * タイルの座標（行 tr、列 tc）：変数の線は tr = 0。上の節は tr < 0、下の節は tr > 0。
 * - 変数：入力のタイルから右へ線を引き、節へ出す足ごとに分岐のタイルを置く（最後の足は曲がり角）。
 *   足は1列ずつ、足と足の間には1列あける（2リテラルの節のタイルを置く場所）。
 * - 足：tr = ±1 に、値をそろえるための NOT（不要なら縦の線）を置き、節の高さまで縦に伸ばす。
 * - 節（入れ子の深さ d ≥ 1）：上なら tr = −(d+1)、下なら d+1 の行を使う。
 *   1リテラル：足の先を「真でなければ解けない」止めにする。
 *   2リテラル：2本の足を内側へ曲げ、間の節のタイルに左右から入れる。
 *   3リテラル：左右の足を内側へ曲げ、まっすぐ来た真ん中の足と、真ん中の列の節のタイルで合わせる。
 * - 値の向き：曲がり角・分岐は向きによって値が反転する（tiles.ts の SEMANTICS）。足ごとに、節に着いたときに
 *   必要な値になるよう、tr = ±1 の NOT の有無で合わせる。
 */
import { planarLayout, type Side } from '../../problems/planar-3sat/layout';
import { normalizeClause } from '../planar-3sat-to-nurikabe/layout';
import type { TileName } from './tiles';

export interface PlacedTile {
  name: TileName;
  /** 'var:2'（変数 x2 の線）、'clause:0'（節 C1 の足と節のタイル） */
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
    if (tiles.has(k)) throw new Error(`minesweeper layout: two tiles at ${k}`);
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
    const R = u * (d + 1);
    const legs = lj
      .map((lit) => ({ lit, ...(legAt.get(`${j}:${Math.abs(lit)}`) as { tc: number; flip: boolean }) }))
      .sort((a, b) => a.tc - b.tc);
    const k = legs.length;
    // 節に着いたときに必要な値：上の2・3リテラルの節は「リテラルの否定」、それ以外は「リテラル」
    // （上の節では、左の足は ES で反転、右の足は WS でそのままだが節が「右は否定」を求め、真ん中の足も「否定」を求める）
    const wantNegated = up && k > 1;
    legs.forEach((leg) => {
      // 足の値 = x ⊕ leg.flip。必要な値 = x ⊕ (否定のリテラル) ⊕ wantNegated
      const need = (leg.lit < 0) !== wantNegated;
      put(u, leg.tc, leg.flip !== need ? 'NOTV' : 'V', tag);
      for (let tr = 2 * u; tr !== R; tr += u) put(tr, leg.tc, 'V', tag);
    });
    const [l1, l2, l3] = legs;
    if (k === 1) {
      put(R, l1.tc, up ? 'CAPS' : 'CAPN', tag);
      return;
    }
    // 1本目は右へ曲げる
    put(R, l1.tc, up ? 'ES' : 'EN', tag);
    if (k === 2) {
      // 2本目は左へ曲げ、間の節のタイルに入れる
      put(R, l2.tc, up ? 'WS' : 'WN', tag);
      put(R, l1.tc + 1, up ? 'ORT' : 'ORTB', tag);
      for (let tc = l1.tc + 2; tc < l2.tc; tc++) put(R, tc, 'H', tag);
      return;
    }
    // 3本：真ん中の足はまっすぐ節のタイルへ。3本目は左へ曲げる
    put(R, l2.tc, up ? 'CL3' : 'CL3B', tag);
    put(R, l3.tc, up ? 'WS' : 'WN', tag);
    for (let tc = l1.tc + 1; tc < l2.tc; tc++) put(R, tc, 'H', tag);
    for (let tc = l2.tc + 1; tc < l3.tc; tc++) put(R, tc, 'H', tag);
  });
  return { tiles, sources };
}
