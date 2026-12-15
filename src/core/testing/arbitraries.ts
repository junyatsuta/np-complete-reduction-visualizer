/** fast-check 用のランダム生成器（テスト専用） */
import fc from 'fast-check';
import type { Cnf } from '../shared/cnf';
import type { Digraph, Edge, Graph } from '../shared/graph';
import type { SubsetSumInstance } from '../problems/subset-sum';
import type { LatinSquareInstance } from '../problems/latin-square-completion';
import type { TripartiteGraph } from '../problems/tripartite-triangle-partition';
import type { Planar3SatInstance } from '../problems/planar-3sat';
import type { PlanarPositiveOneInThreeInstance } from '../problems/planar-positive-1-in-3-sat';
import type { ThreeDmInstance } from '../problems/3dm';
import { clauseVars, crosses, type Side } from '../problems/planar-3sat/layout';

const literal = (numVars: number) =>
  fc.tuple(fc.integer({ min: 1, max: numVars }), fc.boolean()).map(([v, neg]) => (neg ? -v : v));

/** 一般のCNF（重複リテラル・同じ変数の正負を含んでよい） */
export function arbSat(maxVars = 4, maxClauses = 5, maxLen = 5): fc.Arbitrary<Cnf> {
  return fc.integer({ min: 1, max: maxVars }).chain((numVars) =>
    fc.record({
      numVars: fc.constant(numVars),
      clauses: fc.array(fc.array(literal(numVars), { minLength: 1, maxLength: maxLen }), { minLength: 1, maxLength: maxClauses }),
    }),
  );
}

/** 3-SAT（各節1〜3リテラル、節内で重複なし） */
export function arbThreeSat(maxVars = 3, maxClauses = 3): fc.Arbitrary<Cnf> {
  return fc.integer({ min: 1, max: maxVars }).chain((numVars) =>
    fc.record({
      numVars: fc.constant(numVars),
      clauses: fc.array(
        fc.uniqueArray(literal(numVars), { minLength: 1, maxLength: 3 }),
        { minLength: 1, maxLength: maxClauses },
      ),
    }),
  );
}

export function arbGraph(minN: number, maxN: number, density = 0.5): fc.Arbitrary<Graph> {
  return fc.integer({ min: minN, max: maxN }).chain((n) => {
    const pairs: Edge[] = [];
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) pairs.push([`v${i}`, `v${j}`]);
    return fc.array(fc.double({ min: 0, max: 1, noNaN: true }), { minLength: pairs.length, maxLength: pairs.length }).map((rs) => ({
      vertices: Array.from({ length: n }, (_, i) => `v${i}`),
      edges: pairs.filter((_, k) => rs[k] < density),
    }));
  });
}

export function arbKGraph(minN: number, maxN: number, density = 0.5) {
  return arbGraph(minN, maxN, density).chain((g) =>
    fc.integer({ min: 0, max: g.vertices.length }).map((k) => ({ ...g, k })),
  );
}

export function arbDigraph(minN: number, maxN: number, density = 0.4): fc.Arbitrary<Digraph> {
  return fc.integer({ min: minN, max: maxN }).chain((n) => {
    const pairs: Edge[] = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) pairs.push([`v${i}`, `v${j}`]);
    return fc.array(fc.double({ min: 0, max: 1, noNaN: true }), { minLength: pairs.length, maxLength: pairs.length }).map((rs) => ({
      vertices: Array.from({ length: n }, (_, i) => `v${i}`),
      arcs: pairs.filter((_, k) => rs[k] < density),
    }));
  });
}

export function arbSubsetSum(maxItems = 8, maxValue = 30): fc.Arbitrary<SubsetSumInstance> {
  return fc
    .record({
      values: fc.array(fc.integer({ min: 0, max: maxValue }), { minLength: 0, maxLength: maxItems }),
      target: fc.integer({ min: 0, max: maxValue * 3 }),
    })
    .map(({ values, target }) => ({
      items: values.map((v, i) => ({ id: `a${i}`, value: BigInt(v) })),
      target: BigInt(target),
    }));
}

