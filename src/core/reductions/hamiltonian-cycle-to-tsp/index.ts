import type { ReductionDef } from '../../types';
import { complementEdges, eRef, edgeId, graphRefs, vRef, type Edge } from '../../shared/graph';
import type { HamCycleInstance } from '../../problems/hamiltonian-cycle';
import type { TspInstance } from '../../problems/tsp';
import { REFS, param, step } from '../helpers';
import { keepLayout } from '../karp-common';

export const hamCycleToTsp: ReductionDef<HamCycleInstance, string[], TspInstance, string[]> = {
  id: 'hamiltonian-cycle-to-tsp',
  from: 'hamiltonian-cycle',
  to: 'tsp',
  name: { ja: 'ハミルトン閉路 → 巡回セールスマン', en: 'Hamiltonian Cycle → Traveling Salesman' },
  summary: {
    ja: '頂点を町にし、もとの辺は長さ 1、辺のなかった組は長さ 2 の道で結ぶ。長さ n 以下の巡回路 ⇔ 長さ 1 の道だけで回れる ⇔ ハミルトン閉路。',
    en: 'Make every pair of vertices a road: length 1 for original edges, 2 otherwise. A tour of length ≤ n uses only length-1 roads ⇔ a Hamiltonian cycle.',
  },
  blowup: { ja: '頂点は同じ、辺 n(n−1)/2（完全グラフ）', en: 'Same vertices, n(n−1)/2 edges (complete graph)' },
  references: [
    { ...REFS.gareyJohnson1979, locator: '§3.1.4 の例と [ND22]（HAMILTONIAN CIRCUIT から）' },
    { ...REFS.clrs, locator: 'Theorem 34.14（TSP is NP-complete）' },
  ],
  reduce(g, inputLayout) {
    const extra: Edge[] = complementEdges(g);
    const edges: Edge[] = [...g.edges.map(([u, v]): Edge => [u, v]), ...extra];
    const weights: Record<string, number> = {};
    for (const [u, v] of g.edges) weights[edgeId(u, v)] = 1;
    for (const [u, v] of extra) weights[edgeId(u, v)] = 2;
    const n = g.vertices.length;
    const instance: TspInstance = { vertices: [...g.vertices], edges, weights, k: n };
    return {
      instance,
      layoutHint: keepLayout(inputLayout, g.vertices),
      trace: [
        step(
          { ja: '頂点を町にし、もとの辺を長さ 1 の道にする', en: 'Vertices become cities; edges become roads of length 1' },
          {
            ja: '頂点はそのまま町として使い、もとのグラフの辺には長さ 1 を付けます。',
            en: 'Keep each vertex as a city and give every original edge length 1.',
          },
          graphRefs(g),
          [...g.vertices.map(vRef), ...g.edges.map(([u, v]) => eRef(u, v))],
        ),
        step(
          { ja: '辺のなかった組を長さ 2 の道で結ぶ', en: 'Join the remaining pairs with roads of length 2' },
          {
            ja: `巡回セールスマン問題ではどの2つの町の間にも道があるので、辺のなかった ${extra.length} 組にも道を作り、長さを 2 にします。`,
            en: `In the traveling salesman problem every two cities are joined, so add the ${extra.length} missing roads with length 2.`,
          },
          [],
          extra.map(([u, v]) => eRef(u, v)),
        ),
        step(
          { ja: '上限を町の数 n にする', en: 'Set the bound to n' },
          {
            ja: `巡回路は ${n} 本の道を使うので、長さは ${n} 以上。ちょうど ${n} になる ⇔ 長さ 1 の道（もとの辺）だけで回れる ⇔ ハミルトン閉路がある。`,
            en: `A tour uses ${n} roads, so its length is at least ${n}. It equals ${n} ⇔ it uses only length-1 roads (original edges) ⇔ a Hamiltonian cycle exists.`,
          },
          [],
          [param('k')],
        ),
      ],
    };
  },
  liftCertificate: (_g, _b, tour) => [...tour],
  pushCertificate: (_g, _b, cycle) => [...cycle],
};
