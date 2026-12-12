import type { ElementRef, ReductionDef } from '../../types';
import { clauseWithLiterals, formatClause, varRef, type Assignment, type Cnf } from '../../shared/cnf';
import type { Planar3SatInstance } from '../../problems/planar-3sat';
import { step } from '../helpers';
import { buildPlanar, type Built, type GadgetRole } from './build';

const GREEK: Partial<Record<GadgetRole, string>> = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', xi: 'ξ' };

function toInstance(b: Built): Planar3SatInstance {
  const clauses = b.clauses.map((c) => c.lits.map(([p, pos]) => (pos ? b.position[p] : -b.position[p])));
  return { numVars: b.points.length, clauses, sides: b.clauses.map((c) => c.side) };
}

/** 点の値：ワイヤは元の変数の値、ガジェットの中の点は両側のワイヤから決まる */
function pointValues(b: Built, a: Assignment): boolean[] {
  return b.points.map((info) => {
    if (info.kind === 'wire') return a[info.variable - 1] === true;
    const g = b.gadgets[info.gadget];
    const x = a[g.a - 1] === true;
    const y = a[g.b - 1] === true;
    const gamma = !x && !y;
    const beta = x && !y;
    switch (info.role) {
      case 'gamma':
        return gamma;
      case 'beta':
        return beta;
      case 'delta':
        return !x && y;
      case 'alpha':
        return x && y;
      default:
        // ξ：γ も β も偽なら真（α ∨ β ∨ γ ∨ δ を2つに分けた節を満たす）
        return !(gamma || beta);
    }
  });
}

export const threeSatToPlanar3Sat: ReductionDef<Cnf, Assignment, Planar3SatInstance, Assignment> = {
  id: '3sat-to-planar-3sat',
  from: '3sat',
  to: 'planar-3sat',
  name: { ja: '3-SAT → 平面3-SAT', en: '3-SAT → Planar 3-SAT' },
  summary: {
    ja: '変数の写しを一列に並べて節で順につなぎ、線が交差する所に Lichtenstein の交差ガジェットを置く。',
    en: 'Lay copies of the variables on one line, chain them with clauses, and put Lichtenstein’s crossover gadget wherever two wires would cross.',
  },
  blowup: {
    ja: '変数・節ともに O(m·n²)（n = 変数の数、m = 節の数）',
    en: 'O(m·n²) variables and clauses (n variables, m clauses)',
  },
  references: [
    {
      authors: 'David Lichtenstein',
      title: 'Planar formulae and their uses',
      year: 1982,
      venue: 'SIAM Journal on Computing 11(2), pp. 329–343',
      locator: '交差ガジェット（crossover box）',
    },
    {
      authors: 'Donald E. Knuth, Arvind Raghunathan',
      title: 'The problem of compatible representatives',
      year: 1992,
      venue: 'SIAM Journal on Discrete Mathematics 5(3), pp. 422–427',
      locator: '変数を一直線に並べ、節を上下に描く形',
    },
    {
      authors: 'Erik D. Demaine (scribes: Quanquan Liu, Jeffrey Bosboom)',
      title: '6.890 Algorithmic Lower Bounds, Lecture 7 notes',
      year: 2014,
      venue: 'MIT',
      locator: '§2.1, Figure 2–3',
    },
  ],
  reduce(f) {
    const b = buildPlanar(f.clauses);
    const instance = toInstance(b);
    const vref = (p: number): ElementRef => varRef(b.position[p]);
    const pointsIn = (stage: number, part: string): ElementRef[] =>
      b.pointStage.flatMap((s, p) => (s.stage === stage && s.part === part ? [vref(p)] : []));
    const clausesIn = (stage: number, part: string): ElementRef[] =>
      b.clauses.flatMap((c, i) => (c.stage === stage && c.part === part ? clauseWithLiterals(instance, i + 1) : []));
    const created = (stage: number, part: string) => [...pointsIn(stage, part), ...clausesIn(stage, part)];

    const used = [...b.root.keys()];
    const trace = [
      step(
        { ja: '変数を一列に並べる', en: 'Put the variables on a line' },
        {
          ja: `節に現れる変数 ${used.map((v) => `x${v}`).join(', ')} を一列に並べます。以後、各変数の値は、等式の節（x ⇔ x′）でつないだ写しの列（ワイヤ）で運びます。ワイヤは1行ごとに線の上側・下側を交互に通ります。`,
          en: `Put the variables ${used.map((v) => `x${v}`).join(', ')} on a line. From now on each value travels along a chain of copies joined by equality clauses (a wire), alternating above and below the line row by row.`,
        },
        used.map(varRef),
        created(0, 'start'),
      ),
    ];
    f.clauses.forEach((clause, idx) => {
      const j = idx + 1;
      const gatherSwaps = b.swapsOf.get(j) ?? 0;
      const middle = b.middleOf.get(j);
      if (gatherSwaps > 0) {
        trace.push(
          step(
            { ja: `C${j} の変数を隣どうしに寄せる`, en: `Bring the variables of C${j} together` },
            {
              ja: `${formatClause(clause)} のワイヤを隣り合わせるため、交差ガジェットを ${gatherSwaps} 個置いて、隣り合う2本のワイヤを入れ替えます。ガジェットの中では、横に進む a1→a2 と、線を突き抜ける b1→b2 が、平面のまま交差します（a1 = a2、b1 = b2 になる組み合わせだけが節をすべて満たす）。`,
              en: `To make the wires of ${formatClause(clause)} adjacent, place ${gatherSwaps} crossover gadget(s), each swapping two neighbouring wires. Inside a gadget the wire a1→a2 and the wire b1→b2 cross without leaving the plane (every clause holds only when a1 = a2 and b1 = b2).`,
            },
            clauseWithLiterals(f, j),
            created(j, 'gather'),
          ),
        );
      }
      const description =
        middle !== undefined
          ? {
              ja: `真ん中のワイヤ x${middle} の写しを作り、交差ガジェットで右隣と入れ替えて外に出します。写しを両隣のワイヤの間で終わらせると、3つの点を1つの節で結んでも、ほかの線と交差しません。`,
              en: `Make a copy of the middle wire x${middle} and swap the original out with a crossover gadget. The copy ends between its two neighbours, so a single clause can read all three without crossing anything.`,
            }
          : {
              ja: '隣り合ったワイヤを、そのまま1つの節で結びます。',
              en: 'The adjacent wires are joined by one clause directly.',
            };
      trace.push(
        step({ ja: `節 C${j} を置く`, en: `Place clause C${j}` }, description, clauseWithLiterals(f, j), created(j, 'place')),
      );
    });
    const labels: Record<string, string> = {};
    b.points.forEach((info, p) => {
      labels[`x${b.position[p]}`] = info.kind === 'wire' ? `x${info.variable}` : (GREEK[info.role] ?? info.role);
    });
    return { instance, trace, layoutHint: { type: 'labels', labels } };
  },
  liftCertificate(f, _g, cb) {
    const b = buildPlanar(f.clauses);
    return Array.from({ length: f.numVars }, (_, i) => {
      const p = b.root.get(i + 1);
      return p === undefined ? false : cb[b.position[p] - 1] === true;
    });
  },
  pushCertificate(f, g, a) {
    const b = buildPlanar(f.clauses);
    const values = pointValues(b, a);
    const out = new Array<boolean>(g.numVars).fill(false);
    values.forEach((v, p) => (out[b.position[p] - 1] = v));
    return out;
  },
};