/**
 * 部分ラテン方陣（位数 1..maxOrder）。各マスに数字を置くか空けるかをランダムに決め、
 * 同じ行・列で重なった数字は消す。埋められるものも埋められないものも出る。
 */
export function arbPartialLatin(maxOrder = 4, fillRate = 0.45): fc.Arbitrary<LatinSquareInstance> {
  return fc.integer({ min: 1, max: maxOrder }).chain((n) =>
    fc
      .array(fc.tuple(fc.double({ min: 0, max: 1, noNaN: true }), fc.integer({ min: 1, max: n })), { minLength: n * n, maxLength: n * n })
      .map((raw) => {
        const cells: (number | null)[][] = Array.from({ length: n }, () => new Array<number | null>(n).fill(null));
        raw.forEach(([p, v], idx) => {
          const r = Math.floor(idx / n);
          const c = idx % n;
          if (p >= fillRate) return;
          if (cells[r].includes(v) || cells.some((row) => row[c] === v)) return;
          cells[r][c] = v;
        });
        return { order: n, cells };
      }),
  );
}

/**
 * 部分ラテン方陣の「欠け」のグラフ（Colbourn 1984 §2 の defect）。
 * 行 i・列 j・数字 k を頂点 r·c·e とし、空きマス (i, j)、行 i に足りない k、列 j に足りない k を辺にする。
 * 必ず均一（uniform）で、方陣を埋められるときにだけ三角形に分けられる。
 */
export function latinDefect(s: LatinSquareInstance): TripartiteGraph {
  const n = s.order;
  const rowHas = s.cells.map((row) => new Set(row.filter((v): v is number => v !== null)));
  const colHas = Array.from({ length: n }, (_, j) => new Set(s.cells.map((row) => row[j]).filter((v): v is number => v !== null)));
  const edges: Edge[] = [];
  const touched = new Set<string>();
  const link = (u: string, v: string) => {
    edges.push([u, v]);
    touched.add(u).add(v);
  };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (s.cells[i][j] === null) link(`r${i + 1}`, `c${j + 1}`);
  for (let i = 0; i < n; i++) for (let k = 1; k <= n; k++) if (!rowHas[i].has(k)) link(`r${i + 1}`, `e${k}`);
  for (let j = 0; j < n; j++) for (let k = 1; k <= n; k++) if (!colHas[j].has(k)) link(`c${j + 1}`, `e${k}`);
  const all = (['r', 'c', 'e'] as const).flatMap((x, p) => Array.from({ length: n }, (_, i) => [`${x}${i + 1}`, p] as const));
  const kept = all.filter(([v]) => touched.has(v));
  return { vertices: kept.map(([v]) => v), edges, part: Object.fromEntries(kept) };
}

/** 頂点を3グループに分けた、ランダムな三部グラフ（多くは均一でない） */
export function arbRandomTripartite(maxN = 7, density = 0.5): fc.Arbitrary<TripartiteGraph> {
  return fc
    .array(fc.integer({ min: 0, max: 2 }), { minLength: 1, maxLength: maxN })
    .chain((parts) => {
      const vertices = parts.map((_, i) => `v${i + 1}`);
      const pairs: Edge[] = [];
      for (let i = 0; i < parts.length; i++)
        for (let j = i + 1; j < parts.length; j++) if (parts[i] !== parts[j]) pairs.push([vertices[i], vertices[j]]);
      return fc.array(fc.double({ min: 0, max: 1, noNaN: true }), { minLength: pairs.length, maxLength: pairs.length }).map((rs) => ({
        vertices,
        edges: pairs.filter((_, k) => rs[k] < density),
        part: Object.fromEntries(vertices.map((v, i) => [v, parts[i]])),
      }));
    });
}

