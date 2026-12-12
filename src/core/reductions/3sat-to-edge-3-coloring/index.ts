import type { ElementRef, LayoutGroup, Point, ReductionDef } from '../../types';
import { clauseRef, literalRef, varRef, type Assignment, type Cnf } from '../../shared/cnf';
import { edgeId, eRef, vRef, type Edge } from '../../shared/graph';
import { findEdgeThreeColoringOf, type PairConstraint } from '../../shared/edge-coloring';
import type { EdgeThreeColoringCertificate, EdgeThreeColoringInstance } from '../../problems/edge-3-coloring';
import { REFS, step } from '../helpers';
import {
  CORE_INPUTS,
  CORE_PARTS,
  INVERTER_PARTS,
  INVERTER_POS,
  coreEdges,
  coreVertex,
  invVertex,
  inverterEdges,
  type InverterPart,
} from './gadgets';

/** 節の中の1つの入力（短い節は最後のリテラルを繰り返して3つにする） */
interface Occurrence {
  /** 節の番号（1 始まり） */
  j: number;
  /** 節の中の位置（0〜2） */
  k: number;
  lit: number;
  /** 元の節でのリテラルの番号（1 始まり。トレースの参照に使う） */
  literal: number;
}

const ringP = (i: number, t: number) => `x${i}.${t}p`;
const ringQ = (i: number, t: number) => `x${i}.${t}q`;
const negInv = (j: number, k: number) => `c${j}.${k + 1}n`;
const clauseInv = (j: number, k: number) => `c${j}.${k + 1}i`;
const copyOf = (copy: 1 | 2, v: string) => `${copy}/${v}`;
/** 変数の輪の単位の数。出現が1回だけだと輪が自分自身とつながって必ず「真」になるので、2つにする */
const ringSize = (occurrences: number) => (occurrences === 0 ? 0 : Math.max(2, occurrences));

function paddedClauses(f: Cnf): Occurrence[][] {
  return f.clauses.map((clause, idx) =>
    [0, 1, 2].map((k) => {
      const at = Math.min(k, clause.length - 1);
      return { j: idx + 1, k, lit: clause[at], literal: at + 1 };
    }),
  );
}

/** 変数ごとの出現（節の順・節の中の位置の順） */
function occurrencesByVar(f: Cnf, clauses: Occurrence[][]): Occurrence[][] {
  const by: Occurrence[][] = Array.from({ length: f.numVars }, () => []);
  for (const c of clauses) for (const o of c) by[Math.abs(o.lit) - 1].push(o);
  return by;
}

/** H（写す前の半分）の組み立て */
interface Half {
  vertices: string[];
  ring: Edge[][];
  clause: Edge[][];
  literal: Edge[][][];
  /** 外に出たままの辺の端（2つの写しのあいだで結ぶ） */
  loose: string[];
}

