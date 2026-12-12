import type { ElementRef, Point, ReductionDef } from '../../types';
import { clauseWithLiterals, varRef, type Assignment, type Cnf } from '../../shared/cnf';
import { eRef, vRef, type Edge } from '../../shared/graph';
import type { ThreeColoringCertificate, ThreeColoringInstance } from '../../problems/3-coloring';
import { REFS, firstAndRest, step } from '../helpers';
import { B, F, GADGET_PARTS, T, gadgetVertex, negVertex, orGadgetEdges, posVertex } from './gadgets';

const GADGET_OFFSETS: Record<(typeof GADGET_PARTS)[number], Point> = {
  p1: { x: 0, y: 0 },
  q1: { x: 1, y: 0 },
  r1: { x: 0.5, y: 0.9 },
  p2: { x: 0.8, y: 1.8 },
  q2: { x: 1.8, y: 1.5 },
  o: { x: 1.3, y: 2.7 },
};

export const threeSatToThreeColoring: ReductionDef<Cnf, Assignment, ThreeColoringInstance, ThreeColoringCertificate> = {
  id: '3sat-to-3-coloring',
  from: '3sat',
  to: '3-coloring',
  name: { ja: '3-SAT → 3彩色', en: '3-SAT → 3-Coloring' },
  summary: {
    ja: '3色を「真・偽・基準」と読む。変数は真か偽の色、節は「入力がすべて偽なら塗れない」ORガジェットにする。',
    en: 'Read the three colors as True, False and Base. Variables get True/False colors; each clause becomes an OR gadget that cannot be colored when all inputs are False.',
  },
  blowup: { ja: '頂点 3 + 2n + 6m、辺 3 + 3n + 12m', en: '3 + 2n + 6m vertices, 3 + 3n + 12m edges' },
  references: [
    { ...REFS.gjs1976, locator: 'Theorem 2.1 の考え方（OR ゲートによる構成）' },
    { ...REFS.clrs, locator: 'Problem 34-3（Graph coloring）' },
  ],
  reduce(f) {
    const n = f.numVars;
    const m = f.clauses.length;
    const vertices: string[] = [T, F, B];
    const paletteEdges: Edge[] = [
      [T, F],
      [F, B],
      [B, T],
    ];
    const varEdges: Edge[][] = [];
    for (let i = 1; i <= n; i++) {
      vertices.push(posVertex(i), negVertex(i));
      varEdges.push([
        [posVertex(i), negVertex(i)],
        [posVertex(i), B],
        [negVertex(i), B],
      ]);
    }
    const clauseEdges: Edge[][] = [];
    for (let j = 1; j <= m; j++) {
      for (const p of GADGET_PARTS) vertices.push(gadgetVertex(j, p));
      clauseEdges.push(orGadgetEdges(j, f.clauses[j - 1]));
    }
    const instance: ThreeColoringInstance = {
      vertices,
      edges: [...paletteEdges, ...varEdges.flat(), ...clauseEdges.flat()],
    };

    // レイアウト：上段にパレット、中段に変数、下段に節ガジェット
    const varSpan = (n - 1) * 2.4 + 1;
    const gadgetSpan = (m - 1) * 3.2 + 1.8;
    const width = Math.max(varSpan, gadgetSpan);
    const positions: Record<string, Point> = {
      [B]: { x: width / 2, y: -1.2 },
      [T]: { x: width / 2 - 1, y: 0 },
      [F]: { x: width / 2 + 1, y: 0 },
    };
    const varLeft = (width - varSpan) / 2;
    for (let i = 1; i <= n; i++) {
      positions[posVertex(i)] = { x: varLeft + (i - 1) * 2.4, y: 2 };
      positions[negVertex(i)] = { x: varLeft + (i - 1) * 2.4 + 1, y: 2 };
    }
    const gLeft = (width - gadgetSpan) / 2;
    for (let j = 1; j <= m; j++)
      for (const p of GADGET_PARTS) {
        const o = GADGET_OFFSETS[p];
        positions[gadgetVertex(j, p)] = { x: gLeft + (j - 1) * 3.2 + o.x, y: 4 + o.y };
      }
    const labels: Record<string, string> = { [T]: 'T', [F]: 'F', [B]: 'B' };
    for (let i = 1; i <= n; i++) {
      labels[posVertex(i)] = `x${i}`;
      labels[negVertex(i)] = `¬x${i}`;
    }
    for (let j = 1; j <= m; j++) {
      for (const p of GADGET_PARTS) labels[gadgetVertex(j, p)] = '';
      labels[gadgetVertex(j, 'r1')] = '∨';
      labels[gadgetVertex(j, 'o')] = `C${j}`;
    }
    const groups = [
      { id: 'palette', label: 'T / F / B', members: [T, F, B] },
      ...Array.from({ length: m }, (_, j) => ({
        id: `g${j + 1}`,
        label: `C${j + 1}`,
        members: GADGET_PARTS.map((p) => gadgetVertex(j + 1, p)),
      })),
    ];

    const edgesRefs = (es: Edge[]): ElementRef[] => es.map(([u, v]) => eRef(u, v));
    const gadgetRefs = (j: number): ElementRef[] => [
      ...GADGET_PARTS.map((p) => vRef(gadgetVertex(j, p))),
      ...edgesRefs(clauseEdges[j - 1]),
    ];
    const [first, rest] = firstAndRest(Array.from({ length: m }, (_, j) => j + 1));
    const trace = [
      step(
        { ja: '色の基準になる三角形を作る', en: 'Build the palette triangle' },
        {
          ja: '頂点 T（真）・F（偽）・B（基準）を三角形に結びます。3色で塗ると必ず別々の色になるので、それぞれの色を「真」「偽」「基準」と呼ぶことにします。',
          en: 'Connect T (true), F (false) and B (base) in a triangle. In any 3-coloring they get distinct colors, which we call True, False and Base.',
        },
        [],
        [vRef(T), vRef(F), vRef(B), ...edgesRefs(paletteEdges)],
      ),
      step(
        { ja: '変数ごとに xᵢ と ¬xᵢ を作る', en: 'Add xᵢ and ¬xᵢ for every variable' },
        {
          ja: 'xᵢ と ¬xᵢ を結び、両方を B にも結びます。すると片方は「真」、もう片方は「偽」の色になり、変数の真偽を表します。',
          en: 'Connect xᵢ to ¬xᵢ and both to B. One of them must be True-colored and the other False-colored: this is the truth value.',
        },
        Array.from({ length: n }, (_, i) => varRef(i + 1)),
        Array.from({ length: n }, (_, i) => [vRef(posVertex(i + 1)), vRef(negVertex(i + 1)), ...edgesRefs(varEdges[i])]).flat(),
      ),
      step(
        { ja: '節 C1 を OR ガジェットにする', en: 'Build the OR gadget for clause C1' },
        {
          ja: '2つの OR ゲート（各3頂点）をつなぎ、最後の頂点を F と B に結んで「真」の色を強制します。入力のリテラルがすべて「偽」だと矛盾して塗れません。',
          en: 'Chain two OR gates (three vertices each) and tie the output to F and B, forcing it to be True. If all input literals are False, the gadget cannot be colored.',
        },
        first.flatMap((j) => clauseWithLiterals(f, j)),
        first.flatMap(gadgetRefs),
      ),
    ];
    if (rest.length > 0)
      trace.push(
        step(
          { ja: '残りの節にも OR ガジェットを作る', en: 'Add OR gadgets for the remaining clauses' },
          {
            ja: `C2〜C${m} にも同じガジェットを作ります。リテラルが3つ未満の節は、最後のリテラルを繰り返して入力にします。`,
            en: `C2…C${m} get the same gadget. Clauses with fewer than three literals repeat their last literal.`,
          },
          rest.flatMap((j) => clauseWithLiterals(f, j)),
          rest.flatMap(gadgetRefs),
        ),
      );
    return { instance, trace, layoutHint: { type: 'positions', positions, labels, groups } };
  },
  liftCertificate(f, _g, col) {
    return Array.from({ length: f.numVars }, (_, i) => col[posVertex(i + 1)] === col[T]);
  },
  pushCertificate(f, _g, a) {
    const col: ThreeColoringCertificate = { [T]: 0, [F]: 1, [B]: 2 };
    for (let i = 1; i <= f.numVars; i++) {
      col[posVertex(i)] = a[i - 1] ? 0 : 1;
      col[negVertex(i)] = a[i - 1] ? 1 : 0;
    }
    // 各ガジェットは6頂点なので 3^6 通りを順に試す（決定的）
    f.clauses.forEach((clause, idx) => {
      const j = idx + 1;
      const edges = orGadgetEdges(j, clause);
      for (let code = 0; code < 3 ** GADGET_PARTS.length; code++) {
        let c = code;
        for (const p of GADGET_PARTS) {
          col[gadgetVertex(j, p)] = c % 3;
          c = Math.floor(c / 3);
        }
        if (edges.every(([u, v]) => col[u] !== col[v])) return;
      }
      // 充足しない割り当てを渡された場合：彩色不能なので最後の候補のまま返す（verify が false になる）
    });
    return col;
  },
};
