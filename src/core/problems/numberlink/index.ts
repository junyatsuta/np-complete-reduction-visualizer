import { z } from 'zod';
import type { ElementRef, ProblemDef } from '../../types';
import { TooLargeError } from '../../errors';
import { solveCdcl } from '../../shared/cdcl';

/**
 * ナンバーリンク（すべてのマスを埋める版。Flow Free と同じルール、Adcock ほか 2015 の Zig-Zag Numberlink）。
 * 盤面のいくつかのマスに数字があり、同じ数字はちょうど2つずつある。同じ数字どうしを、上下左右に進む線で結ぶ。
 * 線どうしは交わらず（同じマスを通らず）、すべてのマスがどれかの線に通られること。
 */
export interface NumberlinkInstance {
  rows: number;
  cols: number;
  /** 行ごとの数の並び。0 は空きマス、k > 0 は数字 k のマス。数字は 1〜K がちょうど2つずつ */
  cells: number[][];
}
/** 数字 k を結ぶ線のマスの並び（マスは r·cols + c）。paths[k − 1] は数字 k の一方のマスからもう一方のマスまで */
export interface NumberlinkCertificate {
  paths: number[][];
}

export const MAX_NUMBERLINK_SIDE = 600;

export const numberlinkSchema = z
  .object({
    rows: z.number().int().min(1).max(MAX_NUMBERLINK_SIDE),
    cols: z.number().int().min(1).max(MAX_NUMBERLINK_SIDE),
    cells: z.array(z.array(z.number().int().min(0))),
  })
  .superRefine((p, ctx) => {
    if (p.cells.length !== p.rows || p.cells.some((row) => row.length !== p.cols)) {
      ctx.addIssue({ code: 'custom', message: 'cells do not match rows × cols' });
      return;
    }
    const count = new Map<number, number>();
    for (const row of p.cells) for (const v of row) if (v > 0) count.set(v, (count.get(v) ?? 0) + 1);
    for (let k = 1; k <= count.size; k++)
      if (count.get(k) !== 2) {
        ctx.addIssue({ code: 'custom', message: 'each number 1..K must appear exactly twice' });
        return;
      }
  }) as z.ZodType<NumberlinkInstance>;

/** マスのID：'r3c5'（1 始まり） */
export const numberlinkCellId = (r: number, c: number): string => `r${r + 1}c${c + 1}`;

/** 数字の個数 K と、数字 k → 2つのマス */
export function numberlinkTerminals(p: NumberlinkInstance): number[][] {
  const out: number[][] = [];
  p.cells.forEach((row, r) =>
    row.forEach((v, c) => {
      if (v > 0) (out[v - 1] ??= []).push(r * p.cols + c);
    }),
  );
  return out;
}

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
const adjacent = (cols: number, a: number, b: number) =>
  (Math.abs(a - b) === 1 && Math.floor(a / cols) === Math.floor(b / cols)) || Math.abs(a - b) === cols;

/** cover = false なら、すべてのマスを埋めなくてよい（埋めない版） */
export function verifyNumberlink(p: NumberlinkInstance, cert: NumberlinkCertificate, cover = true): boolean {
  const { rows, cols, cells } = p;
  const terms = numberlinkTerminals(p);
  if (!cert || !Array.isArray(cert.paths) || cert.paths.length !== terms.length) return false;
  const used = new Uint8Array(rows * cols);
  for (let k = 0; k < terms.length; k++) {
    const path = cert.paths[k];
    if (!Array.isArray(path) || path.length < 2) return false;
    const [a, b] = terms[k];
    const s = path[0];
    const t = path[path.length - 1];
    if (!((s === a && t === b) || (s === b && t === a))) return false;
    for (let i = 0; i < path.length; i++) {
      const x = path[i];
      if (!Number.isInteger(x) || x < 0 || x >= rows * cols || used[x]) return false;
      used[x] = 1;
      const v = cells[Math.floor(x / cols)][x % cols];
      if (i > 0 && i < path.length - 1 && v !== 0) return false;
      if (i > 0 && !adjacent(cols, path[i - 1], x)) return false;
    }
  }
  return !cover || used.every((u) => u === 1);
}

