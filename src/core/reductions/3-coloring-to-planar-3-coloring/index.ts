import type { ElementRef, LayoutHint, Point, ReductionDef } from '../../types';
import { eRef, graphRefs, vRef, type Edge, type Graph } from '../../shared/graph';
import { distanceToSegment, properCrossing } from '../../shared/geometry';
import type { ThreeColoringCertificate } from '../../problems/3-coloring';
import type { PlanarGraphInstance } from '../../problems/planar-3-coloring';
import { REFS, firstAndRest, step } from '../helpers';
import { vertexLabel } from '../karp-common';
import { GADGET_EDGES, GADGET_POS, INNER, gadgetColorings, type GadgetVertex, type Terminal } from './gadgets';

interface Crossing {
  /** 交わる2本の辺の番号（e1 < e2）。e1 が W → E、e2 が N → S の向きになる */
  e1: number;
  e2: number;
  /** それぞれの辺の上での位置（始点 0、終点 1） */
  t1: number;
  t2: number;
  at: Point;
}

/** 円に並べるときの角度のずらし方（3本の辺が1点で交わらないようにする）。決定的な候補を順に試す */
const PERTURB = [0, 0.06, 0.11, 0.17, 0.23, 0.29].flatMap((amp) => [0.3, 1.1, 2.3].map((phase) => ({ amp, phase })));

function circleWithPerturbation(vertices: string[], amp: number, phase: number): Record<string, Point> {
  const n = vertices.length;
  return Object.fromEntries(
    vertices.map((v, i) => {
      const a = (2 * Math.PI * i) / Math.max(1, n) - Math.PI / 2 + (amp * Math.sin(1.7 * i + phase) * 2 * Math.PI) / Math.max(3, n);
      return [v, { x: Math.cos(a), y: Math.sin(a) }];
    }),
  );
}

function crossingsOf(g: Graph, pos: Record<string, Point>): Crossing[] {
  const out: Crossing[] = [];
  g.edges.forEach(([a, b], i) => {
    for (let j = i + 1; j < g.edges.length; j++) {
      const [c, d] = g.edges[j];
      if (a === c || a === d || b === c || b === d) continue;
      const x = properCrossing(pos[a], pos[b], pos[c], pos[d]);
      if (x) out.push({ e1: i, e2: j, t1: x.t, t2: x.u, at: x.at });
    }
  });
  return out;
}

/** ガジェットを置ける余白：交点・頂点・辺のあいだの最小の距離 */
function minGap(g: Graph, pos: Record<string, Point>, xs: Crossing[]): number {
  let gap = Infinity;
  const seg = (i: number): [Point, Point] => [pos[g.edges[i][0]], pos[g.edges[i][1]]];
  for (let p = 0; p < xs.length; p++) {
    for (let q = p + 1; q < xs.length; q++) gap = Math.min(gap, Math.hypot(xs[p].at.x - xs[q].at.x, xs[p].at.y - xs[q].at.y));
    for (const v of g.vertices) gap = Math.min(gap, Math.hypot(xs[p].at.x - pos[v].x, xs[p].at.y - pos[v].y));
    g.edges.forEach((_, i) => {
      if (i !== xs[p].e1 && i !== xs[p].e2) gap = Math.min(gap, distanceToSegment(xs[p].at, ...seg(i)));
    });
  }
  for (const v of g.vertices)
    g.edges.forEach(([a, b], i) => {
      if (v !== a && v !== b) gap = Math.min(gap, distanceToSegment(pos[v], ...seg(i)));
    });
  return gap;
}

/** 元の頂点の名前と重ならない接頭辞 */
function freshPrefix(vertices: string[], base: string): string {
  let p = base;
  while (vertices.some((v) => v.startsWith(p))) p = `_${p}`;
  return p;
}

export interface PlanarPlan {
  pos: Record<string, Point>;
  crossings: Crossing[];
  /** ガジェットの大きさ（座標単位） */
  scale: number;
}

