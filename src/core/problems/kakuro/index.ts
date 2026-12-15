import { z } from 'zod';
import type { ElementRef, ProblemDef } from '../../types';
import { TooLargeError } from '../../errors';
import { solveCdcl } from '../../shared/cdcl';

/**
 * カックロ（クロスサム）。Susukita–Teruyama 2026 の5.1節の決まり：
 * 白マスに 1〜9 の数字を1つずつ入れる。横または縦に続く白マス（2マス以上の「列」）の数字の和は、
 * 列の左または上の黒マスに書かれたヒントと等しく、1つの列の中で同じ数字を使わない。
 */
export type KakuroCell = -1 | readonly [number, number];
export interface KakuroInstance {
  rows: number;
  cols: number;
  /** 行ごとのマス。−1 は白マス、[下, 右] は黒マス（下へ続く列と右へ続く列のヒント。列がなければ 0） */
  cells: KakuroCell[][];
}
/** 白マスの数字（黒マスは 0） */
export type KakuroCertificate = number[][];

export const MAX_KAKURO_SIDE = 800;

export interface KakuroRun {
  sum: number;
  /** マスの番号 r·cols + c */
  cells: number[];
  /** 横の列か */
  across: boolean;
}

const isWhite = (p: KakuroInstance, r: number, c: number): boolean => r >= 0 && c >= 0 && r < p.rows && c < p.cols && p.cells[r][c] === -1;

/** 2マス以上の列を、ヒントのマスから順に並べる。ヒントがない・余分なヒントがあるときは問題を文字列で返す */
export function kakuroRuns(p: KakuroInstance): KakuroRun[] | string {
  const runs: KakuroRun[] = [];
  for (let r = 0; r < p.rows; r++)
    for (let c = 0; c < p.cols; c++) {
      const cell = p.cells[r][c];
      if (cell === -1) continue;
      for (const [slot, dr, dc] of [
        [0, 1, 0],
        [1, 0, 1],
      ] as const) {
        const clue = cell[slot];
        const ids: number[] = [];
        for (let rr = r + dr, cc = c + dc; isWhite(p, rr, cc); rr += dr, cc += dc) ids.push(rr * p.cols + cc);
        if (ids.length >= 2) {
          if (clue <= 0) return `missing clue at r${r + 1}c${c + 1}`;
          runs.push({ sum: clue, cells: ids, across: slot === 1 });
        } else if (clue !== 0) return `clue without a run at r${r + 1}c${c + 1}`;
      }
    }
  // 盤面の端から始まる列（ヒントを置く黒マスがない）は許さない
  for (let r = 0; r < p.rows; r++) {
    if (isWhite(p, r, 0) && isWhite(p, r, 1)) return `run without a clue in row ${r + 1}`;
  }
  for (let c = 0; c < p.cols; c++) {
    if (isWhite(p, 0, c) && isWhite(p, 1, c)) return `run without a clue in column ${c + 1}`;
  }
  return runs;
}

export const kakuroSchema = z
  .object({
    rows: z.number().int().min(1).max(MAX_KAKURO_SIDE),
    cols: z.number().int().min(1).max(MAX_KAKURO_SIDE),
    cells: z.array(z.array(z.union([z.literal(-1), z.tuple([z.number().int().min(0).max(45), z.number().int().min(0).max(45)])]))),
  })
  .superRefine((p, ctx) => {
    if (p.cells.length !== p.rows || p.cells.some((row) => row.length !== p.cols)) {
      ctx.addIssue({ code: 'custom', message: 'cells do not match rows × cols' });
      return;
    }
    const runs = kakuroRuns(p as KakuroInstance);
    if (typeof runs === 'string') ctx.addIssue({ code: 'custom', message: runs });
  }) as unknown as z.ZodType<KakuroInstance>;

/** マスのID：'r3c5'（1 始まり） */
export const kakuroCellId = (r: number, c: number): string => `r${r + 1}c${c + 1}`;

export function verifyKakuro(p: KakuroInstance, cert: KakuroCertificate): boolean {
  if (!Array.isArray(cert) || cert.length !== p.rows || cert.some((row) => !Array.isArray(row) || row.length !== p.cols)) return false;
  for (let r = 0; r < p.rows; r++)
    for (let c = 0; c < p.cols; c++) {
      if (p.cells[r][c] !== -1) continue;
      const d = cert[r][c];
      if (!Number.isInteger(d) || d < 1 || d > 9) return false;
    }
  const runs = kakuroRuns(p);
  if (typeof runs === 'string') return false;
  for (const run of runs) {
    const seen = new Set<number>();
    let s = 0;
    for (const x of run.cells) {
      const d = cert[Math.floor(x / p.cols)][x % p.cols];
      if (seen.has(d)) return false;
      seen.add(d);
      s += d;
    }
    if (s !== run.sum) return false;
  }
  return true;
}

/** 長さ len の、1〜9 の異なる数字で和が sum になる組（昇順の数字の集合）を全部 */
function digitSets(len: number, sum: number): number[][] {
  const out: number[][] = [];
  const rec = (from: number, left: number, rest: number, acc: number[]) => {
    if (left === 0) {
      if (rest === 0) out.push([...acc]);
      return;
    }
    for (let d = from; d <= 9 && d <= rest; d++) {
      acc.push(d);
      rec(d + 1, left - 1, rest - d, acc);
      acc.pop();
    }
  };
  rec(1, len, sum, []);
  return out;
}

