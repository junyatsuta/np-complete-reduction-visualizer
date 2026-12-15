import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { NOT_YET_FROM_SAT, findPaths, reachableFrom } from './graph';
import { runChain, solveChain } from './chain';
import { PROBLEM_IDS, PROBLEMS, REDUCTIONS, getProblem } from './registry';
import { arbSat } from './testing/arbitraries';
import { refKey } from './types';

describe('帰着グラフ', () => {
  // NOT_YET_FROM_SAT はオーナーが一時的に許した例外（SAT からの帰着が未実装）
  const connected = PROBLEM_IDS.filter((p) => !NOT_YET_FROM_SAT.includes(p));
  test('SAT からすべての問題に到達できる（例外の一覧を除く）', () => {
    expect(new Set(reachableFrom('sat'))).toEqual(new Set(connected.filter((p) => p !== 'sat')));
  });
  test('経路は短い順で、各帰着がつながっている', () => {
    for (const target of connected) {
      const paths = findPaths('sat', target);
      expect(paths.length).toBeGreaterThan(0);
      for (let i = 1; i < paths.length; i++) expect(paths[i].length).toBeGreaterThanOrEqual(paths[i - 1].length);
      for (const p of paths) {
        let at = 'sat';
        for (const id of p) {
          const r = REDUCTIONS.find((x) => x.id === id);
          expect(r?.from).toBe(at);
          at = r?.to ?? '';
        }
        expect(at).toBe(target);
      }
    }
  });
  test('クリークへは複数の経路がある', () => {
    expect(findPaths('sat', 'clique').length).toBeGreaterThanOrEqual(2);
  });
  test('帰着IDは一意で、登録された問題だけを結ぶ', () => {
    expect(new Set(REDUCTIONS.map((r) => r.id)).size).toBe(REDUCTIONS.length);
    for (const r of REDUCTIONS) {
      expect(PROBLEMS[r.from]).toBeDefined();
      expect(PROBLEMS[r.to]).toBeDefined();
    }
  });
});

/**
 * チェーン全体では実行しない帰着（それぞれの性質ベーステストで確かめている）。
 * 3-SAT → 三角形分割は格子1枚で 36 頂点、三角形分割 → ラテン方陣は頂点 n 個から位数 2n なので、
 * SAT からつなぐと1変数でも位数 100 を超え、さらに数独では一辺がその2乗になる。
 * 平面3-SAT → ぬりかべ・美術館は、変数3・節3の平面3-SAT でも盤面が数万マスになり、SAT からつなぐと
 * 平面3-SAT の変数が数十個になるので描けない大きさになる。
 * 4分割 → 3分割は、SAT からつなぐと 4分割の数が数百個になり、3分割の数が 24m² − 3m で100万個を超える。
 * 3分割 → テトリスは、そこまでの帰着で数が r⁴（r = 32q）の大きさになるので、盤面（6T 行ほど）がメモリに載らない。
 * 彩色数 → 完全被覆は、SAT からつなぐと彩色数のグラフが頂点数十・k ≈ 10 になり、集合が数千個になる
 * （その先の 3次元マッチングは三つ組が数百万個）。
 * ハミルトン閉路 → 巡回セールスマンは完全グラフを作るので、SAT からつないだ数百頂点のグラフでは辺が数十万本になる。
 * 3次元マッチング → 分割は、SAT からつなぐと要素が数百個になり、数が千ビットを超える（その先の最大カットは、
 * その数どうしの積を重みにした完全グラフになる）。
 * X3C → 三角形への分割は、集合ごとに9頂点の部品を足す。SAT からつなぐと X3C の集合が数千個になり、グラフが数万頂点になる。
 * グラフ3彩色 → 平面グラフの3彩色は、交点ごとに13頂点のガジェットを置く。SAT からつないだ数十頂点・百本以上の辺の
 * グラフを円に並べると交点が数千個になる。
 * 平面・正の 1-in-3 SAT → カックロは、節1つで白マスが 6 千ほどになる。SAT からつなぐと 1-in-3 の節が数百個になり、盤面が作れない。
 * サイトもチェーンを一度に実行しない（AGENTS.md 1）。
 */
const TOO_LARGE_TO_CHAIN = new Set([
  '3sat-to-tripartite-triangle-partition',
  'planar-3sat-to-nurikabe',
  'planar-3sat-to-light-up',
  'planar-3sat-to-minesweeper',
  'planar-3sat-to-kurotto',
  'planar-3sat-to-juosan',
  '3sat-to-numberlink',
  'planar-3sat-to-numberlink-noncovering',
  'numberlink-noncovering-to-wataridori',
  '4-partition-to-3-partition',
  '3-partition-to-tetris',
  'chromatic-number-to-exact-cover',
  'hamiltonian-cycle-to-tsp',
  '3dm-to-partition',
  '3-coloring-to-planar-3-coloring',
  'x3c-to-partition-into-triangles',
  'planar-positive-1-in-3-sat-to-kakuro',
]);

