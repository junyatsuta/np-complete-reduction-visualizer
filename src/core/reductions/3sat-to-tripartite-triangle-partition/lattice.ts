/**
 * Holyer（1981）の格子グラフ H_{3,p} と「パッチ」。
 *
 * H_{3,p} の頂点は x₁ + x₂ + x₃ ≡ 0 (mod p) となる (x₁, x₂, x₃)。ここでは (a, b) = (x₁, x₂) の2つで表す
 * （x₃ = −a − b）。隣り合うのは (±1, 0)、(0, ±1)、±(1, −1) だけずれた頂点で、
 * p×p のトーラスに張った三角形の格子になる。
 *
 * - T 三角形：K = {(0,0), (1,−1), (1,0)} の平行移動（上向き）
 * - F 三角形：−K = {(0,0), (−1,1), (−1,0)} の平行移動（下向き）
 * どの辺も T と F の三角形にちょうど1つずつ入るので、辺を三角形に分ける方法は
 * 「T をすべて使う」か「F をすべて使う」の2通りしかない。これを変数の真・偽に使う。
 *
 * p が 3 の倍数なら、色 (a − b) mod 3 で3つのグループに分かれる（Colbourn 1984 の注意）。
 */

export type Coord = readonly [number, number];

export const mod = (x: number, p: number): number => ((x % p) + p) % p;

/** 辺の向き（各頂点から3本ずつ数えると、すべての辺を1回ずつ数えられる） */
export const LATTICE_DIRS: readonly Coord[] = [
  [1, 0],
  [0, 1],
  [1, -1],
];

export const T_SHAPE: readonly Coord[] = [
  [0, 0],
  [1, -1],
  [1, 0],
];
export const F_SHAPE: readonly Coord[] = [
  [0, 0],
  [-1, 1],
  [-1, 0],
];

/** グループ（3彩色の色）。平行移動 (s, t) は s ≡ t (mod 3) のときだけ色を保つ */
export const latticeColor = ([a, b]: Coord): number => mod(a - b, 3);

/**
 * パッチ：中央の三角形と、その3辺を共有する3つの三角形（全部で6頂点・9辺）。
 * 中央が F 三角形なら F パッチ。座標は中央の三角形の基準点からの相対位置。
 */
export const F_PATCH: readonly Coord[] = [
  [0, 0],
  [-1, 1],
  [-1, 0],
  [0, 1],
  [-2, 1],
  [0, -1],
];
/** パッチの中央の三角形の3頂点（F_PATCH の先頭3つ） */
export const PATCH_CENTER = 3;

/**
 * F パッチを T パッチに写す鏡映 (a, b) ↦ (−a, a + b)。
 * x ↦ −τx（τ は x₂ と x₃ の入れ替え）にあたり、T と F を入れ替えつつ色 (a − b) mod 3 を保つ。
 */
export const mirror = ([a, b]: Coord): Coord => [-a, a + b];

/**
 * 1つのコピーに置くパッチの基準点。対角線上に2つずつずらして置く。
 * 隣り合うパッチの距離は2（頂点も辺も共有せず、隣接もしない）。
 * 基準点は a ≡ b (mod 3) なので、貼り合わせても色がずれない。
 */
export const patchAnchor = (index: number, p: number): Coord => [mod(2 + 2 * index, p), mod(2 + 2 * index, p)];

/**
 * パッチを patches 個置くコピーの大きさ p。3 の倍数で 6 以上、
 * 対角線を一周したとき最後と最初のパッチも 2 以上離れるように選ぶ。
 */
export const latticeSize = (patches: number): number => Math.max(6, 3 * Math.ceil((2 * patches) / 3));
