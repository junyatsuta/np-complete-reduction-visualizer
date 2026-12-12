/**
 * 3分割 → テトリスの盤面と駒の列（Breukelaar ほか 2004 §3）と、意図した置き方（§4、Figure 4・5）。
 */
import type { PartitionInstance } from '../../problems/partition-common';
import { cellsOf, gridOf, isLegalPlacement, pieceCells, place, type Grid, type PieceType, type Placement } from '../../problems/tetris/engine';
import type { TetrisInstance } from '../../problems/tetris';

/** 盤面の上に足す、駒を動かすための空き行（論文の 3s + O(1)。O(1) は回転で見る範囲の大きさ） */
export const stagingRows = (s: number): number => 3 * s + 4;

/** 条件をそろえた数（論文 §3 の性質 2・3。満たさなければ全体を 4s 倍する） */
export interface Normalized {
  s: number;
  factor: bigint;
  values: bigint[];
  T: bigint;
}

/**
 * 性質 (2) T は偶数、(3) 合計が T でない（空でない）部分集合の合計は T から 3s 以上離れる。
 * (1)「合計が T の部分集合は3個」は T/4 < a < T/2 から常に成り立つ。
 * 部分集合の合計は、取りうる合計の表（合計 sT まで）で調べる。
 */
export function satisfiesProperties(values: bigint[], T: bigint, s: number): boolean {
  if (T % 2n !== 0n) return false;
  const total = Number(values.reduce((a, b) => a + b, 0n));
  const reach = new Uint8Array(total + 1);
  reach[0] = 1;
  const nonEmpty = new Uint8Array(total + 1);
  for (const v of values.map(Number))
    for (let x = total - v; x >= 0; x--)
      if (reach[x]) {
        reach[x + v] = 1;
        nonEmpty[x + v] = 1;
      }
  const t = Number(T);
  for (let x = 1; x <= total; x++) if (nonEmpty[x] && x !== t && Math.abs(t - x) < 3 * s) return false;
  return true;
}

export function normalize(a: PartitionInstance): Normalized {
  const s = a.items.length / 3;
  const values = a.items.map((i) => i.value);
  const factor = satisfiesProperties(values, a.target, s) ? 1n : BigInt(4 * s);
  return { s, factor, values: values.map((v) => v * factor), T: a.target * factor };
}

/** 数 a の駒：始まり ⟨I, LG, Sq⟩、詰め物 ⟨LG, LS, LG, LG, Sq⟩ を a 回、終わり ⟨Sq, Sq⟩ */
export const numberPieces = (a: number): PieceType[] => [
  'I',
  'J',
  'O',
  ...Array.from({ length: a }, (): PieceType[] => ['J', 'Z', 'J', 'J', 'O']).flat(),
  'O',
  'O',
];

export interface Built {
  instance: TetrisInstance;
  norm: Normalized;
  /** 数ごとの駒の範囲 [from, to) */
  numberRanges: [number, number][];
  /** 締めくくりの駒の範囲 */
  closing: [number, number];
  /** 盤面の下 6T+22 行（遊ぶ部分）の高さ */
  H: number;
}

export function buildTetris(a: PartitionInstance): Built {
  const norm = normalize(a);
  const { s } = norm;
  const T = Number(norm.T);
  const H = 6 * T + 22;
  const cols = 6 * s + 3;
  const rows = H + stagingRows(s);
  const board: string[] = [];
  for (let r = 0; r < rows; r++) {
    const h = r + 1; // 論文の行番号（下から 1 始まり）
    let line = '';
    for (let c = 0; c < cols; c++) {
      let full: boolean;
      if (h > H) full = false;
      else if (c < 6 * s) {
        const k = (c % 6) + 1; // バケツの中の列（1〜6）
        if (k <= 2) full = h <= 4;
        else if (k === 3) full = false;
        else if (k <= 5) full = h % 6 !== 5;
        else full = true;
      } else {
        const k = c - 6 * s + 1; // 錠の列（1〜3）
        if (k === 1) full = h < H - 1;
        else if (k === 2) full = h < H;
        else full = h === H - 1;
      }
      line += full ? '#' : '.';
    }
    board.push(line);
  }
  const pieces: PieceType[] = [];
  const numberRanges: [number, number][] = [];
  for (const v of norm.values) {
    const from = pieces.length;
    pieces.push(...numberPieces(Number(v)));
    numberRanges.push([from, pieces.length]);
  }
  const closingFrom = pieces.length;
  for (let j = 0; j < s; j++) pieces.push('I');
  pieces.push('L');
  for (let j = 0; j < (3 * T) / 2 + 5; j++) pieces.push('I');
  return {
    instance: { rows, cols, board, pieces, goal: H },
    norm,
    numberRanges,
    closing: [closingFrom, pieces.length],
    H,
  };
}

