import { z } from 'zod';
import type { ElementRef, ProblemDef } from '../../types';
import { TooLargeError } from '../../errors';
import { solveCdcl } from '../../shared/cdcl';

/**
 * 美術館（Light Up）。白マスと黒マスの盤面で、黒マスには 0〜4 の数字が書かれていることがある。
 * 白マスに照明を置く：
 * - 照明は上下左右に、黒マスか盤の端に当たるまでまっすぐ照らす。すべての白マスが照らされること
 * - 2つの照明が互いを照らしてはいけない
 * - 数字の黒マスには、上下左右に隣り合う照明がちょうどその数だけある
 */
export interface LightUpInstance {
  rows: number;
  cols: number;
  /** 行ごとの文字列。'.' 白マス、'#' 黒マス、'0'〜'4' 数字の黒マス */
  cells: string[];
}
/** 照明を置くマスを true にした盤面 */
export type LightUpCertificate = boolean[][];

export const MAX_LIGHT_UP_SIDE = 600;

export const lightUpSchema = z
  .object({
    rows: z.number().int().min(1).max(MAX_LIGHT_UP_SIDE),
    cols: z.number().int().min(1).max(MAX_LIGHT_UP_SIDE),
    cells: z.array(z.string().regex(/^[.#0-4]*$/)),
  })
  .superRefine((p, ctx) => {
    if (p.cells.length !== p.rows || p.cells.some((row) => row.length !== p.cols))
      ctx.addIssue({ code: 'custom', message: 'cells do not match rows × cols' });
  }) as z.ZodType<LightUpInstance>;

/** マスのID：'r3c5'（1 始まり） */
export const lightUpCellId = (r: number, c: number): string => `r${r + 1}c${c + 1}`;

const isWhite = (p: LightUpInstance, r: number, c: number) => p.cells[r][c] === '.';
const DIRS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/**
 * 白マスの「列」：横と縦に、黒マスか端で区切られた白マスの並び。
 * 照明は自分の横の列と縦の列を照らす。seg[x] = [横の列の番号, 縦の列の番号]
 */
export function lightUpSegments(p: LightUpInstance): { segments: number[][]; segOf: Int32Array } {
  const { rows, cols } = p;
  const segments: number[][] = [];
  const segOf = new Int32Array(2 * rows * cols).fill(-1);
  for (let r = 0; r < rows; r++) {
    let cur: number[] | null = null;
    for (let c = 0; c <= cols; c++) {
      if (c < cols && isWhite(p, r, c)) {
        if (cur === null) {
          cur = [];
          segments.push(cur);
        }
        cur.push(r * cols + c);
        segOf[2 * (r * cols + c)] = segments.length - 1;
      } else cur = null;
    }
  }
  for (let c = 0; c < cols; c++) {
    let cur: number[] | null = null;
    for (let r = 0; r <= rows; r++) {
      if (r < rows && isWhite(p, r, c)) {
        if (cur === null) {
          cur = [];
          segments.push(cur);
        }
        cur.push(r * cols + c);
        segOf[2 * (r * cols + c) + 1] = segments.length - 1;
      } else cur = null;
    }
  }
  return { segments, segOf };
}

export function verifyLightUp(p: LightUpInstance, lights: LightUpCertificate): boolean {
  const { rows, cols, cells } = p;
  if (!Array.isArray(lights) || lights.length !== rows || lights.some((row) => !Array.isArray(row) || row.length !== cols)) return false;
  const on = (r: number, c: number) => lights[r][c] === true;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (on(r, c) && !isWhite(p, r, c)) return false;
  const { segments, segOf } = lightUpSegments(p);
  const count = segments.map((s) => s.filter((x) => on(Math.floor(x / cols), x % cols)).length);
  if (count.some((n) => n > 1)) return false;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const ch = cells[r][c];
      if (ch === '.') {
        const x = r * cols + c;
        if (count[segOf[2 * x]] === 0 && count[segOf[2 * x + 1]] === 0) return false;
      } else if (ch !== '#') {
        let n = 0;
        for (const [dr, dc] of DIRS) {
          const y = r + dr;
          const z2 = c + dc;
          if (y >= 0 && z2 >= 0 && y < rows && z2 < cols && on(y, z2)) n++;
        }
        if (n !== Number(ch)) return false;
      }
    }
  return true;
}

/**
 * CNF に直して CDCL で解く。fixed で、照明を置く（true）・置かない（false）マスを決めておける。
 * 変数は白マスごとに1つ（白マスを行優先で数えた順）。
 */
export function solveLightUp(
  p: LightUpInstance,
  options: { fixed?: ReadonlyMap<number, boolean>; budget?: number } = {},
): LightUpCertificate | null {
  const { rows, cols, cells } = p;
  const varOf = new Int32Array(rows * cols);
  let n = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (cells[r][c] === '.') varOf[r * cols + c] = ++n;
  const clauses: number[][] = [];
  const { segments, segOf } = lightUpSegments(p);
  // 同じ列の照明は高々1つ（長い列は補助変数で順に数える）
  for (const s of segments) {
    const v = s.map((x) => varOf[x]);
    if (v.length <= 6) {
      for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) clauses.push([-v[i], -v[j]]);
    } else {
      // a_i：最初の i+1 個のどれかに照明がある
      let prev = v[0];
      for (let i = 1; i < v.length; i++) {
        const a = ++n;
        clauses.push([-prev, a], [-v[i], a], [-prev, -v[i]]);
        prev = a;
      }
    }
  }
  // どの白マスも照らされる
  for (let x = 0; x < rows * cols; x++) {
    if (varOf[x] === 0) continue;
    const lits = new Set<number>();
    for (const y of segments[segOf[2 * x]]) lits.add(varOf[y]);
    for (const y of segments[segOf[2 * x + 1]]) lits.add(varOf[y]);
    clauses.push([...lits]);
  }
  // 数字
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const ch = cells[r][c];
      if (ch === '.' || ch === '#') continue;
      const k = Number(ch);
      const nb: number[] = [];
      for (const [dr, dc] of DIRS) {
        const y = r + dr;
        const z2 = c + dc;
        if (y >= 0 && z2 >= 0 && y < rows && z2 < cols && cells[y][z2] === '.') nb.push(varOf[y * cols + z2]);
      }
      for (let mask = 0; mask < 1 << nb.length; mask++) {
        let bits = 0;
        for (let i = 0; i < nb.length; i++) if (mask & (1 << i)) bits++;
        if (bits === k) continue;
        clauses.push(nb.map((v, i) => (mask & (1 << i) ? -v : v)));
      }
    }
  for (const [x, on] of options.fixed ?? []) {
    if (varOf[x] === 0) {
      if (on) return null;
      continue;
    }
    clauses.push([on ? varOf[x] : -varOf[x]]);
  }
  const sol = solveCdcl(n, clauses, options.budget ?? 200_000);
  if (sol === null) return null;
  return Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => varOf[r * cols + c] !== 0 && sol[varOf[r * cols + c] - 1]));
}

