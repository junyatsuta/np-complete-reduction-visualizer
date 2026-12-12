import { z } from 'zod';
import type { ElementRef, ProblemDef } from '../../types';
import { TooLargeError } from '../../errors';
import { solveCdcl } from '../../shared/cdcl';

/**
 * マインスイーパの整合性問題（Kaye 2000）。開いたマスには周り8マスの地雷の数が書かれ、
 * 開いていないマスのうち旗のマスは地雷と分かっている。残りの開いていないマスに地雷を置いて、
 * すべての数字と合うようにできるか。
 */
export interface MinesweeperInstance {
  rows: number;
  cols: number;
  /** 行ごとの文字列。'0'〜'8' 開いたマス（周りの地雷の数）、'?' 開いていないマス、'*' 地雷と分かっているマス（旗） */
  cells: string[];
}
/** 地雷のマスを true にした盤面（旗のマスも true） */
export type MinesweeperCertificate = boolean[][];

export const MAX_MINESWEEPER_SIDE = 600;

export const minesweeperSchema = z
  .object({
    rows: z.number().int().min(1).max(MAX_MINESWEEPER_SIDE),
    cols: z.number().int().min(1).max(MAX_MINESWEEPER_SIDE),
    cells: z.array(z.string().regex(/^[0-8?*]*$/)),
  })
  .superRefine((p, ctx) => {
    if (p.cells.length !== p.rows || p.cells.some((row) => row.length !== p.cols))
      ctx.addIssue({ code: 'custom', message: 'cells do not match rows × cols' });
  }) as z.ZodType<MinesweeperInstance>;

/** マスのID：'r3c5'（1 始まり） */
export const minesweeperCellId = (r: number, c: number): string => `r${r + 1}c${c + 1}`;

const isDigit = (ch: string) => ch >= '0' && ch <= '8';

/** (r, c) の周り8マス */
export function minesweeperNeighbors(p: MinesweeperInstance, r: number, c: number): [number, number][] {
  const out: [number, number][] = [];
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const y = r + dr;
      const x = c + dc;
      if (y >= 0 && x >= 0 && y < p.rows && x < p.cols) out.push([y, x]);
    }
  return out;
}

export function verifyMinesweeper(p: MinesweeperInstance, mines: MinesweeperCertificate): boolean {
  const { rows, cols, cells } = p;
  if (!Array.isArray(mines) || mines.length !== rows || mines.some((row) => !Array.isArray(row) || row.length !== cols)) return false;
  const on = (r: number, c: number) => mines[r][c] === true;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const ch = cells[r][c];
      if (ch === '*' && !on(r, c)) return false;
      if (isDigit(ch)) {
        if (on(r, c)) return false;
        const n = minesweeperNeighbors(p, r, c).filter(([y, x]) => on(y, x)).length;
        if (n !== Number(ch)) return false;
      }
    }
  return true;
}

/**
 * CNF に直して CDCL で解く。fixed で、地雷のある（true）・ない（false）マスを決めておける（マスは r·cols + c）。
 * 変数は '?' のマスごとに1つ。数字ごとに、周りの '?' の地雷の数が合わない組を節で禁じる（多くても 2^8 通り）。
 */
export function solveMinesweeper(
  p: MinesweeperInstance,
  options: { fixed?: ReadonlyMap<number, boolean>; budget?: number } = {},
): MinesweeperCertificate | null {
  const { rows, cols, cells } = p;
  const varOf = new Int32Array(rows * cols);
  let n = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (cells[r][c] === '?') varOf[r * cols + c] = ++n;
  const clauses: number[][] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const ch = cells[r][c];
      if (!isDigit(ch)) continue;
      let k = Number(ch);
      const nb: number[] = [];
      for (const [y, x] of minesweeperNeighbors(p, r, c)) {
        if (cells[y][x] === '*') k--;
        else if (cells[y][x] === '?') nb.push(varOf[y * cols + x]);
      }
      if (k < 0 || k > nb.length) return null;
      for (let mask = 0; mask < 1 << nb.length; mask++) {
        let bits = 0;
        for (let i = 0; i < nb.length; i++) if (mask & (1 << i)) bits++;
        if (bits === k) continue;
        clauses.push(nb.map((v, i) => (mask & (1 << i) ? -v : v)));
      }
    }
  for (const [x, on] of options.fixed ?? []) {
    const ch = cells[Math.floor(x / cols)]?.[x % cols];
    if (varOf[x] === 0) {
      if (on !== (ch === '*')) return null;
      continue;
    }
    clauses.push([on ? varOf[x] : -varOf[x]]);
  }
  const sol = solveCdcl(n, clauses, options.budget ?? 200_000);
  if (sol === null) return null;
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => cells[r][c] === '*' || (varOf[r * cols + c] !== 0 && sol[varOf[r * cols + c] - 1])),
  );
}

/** '0' 以外のマス（数字・開いていないマス・旗）の参照。ハイライトの対象 */
export function minesweeperRefs(p: MinesweeperInstance): ElementRef[] {
  const refs: ElementRef[] = [];
  p.cells.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) if (row[c] !== '0') refs.push({ kind: 'cell', id: minesweeperCellId(r, c) });
  });
  return refs;
}

const countChar = (p: MinesweeperInstance, ch: string) => p.cells.reduce((s, row) => s + row.split(ch).length - 1, 0);

export const minesweeperProblem: ProblemDef<MinesweeperInstance, MinesweeperCertificate> = {
  id: 'minesweeper',
  name: { ja: 'マインスイーパ', en: 'Minesweeper' },
  category: 'puzzle',
  shape: 'grid',
  summary: {
    ja: '開いたマスの数字（周り8マスの地雷の数）と旗に合うように、開いていないマスに地雷を置けるか',
    en: 'Can mines be placed on the unopened cells so that every opened number (mines among its eight neighbours) and every flag is respected?',
  },
  schema: minesweeperSchema,
  verify: verifyMinesweeper,
  solveSmall: (p, o) => {
    if (p.rows * p.cols > 400_000) throw new TooLargeError('minesweeper: board too large');
    return solveMinesweeper(p, { budget: o?.budget });
  },
  size: (p) => p.rows * p.cols,
  refs: minesweeperRefs,
  stats: (p) => [
    { label: { ja: '盤面', en: 'Board' }, value: `${p.rows}×${p.cols}` },
    { label: { ja: '開いていないマス', en: 'Unopened cells' }, value: countChar(p, '?') },
    { label: { ja: '旗', en: 'Flags' }, value: countChar(p, '*') },
  ],
};
