/**
 * 混合グラフの直交描画 → カックロの盤面（論文の定理15の部品を、このサイトで決めた並べ方で置く）。
 *
 * 描画の座標 (x, y) は、盤面では45度傾けて置く：x が1増えると右下へ、y が1増えると左下へ進む。
 * そのため、描画の横の線は盤面の斜めの線（c − r が一定）に、縦の線は逆向きの斜めの線（r + c が一定）になる。
 * 部品の端子から出る線は、どれもこの2種類の斜めの線に沿う（pieces.ts）。
 *
 * 頂点の決まり（論文の部品の形から）：次数3で、3つの辺のうち2つは一直線（腕）、残りの1つ（茎）は向きのある辺。
 * 向きのない辺は、まっすぐな線でしか結ばない（偶奇を変える部品がないため）。両端の腕が同じ斜めの線に乗るよう、頂点の位置をずらす。
 */
import { KakuroBoard } from './board';
import {
  DIR_PARITY,
  DIR_TURN,
  RED_IN,
  RED_OUT,
  STEP,
  SYMS,
  YELLOW_IN,
  YELLOW_OUT,
  dirStraight,
  place,
  swapSums,
  undStraight,
  type Piece,
  type Terminal,
} from './pieces';

export type Port = '+x' | '-x' | '+y' | '-y';
export interface DVertex {
  id: string;
  x: number;
  y: number;
  /** 赤（二部グラフの V1）か黄（V2）か */
  red: boolean;
}
export interface DEdge {
  id: string;
  a: string;
  b: string;
  /** 向きのある辺（a → b）か */
  directed: boolean;
  /** a から b への折れ線（曲がる点だけ。両端を含む） */
  path: [number, number][];
}
export interface Drawing {
  vertices: DVertex[];
  edges: DEdge[];
}

/** 盤面での、端子から外へ出る向き */
const OUT: Record<Port, [number, number]> = { '+x': [1, 1], '-x': [-1, -1], '+y': [1, -1], '-y': [-1, 1] };
const AXIS: Record<Port, 'x' | 'y'> = { '+x': 'x', '-x': 'x', '+y': 'y', '-y': 'y' };

const outward = (t: Terminal): [number, number] => [STEP[t.e][0] - STEP[t.i][0], STEP[t.e][1] - STEP[t.i][1]];
const same = (a: readonly number[], b: readonly number[]) => a[0] === b[0] && a[1] === b[1];
/** 端子の乗る線：x の線なら c − r、y の線なら r + c */
const lineOf = (t: { r: number; c: number }, axis: 'x' | 'y'): number => (axis === 'x' ? t.c - t.r : t.r + t.c);
/** 進む向き v に沿った位置 */
const along = (t: { r: number; c: number }, v: readonly number[]): number => t.r * v[0] + t.c * v[1];

function portOf(from: readonly number[], to: readonly number[]): Port {
  if (from[1] === to[1]) return to[0] > from[0] ? '+x' : '-x';
  if (from[0] === to[0]) return to[1] > from[1] ? '+y' : '-y';
  throw new Error(`kakuro drawing: diagonal segment ${from} → ${to}`);
}

/** 向きを保つ4つの対称（恒等・180度回転・左右反転・上下反転）。頂点の部品は端子の縦横の種類を変えずに使う */
const KLEIN = [SYMS[0], SYMS[2], SYMS[4], SYMS[5]];

/** 端子 end に、部品 p のどちらかの端子をつなぐ置き方を全部 */
function attachments(p: Piece, end: Terminal): { placed: Piece; other: Terminal }[] {
  const out: { placed: Piece; other: Terminal }[] = [];
  for (const s of SYMS) {
    const z = place(p, s, 0, 0);
    z.terms.forEach((t, ti) => {
      if (t.i !== end.e || t.e !== end.i) return;
      const placed = place(p, s, end.r - t.r, end.c - t.c);
      out.push({ placed, other: placed.terms[1 - ti] });
    });
  }
  return out;
}

const termKey = (t: Terminal) => `${t.r},${t.c},${t.i},${t.e}`;

/**
 * 向きのある辺の道を、部品（まっすぐ・偶奇・曲がり角）の列で作る。
 * 区間ごとに「偶奇の部品を 0〜2 個、まっすぐな部品、曲がり角」を選び、次の区間の線が描画の線の近く
 * （最後の区間は、偶奇の部品で直せる範囲）になるものを、近い順に深さ優先で探す。
 */
