import type { ElementRef, LayoutGroup, Point, ReductionDef } from '../../types';
import { clauseRef, literalRef, varRef, type Assignment, type Cnf } from '../../shared/cnf';
import { eRef, edgeId, vRef, type Edge } from '../../shared/graph';
import type { TrianglePartition, TripartiteGraph, Triangle } from '../../problems/tripartite-triangle-partition';
import { step } from '../helpers';
import {
  F_PATCH,
  F_SHAPE,
  LATTICE_DIRS,
  PATCH_CENTER,
  T_SHAPE,
  latticeColor,
  latticeSize,
  mirror,
  mod,
  patchAnchor,
  type Coord,
} from './lattice';

/** 格子 H_{3,p} のコピー。変数ごとに1つ（U_k）、リテラルの出現ごとに1つ（C_{i,j}） */
interface LatticeCopy {
  key: string;
  label: string;
  p: number;
  /** 変数のコピーなら変数番号 */
  variable?: number;
  origin: Point;
}

/** 貼り合わせ（パッチどうしを重ねる）の記録 */
interface Join {
  kind: 'pos' | 'neg' | 'clause';
  clause: number;
  /** 変換先の頂点ID（パッチの6頂点） */
  vertices: string[];
  /** パッチの中央の三角形を除く3つの三角形（変換先の頂点ID） */
  sides: Triangle[];
  /** 貼り合わせたコピー（先頭がもとのコピー） */
  copies: string[];
  /** リテラルの貼り合わせのとき：中央が F になるコピーと、その状態で中央を受け持つ状態 */
  literal?: { clause: number; index: number; variable: number };
}

interface Built {
  graph: TripartiteGraph;
  copies: LatticeCopy[];
  /** 頂点ID → [コピーのキー, a, b]（その頂点を持ち主のコピーの座標で表したもの） */
  home: Map<string, [string, number, number]>;
  /** 局所頂点（`${copy}:${a}.${b}`）→ 変換先の頂点ID */
  rep: Map<string, string>;
  removed: Set<string>;
  joins: Join[];
  /** 要素の持ち主のコピー（トレースでいつ作るかを決める） */
  vertexOwner: Map<string, string>;
  edgeOwner: Map<string, string>;
  /** 描画用：コピーの中の辺の線分と、貼り合わせで他のコピーにも描く頂点 */
  segments: Record<string, { from: Point; to: Point; open?: boolean; visibleWith?: string }[]>;
  ghosts: { vertex: string; at: Point; visibleWith?: string }[];
  groups: LayoutGroup[];
  positions: Record<string, Point>;
}

const H = Math.sqrt(3) / 2;
const PANEL_GAP_X = 2.4;
const PANEL_GAP_Y = 2.6;
const pairKey = (u: string, v: string): string => (u < v ? `${u}\u0000${v}` : `${v}\u0000${u}`);
const localId = (copy: string, [a, b]: Coord): string => `${copy}:${a}.${b}`;
const add = (x: Coord, y: Coord, p: number): Coord => [mod(x[0] + y[0], p), mod(x[1] + y[1], p)];

/** パッチの中央の三角形を除く3つの三角形（F_PATCH の添字） */
const PATCH_SIDES: readonly [number, number, number][] = [
  [0, 1, 3],
  [1, 2, 4],
  [0, 2, 5],
];

