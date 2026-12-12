import type { ReductionDef } from '../../types';
import { graphRefs } from '../../shared/graph';
import type { IndependentSetInstance } from '../../problems/independent-set';
import type { VertexCoverInstance } from '../../problems/vertex-cover';
import { REFS, param, step } from '../helpers';

export const independentSetToVertexCover: ReductionDef<IndependentSetInstance, string[], VertexCoverInstance, string[]> = {
  id: 'independent-set-to-vertex-cover',
  from: 'independent-set',
  to: 'vertex-cover',
  name: { ja: '独立集合 → 頂点被覆', en: 'Independent Set → Vertex Cover' },
  summary: {
    ja: 'S が独立集合 ⇔ 残りの頂点 V∖S が頂点被覆。グラフはそのままで k を |V| − k にする。',
    en: 'S is independent ⇔ V∖S is a vertex cover. Keep the graph and replace k by |V| − k.',
  },
  blowup: { ja: '同じグラフ（大きさは変わらない）', en: 'Same graph (no growth)' },
  references: [{ ...REFS.gareyJohnson1979, locator: 'Lemma 3.1' }, REFS.karp1972],
  reduce(g, inputLayout) {
    const instance: VertexCoverInstance = { vertices: [...g.vertices], edges: g.edges.map(([u, v]) => [u, v]), k: g.vertices.length - g.k };
    const all = graphRefs(g);
    return {
      instance,
      layoutHint: inputLayout,
      trace: [
        step(
          { ja: 'グラフをそのまま使う', en: 'Keep the same graph' },
          {
            ja: '頂点も辺も変えません。独立集合 S に入らなかった頂点を集めると、どの辺も少なくとも一方の端がそこに入ります。',
            en: 'Vertices and edges are unchanged. The vertices outside an independent set S touch every edge.',
          },
          all,
          all,
        ),
        step(
          { ja: 'k を |V| − k に置き換える', en: 'Replace k by |V| − k' },
          {
            ja: `大きさ ${g.k} 以上の独立集合がある ⇔ 大きさ ${g.vertices.length} − ${g.k} = ${instance.k} 以下の頂点被覆がある。`,
            en: `An independent set of size ≥ ${g.k} exists ⇔ a vertex cover of size ≤ ${g.vertices.length} − ${g.k} = ${instance.k} exists.`,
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
  pushCertificate: (g, _b, set) => {
    const s = new Set(set);
    return g.vertices.filter((v) => !s.has(v));
  },
};