/** 頂点の置き方と交点を決める（決定的） */
export function planDrawing(g: Graph): PlanarPlan {
  let best: { pos: Record<string, Point>; xs: Crossing[]; gap: number } | null = null;
  for (const { amp, phase } of PERTURB) {
    const pos = circleWithPerturbation(g.vertices, amp, phase);
    const xs = crossingsOf(g, pos);
    const gap = xs.length === 0 ? Infinity : minGap(g, pos, xs);
    if (!best || gap > best.gap * 1.05) best = { pos, xs, gap };
    if (xs.length === 0) break;
  }
  const { xs, gap } = best as { pos: Record<string, Point>; xs: Crossing[]; gap: number };
  // ガジェットの半径（端子までの距離）を余白の 0.3 倍にし、それが 1.3 単位以上になるよう全体を拡大する
  const R = xs.length === 0 ? Math.max(2, g.vertices.length / 2) : Math.max(3, 1.3 / (0.3 * gap));
  const pos = Object.fromEntries(Object.entries((best as { pos: Record<string, Point> }).pos).map(([v, p]) => [v, { x: p.x * R, y: p.y * R }]));
  const crossings = xs.map((x) => ({ ...x, at: { x: x.at.x * R, y: x.at.y * R } }));
  return { pos, crossings, scale: xs.length === 0 ? 0 : 0.3 * gap * R };
}

