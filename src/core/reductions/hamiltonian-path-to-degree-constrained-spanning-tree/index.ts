import type { ReductionDef } from '../../types';
import { edgeId, graphRefs } from '../../shared/graph';
import type { HamPathInstance } from '../../problems/hamiltonian-path';
import type { DegreeSpanningTreeInstance } from '../../problems/degree-constrained-spanning-tree';
import { REFS, param, step } from '../helpers';

export const hamPathToDegreeSpanningTree: ReductionDef<HamPathInstance, string[], DegreeSpanningTreeInstance, string[]> = {
  id: 'hamiltonian-path-to-degree-constrained-spanning-tree',
  from: 'hamiltonian-path',
  to: 'degree-constrained-spanning-tree',
  name: { ja: 'ハミルトン経路 → 次数制限つき全域木', en: 'Hamiltonian Path → Degree-Constrained Spanning Tree' },
  summary: {
    ja: 'グラフはそのままで k = 2 にする。どの頂点の次数も 2 以下の全域木は、全頂点を一本につないだ道そのもの。',
    en: 'Keep the graph and set k = 2. A spanning tree in which every degree is at most 2 is a single path through all vertices.',
  },
  blowup: { ja: '同じグラフ（大きさは変わらない）', en: 'Same graph (no growth)' },
  references: [{ ...REFS.gareyJohnson1979, locator: '[ND1] DEGREE-CONSTRAINED SPANNING TREE（HAMILTONIAN PATH から。K = 2）' }],
  reduce(g, inputLayout) {
    // k は頂点の数を超えられない（頂点1つなら k = 1 でも同じ）
    const k = Math.min(2, g.vertices.length);
    const instance: DegreeSpanningTreeInstance = { vertices: [...g.vertices], edges: g.edges.map(([u, v]) => [u, v]), k };
    const all = graphRefs(g);
    return {
      instance,
      layoutHint: inputLayout,
      trace: [
        step({ ja: 'グラフをそのまま使う', en: 'Keep the same graph' }, { ja: '頂点も辺も変えません。', en: 'Vertices and edges are unchanged.' }, all, all),
        step(
          { ja: 'k を 2 にする', en: 'Set k to 2' },
          {
            ja: '木の中で、どの頂点にも辺が2本以下しか接しないなら、木は枝分かれのない一本の道です。全頂点を含む一本の道は、ハミルトン経路にほかなりません。',
            en: 'If no vertex touches more than two tree edges, the tree has no branching: it is a single path. A single path through all vertices is exactly a Hamiltonian path.',
          },
          [],
          [param('k')],
        ),
      ],
    };
  },
  // 次数 2 以下の全域木（道）を、次数 1 の端からたどって頂点の列にする
  liftCertificate: (g, _b, ids) => {
    if (g.vertices.length <= 1) return [...g.vertices];
    const chosen = new Set(ids);
    const adj = new Map(g.vertices.map((v) => [v, [] as string[]]));
    for (const [u, v] of g.edges)
      if (chosen.has(edgeId(u, v))) {
        adj.get(u)?.push(v);
        adj.get(v)?.push(u);
      }
    const start = g.vertices.find((v) => adj.get(v)?.length === 1) ?? g.vertices[0];
    const order = [start];
    const seen = new Set(order);
    for (;;) {
      const next = (adj.get(order[order.length - 1]) ?? []).find((v) => !seen.has(v));
      if (next === undefined) break;
      seen.add(next);
      order.push(next);
    }
    return order;
  },
  pushCertificate: (g, _b, path) => {
    const ids = new Map(g.edges.flatMap(([u, v]) => [[`${u} ${v}`, edgeId(u, v)], [`${v} ${u}`, edgeId(u, v)]] as [string, string][]));
    return path.slice(1).map((v, i) => ids.get(`${path[i]} ${v}`) as string);
  },
};
