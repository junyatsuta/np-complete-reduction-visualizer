import type { ElementRef, LayoutGroup, Point, ReductionDef } from '../../types';
import { clauseWithLiterals, formatLiteral, literalValue, varRef, type Assignment, type Cnf } from '../../shared/cnf';
import { eRef, vRef, type Edge } from '../../shared/graph';
import type { VertexCoverInstance } from '../../problems/vertex-cover';
import { REFS, firstAndRest, param, step } from '../helpers';

/** 変数 xᵢ の「真」「偽」の頂点 */
export const litVertex = (i: number, positive: boolean): string => `x${i}:${positive ? 'T' : 'F'}`;
/** 節 j の k 番目のリテラルの頂点 */
export const clauseVertex = (j: number, k: number): string => `c${j}:l${k}`;
const vertexOfLiteral = (lit: number): string => litVertex(Math.abs(lit), lit > 0);

export const threeSatToVertexCover: ReductionDef<Cnf, Assignment, VertexCoverInstance, string[]> = {
  id: '3sat-to-vertex-cover',
  from: '3sat',
  to: 'vertex-cover',
  name: { ja: '3-SAT → 頂点被覆', en: '3-SAT → Vertex Cover' },
  summary: {
    ja: '変数ごとに xᵢ と ¬xᵢ を結ぶ辺、節ごとにリテラルの三角形を作り、三角形の頂点を同じリテラルの頂点と結ぶ。k = 変数の数 + Σ（節のリテラル数 − 1）（3リテラルの節だけなら 変数の数 + 2 × 節の数）。',
    en: 'One edge xᵢ–¬xᵢ per variable, one triangle per clause, and an edge from each triangle corner to its literal. k = n + Σ(|c| − 1) (n + 2m when every clause has 3 literals).',
  },
  blowup: { ja: '頂点 2n + 3m、辺 n + 6m', en: '2n + 3m vertices, n + 6m edges' },
  references: [{ ...REFS.gareyJohnson1979, locator: 'Theorem 3.3（3SAT ∝ VERTEX COVER）' }],
  reduce(f) {
    const n = f.numVars;
    const m = f.clauses.length;
    const varEdges: Edge[] = Array.from({ length: n }, (_, i) => [litVertex(i + 1, true), litVertex(i + 1, false)]);
    const gadget = (j: number): { vertices: string[]; inner: Edge[]; links: Edge[] } => {
      const c = f.clauses[j - 1];
      const vertices = c.map((_, k) => clauseVertex(j, k + 1));
      const inner: Edge[] = [];
      for (let a = 0; a < vertices.length; a++) for (let b = a + 1; b < vertices.length; b++) inner.push([vertices[a], vertices[b]]);
      const links: Edge[] = c.map((lit, k) => [clauseVertex(j, k + 1), vertexOfLiteral(lit)]);
      return { vertices, inner, links };
    };
    const gadgets = Array.from({ length: m }, (_, j) => gadget(j + 1));
    // 節の頂点が |c| 個なら、そのうち |c| − 1 個は必ず被覆に入る（節の中の辺を押さえるため）
    const k = n + f.clauses.reduce((s, c) => s + c.length - 1, 0);
    const instance: VertexCoverInstance = {
      vertices: [...varEdges.flat(), ...gadgets.flatMap((g) => g.vertices)],
      edges: [...varEdges, ...gadgets.flatMap((g) => [...g.inner, ...g.links])],
      k,
    };

    // レイアウト：変数の辺を上に横一列、節の三角形を下に横一列
    const positions: Record<string, Point> = {};
    const labels: Record<string, string> = {};
    const varGap = 2.6;
    const clauseGap = 3;
    const width = Math.max((n - 1) * varGap + 1.4, (m - 1) * clauseGap);
    const varLeft = (width - ((n - 1) * varGap + 1.4)) / 2;
    for (let i = 1; i <= n; i++) {
      positions[litVertex(i, true)] = { x: varLeft + (i - 1) * varGap, y: 0 };
      positions[litVertex(i, false)] = { x: varLeft + (i - 1) * varGap + 1.4, y: 0 };
      labels[litVertex(i, true)] = `x${i}`;
      labels[litVertex(i, false)] = `¬x${i}`;
    }
    const clauseLeft = (width - (m - 1) * clauseGap) / 2;
    const shapes: Record<number, Point[]> = {
      1: [{ x: 0, y: 4 }],
      2: [
        { x: -0.7, y: 4 },
        { x: 0.7, y: 4 },
      ],
      3: [
        { x: -0.8, y: 4.9 },
        { x: 0, y: 3.7 },
        { x: 0.8, y: 4.9 },
      ],
    };
    f.clauses.forEach((c, idx) => {
      const cx = clauseLeft + idx * clauseGap;
      c.forEach((lit, k2) => {
        const p = shapes[c.length][k2];
        positions[clauseVertex(idx + 1, k2 + 1)] = { x: cx + p.x, y: p.y };
        labels[clauseVertex(idx + 1, k2 + 1)] = formatLiteral(lit);
      });
    });
    const groups: LayoutGroup[] = f.clauses.map((_, idx) => ({ id: `C${idx + 1}`, label: `C${idx + 1}`, members: gadgets[idx].vertices }));

    const edgeRefs = (es: Edge[]): ElementRef[] => es.map(([u, v]) => eRef(u, v));
    const gadgetRefs = (j: number): ElementRef[] => [...gadgets[j - 1].vertices.map(vRef), ...edgeRefs(gadgets[j - 1].inner), ...edgeRefs(gadgets[j - 1].links)];
    const [first, rest] = firstAndRest(Array.from({ length: m }, (_, j) => j + 1));
    const trace = [
      step(
        { ja: '変数ごとに xᵢ — ¬xᵢ の辺を作る', en: 'One edge xᵢ — ¬xᵢ per variable' },
        {
          ja: 'この辺を押さえるには、xᵢ か ¬xᵢ のどちらかを被覆に入れる必要があります。入れた方のリテラルを「真」と読みます。',
          en: 'To cover this edge, xᵢ or ¬xᵢ must be in the cover. Read the chosen one as the true literal.',
        },
        Array.from({ length: n }, (_, i) => varRef(i + 1)),
        [...varEdges.flat().map(vRef), ...edgeRefs(varEdges)],
      ),
      step(
        { ja: '節 C1 をリテラルの三角形にし、同じリテラルの頂点と結ぶ', en: 'Turn C1 into a triangle linked to its literals' },
        {
          ja: '節のリテラルごとに頂点を作り、互いに辺で結びます。三角形を押さえるには3頂点のうち2つが必要で、残った1つから上へ伸びる辺は、上のリテラルの頂点（＝真のリテラル）で押さえるしかありません。',
          en: 'Make one vertex per literal of the clause, all joined together. Covering a triangle needs two of its corners; the edge from the remaining corner must be covered from above, by a true literal.',
        },
        first.flatMap((j) => clauseWithLiterals(f, j)),
        first.flatMap(gadgetRefs),
      ),
    ];
    if (rest.length > 0)
      trace.push(
        step(
          { ja: '残りの節も同じように作る', en: 'Do the same for the other clauses' },
          {
            ja: `C2〜C${m} も同様です。リテラルが2個の節は辺、1個の節は頂点1つになります。`,
            en: `C2…C${m} likewise. A 2-literal clause becomes an edge, a 1-literal clause a single vertex.`,
          },
          rest.flatMap((j) => clauseWithLiterals(f, j)),
          rest.flatMap(gadgetRefs),
        ),
      );
    trace.push(
      step(
        { ja: 'k を「変数の数 + Σ（節のリテラル数 − 1）」にする', en: 'Set k = n + Σ(|c| − 1)' },
        {
          ja: `変数の辺に1つずつ、節の三角形に（リテラル数 − 1）個ずつが最低限必要で、その合計 k = ${k} ちょうどで足りる ⇔ 論理式を真にできる。`,
          en: `At least one vertex per variable edge and (literals − 1) per clause are needed; exactly k = ${k} suffice ⇔ the formula is satisfiable.`,
        },
        [],
        [param('k')],
      ),
    );
    return { instance, trace, layoutHint: { type: 'positions', positions, labels, groups } };
  },
  liftCertificate(f, _g, cover) {
    const c = new Set(cover);
    return Array.from({ length: f.numVars }, (_, i) => c.has(litVertex(i + 1, true)));
  },
  pushCertificate(f, _g, a) {
    const cover: string[] = [];
    for (let i = 1; i <= f.numVars; i++) cover.push(litVertex(i, a[i - 1]));
    f.clauses.forEach((c, idx) => {
      const keep = Math.max(0, c.findIndex((lit) => literalValue(lit, a)));
      c.forEach((_, k) => {
        if (k !== keep) cover.push(clauseVertex(idx + 1, k + 1));
      });
    });
    return cover;
  },
};
