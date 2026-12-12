/**
 * 平面3-SAT → ナンバーリンク（埋めない版）の盤面を作る。
 *
 * 変数：「輪」を鎖のように並べる。輪 i は長方形の通路で、左の辺に s、右の辺に t の数字がある。
 * s と t を結ぶ線は、上回り（上の道）か下回り（下の道）のどちらか。
 * 高い輪（行 0〜8）と低い輪（行 4〜12）を交互に、12 列ずつずらして重ねる。隣り合う輪の通路は
 * 上の道どうし・下の道どうしで1マスずつ交わる（交点）。交点の近くは s・t から交点まで1本道なので、
 * 隣り合う輪は同じ道を選べない。だから輪 i が下の道を選ぶのは「x が真」と「i が奇数」の一方だけのとき。
 *
 * 輪ごとに、上の道のまん中（上の口）と下の道のまん中（下の口）に1つずつ節の足をつなげられる。
 * 上の口が空いているのは輪が下の道を選んだとき、下の口が空いているのは上の道を選んだとき。
 *
 * 節：3行の横長の通路（帯）と、帯から変数へ下ろす幅3の足。足の先のまん中のマスに数字があり、
 * その下の3マスは変数の口（通路の一部）。数字の組は2つ：X（帯の端の x と、まん中の足の先 x'）と
 * Y（左の足の先 y と、右の足の先 y'）。帯と足を1つの領域と見ると、まわりに x, y', x', y の順に並ぶので、
 * 口を使わなければ X と Y は交わってしまう。口が空いていれば、線はその口（足の先の数字の外側）を回れる。
 * どれか1つの口が空いていれば2本とも引ける。
 *
 * 通路と数字のマスに接するほかのマスは、隣り合う同じ数字の組（壁）で埋める。
 */
import { planarLayout, type Side } from '../../problems/planar-3sat/layout';
import { normalizeClause } from '../planar-3sat-to-nurikabe/layout';
import type { NumberlinkInstance } from '../../problems/numberlink';

export const PITCH = 12;
export const LINK_W = 16;
const VAR_GAP = 8;
const S_ROW = 6;
const PEAK: [number, number] = [0, 8];
const VALLEY: [number, number] = [4, 12];

type Cell = [number, number];

export interface LinkPlan {
  v: number;
  i: number;
  /** s から t までのマス（上回り・下回り） */
  upper: Cell[];
  lower: Cell[];
}

export interface ClausePlan {
  j: number;
  up: boolean;
  x: Cell;
  xp: Cell;
  y: Cell;
  yp: Cell;
  /** 足の位置（0: y、1: x'、2: y'）→ リテラル */
  legs: { pos: number; lit: number }[];
  /** 口 pos を使うときの X と Y の線 */
  routes: Map<number, { X: Cell[]; Y: Cell[] }>;
  cells: Cell[];
}

export interface Plan {
  links: LinkPlan[];
  clauses: ClausePlan[];
}

const line = (a: Cell, b: Cell): Cell[] => {
  const out: Cell[] = [];
  const dr = Math.sign(b[0] - a[0]);
  const dc = Math.sign(b[1] - a[1]);
  if (dr !== 0 && dc !== 0) throw new Error('line: not straight');
  let r = a[0];
  let c = a[1];
  out.push([r, c]);
  while (r !== b[0] || c !== b[1]) {
    r += dr;
    c += dc;
    out.push([r, c]);
  }
  return out;
};
/** 折れ線（角のマスを順に） */
const poly = (...pts: Cell[]): Cell[] => {
  const out: Cell[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) out.push(...line(pts[i - 1], pts[i]).slice(1));
  return out;
};

