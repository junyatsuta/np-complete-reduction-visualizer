import { z } from 'zod';
import type { ElementRef, ProblemDef } from '../../types';
import { TooLargeError, makeBudget } from '../../errors';
import { PIECE_TYPES, gridOf, place, placementsOf, cellsOf, play, type Grid, type PieceType, type Placement } from './engine';

export * from './engine';

/**
 * オフライン版テトリス（駒の列がすべて先にわかっている）。
 * 盤面と駒の列が与えられたとき、負けずに全部の駒を置いて、goal 行以上を消せるか。
 */
export interface TetrisInstance {
  rows: number;
  cols: number;
  /** 初期盤面。board[0] が最下行。'#' は埋まっている、'.' は空き */
  board: string[];
  pieces: PieceType[];
  /** 消したい行の数 */
  goal: number;
}
/** 駒ごとの置き方（固定したときの向きと中心） */
export type TetrisCertificate = Placement[];

export const pieceId = (i: number): string => `p${i + 1}`;
export const columnId = (c: number): string => `c${c + 1}`;

export const tetrisSchema = z
  .object({
    rows: z.number().int().min(1).max(5000),
    cols: z.number().int().min(4).max(200),
    board: z.array(z.string()),
    pieces: z.array(z.enum(PIECE_TYPES as [PieceType, ...PieceType[]])).max(50_000),
    goal: z.number().int().min(0),
  })
  .superRefine((s, ctx) => {
    if (s.board.length !== s.rows || s.board.some((row) => row.length !== s.cols || !/^[#.]*$/.test(row)))
      ctx.addIssue({ code: 'custom', message: 'board shape' });
    else if (s.board.some((row) => !row.includes('.'))) ctx.addIssue({ code: 'custom', message: 'full row' });
  }) as z.ZodType<TetrisInstance>;

export function verifyTetris(s: TetrisInstance, cert: unknown): boolean {
  if (!Array.isArray(cert) || cert.length !== s.pieces.length) return false;
  for (const p of cert as unknown[]) if (typeof p !== 'object' || p === null) return false;
  const res = play(s, s.pieces, cert as Placement[]);
  return res.ok && res.cleared >= s.goal;
}

/**
 * まだ消していない行のうち、空きの少ない順に「あと何行消せばよいか」だけ選んだときの空きの合計。
 * 残りの駒のマスの数より多ければ、どう置いても goal 行は消せない。
 */
function cannotReach(g: Grid, need: number, cellsLeft: number): boolean {
  if (need <= 0) return false;
  const empties: number[] = [];
  for (let r = 0; r < g.rows; r++) {
    let e = 0;
    for (let c = 0; c < g.cols; c++) if (!g.filled[r * g.cols + c]) e++;
    empties.push(e);
  }
  if (need > empties.length) return true;
  empties.sort((a, b) => a - b);
  let sum = 0;
  for (let i = 0; i < need; i++) sum += empties[i];
  return sum > cellsLeft;
}

/** 上の空き行から、空きマスを縦横にたどって届かないマスの数（埋められなくなったマス） */
function enclosed(g: Grid): number {
  const { rows, cols, filled } = g;
  const seen = new Uint8Array(rows * cols);
  const stack: number[] = [];
  for (let c = 0; c < cols; c++) {
    const k = (rows - 1) * cols + c;
    if (!filled[k]) {
      seen[k] = 1;
      stack.push(k);
    }
  }
  while (stack.length) {
    const k = stack.pop() as number;
    const r = Math.floor(k / cols);
    const c = k % cols;
    const next = [r > 0 ? k - cols : -1, r < rows - 1 ? k + cols : -1, c > 0 ? k - 1 : -1, c < cols - 1 ? k + 1 : -1];
    for (const n of next)
      if (n >= 0 && !filled[n] && !seen[n]) {
        seen[n] = 1;
        stack.push(n);
      }
  }
  let count = 0;
  for (let k = 0; k < filled.length; k++) if (!filled[k] && !seen[k]) count++;
  return count;
}

/**
 * 深さ優先の探索。駒ごとに、たどり着けて固定できる置き方を
 * 「届かなくなる空きマスが少ない・低い」順に試す（順序だけで、枝は刈らない）。
 * 消せる行の数の上限（cannotReach）でだけ枝を刈る。指数時間なので小さな盤面専用。
 */
export function solveTetris(s: TetrisInstance, budget = 2_000_000): TetrisCertificate | null {
  const tick = makeBudget(budget, 'tetris');
  const g = gridOf(s);
  const chosen: Placement[] = [];
  const failed = new Set<string>();
  const hash = (i: number) => {
    let h1 = 2166136261 ^ i;
    let h2 = 5381 + i;
    for (let k = 0; k < g.filled.length; k++) {
      h1 = Math.imul(h1 ^ g.filled[k], 16777619);
      h2 = (Math.imul(h2, 33) + g.filled[k]) | 0;
    }
    return `${i}:${h1 >>> 0}:${h2 >>> 0}`;
  };

  const search = (i: number, cleared: number): boolean => {
    tick();
    if (i === s.pieces.length) return cleared >= s.goal;
    if (cannotReach(g, s.goal - cleared, 4 * (s.pieces.length - i))) return false;
    const key = hash(i);
    if (failed.has(key)) return false;
    const type = s.pieces[i];
    const opts = placementsOf(g, type);
    if (opts === null) return false; // 負け
    const saved = g.filled.slice();
    const ranked = opts
      .map((p) => {
        place(g, type, p);
        const holes = enclosed(g);
        g.filled.set(saved);
        return { p, holes, top: Math.max(...cellsOf(type, p).map(([r]) => r)) };
      })
      .sort((a, b) => a.holes - b.holes || a.top - b.top || a.p.c - b.p.c || a.p.o - b.p.o);
    for (const { p } of ranked) {
      const n = place(g, type, p);
      chosen.push(p);
      if (search(i + 1, cleared + n)) return true;
      chosen.pop();
      g.filled.set(saved);
    }
    failed.add(key);
    return false;
  };
  return search(0, 0) ? chosen : null;
}

const SOLVE_MAX_CELLS = 4000;
const SOLVE_MAX_PIECES = 600;

export const tetrisProblem: ProblemDef<TetrisInstance, TetrisCertificate> = {
  id: 'tetris',
  name: { ja: 'テトリス（オフライン版）', en: 'Tetris (offline)' },
  category: 'puzzle',
  shape: 'tetris',
  summary: {
    ja: '盤面と、これから落ちてくる駒の列がわかっているとき、負けずに決められた行数を消せるか',
    en: 'Knowing the board and the whole piece sequence, can we clear the required number of rows without losing?',
  },
  schema: tetrisSchema,
  verify: verifyTetris,
  solveSmall: (s, o) => {
    // 総当たりはバケツ1つ（9列）の盤面ぐらいまで。大きい盤面は手数の上限に届くまで時間がかかるので、先に断る
    if (s.rows * s.cols > SOLVE_MAX_CELLS || s.pieces.length > SOLVE_MAX_PIECES) {
      throw new TooLargeError('tetris: board too large for exhaustive search');
    }
    return solveTetris(s, o?.budget);
  },
  size: (s) => s.rows * s.cols + s.pieces.length,
  refs: (s) => [
    ...Array.from({ length: s.cols }, (_, c): ElementRef => ({ kind: 'cell', id: columnId(c) })),
    ...s.pieces.map((_, i): ElementRef => ({ kind: 'item', id: pieceId(i) })),
    { kind: 'param', id: 'goal' },
  ],
  stats: (s) => [
    { label: { ja: '盤面', en: 'Board' }, value: `${s.rows}×${s.cols}` },
    { label: { ja: '駒の数', en: 'Pieces' }, value: s.pieces.length },
    { label: { ja: '消す行の数', en: 'Rows to clear' }, value: s.goal },
  ],
};
