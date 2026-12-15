import type { ElementRef, ReductionDef } from '../../types';
import { clauseRef, clauseWithLiterals, formatClause, literalRef, varRef, type Assignment } from '../../shared/cnf';
import type { Planar3SatInstance } from '../../problems/planar-3sat';
import type { PlanarPositiveOneInThreeInstance } from '../../problems/planar-positive-1-in-3-sat';
import { step } from '../helpers';
import { buildPositive, type Built } from './build';

/** 節がすべて省かれたときの、いつでも満たせる出力 */
const TRIVIAL: PlanarPositiveOneInThreeInstance = { numVars: 3, clauses: [[1, 2, 3]], sides: ['above'] };

const cache: { key: string; built: Built }[] = [];
function builtOf(f: Planar3SatInstance): Built {
  const key = JSON.stringify([f.numVars, f.clauses, f.sides]);
  const hit = cache.find((c) => c.key === key);
  if (hit) return hit.built;
  const built = buildPositive(f.numVars, f.clauses, f.sides);
  cache.unshift({ key, built });
  cache.length = Math.min(cache.length, 4);
  return built;
}

function toInstance(b: Built): PlanarPositiveOneInThreeInstance {
  if (b.points.length === 0) return TRIVIAL;
  return {
    numVars: b.points.length,
    clauses: b.clauses.map((c) => c.pts.map((p) => b.position[p]).sort((x, y) => x - y)),
    sides: b.clauses.map((c) => c.side),
  };
}

