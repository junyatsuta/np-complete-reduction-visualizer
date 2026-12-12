import type { LayoutHint, Point, ReductionDef } from '../../types';
import { aRef, arcId, eRef, edgeId, vRef, type Edge } from '../../shared/graph';
import type { DirectedHamCycleInstance } from '../../problems/directed-hamiltonian-cycle';
import type { HamCycleInstance } from '../../problems/hamiltonian-cycle';
import { REFS, minDistance, step } from '../helpers';

export const inV = (v: string): string => `${v}/in`;
export const midV = (v: string): string => `${v}/mid`;
export const outV = (v: string): string => `${v}/out`;

export const directedToUndirectedHamCycle: ReductionDef<DirectedHamCycleInstance, string[], HamCycleInstance, string[]> = {
  id: 'directed-hamiltonian-cycle-to-hamiltonian-cycle',
  from: 'directed-hamiltonian-cycle',
  to: 'hamiltonian-cycle',
  name: { ja: '有向ハミルトン閉路 → ハミルトン閉路', en: 'Directed → Undirected Hamiltonian Cycle' },
  summary: {
    ja: '各頂点を「入口・中央・出口」の3頂点の列に分け、有向辺 u→v を「u の出口 — v の入口」の辺にする。中央の頂点が向きを強制する。',
    en: 'Split every vertex into in–mid–out; an arc u→v becomes the edge out(u)–in(v). The middle vertex forces a consistent direction.',
  },
  blowup: { ja: '頂点 3n、辺 2n + (有向辺の数)', en: '3n vertices, 2n + |A| edges' },
  references: [{ ...REFS.karp1972, locator: 'DIRECTED HAMILTON CIRCUIT ∝ UNDIRECTED HAMILTON CIRCUIT' }, { ...REFS.gareyJohnson1979, locator: '§3.1.4' }],
  reduce(g, inputLayout?: LayoutHint) {
    const vertices = g.vertices.flatMap((v) => [inV(v), midV(v), outV(v)]);
    const inner: Edge[] = g.vertices.flatMap((v): Edge[] => [
      [inV(v), midV(v)],
      [midV(v), outV(v)],
    ]);
    const outer: Edge[] = g.arcs.map(([u, v]) => [outV(u), inV(v)]);
    const instance: HamCycleInstance = { vertices, edges: [...inner, ...outer] };

    let layoutHint: LayoutHint | undefined;
    if (inputLayout?.type === 'positions') {
      const pts = g.vertices.map((v) => inputLayout.positions[v]).filter((p): p is Point => p !== undefined);
      const d = minDistance(pts) * 0.3;
      const positions: Record<string, Point> = {};
      const labels: Record<string, string> = {};
      for (const v of g.vertices) {
        const p = inputLayout.positions[v] ?? { x: 0, y: 0 };
        positions[inV(v)] = { x: p.x, y: p.y - d };
        positions[midV(v)] = p;
        positions[outV(v)] = { x: p.x, y: p.y + d };
        labels[inV(v)] = '';
        labels[outV(v)] = '';
        labels[midV(v)] = inputLayout.labels?.[v] ?? v;
      }
      const bends: Record<string, number> = {};
      for (const [u, v] of g.arcs) {
        const b = inputLayout.bends?.[arcId(u, v)];
        if (b !== undefined) bends[edgeId(outV(u), inV(v))] = b;
      }
      layoutHint = {
        type: 'positions',
        positions,
        labels,
        groups: inputLayout.groups?.map((gr) => ({ ...gr, members: gr.members.flatMap((v) => [inV(v), midV(v), outV(v)]) })),
        bends,
      };
    }
    return {
      instance,
      layoutHint,
      trace: [
        step(
          { ja: '各頂点を3つに分ける', en: 'Split each vertex into three' },
          {
            ja: '頂点 v を「入口 — 中央 — 出口」の3頂点の列に置き換えます。中央の頂点は入口と出口にしかつながらないので、閉路は必ず入口→中央→出口（または逆）と通ります。',
            en: 'Replace every vertex v by a path in–mid–out. The middle vertex has degree two, so any Hamiltonian cycle passes in→mid→out (or the reverse).',
          },
          g.vertices.map(vRef),
          [...vertices.map(vRef), ...inner.map(([u, v]) => eRef(u, v))],
        ),
        step(
          { ja: '有向辺を「出口—入口」の辺にする', en: 'Turn arcs into out–in edges' },
          {
            ja: `有向辺 u→v を、u の出口と v の入口を結ぶ辺にします（${outer.length} 本）。出口どうし・入口どうしは結ばないので、向きの情報が保たれます。`,
            en: `Each arc u→v becomes an edge between out(u) and in(v) (${outer.length} edges). Outs never touch outs, so the direction is preserved.`,
          },
          g.arcs.map(([u, v]) => aRef(u, v)),
          outer.map(([u, v]) => eRef(u, v)),
        ),
      ],
    };
  },
  liftCertificate(g, _b, cycle) {
    // 中央の頂点の順に元の頂点を並べ、向きが逆なら反転する
    const mids = new Map(g.vertices.map((v) => [midV(v), v]));
    const order: string[] = [];
    let forward = true;
    cycle.forEach((x, i) => {
      const v = mids.get(x);
      if (v === undefined) return;
      if (order.length === 0) forward = cycle[(i + 1) % cycle.length] === outV(v);
      order.push(v);
    });
    if (forward) return order;
    return [order[0], ...order.slice(1).reverse()];
  },
  pushCertificate: (_g, _b, order) => order.flatMap((v) => [inV(v), midV(v), outV(v)]),
};
