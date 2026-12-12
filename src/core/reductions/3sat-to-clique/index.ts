import type { ElementRef, Point, ReductionDef } from '../../types';
import { clauseRef, clauseWithLiterals, type Assignment, type Cnf } from '../../shared/cnf';
import { eRef, vRef, type Edge } from '../../shared/graph';
import type { CliqueInstance } from '../../problems/clique';
import { REFS, param, step } from '../helpers';
import {
  assignmentFromLiterals,
  clauseGroups,
  literalLabels,
  literalVertices,
  literalsFromAssignment,
  triangleOffset,
} from '../literal-vertices';

export const threeSatToClique: ReductionDef<Cnf, Assignment, CliqueInstance, string[]> = {
  id: '3sat-to-clique',
  from: '3sat',
  to: 'clique',
  name: { ja: '3-SAT → クリーク', en: '3-SAT → Clique' },
  summary: {
    ja: 'リテラルを頂点にし、別の節にあって矛盾しないリテラルどうしを結ぶ。大きさ m のクリーク ⇔ 充足割り当て。',
    en: 'Literals become vertices; connect literals from different clauses that do not contradict. A clique of size m ⇔ a satisfying assignment.',
  },
  blowup: { ja: '頂点 ≤ 3m、辺 ≤ 9m²/2', en: '≤ 3m vertices, ≤ 9m²/2 edges' },
  references: [{ ...REFS.sipser, locator: 'Theorem 7.32（3SAT ≤p CLIQUE）' }, REFS.karp1972],
  reduce(f) {
    const vs = literalVertices(f);
    const m = f.clauses.length;
    const edges: Edge[] = [];
    for (let a = 0; a < vs.length; a++)
      for (let b = a + 1; b < vs.length; b++) {
        const u = vs[a];
        const v = vs[b];
        if (u.clause !== v.clause && u.literal !== -v.literal) edges.push([u.id, v.id]);
      }
    const instance: CliqueInstance = { vertices: vs.map((v) => v.id), edges, k: m };

    // 長い節（SAT → クリークで使う）は多角形が大きくなるので、そのぶん円を広げる
    const longest = Math.max(...f.clauses.map((c) => c.length));
    const spread = longest > 3 ? 0.8 / Math.sin(Math.PI / longest) / 0.8 : 1;
    const radius = Math.max(2.2, m * 0.85 * spread, longest > 3 ? spread * 2.4 : 0);
    const positions: Record<string, Point> = {};
    for (const v of vs) {
      const ang = (2 * Math.PI * (v.clause - 1)) / m - Math.PI / 2;
      // 三角形の「上」の頂点が外側を向くように回す（別の節の頂点と一直線に並びにくくする）
      const o = triangleOffset(v.index, f.clauses[v.clause - 1].length);
      const rot = ang + Math.PI / 2;
      const ox = o.x * Math.cos(rot) - o.y * Math.sin(rot);
      const oy = o.x * Math.sin(rot) + o.y * Math.cos(rot);
      positions[v.id] = { x: radius * Math.cos(ang) + ox * 0.9, y: radius * Math.sin(ang) + oy * 0.9 };
    }
    const trace = [
      step(
        { ja: 'リテラルを頂点にする', en: 'Make a vertex for every literal' },
        {
          ja: '各節のリテラル1つにつき頂点を1つ作り、節ごとにまとめて並べます。同じ節の頂点どうしは結びません。',
          en: 'Create one vertex per literal occurrence, grouped by clause. Vertices of the same clause are never connected.',
        },
        f.clauses.flatMap((_, j) => clauseWithLiterals(f, j + 1)),
        vs.map((v) => vRef(v.id)),
      ),
      step(
        { ja: '両立するリテラルを結ぶ', en: 'Connect compatible literals' },
        {
          ja: `別々の節にあり、x と ¬x のように矛盾しない頂点の組をすべて辺で結びます（${edges.length} 本）。クリークは「同時に真にできるリテラルの集まり」になります。`,
          en: `Connect every pair of vertices from different clauses that are not x and ¬x (${edges.length} edges). A clique is a set of literals that can all be true together.`,
        },
        f.clauses.map((_, j) => clauseRef(j + 1)),
        edges.map(([u, v]) => eRef(u, v)),
      ),
      step(
        { ja: '目標 k を節の数にする', en: 'Set the target k to the number of clauses' },
        {
          ja: `k = ${m}。大きさ ${m} のクリークは各節から1つずつリテラルを選んだもので、それらは同時に真にできます。`,
          en: `k = ${m}. A clique of size ${m} picks one literal from each clause, all simultaneously satisfiable.`,
        },
        f.clauses.map((_, j): ElementRef => clauseRef(j + 1)),
        [param('k')],
      ),
    ];
    return {
      instance,
      trace,
      layoutHint: { type: 'positions', positions, labels: literalLabels(vs), groups: clauseGroups(f, vs) },
    };
  },
  liftCertificate: (f, _g, s) => assignmentFromLiterals(f, literalVertices(f), s),
  pushCertificate: (f, _g, a) => literalsFromAssignment(f, literalVertices(f), a),
};