function routeDirected(
  ta: Terminal,
  tb: Terminal,
  pts: [number, number][],
  s: number,
  Q: number,
  sigma: (x: number) => number,
  delta: (y: number) => number,
): Piece[] | null {
  const swap: Record<number, number> = s === 3 ? {} : { 3: 4, 4: 3 };
  const turn = swapSums(DIR_TURN, swap);
  const parity = swapSums(DIR_PARITY, swap);
  const segs: Port[] = [];
  for (let j = 0; j + 1 < pts.length; j++) segs.push(portOf(pts[j], pts[j + 1]));
  const tol = Math.max(1, Q - 3);
  const seen = new Set<string>();

  const finish = (end: Terminal, dir: Port): Piece[] | null => {
    const v = OUT[dir];
    const axis = AXIS[dir];
    const out: Piece[] = [];
    let diff = lineOf(tb, axis) - lineOf(end, axis);
    while (diff !== 0) {
      const want = Math.sign(diff);
      const o = attachments(parity, end).find((x) => same(outward(x.other), v) && lineOf(x.other, axis) - lineOf(end, axis) === want);
      if (!o) return null;
      out.push(o.placed);
      end = o.other;
      diff -= want;
    }
    const steps = (along(tb, v) - along(end, v)) / 2;
    if (steps < 0 || !Number.isInteger(steps)) return null;
    if (steps > 0) {
      const o = attachments(dirStraight(steps, s), end).find((x) => same(outward(x.other), v));
      if (!o) return null;
      out.push(o.placed);
      end = o.other;
    }
    if (end.r !== tb.r || end.c !== tb.c || end.i !== tb.e || end.e !== tb.i) return null;
    return out;
  };

  const go = (j: number, end: Terminal): Piece[] | null => {
    const dir = segs[j];
    if (j === segs.length - 1) return finish(end, dir);
    const key = `${j}|${termKey(end)}`;
    if (seen.has(key)) return null;
    seen.add(key);
    const v = OUT[dir];
    const axis = AXIS[dir];
    const next = segs[j + 1];
    const nAxis = AXIS[next];
    const nv = OUT[next];
    const lastNext = j + 1 === segs.length - 1;
    const corner = pts[j + 1];
    const goal = lastNext ? lineOf(tb, nAxis) : nAxis === 'x' ? delta(corner[1]) : sigma(corner[0]);
    const window = lastNext ? 2 : tol;
    const here = lineOf(end, axis);
    const options: { cur: Terminal; pre: Piece[]; t: { placed: Piece; other: Terminal }; k: number; dist: number }[] = [];
    const visit = (cur: Terminal, pre: Piece[], depth: number) => {
      for (const t0 of attachments(turn, cur).filter((x) => same(outward(x.other), nv))) {
        const L0 = lineOf(t0.other, nAxis);
        const step = lineOf({ r: t0.other.r + v[0], c: t0.other.c + v[1] }, nAxis) - L0;
        for (let k = 0; k < 4000; k++) {
          const L = L0 + k * step;
          const dist = Math.abs(L - goal);
          if (dist <= window) options.push({ cur, pre, t: t0, k, dist });
          if ((step > 0 && L > goal + window) || (step < 0 && L < goal - window)) break;
        }
      }
      if (depth === 2) return;
      for (const o of attachments(parity, cur).filter((x) => same(outward(x.other), v))) {
        if (Math.abs(lineOf(o.other, axis) - here) > tol) continue;
        visit(o.other, [...pre, o.placed], depth + 1);
      }
    };
    visit(end, [], 0);
    options.sort((a, b) => a.dist - b.dist || a.pre.length - b.pre.length || a.k - b.k);
    for (const o of options) {
      const pieces = [...o.pre];
      let t = o.t;
      if (o.k > 0) {
        // まっすぐな部品（k 段）は、曲がり角を k·v だけ先へずらす
        const st = attachments(dirStraight(o.k, s), o.cur).find((x) => same(outward(x.other), v));
        if (!st) continue;
        pieces.push(st.placed);
        const dr = o.k * v[0];
        const dc = o.k * v[1];
        t = { placed: place(o.t.placed, SYMS[0], dr, dc), other: { ...o.t.other, r: o.t.other.r + dr, c: o.t.other.c + dc } };
      }
      pieces.push(t.placed);
      const rest = go(j + 1, t.other);
      if (rest) return [...pieces, ...rest];
    }
    return null;
  };
  return go(0, ta);
}

