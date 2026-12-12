import type { Point, ReductionDef } from '../../types';
import { clauseWithLiterals, varRef, type Assignment, type Cnf } from '../../shared/cnf';
import { edgeId, eRef, vRef, type Edge } from '../../shared/graph';
import type { MaxCutCertificate, MaxCutInstance } from '../../problems/max-cut';
import { REFS, firstAndRest, param, step } from '../helpers';

/** リテラル xᵢ（positive）または ¬xᵢ の頂点 */
export const literalVertex = (lit: number): string => `x${Math.abs(lit)}:${lit > 0 ? 'T' : 'F'}`;

/** 節の扱い。triangle / edge は辺を張る（max はその節から取れるカットの最大）。always は必ず NAE を満たす。never は満たせない */
export type ClausePlan =
  | { kind: 'edges'; lits: number[]; max: number }
  | { kind: 'always' }
  | { kind: 'never' };

export function planClause(c: number[]): ClausePlan {
  const lits = [...new Set(c)];
  if (lits.some((l) => lits.includes(-l))) return { kind: 'always' };
  if (lits.length === 1) return { kind: 'never' };
  // 異なるリテラルが2つなら辺1本（最大1）、3つなら三角形（最大2。全部同じ側でなければ2）
  return { kind: 'edges', lits, max: lits.length === 2 ? 1 : 2 };
}

const pairsOf = (lits: number[]): [number, number][] => {
  const out: [number, number][] = [];
  for (let a = 0; a < lits.length; a++) for (let b = a + 1; b < lits.length; b++) out.push([lits[a], lits[b]]);
  return out;
};

