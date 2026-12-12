import { z } from 'zod';
import type { ElementRef, ProblemDef } from '../../types';
import { TooLargeError } from '../../errors';
import { solveCdcl } from '../../shared/cdcl';

/**
 * クロット（ニコリのペンシルパズル。Iwamoto–Ibusuki 2020）。
 * 盤面のいくつかのマスに丸があり、丸の中には数字があるものとないものがある。丸のないマスのいくつかを黒く塗る。
 * 数字は、その丸に上下左右で接する黒マスのかたまり（上下左右につながった黒マス）の、マスの数の合計に等しい。
 * 数字のない丸はいくつ接していてもよい。丸のマスは塗れない。
 */
export interface KurottoInstance {
  rows: number;
  cols: number;
  /** 行ごとの数の並び。−1 は丸のないマス（塗れる）、0 は数字のない丸、k > 0 は数字 k の丸 */
  cells: number[][];
}
/** 黒く塗ったマスを true にした盤面 */
export type KurottoCertificate = boolean[][];

export const MAX_KUROTTO_SIDE = 600;

export const kurottoSchema = z
  .object({
    rows: z.number().int().min(1).max(MAX_KUROTTO_SIDE),
    cols: z.number().int().min(1).max(MAX_KUROTTO_SIDE),
    cells: z.array(z.array(z.number().int().min(-1))),
  })
  .superRefine((p, ctx) => {
    if (p.cells.length !== p.rows || p.cells.some((row) => row.length !== p.cols))
      ctx.addIssue({ code: 'custom', message: 'cells do not match rows × cols' });
  }) as z.ZodType<KurottoInstance>;

/** マスのID：'r3c5'（1 始まり） */
export const kurottoCellId = (r: number, c: number): string => `r${r + 1}c${c + 1}`;

const neighbors = (rows: number, cols: number, x: number): number[] => {
  const r = Math.floor(x / cols);
  const c = x % cols;
  const out: number[] = [];
  if (r > 0) out.push(x - cols);
  if (r < rows - 1) out.push(x + cols);
  if (c > 0) out.push(x - 1);
  if (c < cols - 1) out.push(x + 1);
  return out;
};

/** 丸 x に接する黒マスのかたまりをすべて合わせたマスの集合 */
function touching(p: KurottoInstance, black: (x: number) => boolean, x: number): number[] {
  const { rows, cols } = p;
  const seen = new Set<number>();
  const stack = neighbors(rows, cols, x).filter(black);
  for (const y of stack) seen.add(y);
  while (stack.length > 0) {
    const y = stack.pop() as number;
    for (const z of neighbors(rows, cols, y))
      if (!seen.has(z) && black(z)) {
        seen.add(z);
        stack.push(z);
      }
  }
  return [...seen];
}

export function verifyKurotto(p: KurottoInstance, cert: KurottoCertificate): boolean {
  const { rows, cols, cells } = p;
  if (!Array.isArray(cert) || cert.length !== rows || cert.some((row) => !Array.isArray(row) || row.length !== cols)) return false;
  const black = (x: number) => cert[Math.floor(x / cols)][x % cols] === true;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const v = cells[r][c];
      if (v >= 0 && cert[r][c] === true) return false;
      if (v > 0 && touching(p, black, r * cols + c).length !== v) return false;
    }
  return true;
}

/**
 * 丸 x のまわりで、x と合わせてつながる k + 1 個のマスの組を数え上げる（k は丸の数字）。
 * どの組も全部を黒にはできない（かたまりが k より大きくなる）。組が多すぎるときは null（あとで足す節に任せる）。
 */
function oversizedSets(p: KurottoInstance, x: number, k: number, cap: number): number[][] | null {
  const { rows, cols, cells } = p;
  const free = (y: number) => cells[Math.floor(y / cols)][y % cols] < 0;
  const out: number[][] = [];
  const target = k + 1;
  // 根 x を含む連結な集合を、拡張の候補を順に固定しながら数える（同じ集合を2度数えない）
  const rec = (set: number[], cand: number[], banned: Set<number>): boolean => {
    if (set.length === target) {
      out.push([...set]);
      return out.length <= cap;
    }
    for (let i = 0; i < cand.length; i++) {
      const y = cand[i];
      const nextBanned = new Set(banned);
      for (let j = 0; j <= i; j++) nextBanned.add(cand[j]);
      const ext = cand.slice(i + 1);
      for (const z of neighbors(rows, cols, y))
        if (free(z) && !nextBanned.has(z) && !set.includes(z) && !ext.includes(z)) ext.push(z);
      set.push(y);
      const ok = rec(set, ext, nextBanned);
      set.pop();
      if (!ok) return false;
    }
    return true;
  };
  const start = neighbors(rows, cols, x).filter(free);
  if (!rec([], start, new Set([x]))) return null;
  return out;
}