/**
 * 三部グラフ。ラテン方陣の欠け（均一。分けられる・分けられないが混ざる）と、ランダムなもの（多くは均一でない）。
 * 頂点は maxN 個まで。
 */
export function arbTripartite(maxN = 9): fc.Arbitrary<TripartiteGraph> {
  return fc.oneof(
    { weight: 3, arbitrary: arbPartialLatin(Math.min(3, Math.floor(maxN / 3)), 0.5).map(latinDefect) },
    { weight: 1, arbitrary: arbRandomTripartite(Math.min(maxN, 7)) },
  );
}

/**
 * 平面3-SAT（変数を一列に並べた形）。ランダムな3-SATの節を順に、上か下の交差しない側に置く。
 * どちらに置いても交差する節は捨てる（節が1つも残らなければ最初の節だけにする）。
 */
export function arbPlanar3Sat(maxVars = 4, maxClauses = 4): fc.Arbitrary<Planar3SatInstance> {
  return fc.tuple(arbThreeSat(maxVars, maxClauses), fc.array(fc.boolean(), { minLength: maxClauses, maxLength: maxClauses })).map(([f, prefs]) => {
    const clauses: number[][] = [];
    const sides: Side[] = [];
    f.clauses.forEach((c, i) => {
      const first: Side = prefs[i] ? 'above' : 'below';
      const second: Side = first === 'above' ? 'below' : 'above';
      for (const side of [first, second]) {
        const vars = clauseVars(c);
        if (clauses.every((d, k) => sides[k] !== side || !crosses(vars, clauseVars(d)))) {
          clauses.push(c);
          sides.push(side);
          return;
        }
      }
    });
    return { numVars: f.numVars, clauses, sides };
  });
}

/**
 * 平面・正の 1-in-3 SAT（変数 3〜maxVars 個、節 1〜maxClauses 個）。各節は異なる3変数。
 * 節は上か下の、交差しない側に置く（どちらも交差するなら捨てる）。
 */
export function arbPlanarPositive1In3(maxVars = 5, maxClauses = 3): fc.Arbitrary<PlanarPositiveOneInThreeInstance> {
  return fc.integer({ min: 3, max: Math.max(3, maxVars) }).chain((n) =>
    fc
      .array(fc.tuple(fc.uniqueArray(fc.integer({ min: 1, max: n }), { minLength: 3, maxLength: 3 }), fc.boolean()), {
        minLength: 1,
        maxLength: maxClauses,
      })
      .map((raw) => {
        const clauses: number[][] = [];
        const sides: Side[] = [];
        for (const [vars, pref] of raw) {
          const c = [...vars].sort((a, b) => a - b);
          const first: Side = pref ? 'above' : 'below';
          for (const side of [first, first === 'above' ? 'below' : 'above'] as Side[]) {
            if (clauses.every((d, k) => sides[k] !== side || !crosses(c, clauseVars(d)))) {
              clauses.push(c);
              sides.push(side);
              break;
            }
          }
        }
        return { numVars: n, clauses, sides };
      }),
  );
}

/**
 * 3次元マッチング（各グループ q 個まで）。半分ほどは完全マッチングを1つ埋め込み、残りはでたらめな三つ組。
 * どこにも現れない要素があるものも出る。
 */
export function arbThreeDm(maxQ = 3, maxExtra = 4): fc.Arbitrary<ThreeDmInstance> {
  return fc.integer({ min: 1, max: maxQ }).chain((q) =>
    fc
      .record({
        plant: fc.boolean(),
        perm: fc.tuple(fc.shuffledSubarray(range1(q), { minLength: q, maxLength: q }), fc.shuffledSubarray(range1(q), { minLength: q, maxLength: q })),
        extra: fc.array(fc.tuple(fc.integer({ min: 1, max: q }), fc.integer({ min: 1, max: q }), fc.integer({ min: 1, max: q })), { maxLength: maxExtra }),
      })
      .map(({ plant, perm, extra }) => {
        const all: [number, number, number][] = [...(plant ? range1(q).map((i, k): [number, number, number] => [i, perm[0][k], perm[1][k]]) : []), ...extra];
        const seen = new Set<string>();
        const triples = all.filter((t) => !seen.has(t.join(',')) && seen.add(t.join(',')));
        return { q, triples: triples.length ? triples : [[1, 1, 1] as [number, number, number]] };
      }),
  );
}