export interface Converted {
  board: KakuroBoard;
  /** 頂点 → 端子（ポートごと） */
  terminals: Map<string, Partial<Record<Port, Terminal>>>;
  /** 辺 → a 側の端子のマス */
  edgeCell: Map<string, [number, number]>;
  /** 置いた部品（解を入れるとき、部品ごとに数字を決めるため）。辺の部品には辺の ID を付ける */
  pieces: { piece: Piece; tag: string; edge?: string }[];
}

/**
 * Q：描画の1目盛りを、盤面の何段にするか（斜めの線の値が 2Q ずつ変わる）。
 */
export function convertDrawing(d: Drawing, Q: number): Converted {
  const V = new Map(d.vertices.map((v) => [v.id, v]));
  const ports = new Map<string, Partial<Record<Port, DEdge>>>();
  for (const v of d.vertices) ports.set(v.id, {});
  for (const e of d.edges) {
    const pa = portOf(e.path[0], e.path[1]);
    const pb = portOf(e.path[e.path.length - 1], e.path[e.path.length - 2]);
    for (const [vid, p] of [
      [e.a, pa],
      [e.b, pb],
    ] as const) {
      const slot = ports.get(vid);
      if (!slot) throw new Error(`kakuro drawing: unknown vertex ${vid}`);
      if (slot[p]) throw new Error(`kakuro drawing: port ${p} of ${vid} used twice`);
      slot[p] = e;
    }
    if (!same(e.path[0], [V.get(e.a)?.x, V.get(e.a)?.y] as number[]) || !same(e.path[e.path.length - 1], [V.get(e.b)?.x, V.get(e.b)?.y] as number[]))
      throw new Error(`kakuro drawing: path of ${e.id} does not join its ends`);
  }

  const sigma = (x: number) => 2 * Q * x + 1;
  const delta = (y: number) => -2 * Q * y;

  // ---- 頂点の部品 ----
  const gadget = new Map<string, Piece>();
  const termAt = new Map<string, Partial<Record<Port, number>>>();
  for (const v of d.vertices) {
    const ps = ports.get(v.id) as Partial<Record<Port, DEdge>>;
    const used = (Object.keys(ps) as Port[]).filter((p) => ps[p]);
    if (used.length !== 3) throw new Error(`kakuro drawing: ${v.id} has degree ${used.length}`);
    const stemPort = (['+x', '-x', '+y', '-y'] as Port[]).find((p) => ps[p] && !ps[p === '+x' ? '-x' : p === '-x' ? '+x' : p === '+y' ? '-y' : '+y']) as Port;
    const stem = ps[stemPort] as DEdge;
    if (!stem.directed) throw new Error(`kakuro drawing: stem of ${v.id} is undirected`);
    const stemIn = stem.b === v.id;
    const base = v.red ? (stemIn ? RED_IN : RED_OUT) : stemIn ? YELLOW_IN : YELLOW_OUT;
    const sym = KLEIN.find((s) => same(outward(place(base, s, 0, 0).terms[1]), OUT[stemPort]));
    if (!sym) throw new Error('kakuro: no symmetry for the stem');
    const z = place(base, sym, 0, 0);
    const map: Partial<Record<Port, number>> = {};
    z.terms.forEach((t, ti) => {
      const p = (Object.keys(OUT) as Port[]).find((q) => same(OUT[q], outward(t))) as Port;
      map[p] = ti;
    });
    termAt.set(v.id, map);
    // 茎を描画の線にちょうど乗せ、腕の2本の線（差は 2）の真ん中をもう一方の線に合わせる
    const sAxis = AXIS[stemPort];
    const s0 = lineOf(z.terms[1], sAxis);
    const armIdx = [0, 2];
    const aAxis = sAxis === 'x' ? 'y' : 'x';
    const a0 = (lineOf(z.terms[armIdx[0]], aAxis) + lineOf(z.terms[armIdx[1]], aAxis)) / 2;
    const tS = sAxis === 'y' ? sigma(v.x) : delta(v.y);
    const tA = aAxis === 'y' ? sigma(v.x) : delta(v.y);
    let A: number;
    let D: number;
    if (sAxis === 'y') {
      A = tS - s0;
      D = tA - a0;
      if ((A - D) % 2 !== 0) D += 1;
    } else {
      D = tS - s0;
      A = tA - a0;
      if ((A - D) % 2 !== 0) A += 1;
    }
    gadget.set(v.id, place(base, sym, (A - D) / 2, (A + D) / 2));
  }
  const shift = (vid: string, dr: number, dc: number) => {
    const g = gadget.get(vid) as Piece;
    gadget.set(vid, place(g, SYMS[0], dr, dc));
  };
  const term = (vid: string, p: Port): Terminal => {
    const g = gadget.get(vid) as Piece;
    const ti = termAt.get(vid)?.[p];
    if (ti === undefined) throw new Error(`kakuro: ${vid} has no terminal at ${p}`);
    return g.terms[ti];
  };

  // ---- 向きのない辺：両端の腕が同じ線に乗るよう、頂点をずらす（向きのない辺は道の形にしかならない） ----
  const undirected = d.edges.filter((e) => !e.directed);
  const fixed = new Set<string>();
  const adj = new Map<string, DEdge[]>();
  for (const e of undirected) {
    if (e.path.length !== 2) throw new Error(`kakuro drawing: undirected edge ${e.id} must be straight`);
    for (const v of [e.a, e.b]) adj.set(v, [...(adj.get(v) ?? []), e]);
  }
  for (const root of [...adj.keys()].sort()) {
    if (fixed.has(root)) continue;
    fixed.add(root);
    const queue = [root];
    while (queue.length > 0) {
      const u = queue.shift() as string;
      for (const e of adj.get(u) ?? []) {
        const w = e.a === u ? e.b : e.a;
        if (fixed.has(w)) continue;
        const pu = portOf(e.a === u ? e.path[0] : e.path[1], e.a === u ? e.path[1] : e.path[0]);
        const pw = portOf(e.a === w ? e.path[0] : e.path[1], e.a === w ? e.path[1] : e.path[0]);
        const axis = AXIS[pu];
        const delta2 = lineOf(term(u, pu), axis) - lineOf(term(w, pw), axis);
        // x の線（c − r）を delta2 動かす：(dr, dc) = (−k, k)。y の線（r + c）：(k, k)。奇数なら 1 だけ斜めにずらす
        const half = Math.floor(delta2 / 2);
        const odd = delta2 - 2 * half;
        if (axis === 'x') shift(w, -half, half + odd);
        else shift(w, half, half + odd);
        fixed.add(w);
        queue.push(w);
      }
    }
  }

  const board = new KakuroBoard();
  const pieces: Converted['pieces'] = [];
  const put = (p: Piece, tag: string, edge?: string) => {
    board.add(p, tag);
    pieces.push({ piece: p, tag, edge });
  };
  for (const v of d.vertices) put(gadget.get(v.id) as Piece, `v:${v.id}`);

  const edgeCell = new Map<string, [number, number]>();
  for (const e of d.edges) {
    const tag = `e:${e.id}`;
    const pts = e.path;
    const pa = portOf(pts[0], pts[1]);
    const pb = portOf(pts[pts.length - 1], pts[pts.length - 2]);
    const ta = term(e.a, pa);
    const tb = term(e.b, pb);
    edgeCell.set(e.id, [ta.r, ta.c]);
    if (!e.directed) {
      const v = OUT[pa];
      if (lineOf(ta, AXIS[pa]) !== lineOf(tb, AXIS[pa])) throw new Error(`kakuro: undirected ${e.id} not aligned`);
      const steps = (along(tb, v) - along(ta, v)) / 2;
      const opts = attachments(undStraight(0), ta).filter((o) => same(outward(o.other), v));
      const o = opts[0];
      if (!o || steps < 5) throw new Error(`kakuro: undirected ${e.id} too short (${steps})`);
      // 同じ対称で伸ばした部品を置き直す
      const k = steps - 5;
      const full = attachments(undStraight(k), ta).find((x) => same(outward(x.other), v) && x.other.r === tb.r && x.other.c === tb.c);
      if (!full || full.other.i !== tb.e || full.other.e !== tb.i) throw new Error(`kakuro: undirected ${e.id} does not meet its end`);
      put(full.placed, tag, e.id);
      continue;
    }
    // 向きのある辺：赤 → 黄は和 3、黄 → 赤は和 4
    const tail = V.get(e.a) as DVertex;
    const s = tail.red ? 3 : 4;
    const route = routeDirected(ta, tb, pts, s, Q, sigma, delta);
    if (!route) throw new Error(`kakuro: cannot route ${e.id}`);
    for (const x of route) put(x, tag, e.id);
  }

  const terminals = new Map<string, Partial<Record<Port, Terminal>>>();
  for (const v of d.vertices) {
    const m: Partial<Record<Port, Terminal>> = {};
    for (const p of Object.keys(termAt.get(v.id) ?? {}) as Port[]) m[p] = term(v.id, p);
    terminals.set(v.id, m);
  }
  return { board, terminals, edgeCell, pieces };
}