function buildHalf(f: Cnf): Half {
  const clauses = paddedClauses(f);
  const byVar = occurrencesByVar(f, clauses);
  const vertices: string[] = [];
  const addInverter = (prefix: string): Edge[] => {
    for (const p of INVERTER_PARTS) vertices.push(invVertex(prefix, p));
    return inverterEdges(prefix);
  };
  const v = invVertex;

  // 変数の部品：出現 t ごとに反転部品 P_t, Q_t を直列につなぎ、輪にする（図2）
  const loose: string[] = [];
  const ring = byVar.map((occ, idx) => {
    const i = idx + 1;
    const n = ringSize(occ.length);
    const es: Edge[] = [];
    for (let t = 0; t < n; t++) {
      es.push(...addInverter(ringP(i, t)), ...addInverter(ringQ(i, t)));
    }
    for (let t = 0; t < n; t++) {
      const p = ringP(i, t);
      const q = ringQ(i, t);
      const prev = (t + n - 1) % n;
      es.push(
        [v(p, 'C'), v(q, 'A')],
        [v(p, 'D'), v(q, 'B')],
        [v(q, 'C'), v(ringP(i, prev), 'E')],
        [v(q, 'D'), v(ringQ(i, prev), 'E')],
      );
    }
    // 使わない出力の組（出現が1回のとき）は、ほかの残った辺と同じく2つの写しのあいだで結ぶ
    for (let t = occ.length; t < n; t++) loose.push(v(ringP(i, t), 'A'), v(ringP(i, t), 'B'));
    return es;
  });

  // 節の部品：反転部品3つと、7頂点の輪（図3）
  const clause = clauses.map((_, idx) => {
    const j = idx + 1;
    const es: Edge[] = [];
    for (const p of CORE_PARTS) vertices.push(coreVertex(j, p));
    for (let k = 0; k < 3; k++) es.push(...addInverter(clauseInv(j, k)));
    es.push(...coreEdges(j));
    for (let k = 0; k < 3; k++) {
      const [x, y] = CORE_INPUTS[k];
      es.push([v(clauseInv(j, k), 'C'), coreVertex(j, x)], [v(clauseInv(j, k), 'D'), coreVertex(j, y)]);
    }
    loose.push(coreVertex(j, 'T'), ...[0, 1, 2].map((k) => v(clauseInv(j, k), 'E')));
    return es;
  });

  // リテラル：変数の出力の組を節の入力の組につなぐ。否定なら反転部品を挟む
  const literal = clauses.map((c) => c.map(() => [] as Edge[]));
  byVar.forEach((occ, idx) => {
    const i = idx + 1;
    occ.forEach((o, t) => {
      const p = ringP(i, t);
      const target = clauseInv(o.j, o.k);
      const es = literal[o.j - 1][o.k];
      if (o.lit > 0) {
        es.push([v(p, 'A'), v(target, 'A')], [v(p, 'B'), v(target, 'B')]);
      } else {
        const nInv = negInv(o.j, o.k);
        es.push(...addInverter(nInv));
        es.push([v(p, 'A'), v(nInv, 'A')], [v(p, 'B'), v(nInv, 'B')], [v(nInv, 'C'), v(target, 'A')], [v(nInv, 'D'), v(target, 'B')]);
        loose.push(v(nInv, 'E'));
      }
    });
  });
  return { vertices, ring, clause, literal, loose };
}

// ---- レイアウト ----
const SCALE = 0.9;
const COL = 3.6;
const CLAUSE_W = 3 * COL;
const ROW = 4.4;

type Orientation = 'up' | 'down';
/** 図1の向き（入力が左・e が上）を回す。up：入力が下・出力が上、down：入力が上・出力が下。どちらも e は右 */
function place(o: Orientation, c: Point, p: InverterPart): Point {
  const { x: lx, y: ly } = INVERTER_POS[p];
  const x = -ly;
  const y = o === 'down' ? lx : -lx;
  return { x: c.x + x * SCALE, y: c.y + y * SCALE };
}

function layoutHalf(f: Cnf) {
  const clauses = paddedClauses(f);
  const byVar = occurrencesByVar(f, clauses);
  const pos: Record<string, Point> = {};
  const bends: Record<string, number> = {};
  const colX = (o: Occurrence) => (o.j - 1) * (CLAUSE_W + 0.6) + o.k * COL;
  const putInverter = (prefix: string, o: Orientation, c: Point) => {
    for (const p of INVERTER_PARTS) pos[invVertex(prefix, p)] = place(o, c, p);
  };
  const v = invVertex;

  let row = 0;
  const groups: LayoutGroup[] = [];
  byVar.forEach((occ, idx) => {
    if (occ.length === 0) return;
    const i = idx + 1;
    const y = row * ROW;
    occ.forEach((o, t) => {
      const x = colX(o);
      putInverter(ringQ(i, t), 'up', { x, y: y - 1 });
      putInverter(ringP(i, t), 'up', { x, y: y + 1 });
    });
    const n = ringSize(occ.length);
    if (occ.length === 1) {
      // 予備の単位は左のすき間に置く
      const x = colX(occ[0]) - COL / 2;
      putInverter(ringQ(i, 1), 'up', { x, y: y - 1 });
      putInverter(ringP(i, 1), 'up', { x, y: y + 1 });
    } else {
      // 輪を閉じる辺は、行の上を回る
      bends[edgeId(v(ringQ(i, 0), 'C'), v(ringP(i, n - 1), 'E'))] = -1.4;
      bends[edgeId(v(ringQ(i, 0), 'D'), v(ringQ(i, n - 1), 'E'))] = -2.1;
    }
    groups.push({
      id: `x${i}`,
      label: `x${i}`,
      members: Array.from({ length: n }, (_, t) => [ringP(i, t), ringQ(i, t)]).flatMap((pres) => pres.flatMap((pre) => INVERTER_PARTS.map((p) => v(pre, p)))),
    });
    row++;
  });

  const negY = (row - 1) * ROW + 3.4;
  const invY = negY + 3.2;
  const coreY = invY + 3.4;
  for (const c of clauses) {
    for (const o of c) {
      const x = colX(o);
      if (o.lit < 0) putInverter(negInv(o.j, o.k), 'down', { x: x + COL / 2, y: negY });
      putInverter(clauseInv(o.j, o.k), 'down', { x, y: invY });
    }
    const j = c[0].j;
    const cx = colX(c[1]);
    CORE_PARTS.forEach((p, idx) => {
      // T を真下に置き、時計回りに L1, L2, B1, B2, R2, R1
      const th = Math.PI / 2 + (idx * 2 * Math.PI) / 7;
      pos[coreVertex(j, p)] = { x: cx + 1.05 * Math.cos(th), y: coreY + 1.05 * Math.sin(th) };
    });
    groups.push({
      id: `c${j}`,
      label: `C${j}`,
      members: [
        ...CORE_PARTS.map((p) => coreVertex(j, p)),
        ...c.flatMap((o) => INVERTER_PARTS.map((p) => v(clauseInv(j, o.k), p))),
      ],
    });
  }
  // 真ん中の反転部品から出る辺は、節の輪を避けて右へ回る
  const middleLoose = clauses.map((c) => v(clauseInv(c[0].j, 1), 'E'));
  const axis = coreY + 2.2;
  return { pos, bends, groups, axis, middleLoose };
}

