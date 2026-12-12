import type { Point, ReductionDef } from '../../types';
import { adjacency, eRef, graphRefs, vRef, type Edge } from '../../shared/graph';
import type { VertexCoverInstance } from '../../problems/vertex-cover';
import type { DominatingSetInstance } from '../../problems/dominating-set';
import { REFS, param, step } from '../helpers';
import { edgeLabel, inputPositions, vertexLabel } from '../karp-common';

/** 辺 {u, v} の中点に置く新しい頂点 */
export const midVertex = (u: string, v: string): string => `${u}~${v}`;

const isolatedOf = (g: VertexCoverInstance): string[] => {
  const adj = adjacency(g);
  return g.vertices.filter((v) => (adj.get(v)?.size ?? 0) === 0);
};

export const vertexCoverToDominatingSet: ReductionDef<VertexCoverInstance, string[], DominatingSetInstance, string[]> = {
  id: 'vertex-cover-to-dominating-set',
  from: 'vertex-cover',
  to: 'dominating-set',
  name: { ja: '頂点被覆 → 支配集合', en: 'Vertex Cover → Dominating Set' },
  summary: {
    ja: '辺 {u, v} ごとに、u と v の両方とだけ結んだ新しい頂点を足す。新しい頂点を支配するには u か v を選ぶしかないので、支配集合は辺を押さえる。',
    en: 'For each edge {u, v} add a new vertex joined to u and v only. Dominating it requires u or v, so a dominating set covers every edge.',
  },
  blowup: { ja: '頂点 n + m、辺 3m', en: 'n + m vertices, 3m edges' },
  references: [{ ...REFS.gareyJohnson1979, locator: '[GT2] DOMINATING SET（VERTEX COVER から）' }],
  reduce(g, inputLayout) {
    const isolated = isolatedOf(g);
    const mids = g.edges.map(([u, v]) => midVertex(u, v));
    const added: Edge[] = g.edges.flatMap(([u, v]): Edge[] => [
      [midVertex(u, v), u],
      [midVertex(u, v), v],
    ]);
    const instance: DominatingSetInstance = {
      vertices: [...g.vertices, ...mids],
      edges: [...g.edges.map(([u, v]): Edge => [u, v]), ...added],
      // k + （辺のない頂点の数）。頂点の数を超えるときは、どちらの問題も自明に「はい」なので頂点の数にそろえる
      k: Math.min(g.k + isolated.length, g.vertices.length + g.edges.length),
    };
    const base = inputPositions(inputLayout, g.vertices);
    const positions: Record<string, Point> = { ...base };
    const labels: Record<string, string> = Object.fromEntries(g.vertices.map((v) => [v, vertexLabel(inputLayout, v)]));
    // 新しい頂点は辺の中点から少し外側にずらして、もとの辺と重ならないようにする
    const cx = g.vertices.reduce((s, v) => s + base[v].x, 0) / Math.max(1, g.vertices.length);
    const cy = g.vertices.reduce((s, v) => s + base[v].y, 0) / Math.max(1, g.vertices.length);
    for (const [u, v] of g.edges) {
      const mx = (base[u].x + base[v].x) / 2;
      const my = (base[u].y + base[v].y) / 2;
      const dx = base[v].x - base[u].x;
      const dy = base[v].y - base[u].y;
      const len = Math.hypot(dx, dy) || 1;
      let nx = -dy / len;
      let ny = dx / len;
      if ((mx - cx) * nx + (my - cy) * ny < 0) {
        nx = -nx;
        ny = -ny;
      }
      positions[midVertex(u, v)] = { x: mx + nx * 0.55, y: my + ny * 0.55 };
      labels[midVertex(u, v)] = '';
    }
    const trace = [
      step(
        { ja: 'もとのグラフを写す', en: 'Copy the graph' },
        { ja: '頂点と辺はそのまま使います。', en: 'Keep every vertex and edge.' },
        graphRefs(g),
        [...g.vertices.map(vRef), ...g.edges.map(([u, v]) => eRef(u, v))],
      ),
      step(
        { ja: '辺ごとに、両端とだけ結んだ頂点を足す', en: 'Add a vertex per edge, joined to both ends' },
        {
          ja: `${g.edges.map(([u, v]) => edgeLabel(inputLayout, u, v)).slice(0, 3).join('、')}${g.edges.length > 3 ? ' など' : ''}の辺ごとに、新しい頂点を作って両端とだけ結びます。新しい頂点を支配できるのは、自分自身か両端だけです。自分自身を選んでも、代わりに端の一方を選べば損はしません。`,
          en: 'For every edge create a new vertex joined only to its two ends. Only the vertex itself or the two ends can dominate it, and choosing an end instead is never worse.',
        },
        g.edges.map(([u, v]) => eRef(u, v)),
        [...mids.map(vRef), ...added.map(([u, v]) => eRef(u, v))],
      ),
      step(
        { ja: 'k を決める', en: 'Set k' },
        {
          ja:
            isolated.length > 0
              ? `辺のない頂点（${isolated.map((v) => vertexLabel(inputLayout, v)).join('、')}）は自分で自分を支配するしかないので、その数 ${isolated.length} を足して k = ${g.k} + ${isolated.length} = ${instance.k} にします。`
              : `k はそのまま ${g.k}。大きさ ${g.k} 以下の頂点被覆 ⇔ 大きさ ${g.k} 以下の支配集合。`,
          en:
            isolated.length > 0
              ? `Vertices with no edges can only dominate themselves, so add their number: k = ${g.k} + ${isolated.length} = ${instance.k}.`
              : `Keep k = ${g.k}. A vertex cover of size ≤ ${g.k} ⇔ a dominating set of size ≤ ${g.k}.`,
        },
        [param('k'), ...isolated.map(vRef)],
        [param('k')],
      ),
    ];
    return { instance, trace, layoutHint: { type: 'positions', positions, labels } };
  },
  liftCertificate(g, _b, dom) {
    const isolated = new Set(isolatedOf(g));
    const byMid = new Map(g.edges.map(([u, v]) => [midVertex(u, v), u]));
    const out = new Set<string>();
    for (const v of dom) {
      const w = byMid.get(v) ?? v;
      if (!isolated.has(w)) out.add(w);
    }
    return g.vertices.filter((v) => out.has(v));
  },
  pushCertificate(g, _b, cover) {
    return [...new Set([...cover, ...isolatedOf(g)])];
  },
};
