import type { ReductionDef } from '../../types';
import { complementEdges, eRef, graphRefs, vRef } from '../../shared/graph';
import type { CliqueInstance } from '../../problems/clique';
import type { VertexCoverInstance } from '../../problems/vertex-cover';
import { REFS, param, step } from '../helpers';
import { keepLayout } from '../karp-common';

export const cliqueToVertexCover: ReductionDef<CliqueInstance, string[], VertexCoverInstance, string[]> = {
  id: 'clique-to-vertex-cover',
  from: 'clique',
  to: 'vertex-cover',
  name: { ja: 'クリーク → 頂点被覆', en: 'Clique → Vertex Cover' },
  summary: {
    ja: '補グラフ（辺のあるなしを入れ替えたグラフ）を作り、ℓ = |V| − k にする。K がクリーク ⇔ V∖K が補グラフの頂点被覆。',
    en: 'Take the complement graph and set ℓ = |V| − k. K is a clique ⇔ V∖K covers every edge of the complement.',
  },
  blowup: { ja: '頂点は同じ、辺 ≤ n(n−1)/2', en: 'Same vertices, ≤ n(n−1)/2 edges' },
  references: [{ ...REFS.karp1972, locator: 'p. 98（CLIQUE ∝ NODE COVER）' }, { ...REFS.gareyJohnson1979, locator: 'Lemma 3.1' }],
  reduce(g, inputLayout) {
    const edges = complementEdges(g);
    const instance: VertexCoverInstance = { vertices: [...g.vertices], edges, k: g.vertices.length - g.k };
    return {
      instance,
      layoutHint: keepLayout(inputLayout, g.vertices),
      trace: [
        step(
          { ja: '補グラフを作る', en: 'Take the complement' },
          {
            ja: '頂点はそのまま。もとのグラフで辺のなかった2頂点を辺で結び、あった辺は消します。クリークの中の2頂点の間には、補グラフでは辺がありません。',
            en: 'Keep the vertices. Join every pair that was not adjacent and drop the original edges. Inside a clique, the complement has no edges.',
          },
          graphRefs(g),
          [...g.vertices.map(vRef), ...edges.map(([u, v]) => eRef(u, v))],
        ),
        step(
          { ja: 'ℓ を |V| − k にする', en: 'Set ℓ = |V| − k' },
          {
            ja: `補グラフのどの辺も、クリークの外の頂点に少なくとも一方の端があります。大きさ ${g.k} のクリーク ⇔ 大きさ ${g.vertices.length} − ${g.k} = ${instance.k} 以下の頂点被覆。`,
            en: `Every edge of the complement has an end outside the clique. A clique of size ${g.k} ⇔ a vertex cover of size ≤ ${g.vertices.length} − ${g.k} = ${instance.k}.`,
          },
          [param('k')],
          [param('k')],
        ),
      ],
    };
  },
  liftCertificate: (g, _b, cover) => {
    const c = new Set(cover);
    return g.vertices.filter((v) => !c.has(v));
  },
  pushCertificate: (g, _b, clique) => {
    const k = new Set(clique);
    return g.vertices.filter((v) => !k.has(v));
  },
};
