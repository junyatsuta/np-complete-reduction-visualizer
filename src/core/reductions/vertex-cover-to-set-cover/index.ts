import type { ElementRef, ReductionDef } from '../../types';
import { edgeId, eRef, vRef } from '../../shared/graph';
import type { VertexCoverInstance } from '../../problems/vertex-cover';
import type { SetCoverInstance } from '../../problems/set-cover';
import { REFS, firstAndRest, param, step } from '../helpers';
import { edgeLabel, vertexLabel } from '../karp-common';

export const vertexCoverToSetCover: ReductionDef<VertexCoverInstance, string[], SetCoverInstance, string[]> = {
  id: 'vertex-cover-to-set-cover',
  from: 'vertex-cover',
  to: 'set-cover',
  name: { ja: '頂点被覆 → 集合被覆', en: 'Vertex Cover → Set Cover' },
  summary: {
    ja: '辺を要素にし、頂点 j ごとに「j に接する辺」の集合 S_j を作る。k 個の頂点で辺を押さえる ⇔ k 個の集合で要素を覆う。',
    en: 'Edges become elements, and each vertex j gives the set S_j of edges touching it. Covering edges with k vertices ⇔ covering elements with k sets.',
  },
  blowup: { ja: '要素 m 個、集合 n 個', en: 'm elements, n sets' },
  references: [{ ...REFS.karp1972, locator: 'p. 98（NODE COVER ∝ SET COVERING）' }],
  reduce(g, inputLayout) {
    const instance: SetCoverInstance = {
      universe: g.edges.map(([u, v]) => edgeId(u, v)),
      sets: g.vertices.map((v) => ({ id: v, members: g.edges.filter((e) => e.includes(v)).map(([a, b]) => edgeId(a, b)) })),
      k: g.k,
    };
    const labels: Record<string, string> = {};
    for (const [u, v] of g.edges) labels[edgeId(u, v)] = edgeLabel(inputLayout, u, v);
    for (const v of g.vertices) labels[v] = `S${vertexLabel(inputLayout, v)}`;
    const setRef = (v: string): ElementRef => ({ kind: 'item', id: v });
    const [first, rest] = firstAndRest(g.vertices);
    return {
      instance,
      layoutHint: { type: 'labels', labels },
      trace: [
        step(
          { ja: '辺を要素にする', en: 'Edges become elements' },
          { ja: `覆いたいものは辺です。辺 ${g.edges.length} 本をそれぞれ要素にします。`, en: `What must be covered are the edges: each of the ${g.edges.length} edges becomes an element.` },
          g.edges.map(([u, v]) => eRef(u, v)),
          g.edges.map(([u, v]): ElementRef => ({ kind: 'vertex', id: edgeId(u, v) })),
        ),
        step(
          { ja: '頂点ごとに「接する辺」の集合を作る', en: 'For each vertex, the set of its edges' },
          {
            ja: '頂点を選ぶことは、その頂点に接する辺をまとめて押さえることです。それをそのまま集合にします。',
            en: 'Choosing a vertex takes care of every edge touching it, so that bundle of edges becomes a set.',
          },
          first.map(vRef),
          first.map(setRef),
        ),
        ...(rest.length
          ? [
              step(
                { ja: '残りの頂点も同じように', en: 'The same for the other vertices' },
                { ja: '接する辺のない頂点からは、空の集合ができます。', en: 'A vertex with no edges gives an empty set.' },
                rest.map(vRef),
                rest.map(setRef),
              ),
            ]
          : []),
        step(
          { ja: 'k はそのまま', en: 'Keep k' },
          { ja: `${g.k} 個以下の頂点で辺を押さえる ⇔ ${g.k} 個以下の集合で全要素を覆う。`, en: `At most ${g.k} vertices cover the edges ⇔ at most ${g.k} sets cover the elements.` },
          [param('k')],
          [param('k')],
        ),
      ],
    };
  },
  liftCertificate: (_g, _b, ids) => [...ids],
  pushCertificate: (_g, _b, cover) => [...cover],
};
