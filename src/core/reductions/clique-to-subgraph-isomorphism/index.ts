import type { LayoutHint, Point, ReductionDef } from '../../types';
import { eRef, graphRefs, vRef, type Edge } from '../../shared/graph';
import type { CliqueInstance } from '../../problems/clique';
import type { SubgraphIsoCertificate, SubgraphIsoInstance } from '../../problems/subgraph-isomorphism';
import { REFS, param, step } from '../helpers';
import { keepLayout } from '../karp-common';

/** H の頂点ID。G の頂点と重ならないよう、必要なら印を重ねる */
function patternIds(g: CliqueInstance): string[] {
  const taken = new Set(g.vertices);
  let prefix = 'H';
  while (Array.from({ length: g.k }, (_, i) => `${prefix}${i + 1}`).some((id) => taken.has(id))) prefix += "'";
  return Array.from({ length: g.k }, (_, i) => `${prefix}${i + 1}`);
}

export const cliqueToSubgraphIsomorphism: ReductionDef<CliqueInstance, string[], SubgraphIsoInstance, SubgraphIsoCertificate> = {
  id: 'clique-to-subgraph-isomorphism',
  from: 'clique',
  to: 'subgraph-isomorphism',
  name: { ja: 'クリーク → 部分グラフ同型', en: 'Clique → Subgraph Isomorphism' },
  summary: {
    ja: 'パターン H を k 頂点の完全グラフにし、G はもとのグラフのままにする。G が H と同じ形の部分グラフを含む ⇔ k 頂点のクリークがある。',
    en: 'Let the pattern H be the complete graph on k vertices and keep G as it is. G contains a copy of H ⇔ G has a k-clique.',
  },
  blowup: { ja: 'G はそのまま、H は頂点 k・辺 k(k−1)/2', en: 'G unchanged; H has k vertices and k(k−1)/2 edges' },
  references: [{ ...REFS.gareyJohnson1979, locator: '[GT48] SUBGRAPH ISOMORPHISM（CLIQUE から。H を完全グラフにする）' }],
  reduce(g, inputLayout) {
    const h = patternIds(g);
    const hEdges: Edge[] = [];
    for (let i = 0; i < h.length; i++) for (let j = i + 1; j < h.length; j++) hEdges.push([h[i], h[j]]);
    const instance: SubgraphIsoInstance = {
      vertices: [...h, ...g.vertices],
      edges: [...hEdges, ...g.edges.map(([u, v]): Edge => [u, v])],
      pattern: h,
    };

    // G はもとの配置のまま。H は G の左に小さな円で置く
    const base = keepLayout(inputLayout, g.vertices);
    const positions: Record<string, Point> = base.type === 'positions' ? { ...base.positions } : {};
    const labels: Record<string, string> = base.type === 'positions' ? { ...base.labels } : {};
    const xs = g.vertices.map((v) => positions[v]?.x ?? 0);
    const ys = g.vertices.map((v) => positions[v]?.y ?? 0);
    const minX = xs.length ? Math.min(...xs) : 0;
    const midY = ys.length ? (Math.min(...ys) + Math.max(...ys)) / 2 : 0;
    const r = h.length <= 1 ? 0 : Math.max(0.9, h.length / 4);
    const cx = minX - r - 2.4;
    h.forEach((p, i) => {
      const a = (2 * Math.PI * i) / Math.max(1, h.length) - Math.PI / 2;
      positions[p] = { x: cx + r * Math.cos(a), y: midY + r * Math.sin(a) };
      labels[p] = p;
    });
    const layoutHint: LayoutHint = {
      type: 'positions',
      positions,
      labels,
      groups: [
        ...(h.length ? [{ id: 'H', label: 'H', members: h }] : []),
        ...(g.vertices.length ? [{ id: 'G', label: 'G', members: g.vertices }] : []),
      ],
    };

    return {
      instance,
      layoutHint,
      trace: [
        step(
          { ja: 'G はもとのグラフのまま', en: 'Keep the graph as G' },
          {
            ja: '頂点も辺も変えずに、もとのグラフを「探す場所」G にします。',
            en: 'The original graph, unchanged, becomes the host graph G.',
          },
          graphRefs(g),
          graphRefs(g),
        ),
        step(
          { ja: `パターン H を ${g.k} 頂点の完全グラフにする`, en: `Make the pattern H the complete graph on ${g.k} vertices` },
          {
            ja: `どの2頂点も辺で結んだ ${g.k} 頂点のグラフ（辺 ${hEdges.length} 本）を H にします。G の中に H と同じ形があれば、その ${g.k} 頂点はどの2つも結ばれているのでクリークです。逆にクリークがあれば、H をそこへ重ねられます。`,
            en: `H joins every pair of its ${g.k} vertices (${hEdges.length} edges). A copy of H in G is ${g.k} pairwise adjacent vertices, i.e. a clique, and any k-clique gives a copy of H.`,
          },
          [param('k')],
          [...h.map(vRef), ...hEdges.map(([u, v]) => eRef(u, v))],
        ),
      ],
    };
  },
  liftCertificate: (_g, b, f) => b.pattern.map((p) => f[p]),
  pushCertificate: (g, b, clique) => Object.fromEntries(b.pattern.map((p, i) => [p, clique[i]])),
};
