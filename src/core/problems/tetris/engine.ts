/**
 * テトリスの規則（Breukelaar ほか 2004 / Demaine–Hohenberger–Liben-Nowell 2003 の §2）。
 *
 * - 盤面は rows 行 × cols 列。行は下から 0, 1, …（論文の 1, 2, … に当たる）、列は左から 0, 1, …。
 * - 駒は 7 種類。論文の名前と、ふつうの呼び方の対応：
 *   Sq = O、LG（左向きの銃）= J、RG（右向きの銃）= L、LS（左向きの蛇）= Z、RS（右向きの蛇）= S、I、T。
 * - 駒の状態は（向き 0〜3、中心の行・列）。向きは基本の向きから時計回りに 90° ずつ。
 * - 最初の状態：基本の向きで、駒のいちばん上のマスが最上行に、中心が列 ⌊cols/2⌋（1 始まり）に来る。
 * - 動き：回転（中心を固定して回す。重ならなければよい）、左右へ1列、1行下へ（下が空いているとき）、
 *   固定（どれかのマスの真下が埋まっているか、盤面の底のとき）。盤面の外は埋まっているとみなす。
 * - 固定したあと、埋まった行を消して上の行を下ろす。次の駒の最初の状態が重なっていたら負け。
 */

export type PieceType = 'I' | 'O' | 'T' | 'J' | 'L' | 'S' | 'Z';
export const PIECE_TYPES: readonly PieceType[] = ['I', 'O', 'T', 'J', 'L', 'S', 'Z'];

/** 論文での駒の名前 */
export const PAPER_NAME: Record<PieceType, string> = { I: 'I', O: 'Sq', T: 'T', J: 'LG', L: 'RG', S: 'RS', Z: 'LS' };

/** 基本の向きのマス（中心からの [上へ何行, 右へ何列]）。論文の Figure 1・2 の形と中心 */
const BASE: Record<PieceType, [number, number][]> = {
  // Sq の「中心」は左上のマス
  O: [
    [0, 0],
    [0, 1],
    [-1, 0],
    [-1, 1],
  ],
  // LG：右の列に縦3マス、左下に1マス。中心は縦の真ん中
  J: [
    [1, 0],
    [0, 0],
    [-1, 0],
    [-1, -1],
  ],
  // RG：左の列に縦3マス、右下に1マス
  L: [
    [1, 0],
    [0, 0],
    [-1, 0],
    [-1, 1],
  ],
  // LS：右上・真ん中の2マス・左下。中心は右の列の真ん中
  Z: [
    [1, 0],
    [0, 0],
    [0, -1],
    [-1, -1],
  ],
  // RS：左上・真ん中の2マス・右下。中心は右の列の真ん中
  S: [
    [1, -1],
    [0, -1],
    [0, 0],
    [-1, 0],
  ],
  // I：横4マス。中心は左から2マス目
  I: [
    [0, -1],
    [0, 0],
    [0, 1],
    [0, 2],
  ],
  // T：上の横3マスと、真ん中の下に1マス。中心は上の真ん中
  T: [
    [0, -1],
    [0, 0],
    [0, 1],
    [-1, 0],
  ],
};

/** 向き o（時計回りに 90°×o）のマス。Sq は回しても同じマスを占める */
function rotated(type: PieceType, o: number): [number, number][] {
  let cells = BASE[type];
  if (type === 'O') return cells;
  for (let k = 0; k < o; k++) cells = cells.map(([dr, dc]) => [-dc, dr]);
  return cells;
}

const SHAPES: Record<PieceType, [number, number][][]> = Object.fromEntries(
  PIECE_TYPES.map((t) => [t, [0, 1, 2, 3].map((o) => rotated(t, o))]),
) as Record<PieceType, [number, number][][]>;

export const pieceCells = (type: PieceType, o: number): readonly (readonly [number, number])[] => SHAPES[type][o & 3];

/** 駒を置いた位置（固定したときの状態）。r, c は中心の行（下から）と列 */
export interface Placement {
  o: number;
  r: number;
  c: number;
}

export interface TetrisBoardLike {
  rows: number;
  cols: number;
  /** 初期盤面。board[0] が最下行。'#' は埋まっている、'.' は空き */
  board: string[];
}

/** 盤面の状態。filled[r * cols + c] */
export interface Grid {
  rows: number;
  cols: number;
  filled: Uint8Array;
}

export function gridOf(b: TetrisBoardLike): Grid {
  const filled = new Uint8Array(b.rows * b.cols);
  for (let r = 0; r < b.rows; r++) for (let c = 0; c < b.cols; c++) if (b.board[r][c] === '#') filled[r * b.cols + c] = 1;
  return { rows: b.rows, cols: b.cols, filled };
}

/** 駒が盤面の中で、埋まったマスと重ならないか */
export function fits(g: Grid, type: PieceType, p: Placement): boolean {
  for (const [dr, dc] of pieceCells(type, p.o)) {
    const r = p.r + dr;
    const c = p.c + dc;
    if (r < 0 || c < 0 || r >= g.rows || c >= g.cols || g.filled[r * g.cols + c]) return false;
  }
  return true;
}

/** 固定できるか（どれかのマスの真下が埋まっているか、盤面の外） */
export function canFix(g: Grid, type: PieceType, p: Placement): boolean {
  for (const [dr, dc] of pieceCells(type, p.o)) {
    const r = p.r + dr - 1;
    const c = p.c + dc;
    if (r < 0 || g.filled[r * g.cols + c]) return true;
  }
  return false;
}

/** 最初の状態 */
export function spawnOf(g: Grid, type: PieceType): Placement {
  const top = Math.max(...pieceCells(type, 0).map(([dr]) => dr));
  return { o: 0, r: g.rows - 1 - top, c: Math.floor(g.cols / 2) - 1 };
}