const range1 = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);

/**
 * k 分割（3分割・4分割）。groups 個の組を合計 B で作ってから、2つの数の間で値を少し移す（解がなくなることもある）。
 * 並び順はかき混ぜる。どの数も B/(k+1) < a < B/(k−1) を満たす。
 */
export function arbPartition(k: number, maxGroups: number, minB: number, maxB: number): fc.Arbitrary<SubsetSumInstance> {
  const ok = (a: number, B: number) => a * (k + 1) > B && a * (k - 1) < B;
  return fc
    .record({ groups: fc.integer({ min: 1, max: maxGroups }), B: fc.integer({ min: minB, max: maxB }) })
    // 範囲に入る数 k 個で B を作れない目標（例：k = 3, B = 8）は、下の filter が永遠に通らないので先に除く
    .filter(({ B }) => {
      const lo = Math.floor(B / (k + 1)) + 1;
      const hi = Math.ceil(B / (k - 1)) - 1;
      return lo <= hi && k * lo <= B && B <= k * hi;
    })
    .chain(({ groups, B }) =>
      fc
        .record({
          parts: fc.array(fc.array(fc.integer({ min: Math.floor(B / (k + 1)) + 1, max: Math.ceil(B / (k - 1)) - 1 }), { minLength: k - 1, maxLength: k - 1 }), {
            minLength: groups,
            maxLength: groups,
          }),
          shift: fc.tuple(fc.nat(), fc.nat(), fc.integer({ min: -3, max: 3 })),
          order: fc.array(fc.double({ min: 0, max: 1, noNaN: true }), { minLength: groups * k, maxLength: groups * k }),
        })
        .map(({ parts, shift, order }) => {
          const values = parts.flatMap((p) => [...p, B - p.reduce((x, y) => x + y, 0)]);
          const [i, j, d] = shift;
          const a = i % values.length;
          const b = j % values.length;
          if (a !== b && ok(values[a] + d, B) && ok(values[b] - d, B)) {
            values[a] += d;
            values[b] -= d;
          }
          return { values, order, B };
        })
        .filter(({ values, B }) => values.every((v) => ok(v, B))),
    )
    .map(({ values, order, B }) => {
      const sorted = values.map((v, i) => ({ v, key: order[i] })).sort((x, y) => x.key - y.key);
      return { items: sorted.map(({ v }, i) => ({ id: `a${i + 1}`, value: BigInt(v) })), target: BigInt(B) };
    });
}

/** グラフ＋k（k は 0 … maxK。彩色数・クリーク被覆用） */
export function arbKColorGraph(minN: number, maxN: number, maxK: number, density = 0.5) {
  return arbGraph(minN, maxN, density).chain((g) => fc.integer({ min: 0, max: maxK }).map((k) => ({ ...g, k })));
}

/**
 * 完全被覆（要素 1..maxT、集合 0..maxSets）。解のある例が十分出るよう、
 * ランダムな分割の集合を半分ほどの確率で混ぜる。どの集合にも入らない要素も出る。
 */
