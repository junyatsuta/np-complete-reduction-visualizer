import { z } from 'zod';
import type { ElementRef, ProblemDef } from '../../types';
import { TooLargeError } from '../../errors';
import { solveCdcl } from '../../shared/cdcl';

/**
 * 縦横さん（ニコリのペンシルパズル。Iwamoto–Ibusuki 2020）。
 * 盤面は長方形の領域に分かれていて、いくつかの領域には数字がある。すべてのマスに横棒「−」か縦棒「|」を1本ずつ書く。
 * (1) 数字は、その領域で多いほうの棒の本数（同じ数ならその数）。数字のない領域はいくつでもよい。
 * (2) 横棒は横にはいくつでも続けてよいが、縦に 3 つ以上続けてはいけない。
 * (3) 縦棒は縦にはいくつでも続けてよいが、横に 3 つ以上続けてはいけない。
 */
export interface JuosanInstance {
  rows: number;
  cols: number;
  /** 各マスの領域の番号（0 始まり）。どの領域も長方形 */
  regions: number[][];
  /** 領域ごとの数字（null は数字なし） */
  numbers: (number | null)[];
}
/** 縦棒を書いたマスを true、横棒を false にした盤面 */
export type JuosanCertificate = boolean[][];

export const MAX_JUOSAN_SIDE = 600;

export const juosanSchema = z
  .object({
    rows: z.number().int().min(1).max(MAX_JUOSAN_SIDE),
    cols: z.number().int().min(1).max(MAX_JUOSAN_SIDE),
    regions: z.array(z.array(z.number().int().min(0))),
    numbers: z.array(z.number().int().min(0).nullable()),
  })
  .superRefine((p, ctx) => {
    if (p.regions.length !== p.rows || p.regions.some((row) => row.length !== p.cols)) {
      ctx.addIssue({ code: 'custom', message: 'regions do not match rows × cols' });
      return;
    }
    const box = p.numbers.map(() => ({ r0: Infinity, r1: -1, c0: Infinity, c1: -1, n: 0 }));
    for (let r = 0; r < p.rows; r++)
      for (let c = 0; c < p.cols; c++) {
        const b = box[p.regions[r][c]];
        if (!b) {
          ctx.addIssue({ code: 'custom', message: `unknown region at ${r},${c}` });
          return;
        }
        b.r0 = Math.min(b.r0, r);
        b.r1 = Math.max(b.r1, r);
        b.c0 = Math.min(b.c0, c);
        b.c1 = Math.max(b.c1, c);
        b.n++;
      }
    box.forEach((b, i) => {
      if (b.n === 0 || b.n !== (b.r1 - b.r0 + 1) * (b.c1 - b.c0 + 1))
        ctx.addIssue({ code: 'custom', message: `region ${i} is not a non-empty rectangle` });
    });
  }) as z.ZodType<JuosanInstance>;

/** マスのID：'r3c5'（1 始まり） */
export const juosanCellId = (r: number, c: number): string => `r${r + 1}c${c + 1}`;

/** 領域ごとのマス（r·cols + c）の一覧 */
export function juosanRegionCells(p: JuosanInstance): number[][] {
  const out: number[][] = p.numbers.map(() => []);
  for (let r = 0; r < p.rows; r++) for (let c = 0; c < p.cols; c++) out[p.regions[r][c]]?.push(r * p.cols + c);
  return out;
}

/** 数字 k の、s マスの領域で、縦棒の本数として許されるもの（多いほうが k） */
const allowedCounts = (s: number, k: number): number[] => (k > s || 2 * k < s ? [] : k === s - k ? [k] : [k, s - k]);

export function verifyJuosan(p: JuosanInstance, cert: JuosanCertificate): boolean {
  const { rows, cols } = p;
  if (!Array.isArray(cert) || cert.length !== rows || cert.some((row) => !Array.isArray(row) || row.length !== cols)) return false;
  const v = (r: number, c: number) => cert[r][c] === true;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      if (c + 2 < cols && v(r, c) && v(r, c + 1) && v(r, c + 2)) return false;
      if (r + 2 < rows && !v(r, c) && !v(r + 1, c) && !v(r + 2, c)) return false;
    }
  const cells = juosanRegionCells(p);
  return p.numbers.every((k, i) => {
    if (k === null) return true;
    const bars = cells[i].filter((x) => v(Math.floor(x / cols), x % cols)).length;
    return allowedCounts(cells[i].length, k).includes(bars);
  });
}

