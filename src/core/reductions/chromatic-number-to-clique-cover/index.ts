import type { ReductionDef } from '../../types';
import { complementEdges, eRef, graphRefs, vRef } from '../../shared/graph';
import type { ChromaticNumberInstance, ColoringCertificate } from '../../problems/chromatic-number';
import type { CliqueCoverInstance } from '../../problems/clique-cover';
import { REFS, param, step } from '../helpers';
import { keepLayout } from '../karp-common';

export const chromaticNumberToCliqueCover: ReductionDef<ChromaticNumberInstance, ColoringCertificate, CliqueCoverInstance, ColoringCertificate> = {
  id: 'chromatic-number-to-clique-cover',
  from: 'chromatic-number',
  to: 'clique-cover',
  name: { ja: '彩色数 → クリーク被覆', en: 'Chromatic Number → Clique Cover' },
  summary: {
    ja: '補グラフを作り、ℓ = k にする。同じ色の頂点（どれも隣り合わない）は、補グラフではクリークになる。',
    en: 'Take the complement graph and set ℓ = k. Vertices of one color (pairwise non-adjacent) form a clique in the complement.',
  },
  blowup: { ja: '頂点は同じ、辺 ≤ n(n−1)/2', en: 'Same vertices, ≤ n(n−1)/2 edges' },
  references: [{ ...REFS.karp1972, locator: 'p. 99（CHROMATIC NUMBER ∝ CLIQUE COVER）' }],
  reduce(g, inputLayout) {
    const edges = complementEdges(g);
    const instance: CliqueCoverInstance = { vertices: [...g.vertices], edges, k: g.k };
    return {
      instance,
      layoutHint: keepLayout(inputLayout, g.vertices),
      trace: [
        step(
          { ja: '補グラフを作る', en: 'Take the complement' },
          {
            ja: '辺のあるなしを入れ替えます。同じ色に塗れる頂点の組（どの2つも隣り合わない）は、補グラフではどの2つも隣り合う組、つまりクリークです。',
            en: 'Swap edges and non-edges. A color class (no two adjacent) becomes a set where every two are adjacent: a clique.',
          },
          graphRefs(g),
          [...g.vertices.map(vRef), ...edges.map(([u, v]) => eRef(u, v))],
        ),
        step(
          { ja: 'ℓ を k にする', en: 'Set ℓ = k' },
          { ja: `${g.k} 色で塗れる ⇔ 補グラフの頂点を ${g.k} 個以下のクリークに分けられる。`, en: `${g.k}-colorable ⇔ the complement splits into at most ${g.k} cliques.` },
          [param('k')],
          [param('k')],
        ),
      ],
    };
  },
  liftCertificate: (_g, _b, cls) => ({ ...cls }),
  pushCertificate: (_g, _b, col) => ({ ...col }),
};
