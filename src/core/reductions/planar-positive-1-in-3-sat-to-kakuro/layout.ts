/**
 * RCCP のグラフ（rccp.ts）を、カックロの部品で組める直交描画にする（このサイトで決めた並べ方）。
 *
 * - 変数は横一列に並べ、各変数の部品（輪）は y = 0（上側の出現）と y = HR（下側の出現）の2本の線に、
 *   黄 u と赤 w の組を置く。上側は左から右へ、下側は右から左へ回る。
 * - 線の上の節は、上側の出現の組に「足」（向きのある辺2本）を下ろす。入れ子の深さごとに高さの帯を分ける。
 *   線の下の節は、全体を180度回して同じように置く（回すと下側の組も「u が左、w が右」になる）。
 * - 必ず使う辺は、まっすぐな線分として描き、あとで Figure 3 の部品（8頂点）に置き換える。
 *
 * 描画の決まり（convert.ts）：各頂点は2本の腕（一直線）と1本の茎（向きのある辺）。向きのない辺はまっすぐ。
 */
import { clauseVars, planarLayout, type Side } from '../../problems/planar-3sat/layout';
import { CLAUSE_EDGES, REQUIRED_BLOCK_EDGES, REQUIRED_BLOCK_VERTICES, buildRccp, clauseVertexId, pairVertexId, type MixedGraph, type Occurrence } from './rccp';
import type { DEdge, DVertex, Drawing } from './convert';

type Pt = [number, number];

/** 必ず使う辺の部品（Figure 3）の長さ（L から R まで）と、横に張り出す深さ */
export const BL = 10;
const BM = 1;
const BB = 2;
export const BD = BB;

/** 部品の中の座標（L が原点、x は L → R、y は張り出す向き） */
const BLOCK_POS: Record<string, Pt> = {
  L: [0, 0],
  p: [2, 0],
  T1: [4, 0],
  T2: [6, 0],
  q: [8, 0],
  R: [BL, 0],
  M1: [4, BM],
  M2: [6, BM],
  Bt2: [7, BM],
  Bt1: [3, BB],
};
/** 曲がる点（両端を除く） */
const BLOCK_BENDS: Record<string, Pt[]> = {
  Bt1p: [[2, BB]],
  qBt2: [[8, BM]],
  Bt2Bt1: [[7, BB]],
  Bt1M1: [[3, BM]],
};

// ---- 節の部品の座標（線の上の節。端子は下向き） ----
const X0 = 0;
const X1 = X0 + BD + 2;
const X2 = X1 + BL;
const XC1 = X2 + 2;
const XC2 = XC1 + BL;
const X3 = XC2 + 2;
const X4 = X3 + BL;
const X5 = X4 + BD + 2;
const HB = BL;
const CLAUSE_POS: Record<string, Pt> = {
  A1: [X0, 0],
  A2: [X1, 0],
  A3: [X2, 0],
  A4: [X3, 0],
  A5: [X4, 0],
  A6: [X5, 0],
  B1: [X0, HB],
  B2: [X1, HB],
  B3: [X2, HB],
  C1: [XC1, HB],
  C2: [XC2, HB],
  B4: [X3, HB],
  B5: [X4, HB],
  B6: [X5, HB],
};
/** 必ず使う辺の張り出す向き */
const CLAUSE_HANG: Record<string, Pt> = {
  A1B1: [1, 0],
  A2A3: [0, -1],
  A4A5: [0, -1],
  A6B6: [-1, 0],
  B2B3: [0, -1],
  B4B5: [0, -1],
  C1C2: [0, -1],
};
/** 節の部品の幅（左右の回り込みを含む）と高さ */
export const CLAUSE_WIDTH = X5 - X0 + 2;
const CLAUSE_TOP = -BD;
/** 足の折れ曲がりに使う段の数 */
const LEVELS = 6;
const BAND = HB - CLAUSE_TOP + LEVELS + 2;
/** 変数の輪の上下の線の間隔 */
export const HR = 2 * BD + 3;
const GAP = 2;

/**
 * 節の6本の足の、部品の下端での x（左から）と、部品の中の道。
 * 端子 0（左）：in は左を回り込んで A1 に上から入る。端子 2（右・逆向き）：in は右を回り込んで A6 に上から入る。
 */
