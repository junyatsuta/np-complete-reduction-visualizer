import type { LayoutHint, Point, ReductionDef } from '../../types';
import { adjacency, eRef, graphRefs, vRef, type Edge } from '../../shared/graph';
import type { HamCycleInstance } from '../../problems/hamiltonian-cycle';
import type { HamPathInstance } from '../../problems/hamiltonian-path';
import { REFS, minDistance, step } from '../helpers';

/** 既存の頂点IDと重ならない新しいID */
function freshId(base: string, taken: Set<string>): string {
  let id = base;
  while (taken.has(id)) id += '_';
  taken.add(id);
  return id;
}

function newIds(g: HamCycleInstance): { v: string; copy: string; s: string; t: string } {
  const taken = new Set(g.vertices);
  return { v: g.vertices[0], copy: freshId('hp:copy', taken), s: freshId('hp:s', taken), t: freshId('hp:t', taken) };
}

export const hamCycleToHamPath: ReductionDef<HamCycleInstance, string[], HamPathInstance, string[]> = {
  id: 'hamiltonian-cycle-to-hamiltonian-path',
  from: 'hamiltonian-cycle',
  to: 'hamiltonian-path',
  name: { ja: 'ハミルトン閉路 → ハミルトン経路', en: 'Hamiltonian Cycle → Hamiltonian Path' },
  summary: {
    ja: '頂点 v を1つ複製して v′ を作り、v と v′ にそれぞれ「行き止まり」の頂点 s, t をつける。経路は s→v→…→v′→t の形しかとれない。',
    en: 'Duplicate one vertex v as v′ and attach dead-end vertices s and t to v and v′. Every Hamiltonian path must run s→v→…→v′→t.',
  },
  blowup: { ja: '頂点 +3、辺 +deg(v)+2', en: '+3 vertices, +deg(v)+2 edges' },
  references: [{ ...REFS.gareyJohnson1979, locator: '§3.1.4（HC ∝ HP の標準的な変形）' }],
  reduce(g, inputLayout?: LayoutHint) {
    const { v, copy, s, t } = newIds(g);
    const adj = adjacency(g);
    const nbrs = g.vertices.filter((u) => adj.get(v)?.has(u));
    const copyEdges: Edge[] = nbrs.map((u) => [u, copy]);
    const endEdges: Edge[] = [
      [s, v],
      [copy, t],
    ];
    const instance: HamPathInstance = {
      vertices: [...g.vertices, copy, s, t],
      edges: [...g.edges.map(([a, b]): Edge => [a, b]), ...copyEdges, ...endEdges],
    };

    let layoutHint: LayoutHint | undefined;
    if (inputLayout?.type === 'positions') {
      const pts = g.vertices.map((u) => inputLayout.positions[u]).filter((p): p is Point => p !== undefined);
      const d = minDistance(pts);
      const pv = inputLayout.positions[v] ?? { x: 0, y: 0 };
      const minX = Math.min(...pts.map((p) => p.x));
      layoutHint = {
        type: 'positions',
        positions: {
          ...inputLayout.positions,
          [copy]: { x: minX - 2 * d, y: pv.y + 1.5 * d },
          [s]: { x: pv.x - d, y: pv.y - d },
          [t]: { x: minX - 3 * d, y: pv.y + 1.5 * d },
        },
        labels: { ...inputLayout.labels, [copy]: `${inputLayout.labels?.[v] || v}′`, [s]: 's', [t]: 't' },
        groups: inputLayout.groups,
        bends: inputLayout.bends,
      };
    }
    const vLabel = inputLayout?.type === 'positions' ? inputLayout.labels?.[v] || v : v;
    return {
      instance,
      layoutHint,
      trace: [
        step(
          { ja: '元のグラフをそのまま写す', en: 'Copy the original graph' },
          { ja: '頂点と辺はすべてそのまま使います。', en: 'All vertices and edges are kept.' },
          graphRefs(g),
          graphRefs(g),
        ),
        step(
          { ja: `頂点 ${vLabel} を複製する`, en: `Duplicate vertex ${vLabel}` },
          {
            ja: `${vLabel} と同じ隣接頂点（${nbrs.length} 個）を持つ頂点 ${vLabel}′ を加えます。閉路の「${vLabel} に戻ってくる最後の辺」を ${vLabel}′ に着く辺として使えるようにするためです。`,
            en: `Add ${vLabel}′ with the same ${nbrs.length} neighbors as ${vLabel}. The last edge of a cycle (back into ${vLabel}) can then end at ${vLabel}′ instead.`,
          },
          [vRef(v)],
          [vRef(copy), ...copyEdges.map(([a, b]) => eRef(a, b))],
        ),
        step(
          { ja: '行き止まりの頂点 s, t をつける', en: 'Attach dead ends s and t' },
          {
            ja: `次数1の頂点 s を ${vLabel} に、t を ${vLabel}′ につなぎます。次数1の頂点は経路の端にしかなれないので、ハミルトン経路は s→${vLabel}→…→${vLabel}′→t の形になり、これは元のグラフのハミルトン閉路に対応します。`,
            en: `Attach a degree-one vertex s to ${vLabel} and t to ${vLabel}′. Degree-one vertices must be path endpoints, so every Hamiltonian path is s→${vLabel}→…→${vLabel}′→t, i.e. a Hamiltonian cycle of the original graph.`,
          },
          [vRef(v)],
          [vRef(s), vRef(t), ...endEdges.map(([a, b]) => eRef(a, b))],
        ),
      ],
    };
  },
  liftCertificate(g, _b, path) {
    const { s } = newIds(g);
    const p = path[0] === s ? path : [...path].reverse();
    return p.slice(1, -2);
  },
  pushCertificate(g, _b, cycle) {
    const { v, copy, s, t } = newIds(g);
    const at = Math.max(0, cycle.indexOf(v));
    const rotated = [...cycle.slice(at), ...cycle.slice(0, at)];
    return [s, ...rotated, copy, t];
  },
};
