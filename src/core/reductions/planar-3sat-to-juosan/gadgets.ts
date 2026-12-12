/**
 * 縦横さんの部品（Iwamoto–Ibusuki 2020 §3、図8・9・11）。座標は 10×10 の「単位」の中の (行, 列)。
 *
 * - ブロック（図8）：数字 2 の 2×1・1×2 の領域を 20 個、風車の形に並べた 10×10。残りのマスは数字なし（自由）。
 *   状態は2つだけ：1 =「横長の領域が −−、縦長の領域が ||」、0 =「横長が ||、縦長が −−」（どれか1つが決まると輪をたどって全部決まる）。
 *   ブロックどうしが辺で接すると同じ状態になるので、線・曲がり角・分岐はブロックを並べるだけで作れる（図10）。
 *   90° 回すと、領域の並びは同じで、棒の向きが入れ替わる（盤面の規則も縦横が入れ替わる）ので、状態は変わらない。
 * - NOT（図11）：ブロックとブロックの間に置く 10×10。数字 4 の 2×2 を 9 個と数字 2 の 1×2 を1個。両側のブロックは逆の状態になる。
 * - 節へのつなぎ（図9(b)）：ブロックの辺に数字 2 の 1×2 を2つと数字 4 の 2×2 を1つ付ける。
 *   ブロックが状態 0 なら、その先の1マス（節の領域の1マス）に「節にとって少ないほうの棒」が必ず入り、状態 1 なら何も決まらない。
 */

export const UNIT = 10;

/** 長方形の領域（左上 r, c、高さ h、幅 w、数字 k、null は数字なし） */
export interface Rect {
  r: number;
  c: number;
  h: number;
  w: number;
  k: number | null;
}

const dom = (r: number, c: number, vertical: boolean): Rect => ({ r, c, h: vertical ? 2 : 1, w: vertical ? 1 : 2, k: 2 });

/** 図8(a) の風車。縦長（2×1）の上のマスと、横長（1×2）の左のマス */
export const BLOCK: readonly Rect[] = [
  ...[
    [0, 4],
    [1, 2],
    [1, 6],
    [3, 0],
    [3, 7],
    [5, 2],
    [5, 9],
    [7, 3],
    [7, 7],
    [8, 5],
  ].map(([r, c]) => dom(r, c, true)),
  ...[
    [0, 5],
    [2, 3],
    [2, 7],
    [3, 1],
    [4, 8],
    [5, 0],
    [6, 7],
    [7, 1],
    [7, 5],
    [9, 3],
  ].map(([r, c]) => dom(r, c, false)),
];

/** 状態 1（横長が −−）なら縦棒にならない、ブロックの中のマス（変数の値を読む所）：上の辺の横長の左のマス */
export const BLOCK_PROBE: readonly [number, number] = [0, 5];

/** 図11(a) の NOT。左右にブロックがある向き */
export const NOT_H: readonly Rect[] = [
  ...[0, 2, 4, 6].map((c) => ({ r: 3, c, h: 2, w: 2, k: 4 })),
  ...[0, 2, 4, 6, 8].map((c) => ({ r: 5, c, h: 2, w: 2, k: 4 })),
  { r: 4, c: 8, h: 1, w: 2, k: 2 },
];

/**
 * 図9(b) のつなぎ（ブロックの右の辺から右へ）。ブロックの (行, 列) を基準にした位置で、列 10 以降はブロックの外。
 * target は節の領域に入れる1マス。ブロックが状態 0 なら、そこは横棒になる（節の領域は縦長で、縦棒が多いほう）。
 */
export const LINK_E: { rects: readonly Rect[]; target: readonly [number, number] } = {
  rects: [
    { r: 4, c: 10, h: 1, w: 2, k: 2 },
    { r: 4, c: 12, h: 1, w: 2, k: 2 },
    { r: 5, c: 10, h: 2, w: 2, k: 4 },
  ],
  target: [4, 14],
};

/** 10×10 の単位の中で時計回りに 90° 回す：(r, c) → (c, 9 − r)。単位の外の座標にもそのまま使う */
export function rotateCw(x: Rect): Rect {
  return { r: x.c, c: UNIT - x.r - x.h, h: x.w, w: x.h, k: x.k };
}
export const rotateCellCw = ([r, c]: readonly [number, number]): [number, number] => [c, UNIT - 1 - r];

export function rotate(xs: readonly Rect[], times: number): Rect[] {
  let out = [...xs];
  for (let t = 0; t < ((times % 4) + 4) % 4; t++) out = out.map(rotateCw);
  return out;
}
export function rotateCell(x: readonly [number, number], times: number): [number, number] {
  let out: [number, number] = [x[0], x[1]];
  for (let t = 0; t < ((times % 4) + 4) % 4; t++) out = rotateCellCw(out);
  return out;
}

/** 上下にブロックがある向きの NOT */
export const NOT_V: readonly Rect[] = rotate(NOT_H, 1);
/** ブロックの上の辺から上へのつなぎ（右向きを反時計回りに 90°）。節の領域は横長で、横棒が多いほう */
export const LINK_N = { rects: rotate(LINK_E.rects, 3), target: rotateCell(LINK_E.target, 3) };
/** ブロックの下の辺から下へのつなぎ（右向きを時計回りに 90°） */
export const LINK_S = { rects: rotate(LINK_E.rects, 1), target: rotateCell(LINK_E.target, 1) };

/** 置いた領域（tag はどの部分で作ったか） */
export interface Placed extends Rect {
  tag: string;
}

/**
 * rows × cols の盤面に領域を置き、残りのマスを数字なしの長方形にまとめる（左上から、右へ伸ばしてから下へ伸ばす）。
 * 領域が重なったり盤面からはみ出したりしたら例外。
 */
export function assemble(
  rows: number,
  cols: number,
  placed: readonly Placed[],
): { regions: number[][]; numbers: (number | null)[]; tags: (string | null)[] } {
  const regions = Array.from({ length: rows }, () => new Array<number>(cols).fill(-1));
  const numbers: (number | null)[] = [];
  const tags: (string | null)[] = [];
  for (const x of placed) {
    const id = numbers.length;
    for (let r = x.r; r < x.r + x.h; r++)
      for (let c = x.c; c < x.c + x.w; c++) {
        if (r < 0 || c < 0 || r >= rows || c >= cols) throw new Error(`juosan: region outside the board at ${r},${c}`);
        if (regions[r][c] >= 0) throw new Error(`juosan: regions overlap at ${r},${c}`);
        regions[r][c] = id;
      }
    numbers.push(x.k);
    tags.push(x.tag);
  }
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      if (regions[r][c] >= 0) continue;
      let w = 0;
      while (c + w < cols && regions[r][c + w] < 0) w++;
      let h = 1;
      while (r + h < rows && regions[r + h].slice(c, c + w).every((v) => v < 0)) h++;
      const id = numbers.length;
      for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) regions[y][x] = id;
      numbers.push(null);
      tags.push(null);
    }
  return { regions, numbers, tags };
}
