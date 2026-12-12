import type { ReductionDef } from '../../types';
import { graphRefs } from '../../shared/graph';
import type { HamPathInstance } from '../../problems/hamiltonian-path';
import type { LongestPathInstance } from '../../problems/longest-path';
import { REFS, param, step } from '../helpers';

export const hamPathToLongestPath: ReductionDef<HamPathInstance, string[], LongestPathInstance, string[]> = {
  id: 'hamiltonian-path-to-longest-path',
  from: 'hamiltonian-path',
  to: 'longest-path',
  name: { ja: 'ハミルトン経路 → 最長路', en: 'Hamiltonian Path → Longest Path' },
  summary: {
    ja: 'グラフはそのままで k = 頂点の数 − 1 にする。辺を n − 1 本たどる道は、全頂点を1回ずつ通る道そのもの。',
    en: 'Keep the graph and set k = n − 1. A simple path with n − 1 edges visits every vertex exactly once.',
  },
  blowup: { ja: '同じグラフ（大きさは変わらない）', en: 'Same graph (no growth)' },
  references: [{ ...REFS.gareyJohnson1979, locator: '[ND29] LONGEST PATH（HAMILTONIAN PATH の特別な場合として）' }],
  reduce(g, inputLayout) {
    const k = Math.max(0, g.vertices.length - 1);
    const instance: LongestPathInstance = { vertices: [...g.vertices], edges: g.edges.map(([u, v]) => [u, v]), k };
    const all = graphRefs(g);
    return {
      instance,
      layoutHint: inputLayout,
      trace: [
        step(
          { ja: 'グラフをそのまま使う', en: 'Keep the same graph' },
          { ja: '頂点も辺も変えません。', en: 'Vertices and edges are unchanged.' },
          all,
          all,
        ),
        step(
          { ja: 'k を頂点の数 − 1 にする', en: 'Set k to n − 1' },
          {
            ja: `同じ頂点を2度通らない道は、辺を最大でも ${k} 本しか使えません。ちょうど ${k} 本使えるのは、全 ${g.vertices.length} 頂点を通るとき（ハミルトン経路）だけです。`,
            en: `A simple path has at most ${k} edges, and has exactly ${k} only when it passes through all ${g.vertices.length} vertices — a Hamiltonian path.`,
          },
          [],
          [param('k')],
        ),
      ],
    };
  },
  liftCertificate: (_g, _b, path) => [...path],
  pushCertificate: (_g, _b, path) => [...path],
};