export interface NumberlinkSolveOptions {
  budget?: number;
  /** マス → そのマスを通る（on = true）・通らない（false）線の数字 */
  require?: readonly { cell: number; label: number; on: boolean }[];
  /**
   * false なら埋めない版として解く。空きマスは線が通らなくてよい。
   * 隣り合う2つの数字は、まっすぐ結ぶ解に直しても他の線の邪魔にならないので、いつもまっすぐ結ぶ（壁）。
   */
  cover?: boolean;
}

/**
 * CNF に直して CDCL で解く。
 * - 隣り合う2つの数字で、一方のマスの隣に空きマスがないもの（壁）は、そのまま結ぶ。
 * - 隣り合う2つの数字で、それぞれの隣の空きマスが1つずつで、その2マスが隣り合い、しかもその2マスを結ぶ別の道がないもの
 *   （詰め物）は、「そのまま結ぶ」か「2マスを回って結ぶ」かの2通りだけなので、変数1つで表す。
 * - 残りの数字は、マスどうしの辺の変数と、マスごとの数字の番号（2進数）で表す。
 *   空きマスは辺がちょうど2本（詰め物に通られるときは 0 本）、数字のマスはちょうど1本。辺の両端は同じ番号。
 * - 数字につながらない輪ができたら、その輪を禁じる節を足して解き直す。
 */