describe('チェーン全体', () => {
  const allPaths = PROBLEM_IDS.flatMap((t) => findPaths('sat', t)).filter((p) => !p.some((id) => TOO_LARGE_TO_CHAIN.has(id)));

  test('各段がスキーマを満たし、トレースの参照が実在し、レイアウトが全頂点を含む', () => {
    fc.assert(
      fc.property(arbSat(3, 3, 4), fc.integer({ min: 0, max: allPaths.length - 1 }), (f, pi) => {
        const stages = runChain('sat', f, allPaths[pi]);
        stages.forEach((s, i) => {
          const p = getProblem(s.problem);
          expect(p.schema.safeParse(s.instance).success).toBe(true);
          if (i > 0) {
            const prevKeys = new Set(getProblem(stages[i - 1].problem).refs(stages[i - 1].instance).map(refKey));
            for (const st of s.trace) for (const r of st.source) expect(prevKeys.has(refKey(r))).toBe(true);
          }
          if (s.layout?.type === 'positions')
            for (const r of p.refs(s.instance)) if (r.kind === 'vertex') expect(s.layout.positions[r.id]).toBeDefined();
        });
      }),
      { numRuns: 150 },
    );
  });

  test('solveChain：最後の段の解から逆算した各段の解がすべて正しい', () => {
    fc.assert(
      fc.property(arbSat(3, 3, 4), fc.integer({ min: 0, max: allPaths.length - 1 }), (f, pi) => {
        const stages = runChain('sat', f, allPaths[pi]);
        const sol = solveChain(stages);
        expect(sol.satisfiable).toBe(getProblem('sat').solveSmall?.(f) !== null);
        if (sol.satisfiable) expect(sol.verified?.every(Boolean)).toBe(true);
      }),
      { numRuns: 100 },
    );
  });

  // 経路の数は帰着を足すたびに組み合わせで増えるので、上限いっぱいの入力では
  // 「各帰着を最後の段に持つ最短の経路」だけを実行する（すべての帰着が一度は上限いっぱいで動く）。
  // 経路すべての組み合わせは、上の2つのランダムなテストが小さい入力で確かめる。
  // 3-彩色・平面3-SAT など総当たりの重い段を含むので、このテストだけ時間の上限を長くする。
  const shortestEndingWith = new Map<string, string[]>();
  for (const p of allPaths) {
    const last = p[p.length - 1];
    const cur = shortestEndingWith.get(last);
    if (!cur || p.length < cur.length) shortestEndingWith.set(last, p);
  }

  test('上限いっぱい（変数6・節8）の入力でも、各帰着が経路の最後の段として実行でき、解を逆算できる', () => {
    const f = {
      numVars: 6,
      clauses: [[1, 2, 3, 4], [-1, -2, 5, 6], [2, -3, -4], [-5, 6], [1, -6, 3, 5, -2], [4], [-1, 2, -5, 6, 3, -4], [-2, -6]],
    };
    for (const p of shortestEndingWith.values()) {
      const stages = runChain('sat', f, p);
      const sol = solveChain(stages);
      expect(sol.satisfiable).toBe(true);
      expect(sol.verified?.every(Boolean)).toBe(true);
    }
  }, 180_000);
});

describe('パズルへの経路（短いチェーン）', () => {
  test('3-SAT → 三角形分割：解を求めて逆算できる', () => {
    for (const f of [
      { numVars: 2, clauses: [[1, 2], [-1, -2]] },
      { numVars: 1, clauses: [[1], [-1]] },
    ]) {
      const stages = runChain('3sat', f, ['3sat-to-tripartite-triangle-partition']);
      const sol = solveChain(stages);
      expect(sol.satisfiable).toBe(getProblem('3sat').solveSmall?.(f) !== null);
      if (sol.satisfiable) expect(sol.verified?.every(Boolean)).toBe(true);
    }
  });

  test('三角形分割 → ラテン方陣 → 数独のうち、前の2段：解を求めて逆算できる', () => {
    // 正八面体 K_{2,2,2}（2×2 のラテン方陣の欠けと同じ形）
    const vs = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'];
    const g = {
      vertices: vs,
      edges: vs.flatMap((u, i) => vs.slice(i + 1).filter((v) => u[0] !== v[0]).map((v) => [u, v] as [string, string])),
      part: Object.fromEntries(vs.map((v) => [v, 'abc'.indexOf(v[0])])),
    };
    const stages = runChain('tripartite-triangle-partition', g, ['tripartite-triangle-partition-to-latin-square-completion']);
    const sol = solveChain(stages);
    expect(sol.satisfiable).toBe(true);
    expect(sol.verified?.every(Boolean)).toBe(true);
  });
});
