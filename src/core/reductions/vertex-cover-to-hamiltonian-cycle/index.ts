import type { ElementRef, LayoutGroup, Point, ReductionDef } from '../../types';
import { eRef, vRef, type Edge } from '../../shared/graph';
import type { VertexCoverInstance } from '../../problems/vertex-cover';
import type { HamCycleInstance } from '../../problems/hamiltonian-cycle';
import { REFS, firstAndRest, param, step } from '../helpers';
import { edgeLabel, vertexLabel } from '../karp-common';

/** Garey & Johnson の a_1, …, a_K */
export const selector = (f: number): string => `a${f}`;
/** Garey & Johnson の (u, e, p)（辺 i は 0 始まり、p = 1 … 6） */
export const cell = (u: string, i: number, p: number): string => `${u}|e${i + 1}|${p}`;

interface Plan {
  /** 頂点 u に接する辺の番号（小さい順） */
  incident: Map<string, number[]>;
  /** 辺に接する頂点（入力の順） */
  touched: string[];
  /** 実際に使う K（辺に接する頂点の数で頭打ちにする） */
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

/** 辺 i = {u, v} の部品（12頂点・14辺） */
function gadgetEdges(u: string, v: string, i: number): Edge[] {
  const es: Edge[] = [];
  for (const w of [u, v]) for (let p = 1; p < 6; p++) es.push([cell(w, i, p), cell(w, i, p + 1)]);
  es.push([cell(u, i, 3), cell(v, i, 1)], [cell(v, i, 3), cell(u, i, 1)], [cell(u, i, 6), cell(v, i, 4)], [cell(v, i, 6), cell(u, i, 4)]);
  return es;
}

export const vertexCoverToHamCycle: ReductionDef<VertexCoverInstance, string[], HamCycleInstance, string[]> = {
  id: 'vertex-cover-to-hamiltonian-cycle',
  from: 'vertex-cover',
  to: 'hamiltonian-cycle',
  name: { ja: '頂点被覆 → ハミルトン閉路', en: 'Vertex Cover → Hamiltonian Cycle' },
  summary: {
    ja: '辺ごとに12頂点の部品を作り、頂点ごとにその頂点の部品を一列につなぐ。K 個の出発点 a_j から列を1本ずつたどる閉路 ⇔ 大きさ K の頂点被覆。',
    en: 'Build a 12-vertex gadget per edge and chain the gadgets of each vertex. A cycle that follows one chain from each of K selectors a_j ⇔ a vertex cover of size K.',
  },
  blowup: { ja: '頂点 12m + K、辺 ≤ 14m + (2m − n) + 2Kn', en: '12m + K vertices, ≤ 14m + (2m − n) + 2Kn edges' },
  references: [{ ...REFS.gareyJohnson1979, locator: '§3.1.4, Theorem 3.4（VERTEX COVER ∝ HAMILTONIAN CIRCUIT）' }],
  reduce(g, inputLayout) {
    const lab = (v: string) => vertexLabel(inputLayout, v);
    // 辺がなければ空の被覆で足りる。答えが「はい」の三角形を出す
    if (g.edges.length === 0) {
      const vs = [selector(1), selector(2), selector(3)];
      const instance: HamCycleInstance = {
        vertices: vs,
        edges: [
          [vs[0], vs[1]],
          [vs[1], vs[2]],
          [vs[0], vs[2]],
        ],
      };
      return {
        instance,
        layoutHint: { type: 'positions', positions: { [vs[0]]: { x: 0, y: 0 }, [vs[1]]: { x: 2, y: 0 }, [vs[2]]: { x: 1, y: 1.7 } } },
        trace: [
          step(
            { ja: '辺がないので、答えは「はい」', en: 'No edges, so the answer is yes' },
            {
              ja: '押さえる辺がないので、頂点を1つも選ばなくても頂点被覆になります。答えが「はい」になる三角形を出します（本の構成の外の、自明な場合の扱い）。',
              en: 'With no edges, the empty set is already a vertex cover. We output a triangle, whose answer is yes (a trivial case outside the book’s construction).',
            },
            [...g.vertices.map(vRef), param('k')],
            [...instance.vertices.map(vRef), ...instance.edges.map(([a, b]) => eRef(a, b))],
          ),
        ],
      };
    }

    const { incident, touched, l } = plan(g);
    const cells: string[] = [];
    const gadgets: Edge[][] = g.edges.map(([u, v], i) => {
      for (const w of [u, v]) for (let p = 1; p <= 6; p++) cells.push(cell(w, i, p));
      return gadgetEdges(u, v, i);
    });
    const chainEdges: Edge[] = [];
    for (const u of touched) {
      const es = incident.get(u) ?? [];
      for (let t = 0; t + 1 < es.length; t++) chainEdges.push([cell(u, es[t], 6), cell(u, es[t + 1], 1)]);
    }
    const selectors = Array.from({ length: l }, (_, f) => selector(f + 1));
    const selectorEdges: Edge[] = [];
    for (const a of selectors)
      for (const u of touched) {
        const es = incident.get(u) ?? [];
        selectorEdges.push([a, cell(u, es[0], 1)], [a, cell(u, es[es.length - 1], 6)]);
      }
    const instance: HamCycleInstance = {
      vertices: [...selectors, ...cells],
      edges: [...gadgets.flat(), ...chainEdges, ...selectorEdges],
    };

    // 配置：頂点 u ごとに1行、辺 i ごとに1列（(u,i,1) … (u,i,6) を左から右へ）。a_j は上の行
    const row = new Map(touched.map((u, r) => [u, r]));
    const positions: Record<string, Point> = {};
    const labels: Record<string, string> = {};
    const groups: LayoutGroup[] = [];
    const COL = 7.4;
    g.edges.forEach((e, i) => {
      for (const u of e)
        for (let p = 1; p <= 6; p++) {
          positions[cell(u, i, p)] = { x: i * COL + (p - 1), y: 2 + (row.get(u) ?? 0) * 2.2 };
          labels[cell(u, i, p)] = `${lab(u)}${p}`;
        }
      groups.push({ id: `e${i + 1}`, label: edgeLabel(inputLayout, e[0], e[1]), members: e.flatMap((u) => [1, 2, 3, 4, 5, 6].map((p) => cell(u, i, p))) });
    });
    const span = (g.edges.length - 1) * COL + 5;
    selectors.forEach((a, f) => {
      positions[a] = { x: selectors.length === 1 ? span / 2 : (span * f) / (selectors.length - 1), y: 0 };
      labels[a] = `a${f + 1}`;
    });

    const edgeStep = (i: number): ElementRef[] => [
      ...g.edges[i].flatMap((u) => [1, 2, 3, 4, 5, 6].map((p) => vRef(cell(u, i, p)))),
      ...gadgets[i].map(([a, b]) => eRef(a, b)),
    ];
    const [first, rest] = firstAndRest(g.edges.map((_, i) => i));
    return {
      instance,
      layoutHint: { type: 'positions', positions, labels, groups },
      trace: [
        step(
          { ja: '辺ごとに12頂点の部品を作る', en: 'A 12-vertex gadget per edge' },
          {
            ja: '辺 {u, v} ごとに、u の側と v の側に6頂点ずつの列を作り、u3–v1、v3–u1、u6–v4、v6–u4 の4本で結びます。閉路がこの部品を通る方法は3通りしかありません。u の側から入って両方の列を回り u の側から出る、v の側だけで同じことをする、両方の側がそれぞれ自分の列だけを通る、のどれかです。',
            en: 'For each edge {u, v}, make a 6-vertex row on u’s side and one on v’s side, joined by u3–v1, v3–u1, u6–v4 and v6–u4. A cycle can pass the gadget in only three ways: enter on u’s side, visit both rows and leave on u’s side; the same from v’s side; or each side walks only its own row.',
          },
          first.flatMap((i) => [eRef(...g.edges[i]), vRef(g.edges[i][0]), vRef(g.edges[i][1])]),
          first.flatMap(edgeStep),
        ),
        ...(rest.length
          ? [
              step(
                { ja: '残りの辺にも部品を作る', en: 'Gadgets for the other edges' },
                { ja: `辺 ${g.edges.length} 本で、部品の頂点は ${12 * g.edges.length} 個です。`, en: `With ${g.edges.length} edges there are ${12 * g.edges.length} gadget vertices.` },
                rest.map((i) => eRef(...g.edges[i])),
                rest.flatMap(edgeStep),
              ),
            ]
          : []),
        step(
          { ja: '頂点ごとに部品を一列につなぐ', en: 'Chain the gadgets of each vertex' },
          {
            ja: '頂点 u に接する辺を番号の順に並べ、ある辺の部品の u6 と、次の辺の部品の u1 を結びます。こうしてできる u の「列」を端から端までたどることが、u を被覆に選ぶことに当たります。',
            en: 'List the edges at u in order and join u6 of one edge’s gadget to u1 of the next. Walking this chain of u from end to end stands for putting u into the cover.',
          },
          touched.map(vRef),
          chainEdges.map(([a, b]) => eRef(a, b)),
        ),
        step(
          { ja: `出発点 a_j を K = ${l} 個置く`, en: `Add K = ${l} selectors a_j` },
          {
            ja:
              'どの a_j も、どの列の両端とも結びます。閉路は a_j から a_j へ列を1本ずつたどるので、選ぶ頂点はちょうど K 個です。どの部品も、少なくとも一方の側の列が選ばれていないと通れないので、選んだ頂点は頂点被覆になります。' +
              (l < g.k ? `辺に接する頂点は ${touched.length} 個しかないので、K = ${g.k} を ${l} に下げます（その頂点を全部選べば必ず被覆になるので、答えは変わりません）。` : ''),
            en:
              'Join every a_j to both ends of every chain. The cycle walks one chain between consecutive selectors, so exactly K vertices are chosen. A gadget can be passed only if the chain of at least one of its sides is chosen, so the chosen vertices form a vertex cover.' +
              (l < g.k ? ` Only ${touched.length} vertices touch an edge, so K = ${g.k} is lowered to ${l} (choosing all of them always covers, so the answer is unchanged).` : ''),
          },
          [param('k')],
          [...selectors.map(vRef), ...selectorEdges.map(([a, b]) => eRef(a, b))],
        ),
      ],
    };
  },
  // 閉路で a_j の隣にある列の端 (u,·,1) か (u,·,6) が、被覆に選ばれた頂点 u
  liftCertificate: (g, _b, tour) => {
    if (g.edges.length === 0) return [];
    const { incident, touched } = plan(g);
    const ends = new Map<string, string>();
    for (const u of touched) {
      const es = incident.get(u) ?? [];
      ends.set(cell(u, es[0], 1), u);
      ends.set(cell(u, es[es.length - 1], 6), u);
    }
    const picked = new Set<string>();
    tour.forEach((v, i) => {
      if (!/^a\d+$/.test(v)) return;
      for (const w of [tour[(i + 1) % tour.length], tour[(i + tour.length - 1) % tour.length]]) {
        const u = ends.get(w);
        if (u !== undefined) picked.add(u);
      }
    });
    return g.vertices.filter((v) => picked.has(v));
  },
  pushCertificate: (g, _b, cover) => {
    if (g.edges.length === 0) return [selector(1), selector(2), selector(3)];
    const { incident, touched, l } = plan(g);
    const inCover = new Set(cover);
    // 辺に接しない頂点は外し、足りない分は辺に接する頂点で K 個まで埋める
    const chosen = touched.filter((u) => inCover.has(u));
    for (const u of touched) if (chosen.length < l && !inCover.has(u)) chosen.push(u);
    const cs = new Set(chosen);
    const tour: string[] = [];
    chosen.forEach((u, f) => {
      tour.push(selector(f + 1));
      for (const i of incident.get(u) ?? []) {
        const v = other(g.edges[i], u);
        if (cs.has(v)) for (let p = 1; p <= 6; p++) tour.push(cell(u, i, p));
        else tour.push(cell(u, i, 1), cell(u, i, 2), cell(u, i, 3), ...[1, 2, 3, 4, 5, 6].map((p) => cell(v, i, p)), cell(u, i, 4), cell(u, i, 5), cell(u, i, 6));
      }
    });
    return tour;
  },
};
