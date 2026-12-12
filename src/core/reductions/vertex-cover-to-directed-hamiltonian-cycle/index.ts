import type { ElementRef, LayoutGroup, Point, ReductionDef } from '../../types';
import { aRef, eRef, vRef, type Edge } from '../../shared/graph';
import type { VertexCoverInstance } from '../../problems/vertex-cover';
import type { DirectedHamCycleInstance } from '../../problems/directed-hamiltonian-cycle';
import { REFS, firstAndRest, param, step } from '../helpers';
import { edgeLabel, vertexLabel } from '../karp-common';

/** Karp の a_f（f = 1 … ℓ） */
export const selector = (f: number): string => `a${f}`;
/** Karp の ⟨u, i, α⟩（辺 i は 0 始まり） */
export const gadget = (u: string, i: number, alpha: 0 | 1): string => `${u}|e${i + 1}|${alpha}`;

interface Plan {
  /** 頂点 u に接する辺の番号（小さい順） */
  incident: Map<string, number[]>;
  /** 辺に接する頂点（入力の順） */
  touched: string[];
  /** 実際に使う ℓ（辺に接する頂点の数で頭打ちにする） */
  l: number;
}

function plan(g: VertexCoverInstance): Plan {
  const incident = new Map<string, number[]>(g.vertices.map((v) => [v, []]));
  g.edges.forEach(([u, v], i) => {
    incident.get(u)?.push(i);
    incident.get(v)?.push(i);
  });
  const touched = g.vertices.filter((v) => (incident.get(v)?.length ?? 0) > 0);
  return { incident, touched, l: Math.min(g.k, touched.length) };
}

const other = (e: Edge, u: string) => (e[0] === u ? e[1] : e[0]);