/**
 * CNF に直して CDCL で解く。変数はマスごとに1つ（真 = 縦棒）。fixed で、縦棒（true）・横棒（false）のマスを決めておける。
 * 棒の続き方は 3 マスごとの節。数字の領域は、縦棒と横棒の本数を少ないほうの数 + 1 まで数える補助変数（逐次カウンタ）で表し、
 * 「縦棒が s − k 本」か「横棒が s − k 本」（s はマスの数）のどちらかにする。
 */
export function solveJuosan(
  p: JuosanInstance,
  options: { fixed?: ReadonlyMap<number, boolean>; budget?: number } = {},
): JuosanCertificate | null {
  const { rows, cols } = p;
  const N = rows * cols;
  let n = N;
  const fresh = () => ++n;
  const clauses: number[][] = [];
  const lit = (x: number) => x + 1;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const x = r * cols + c;
      if (c + 2 < cols) clauses.push([-lit(x), -lit(x + 1), -lit(x + 2)]);
      if (r + 2 < rows) clauses.push([lit(x), lit(x + cols), lit(x + 2 * cols)]);
    }
  /** xs のうち真の数が「ちょうど m」を表すリテラル（xs は符号つきリテラル） */
  const exactly = (xs: number[], m: number): number => {
    // reg[j] ⇔ ここまでで真が j 本以上（j = 1..m+1）
    const T = fresh();
    clauses.push([T]);
    let reg: number[] = Array.from({ length: m + 2 }, (_, j) => (j === 0 ? T : -T));
    for (const x of xs) {
      const next = [T];
      for (let j = 1; j <= m + 1; j++) {
        const y = fresh();
        const a = reg[j];
        const b = reg[j - 1];
        clauses.push([-a, y], [-x, -b, y], [-y, a, x], [-y, a, b]);
        next.push(y);
      }
      reg = next;
    }
    const e = fresh();
    clauses.push([-e, reg[m]], [-e, -reg[m + 1]], [e, -reg[m], reg[m + 1]]);
    return e;
  };
  const cells = juosanRegionCells(p);
  for (let i = 0; i < p.numbers.length; i++) {
    const k = p.numbers[i];
    if (k === null) continue;
    const xs = cells[i].map(lit);
    const s = xs.length;
    const ok = allowedCounts(s, k);
    if (ok.length === 0) return null;
    const m = s - k;
    if (s <= 6) {
      // 小さい領域は、合わない塗り方を全部禁じる
      for (let mask = 0; mask < 1 << s; mask++) {
        let bars = 0;
        for (let t = 0; t < s; t++) if (mask & (1 << t)) bars++;
        if (!ok.includes(bars)) clauses.push(xs.map((x, t) => (mask & (1 << t) ? -x : x)));
      }
      continue;
    }
    const vert = exactly(xs, m);
    const horiz = exactly(
      xs.map((x) => -x),
      m,
    );
    clauses.push([vert, horiz]);
  }
  for (const [x, on] of options.fixed ?? []) clauses.push([on ? lit(x) : -lit(x)]);
  const sol = solveCdcl(n, clauses, options.budget ?? 400_000);
  if (sol === null) return null;
  return Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => sol[r * cols + c]));
}

/** 数字のある領域のマスの参照（ハイライトの対象） */
export function juosanRefs(p: JuosanInstance): ElementRef[] {
  const refs: ElementRef[] = [];
  for (let r = 0; r < p.rows; r++)
    for (let c = 0; c < p.cols; c++) if (p.numbers[p.regions[r][c]] !== null) refs.push({ kind: 'cell', id: juosanCellId(r, c) });
  return refs;
}

export const juosanProblem: ProblemDef<JuosanInstance, JuosanCertificate> = {
  id: 'juosan',
  name: { ja: '縦横さん', en: 'Juosan' },
  category: 'puzzle',
  shape: 'grid',
  summary: {
    ja: 'すべてのマスに横棒か縦棒を書き、領域の数字が多いほうの棒の本数に等しく、横棒は縦に・縦棒は横に 3 つ以上続かないようにできるか',
    en: 'Can every cell get a horizontal or vertical bar so that each number equals the count of the majority bar in its region, and no three horizontal bars stack vertically and no three vertical bars line up horizontally?',
  },
  schema: juosanSchema,
  verify: verifyJuosan,
  solveSmall: (p, o) => {
    if (p.rows * p.cols > 400_000) throw new TooLargeError('juosan: board too large');
    return solveJuosan(p, { budget: o?.budget });
  },
  size: (p) => p.rows * p.cols,
  refs: juosanRefs,
  stats: (p) => [
    { label: { ja: '盤面', en: 'Board' }, value: `${p.rows}×${p.cols}` },
    { label: { ja: '領域', en: 'Regions' }, value: p.numbers.length },
    { label: { ja: '数字のある領域', en: 'Numbered regions' }, value: p.numbers.filter((k) => k !== null).length },
  ],
};