export const threeColoringToPlanar: ReductionDef<Graph, ThreeColoringCertificate, PlanarGraphInstance, ThreeColoringCertificate> = {
  id: '3-coloring-to-planar-3-coloring',
  from: '3-coloring',
  to: 'planar-3-coloring',
  name: { ja: 'グラフ3彩色 → 平面グラフの3彩色', en: 'Graph 3-Coloring → Planar Graph 3-Coloring' },
  summary: {
    ja: '辺を直線で描き、交わるところを「交差ガジェット」に置き換える。ガジェットは向かい合う端子を必ず同じ色にするので、色が辺に沿って交点を通り抜ける。',
    en: 'Draw the edges as straight lines and replace every crossing by a crossover gadget. The gadget forces opposite terminals to share a color, so colors pass straight through the crossing.',
  },
  blowup: { ja: '交点 X 個として、頂点 n + 10X、辺 m + 24X', en: 'With X crossings: n + 10X vertices, m + 24X edges' },
  references: [
    { ...REFS.gjs1976, locator: '§2, Theorem 2.2（PLANAR GRAPH 3-COLORABILITY。交差ガジェット）' },
    {
      authors: 'Jeff Erickson',
      title: 'Algorithms',
      year: 2019,
      venue: 'Chapter 12, Figure 12.26(a) and Exercise 18（ガジェットの図を確かめた）',
    },
  ],
  reduce(g, inputLayout) {
    const { pos, crossings, scale } = planDrawing(g);
    const all = [...g.vertices];
    const gx = freshPrefix(all, 'X');
    const zx = freshPrefix(all, 'z');
    const gadgetVertex = (k: number, v: GadgetVertex) => `${gx}${k + 1}:${v}`;
    const chainVertex = (e: number, k: number) => `${zx}${e + 1}:${k}`;

    // 各辺の上の交点を、始点に近い順に並べる
    const onEdge: { x: number; t: number }[][] = g.edges.map(() => []);
    crossings.forEach((c, x) => {
      onEdge[c.e1].push({ x, t: c.t1 });
      onEdge[c.e2].push({ x, t: c.t2 });
    });
    for (const list of onEdge) list.sort((p, q) => p.t - q.t);

    // 鎖の頂点：辺 e の k 番目の交点を出たところ（k = 1 … 交点の数）。0 番目は始点そのもの
    const chainIn = (e: number, k: number): string => (k === 0 ? g.edges[e][0] : chainVertex(e, k));
    /** 交点 x での端子 → 実際の頂点 */
    const terminalOf = (x: number): Record<Terminal, string> => {
      const c = crossings[x];
      const k1 = onEdge[c.e1].findIndex((p) => p.x === x);
      const k2 = onEdge[c.e2].findIndex((p) => p.x === x);
      return { W: chainIn(c.e1, k1), E: chainVertex(c.e1, k1 + 1), N: chainIn(c.e2, k2), S: chainVertex(c.e2, k2 + 1) };
    };
    const nameOf = (x: number, v: GadgetVertex): string =>
      v === 'N' || v === 'E' || v === 'S' || v === 'W' ? terminalOf(x)[v] : gadgetVertex(x, v);

    const vertices: string[] = [...g.vertices];
    const edges: Edge[] = [];
    const positions: Record<string, Point> = { ...pos };
    const labels: Record<string, string> = Object.fromEntries(g.vertices.map((v) => [v, vertexLabel(inputLayout, v)]));

    const plain = g.edges.map((_, i) => i).filter((i) => onEdge[i].length === 0);
    for (const i of plain) edges.push(g.edges[i]);

    // 交点ごとにガジェットを置く。W → E を e1 の向き、N → S を e2 の向きに合わせた斜交座標で描く（向きを保つので平面のまま）
    const gadgetParts = crossings.map((c, x) => {
      const [a1, b1] = g.edges[c.e1].map((v) => pos[v]);
      const [a2, b2] = g.edges[c.e2].map((v) => pos[v]);
      const l1 = Math.hypot(b1.x - a1.x, b1.y - a1.y);
      const l2 = Math.hypot(b2.x - a2.x, b2.y - a2.y);
      const d1 = { x: (b1.x - a1.x) / l1, y: (b1.y - a1.y) / l1 };
      const d2 = { x: (b2.x - a2.x) / l2, y: (b2.y - a2.y) / l2 };
      const place = (p: Point): Point => ({ x: c.at.x + scale * (p.x * d1.x + p.y * d2.x), y: c.at.y + scale * (p.x * d1.y + p.y * d2.y) });
      const newVertices: string[] = [];
      for (const v of INNER) {
        const id = gadgetVertex(x, v);
        newVertices.push(id);
        positions[id] = place(GADGET_POS[v]);
        labels[id] = '';
      }
      // 出口の端子（E と S）は新しい鎖の頂点。入口（W と N）は前の鎖の頂点か、辺の始点
      for (const v of ['E', 'S'] as const) {
        const id = terminalOf(x)[v];
        newVertices.push(id);
        positions[id] = place(GADGET_POS[v]);
        labels[id] = '';
      }
      const newEdges: Edge[] = GADGET_EDGES.map(([u, v]) => [nameOf(x, u), nameOf(x, v)]);
      vertices.push(...newVertices);
      edges.push(...newEdges);
      return { vertices: newVertices, edges: newEdges };
    });

    // 鎖の最後の頂点と、辺の終点を結ぶ（ここで「始点と終点は違う色」になる）
    const closing: Edge[] = g.edges.flatMap(([, b], i) => (onEdge[i].length ? [[chainVertex(i, onEdge[i].length), b] as Edge] : []));
    edges.push(...closing);

    const instance: PlanarGraphInstance = { vertices, edges, positions };
    const layoutHint: LayoutHint = { type: 'positions', positions, labels };

    const crossRefs = (c: Crossing): ElementRef[] => [eRef(...g.edges[c.e1]), eRef(...g.edges[c.e2])];
    const partRefs = (p: { vertices: string[]; edges: Edge[] }): ElementRef[] => [...p.vertices.map(vRef), ...p.edges.map(([u, v]) => eRef(u, v))];
    const [firstArr, rest] = firstAndRest(crossings.map((_, x) => x));
    const first = firstArr[0];

    const trace = [
      step(
        { ja: '頂点を円に並べ、辺を直線で描く', en: 'Place the vertices on a circle and draw straight edges' },
        {
          ja: `3本の辺が1点で交わらないよう、少しだけ位置をずらします。交わるところは ${crossings.length} か所です。`,
          en: `The positions are nudged so that no three edges meet at one point. There are ${crossings.length} crossings.`,
        },
        graphRefs(g),
        [...g.vertices.map(vRef), ...plain.map((i) => eRef(...g.edges[i]))],
      ),
      ...(first === undefined
        ? []
        : [
            step(
              { ja: '1つ目の交点を交差ガジェットに置き換える', en: 'Replace the first crossing by a crossover gadget' },
              {
                ja: '13 頂点のガジェットは、どう3色で塗っても、向かい合う端子（左と右、上と下）が同じ色になります。しかも、左右の色と上下の色は自由に選べます。2本の辺は交わる代わりに、このガジェットを通り抜けます。',
                en: 'In every 3-coloring of this 13-vertex gadget, opposite terminals (left/right, top/bottom) get the same color, and the two colors can be chosen freely. The two edges pass through the gadget instead of crossing.',
              },
              crossRefs(crossings[first]),
              partRefs(gadgetParts[first]),
            ),
          ]),
      ...(rest.length
        ? [
            step(
              { ja: '残りの交点も置き換える', en: 'Replace the other crossings' },
              {
                ja: '1本の辺が何度も交わるときは、ガジェットを鎖のようにつなぎます。前のガジェットの出口が、次のガジェットの入口になります。鎖の入口は辺の始点そのものなので、鎖はずっと始点と同じ色です。',
                en: 'An edge with several crossings becomes a chain of gadgets: the exit of one gadget is the entry of the next. The chain starts at the edge’s start vertex itself, so the whole chain has that vertex’s color.',
              },
              rest.flatMap((x) => crossRefs(crossings[x])),
              rest.flatMap((x) => partRefs(gadgetParts[x])),
            ),
          ]
        : []),
      ...(closing.length
        ? [
            step(
              { ja: '鎖の最後を辺の終点と結ぶ', en: 'Join the end of each chain to the edge’s end vertex' },
              {
                ja: '鎖の最後の頂点は始点と同じ色なので、それと終点を辺で結ぶと「始点と終点は違う色」というもとの辺の条件になります。できたグラフは辺が交わらず、3色で塗れる ⇔ もとのグラフが3色で塗れる。',
                en: 'The last chain vertex has the start vertex’s color, so joining it to the end vertex says “start and end differ”, just like the original edge. The new graph has no crossings and is 3-colorable ⇔ the original is.',
              },
              g.edges.flatMap((e, i) => (onEdge[i].length ? [eRef(...e)] : [])),
              closing.map(([u, v]) => eRef(u, v)),
            ),
          ]
        : []),
    ];
    return { instance, trace, layoutHint };
  },
  liftCertificate: (g, _b, col) => Object.fromEntries(g.vertices.map((v) => [v, col[v]])),
  pushCertificate: (g, b, col) => {
    // もう一度同じ構成を作り、鎖は始点の色、ガジェットの内側は端子の色に合う塗り方を選ぶ
    const out: ThreeColoringCertificate = { ...col };
    const colorings = gadgetColorings();
    const { crossings } = planDrawing(g);
    const gx = freshPrefix(g.vertices, 'X');
    const zx = freshPrefix(g.vertices, 'z');
    const onEdge: { x: number; t: number }[][] = g.edges.map(() => []);
    crossings.forEach((c, x) => {
      onEdge[c.e1].push({ x, t: c.t1 });
      onEdge[c.e2].push({ x, t: c.t2 });
    });
    for (const list of onEdge) list.sort((p, q) => p.t - q.t);
    onEdge.forEach((list, e) => list.forEach((_, k) => (out[`${zx}${e + 1}:${k + 1}`] = col[g.edges[e][0]])));
    crossings.forEach((c, x) => {
      const cw = col[g.edges[c.e1][0]];
      const cn = col[g.edges[c.e2][0]];
      const pick = colorings.find((m) => m.W === cw && m.N === cn);
      if (!pick) return;
      for (const v of INNER) out[`${gx}${x + 1}:${v}`] = pick[v];
    });
    return Object.fromEntries(b.vertices.map((v) => [v, out[v]]));
  },
};
