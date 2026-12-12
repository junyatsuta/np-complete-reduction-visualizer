import type { ReductionDef } from '../../types';
import { complementEdges, eRef, graphRefs, vRef } from '../../shared/graph';
import type { VertexCoverInstance } from '../../problems/vertex-cover';
import type { CliqueInstance } from '../../problems/clique';
import { REFS, param, step } from '../helpers';
import { keepLayout } from '../karp-common';

export const vertexCoverToClique: ReductionDef<VertexCoverInstance, string[], CliqueInstance, string[]> = {
  id: 'vertex-cover-to-clique',
  from: 'vertex-cover',
  to: 'clique',
  name: { ja: '頂点被覆 → クリーク', en: 'Vertex Cover → Clique' },
  summary: {
    ja: '補グラフを作り、k を |V| − k にする。C が頂点被覆 ⇔ V∖C が補グラフのクリーク。',
    en: 'Take the complement graph and set k to |V| − k. C covers every edge ⇔ V∖C is a clique of the complement.',
  },
  blowup: { ja: '頂点は同じ、辺 ≤ n(n−1)/2', en: 'Same vertices, ≤ n(n−1)/2 edges' },
  references: [{ ...REFS.gareyJohnson1979, locator: 'Lemma 3.1（VC・独立集合・クリークの言い換え）' }],
  reduce(g, inputLayout) {
    const edges = complementEdges(g);
    const instance: CliqueInstance = { vertices: [...g.vertices], edges, k: g.vertices.length - g.k };
    return {
      instance,
      layoutHint: keepLayout(inputLayout, g.vertices),
      trace: [
        step(
          { ja: '補グラフを作る', en: 'Take the complement' },
          {
            ja: '頂点はそのまま。もとのグラフで辺のなかった2頂点を辺で結び、あった辺は消します。頂点被覆の外の頂点どうしは、もとのグラフでは結ばれていないので、補グラフではすべて結ばれます。',
            en: 'Keep the vertices. Join every pair that was not adjacent and drop the original edges. Vertices outside a vertex cover were pairwise non-adjacent, so they are pairwise adjacent in the complement.',
          },
          graphRefs(g),
          [...g.vertices.map(vRef), ...edges.map(([u, v]) => eRef(u, v))],
        ),
        step(
          { ja: 'k を |V| − k にする', en: 'Set k to |V| − k' },
          {
            ja: `大きさ ${g.k} 以下の頂点被覆 ⇔ 補グラフの大きさ ${g.vertices.length} − ${g.k} = ${instance.k} 以上のクリーク。`,
            en: `A vertex cover of size ≤ ${g.k} ⇔ a clique of size ≥ ${g.vertices.length} − ${g.k} = ${instance.k} in the complement.`,
          },
          [param('k')],
          [param('k')],
        ),
      ],
    };
  },
  liftCertificate: (g, _b, clique) => {
    const k = new Set(clique);
    return g.vertices.filter((v) => !k.has(v));
  },
  pushCertificate: (g, _b, cover) => {
    const c = new Set(cover);
    return g.vertices.filter((v) => !c.has(v));
  },
};