export const nae3SatToMaxCut: ReductionDef<Cnf, Assignment, MaxCutInstance, MaxCutCertificate> = {
  id: 'nae-3sat-to-max-cut',
  from: 'nae-3sat',
  to: 'max-cut',
  name: { ja: 'NAE-3SAT → 最大カット', en: 'NAE-3SAT → Max Cut' },
  summary: {
    ja: '変数ごとに xᵢ と ¬xᵢ の頂点を作って重い辺で結び、節ごとにリテラルの頂点を三角形で結ぶ。三角形のカットは、3頂点が同じ側にないとき（NAE を満たすとき）だけ 2 になる。',
    en: 'Make vertices xᵢ and ¬xᵢ joined by a heavy edge, and join the literals of each clause in a triangle. A triangle contributes 2 to the cut exactly when its corners are not all on one side (the clause is NAE-satisfied).',
  },
  blowup: { ja: '頂点 2n、辺 ≤ n + 3m', en: '2n vertices, ≤ n + 3m edges' },
  references: [{ ...REFS.papadimitriou1994, locator: 'Theorem 9.5（NAESAT から MAX CUT へ）' }],
  reduce(f) {
    const n = f.numVars;
    const vertices: string[] = [];
    for (let i = 1; i <= n; i++) vertices.push(literalVertex(i), literalVertex(-i));

    // 変数の辺の重み：その変数が現れる回数（Papadimitriou の多重辺の本数）
    const occ = new Array<number>(n + 1).fill(0);
    for (const c of f.clauses) for (const l of c) occ[Math.abs(l)]++;

    const edges: Edge[] = [];
    const weights: Record<string, bigint> = {};
    const addEdge = (u: string, v: string, w: number): { edge: Edge; isNew: boolean } => {
      const [a, b] = vertices.indexOf(u) < vertices.indexOf(v) ? [u, v] : [v, u];
      const id = edgeId(a, b);
      const isNew = weights[id] === undefined;
      if (isNew) {
        edges.push([a, b]);
        weights[id] = 0n;
      }
      weights[id] += BigInt(w);
      return { edge: [a, b], isNew };
    };

    const varEdges: Edge[] = [];
    for (let i = 1; i <= n; i++)
      if (occ[i] > 0) {
        varEdges.push(addEdge(literalVertex(i), literalVertex(-i), occ[i]).edge);
      }
    const varWeight = occ.reduce((s, x) => s + x, 0);

    const plans = f.clauses.map(planClause);
    const created: Edge[][] = plans.map((pl) => {
      if (pl.kind !== 'edges') return [];
      const out: Edge[] = [];
      for (const [a, b] of pairsOf(pl.lits)) {
        const r = addEdge(literalVertex(a), literalVertex(b), 1);
        if (r.isNew) out.push(r.edge);
      }
      return out;
    });
    // 満たせない節（リテラル1つ）は辺を作らずに、目標だけ 1 上げる（届かなくなる）
    const clauseMax = plans.reduce((s, pl) => s + (pl.kind === 'edges' ? pl.max : pl.kind === 'never' ? 1 : 0), 0);
    const k = BigInt(varWeight + clauseMax);
    const instance: MaxCutInstance = { vertices, edges, weights, k };

    // レイアウト：x₁, ¬x₁, x₂, ¬x₂, … を円に並べる（変数の辺は隣どうしの短い弦になる）
    const r = Math.max(2, (2 * n) / 3.2);
    const positions: Record<string, Point> = {};
    const labels: Record<string, string> = {};
    vertices.forEach((v, idx) => {
      const a = (2 * Math.PI * idx) / vertices.length - Math.PI / 2;
      positions[v] = { x: r * Math.cos(a), y: r * Math.sin(a) };
      const i = Math.floor(idx / 2) + 1;
      labels[v] = idx % 2 === 0 ? `x${i}` : `¬x${i}`;
    });

    const clauseIdx = plans.map((_, j) => j).filter((j) => plans[j].kind === 'edges');
    const [firstArr, rest] = firstAndRest(clauseIdx);
    const first = firstArr[0];
    const special = plans.map((pl, j) => ({ pl, j })).filter(({ pl }) => pl.kind !== 'edges');
    const edgeRefs = (es: Edge[]) => es.map(([u, v]) => eRef(u, v));

    const trace = [
      step(
        { ja: '変数ごとに xᵢ と ¬xᵢ の頂点を作り、重い辺で結ぶ', en: 'Vertices xᵢ and ¬xᵢ joined by a heavy edge' },
        {
          ja: '辺の重みは、その変数が節に現れる回数です。真のリテラルの頂点を片側、偽のリテラルの頂点を反対側に置くと、変数の辺はすべてカットをまたぎます。',
          en: 'The weight is the number of times the variable occurs. Putting the true literals on one side and the false ones on the other cuts every variable edge.',
        },
        Array.from({ length: n }, (_, i) => varRef(i + 1)),
        [...vertices.map(vRef), ...edgeRefs(varEdges)],
      ),
      ...(first === undefined
        ? []
        : [
            step(
              { ja: `節 C${first + 1} のリテラルを三角形で結ぶ`, en: `Join the literals of C${first + 1} in a triangle` },
              {
                ja: '三角形の3頂点を2組に分けると、またぐ辺は 2 本（全部が同じ側なら 0 本）。つまり、この節のリテラルが全部同じ値でない（NAE を満たす）ときだけ 2 を稼げます。リテラルが2つの節は辺1本で、2つの値が違うときだけ 1 です。',
                en: 'Splitting a triangle cuts 2 of its edges, or 0 if all three corners are on one side. So the clause earns 2 exactly when its literals are not all equal. A 2-literal clause is a single edge, earning 1 when the two values differ.',
              },
              clauseWithLiterals(f, first + 1),
              edgeRefs(created[first]),
            ),
          ]),
      ...(rest.length
        ? [
            step(
              { ja: '残りの節も同じようにする', en: 'Do the same for the other clauses' },
              {
                ja: '同じ2頂点を結ぶ辺が何度も出てきたら、1本の辺の重みを足し合わせます。',
                en: 'When two clauses join the same pair, their weights are added on one edge.',
              },
              rest.flatMap((j) => clauseWithLiterals(f, j + 1)),
              edgeRefs(rest.flatMap((j) => created[j])),
            ),
          ]
        : []),
      ...(special.length
        ? [
            step(
              { ja: '特別な節', en: 'Special clauses' },
              {
                ja: 'x と ¬x を両方含む節は、いつでも NAE を満たすので何も作りません。リテラルが1種類しかない節は決して満たせないので、辺を作らずに目標だけを 1 上げます（目標に届かなくなります）。',
                en: 'A clause with both x and ¬x is always NAE-satisfied, so it adds nothing. A clause with a single distinct literal can never be satisfied; it adds 1 to the target and no edge, so the target becomes unreachable.',
              },
              special.flatMap(({ j }) => clauseWithLiterals(f, j + 1)),
              [],
            ),
          ]
        : []),
      step(
        { ja: `目標 k = ${k} にする`, en: `Set the target k = ${k}` },
        {
          ja: `変数の辺の重みの合計 ${varWeight} と、各節の最大値の合計 ${clauseMax} を足します。どの部分も自分の最大値を超えられないので、カットが k 以上 ⇔ 変数の辺がすべてまたぎ（割り当てに矛盾がなく）、どの節も最大値を取る（NAE を満たす）。`,
          en: `Add the variable weights (${varWeight}) and the clause maxima (${clauseMax}). No part can exceed its maximum, so a cut ≥ k ⇔ every variable edge is cut (a consistent assignment) and every clause attains its maximum (is NAE-satisfied).`,
        },
        [],
        [param('k')],
      ),
    ];
    return { instance, trace, layoutHint: { type: 'positions', positions, labels } };
  },
  liftCertificate: (f, _b, side) => {
    const s = new Set(side);
    return Array.from({ length: f.numVars }, (_, i) => s.has(literalVertex(i + 1)));
  },
  pushCertificate: (f, _b, a) => {
    const out: string[] = [];
    for (let i = 1; i <= f.numVars; i++) out.push(literalVertex(a[i - 1] ? i : -i));
    return out;
  },
};