const EXITS: { t: number; kind: 'in' | 'out'; x: number; inner: Pt[] }[] = [
  { t: 0, kind: 'in', x: X0 - 1, inner: [[X0 - 1, -1], [X0, -1], [X0, 0]] },
  { t: 0, kind: 'out', x: X0, inner: [[X0, HB]] },
  { t: 1, kind: 'in', x: XC1, inner: [[XC1, HB]] },
  { t: 1, kind: 'out', x: XC2, inner: [[XC2, HB]] },
  { t: 2, kind: 'out', x: X5, inner: [[X5, HB]] },
  { t: 2, kind: 'in', x: X5 + 1, inner: [[X5 + 1, -1], [X5, -1], [X5, 0]] },
];

export interface RccpDrawing {
  graph: MixedGraph;
  /** RCCP の頂点の位置 */
  pos: Map<string, Pt>;
  /** 辺の折れ線（a → b）。必ず使う辺は線分 */
  path: Map<string, Pt[]>;
  /** 必ず使う辺の張り出す向き */
  hang: Map<string, Pt>;
  /** 変数ごとの出現（輪の順） */
  occurrences: Map<number, Occurrence[]>;
  /** 節 j の端子 t につながる変数 */
  clauseTerminalVar: number[][];
}

function simplify(pts: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (const p of pts) {
    const last = out[out.length - 1];
    if (last && last[0] === p[0] && last[1] === p[1]) continue;
    out.push(p);
    while (out.length >= 3) {
      const [a, b, c] = out.slice(-3);
      if ((a[0] === b[0] && b[0] === c[0]) || (a[1] === b[1] && b[1] === c[1])) out.splice(out.length - 2, 1);
      else break;
    }
  }
  return out;
}