/** 足の列：上の節なら上の口、下の節なら下の口 */
export function planLayout(numVars: number, clauses: readonly number[][], sides: readonly Side[]): Plan {
  const lits = clauses.map(normalizeClause);
  const pl = planarLayout(clauses, sides);
  const links: LinkPlan[] = [];
  /** `${j}:${v}` → 口のマス（足の先の行の、まん中の列）と、口の通路の行 */
  const slot = new Map<string, { row: number; col: number }>();
  let base = 0;
  for (let v = 1; v <= numVars; v++) {
    const want = (side: 'above' | 'below') =>
      (pl[side].legs.get(v) ?? [])
        .filter((j) => lits[j] !== null)
        .map((j) => {
          const lit = (lits[j] as number[]).find((l) => Math.abs(l) === v) as number;
          // 上の口は輪が下の道のとき空く：輪 i が下 ⇔ x xor (i が奇数)
          const parity = side === 'above' ? (lit > 0 ? 0 : 1) : lit > 0 ? 1 : 0;
          return { j, parity };
        });
    const A = want('above');
    const Bl = want('below');
    if (A.length + Bl.length === 0) continue;
    let ia = 0;
    let ib = 0;
    let i = 0;
    for (; ia < A.length || ib < Bl.length; i++) {
      const L = base + PITCH * i;
      const [rt, rb] = i % 2 === 0 ? PEAK : VALLEY;
      if (ia < A.length && A[ia].parity === i % 2) slot.set(`${A[ia++].j}:${v}`, { row: rt - 1, col: L + 8 });
      if (ib < Bl.length && Bl[ib].parity === i % 2) slot.set(`${Bl[ib++].j}:${v}`, { row: rb + 1, col: L + 8 });
      const R = L + LINK_W;
      const s: Cell = [S_ROW, L];
      const t: Cell = [S_ROW, R];
      links.push({ v, i, upper: poly(s, [rt, L], [rt, R], t), lower: poly(s, [rb, L], [rb, R], t) });
    }
    base += PITCH * (i - 1) + LINK_W + VAR_GAP;
  }

  const out: ClausePlan[] = [];
  clauses.forEach((_, j) => {
    const lj = lits[j];
    if (lj === null) return;
    const up = sides[j] === 'above';
    const d = (up ? pl.above : pl.below).depth[j];
    const toward = up ? 1 : -1;
    const B2 = up ? -3 - 5 * (d - 1) : 15 + 5 * (d - 1);
    const B1 = B2 - toward;
    const B0 = B2 - 2 * toward;
    const pos = lj.length === 3 ? [0, 1, 2] : lj.length === 2 ? [0, 2] : [0];
    const legs = lj.map((lit, k) => ({ pos: pos[k], lit, ...(slot.get(`${j}:${Math.abs(lit)}`) as { row: number; col: number }) }));
    const legAt = (p: number) => legs.find((l) => l.pos === p);
    const c1 = legs[0].col;
    const c3 = legAt(2)?.col ?? c1 + 6;
    const c2 = legAt(1)?.col ?? Math.round((c1 + c3) / 2);
    const cL = c1 - 2;
    const cR = c3 + 1;
    const end = (p: number, c: number): Cell => {
      const l = legAt(p);
      return l ? [l.row, c] : [B2, c];
    };
    const x: Cell = [B0, cL];
    const y = end(0, c1);
    const xp = end(1, c2);
    const yp = end(2, c3);
    const cells: Cell[] = [];
    for (let r = Math.min(B0, B2); r <= Math.max(B0, B2); r++) for (let c = cL; c <= cR; c++) cells.push([r, c]);
    for (const l of legs) {
      for (const r of line([B2 + toward, 0], [l.row, 0]).map((q) => q[0]))
        for (let c = l.col - 1; c <= l.col + 1; c++) cells.push([r, c]);
    }
    const tail = (p: number, c: number): Cell[] => (legAt(p) ? [[(legAt(p) as { row: number }).row, c]] : []);
    /** 口 p を回る：足の先の行 → 口の通路 → 反対側の足の列。from の列から to の列へ */
    const around = (p: number, fromC: number, toC: number): Cell[] => {
      const r = (legAt(p) as { row: number }).row;
      return [[B2, fromC], ...poly([r, fromC], [r + toward, fromC], [r + toward, toC], [r, toC]), [B2, toC]];
    };
    const routes = new Map<number, { X: Cell[]; Y: Cell[] }>();
    const fill = (pts: Cell[]): Cell[] => poly(...pts);
    if (legAt(0)) {
      routes.set(0, {
        X: fill([x, [B2, cL], ...around(0, c1 - 1, c1 + 1), [B2, c2], ...tail(1, c2)]),
        Y: fill([y, [B1, c1], [B1, c3], [B2, c3], ...tail(2, c3)]),
      });
    }
    if (legAt(1)) {
      routes.set(1, {
        X: fill([x, [B0, c2], [B2, c2], ...tail(1, c2)]),
        Y: fill([y, [B2, c1], ...around(1, c2 - 1, c2 + 1), [B2, c3], ...tail(2, c3)]),
      });
    }
    if (legAt(2)) {
      routes.set(2, {
        X: fill([x, [B0, c3 + 1], ...around(2, c3 + 1, c3 - 1), [B2, c2], ...tail(1, c2)]),
        Y: fill([y, [B1, c1], [B1, c3], [B2, c3], ...tail(2, c3)]),
      });
    }
    out.push({ j, up, x, xp, y, yp, legs: legs.map((l) => ({ pos: l.pos, lit: l.lit })), routes, cells });
  });
  return { links, clauses: out };
}

