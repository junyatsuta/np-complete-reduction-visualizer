import { z } from 'zod';
import type { ElementRef, ProblemDef } from '../../types';
import { TooLargeError } from '../../errors';
import { solveCdcl } from '../../shared/cdcl';

/**
 * ワタリドリ（ニコリのペンシルパズル。Ruangwises 2026）。
 * 盤面はいくつかの領域（つながった形）に分かれていて、いくつかのマスに丸がある。丸には数字のあるものとないものがある。
 * (1) すべての丸を2つずつ組にして、上下左右に進む線で結ぶ。線どうしは交わらず、同じマスを通らない。線は丸を通り抜けない。
 * (2) 結ぶ2つの丸の数字は同じで、その数は線が通る領域の数に等しい。数字のない丸はどの数とも見なせる。
 * (3) 線は1つの領域に一度しか入れない（出たあとで同じ領域に戻らない）。
 * 線の通らないマスがあってよい。
 */
export interface WataridoriInstance {
  rows: number;
  cols: number;
  /** 各マスの領域の番号（0 始まり）。どの領域もつながっている */
  regions: number[][];
  /** 各マスの丸：-1 は丸なし、0 は数字のない丸、k > 0 は数字 k の丸 */
  circles: number[][];
}
/** 線ごとのマスの並び（マスは r·cols + c）。両端が丸 */
export interface WataridoriCertificate {
  paths: number[][];
}

export const MAX_WATARIDORI_SIDE = 600;

export const wataridoriSchema = z
  .object({
    rows: z.number().int().min(1).max(MAX_WATARIDORI_SIDE),
    cols: z.number().int().min(1).max(MAX_WATARIDORI_SIDE),
    regions: z.array(z.array(z.number().int().min(0))),
    circles: z.array(z.array(z.number().int().min(-1))),
  })
  .superRefine((p, ctx) => {
    const shapeOk = (a: number[][]) => a.length === p.rows && a.every((row) => row.length === p.cols);
    if (!shapeOk(p.regions) || !shapeOk(p.circles)) {
      ctx.addIssue({ code: 'custom', message: 'regions / circles do not match rows × cols' });
      return;
    }
    // 領域はつながっていること
    const { rows, cols } = p;
    const N = rows * cols;
    const reg = (x: number) => p.regions[Math.floor(x / cols)][x % cols];
    const seen = new Uint8Array(N);
    const done = new Set<number>();
    for (let s = 0; s < N; s++) {
      if (seen[s]) continue;
      const id = reg(s);
      if (done.has(id)) {
        ctx.addIssue({ code: 'custom', message: `region ${id} is not connected` });
        return;
      }
      done.add(id);
      const stack = [s];
      seen[s] = 1;
      while (stack.length) {
        const x = stack.pop() as number;
        for (const y of neighbors(rows, cols, x))
          if (!seen[y] && reg(y) === id) {
            seen[y] = 1;
            stack.push(y);
          }
      }
    }
  }) as z.ZodType<WataridoriInstance>;

/** マスのID：'r3c5'（1 始まり） */
export const wataridoriCellId = (r: number, c: number): string => `r${r + 1}c${c + 1}`;

function neighbors(rows: number, cols: number, x: number): number[] {
  const r = Math.floor(x / cols);
  const c = x % cols;
  const out: number[] = [];
  if (r > 0) out.push(x - cols);
  if (r < rows - 1) out.push(x + cols);
  if (c > 0) out.push(x - 1);
  if (c < cols - 1) out.push(x + 1);
  return out;
}
const adjacent = (cols: number, a: number, b: number) =>
  (Math.abs(a - b) === 1 && Math.floor(a / cols) === Math.floor(b / cols)) || Math.abs(a - b) === cols;

/** 線が通る領域の数。同じ領域に戻ったら null */
export function wataridoriRegionCount(p: WataridoriInstance, path: readonly number[]): number | null {
  const reg = (x: number) => p.regions[Math.floor(x / p.cols)][x % p.cols];
  const seen = new Set<number>();
  let prev = -1;
  for (const x of path) {
    const id = reg(x);
    if (id === prev) continue;
    if (seen.has(id)) return null;
    seen.add(id);
    prev = id;
  }
  return seen.size;
}

export function verifyWataridori(p: WataridoriInstance, cert: WataridoriCertificate): boolean {
  const { rows, cols, circles } = p;
  const N = rows * cols;
  if (!cert || !Array.isArray(cert.paths)) return false;
  const circ = (x: number) => circles[Math.floor(x / cols)][x % cols];
  const used = new Uint8Array(N);
  for (const path of cert.paths) {
    if (!Array.isArray(path) || path.length < 2) return false;
    for (let i = 0; i < path.length; i++) {
      const x = path[i];
      if (!Number.isInteger(x) || x < 0 || x >= N || used[x]) return false;
      used[x] = 1;
      const isEnd = i === 0 || i === path.length - 1;
      if (isEnd !== circ(x) >= 0) return false;
      if (i > 0 && !adjacent(cols, path[i - 1], x)) return false;
    }
    const a = circ(path[0]);
    const b = circ(path[path.length - 1]);
    if (a > 0 && b > 0 && a !== b) return false;
    const count = wataridoriRegionCount(p, path);
    if (count === null) return false;
    const want = Math.max(a, b);
    if (want > 0 && count !== want) return false;
  }
  // すべての丸が線の端になっていること
  for (let x = 0; x < N; x++) if (circ(x) >= 0 && !used[x]) return false;
  return true;
}