export function layoutRccp(numVars: number, clauses: readonly number[][], sides: readonly Side[]): RccpDrawing {
  const pl = planarLayout(clauses, sides);
  const vars = clauses.map((c) => clauseVars(c));
  // 節の端子 → 変数。上の節：左・中・右 = 端子 0, 1, 2。下の節（180度回す）：右・中・左 = 0, 1, 2
  const clauseTerminalVar = vars.map((vs, j) => (sides[j] === 'above' ? [vs[0], vs[1], vs[2]] : [vs[2], vs[1], vs[0]]));

  // ---- 変数ごとの出現（輪の順：上側を左から、下側を右から） ----
  const top = new Map<number, number[]>();
  const bottom = new Map<number, number[]>();
  for (let v = 1; v <= numVars; v++) {
    top.set(v, pl.above.legs.get(v) ?? []);
    bottom.set(v, pl.below.legs.get(v) ?? []);
  }
  const occurrences = new Map<number, Occurrence[]>();
  for (let v = 1; v <= numVars; v++) {
    const list: Occurrence[] = [];
    for (const j of top.get(v) as number[]) list.push({ clause: j, leg: clauseTerminalVar[j].indexOf(v) });
    for (const j of [...(bottom.get(v) as number[])].reverse()) list.push({ clause: j, leg: clauseTerminalVar[j].indexOf(v) });
    occurrences.set(v, list);
  }
  const graph = buildRccp(numVars, clauses, occurrences);

  // ---- 横の位置：各組の左端。節の幅が足りなければ、右端の足の組の前にすき間を足す ----
  const slack = new Map<string, number>();
  const slotKey = (side: Side, v: number, k: number) => `${side}:${v}:${k}`;
  type Pos = { left: Map<string, number>; start: number[]; end: number[] };
  const compute = (): Pos => {
    const left = new Map<string, number>();
    const start: number[] = [];
    const end: number[] = [];
    let x = 0;
    for (let v = 1; v <= numVars; v++) {
      start[v] = x;
      let w = 0;
      for (const side of ['above', 'below'] as Side[]) {
        const list = (side === 'above' ? top : bottom).get(v) as number[];
        let cx = x + 1;
        list.forEach((_, k) => {
          cx += slack.get(slotKey(side, v, k)) ?? 0;
          left.set(slotKey(side, v, k), cx);
          cx += BL + GAP;
        });
        w = Math.max(w, cx - GAP + 1 - x);
      }
      end[v] = x + Math.max(w, 2);
      x = end[v] + GAP;
    }
    return { left, start, end };
  };
  const slotOf = (j: number, v: number): [Side, number] => {
    const side = sides[j];
    const list = (side === 'above' ? top : bottom).get(v) as number[];
    return [side, list.indexOf(j)];
  };
  const order = clauses.map((_, j) => j).sort((a, b) => vars[a][2] - vars[a][0] - (vars[b][2] - vars[b][0]) || a - b);
  for (const j of order) {
    const pos = compute();
    const [sa, ka] = slotOf(j, vars[j][0]);
    const [sc, kc] = slotOf(j, vars[j][2]);
    const span = (pos.left.get(slotKey(sc, vars[j][2], kc)) as number) + BL - (pos.left.get(slotKey(sa, vars[j][0], ka)) as number);
    if (span < CLAUSE_WIDTH) {
      const k = slotKey(sc, vars[j][2], kc);
      slack.set(k, (slack.get(k) ?? 0) + CLAUSE_WIDTH - span);
    }
  }
  const P = compute();

  const pos = new Map<string, Pt>();
  const path = new Map<string, Pt[]>();
  const hang = new Map<string, Pt>();

  // ---- 変数の輪 ----
  for (let v = 1; v <= numVars; v++) {
    const occ = occurrences.get(v) as Occurrence[];
    if (occ.length === 0) continue;
    const T = (top.get(v) as number[]).length;
    occ.forEach((o, k) => {
      const u = pairVertexId(v, k, 'u');
      const w = pairVertexId(v, k, 'w');
      if (k < T) {
        const lx = P.left.get(slotKey('above', v, k)) as number;
        pos.set(u, [lx, 0]);
        pos.set(w, [lx + BL, 0]);
        hang.set(`x${v}:p${k + 1}`, [0, 1]);
      } else {
        const b = (bottom.get(v) as number[]).length - 1 - (k - T);
        const lx = P.left.get(slotKey('below', v, b)) as number;
        pos.set(w, [lx, HR]);
        pos.set(u, [lx + BL, HR]);
        hang.set(`x${v}:p${k + 1}`, [0, -1]);
      }
      path.set(`x${v}:p${k + 1}`, [pos.get(u) as Pt, pos.get(w) as Pt]);
    });
    const xs = P.start[v];
    const xe = P.end[v];
    occ.forEach((_, k) => {
      const w = pos.get(pairVertexId(v, k, 'w')) as Pt;
      const k2 = (k + 1) % occ.length;
      const u = pos.get(pairVertexId(v, k2, 'u')) as Pt;
      let pts: Pt[];
      if (w[1] === u[1] && ((w[1] === 0 && k2 > k) || (w[1] === HR && k2 > k))) pts = [w, u];
      else if (w[1] === 0 && u[1] === HR) pts = [w, [xe, 0], [xe, HR], u];
      else if (w[1] === HR && u[1] === 0) pts = [w, [xs, HR], [xs, 0], u];
      else if (w[1] === 0) pts = [w, [xe, 0], [xe, HR], [xs, HR], [xs, 0], u];
      else pts = [w, [xs, HR], [xs, 0], [xe, 0], [xe, HR], u];
      path.set(`x${v}:r${k + 1}`, simplify(pts));
    });
  }

  // ---- 節の部品と足 ----
  const depthOf = (j: number) => (sides[j] === 'above' ? pl.above.depth[j] : pl.below.depth[j]);
  clauses.forEach((_, j) => {
    const below = sides[j] === 'below';
    // 仮の座標（上の節の向き）→ 本当の座標
    const toG = (p: Pt): Pt => (below ? [-p[0], HR - p[1]] : p);
    const toV = (x: number): number => (below ? -x : x);
    const tv = clauseTerminalVar[j];
    // 足の行き先（仮の座標の x）
    const col = (t: number, kind: 'in' | 'out'): { x: number; vertex: string } => {
      const v = tv[t];
      const k = (occurrences.get(v) as Occurrence[]).findIndex((o) => o.clause === j);
      const inverted = t === 2;
      const which = (kind === 'in') !== inverted ? 'u' : 'w';
      const id = pairVertexId(v, k, which);
      return { x: toV((pos.get(id) as Pt)[0]), vertex: id };
    };
    const ua = col(0, 'in').x;
    const gx = ua + 1 - (X0 - 1) - 1; // 部品の左の回り込みを u_a の列に合わせる
    const d = depthOf(j);
    const yb = -(d - 1) * BAND - (LEVELS + 2);
    const gy = yb - HB;
    for (const [name, [x, y]] of Object.entries(CLAUSE_POS)) pos.set(clauseVertexId(j, name), toG([gx + x, gy + y]));
    for (const [a, b, t] of CLAUSE_EDGES) {
      const id = `c${j + 1}:${a}${b}`;
      path.set(id, [pos.get(clauseVertexId(j, a)) as Pt, pos.get(clauseVertexId(j, b)) as Pt]);
      if (t === 'r') {
        const h = CLAUSE_HANG[`${a}${b}`];
        hang.set(id, below ? [-h[0], -h[1]] : h);
      }
    }
    // 足：川の流れのように、左へ曲がる足は左のものほど上の段、右へ曲がる足は右のものほど上の段
    const wires = EXITS.map((e) => ({ ...e, s: gx + e.x, target: col(e.t, e.kind) }));
    const level = new Map<number, number>();
    let lv = 0;
    wires.forEach((w, i) => {
      if (w.target.x < w.s) level.set(i, ++lv);
    });
    lv = 0;
    for (let i = wires.length - 1; i >= 0; i--) if (wires[i].target.x > wires[i].s) level.set(i, ++lv);
    wires.forEach((w, i) => {
      const L = level.get(i);
      const inner = w.inner.map(([x, y]): Pt => [gx + x, gy + y]);
      const down: Pt[] = L === undefined ? [[w.s, 0]] : [[w.s, yb + L], [w.target.x, yb + L], [w.target.x, 0]];
      // 部品の下端から変数へ（仮の座標）
      const fromGadget = simplify([...[...inner].reverse(), [w.s, yb] as Pt, ...down]);
      const v = tv[w.t];
      const id = `x${v}:c${j + 1}:${w.kind}`;
      const g = fromGadget.map(toG);
      // in：変数 → 節（a → b）。out：節 → 変数
      path.set(id, w.kind === 'in' ? [...g].reverse() : g);
    });
  });
  return { graph, pos, path, hang, occurrences, clauseTerminalVar };
}