export function solveNumberlink(p: NumberlinkInstance, options: NumberlinkSolveOptions = {}): NumberlinkCertificate | null {
  const { rows, cols, cells } = p;
  const fill = options.cover ?? true;
  const N = rows * cols;
  const val = (x: number) => cells[Math.floor(x / cols)][x % cols];
  const terms = numberlinkTerminals(p);
  const K = terms.length;
  const isFree = (x: number) => val(x) === 0;
  const freeNb = (x: number) => neighbors(rows, cols, x).filter(isFree);

  // 空きマスどうしの辺で、(a, b) を使わずに a から b へ行けるか
  const otherRoute = (a: number, b: number): boolean => {
    const seen = new Set<number>([a]);
    const stack = [a];
    while (stack.length) {
      const x = stack.pop() as number;
      for (const y of freeNb(x)) {
        if (x === a && y === b) continue;
        if (y === b) return true;
        if (!seen.has(y)) {
          seen.add(y);
          stack.push(y);
        }
      }
    }
    return false;
  };

  type Kind = { type: 'rigid' } | { type: 'filler'; u: number; cover: [number, number] } | { type: 'general'; code: number };
  const kind: Kind[] = [];
  let nv = 0;
  const generalLabels: number[] = [];
  for (let k = 0; k < K; k++) {
    const [a, b] = terms[k];
    if (adjacent(cols, a, b)) {
      const fa = freeNb(a);
      const fb = freeNb(b);
      if (!fill || fa.length === 0 || fb.length === 0) {
        kind.push({ type: 'rigid' });
        continue;
      }
      if (fa.length === 1 && fb.length === 1 && fa[0] !== fb[0] && adjacent(cols, fa[0], fb[0]) && !otherRoute(fa[0], fb[0])) {
        kind.push({ type: 'filler', u: ++nv, cover: [fa[0], fb[0]] });
        continue;
      }
    }
    kind.push({ type: 'general', code: generalLabels.length });
    generalLabels.push(k + 1);
  }
  const G = generalLabels.length;
  const B = Math.max(1, Math.ceil(Math.log2(Math.max(2, G))));

  // 辺：空きマスか「一般の」数字のマスどうし
  const active = (x: number) => isFree(x) || kind[val(x) - 1].type === 'general';
  const edgeVar = new Map<number, number>(); // key = min·N + max
  const edgesOf: number[][] = Array.from({ length: N }, () => []);
  const ekey = (a: number, b: number) => Math.min(a, b) * N + Math.max(a, b);
  for (let x = 0; x < N; x++) {
    if (!active(x)) continue;
    for (const y of neighbors(rows, cols, x)) {
      if (y < x || !active(y)) continue;
      const vx = val(x);
      const vy = val(y);
      if (vx > 0 && vy > 0 && vx !== vy) continue;
      const e = ++nv;
      edgeVar.set(ekey(x, y), e);
      edgesOf[x].push(e);
      edgesOf[y].push(e);
    }
  }
  // 空きマスの番号のビット
  const bitBase = new Int32Array(N).fill(-1);
  for (let x = 0; x < N; x++)
    if (isFree(x)) {
      bitBase[x] = nv + 1;
      nv += B;
    }
  const cover: number[][] = Array.from({ length: N }, () => []);
  for (const kd of kind) if (kd.type === 'filler') for (const c of kd.cover) cover[c].push(kd.u);

  const clauses: number[][] = [];
  const exactly = (vars: number[], k: number, escape: number[] = []) => {
    for (let mask = 0; mask < 1 << vars.length; mask++) {
      let bits = 0;
      for (let i = 0; i < vars.length; i++) if (mask & (1 << i)) bits++;
      if (bits === k) continue;
      clauses.push([...escape, ...vars.map((v, i) => (mask & (1 << i) ? -v : v))]);
    }
  };
  for (let x = 0; x < N; x++) {
    if (isFree(x)) {
      const us = cover[x];
      for (let i = 0; i < us.length; i++) for (let j = i + 1; j < us.length; j++) clauses.push([-us[i], -us[j]]);
      for (const u of us) for (const e of edgesOf[x]) clauses.push([-u, -e]);
      if (fill) exactly(edgesOf[x], 2, us);
      else {
        // 0 本か 2 本
        const es = edgesOf[x];
        for (let mask = 1; mask < 1 << es.length; mask++) {
          let bits = 0;
          for (let i = 0; i < es.length; i++) if (mask & (1 << i)) bits++;
          if (bits === 2) continue;
          // mask の辺がちょうど選ばれる組み合わせを禁じるのではなく、「mask の辺がすべて選ばれる」を禁じる（3 本以上）か、
          // 1 本だけ：その辺が選ばれ、ほかが選ばれない
          if (bits >= 3) clauses.push(es.filter((_, i) => mask & (1 << i)).map((e) => -e));
          else clauses.push([...es.map((e, i) => (mask & (1 << i) ? -e : e))]);
        }
      }
    } else if (active(x)) exactly(edgesOf[x], 1);
  }
  // 辺の両端は同じ番号
  const bitLit = (x: number, i: number): number | boolean => {
    if (isFree(x)) return bitBase[x] + i;
    const code = (kind[val(x) - 1] as { code: number }).code;
    return ((code >> i) & 1) === 1;
  };
  for (const [key, e] of edgeVar) {
    const x = Math.floor(key / N);
    const y = key % N;
    if (!isFree(x) && !isFree(y)) continue;
    for (let i = 0; i < B; i++) {
      const bx = bitLit(x, i);
      const by = bitLit(y, i);
      if (typeof bx === 'boolean' && typeof by === 'number') clauses.push([-e, bx ? by : -by]);
      else if (typeof by === 'boolean' && typeof bx === 'number') clauses.push([-e, by ? bx : -bx]);
      else if (typeof bx === 'number' && typeof by === 'number') clauses.push([-e, -bx, by], [-e, bx, -by]);
    }
  }
  for (const req of options.require ?? []) {
    const kd = kind[req.label - 1];
    const x = req.cell;
    const v = val(x);
    if (v > 0) {
      if ((v === req.label) !== req.on) return null;
      continue;
    }
    if (kd.type === 'rigid') {
      if (req.on) return null;
    } else if (kd.type === 'filler') {
      if (kd.cover.includes(x)) clauses.push([req.on ? kd.u : -kd.u]);
      else if (req.on) return null;
    } else {
      const lits = Array.from({ length: B }, (_, i) => (((kd.code >> i) & 1) === 1 ? bitBase[x] + i : -(bitBase[x] + i)));
      if (req.on) {
        for (const l of lits) clauses.push([l]);
        for (const u of cover[x]) clauses.push([-u]);
      } else clauses.push([...lits.map((l) => -l), ...cover[x]]);
    }
  }

  const budget = options.budget ?? 200_000;
  for (let round = 0; round < 200; round++) {
    const sol = solveCdcl(nv, clauses, budget);
    if (sol === null) return null;
    const on = (v: number) => sol[v - 1];
    // 選んだ辺でつながる成分のうち、数字を含まないもの（輪）を禁じる
    const adj: number[][] = Array.from({ length: N }, () => []);
    for (const [key, e] of edgeVar)
      if (on(e)) {
        const x = Math.floor(key / N);
        const y = key % N;
        adj[x].push(y);
        adj[y].push(x);
      }
    const seen = new Uint8Array(N);
    let cycles = 0;
    for (let s = 0; s < N; s++) {
      if (seen[s] || adj[s].length === 0) continue;
      const comp: number[] = [];
      const stack = [s];
      seen[s] = 1;
      while (stack.length) {
        const x = stack.pop() as number;
        comp.push(x);
        for (const y of adj[x])
          if (!seen[y]) {
            seen[y] = 1;
            stack.push(y);
          }
      }
      if (fill && comp.every(isFree)) {
        cycles++;
        const lits: number[] = [];
        for (const x of comp) for (const y of adj[x]) if (x < y) lits.push(-(edgeVar.get(ekey(x, y)) as number));
        clauses.push(lits);
      }
    }
    if (cycles > 0) continue;
    // 線をたどる
    const paths: number[][] = [];
    for (let k = 0; k < K; k++) {
      const [a, b] = terms[k];
      const kd = kind[k];
      if (kd.type === 'rigid') paths.push([a, b]);
      else if (kd.type === 'filler') {
        if (on(kd.u)) {
          const [ca, cb] = adjacent(cols, a, kd.cover[0]) ? kd.cover : [kd.cover[1], kd.cover[0]];
          paths.push([a, ca, cb, b]);
        } else paths.push([a, b]);
      } else {
        const path = [a];
        let prev = -1;
        let x = a;
        while (x !== b) {
          const next = adj[x].find((y) => y !== prev);
          if (next === undefined) return null;
          prev = x;
          x = next;
          path.push(x);
        }
        paths.push(path);
      }
    }
    return { paths };
  }
  throw new TooLargeError('numberlink: too many cycle cuts');
}