export const threeSatToEdgeThreeColoring: ReductionDef<Cnf, Assignment, EdgeThreeColoringInstance, EdgeThreeColoringCertificate> = {
  id: '3sat-to-edge-3-coloring',
  from: '3sat',
  to: 'edge-3-coloring',
  name: { ja: '3-SAT → 辺の3彩色', en: '3-SAT → Edge 3-Coloring' },
  summary: {
    ja: '2本の辺の組が同じ色なら「真」、違う色なら「偽」と読む。真偽を反転させる7頂点の部品を組み合わせて変数と節を作り、全体を2つ複製して3正則グラフにする。',
    en: 'A pair of edges reads True when both have the same color and False otherwise. Variables and clauses are built from a 7-vertex inverting component; two copies are joined into a cubic graph.',
  },
  blowup: {
    ja: '頂点 ≤ 2(91m + 14n)、辺は頂点の 3/2 倍（3正則）',
    en: '≤ 2(91m + 14n) vertices, 3/2 as many edges (cubic)',
  },
  references: [
    { ...REFS.holyer1981, locator: '§3–§4（図1〜3、Theorem）' },
    { ...REFS.gareyJohnson1979, locator: 'p. 268（辺彩色の NP 完全性の予想）' },
  ],
  reduce(f) {
    const half = buildHalf(f);
    const lay = layoutHalf(f);
    const cp = (copy: 1 | 2) => (es: Edge[]): Edge[] => es.map(([a, b]) => [copyOf(copy, a), copyOf(copy, b)]);
    const halfEdges = [...half.ring.flat(), ...half.clause.flat(), ...half.literal.flat(2)];
    const links: Edge[] = half.loose.map((x) => [copyOf(1, x), copyOf(2, x)]);
    const instance: EdgeThreeColoringInstance = {
      vertices: [...half.vertices.map((x) => copyOf(1, x)), ...half.vertices.map((x) => copyOf(2, x))],
      edges: [...cp(1)(halfEdges), ...cp(2)(halfEdges), ...links],
    };

    // レイアウト：上に1つ目の写し、下に2つ目の写しを上下反転して置く
    const positions: Record<string, Point> = {};
    for (const [x, p] of Object.entries(lay.pos)) {
      positions[copyOf(1, x)] = p;
      positions[copyOf(2, x)] = { x: p.x, y: 2 * lay.axis - p.y };
    }
    const bends: Record<string, number> = {};
    for (const [id, b] of Object.entries(lay.bends)) {
      const [a, c] = id.split('--');
      bends[edgeId(copyOf(1, a), copyOf(1, c))] = b;
      bends[edgeId(copyOf(2, a), copyOf(2, c))] = -b;
    }
    for (const x of lay.middleLoose) bends[edgeId(copyOf(1, x), copyOf(2, x))] = -2.8;
    const labels: Record<string, string> = Object.fromEntries(instance.vertices.map((x) => [x, '']));
    const groups: LayoutGroup[] = [1, 2].flatMap((copy) =>
      lay.groups.map((g) => ({
        id: `${copy}/${g.id}`,
        label: copy === 1 ? g.label : `${g.label}′`,
        members: g.members.map((m) => copyOf(copy as 1 | 2, m)),
      })),
    );

    const halfSet = new Set(half.vertices);
    const vs = (copy: 1 | 2, es: Edge[]): ElementRef[] => {
      const seen = new Set<string>();
      const out: ElementRef[] = [];
      for (const [a, b] of es)
        for (const x of [a, b])
          if (!seen.has(x) && halfSet.has(x)) {
            seen.add(x);
            out.push(vRef(copyOf(copy, x)));
          }
      return out;
    };
    const er = (copy: 1 | 2, es: Edge[]): ElementRef[] => es.map(([a, b]) => eRef(copyOf(copy, a), copyOf(copy, b)));

    const usedVars = half.ring.map((r, idx) => (r.length > 0 ? idx + 1 : 0)).filter((i) => i > 0);
    const clausesPadded = paddedClauses(f);
    const literalRefs: ElementRef[] = clausesPadded.flatMap((c) => c.map((o) => literalRef(o.j, o.literal)));
    const uniqueRefs = (rs: ElementRef[]) => rs.filter((r, i) => rs.findIndex((s) => s.kind === r.kind && s.id === r.id) === i);
    const literalVertices = (copy: 1 | 2): ElementRef[] =>
      half.literal.flat().flatMap((es) => {
        const nv = new Set<string>();
        for (const [a, b] of es) for (const x of [a, b]) if (/^c\d+\.\dn:/.test(x)) nv.add(x);
        return [...nv].map((x) => vRef(copyOf(copy, x)));
      });

    const trace = [
      step(
        { ja: '変数ごとに、反転部品の輪を作る', en: 'Build a ring of inverting components for each variable' },
        {
          ja: '反転部品（7頂点）は、左右の辺の組のうちちょうど一方だけが同じ色になる部品です。これを出現1回につき2つずつ輪につなぐと、変数の出力の組（下に出る2本）はどれも同じ値（真＝同じ色、偽＝違う色）になります。',
          en: 'In an inverting component (7 vertices), exactly one of its two edge pairs has equal colors. Chaining two per occurrence into a ring forces all output pairs of the variable to carry the same value (True = equal colors, False = distinct colors).',
        },
        usedVars.map(varRef),
        half.ring.flatMap((es) => [...vs(1, es), ...er(1, es)]),
      ),
      step(
        { ja: '節ごとに、節の部品を作る', en: 'Build a clause component for each clause' },
        {
          ja: '7頂点の輪の6頂点に、3つの反転部品の出力をつなぎます。入力の3組がすべて「偽」だと塗れず、1組でも「真」なら塗れます。リテラルが3つ未満の節は、最後のリテラルを繰り返して3つにします。',
          en: 'Attach three inverting components to six vertices of a 7-cycle. It can be colored exactly when not all three input pairs are False. Clauses with fewer than three literals repeat their last literal.',
        },
        f.clauses.map((_, j) => clauseRef(j + 1)),
        half.clause.flatMap((es) => [...vs(1, es), ...er(1, es)]),
      ),
      step(
        { ja: 'リテラルをつなぐ（否定には反転部品を挟む）', en: 'Connect the literals (insert an inverting component for negations)' },
        {
          ja: '変数の出力の組を、節の入力の組に直接つなぎます。否定のリテラル ¬x では、あいだに反転部品を1つ挟んで値を反転させます。',
          en: 'Each output pair of a variable is joined to an input pair of a clause. For a negated literal ¬x, an inverting component in between flips the value.',
        },
        uniqueRefs(literalRefs),
        [...literalVertices(1), ...half.literal.flat().flatMap((es) => er(1, es))],
      ),
      step(
        { ja: 'ここまでの全体 H をもう1つ作る', en: 'Make a second copy of H' },
        {
          ja: 'ここまでのグラフ H には、まだ片方の端しかない辺（節の輪の T と、節・否定の反転部品の e）が残っています。H をそっくり複製し、上下反転して下に置きます。',
          en: 'H still has dangling edges (at T of each clause cycle and at e of the clause and negation components). Copy H and place the copy mirrored below.',
        },
        [],
        [...half.vertices.map((x) => vRef(copyOf(2, x))), ...er(2, halfEdges)],
      ),
      step(
        { ja: '残った辺の端を2つの写しのあいだで結ぶ', en: 'Join the dangling edges between the two copies' },
        {
          ja: '対応する端どうしを結ぶと、すべての頂点の次数が3になります（3正則グラフ）。H が塗れれば写しも同じ色で塗れ、結んだ辺の色も両側で一致します。逆に全体が塗れれば H も塗れるので、論理式が充足可能なときに限り3色で塗れます。',
          en: 'Joining corresponding ends makes every vertex degree 3. If H can be colored, the copy gets the same colors and the joined edges agree; conversely a coloring of the whole colors H. So the graph is 3-edge-colorable exactly when the formula is satisfiable.',
        },
        [],
        links.map(([a, b]) => eRef(a, b)),
      ),
    ];
    return { instance, trace, layoutHint: { type: 'positions', positions, labels, groups, bends } };
  },
  liftCertificate(f, _g, col) {
    const clauses = paddedClauses(f);
    const byVar = occurrencesByVar(f, clauses);
    return byVar.map((occ, idx) => {
      if (occ.length === 0) return false;
      const p = ringP(idx + 1, 0);
      const target = occ[0].lit > 0 ? clauseInv(occ[0].j, occ[0].k) : negInv(occ[0].j, occ[0].k);
      const ca = col[edgeId(copyOf(1, invVertex(p, 'A')), copyOf(1, invVertex(target, 'A')))];
      const cb = col[edgeId(copyOf(1, invVertex(p, 'B')), copyOf(1, invVertex(target, 'B')))];
      return ca === cb;
    });
  },
  pushCertificate(f, g, a) {
    // H を、変数の出力の組が割り当てどおりの値（真＝同じ色、偽＝違う色）になるように塗り、写しにも同じ色を使う
    const half = buildHalf(f);
    const halfEdges = [...half.ring.flat(), ...half.clause.flat(), ...half.literal.flat(2)];
    const index = new Map(halfEdges.map(([x, y], i) => [edgeId(x, y), i]));
    const pairs: PairConstraint[] = [];
    const byVar = occurrencesByVar(f, paddedClauses(f));
    byVar.forEach((occ, idx) => {
      const truth = a[idx] === true;
      occ.forEach((o, t) => {
        const p = ringP(idx + 1, t);
        const target = o.lit > 0 ? clauseInv(o.j, o.k) : negInv(o.j, o.k);
        const ia = index.get(edgeId(invVertex(p, 'A'), invVertex(target, 'A')));
        const ib = index.get(edgeId(invVertex(p, 'B'), invVertex(target, 'B')));
        if (ia !== undefined && ib !== undefined) pairs.push({ a: ia, b: ib, same: truth });
      });
    });
    const colors = findEdgeThreeColoringOf(halfEdges, undefined, pairs);
    const col: EdgeThreeColoringCertificate = {};
    if (!colors) {
      for (const [x, y] of g.edges) col[edgeId(x, y)] = 0;
      return col;
    }
    halfEdges.forEach(([x, y], i) => {
      col[edgeId(copyOf(1, x), copyOf(1, y))] = colors[i];
      col[edgeId(copyOf(2, x), copyOf(2, y))] = colors[i];
    });
    // 結ぶ辺は、その頂点でまだ使われていない色
    const usedAt = new Map<string, number>();
    halfEdges.forEach(([x, y], i) => {
      for (const z of [x, y]) usedAt.set(z, (usedAt.get(z) ?? 0) | (1 << colors[i]));
    });
    for (const x of half.loose) {
      const free = 0b111 & ~(usedAt.get(x) ?? 0);
      const c = free & 1 ? 0 : free & 2 ? 1 : 2;
      col[edgeId(copyOf(1, x), copyOf(2, x))] = c;
    }
    return col;
  },
};
