import type { ReductionDef } from '../../types';
import { graphRefs } from '../../shared/graph';
import type { VertexCoverInstance } from '../../problems/vertex-cover';
import type { IndependentSetInstance } from '../../problems/independent-set';
import { REFS, param, step } from '../helpers';

export const vertexCoverToIndependentSet: ReductionDef<VertexCoverInstance, string[], IndependentSetInstance, string[]> = {
  id: 'vertex-cover-to-independent-set',
  from: 'vertex-cover',
  to: 'independent-set',
  name: { ja: '頂点被覆 → 独立集合', en: 'Vertex Cover → Independent Set' },
  summary: {
    ja: 'C が頂点被覆 ⇔ 残りの頂点 V∖C が独立集合。グラフはそのままで k を |V| − k にする。',
    en: 'C is a vertex cover ⇔ V∖C is independent. Keep the graph and replace k by |V| − k.',
  },
  blowup: { ja: '同じグラフ（大きさは変わらない）', en: 'Same graph (no growth)' },
  references: [{ ...REFS.gareyJohnson1979, locator: 'Lemma 3.1（VC・独立集合・クリークの言い換え）' }],
  reduce(g, inputLayout) {
    const instance: IndependentSetInstance = { vertices: [...g.vertices], edges: g.edges.map(([u, v]) => [u, v]), k: g.vertices.length - g.k };
    const all = graphRefs(g);
    return {
      instance,
      layoutHint: inputLayout,
      trace: [
        step(
          { ja: 'グラフをそのまま使う', en: 'Keep the same graph' },
          {
            ja: '頂点も辺も変えません。頂点被覆 C はどの辺の端も押さえるので、C に入らなかった頂点どうしの間には辺がありません。',
            en: 'Vertices and edges are unchanged. A vertex cover C touches every edge, so no edge joins two vertices outside C.',
          },
          all,
          all,
        ),
        step(
          { ja: 'k を |V| − k に置き換える', en: 'Replace k by |V| − k' },
          {
            ja: `大きさ ${g.k} 以下の頂点被覆がある ⇔ 大きさ ${g.vertices.length} − ${g.k} = ${instance.k} 以上の独立集合がある。`,
            en: `A vertex cover of size ≤ ${g.k} exists ⇔ an independent set of size ≥ ${g.vertices.length} − ${g.k} = ${instance.k} exists.`,
          },
          [param('k')],
          [param('k')],
        ),
      ],
    };
  },
  liftCertificate: (g, _b, set) => {
    const s = new Set(set);
    return g.vertices.filter((v) => !s.has(v));
  },
  pushCertificate: (g, _b, cover) => {
    const c = new Set(cover);
    return g.vertices.filter((v) => !c.has(v));
  },
};