export function arbExactCover(maxT = 5, maxSets = 5) {
  return fc.integer({ min: 1, max: maxT }).chain((t) => {
    const universe = Array.from({ length: t }, (_, i) => `u${i + 1}`);
    const subset = fc.subarray(universe);
    const partition = fc.array(fc.integer({ min: 0, max: t - 1 }), { minLength: t, maxLength: t }).map((grp) =>
      Array.from({ length: t }, (_, g) => universe.filter((_, i) => grp[i] === g)).filter((s) => s.length > 0),
    );
    return fc
      .record({ withPartition: fc.boolean(), part: partition, extra: fc.array(subset, { maxLength: maxSets }) })
      .map(({ withPartition, part, extra }) => {
        const raw = [...(withPartition ? part : []), ...extra].slice(0, Math.max(maxSets, withPartition ? part.length : 0));
        return { universe, sets: raw.map((members, j) => ({ id: `S${j + 1}`, members })) };
      });
  });
}

/** 分割問題（正の整数、Karp に合わせて負の数を混ぜることもできる） */
export function arbPartitionNumbers(maxItems = 7, maxValue = 20, allowNegative = false) {
  return fc
    .array(fc.integer({ min: allowNegative ? -maxValue : 1, max: maxValue }), { minLength: 0, maxLength: maxItems })
    .map((vs) => ({ items: vs.map((v, i) => ({ id: `a${i + 1}`, value: BigInt(v) })) }));
}

/** 0-1 整数計画（係数は小さな整数。0 の多い行も出す） */
export function arbIlp(maxVars = 4, maxConstraints = 4, maxAbs = 3) {
  return fc.integer({ min: 1, max: maxVars }).chain((numVars) =>
    fc.record({
      numVars: fc.constant(numVars),
      constraints: fc.array(
        fc.record({
          coeffs: fc.array(fc.integer({ min: -maxAbs, max: maxAbs }), { minLength: numVars, maxLength: numVars }),
          rhs: fc.integer({ min: -maxAbs, max: maxAbs }),
        }),
        { minLength: 1, maxLength: maxConstraints },
      ),
    }),
  );
}

/** ナンバーリンクの盤面（rows × cols、数字の組は 1〜maxPairs 組）。組の2マスはランダムな位置 */
export function arbNumberlink(maxRows = 3, maxCols = 3, maxPairs = 2): fc.Arbitrary<{ rows: number; cols: number; cells: number[][] }> {
  return fc
    .record({ rows: fc.integer({ min: 1, max: maxRows }), cols: fc.integer({ min: 2, max: maxCols }) })
    .chain(({ rows, cols }) =>
      fc
        .uniqueArray(fc.integer({ min: 0, max: rows * cols - 1 }), { minLength: 2, maxLength: Math.min(2 * maxPairs, rows * cols - (rows * cols) % 2) })
        .filter((xs) => xs.length % 2 === 0)
        .map((xs) => {
          const cells = Array.from({ length: rows }, () => new Array<number>(cols).fill(0));
          xs.forEach((x, i) => (cells[Math.floor(x / cols)][x % cols] = Math.floor(i / 2) + 1));
          return { rows, cols, cells };
        }),
    );
}

/** X3C（要素 3q 個、3要素の集合）。半分ほどは、要素を並べ替えて3つずつに切った完全被覆を混ぜる */
export function arbX3c(maxQ = 2, maxSets = 5) {
  return fc.integer({ min: 1, max: maxQ }).chain((q) => {
    const universe = Array.from({ length: 3 * q }, (_, i) => `u${i + 1}`);
    const triple = fc.uniqueArray(fc.constantFrom(...universe), { minLength: 3, maxLength: 3 });
    const planted = fc.shuffledSubarray(universe, { minLength: 3 * q, maxLength: 3 * q }).map((p) => Array.from({ length: q }, (_, i) => p.slice(3 * i, 3 * i + 3)));
    return fc.record({ withCover: fc.boolean(), cover: planted, extra: fc.array(triple, { maxLength: maxSets }) }).map(({ withCover, cover, extra }) => {
      const raw = [...(withCover ? cover : []), ...extra].slice(0, Math.max(maxSets, withCover ? q : 0));
      return { universe, sets: raw.map((members, j) => ({ id: `S${j + 1}`, members })) };
    });
  });
}