type Cell = [number, number];

/** 目標のマスをちょうど占め、いまの盤面で実際にたどり着ける置き方を探す */
function placementFor(g: Grid, type: PieceType, target: Cell[]): Placement {
  const key = (cells: Cell[]) =>
    cells
      .map(([r, c]) => r * g.cols + c)
      .sort((x, y) => x - y)
      .join(',');
  const want = key(target);
  const minR = Math.min(...target.map(([r]) => r));
  const minC = Math.min(...target.map(([, c]) => c));
  for (let o = 0; o < 4; o++) {
    const shape = pieceCells(type, o);
    const p: Placement = { o, r: minR - Math.min(...shape.map(([dr]) => dr)), c: minC - Math.min(...shape.map(([, dc]) => dc)) };
    if (key(cellsOf(type, p)) === want && isLegalPlacement(g, type, p)) return p;
  }
  throw new Error(`no legal placement of ${type} at ${want}`);
}

/**
 * 意図した置き方（論文 Theorem 4.1）。groups はバケツごとの数の番号（0 始まり）。
 * バケツの中で、各数の駒を Figure 4 のとおりに積み、最後に I・RG・I で全行を消す。
 */
export function intendedPlacements(b: Built, groups: number[][]): Placement[] {
  const { instance, norm, numberRanges, closing, H } = b;
  const g = gridOf(instance);
  const out: Placement[] = new Array(instance.pieces.length);
  const bucketOf = new Map<number, number>();
  groups.forEach((grp, j) => grp.forEach((i) => bucketOf.set(i, j)));
  // バケツごとの「全部埋まった行の数」。最初は左の2列だけ下から4行埋まっている（終わりの駒を置いたあとと同じ形）
  const base = groups.map(() => 0);

  const put = (i: number, target: Cell[]) => {
    const p = placementFor(g, instance.pieces[i], target);
    out[i] = p;
    place(g, instance.pieces[i], p);
  };

  norm.values.forEach((v, n) => {
    const j = bucketOf.get(n);
    if (j === undefined) throw new Error(`number ${n} has no bucket`);
    const c1 = 6 * j;
    const [c2, c3, c4, c5] = [c1 + 1, c1 + 2, c1 + 3, c1 + 4];
    let i = numberRanges[n][0];
    let r = base[j];
    // 始まり：I を3列目に縦に、LG で切り込み（notch）を埋め、Sq で左の2列を埋める
    put(i++, [[r, c3], [r + 1, c3], [r + 2, c3], [r + 3, c3]]);
    put(i++, [[r + 4, c3], [r + 4, c4], [r + 4, c5], [r + 5, c3]]);
    put(i++, [[r + 4, c1], [r + 4, c2], [r + 5, c1], [r + 5, c2]]);
    r += 6;
    for (let k = 0; k < Number(v); k++) {
      // 詰め物：6行ぶん（3列 × 6 行と切り込みの2マス）を LG・LS・LG・LG・Sq で埋める
      put(i++, [[r, c1], [r, c2], [r, c3], [r + 1, c1]]);
      put(i++, [[r + 1, c2], [r + 1, c3], [r + 2, c1], [r + 2, c2]]);
      put(i++, [[r + 2, c3], [r + 3, c1], [r + 3, c2], [r + 3, c3]]);
      put(i++, [[r + 4, c3], [r + 4, c4], [r + 4, c5], [r + 5, c3]]);
      put(i++, [[r + 4, c1], [r + 4, c2], [r + 5, c1], [r + 5, c2]]);
      r += 6;
    }
    // 終わり：左の2列に Sq を2つ（次の数の I が3列目に入る場所を作る）
    put(i++, [[r, c1], [r, c2], [r + 1, c1], [r + 1, c2]]);
    put(i++, [[r + 2, c1], [r + 2, c2], [r + 3, c1], [r + 3, c2]]);
    base[j] = r;
  });

  const s = groups.length;
  let i = closing[0];
  // 各バケツの3列目の上の4行を I で埋める（ここで全バケツが H 行目まで埋まる）
  for (let j = 0; j < s; j++) {
    const c3 = 6 * j + 2;
    put(i++, [[H - 4, c3], [H - 3, c3], [H - 2, c3], [H - 1, c3]]);
  }
  // RG で錠の上の2行を埋める。この2行が消える
  const l1 = 6 * s;
  put(i++, [[H - 1, l1], [H - 1, l1 + 1], [H - 1, l1 + 2], [H - 2, l1]]);
  // 残りの I を錠の3列目に縦に落とす。1本ごとに下の4行が消える
  for (; i < closing[1]; i++) put(i, [[0, l1 + 2], [1, l1 + 2], [2, l1 + 2], [3, l1 + 2]]);
  return out;
}