/**
 * 最初の状態から、回転・左右・落下でたどり着ける状態をすべて求める（幅優先）。
 * 返す配列は状態の番号 ((o * rows + r) * cols + c) ごとの到達の印。最初の状態が重なっていれば null（負け）。
 */
export function reachable(g: Grid, type: PieceType): Uint8Array | null {
  const start = spawnOf(g, type);
  if (!fits(g, type, start)) return null;
  const { rows, cols } = g;
  const seen = new Uint8Array(4 * rows * cols);
  const id = (p: Placement) => (p.o * rows + p.r) * cols + p.c;
  const queue: number[] = [id(start)];
  seen[id(start)] = 1;
  for (let head = 0; head < queue.length; head++) {
    const s = queue[head];
    const c = s % cols;
    const r = Math.floor(s / cols) % rows;
    const o = Math.floor(s / (rows * cols));
    const nexts: Placement[] = [
      { o: (o + 1) & 3, r, c },
      { o: (o + 3) & 3, r, c },
      { o, r, c: c - 1 },
      { o, r, c: c + 1 },
      { o, r: r - 1, c },
    ];
    for (const n of nexts) {
      // どの駒も中心のマスを含むので、中心が盤面の外なら置けない
      if (n.r < 0 || n.r >= rows || n.c < 0 || n.c >= cols) continue;
      const k = id(n);
      if (seen[k] || !fits(g, type, n)) continue;
      seen[k] = 1;
      queue.push(k);
    }
  }
  return seen;
}

/** 固定できる到達可能な置き方（決定的な順序） */
export function placementsOf(g: Grid, type: PieceType): Placement[] | null {
  const seen = reachable(g, type);
  if (!seen) return null;
  const out: Placement[] = [];
  const { rows, cols } = g;
  const distinct = new Set<string>();
  for (let o = 0; o < 4; o++)
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        if (!seen[(o * rows + r) * cols + c]) continue;
        const p = { o, r, c };
        if (!canFix(g, type, p)) continue;
        // 同じマスを占める置き方（Sq の向き違いなど）は1つにまとめる
        const key = cellsOf(type, p)
          .map(([a, b]) => a * cols + b)
          .sort((x, y) => x - y)
          .join(',');
        if (distinct.has(key)) continue;
        distinct.add(key);
        out.push(p);
      }
  return out;
}

export const cellsOf = (type: PieceType, p: Placement): [number, number][] => pieceCells(type, p.o).map(([dr, dc]) => [p.r + dr, p.c + dc]);

/** 駒を置いて埋まった行を消す。消した行の数を返す。owner があれば、マスの持ち主（駒の番号）も動かす */
export function place(g: Grid, type: PieceType, p: Placement, owner?: Int32Array, pieceIndex = 0): number {
  for (const [r, c] of cellsOf(type, p)) {
    g.filled[r * g.cols + c] = 1;
    if (owner) owner[r * g.cols + c] = pieceIndex + 1;
  }
  let cleared = 0;
  let w = 0;
  for (let r = 0; r < g.rows; r++) {
    let full = true;
    for (let c = 0; c < g.cols; c++) if (!g.filled[r * g.cols + c]) full = false;
    if (full) {
      cleared++;
      continue;
    }
    if (w !== r) {
      g.filled.copyWithin(w * g.cols, r * g.cols, (r + 1) * g.cols);
      owner?.copyWithin(w * g.cols, r * g.cols, (r + 1) * g.cols);
    }
    w++;
  }
  g.filled.fill(0, w * g.cols);
  owner?.fill(0, w * g.cols);
  return cleared;
}

/** 置き方が、いまの盤面で動きをたどって実際に固定できるか */
export function isLegalPlacement(g: Grid, type: PieceType, p: Placement): boolean {
  if (!Number.isInteger(p.o) || !Number.isInteger(p.r) || !Number.isInteger(p.c)) return false;
  if (p.o < 0 || p.o > 3 || p.r < 0 || p.r >= g.rows || p.c < 0 || p.c >= g.cols) return false;
  const seen = reachable(g, type);
  return seen !== null && seen[(p.o * g.rows + p.r) * g.cols + p.c] === 1 && canFix(g, type, p);
}

export interface PlayResult {
  /** 最後まで負けずに置けたか */
  ok: boolean;
  cleared: number;
  /** 何個目の駒まで置けたか */
  placed: number;
}

/** 置き方の列を順に試す。途中で置けない・負けたらそこで止める */
export function play(b: TetrisBoardLike, pieces: readonly PieceType[], placements: readonly Placement[]): PlayResult {
  const g = gridOf(b);
  let cleared = 0;
  for (let i = 0; i < pieces.length; i++) {
    const p = placements[i];
    if (!p || !isLegalPlacement(g, pieces[i], p)) return { ok: false, cleared, placed: i };
    cleared += place(g, pieces[i], p);
  }
  return { ok: placements.length === pieces.length, cleared, placed: pieces.length };
}

/** 表示用：最初の upto 個の駒を置いた盤面と、マスの持ち主（0 は初めから埋まっていたか空き、-1 は初めから埋まっていた） */
export function replay(b: TetrisBoardLike, pieces: readonly PieceType[], placements: readonly Placement[], upto: number) {
  const g = gridOf(b);
  const owner = new Int32Array(g.rows * g.cols);
  for (let i = 0; i < owner.length; i++) if (g.filled[i]) owner[i] = -1;
  let cleared = 0;
  for (let i = 0; i < Math.min(upto, pieces.length, placements.length); i++) cleared += place(g, pieces[i], placements[i], owner, i);
  return { grid: g, owner, cleared };
}