function build(f: Cnf): Built {
  // 現れる変数だけにコピーを作る（現れない変数のコピーは、どちらにでも分けられて結果に影響しない）
  const occ = new Map<number, [number, number][]>();
  f.clauses.forEach((c, i) => c.forEach((lit, j) => occ.set(Math.abs(lit), [...(occ.get(Math.abs(lit)) ?? []), [i, j]])));
  const vars = [...occ.keys()].sort((a, b) => a - b);

  const copies: LatticeCopy[] = [];
  const byKey = new Map<string, LatticeCopy>();
  const addCopy = (c: Omit<LatticeCopy, 'origin'>) => {
    const full = { ...c, origin: { x: 0, y: 0 } };
    copies.push(full);
    byKey.set(c.key, full);
  };
  for (const k of vars) addCopy({ key: `x${k}`, label: `x${k}`, p: latticeSize((occ.get(k) ?? []).length), variable: k });
  f.clauses.forEach((c, i) =>
    c.forEach((lit, j) =>
      addCopy({ key: `c${i + 1}.${j + 1}`, label: `C${i + 1}・${lit > 0 ? '' : '¬'}x${Math.abs(lit)}`, p: latticeSize(2) }),
    ),
  );

  // 配置：1段目に変数のコピー、その下に節ごとに1段
  const rows: LatticeCopy[][] = [copies.filter((c) => c.variable !== undefined)];
  f.clauses.forEach((c, i) => rows.push(c.map((_, j) => byKey.get(`c${i + 1}.${j + 1}`) as LatticeCopy)));
  let y = 0;
  for (const row of rows) {
    let x = 0;
    for (const c of row) {
      c.origin = { x, y };
      x += 1.5 * (c.p - 1) + PANEL_GAP_X;
    }
    y += Math.max(...row.map((c) => (c.p - 1) * H)) + PANEL_GAP_Y;
  }
  const panelPos = (c: LatticeCopy, [a, b]: Coord): Point => ({ x: c.origin.x + a + b / 2, y: c.origin.y + (c.p - 1 - b) * H });

  // 貼り合わせ。rep は局所頂点 → 代表（先に作ったコピーの局所頂点）
  const rep = new Map<string, string>();
  const repOf = (id: string): string => rep.get(id) ?? id;
  const used = new Map<string, number>();
  const nextAnchor = (c: LatticeCopy): Coord => {
    const i = used.get(c.key) ?? 0;
    used.set(c.key, i + 1);
    return patchAnchor(i, c.p);
  };
  const glue = (target: string, source: string) => {
    if (rep.has(source) || repOf(target) === source) throw new Error(`patch overlap at ${source}`);
    rep.set(source, repOf(target));
  };
  const patchIds = (c: LatticeCopy, anchor: Coord, map: (x: Coord) => Coord = (x) => x): string[] =>
    F_PATCH.map((rel) => localId(c.key, add(anchor, map(rel), c.p)));

  interface RawJoin {
    kind: Join['kind'];
    clause: number;
    ids: string[];
    copies: string[];
    literal?: Join['literal'];
  }
  const raw: RawJoin[] = [];
  for (const k of vars) {
    const u = byKey.get(`x${k}`) as LatticeCopy;
    for (const [i, j] of occ.get(k) ?? []) {
      const lit = f.clauses[i][j];
      const c = byKey.get(`c${i + 1}.${j + 1}`) as LatticeCopy;
      const cIds = patchIds(c, nextAnchor(c));
      // 正のリテラル：F パッチどうし。負のリテラル：鏡映で U_k の T パッチに重ねる
      const uIds = patchIds(u, nextAnchor(u), lit > 0 ? undefined : mirror);
      cIds.forEach((id, q) => glue(uIds[q], id));
      raw.push({ kind: lit > 0 ? 'pos' : 'neg', clause: i + 1, ids: uIds, copies: [u.key, c.key], literal: { clause: i + 1, index: j + 1, variable: k } });
    }
  }
  const removed = new Set<string>();
  f.clauses.forEach((cl, i) => {
    const cs = cl.map((_, j) => byKey.get(`c${i + 1}.${j + 1}`) as LatticeCopy);
    const baseIds = patchIds(cs[0], nextAnchor(cs[0]));
    for (const c of cs.slice(1)) patchIds(c, nextAnchor(c)).forEach((id, q) => glue(baseIds[q], id));
    // 中央の三角形の辺を取り除く
    for (let q = 0; q < PATCH_CENTER; q++) removed.add(pairKey(repOf(baseIds[q]), repOf(baseIds[(q + 1) % PATCH_CENTER])));
    raw.push({ kind: 'clause', clause: i + 1, ids: baseIds, copies: cs.map((c) => c.key) });
  });

  // 頂点と辺を集める（先に作ったコピーが持ち主）
  const vertices: string[] = [];
  const part: Record<string, number> = {};
  const home = new Map<string, [string, number, number]>();
  const vertexOwner = new Map<string, string>();
  const positions: Record<string, Point> = {};
  const ghosts: Built['ghosts'] = [];
  const edges: Edge[] = [];
  const edgeKeys = new Map<string, Edge>();
  const edgeOwner = new Map<string, string>();
  const segments: Built['segments'] = {};
  const groups: LayoutGroup[] = [];
  for (const c of copies) {
    let marker: string | null = null;
    for (let a = 0; a < c.p; a++)
      for (let b = 0; b < c.p; b++) {
        const id = localId(c.key, [a, b]);
        if (repOf(id) === id) {
          marker ??= id;
          vertices.push(id);
          part[id] = latticeColor([a, b]);
          home.set(id, [c.key, a, b]);
          vertexOwner.set(id, c.key);
          positions[id] = panelPos(c, [a, b]);
        }
      }
    if (marker === null) throw new Error(`copy ${c.key} has no own vertex`);
    const show = `vertex:${marker}`;
    for (let a = 0; a < c.p; a++)
      for (let b = 0; b < c.p; b++) {
        const id = localId(c.key, [a, b]);
        if (repOf(id) !== id) ghosts.push({ vertex: repOf(id), at: panelPos(c, [a, b]), visibleWith: show });
        for (const d of LATTICE_DIRS) {
          const to = add([a, b], d, c.p);
          const u = repOf(id);
          const v = repOf(localId(c.key, to));
          const key = pairKey(u, v);
          if (removed.has(key)) continue;
          let e = edgeKeys.get(key);
          if (!e) {
            e = [u, v];
            edgeKeys.set(key, e);
            edges.push(e);
            edgeOwner.set(edgeId(u, v), c.key);
          }
          const from = panelPos(c, [a, b]);
          const wraps = a + d[0] !== to[0] || b + d[1] !== to[1];
          const end = panelPos(c, to);
          // 向きをそろえる（線分は辺の1つ目の端点から）
          const [p0, p1] = e[0] === u ? [from, end] : [end, from];
          const list = (segments[edgeId(e[0], e[1])] ??= []);
          if (!wraps) list.push({ from: p0, to: p1, visibleWith: show });
          else {
            // トーラスの折り返し：両端から、続く向きへ短い線を出す
            const dx = d[0] + d[1] / 2;
            const dy = -d[1] * H;
            const s = e[0] === u ? 1 : -1;
            list.push({ from: p0, to: { x: p0.x + s * 0.42 * dx, y: p0.y + s * 0.42 * dy }, open: true, visibleWith: show });
            list.push({ from: p1, to: { x: p1.x - s * 0.42 * dx, y: p1.y - s * 0.42 * dy }, open: true, visibleWith: show });
          }
        }
      }
    groups.push({
      id: c.key,
      label: c.label,
      members: [marker],
      rect: { x0: c.origin.x - 0.7, y0: c.origin.y - 0.7, x1: c.origin.x + 1.5 * (c.p - 1) + 0.7, y1: c.origin.y + (c.p - 1) * H + 0.7 },
    });
  }

  const joins: Join[] = raw.map((j) => {
    const vs = j.ids.map(repOf);
    return {
      kind: j.kind,
      clause: j.clause,
      vertices: vs,
      sides: PATCH_SIDES.map(([x, y, z]) => [vs[x], vs[y], vs[z]] as Triangle),
      copies: j.copies,
      literal: j.literal,
    };
  });

  return {
    graph: { vertices, edges, part },
    copies,
    home,
    rep,
    removed,
    joins,
    vertexOwner,
    edgeOwner,
    segments,
    ghosts,
    groups,
    positions,
  };
}

