import type { ElementRef, Point, ReductionDef } from '../../types';
import { clauseWithLiterals, literalRef, type Assignment, type Cnf } from '../../shared/cnf';
import { eRef, vRef, type Edge } from '../../shared/graph';
import type { IndependentSetInstance } from '../../problems/independent-set';
import { REFS, firstAndRest, gridSlot, param, step } from '../helpers';
import {
  assignmentFromLiterals,
  clauseGroups,
  literalLabels,
  literalVertices,
  literalsFromAssignment,
  triangleOffset,
} from '../literal-vertices';

export const threeSatToIndependentSet: ReductionDef<Cnf, Assignment, IndependentSetInstance, string[]> = {
  id: '3sat-to-independent-set',
  from: '3sat',
  to: 'independent-set',
  name: { ja: '3-SAT → 独立集合', en: '3-SAT → Independent Set' },
  summary: {
    ja: '各節を三角形にし、矛盾するリテラルどうしを辺で結ぶ。節の数だけの独立集合 ⇔ 充足割り当て。',
    en: 'Turn every clause into a triangle and connect contradictory literals. An independent set of size m ⇔ a satisfying assignment.',
  },
  blowup: { ja: '頂点 ≤ 3m、辺 ≤ 3m + 9m²/2', en: '≤ 3m vertices, ≤ 3m + 9m²/2 edges' },
  references: [
    { ...REFS.gareyJohnson1979, locator: '§3.1.3（VC と IS, CLIQUE の関係）' },
    { ...REFS.sipser, locator: 'Theorem 7.32（クリーク版の構成を補グラフで読み替え）' },
    REFS.karp1972,
  ],
  reduce(f) {
    const vs = literalVertices(f);
    const m = f.clauses.length;
    const clauseEdges: Edge[][] = f.clauses.map((_, j) => {
      const group = vs.filter((v) => v.clause === j + 1);
      const es: Edge[] = [];
      for (let a = 0; a < group.length; a++)
        for (let b = a + 1; b < group.length; b++) es.push([group[a].id, group[b].id]);
      return es;
    });
    const conflictEdges: Edge[] = [];
    const conflictSources: ElementRef[] = [];
    for (let a = 0; a < vs.length; a++)
      for (let b = a + 1; b < vs.length; b++) {
        const u = vs[a];
        const v = vs[b];
        if (u.clause !== v.clause && u.literal === -v.literal) {
          conflictEdges.push([u.id, v.id]);
          conflictSources.push(literalRef(u.clause, u.index), literalRef(v.clause, v.index));
        }
      }
    const instance: IndependentSetInstance = {
      vertices: vs.map((v) => v.id),
      edges: [...clauseEdges.flat(), ...conflictEdges],
      k: m,
    };

    const perRow = Math.min(m, 5);
    const positions: Record<string, Point> = {};
    for (const v of vs) {
      const c = gridSlot(v.clause - 1, perRow, 3, 3);
      const o = triangleOffset(v.index, f.clauses[v.clause - 1].length);
      positions[v.id] = { x: c.x + o.x, y: c.y + o.y };
    }

    const gadget = (j: number): ElementRef[] => [
      ...vs.filter((v) => v.clause === j).map((v) => vRef(v.id)),
      ...clauseEdges[j - 1].map(([u, v]) => eRef(u, v)),
    ];
    const [first, rest] = firstAndRest(f.clauses.map((_, j) => j + 1));
    const trace = [
      step(
        { ja: '節 C1 を三角形にする', en: 'Turn clause C1 into a triangle' },
        {
          ja: '節のリテラル1つにつき頂点を1つ作り、同じ節の頂点どうしをすべて辺で結びます。独立集合はこの三角形から1つまでしか頂点を選べません。',
          en: 'Create one vertex per literal and connect all vertices of the same clause. An independent set can pick at most one vertex from each triangle.',
        },
        first.flatMap((j) => clauseWithLiterals(f, j)),
        first.flatMap(gadget),
      ),
    ];
    if (rest.length > 0)
      trace.push(
        step(
          { ja: '残りの節も三角形にする', en: 'Do the same for the other clauses' },
          {
            ja: `C2〜C${m} も同じように三角形（リテラルが少ない節は辺や点）にします。`,
            en: `C2…C${m} become triangles too (shorter clauses become an edge or a single vertex).`,
          },
          rest.flatMap((j) => clauseWithLiterals(f, j)),
          rest.flatMap(gadget),
        ),
      );
    trace.push(
      step(
        { ja: '矛盾するリテラルを辺で結ぶ', en: 'Connect contradictory literals' },
        {
          ja: `x と ¬x のように同時に真にできないリテラルの頂点どうしを結びます（${conflictEdges.length} 本）。これで矛盾する選び方ができなくなります。`,
          en: `Connect every pair of vertices labelled x and ¬x (${conflictEdges.length} edges), so contradictory choices are impossible.`,
        },
        conflictSources,
        conflictEdges.map(([u, v]) => eRef(u, v)),
      ),
      step(
        { ja: '目標 k を節の数にする', en: 'Set the target k to the number of clauses' },
        {
          ja: `k = ${m}。各三角形から1つずつ選べる ⇔ 各節で1つずつ真のリテラルを選べる ⇔ 論理式が充足可能。`,
          en: `k = ${m}. Picking one vertex per triangle ⇔ one true literal per clause ⇔ the formula is satisfiable.`,
        },
        f.clauses.map((_, j): ElementRef => ({ kind: 'clause', id: `c${j + 1}` })),
        [param('k')],
      ),
    );
    return {
      instance,
      trace,
      layoutHint: { type: 'positions', positions, labels: literalLabels(vs), groups: clauseGroups(f, vs) },
    };
  },
  liftCertificate: (f, _g, s) => assignmentFromLiterals(f, literalVertices(f), s),
  pushCertificate: (f, _g, a) => literalsFromAssignment(f, literalVertices(f), a),
};