/** 必ず使う辺を Figure 3 の部品に置き換えた描画 */
export function expandDrawing(r: RccpDrawing): Drawing {
  const vertices: DVertex[] = r.graph.vertices.map((v) => {
    const p = r.pos.get(v.id);
    if (!p) throw new Error(`layout: no position for ${v.id}`);
    return { id: v.id, x: p[0], y: p[1], red: v.red };
  });
  const edges: DEdge[] = [];
  for (const e of r.graph.edges) {
    const pts = r.path.get(e.id);
    if (!pts) throw new Error(`layout: no path for ${e.id}`);
    if (!e.required) {
      edges.push({ id: e.id, a: e.a, b: e.b, directed: e.directed, path: pts });
      continue;
    }
    const red = r.graph.vertices.find((v) => v.id === e.a)?.red;
    const [L, R] = red ? [e.a, e.b] : [e.b, e.a];
    const pl = r.pos.get(L) as Pt;
    const pr = r.pos.get(R) as Pt;
    const len = Math.abs(pr[0] - pl[0]) + Math.abs(pr[1] - pl[1]);
    if (len !== BL) throw new Error(`layout: required edge ${e.id} has length ${len}`);
    const ex: Pt = [(pr[0] - pl[0]) / BL, (pr[1] - pl[1]) / BL];
    const ey = r.hang.get(e.id) as Pt;
    const at = ([x, y]: Pt): Pt => [pl[0] + x * ex[0] + y * ey[0], pl[1] + x * ex[1] + y * ey[1]];
    const name = (x: string) => (x === 'L' ? L : x === 'R' ? R : `${e.id}/${x}`);
    for (const [x, isRed] of REQUIRED_BLOCK_VERTICES) {
      const [px, py] = at(BLOCK_POS[x]);
      vertices.push({ id: name(x), x: px, y: py, red: isRed });
    }
    for (const [a, b, t] of REQUIRED_BLOCK_EDGES) {
      const bends = BLOCK_BENDS[`${a}${b}`] ?? [];
      edges.push({
        id: `${e.id}/${a}${b}`,
        a: name(a),
        b: name(b),
        directed: t === 'd',
        path: [at(BLOCK_POS[a]), ...bends.map(at), at(BLOCK_POS[b])],
      });
    }
  }
  return { vertices, edges };
}