/** 黒マス以外（白マスと数字のマス）の参照。ハイライトの対象 */
export function lightUpRefs(p: LightUpInstance): ElementRef[] {
  const refs: ElementRef[] = [];
  p.cells.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) if (row[c] !== '#') refs.push({ kind: 'cell', id: lightUpCellId(r, c) });
  });
  return refs;
}

const countClues = (p: LightUpInstance) => p.cells.reduce((s, row) => s + row.replace(/[.#]/g, '').length, 0);
const countWhite = (p: LightUpInstance) => p.cells.reduce((s, row) => s + row.replace(/[^.]/g, '').length, 0);

export const lightUpProblem: ProblemDef<LightUpInstance, LightUpCertificate> = {
  id: 'light-up',
  name: { ja: '美術館', en: 'Light Up' },
  category: 'puzzle',
  shape: 'grid',
  summary: {
    ja: '白マスに照明を置き、照明どうしが照らし合わず、黒マスの数字どおりに、すべての白マスを照らせるか',
    en: 'Can lights be placed so every white cell is lit, no two lights see each other, and each numbered black cell has that many lights next to it?',
  },
  schema: lightUpSchema,
  verify: verifyLightUp,
  solveSmall: (p, o) => {
    if (p.rows * p.cols > 400_000) throw new TooLargeError('light-up: board too large');
    return solveLightUp(p, { budget: o?.budget });
  },
  size: (p) => p.rows * p.cols,
  refs: lightUpRefs,
  stats: (p) => [
    { label: { ja: '盤面', en: 'Board' }, value: `${p.rows}×${p.cols}` },
    { label: { ja: '白マス', en: 'White cells' }, value: countWhite(p) },
    { label: { ja: '数字', en: 'Numbers' }, value: countClues(p) },
  ],
};