/**
 * CNF に直して CDCL で解く。fixed で、黒（true）・白（false）のマスを決めておける（マスは r·cols + c）。
 * 変数は丸のないマスごとに1つ。最初に「数字の丸には黒マスが1つ以上接する」「k + 1 個のつながったマスを全部は塗らない」を入れ、
 * 解くたびに数字と合わない丸を探し、そのかたまりとまわりの塗り方を禁じる節を足して解き直す（かたまりの大きさは局所的に決まるため）。
 */
export function solveKurotto(
  p: KurottoInstance,
  options: { fixed?: ReadonlyMap<number, boolean>; budget?: number; maxRounds?: number } = {},
): KurottoCertificate | null {
  const { rows, cols, cells } = p;
  const N = rows * cols;
  const varOf = new Int32Array(N);
  let n = 0;
  for (let x = 0; x < N; x++) if (cells[Math.floor(x / cols)][x % cols] < 0) varOf[x] = ++n;
  const clauses: number[][] = [];
  const circles: number[] = [];
  for (let x = 0; x < N; x++) {
    const k = cells[Math.floor(x / cols)][x % cols];
    if (k <= 0) continue;
    circles.push(x);
    const nb = neighbors(rows, cols, x).filter((y) => varOf[y] > 0);
    if (nb.length === 0) return null;
    clauses.push(nb.map((y) => varOf[y]));
    const big = oversizedSets(p, x, k, 4000);
    if (big) for (const s of big) clauses.push(s.map((y) => -varOf[y]));
  }
  for (const [x, on] of options.fixed ?? []) {
    if (varOf[x] === 0) {
      if (on) return null;
      continue;
    }
    clauses.push([on ? varOf[x] : -varOf[x]]);
  }
  const maxRounds = options.maxRounds ?? 400;
  for (let round = 0; round < maxRounds; round++) {
    const sol = solveCdcl(n, clauses, options.budget ?? 400_000);
    if (sol === null) return null;
    const black = (y: number) => varOf[y] > 0 && sol[varOf[y] - 1];
    let added = 0;
    for (const x of circles) {
      const k = cells[Math.floor(x / cols)][x % cols];
      const u = touching(p, black, x);
      if (u.length === k) continue;
      // このかたまり u と、u・丸のまわりの白マスの塗り方をそのまま繰り返すと、また合わない
      const inU = new Set(u);
      const rim = new Set<number>();
      for (const y of [x, ...u]) for (const z of neighbors(rows, cols, y)) if (varOf[z] > 0 && !inU.has(z)) rim.add(z);
      clauses.push([...u.map((y) => -varOf[y]), ...[...rim].map((y) => varOf[y])]);
      added++;
    }
    if (added === 0) return Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => black(r * cols + c)));
  }
  throw new TooLargeError('kurotto: too many rounds');
}

/** 丸と、丸に接するマスの参照（ハイライトの対象） */
export function kurottoRefs(p: KurottoInstance): ElementRef[] {
  const refs: ElementRef[] = [];
  p.cells.forEach((row, r) => row.forEach((v, c) => v >= 0 && refs.push({ kind: 'cell', id: kurottoCellId(r, c) })));
  return refs;
}

const count = (p: KurottoInstance, pred: (v: number) => boolean) => p.cells.reduce((s, row) => s + row.filter(pred).length, 0);

export const kurottoProblem: ProblemDef<KurottoInstance, KurottoCertificate> = {
  id: 'kurotto',
  name: { ja: 'クロット', en: 'Kurotto' },
  category: 'puzzle',
  shape: 'grid',
  summary: {
    ja: '丸のないマスを黒く塗り、各丸の数字が、その丸に接する黒マスのかたまりのマスの数の合計と等しくなるようにできるか',
    en: 'Can some uncircled cells be shaded so that each number equals the total size of the shaded blocks touching its circle?',
  },
  schema: kurottoSchema,
  verify: verifyKurotto,
  solveSmall: (p, o) => {
    if (p.rows * p.cols > 400_000) throw new TooLargeError('kurotto: board too large');
    return solveKurotto(p, { budget: o?.budget });
  },
  size: (p) => p.rows * p.cols,
  refs: kurottoRefs,
  stats: (p) => [
    { label: { ja: '盤面', en: 'Board' }, value: `${p.rows}×${p.cols}` },
    { label: { ja: '数字の丸', en: 'Numbered circles' }, value: count(p, (v) => v > 0) },
    { label: { ja: '数字のない丸', en: 'Empty circles' }, value: count(p, (v) => v === 0) },
  ],
};