/** パッチの頂点と、残っている辺 */
function joinRefs(b: Built, j: Join): ElementRef[] {
  const out: ElementRef[] = j.vertices.map(vRef);
  const inPatch = new Set(j.vertices);
  for (const [u, v] of b.graph.edges) if (inPatch.has(u) && inPatch.has(v)) out.push(eRef(u, v));
  return out;
}

function ownedBy(b: Built, pick: (copy: string) => boolean): ElementRef[] {
  const out: ElementRef[] = [];
  for (const v of b.graph.vertices) if (pick(b.vertexOwner.get(v) as string)) out.push(vRef(v));
  for (const [u, v] of b.graph.edges) if (pick(b.edgeOwner.get(edgeId(u, v)) as string)) out.push(eRef(u, v));
  return out;
}

const isTriangleOf = (shape: readonly Coord[], pts: Coord[], p: number): boolean =>
  pts.some((x) => {
    const want = shape.map((s) => add(x, s, p).join('.'));
    return pts.every((y) => want.includes(y.join('.')));
  });

/** コピーの状態に合わせて、その格子の T 三角形か F 三角形をすべて並べる（変換先の頂点ID） */
function copyTriangles(b: Built, c: LatticeCopy, useT: boolean): Triangle[] {
  const out: Triangle[] = [];
  for (let a = 0; a < c.p; a++)
    for (let bb = 0; bb < c.p; bb++) {
      const t = (useT ? T_SHAPE : F_SHAPE).map((s) => {
        const id = localId(c.key, add([a, bb], s, c.p));
        return b.rep.get(id) ?? id;
      }) as Triangle;
      if ([pairKey(t[0], t[1]), pairKey(t[1], t[2]), pairKey(t[0], t[2])].some((k) => b.removed.has(k))) continue;
      out.push(t);
    }
  return out;
}

