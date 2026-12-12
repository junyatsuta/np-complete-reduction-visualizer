/** 独立集合 ⇔ 補グラフのクリーク（どちら向きも同じ構成） */
import type { LayoutHint, ProblemId, ReductionDef } from '../types';
import { complementEdges, eRef, vRef, type Graph } from '../shared/graph';
import { REFS, param, step } from './helpers';

type KGraph = Graph & { k: number };

export function complementReduction(
  id: string,
  from: ProblemId,
  to: ProblemId,
  names: { from: { ja: string; en: string }; to: { ja: string; en: string } },
): ReductionDef<KGraph, string[], KGraph, string[]> {
  return {
    id,
    from,
    to,
    name: { ja: `${names.from.ja} → ${names.to.ja}`, en: `${names.from.en} → ${names.to.en}` },
    summary: {
      ja: `補グラフ（辺のある組とない組を入れ替えたグラフ）を作る。元の${names.from.ja} ⇔ 補グラフの${names.to.ja}。`,
      en: `Take the complement graph (swap edges and non-edges). A ${names.from.en.toLowerCase()} ⇔ a ${names.to.en.toLowerCase()} in the complement.`,
    },
    blowup: { ja: '頂点は同じ、辺 ≤ n(n−1)/2', en: 'Same vertices, ≤ n(n−1)/2 edges' },
    references: [{ ...REFS.gareyJohnson1979, locator: 'Lemma 3.1' }, REFS.karp1972],
    reduce(g, inputLayout?: LayoutHint) {
      const edges = complementEdges(g);
      const instance: KGraph = { vertices: [...g.vertices], edges, k: g.k };
      return {
        instance,
        layoutHint: inputLayout,
        trace: [
          step(
            { ja: '頂点をそのまま写す', en: 'Copy the vertices' },
            { ja: '頂点は同じものを使います。', en: 'The vertex set is unchanged.' },
            g.vertices.map(vRef),
            g.vertices.map(vRef),
          ),
          step(
            { ja: '辺を反転する（補グラフ）', en: 'Flip the edges (complement graph)' },
            {
              ja: `元のグラフで辺がなかった頂点の組すべてに辺を張り、元の辺は捨てます（${g.edges.length} 本 → ${edges.length} 本）。`,
              en: `Connect exactly the pairs that were NOT adjacent and drop the old edges (${g.edges.length} → ${edges.length} edges).`,
            },
            g.edges.map(([u, v]) => eRef(u, v)),
            edges.map(([u, v]) => eRef(u, v)),
          ),
          step(
            { ja: 'k はそのまま', en: 'Keep k' },
            {
              ja: `互いに結ばれていない ${g.k} 頂点は、補グラフではすべて結ばれた ${g.k} 頂点になります。`,
              en: `${g.k} pairwise non-adjacent vertices become ${g.k} pairwise adjacent vertices in the complement, and vice versa.`,
            },
            [param('k')],
            [param('k')],
          ),
        ],
      };
    },
    liftCertificate: (_a, _b, s) => [...s],
    pushCertificate: (_a, _b, s) => [...s],
  };
}