export interface WataridoriSolveOptions {
  budget?: number;
}

/**
 * CNF に直して CDCL で解く。
 * - 隣り合うマスの組ごとに、向きつきの辺の変数を2つ置く（線を一方の丸から他方の丸へ向ける）。
 *   丸は入る辺と出る辺を合わせてちょうど1本、丸のないマスは入る辺と出る辺が同じ数（0 本か 1 本ずつ）。
 * - マスごとに2つの数を順序符号で持つ：始点の丸から数えた領域の数 u と、終点の丸まで残りの領域の数 d。
 *   始点で u = 1、領域の境目を越えるたびに u は 1 増え、d は 1 減る。終点で d = 1。
 *   始点の丸の数字 n は d = n で、終点の丸の数字 m は u = m で表す。数字のない丸は制約なし。
 * - 同じ領域に戻る線は、解を読んで見つけたら、その「出てから戻るまで」の辺をすべて使うことを禁じる節を足して解き直す。
 * - 丸のないマスだけの輪は、線と関係しないので無視する。
 */
export function solveWataridori(p: WataridoriInstance, options: WataridoriSolveOptions = {}): WataridoriCertificate | null {
  const { rows, cols, regions, circles } = p;
  const N = rows * cols;
  const reg = (x: number) => regions[Math.floor(x / cols)][x % cols];
  const circ = (x: number) => circles[Math.floor(x / cols)][x % cols];
  const circleCells: number[] = [];
  for (let x = 0; x < N; x++) if (circ(x) >= 0) circleCells.push(x);
  if (circleCells.length % 2 === 1) return null;
  if (circleCells.length === 0) return { paths: [] };
  const regionCount = new Set(regions.flat()).size;
  const wild = circleCells.some((x) => circ(x) === 0);
  const maxNumber = Math.max(...circleCells.map(circ));
  if (maxNumber > regionCount) return null;
  /** 数える上限：数字のない丸があれば領域の数まで、なければ最大の数字まで */
  const T = wild ? regionCount : maxNumber;

  let nv = 0;
  const clauses: number[][] = [];
  // 向きつきの辺：arc[x] = [y, 変数] の並び（x → y）
  const outArcs: [number, number][][] = Array.from({ length: N }, () => []);
  const inArcs: [number, number][][] = Array.from({ length: N }, () => []);
  const edgeVar = new Map<number, number>();
  const ekey = (a: number, b: number) => Math.min(a, b) * N + Math.max(a, b);
  for (let x = 0; x < N; x++)
    for (const y of neighbors(rows, cols, x)) {
      if (y < x) continue;
      const e = ++nv;
      const xy = ++nv;
      const yx = ++nv;
      edgeVar.set(ekey(x, y), e);
      outArcs[x].push([y, xy]);
      inArcs[y].push([x, xy]);
      outArcs[y].push([x, yx]);
      inArcs[x].push([y, yx]);
      clauses.push([-xy, -yx], [-xy, e], [-yx, e], [-e, xy, yx]);
    }
  const atMostOne = (vars: number[]) => {
    for (let i = 0; i < vars.length; i++) for (let j = i + 1; j < vars.length; j++) clauses.push([-vars[i], -vars[j]]);
  };
  for (let x = 0; x < N; x++) {
    const ins = inArcs[x].map(([, v]) => v);
    const outs = outArcs[x].map(([, v]) => v);
    if (circ(x) >= 0) {
      atMostOne([...ins, ...outs]);
      clauses.push([...ins, ...outs]);
    } else {
      atMostOne(ins);
      atMostOne(outs);
      for (const i of ins) clauses.push([-i, ...outs]);
      for (const o of outs) clauses.push([-o, ...ins]);
    }
  }
  // 順序符号：U(x, v) = 「u(x) ≥ v」（v = 2..T）。v = 1 は常に真、v > T は常に偽
  const uBase = new Int32Array(N);
  const dBase = new Int32Array(N);
  for (let x = 0; x < N; x++) {
    uBase[x] = nv + 1;
    nv += Math.max(0, T - 1);
    dBase[x] = nv + 1;
    nv += Math.max(0, T - 1);
  }
  type Lit = number | boolean;
  const ge = (base: Int32Array, x: number, v: number): Lit => (v <= 1 ? true : v > T ? false : base[x] + v - 2);
  /** 節を足す。真のリテラルがあれば足さない、偽のリテラルは落とす */
  const add = (lits: Lit[]) => {
    const out: number[] = [];
    for (const l of lits) {
      if (l === true) return;
      if (l === false) continue;
      out.push(l);
    }
    clauses.push(out);
  };
  const neg = (l: Lit): Lit => (typeof l === 'boolean' ? !l : -l);
  for (let x = 0; x < N; x++)
    for (let v = 2; v < T; v++) {
      add([neg(ge(uBase, x, v + 1)), ge(uBase, x, v)]);
      add([neg(ge(dBase, x, v + 1)), ge(dBase, x, v)]);
    }
  /** o → (a ↔ b) */
  const iffWhen = (o: number, a: Lit, b: Lit) => {
    add([-o, neg(a), b]);
    add([-o, a, neg(b)]);
  };
  /** o → (値 = n) */
  const equalsWhen = (o: number, base: Int32Array, x: number, n: number) => {
    add([-o, ge(base, x, n)]);
    add([-o, neg(ge(base, x, n + 1))]);
  };
  for (let x = 0; x < N; x++)
    for (const [y, o] of outArcs[x]) {
      const same = reg(x) === reg(y);
      for (let v = 1; v <= T; v++) {
        if (same) {
          iffWhen(o, ge(uBase, y, v), ge(uBase, x, v));
          iffWhen(o, ge(dBase, y, v), ge(dBase, x, v));
        } else {
          iffWhen(o, ge(uBase, y, v + 1), ge(uBase, x, v));
          iffWhen(o, ge(dBase, y, v), ge(dBase, x, v + 1));
        }
      }
      if (!same) {
        add([-o, neg(ge(uBase, x, T))]);
        add([-o, ge(dBase, x, 2)]);
      }
      // 始点の丸・終点の丸
      if (circ(x) >= 0) {
        add([-o, neg(ge(uBase, x, 2))]);
        if (circ(x) > 0) equalsWhen(o, dBase, x, circ(x));
      }
      if (circ(y) >= 0) {
        add([-o, neg(ge(dBase, y, 2))]);
        if (circ(y) > 0) equalsWhen(o, uBase, y, circ(y));
      }
    }

  const budget = options.budget ?? 2_000_000;
  for (let round = 0; round < 500; round++) {
    const sol = solveCdcl(nv, clauses, budget);
    if (sol === null) return null;
    const on = (v: number) => sol[v - 1];
    const next = (x: number): number | undefined => outArcs[x].find(([, v]) => on(v))?.[0];
    const paths: number[][] = [];
    let cuts = 0;
    for (const s of circleCells) {
      if (!outArcs[s].some(([, v]) => on(v))) continue;
      const path = [s];
      let x = s;
      for (;;) {
        const y = next(x);
        if (y === undefined) break;
        path.push(y);
        x = y;
        if (circ(y) >= 0) break;
      }
      // 同じ領域に戻っていないか
      const firstAt = new Map<number, number>();
      let bad: [number, number] | null = null;
      for (let i = 0; i < path.length && !bad; i++) {
        const id = reg(path[i]);
        const f = firstAt.get(id);
        if (f === undefined) firstAt.set(id, i);
        else if (reg(path[i - 1]) !== id) {
          // f から最後にこの領域にいたマスまで進み、出て、i で戻った
          let last = i - 1;
          while (reg(path[last]) !== id) last--;
          bad = [last, i];
        }
      }
      if (bad) {
        const lits: number[] = [];
        for (let i = bad[0]; i < bad[1]; i++) lits.push(-(edgeVar.get(ekey(path[i], path[i + 1])) as number));
        clauses.push(lits);
        cuts++;
      }
      paths.push(path);
    }
    if (cuts > 0) continue;
    return { paths };
  }
  throw new TooLargeError('wataridori: too many cuts');
}