export const planar3SatToPlanarPositive1In3Sat: ReductionDef<Planar3SatInstance, Assignment, PlanarPositiveOneInThreeInstance, Assignment> = {
  id: 'planar-3sat-to-planar-positive-1-in-3-sat',
  from: 'planar-3sat',
  to: 'planar-positive-1-in-3-sat',
  name: { ja: '平面3-SAT → 平面・正の 1-in-3 SAT', en: 'Planar 3-SAT → Planar Positive 1-in-3 SAT' },
  summary: {
    ja: '否定は、値が交互になる変数の鎖に置き換えて消す。「または」の節は、ちょうど1つが真になる節を組み合わせた部品に置き換える。どちらも、変数の列の上下に交差なく並べられる。',
    en: 'Remove negations by replacing each variable with a chain of copies whose values alternate, and replace each “or” clause by a gadget built from exactly-one clauses. Everything still fits above and below the line of variables without crossings.',
  },
  blowup: {
    ja: '変数・節ともに O(n + m)（n = 変数の数、m = 節の数）。節1つにつき変数 20 個・節 16 個ほど',
    en: 'O(n + m) variables and clauses (n variables, m clauses); about 20 variables and 16 clauses per clause',
  },
  references: [
    {
      authors: 'Wolfgang Mulzer, Günter Rote',
      title: 'Minimum-weight triangulation is NP-hard',
      year: 2008,
      venue: 'Journal of the ACM 55(2), Article 11（arXiv:cs/0601002v3）',
      locator: '§3, Proposition 3.3, Lemma 3.4–3.5, Figure 6–8',
    },
    {
      authors: 'David Lichtenstein',
      title: 'Planar formulae and their uses',
      year: 1982,
      venue: 'SIAM Journal on Computing 11(2), pp. 329–343',
      locator: '平面3-SAT の形',
    },
  ],
  reduce(f) {
    const b = builtOf(f);
    const instance = toInstance(b);
    const vref = (p: number): ElementRef => varRef(b.position[p]);
    // 部品ごとの点と節を先にまとめる（部品ごとに全体をなめると、大きな式で二乗の時間になる）
    const pointIdx = new Map<string, number[]>();
    b.points.forEach((p, i) => {
      const list = pointIdx.get(p.part);
      if (list) list.push(i);
      else pointIdx.set(p.part, [i]);
    });
    const clauseIdx = new Map<string, number[]>();
    b.clauses.forEach((c, i) => {
      const list = clauseIdx.get(c.part);
      if (list) list.push(i + 1);
      else clauseIdx.set(c.part, [i + 1]);
    });
    const created = (part: string): ElementRef[] => [
      ...(pointIdx.get(part) ?? []).map(vref),
      ...(clauseIdx.get(part) ?? []).flatMap((j) => [clauseRef(j), literalRef(j, 1), literalRef(j, 2), literalRef(j, 3)]),
    ];
    const chains = [...b.root.keys()].sort((x, y) => x - y);
    const trace = [
      step(
        { ja: '否定をなくす：変数を鎖にする', en: 'Remove negations: turn each variable into a chain' },
        {
          ja:
            `変数 ${chains.map((v) => `x${v}`).join(', ')} を、それぞれ値が交互になる変数の鎖 x, ¬x, x, … に置き換えます。隣どうしは「値が違う」部品でつなぎます。` +
            '部品は (p, a, s) ∧ (a, b, c) ∧ (a, c, d) ∧ (b, c, d) の4つの節で、後ろの3つは a = 偽 のときだけ満たせるので、(p, a, s) から p と s のちょうど一方が真になります。' +
            '元の節の足は、足ごとに鎖の別の点へつなぎます。正のリテラルは x と同じ値の点へ、負のリテラルは逆の値の点（図の ¬x）へつなぐので、否定がなくなります。',
          en:
            `Replace each variable ${chains.map((v) => `x${v}`).join(', ')} by a chain x, ¬x, x, … whose values alternate, linking neighbours with a “differ” gadget: ` +
            '(p, a, s) ∧ (a, b, c) ∧ (a, c, d) ∧ (b, c, d). The last three clauses force a = false, so (p, a, s) makes exactly one of p and s true. ' +
            'Each leg of an original clause gets its own point of the chain: a positive literal attaches to a point equal to x, a negative one to a point equal to ¬x, so no negation is left.',
        },
        chains.map(varRef),
        chains.flatMap((v) => created(`chain:${v}`)),
      ),
    ];
    if (b.dropped.length > 0) {
      trace.push(
        step(
          { ja: '常に真の節を省く', en: 'Drop clauses that are always true' },
          {
            ja: `${b.dropped.map((j) => `C${j + 1}`).join(', ')} は x と ¬x を両方含み、いつでも満たされるので省きます。`,
            en: `${b.dropped.map((j) => `C${j + 1}`).join(', ')} contain both x and ¬x, so they always hold and are dropped.`,
          },
          b.dropped.map((j) => clauseRef(j + 1)),
          // 節が1つも残らないときは、いつでも満たせる節を1つだけ出す
          b.points.length === 0 ? [varRef(1), varRef(2), varRef(3), clauseRef(1), literalRef(1, 1), literalRef(1, 2), literalRef(1, 3)] : [],
        ),
      );
    }
    f.clauses.forEach((clause, j) => {
      const legs = b.clauseLegs.get(j);
      if (!legs) return;
      const k = new Set(clause.map(Math.abs)).size;
      const pad =
        k === 3
          ? { ja: '', en: '' }
          : {
              ja: `リテラルが${k}つしかないので、「値が違う」部品の a と同じく偽に決まる変数 F を${3 - k}つ足して、3つにそろえます（論文では短い節を別の方法で処理しますが、上下に交差なく並べやすいこの形にしました）。`,
              en: `It has only ${k} literal(s), so ${3 - k} variable(s) F forced to false (like the a of the “differ” gadget) fill it up to three. (The paper handles short clauses differently; this form is easier to keep planar.)`,
            };
      trace.push(
        step(
          { ja: `節 C${j + 1} を「ちょうど1つ」の節で表す`, en: `Express clause C${j + 1} with exactly-one clauses` },
          {
            ja:
              `${formatClause(clause)} の足がつながる点を、線の上の並びで x, y, z とします。${pad.ja}` +
              'x ∨ y ∨ z を (x, u, a) ∧ (y, u, b) ∧ (a, b, q) ∧ (u = c) ∧ (d ≠ z) ∧ (c, d, r) に置き換えます。(c, d, r) は「c と d が両方真ではない」ことなので、u が真なら z も真です。' +
              'u が真なら x = y = 偽、u が偽なら (a, b, q) から x か y が真。どちらにしても x, y, z のどれかが真のときだけ満たせます。= と ≠ は「値が違う」部品を組み合わせたものです。',
            en:
              `Call the points that the legs of ${formatClause(clause)} reach x, y, z in line order. ${pad.en}` +
              'Replace x ∨ y ∨ z by (x, u, a) ∧ (y, u, b) ∧ (a, b, q) ∧ (u = c) ∧ (d ≠ z) ∧ (c, d, r). The clause (c, d, r) says c and d are not both true, so u true forces z true. ' +
              'If u is true then x = y = false; if u is false, (a, b, q) needs x or y true. Either way it can be met only when one of x, y, z is true. = and ≠ are built from “differ” gadgets.',
          },
          clauseWithLiterals(f, j + 1),
          created(`clause:${j}`),
        ),
      );
    });
    const labels: Record<string, string> = {};
    b.points.forEach((p, i) => {
      labels[`x${b.position[i]}`] = p.label;
    });
    return { instance, trace, layoutHint: { type: 'labels', labels } };
  },
  liftCertificate(f, _g, cb) {
    const b = builtOf(f);
    return Array.from({ length: f.numVars }, (_, i) => {
      const r = b.root.get(i + 1);
      if (!r) return false;
      return (cb[b.position[r.point] - 1] === true) === r.positive;
    });
  },
  pushCertificate(f, _g, a) {
    const b = builtOf(f);
    if (b.points.length === 0) return [true, false, false];
    const val = b.values(a);
    const out = new Array<boolean>(b.points.length).fill(false);
    val.forEach((v, p) => (out[b.position[p] - 1] = v));
    return out;
  },
};
