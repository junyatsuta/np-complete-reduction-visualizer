import type { Point, ReductionDef } from '../../types';
import { aRef, arcId, eRef, vRef, type Edge } from '../../shared/graph';
import type { VertexCoverInstance } from '../../problems/vertex-cover';
import type { KDigraph } from '../../problems/feedback-vertex-set';
import { REFS, param, step } from '../helpers';
import { inputPositions, vertexLabel } from '../karp-common';

/** Karp の ⟨u, 0⟩・⟨u, 1⟩ */
export const half = (u: string, side: 0 | 1): string => `${u}:${side}`;

export const vertexCoverToFeedbackArcSet: ReductionDef<VertexCoverInstance, string[], KDigraph, string[]> = {
  id: 'vertex-cover-to-feedback-arc-set',
  from: 'vertex-cover',
  to: 'feedback-arc-set',
  name: { ja: '頂点被覆 → フィードバック辺集合', en: 'Vertex Cover → Feedback Arc Set' },
  summary: {
    ja: '頂点 u を ⟨u,0⟩→⟨u,1⟩ の1本の有向辺に分け、辺 {u, v} を ⟨u,1⟩→⟨v,0⟩ と ⟨v,1⟩→⟨u,0⟩ にする。頂点 u を選ぶ ⇔ 有向辺 ⟨u,0⟩→⟨u,1⟩ を選ぶ。',
    en: 'Split each vertex u into the arc ⟨u,0⟩→⟨u,1⟩ and turn {u, v} into ⟨u,1⟩→⟨v,0⟩ and ⟨v,1⟩→⟨u,0⟩. Choosing u ⇔ choosing the arc ⟨u,0⟩→⟨u,1⟩.',
  },
  blowup: { ja: '頂点 2n、有向辺 n + 2m', en: '2n vertices, n + 2m arcs' },
  references: [{ ...REFS.karp1972, locator: 'p. 98（NODE COVER ∝ FEEDBACK ARC SET）' }],
  reduce(g, inputLayout) {
    const inner: Edge[] = g.vertices.map((u) => [half(u, 0), half(u, 1)]);
    const cross: Edge[] = g.edges.flatMap(([u, v]): Edge[] => [
      [half(u, 1), half(v, 0)],
      [half(v, 1), half(u, 0)],
    ]);
    const instance: KDigraph = { vertices: g.vertices.flatMap((u) => [half(u, 0), half(u, 1)]), arcs: [...inner, ...cross], k: g.k };
    const pos = inputPositions(inputLayout, g.vertices);
    const positions: Record<string, Point> = {};
    const labels: Record<string, string> = {};
    for (const u of g.vertices) {
      const p = pos[u];
      // 円の中心から外向きに、⟨u,0⟩ を内側・⟨u,1⟩ を外側に並べる
      const len = Math.hypot(p.x, p.y) || 1;
      const ox = (p.x / len) * 0.45;
      const oy = (p.y / len) * 0.45;
      positions[half(u, 0)] = { x: p.x - ox, y: p.y - oy };
      positions[half(u, 1)] = { x: p.x + ox, y: p.y + oy };
      labels[half(u, 0)] = `${vertexLabel(inputLayout, u)}·0`;
      labels[half(u, 1)] = `${vertexLabel(inputLayout, u)}·1`;
    }
    return {
      instance,
      layoutHint: { type: 'positions', positions, labels },
      trace: [
        step(
          { ja: '頂点を1本の有向辺に分ける', en: 'Split each vertex into an arc' },
          {
            ja: '頂点 u を ⟨u,0⟩（入口）と ⟨u,1⟩（出口）の2つにし、⟨u,0⟩→⟨u,1⟩ で結びます。この有向辺を選ぶことが、頂点 u を選ぶことに当たります。',
            en: 'Split u into ⟨u,0⟩ (entry) and ⟨u,1⟩ (exit) joined by ⟨u,0⟩→⟨u,1⟩. Choosing this arc stands for choosing u.',
          },
          g.vertices.map(vRef),
          [...instance.vertices.map(vRef), ...inner.map(([a, b]) => aRef(a, b))],
        ),
        step(
          { ja: '辺を出口から入口への有向辺にする', en: 'Edges run from exits to entries' },
          {
            ja: '辺 {u, v} から ⟨u,1⟩→⟨v,0⟩ と ⟨v,1⟩→⟨u,0⟩ を作ります。⟨u,0⟩→⟨u,1⟩→⟨v,0⟩→⟨v,1⟩→⟨u,0⟩ が閉路になり、これを切るには u か v の分の辺が要ります。',
            en: 'The edge {u, v} gives ⟨u,1⟩→⟨v,0⟩ and ⟨v,1⟩→⟨u,0⟩. Then ⟨u,0⟩→⟨u,1⟩→⟨v,0⟩→⟨v,1⟩→⟨u,0⟩ is a cycle, and breaking it needs an arc belonging to u or v.',
          },
          g.edges.map(([u, v]) => eRef(u, v)),
          cross.map(([a, b]) => aRef(a, b)),
        ),
        step(
          { ja: 'k はそのまま', en: 'Keep k' },
          {
            ja: `辺 ⟨u,1⟩→⟨v,0⟩ を選んでも、代わりに ⟨v,0⟩→⟨v,1⟩ を選べば切れる閉路は減りません。だから ${g.k} 本以下で閉路を切る ⇔ ${g.k} 個以下の頂点で辺を押さえる。`,
            en: `Swapping a chosen ⟨u,1⟩→⟨v,0⟩ for ⟨v,0⟩→⟨v,1⟩ breaks no fewer cycles. So ${g.k} arcs can break every cycle ⇔ ${g.k} vertices cover every edge.`,
          },
          [param('k')],
          [param('k')],
        ),
      ],
    };
  },
  // ⟨u,0⟩→⟨u,1⟩ なら u、⟨u,1⟩→⟨v,0⟩ なら v（その閉路は ⟨v,0⟩→⟨v,1⟩ も必ず通る）
  liftCertificate: (g, _b, ids) => {
    const owner = new Map<string, string>();
    for (const u of g.vertices) owner.set(arcId(half(u, 0), half(u, 1)), u);
    for (const [u, v] of g.edges) {
      owner.set(arcId(half(u, 1), half(v, 0)), v);
      owner.set(arcId(half(v, 1), half(u, 0)), u);
    }
    const picked = new Set(ids.map((id) => owner.get(id)).filter((x): x is string => x !== undefined));
    return g.vertices.filter((v) => picked.has(v));
  },
  pushCertificate: (_g, _b, cover) => cover.map((u) => arcId(half(u, 0), half(u, 1))),
};
