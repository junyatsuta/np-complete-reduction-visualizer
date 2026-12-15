/**
 * 平面・正の 1-in-3 SAT → 「必ず使う辺つき」の閉路被覆（RCCP）のグラフ（Susukita–Teruyama 2026, Theorem 6）。
 *
 * 頂点は赤（V1、論文の黒丸）と黄（V2、論文の白丸）に塗り分けられ、辺は必ず赤と黄を結ぶ。
 * 各頂点にはちょうど1本の「必ず使う辺」（required）がつく。
 *
 * - 変数の部品（Figure 1）：出てくる節ごとに 黄 u と赤 w の組を「必ず使う辺」で結び、w → 次の組の u の辺で輪にする。
 *   偽：輪を一周する閉路。真：各組が、節の端子を回って戻る小さな閉路になる。
 * - 節の部品（Figure 2）：14頂点。左・下・右の3つの端子があり、ちょうど1つが変数の側に使われる。
 *
 * 論文の図では、節の右の端子は「黄に入り、赤から出る」向きで、左と下（赤に入り、黄から出る）と逆になる。
 * 赤と黄の塗り分けを保つため、右の端子につなぐ組は、変数の側の出入りを入れ替える
 * （赤 w から節へ出て、節から黄 u へ戻る）。どちらの向きでも、組が小さな閉路になるのは変数が真のときだけ。
 */

export interface GVertex {
  id: string;
  red: boolean;
}

export interface GEdge {
  id: string;
  a: string;
  b: string;
  /** true なら a → b の向きのある辺 */
  directed: boolean;
  required: boolean;
}

export interface MixedGraph {
  vertices: GVertex[];
  edges: GEdge[];
}

/** 節の端子：左（leg 0）・下（leg 1）・右（leg 2） */
export const CLAUSE_TERMINALS = [
  { in: 'A1', out: 'B1', inverted: false },
  { in: 'C1', out: 'C2', inverted: false },
  { in: 'A6', out: 'B6', inverted: true },
] as const;

const CLAUSE_VERTICES: [string, boolean][] = [
  ['A1', true],
  ['A2', false],
  ['A3', true],
  ['A4', false],
  ['A5', true],
  ['A6', false],
  ['B1', false],
  ['B2', true],
  ['B3', false],
  ['B4', true],
  ['B5', false],
  ['B6', true],
  ['C1', true],
  ['C2', false],
];

/** [a, b, 種類]。'r' = 必ず使う辺、'u' = 向きのない辺、'd' = a → b */
export const CLAUSE_EDGES: [string, string, 'r' | 'u' | 'd'][] = [
  ['A1', 'B1', 'r'],
  ['A2', 'A3', 'r'],
  ['A4', 'A5', 'r'],
  ['A6', 'B6', 'r'],
  ['B2', 'B3', 'r'],
  ['B4', 'B5', 'r'],
  ['C1', 'C2', 'r'],
  ['A2', 'A1', 'd'],
  ['A3', 'A4', 'u'],
  ['A5', 'A6', 'd'],
  ['B2', 'A2', 'd'],
  ['B3', 'A3', 'd'],
  ['B4', 'A4', 'd'],
  ['B5', 'A5', 'd'],
  ['B1', 'B2', 'd'],
  ['B6', 'B5', 'd'],
  ['B3', 'C1', 'u'],
  ['B4', 'C2', 'u'],
];

export const clauseVertexId = (j: number, name: string) => `c${j + 1}:${name}`;
export const pairVertexId = (v: number, k: number, which: 'u' | 'w') => `x${v}:${which}${k + 1}`;

export interface Occurrence {
  clause: number;
  /** 節の中の位置（0 = 左、1 = 下、2 = 右） */
  leg: number;
}

/**
 * 正の 1-in-3 SAT（各節は異なる3変数を昇順に）から RCCP のグラフを作る。
 * order：変数ごとに、輪の上での出現の順（v → 出現の列）。
 */
export function buildRccp(numVars: number, clauses: readonly number[][], order: Map<number, Occurrence[]>): MixedGraph {
  const vertices: GVertex[] = [];
  const edges: GEdge[] = [];
  clauses.forEach((_, j) => {
    for (const [name, red] of CLAUSE_VERTICES) vertices.push({ id: clauseVertexId(j, name), red });
    for (const [a, b, t] of CLAUSE_EDGES) {
      edges.push({
        id: `c${j + 1}:${a}${b}`,
        a: clauseVertexId(j, a),
        b: clauseVertexId(j, b),
        directed: t === 'd',
        required: t === 'r',
      });
    }
  });
  for (let v = 1; v <= numVars; v++) {
    const occ = order.get(v) ?? [];
    occ.forEach((o, k) => {
      const u = pairVertexId(v, k, 'u');
      const w = pairVertexId(v, k, 'w');
      vertices.push({ id: u, red: false }, { id: w, red: true });
      edges.push({ id: `x${v}:p${k + 1}`, a: u, b: w, directed: false, required: true });
      const next = pairVertexId(v, (k + 1) % occ.length, 'u');
      edges.push({ id: `x${v}:r${k + 1}`, a: w, b: next, directed: true, required: false });
      const t = CLAUSE_TERMINALS[o.leg];
      const cin = clauseVertexId(o.clause, t.in);
      const cout = clauseVertexId(o.clause, t.out);
      const [src, dst] = t.inverted ? [w, u] : [u, w];
      edges.push({ id: `x${v}:c${o.clause + 1}:in`, a: src, b: cin, directed: true, required: false });
      edges.push({ id: `x${v}:c${o.clause + 1}:out`, a: cout, b: dst, directed: true, required: false });
    });
  }
  return { vertices, edges };
}

