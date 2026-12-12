import type { ReductionDef } from '../../types';
import { aRef, eRef, vRef, type Edge } from '../../shared/graph';
import type { VertexCoverInstance } from '../../problems/vertex-cover';
import type { KDigraph } from '../../problems/feedback-vertex-set';
import { REFS, param, step } from '../helpers';
import { keepLayout } from '../karp-common';

export const vertexCoverToFeedbackVertexSet: ReductionDef<VertexCoverInstance, string[], KDigraph, string[]> = {
  id: 'vertex-cover-to-feedback-vertex-set',
  from: 'vertex-cover',
  to: 'feedback-vertex-set',
  name: { ja: '頂点被覆 → フィードバック頂点集合', en: 'Vertex Cover → Feedback Vertex Set' },
  summary: {
    ja: '辺 {u, v} を両向きの有向辺 u→v・v→u にする。各辺が長さ 2 の閉路になるので、閉路をすべて切る頂点 ⇔ すべての辺に接する頂点。',
    en: 'Replace every edge {u, v} by the two arcs u→v and v→u. Each edge becomes a 2-cycle, so vertices that break every cycle ⇔ vertices that touch every edge.',
  },
  blowup: { ja: '頂点 n、有向辺 2m', en: 'n vertices, 2m arcs' },
  references: [{ ...REFS.karp1972, locator: 'p. 98（NODE COVER ∝ FEEDBACK NODE SET）' }],
  reduce(g, inputLayout) {
    const arcs: Edge[] = g.edges.flatMap(([u, v]): Edge[] => [
      [u, v],
      [v, u],
    ]);
    const instance: KDigraph = { vertices: [...g.vertices], arcs, k: g.k };
    return {
      instance,
      layoutHint: keepLayout(inputLayout, g.vertices),
      trace: [
        step(
          { ja: '辺を両向きの有向辺にする', en: 'Each edge becomes two opposite arcs' },
          {
            ja: '頂点はそのまま。辺 {u, v} を u→v と v→u の2本にします。どの有向閉路も、どこかで辺 {u, v} を通るので、u か v を取り除けば切れます。',
            en: 'Keep the vertices and turn {u, v} into u→v and v→u. Every directed cycle runs along some edge {u, v}, so removing u or v breaks it.',
          },
          [...g.vertices.map(vRef), ...g.edges.map(([u, v]) => eRef(u, v))],
          [...g.vertices.map(vRef), ...arcs.map(([u, v]) => aRef(u, v))],
        ),
        step(
          { ja: 'k はそのまま', en: 'Keep k' },
          { ja: `${g.k} 個以下の頂点で辺を押さえる ⇔ ${g.k} 個以下の頂点を取り除いて閉路をなくす。`, en: `At most ${g.k} vertices cover the edges ⇔ removing at most ${g.k} vertices leaves no cycle.` },
          [param('k')],
          [param('k')],
        ),
      ],
    };
  },
  liftCertificate: (_g, _b, s) => [...s],
  pushCertificate: (_g, _b, c) => [...c],
};