/** すべてのマスの参照 */
export function wataridoriRefs(p: WataridoriInstance): ElementRef[] {
  const refs: ElementRef[] = [];
  for (let r = 0; r < p.rows; r++) for (let c = 0; c < p.cols; c++) refs.push({ kind: 'cell', id: wataridoriCellId(r, c) });
  return refs;
}

export const wataridoriProblem: ProblemDef<WataridoriInstance, WataridoriCertificate> = {
  id: 'wataridori',
  name: { ja: 'ワタリドリ', en: 'Wataridori' },
  category: 'puzzle',
  shape: 'grid',
  summary: {
    ja: '丸を2つずつ交わらない線で結び、どの線も丸の数字と同じ数の領域を、一度ずつ通るようにできるか',
    en: 'Can the circles be paired by non-crossing paths so that each path passes through as many regions as its number, entering each at most once?',
  },
  schema: wataridoriSchema,
  verify: verifyWataridori,
  solveSmall: (p, o) => {
    if (p.rows * p.cols > 20_000) throw new TooLargeError('wataridori: board too large');
    return solveWataridori(p, { budget: o?.budget });
  },
  size: (p) => p.rows * p.cols,
  refs: wataridoriRefs,
  stats: (p) => [
    { label: { ja: '盤面', en: 'Board' }, value: `${p.rows}×${p.cols}` },
    { label: { ja: '領域', en: 'Regions' }, value: new Set(p.regions.flat()).size },
    { label: { ja: '丸', en: 'Circles' }, value: p.circles.flat().filter((v) => v >= 0).length },
  ],
};