const triKey = (t: Triangle): string => [...t].sort().join('\u0000');

export const threeSatToTripartiteTrianglePartition: ReductionDef<Cnf, Assignment, TripartiteGraph, TrianglePartition> = {
  id: '3sat-to-tripartite-triangle-partition',
  from: '3sat',
  to: 'tripartite-triangle-partition',
  name: { ja: '3-SAT → 三部グラフの三角形分割', en: '3-SAT → Tripartite Triangle Partition' },
  summary: {
    ja: '三角形の格子を巻いたトーラスは「上向きだけ」か「下向きだけ」の2通りにしか三角形に分けられない。これを真・偽のスイッチにして、変数と節の格子を貼り合わせる。',
    en: 'A triangular lattice on a torus splits into triangles in only two ways: all upward or all downward. These act as true/false switches, and lattices for variables and clauses are glued together.',
  },
  blowup: {
    ja: '格子 1 枚あたり頂点 36・辺 108（変数は現れる回数に応じて少し大きい）。枚数は「変数の数＋リテラルの数」',
    en: '36 vertices and 108 edges per lattice (a bit more for frequent variables); one lattice per variable and per literal',
  },
  references: [
    {
      authors: 'Ian Holyer',
      title: 'The NP-Completeness of Some Edge-Partition Problems',
      year: 1981,
      venue: 'SIAM Journal on Computing 10(4), pp. 713–717',
      locator: '§2 Lemma と Theorem（n = 3 の場合）',
    },
    {
      authors: 'Charles J. Colbourn',
      title: 'The complexity of completing partial Latin squares',
      year: 1984,
      venue: 'Discrete Applied Mathematics 8(1), pp. 25–30',
      locator: 'Theorem 2.1（p ≡ 0 (mod 3) として三部グラフにする）',
    },
  ],
  reduce(f) {
    const b = build(f);
    const isVar = (c: string) => c.startsWith('x');
    const used = [...new Set(f.clauses.flat().map(Math.abs))].sort((x, y) => x - y);
    const literals = f.clauses.flatMap((c, i) => c.map((_, j) => literalRef(i + 1, j + 1)));
    const joinsOf = (kind: Join['kind']) => b.joins.filter((j) => j.kind === kind);
    const litOf = (j: Join): ElementRef[] => (j.literal ? [literalRef(j.literal.clause, j.literal.index)] : []);

    const trace = [
      step(
        { ja: '変数ごとに、巻いた三角形の格子を作る', en: 'A wrapped triangular lattice for each variable' },
        {
          ja: '格子 H₃,ₚ は、上下・左右の端がつながった（トーラスに巻いた）三角形の格子です。どの辺も上向きの三角形と下向きの三角形に1つずつ入るので、辺を三角形に分ける方法は「上向き（T）をすべて使う」か「下向き（F）をすべて使う」の2通りしかありません。T を真、F を偽と読みます。p は 3 の倍数にして、頂点を3つのグループ（色）に分けます。',
          en: 'H₃,ₚ is a triangular lattice whose opposite sides are joined (a torus). Every edge lies in one upward and one downward triangle, so the only ways to split the edges into triangles are “all upward (T)” or “all downward (F)”. Read T as true and F as false. Taking p divisible by 3 splits the vertices into three groups (colors).',
        },
        used.map(varRef),
        ownedBy(b, isVar),
      ),
      step(
        { ja: 'リテラルごとにも格子を作る', en: 'A lattice for each literal' },
        {
          ja: '節 Cᵢ の j 番目のリテラルにも同じ格子を1枚ずつ用意します。この格子が F（下向き）で分けられたら「このリテラルで節を満たす」と読みます。',
          en: 'Each literal of each clause gets its own lattice too. If it is split by F (downward), read it as “this literal satisfies the clause”.',
        },
        literals,
        ownedBy(b, (c) => !isVar(c)),
      ),
    ];
    const pos = joinsOf('pos');
    if (pos.length > 0)
      trace.push(
        step(
          { ja: '正のリテラル：F パッチどうしを貼り合わせる', en: 'Positive literals: glue F-patches together' },
          {
            ja: 'パッチは「下向きの三角形1つと、それと辺を共有する上向きの三角形3つ」です。リテラル xₖ の格子と変数 xₖ の格子で、パッチの頂点と辺を重ねます。両方が F だと、パッチの外側の辺を2回使ってしまい分けられません。つまり、リテラルの格子が F なら変数の格子は T（xₖ が真）になります。',
            en: 'A patch is one downward triangle plus the three upward triangles sharing its sides. Overlay a patch of the literal’s lattice on a patch of xₖ’s lattice. If both were F, the outer edges of the patch would be used twice. So when the literal’s lattice is F, xₖ’s lattice is T (xₖ is true).',
          },
          pos.flatMap(litOf),
          pos.flatMap((j) => joinRefs(b, j)),
        ),
      );
    const neg = joinsOf('neg');
    if (neg.length > 0)
      trace.push(
        step(
          { ja: '負のリテラル：裏返して T パッチに貼り合わせる', en: 'Negative literals: flip and glue onto a T-patch' },
          {
            ja: '¬xₖ の格子の F パッチは、鏡に映して変数 xₖ の格子の T パッチ（中央が上向き）に重ねます。鏡映は上向きと下向きを入れ替えますが、3つのグループの色は変えません。これで「リテラルの格子が F なら、xₖ の格子も F（xₖ が偽）」になります。',
            en: 'The F-patch of a ¬xₖ lattice is mirrored onto a T-patch (upward center) of xₖ’s lattice. The mirror swaps up and down but keeps the three colors. Now if the literal’s lattice is F, xₖ’s lattice must be F too (xₖ is false).',
          },
          neg.flatMap(litOf),
          neg.flatMap((j) => joinRefs(b, j)),
        ),
      );
    const cls = joinsOf('clause');
    trace.push(
      step(
        { ja: '節の格子を1か所で重ね、中央の三角形を抜く', en: 'Overlay the clause’s lattices and remove the center' },
        {
          ja: '節 Cᵢ のリテラルの格子それぞれから F パッチを1つずつ選んで重ね、中央の三角形の3辺を取り除きます。残った外側の6辺を受け持てるのは F で分けた格子だけで、ちょうど1枚でなければなりません。つまり、どの節でも「節を満たすリテラル」をちょうど1つ選ぶことになります。',
          en: 'Take one F-patch from each literal lattice of clause Cᵢ, overlay them, and delete the three edges of the central triangle. The six outer edges left can only be covered by a lattice split by F, and by exactly one. So every clause picks exactly one literal that satisfies it.',
        },
        cls.map((j) => clauseRef(j.clause)),
        cls.flatMap((j) => joinRefs(b, j)),
      ),
    );

    return {
      instance: b.graph,
      trace,
      layoutHint: {
        type: 'positions',
        positions: b.positions,
        labels: Object.fromEntries(b.graph.vertices.map((v) => [v, ''])),
        groups: b.groups,
        segments: b.segments,
        ghosts: b.ghosts,
      },
    };
  },
  liftCertificate(f, _g, tris) {
    const b = build(f);
    const a: Assignment = new Array<boolean>(f.numVars).fill(false);
    const state = new Map<string, boolean>();
    // パッチの三角形は、貼り合わせた相手の格子のものかもしれないので見ない
    const patch = new Set(b.joins.flatMap((j) => j.vertices));
    for (const t of tris) {
      if (t.some((v) => patch.has(v))) continue;
      const homes = t.map((v) => b.home.get(v));
      const copy = homes[0]?.[0];
      if (!copy?.startsWith('x') || state.has(copy) || !homes.every((h) => h?.[0] === copy)) continue;
      const c = b.copies.find((x) => x.key === copy) as LatticeCopy;
      const pts = homes.map((h) => [h?.[1] ?? 0, h?.[2] ?? 0] as Coord);
      state.set(copy, isTriangleOf(T_SHAPE, pts, c.p));
    }
    for (const c of b.copies) if (c.variable !== undefined) a[c.variable - 1] = state.get(c.key) ?? false;
    return a;
  },
  pushCertificate(f, _g, a) {
    const b = build(f);
    const lit = (l: number) => (l > 0 ? a[l - 1] : !a[-l - 1]);
    // 各節で最初に真になるリテラルの格子だけを F に、残りは T にする
    const useT = new Map<string, boolean>();
    for (const c of b.copies) if (c.variable !== undefined) useT.set(c.key, a[c.variable - 1] === true);
    f.clauses.forEach((cl, i) => {
      const pick = cl.findIndex(lit);
      cl.forEach((_, j) => useT.set(`c${i + 1}.${j + 1}`, j !== pick));
    });
    const chosen = new Map<string, Triangle>();
    for (const c of b.copies) for (const t of copyTriangles(b, c, useT.get(c.key) ?? true)) chosen.set(triKey(t), t);
    // パッチの中央を受け持つ格子があれば、パッチの残り3つの三角形は使わない
    for (const j of b.joins) {
      if (j.kind === 'clause' || !j.literal) continue;
      const [uKey, cKey] = j.copies;
      const cTakesCenter = useT.get(cKey) === false;
      const uTakesCenter = j.kind === 'pos' ? useT.get(uKey) === false : useT.get(uKey) === true;
      if (cTakesCenter || uTakesCenter) for (const t of j.sides) chosen.delete(triKey(t));
    }
    return [...chosen.values()];
  },
};
