/**
 * 平面3-SAT の式を、クロットのタイル（tiles.ts）を並べた交差のない回路にする。
 * タイルの位置はマインスイーパの帰着（planar-3sat-to-minesweeper/layout.ts）と同じ。値の向きだけがタイルごとに違うので、
 * 足ごとに「変数の線 → 足 → 節」でたどる間の反転を数え、tr = ±1 に NOT を置くかどうかを決める。
 *
 * タイルの座標（行 tr、列 tc）：変数の線は tr = 0。上の節は tr < 0、下の節は tr > 0。
 * - 変数：入力のタイルから右へ線を引き、節へ出す足ごとに分岐のタイルを置く（最後の足は曲がり角）。
 * - 足：tr = ±1 に NOT（不要なら縦の線）を置き、節の高さまで縦に伸ばす。
 * - 節（入れ子の深さ d ≥ 1）：上なら tr = −(d+1)、下なら d+1 の行。
 *   1リテラルは線の終わり、2リテラルは左右の足を内側へ曲げて間の節のタイルへ、3リテラルは真ん中の足をまっすぐ節のタイルへ。
 */
import { planarLayout, type Side } from '../../problems/planar-3sat/layout';
import { normalizeClause } from '../planar-3sat-to-nurikabe/layout';
import { ORIENT, type TileName } from './tiles';

export interface TileLayout {
  tiles: Map<string, { name: TileName; tag: string; tr: number; tc: number }>;
  /** 変数 → 入力のタイルの位置 */
  sources: Map<number, { tr: number; tc: number }>;
}

export const tileKey = (tr: number, tc: number): string => `${tr},${tc}`;

export function buildTileLayout(numVars: number, clauses: readonly number[][], sides: readonly Side[]): TileLayout {
  const lits = clauses.map(normalizeClause);
  const pl = planarLayout(clauses, sides);
  const tiles: TileLayout['tiles'] = new Map();
  const sources: TileLayout['sources'] = new Map();
  const put = (tr: number, tc: number, name: TileName, tag: string) => {
    const k = tileKey(tr, tc);
    if (tiles.has(k)) throw new Error(`kurotto layout: two tiles at ${k}`);
    tiles.set(k, { name, tag, tr, tc });
  };

  // ---- 変数の線と足の列 ----
  /** (節, 変数) → 足の列と、変数の線から出たときの値の反転 */
  const legAt = new Map<string, { tc: number; flip: boolean }>();
  let col = 0;
  for (let v = 1; v <= numVars; v++) {
    const legs: { clause: number; side: Side }[] = [];
    for (const side of ['above', 'below'] as const) {
      for (const j of pl[side].legs.get(v) ?? []) if (lits[j] !== null) legs.push({ clause: j, side });
    }
    if (legs.length === 0) continue;
    const tag = `var:${v}`;
    sources.set(v, { tr: 0, tc: col });
    put(0, col, 'SRC', tag);
    put(0, col + 1, 'H', tag);
    col += 2;
    legs.forEach((leg, i) => {
      const last = i === legs.length - 1;
      const up = leg.side === 'above';
      legAt.set(`${leg.clause}:${v}`, { tc: col, flip: ORIENT.legOut[leg.side][last ? 'last' : 'branch'] });
      put(0, col, last ? (up ? 'WN' : 'WS') : up ? 'BRN' : 'BRS', tag);
      if (!last) put(0, col + 1, 'H', tag);
      col += 2;
    });
  }

  // ---- 節 ----
  clauses.forEach((_, j) => {
    const lj = lits[j];
    if (lj === null) return;
    const tag = `clause:${j}`;
    const side = sides[j];
    const up = side === 'above';
    const u = up ? -1 : 1;
    const d = (up ? pl.above : pl.below).depth[j];
    const R = u * (d + 1);
    const legs = lj
      .map((lit) => ({ lit, ...(legAt.get(`${j}:${Math.abs(lit)}`) as { tc: number; flip: boolean }) }))
      .sort((a, b) => a.tc - b.tc);
    const k = legs.length;
    const W = ORIENT.want;
    // 足ごとに：節の行で曲げるときの反転と、節のタイルで「リテラルが真」になる出入口の値
    const ends: { bend: boolean; want: boolean }[] =
      k === 1
        ? [{ bend: false, want: W.cap }]
        : k === 2
          ? [
              { bend: ORIENT.bend[side].left, want: W.two.W },
              { bend: ORIENT.bend[side].right, want: W.two.E },
            ]
          : up
            ? [
                { bend: ORIENT.bend.above.left, want: W.threeAbove.W },
                { bend: false, want: W.threeAbove.S },
                { bend: ORIENT.bend.above.right, want: W.threeAbove.E },
              ]
            : [
                { bend: ORIENT.bend.below.left, want: W.threeBelow.W },
                { bend: false, want: W.threeBelow.N },
                { bend: ORIENT.bend.below.right, want: W.threeBelow.E },
              ];
    legs.forEach((leg, i) => {
      // 節に着いた値 = x ⊕ leg.flip ⊕ NOT ⊕ bend。リテラルが真（x = 正のリテラルか）⇔ 値 = want になるよう NOT を決める
      const positive = leg.lit > 0;
      const not = ends[i].want !== (leg.flip !== ends[i].bend) !== positive;
      put(u, leg.tc, not ? 'NOTV' : 'V', tag);
      for (let tr = 2 * u; tr !== R; tr += u) put(tr, leg.tc, 'V', tag);
    });
    const [l1, l2, l3] = legs;
    if (k === 1) {
      put(R, l1.tc, up ? 'CAPS' : 'CAPN', tag);
      return;
    }
    put(R, l1.tc, up ? 'ES' : 'EN', tag);
    if (k === 2) {
      put(R, l2.tc, up ? 'WS' : 'WN', tag);
      put(R, l1.tc + 1, up ? 'ORT' : 'ORTB', tag);
      for (let tc = l1.tc + 2; tc < l2.tc; tc++) put(R, tc, 'H', tag);
      return;
    }
    put(R, l2.tc, up ? 'CL3' : 'CL3B', tag);
    put(R, l3.tc, up ? 'WS' : 'WN', tag);
    for (let tc = l1.tc + 1; tc < l2.tc; tc++) put(R, tc, 'H', tag);
    for (let tc = l2.tc + 1; tc < l3.tc; tc++) put(R, tc, 'H', tag);
  });
  return { tiles, sources };
}
