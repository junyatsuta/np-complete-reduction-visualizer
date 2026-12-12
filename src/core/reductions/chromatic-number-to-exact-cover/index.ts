import type { ElementRef, ReductionDef } from '../../types';
import { eRef, vRef } from '../../shared/graph';
import type { ChromaticNumberInstance, ColoringCertificate } from '../../problems/chromatic-number';
import type { ExactCoverInstance } from '../../problems/exact-cover';
import type { SetMember } from '../../problems/set-family';
import { REFS, firstAndRest, step } from '../helpers';
import { edgeLabel, vertexLabel } from '../karp-common';

/** 要素：頂点 u、辺 e、⟨u, e, f⟩（u が e の端で、f は色 1 … k） */
export const nodeEl = (u: string) => `n:${u}`;
export const edgeEl = (i: number) => `e:${i + 1}`;
export const slotEl = (u: string, i: number, f: number) => `s:${u}:${i + 1}:${f}`;
/** 集合：頂点 u を色 f に塗る／辺 i の両端を色 f1・f2 に塗る */
export const colorSet = (u: string, f: number) => `c:${u}:${f}`;
export const edgeSet = (i: number, f1: number, f2: number) => `d:${i + 1}:${f1}:${f2}`;

export const chromaticNumberToExactCover: ReductionDef<ChromaticNumberInstance, ColoringCertificate, ExactCoverInstance, string[]> = {
  id: 'chromatic-number-to-exact-cover',
  from: 'chromatic-number',
  to: 'exact-cover',
  name: { ja: '彩色数 → 完全被覆', en: 'Chromatic Number → Exact Cover' },
  summary: {
    ja: '「頂点 u を色 f に塗る」集合は、u と、u の辺ごとの色 f の札 ⟨u,e,f⟩ を覆う。「辺 e の両端を色 f1 ≠ f2 に塗る」集合は、e と残りの札を覆う。ちょうど1回ずつ覆う ⇔ 正しい k 彩色。',
    en: '“Color u with f” covers u and the tokens ⟨u,e,f⟩ of u’s edges; “color the ends of e with f1 ≠ f2” covers e and the remaining tokens. Covering everything exactly once ⇔ a proper k-coloring.',
  },
  blowup: { ja: '要素 n + m + 2mk、集合 nk + mk(k−1)', en: 'n + m + 2mk elements, nk + mk(k−1) sets' },
  references: [{ ...REFS.karp1972, locator: 'p. 99（CHROMATIC NUMBER ∝ EXACT COVER）' }],
  reduce(g, inputLayout) {
    const lab = (u: string) => vertexLabel(inputLayout, u);
    const colors = Array.from({ length: g.k }, (_, f) => f + 1);
    const slots: string[] = [];
    const labels: Record<string, string> = {};
    g.edges.forEach(([u, v], i) =>
      [u, v].forEach((w) =>
        colors.forEach((f) => {
          slots.push(slotEl(w, i, f));
          labels[slotEl(w, i, f)] = `⟨${lab(w)},e${i + 1},${f}⟩`;
        }),
      ),
    );
    for (const u of g.vertices) labels[nodeEl(u)] = lab(u);
    g.edges.forEach(([u, v], i) => (labels[edgeEl(i)] = `e${i + 1}=${edgeLabel(inputLayout, u, v)}`));

    const colorSets: SetMember[][] = g.vertices.map((u) =>
      colors.map((f) => {
        labels[colorSet(u, f)] = `${lab(u)}←${f}`;
        return {
          id: colorSet(u, f),
          members: [nodeEl(u), ...g.edges.flatMap(([a, b], i) => (a === u || b === u ? [slotEl(u, i, f)] : []))],
        };
      }),
    );
    const edgeSets: SetMember[][] = g.edges.map(([u, v], i) => {
      const out: SetMember[] = [];
      for (const f1 of colors)
        for (const f2 of colors) {
          if (f1 === f2) continue;
          labels[edgeSet(i, f1, f2)] = `e${i + 1}: ${lab(u)}=${f1}, ${lab(v)}=${f2}`;
          out.push({
            id: edgeSet(i, f1, f2),
            members: [edgeEl(i), ...colors.filter((f) => f !== f1).map((f) => slotEl(u, i, f)), ...colors.filter((g2) => g2 !== f2).map((g2) => slotEl(v, i, g2))],
          });
        }
      return out;
    });
    const instance: ExactCoverInstance = {
      universe: [...g.vertices.map(nodeEl), ...g.edges.map((_, i) => edgeEl(i)), ...slots],
      sets: [...colorSets.flat(), ...edgeSets.flat()],
    };
    const el = (id: string): ElementRef => ({ kind: 'vertex', id });
    const st = (s: SetMember): ElementRef => ({ kind: 'item', id: s.id });
    const [v1, vRest] = firstAndRest(g.vertices.map((_, i) => i));
    const [e1, eRest] = firstAndRest(g.edges.map((_, i) => i));
    return {
      instance,
      layoutHint: { type: 'labels', labels },
      trace: [
        step(
          { ja: '頂点・辺・札を要素にする', en: 'Vertices, edges and tokens become elements' },
          {
            ja: `頂点と辺をそれぞれ要素にし、さらに辺 e の端 u と色 f（1 … ${g.k}）の組ごとに札 ⟨u,e,f⟩ を作ります（${slots.length} 枚）。`,
            en: `Every vertex and every edge is an element, and each end u of an edge e and color f (1 … ${g.k}) gives a token ⟨u,e,f⟩ (${slots.length} in all).`,
          },
          [...g.vertices.map(vRef), ...g.edges.map(([a, b]) => eRef(a, b))],
          instance.universe.map(el),
        ),
        step(
          { ja: '「頂点 u を色 f に塗る」集合', en: '“Color u with f” sets' },
          {
            ja: '集合 {u} ∪ {⟨u,e,f⟩ : e は u の辺} を、色 f ごとに作ります。頂点 u を覆うのはこのどれか1つなので、u の色がちょうど1つ決まり、u の辺の札のうち色 f の分が使われます。',
            en: 'For each color f, the set {u} ∪ {⟨u,e,f⟩ : e at u}. Exactly one of them covers u, which fixes u’s color and uses up u’s tokens of that color.',
          },
          v1.map((i) => vRef(g.vertices[i])),
          v1.flatMap((i) => colorSets[i].map(st)),
        ),
        ...(vRest.length
          ? [
              step(
                { ja: '残りの頂点も同じように', en: 'The other vertices' },
                { ja: `頂点ごとに ${g.k} 個ずつです。`, en: `${g.k} sets per vertex.` },
                vRest.map((i) => vRef(g.vertices[i])),
                vRest.flatMap((i) => colorSets[i].map(st)),
              ),
            ]
          : []),
        ...(g.edges.length
          ? [
              step(
                { ja: '「辺の両端を違う色に塗る」集合', en: '“Different colors at the ends of e” sets' },
                {
                  ja: '辺 e = {u, v} と色の組 f1 ≠ f2 ごとに、{e} ∪ {⟨u,e,f⟩ : f ≠ f1} ∪ {⟨v,e,g⟩ : g ≠ f2} を作ります。u が色 f1、v が色 f2 のときに残る札をちょうど覆います。f1 = f2 の集合はないので、両端が同じ色だと e の札が覆いきれません。',
                  en: 'For e = {u, v} and colors f1 ≠ f2, the set {e} ∪ {⟨u,e,f⟩ : f ≠ f1} ∪ {⟨v,e,g⟩ : g ≠ f2}. It covers exactly the tokens left when u has color f1 and v has f2. There is no set with f1 = f2, so equal colors leave tokens uncovered.',
                },
                e1.map((i) => eRef(...g.edges[i])),
                e1.flatMap((i) => edgeSets[i].map(st)),
              ),
            ]
          : []),
        ...(eRest.length
          ? [
              step(
                { ja: '残りの辺も同じように', en: 'The other edges' },
                { ja: `辺ごとに ${g.k * (g.k - 1)} 個ずつです。`, en: `${g.k * (g.k - 1)} sets per edge.` },
                eRest.map((i) => eRef(...g.edges[i])),
                eRest.flatMap((i) => edgeSets[i].map(st)),
              ),
            ]
          : []),
      ],
    };
  },
  liftCertificate: (g, _b, ids) => {
    const col: ColoringCertificate = {};
    for (const id of ids) {
      const m = /^c:(.+):(\d+)$/.exec(id);
      if (m) col[m[1]] = Number(m[2]) - 1;
    }
    for (const u of g.vertices) col[u] ??= 0;
    return col;
  },
  pushCertificate: (g, _b, col) => [
    ...g.vertices.map((u) => colorSet(u, col[u] + 1)),
    ...g.edges.map(([u, v], i) => edgeSet(i, col[u] + 1, col[v] + 1)),
  ],
};