/** すべてのマスの参照 */
export function numberlinkRefs(p: NumberlinkInstance): ElementRef[] {
  const refs: ElementRef[] = [];
  for (let r = 0; r < p.rows; r++) for (let c = 0; c < p.cols; c++) refs.push({ kind: 'cell', id: numberlinkCellId(r, c) });
  return refs;
}

export const numberlinkProblem: ProblemDef<NumberlinkInstance, NumberlinkCertificate> = {
  id: 'numberlink',
  name: { ja: 'ナンバーリンク', en: 'Numberlink' },
  category: 'puzzle',
  shape: 'grid',
  summary: {
    ja: '同じ数字どうしを、交わらない線で結び、すべてのマスを線で埋められるか',
    en: 'Can every pair of equal numbers be joined by non-crossing paths that together fill every cell?',
  },
  schema: numberlinkSchema,
  verify: verifyNumberlink,
  solveSmall: (p, o) => {
    if (p.rows * p.cols > 400_000) throw new TooLargeError('numberlink: board too large');
    return solveNumberlink(p, { budget: o?.budget });
  },
  size: (p) => p.rows * p.cols,
  refs: numberlinkRefs,
  stats: (p) => [
    { label: { ja: '盤面', en: 'Board' }, value: `${p.rows}×${p.cols}` },
    { label: { ja: '数字の組', en: 'Pairs' }, value: numberlinkTerminals(p).length },
  ],
};