export const vertexCoverToDirectedHamCycle: ReductionDef<VertexCoverInstance, string[], DirectedHamCycleInstance, string[]> = {
  id: 'vertex-cover-to-directed-hamiltonian-cycle',
  from: 'vertex-cover',
  to: 'directed-hamiltonian-cycle',
  name: { ja: '頂点被覆 → 有向ハミルトン閉路', en: 'Vertex Cover → Directed Hamiltonian Cycle' },
  summary: {
    ja: '辺ごとに4頂点の部品を作り、頂点ごとにその頂点の部品を一列につなぐ。ℓ 個の出発点 a_f から列を1本ずつたどる閉路 ⇔ 大きさ ℓ の頂点被覆。',
    en: 'Build a 4-vertex gadget per edge and chain the gadgets of each vertex. A cycle that follows one chain from each of ℓ selectors a_f ⇔ a vertex cover of size ℓ.',
  },
  blowup: { ja: '頂点 ℓ + 4m、有向辺 ≤ 6m + 2m + 2ℓn', en: 'ℓ + 4m vertices, ≤ 6m + 2m + 2ℓn arcs' },
  references: [{ ...REFS.karp1972, locator: 'p. 98（NODE COVER ∝ DIRECTED HAMILTON CIRCUIT。Lawler による）' }],
  reduce(g, inputLayout) {
    const lab = (v: string) => vertexLabel(inputLayout, v);
    // 辺がなければ空の被覆で足りる。答えが「はい」の小さな閉路を出す
    if (g.edges.length === 0) {
      const instance: DirectedHamCycleInstance = {
        vertices: [selector(1), selector(2)],
        arcs: [
          [selector(1), selector(2)],
          [selector(2), selector(1)],
        ],
      };
      return {
        instance,
        layoutHint: { type: 'positions', positions: { [selector(1)]: { x: 0, y: 0 }, [selector(2)]: { x: 2, y: 0 } } },
        trace: [
          step(
            { ja: '辺がないので、答えは「はい」', en: 'No edges, so the answer is yes' },
            {
              ja: '押さえる辺がないので、頂点を1つも選ばなくても頂点被覆になります。答えが「はい」になる2頂点の閉路を出します（論文の構成の外の、自明な場合の扱い）。',
              en: 'With no edges, the empty set is already a vertex cover. We output a 2-vertex cycle whose answer is yes (a trivial case outside the paper’s construction).',
            },
            [...g.vertices.map(vRef), param('k')],
            [...instance.vertices.map(vRef), ...instance.arcs.map(([a, b]) => aRef(a, b))],
          ),
        ],
      };
    }

    const { incident, touched, l } = plan(g);
    const gadgetNodes: string[] = [];
    const gadgetArcs: Edge[][] = g.edges.map(([u, v], i) => {
      gadgetNodes.push(gadget(u, i, 0), gadget(u, i, 1), gadget(v, i, 0), gadget(v, i, 1));
      return [
        [gadget(u, i, 0), gadget(u, i, 1)],
        [gadget(v, i, 0), gadget(v, i, 1)],
        [gadget(u, i, 0), gadget(v, i, 0)],
        [gadget(v, i, 0), gadget(u, i, 0)],
        [gadget(u, i, 1), gadget(v, i, 1)],
        [gadget(v, i, 1), gadget(u, i, 1)],
      ];
    });
    const chainArcs: Edge[] = [];
    for (const u of touched) {
      const es = incident.get(u) ?? [];
      for (let t = 0; t + 1 < es.length; t++) chainArcs.push([gadget(u, es[t], 1), gadget(u, es[t + 1], 0)]);
    }
    const selectors = Array.from({ length: l }, (_, f) => selector(f + 1));
    const selectorArcs: Edge[] = [];
    for (const u of touched) {
      const es = incident.get(u) ?? [];
      for (const a of selectors) selectorArcs.push([gadget(u, es[es.length - 1], 1), a]);
      for (const a of selectors) selectorArcs.push([a, gadget(u, es[0], 0)]);
    }
    const instance: DirectedHamCycleInstance = {
      vertices: [...selectors, ...gadgetNodes],
      arcs: [...gadgetArcs.flat(), ...chainArcs, ...selectorArcs],
    };

    // 配置：頂点 u ごとに1行、辺 i ごとに1列（⟨·,i,0⟩ と ⟨·,i,1⟩ を左右に）。a_f は上の行
    const row = new Map(touched.map((u, r) => [u, r]));
    const positions: Record<string, Point> = {};
    const labels: Record<string, string> = {};
    const groups: LayoutGroup[] = [];
    g.edges.forEach((e, i) => {
      for (const u of e)
        for (const alpha of [0, 1] as const) {
          positions[gadget(u, i, alpha)] = { x: 1.2 + i * 2.2 + alpha * 0.95, y: 1.6 + (row.get(u) ?? 0) * 1.5 };
          labels[gadget(u, i, alpha)] = `${lab(u)}·${alpha}`;
        }
      groups.push({ id: `e${i + 1}`, label: edgeLabel(inputLayout, e[0], e[1]), members: e.flatMap((u) => [gadget(u, i, 0), gadget(u, i, 1)]) });
    });
    const span = 1.2 + (g.edges.length - 1) * 2.2 + 0.95;
    selectors.forEach((a, f) => {
      positions[a] = { x: selectors.length === 1 ? span / 2 : (span * f) / (selectors.length - 1), y: -0.4 };
      labels[a] = `a${f + 1}`;
    });

    const edgeStep = (i: number): ElementRef[] => [
      ...g.edges[i].flatMap((u) => [vRef(gadget(u, i, 0)), vRef(gadget(u, i, 1))]),
      ...gadgetArcs[i].map(([a, b]) => aRef(a, b)),
    ];
    const [first, rest] = firstAndRest(g.edges.map((_, i) => i));
    return {
      instance,
      layoutHint: { type: 'positions', positions, labels, groups },
      trace: [
        step(
          { ja: '辺ごとに4頂点の部品を作る', en: 'A 4-vertex gadget per edge' },
          {
            ja: `辺 i = {u, v} から ⟨u,i,0⟩→⟨u,i,1⟩ と ⟨v,i,0⟩→⟨v,i,1⟩ を作り、同じ添字どうしを両向きに結びます。部品を通り抜ける道は「u の列だけで通る」「v の列だけで通る」「両方の列が自分の側を通る」の3通りです。`,
            en: 'Edge i = {u, v} gives ⟨u,i,0⟩→⟨u,i,1⟩ and ⟨v,i,0⟩→⟨v,i,1⟩, with the matching ends joined both ways. A tour can cross it only by u’s chain alone, by v’s chain alone, or by each chain taking its own side.',
          },
          first.flatMap((i) => [eRef(...g.edges[i]), vRef(g.edges[i][0]), vRef(g.edges[i][1])]),
          first.flatMap(edgeStep),
        ),
        ...(rest.length
          ? [
              step(
                { ja: '残りの辺にも部品を作る', en: 'Gadgets for the other edges' },
                { ja: `辺 ${g.edges.length} 本で、部品の頂点は ${4 * g.edges.length} 個です。`, en: `With ${g.edges.length} edges there are ${4 * g.edges.length} gadget vertices.` },
                rest.map((i) => eRef(...g.edges[i])),
                rest.flatMap(edgeStep),
              ),
            ]
          : []),
        step(
          { ja: '頂点ごとに部品を一列につなぐ', en: 'Chain the gadgets of each vertex' },
          {
            ja: '頂点 u に接する辺を番号の順に並べ、⟨u,i,1⟩ から次の辺の ⟨u,j,0⟩ へ有向辺を引きます。こうしてできる u の「列」をたどることが、u を被覆に選ぶことに当たります。',
            en: 'List the edges at u in order and draw an arc from ⟨u,i,1⟩ to ⟨u,j,0⟩ of the next one. Walking this chain of u stands for putting u into the cover.',
          },
          touched.map(vRef),
          chainArcs.map(([a, b]) => aRef(a, b)),
        ),
        step(
          { ja: `出発点 a_f を ℓ = ${l} 個置く`, en: `Add ℓ = ${l} selectors a_f` },
          {
            ja:
              `どの a_f からも、どの列の先頭へも行けて、どの列の末尾からも、どの a_f へも戻れるようにします。閉路は a_f ごとに列を1本たどるので、選ぶ頂点はちょうど ℓ 個です。` +
              (l < g.k ? `辺に接する頂点は ${touched.length} 個しかないので、ℓ = ${g.k} を ${l} に下げます（その頂点を全部選べば必ず被覆になるので、答えは変わりません）。` : ''),
            en:
              'Every a_f leads to the start of every chain, and the end of every chain leads back to every a_f. The tour follows one chain per a_f, so exactly ℓ vertices are chosen.' +
              (l < g.k ? ` Only ${touched.length} vertices touch an edge, so ℓ = ${g.k} is lowered to ${l} (choosing all of them always covers, so the answer is unchanged).` : ''),
          },
          [param('k')],
          [...selectors.map(vRef), ...selectorArcs.map(([a, b]) => aRef(a, b))],
        ),
      ],
    };
  },
  // a_f の直後に入る列の先頭 ⟨u,first,0⟩ が、被覆に選ばれた頂点 u
  liftCertificate: (g, _b, tour) => {
    if (g.edges.length === 0) return [];
    const { incident, touched } = plan(g);
    const head = new Map(touched.map((u) => [gadget(u, (incident.get(u) ?? [])[0], 0), u]));
    const picked = new Set<string>();
    tour.forEach((v, i) => {
      const next = tour[(i + 1) % tour.length];
      if (/^a\d+$/.test(v) && head.has(next)) picked.add(head.get(next) as string);
    });
    return g.vertices.filter((v) => picked.has(v));
  },
  pushCertificate: (g, _b, cover) => {
    if (g.edges.length === 0) return [selector(1), selector(2)];
    const { incident, touched, l } = plan(g);
    const inCover = new Set(cover);
    // 辺に接しない頂点は外し、足りない分は辺に接する頂点で ℓ 個まで埋める
    const chosen = touched.filter((u) => inCover.has(u));
    for (const u of touched) if (chosen.length < l && !inCover.has(u)) chosen.push(u);
    const cs = new Set(chosen);
    const tour: string[] = [];
    chosen.forEach((u, f) => {
      tour.push(selector(f + 1));
      for (const i of incident.get(u) ?? []) {
        const v = other(g.edges[i], u);
        if (cs.has(v)) tour.push(gadget(u, i, 0), gadget(u, i, 1));
        else tour.push(gadget(u, i, 0), gadget(v, i, 0), gadget(v, i, 1), gadget(u, i, 1));
      }
    });
    return tour;
  },
};