/** 閉路被覆：頂点 → 次の頂点と、使った辺 */
export type CycleCover = Map<string, { next: string; edge: string }>;

/**
 * 閉路被覆を数える（テスト用の総当たり）。limit 個見つけたら止める。
 * 必ず使う辺はどちらかの向きで使う。向きのない辺を往復する長さ2の閉路は作らない（同じ辺は1回だけ）。
 */
export function countCycleCovers(g: MixedGraph, limit = Infinity, onFound?: (c: CycleCover) => void): number {
  const ids = g.vertices.map((v) => v.id);
  const index = new Map(ids.map((id, i) => [id, i]));
  const n = ids.length;
  const outs: { to: number; edge: number }[][] = ids.map(() => []);
  const ins: { from: number; edge: number }[][] = ids.map(() => []);
  const ends = g.edges.map((e) => [index.get(e.a) as number, index.get(e.b) as number]);
  g.edges.forEach((e, k) => {
    const [a, b] = ends[k];
    outs[a].push({ to: b, edge: k });
    ins[b].push({ from: a, edge: k });
    if (!e.directed) {
      outs[b].push({ to: a, edge: k });
      ins[a].push({ from: b, edge: k });
    }
  });
  const succ = new Array<number>(n).fill(-1);
  const succEdge = new Array<number>(n).fill(-1);
  const pred = new Array<number>(n).fill(-1);
  const edgeUsed = new Array<boolean>(g.edges.length).fill(false);
  let count = 0;
  const canOut = (i: number) => outs[i].filter((o) => pred[o.to] === -1 && !edgeUsed[o.edge]);
  const feasible = (): boolean => {
    for (let j = 0; j < n; j++) {
      if (pred[j] === -1 && !ins[j].some((o) => succ[o.from] === -1 && !edgeUsed[o.edge])) return false;
    }
    for (let k = 0; k < g.edges.length; k++) {
      if (!g.edges[k].required || edgeUsed[k]) continue;
      const [a, b] = ends[k];
      const ab = succ[a] === -1 && pred[b] === -1;
      const ba = !g.edges[k].directed && succ[b] === -1 && pred[a] === -1;
      if (!ab && !ba) return false;
    }
    return true;
  };
  const rec = (): boolean => {
    let best = -1;
    let bestOpts: { to: number; edge: number }[] = [];
    for (let i = 0; i < n; i++) {
      if (succ[i] !== -1) continue;
      const opts = canOut(i);
      if (best === -1 || opts.length < bestOpts.length) {
        best = i;
        bestOpts = opts;
        if (opts.length <= 1) break;
      }
    }
    if (best === -1) {
      count++;
      if (onFound) {
        const c: CycleCover = new Map();
        for (let x = 0; x < n; x++) c.set(ids[x], { next: ids[succ[x]], edge: g.edges[succEdge[x]].id });
        onFound(c);
      }
      return count >= limit;
    }
    for (const o of bestOpts) {
      succ[best] = o.to;
      succEdge[best] = o.edge;
      pred[o.to] = best;
      edgeUsed[o.edge] = true;
      if (feasible() && rec()) return true;
      succ[best] = -1;
      succEdge[best] = -1;
      pred[o.to] = -1;
      edgeUsed[o.edge] = false;
    }
    return false;
  };
  if (feasible()) rec();
  return count;
}

/**
 * 必ず使う辺の置き換え（Figure 3）。赤 L と黄 R を結ぶ必ず使う辺を、8頂点の部品に置き換える。
 * 新しい頂点の ID は `<辺のID>/<名前>`。
 */
export const REQUIRED_BLOCK_VERTICES: [string, boolean][] = [
  ['p', false],
  ['T1', true],
  ['T2', false],
  ['M1', false],
  ['M2', true],
  ['q', true],
  ['Bt1', true],
  ['Bt2', false],
];
/** [a, b, 種類]。'L' と 'R' は元の辺の端（赤・黄） */
export const REQUIRED_BLOCK_EDGES: [string, string, 'u' | 'd'][] = [
  ['L', 'p', 'u'],
  ['q', 'R', 'u'],
  ['M1', 'M2', 'u'],
  ['p', 'T1', 'd'],
  ['Bt1', 'p', 'd'],
  ['T1', 'T2', 'd'],
  ['M1', 'T1', 'd'],
  ['T2', 'M2', 'd'],
  ['T2', 'q', 'd'],
  ['M2', 'Bt2', 'd'],
  ['q', 'Bt2', 'd'],
  ['Bt2', 'Bt1', 'd'],
  ['Bt1', 'M1', 'd'],
];

export function expandRequired(g: MixedGraph): MixedGraph {
  const red = new Map(g.vertices.map((v) => [v.id, v.red]));
  const vertices = [...g.vertices];
  const edges: GEdge[] = [];
  for (const e of g.edges) {
    if (!e.required) {
      edges.push(e);
      continue;
    }
    const [L, R] = red.get(e.a) ? [e.a, e.b] : [e.b, e.a];
    const name = (x: string) => (x === 'L' ? L : x === 'R' ? R : `${e.id}/${x}`);
    for (const [x, r] of REQUIRED_BLOCK_VERTICES) vertices.push({ id: name(x), red: r });
    for (const [a, b, t] of REQUIRED_BLOCK_EDGES) {
      edges.push({ id: `${e.id}/${a}${b}`, a: name(a), b: name(b), directed: t === 'd', required: false });
    }
  }
  return { vertices, edges };
}