/**
 * CNF に直して CDCL で解く。fixed でマスの数字を決めておける（マスは r·cols + c）。
 * 変数は「白マス x に数字 d が入る」。各マスの候補は、通る2つの列の数字の組の和集合の共通部分に絞る。
 * 列ごとに「どの数字の組を使うか」の変数を置き、組を選んだら各マスはその組の数字のどれか、とする（重なりなしと合わせて、ちょうどその組になる）。
 */
export function solveKakuro(
  p: KakuroInstance,
  options: { fixed?: ReadonlyMap<number, number>; budget?: number } = {},
): KakuroCertificate | null {
  const runs = kakuroRuns(p);
  if (typeof runs === 'string') return null;
  const N = p.rows * p.cols;
  const dom: (Set<number> | null)[] = new Array(N).fill(null);
  for (let r = 0; r < p.rows; r++) for (let c = 0; c < p.cols; c++) if (p.cells[r][c] === -1) dom[r * p.cols + c] = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const sets = runs.map((run) => digitSets(run.cells.length, run.sum));
  runs.forEach((run, j) => {
    const allowed = new Set(sets[j].flat());
    for (const x of run.cells) {
      const d = dom[x] as Set<number>;
      for (const v of [...d]) if (!allowed.has(v)) d.delete(v);
    }
  });
  for (const [x, v] of options.fixed ?? []) {
    const d = dom[x];
    if (d === null || !d.has(v)) return null;
    dom[x] = new Set([v]);
  }
  // 変数の番号
  const varOf = new Map<number, number>();
  let n = 0;
  const lit = (x: number, v: number): number => varOf.get(x * 10 + v) as number;
  const clauses: number[][] = [];
  for (let x = 0; x < N; x++) {
    const d = dom[x];
    if (d === null) continue;
    if (d.size === 0) return null;
    const vs = [...d].sort((a, b) => a - b);
    for (const v of vs) varOf.set(x * 10 + v, ++n);
    clauses.push(vs.map((v) => lit(x, v)));
    for (let i = 0; i < vs.length; i++) for (let k = i + 1; k < vs.length; k++) clauses.push([-lit(x, vs[i]), -lit(x, vs[k])]);
  }
  runs.forEach((run, j) => {
    // 重なりなし
    for (let a = 0; a < run.cells.length; a++)
      for (let b = a + 1; b < run.cells.length; b++) {
        const x = run.cells[a];
        const y = run.cells[b];
        for (const v of dom[x] as Set<number>) if ((dom[y] as Set<number>).has(v)) clauses.push([-lit(x, v), -lit(y, v)]);
      }
    // 和：使える数字の組のどれか
    const usable = sets[j].filter((s) => run.cells.every((x) => s.some((v) => (dom[x] as Set<number>).has(v))));
    if (usable.length === 0) {
      clauses.push([]);
      return;
    }
    if (usable.length === 1) {
      for (const x of run.cells) clauses.push(usable[0].filter((v) => (dom[x] as Set<number>).has(v)).map((v) => lit(x, v)));
      return;
    }
    const sel = usable.map(() => ++n);
    clauses.push(sel);
    usable.forEach((s, k) => {
      for (const x of run.cells) clauses.push([-sel[k], ...s.filter((v) => (dom[x] as Set<number>).has(v)).map((v) => lit(x, v))]);
    });
  });
  if (clauses.some((c) => c.length === 0)) return null;
  const sol = solveCdcl(n, clauses, options.budget ?? 400_000);
  if (sol === null) return null;
  const out = Array.from({ length: p.rows }, () => new Array<number>(p.cols).fill(0));
  for (let x = 0; x < N; x++) {
    const d = dom[x];
    if (d === null) continue;
    for (const v of d) if (sol[lit(x, v) - 1]) out[Math.floor(x / p.cols)][x % p.cols] = v;
  }
  return out;
}

export function kakuroRefs(p: KakuroInstance): ElementRef[] {
  const refs: ElementRef[] = [];
  p.cells.forEach((row, r) => row.forEach((v, c) => v === -1 && refs.push({ kind: 'cell', id: kakuroCellId(r, c) })));
  return refs;
}

const whiteCount = (p: KakuroInstance) => p.cells.reduce((s, row) => s + row.filter((v) => v === -1).length, 0);

export const kakuroProblem: ProblemDef<KakuroInstance, KakuroCertificate> = {
  id: 'kakuro',
  name: { ja: 'カックロ', en: 'Kakuro' },
  category: 'puzzle',
  shape: 'grid',
  summary: {
    ja: '白マスに 1〜9 を入れ、横や縦に続く白マスの和がヒントと等しく、同じ列に同じ数字がないようにできるか',
    en: 'Can the white cells be filled with 1–9 so that every horizontal and vertical run adds up to its clue with no repeated digit?',
  },
  schema: kakuroSchema,
  verify: verifyKakuro,
  solveSmall: (p, o) => {
    if (whiteCount(p) > 60_000) throw new TooLargeError('kakuro: board too large');
    return solveKakuro(p, { budget: o?.budget });
  },
  size: (p) => p.rows * p.cols,
  refs: kakuroRefs,
  stats: (p) => {
    const runs = kakuroRuns(p);
    return [
      { label: { ja: '盤面', en: 'Board' }, value: `${p.rows}×${p.cols}` },
      { label: { ja: '白マス', en: 'White cells' }, value: whiteCount(p) },
      { label: { ja: '列', en: 'Runs' }, value: typeof runs === 'string' ? 0 : runs.length },
    ];
  },
};