export interface NoncoveringBoard {
  instance: NumberlinkInstance;
  /** マス → 'var:3' / 'clause:0' / 'wall' */
  owner: Map<number, string>;
  /** 輪の数字・上回り・下回り（マス番号） */
  links: { v: number; i: number; label: number; upper: number[]; lower: number[] }[];
  clauses: { j: number; X: number; Y: number; legs: { pos: number; lit: number }[]; routes: Map<number, { X: number[]; Y: number[] }> }[];
  /** 壁の組の数字の範囲 */
  wallLabels: [number, number];
}

export function buildNoncoveringBoard(numVars: number, clauses: readonly number[][], sides: readonly Side[]): NoncoveringBoard {
  const plan = planLayout(numVars, clauses, sides);
  const corridor = new Map<string, string>();
  const ends: { a: Cell; b: Cell; tag: string }[] = [];
  const k = (c: Cell) => `${c[0]},${c[1]}`;
  for (const l of plan.links) {
    for (const c of [...l.upper.slice(1, -1), ...l.lower.slice(1, -1)]) corridor.set(k(c), `var:${l.v}`);
    ends.push({ a: l.upper[0], b: l.upper[l.upper.length - 1], tag: `var:${l.v}` });
  }
  for (const c of plan.clauses) {
    for (const q of c.cells) corridor.set(k(q), `clause:${c.j}`);
    ends.push({ a: c.x, b: c.xp, tag: `clause:${c.j}` }, { a: c.y, b: c.yp, tag: `clause:${c.j}` });
  }
  const endTag = new Map<string, string>();
  for (const e of ends) {
    for (const q of [e.a, e.b]) {
      corridor.delete(k(q));
      if (endTag.has(k(q))) throw new Error(`numberlink layout: two numbers at ${k(q)}`);
      endTag.set(k(q), e.tag);
    }
  }
  const all = [...corridor.keys(), ...endTag.keys()].map((s) => s.split(',').map(Number) as Cell);
  if (all.length === 0) return { instance: { rows: 1, cols: 1, cells: [[0]] }, owner: new Map(), links: [], clauses: [], wallLabels: [1, 0] };
  const r0 = Math.min(...all.map((c) => c[0])) - 1;
  const c0 = Math.min(...all.map((c) => c[1])) - 1;
  const rows = Math.max(...all.map((c) => c[0])) - r0 + 2;
  const cols = Math.max(...all.map((c) => c[1])) - c0 + 2;
  const idx = (c: Cell) => (c[0] - r0) * cols + (c[1] - c0);
  const N = rows * cols;
  // 0: 外、1: 通路、2: 数字、3: 壁、4: 空けておく行き止まり
  const kind = new Uint8Array(N);
  const owner = new Map<number, string>();
  for (const [s, tag] of corridor) {
    const x = idx(s.split(',').map(Number) as Cell);
    kind[x] = 1;
    owner.set(x, tag);
  }
  for (const [s, tag] of endTag) {
    const x = idx(s.split(',').map(Number) as Cell);
    kind[x] = 2;
    owner.set(x, tag);
  }
  const nbs = (x: number): number[] => {
    const r = Math.floor(x / cols);
    const c = x % cols;
    const o: number[] = [];
    if (r > 0) o.push(x - cols);
    if (r < rows - 1) o.push(x + cols);
    if (c > 0) o.push(x - 1);
    if (c < cols - 1) o.push(x + 1);
    return o;
  };
  for (let x = 0; x < N; x++) if (kind[x] === 1 || kind[x] === 2) for (const y of nbs(x)) if (kind[y] === 0) kind[y] = 3;
  // 壁のマスをすべて、隣のマス（壁か外）と組にする（増加道）
  const mate = new Int32Array(N).fill(-1);
  const pairable = (x: number) => kind[x] === 0 || kind[x] === 3;
  for (let s = 0; s < N; s++) {
    if (kind[s] !== 3 || mate[s] >= 0) continue;
    // s から交互道で、組になっていない（壁か外の）マスを探す
    const prev = new Map<number, number>([[s, -1]]);
    const queue = [s];
    let found = -1;
    while (queue.length && found < 0) {
      const u = queue.shift() as number;
      for (const w of nbs(u)) {
        if (!pairable(w) || prev.has(w) || w === s) continue;
        prev.set(w, u);
        if (mate[w] < 0) {
          found = w;
          break;
        }
        const m = mate[w];
        if (kind[m] === 0) {
          // 外のマスとの組をほどいて、w を s 側の道に使う
          mate[m] = -1;
          mate[w] = -1;
          found = w;
          break;
        }
        if (!prev.has(m)) {
          prev.set(m, w);
          queue.push(m);
        }
      }
    }
    if (found < 0) {
      // 壁のかたまりのマスが奇数個で組にできない：通路に1マスだけ接する壁を1つ空きマスに戻す（行き止まりなので害がない）
      const seen = new Set<number>([s]);
      const st = [s];
      let pick = -1;
      for (let qi = 0; qi < st.length && pick < 0; qi++) {
        const u = st[qi];
        const ns = nbs(u);
        if (
          kind[u] === 3 &&
          ns.filter((w) => kind[w] === 1 || kind[w] === 2).length === 1 &&
          ns.every((w) => kind[w] !== 4)
        )
          pick = u;
        for (const w of ns)
          if (pairable(w) && !seen.has(w)) {
            seen.add(w);
            st.push(w);
          }
      }
      if (pick < 0) throw new Error('numberlink layout: a wall cell cannot be paired');
      if (mate[pick] >= 0) mate[mate[pick]] = -1;
      mate[pick] = -1;
      kind[pick] = 4;
      s = -1;
      continue;
    }
    let w = found;
    while (w >= 0) {
      const u = prev.get(w) as number;
      const next = u === s ? -1 : (prev.get(u) as number);
      mate[w] = u;
      mate[u] = w;
      w = next;
    }
  }
  // 組にならなかった空きマスのかたまりは、通路（と数字）に1マスまででしか接しないこと（行き止まり）
  {
    const seen = new Uint8Array(N);
    for (let s = 0; s < N; s++) {
      if (seen[s] || !((kind[s] === 0 || kind[s] === 4) && mate[s] < 0)) continue;
      const touch = new Set<number>();
      const st = [s];
      seen[s] = 1;
      while (st.length) {
        const u = st.pop() as number;
        for (const w of nbs(u)) {
          if (kind[w] === 1 || kind[w] === 2) touch.add(w);
          else if ((kind[w] === 0 || kind[w] === 4) && mate[w] < 0 && !seen[w]) {
            seen[w] = 1;
            st.push(w);
          }
        }
      }
      if (touch.size > 1) throw new Error('numberlink layout: a free pocket touches two route cells');
    }
  }
  const cells = Array.from({ length: rows }, () => new Array<number>(cols).fill(0));
  let label = 0;
  const put = (x: number, v: number) => {
    cells[Math.floor(x / cols)][x % cols] = v;
  };
  const links = plan.links.map((l) => {
    const lab = ++label;
    put(idx(l.upper[0]), lab);
    put(idx(l.upper[l.upper.length - 1]), lab);
    return { v: l.v, i: l.i, label: lab, upper: l.upper.map(idx), lower: l.lower.map(idx) };
  });
  const cls = plan.clauses.map((c) => {
    const X = ++label;
    const Y = ++label;
    put(idx(c.x), X);
    put(idx(c.xp), X);
    put(idx(c.y), Y);
    put(idx(c.yp), Y);
    const routes = new Map<number, { X: number[]; Y: number[] }>();
    for (const [p, r] of c.routes) routes.set(p, { X: r.X.map(idx), Y: r.Y.map(idx) });
    return { j: c.j, X, Y, legs: c.legs, routes };
  });
  const firstWall = label + 1;
  for (let x = 0; x < N; x++) {
    if (mate[x] > x) {
      const lab = ++label;
      put(x, lab);
      put(mate[x], lab);
      owner.set(x, 'wall');
      owner.set(mate[x], 'wall');
    }
  }
  return { instance: { rows, cols, cells }, owner, links, clauses: cls, wallLabels: [firstWall, label] };
}
