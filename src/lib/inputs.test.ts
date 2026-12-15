import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { PROBLEM_IDS, REDUCTIONS, getProblem } from '@/core/registry';
import { NOT_YET_FROM_SAT, pathFromSat } from '@/core/graph';
import type { LatinSquareInstance } from '@/core/problems/latin-square-completion';
import { MAX_KAKURO_SIDE, type KakuroInstance } from '@/core/problems/kakuro';
import { runReduction } from '@/workers/protocol';
import {
  REDUCTION_INPUT_SPECS,
  autoSides,
  checkInput,
  getInputSpec,
  inputItemId,
  inputSpecFor,
  familyFrom,
  inputVertexId,
  partVertexId,
  tripartiteFrom,
  type FormulaInput,
  type GraphInput,
  type InputSpec,
  ilpFrom,
} from './inputs';
import { decodeShareHash, encodeShareHash } from './share';
import { RENDER_LIMITS } from './limits';
import { arbNumberlink, arbPartition } from '@/core/testing/arbitraries';

const sourceIds = [...new Set(REDUCTIONS.map((r) => r.from))];

/** 入力の上限の範囲でランダムな入力を作る（上限ぎりぎりのものも出るように） */
function arbInput(spec: InputSpec): fc.Arbitrary<unknown> {
  switch (spec.editor) {
    case 'formula': {
      const { maxVars, maxClauses, maxClauseLength, positiveExact } = spec.limits;
      if (positiveExact) {
        // 否定のない、ちょうど maxClauseLength 個の異なる変数の節（平面・正の 1-in-3 SAT）
        return fc.integer({ min: maxClauseLength, max: maxVars }).chain((n) =>
          fc
            .array(
              fc
                .uniqueArray(fc.integer({ min: 1, max: n }), { minLength: maxClauseLength, maxLength: maxClauseLength })
                .map((c) => [...c].sort((a, b) => a - b)),
              { minLength: 1, maxLength: maxClauses },
            )
            .map((clauses): FormulaInput => ({ numVars: n, clauses, sides: autoSides(clauses) })),
        );
      }
      return fc.integer({ min: 1, max: maxVars }).chain((n) =>
        fc
          .array(
            fc.uniqueArray(
              fc.tuple(fc.integer({ min: 1, max: n }), fc.boolean()).map(([v, neg]) => (neg ? -v : v)),
              { minLength: 1, maxLength: Math.min(maxClauseLength, 2 * n) },
            ),
            { minLength: 1, maxLength: maxClauses },
          )
          .map((clauses): FormulaInput => (spec.planar ? { numVars: n, clauses, sides: autoSides(clauses) } : { numVars: n, clauses })),
      );
    }
    case 'graph': {
      const { minVertices, maxVertices, maxEdges, directed, withK, maxK } = spec.limits;
      return fc.integer({ min: minVertices, max: maxVertices }).chain((n) => {
        const pairs: [number, number][] = [];
        for (let i = 1; i <= n; i++) for (let j = directed ? 1 : i + 1; j <= n; j++) if (i !== j) pairs.push([i, j]);
        return fc
          .record({
            picked: fc.subarray(pairs, { maxLength: Math.min(maxEdges, pairs.length) }),
            k: fc.integer({ min: 1, max: Math.min(n, maxK ?? n) }),
          })
          .map(({ picked, k }) => {
            const links = picked.map(([a, b]): [string, string] => [inputVertexId(a), inputVertexId(b)]);
            const vertices = Array.from({ length: n }, (_, i) => inputVertexId(i + 1));
            const g: GraphInput = directed ? { vertices, arcs: links } : { vertices, edges: links };
            if (withK) g.k = k;
            return g;
          });
      });
    }
    case 'numbers': {
      const { maxItems, maxValue, maxTarget, partition } = spec.limits;
      if (partition) {
        // k 分割は条件（個数・範囲・合計）を満たす入力を作る
        const B = Number(maxTarget);
        return arbPartition(partition, Math.floor(maxItems / partition), Math.max(partition + 2, Math.floor(B / 2)), B).map((s) => ({
          items: s.items.map((it, i) => ({ id: inputItemId(i + 1), value: it.value })),
          target: s.target,
        }));
      }
      return fc
        .record({
          values: fc.array(fc.bigInt({ min: 0n, max: maxValue }), { minLength: 1, maxLength: maxItems }),
          target: fc.bigInt({ min: 0n, max: maxTarget }),
        })
        .map(({ values, target }) => ({ items: values.map((value, i) => ({ id: inputItemId(i + 1), value })), target }));
    }
    case 'partition': {
      const { maxItems, maxValue } = spec.limits;
      return fc
        .array(fc.bigInt({ min: 0n, max: maxValue }), { minLength: 1, maxLength: maxItems })
        .map((values) => ({ items: values.map((value, i) => ({ id: inputItemId(i + 1), value })) }));
    }
    case 'sets': {
      const { maxElements, maxSets, maxMemberships } = spec.limits;
      return fc.integer({ min: 1, max: maxElements }).chain((t) =>
        fc
          .uniqueArray(fc.subarray(Array.from({ length: t }, (_, i) => i + 1)), { minLength: 1, maxLength: maxSets, selector: (m) => m.join(',') })
          .filter((sets) => sets.reduce((n, m) => n + m.length, 0) <= maxMemberships)
          .map((sets) => familyFrom(t, sets)),
      );
    }
    case 'board':
      return arbNumberlink(spec.limits.maxSide, spec.limits.maxSide, spec.limits.maxPairs);
    case 'ilp': {
      const { maxVars, maxConstraints, maxAbs } = spec.limits;
      const num = fc.integer({ min: -maxAbs, max: maxAbs });
      return fc.integer({ min: 1, max: maxVars }).chain((n) =>
        fc
          .array(fc.tuple(fc.array(num, { minLength: n, maxLength: n }), num), { minLength: 1, maxLength: maxConstraints })
          .map((rows) => ilpFrom(n, rows)),
      );
    }
    case 'grid': {
      const { minOrder, maxOrder } = spec.limits;
      return fc.integer({ min: minOrder, max: maxOrder }).chain((n) =>
        fc
          .array(fc.integer({ min: 0, max: n }), { minLength: n * n, maxLength: n * n })
          .map((raw): LatinSquareInstance => {
            // 重なった数字は消して、正しい部分ラテン方陣にする
            const cells: (number | null)[][] = Array.from({ length: n }, () => new Array<number | null>(n).fill(null));
            raw.forEach((v, idx) => {
              const r = Math.floor(idx / n);
              const c = idx % n;
              if (v === 0 || cells[r].includes(v) || cells.some((row) => row[c] === v)) return;
              cells[r][c] = v;
            });
            return { order: n, cells };
          }),
      );
    }
    case 'triples': {
      const { maxQ, maxTriples } = spec.limits;
      return fc.integer({ min: 1, max: maxQ }).chain((q) =>
        fc
          .uniqueArray(fc.tuple(fc.integer({ min: 1, max: q }), fc.integer({ min: 1, max: q }), fc.integer({ min: 1, max: q })), {
            minLength: 1,
            maxLength: maxTriples,
            selector: (t) => t.join(','),
          })
          .map((triples) => ({ q, triples })),
      );
    }
    case 'tripartite': {
      const { minPerPart, maxPerPart } = spec.limits;
      const size = fc.integer({ min: minPerPart, max: maxPerPart });
      return fc.tuple(size, size, size).chain((sizes) => {
        const pairs: [string, string][] = [];
        for (let pa = 0; pa < 3; pa++)
          for (let pb = pa + 1; pb < 3; pb++)
            for (let i = 1; i <= sizes[pa]; i++) for (let j = 1; j <= sizes[pb]; j++) pairs.push([partVertexId(pa, i), partVertexId(pb, j)]);
        return fc.subarray(pairs).map((picked) => tripartiteFrom(sizes, picked));
      });
    }
  }
}

test('すべての問題は SAT から帰着をたどって届く（どの帰着も、変換元から選び直せる）', () => {
  // 例外は NOT_YET_FROM_SAT（オーナーが一時的に許したもの）だけ
  const pending = new Set(NOT_YET_FROM_SAT);
  for (const id of PROBLEM_IDS) if (!pending.has(id)) expect(pathFromSat(id), id).not.toBeNull();
  // 変換元になる問題は、SAT 自身か、別の帰着の変換先であること（例外の問題は除く）
  const targets = new Set(REDUCTIONS.map((r) => r.to));
  for (const id of sourceIds) expect(id === 'sat' || targets.has(id) || pending.has(id), id).toBe(true);
});

test('例外の一覧は、本当に SAT から届かない問題だけ（つながったら一覧から外す）', () => {
  for (const id of NOT_YET_FROM_SAT) expect(pathFromSat(id), id).toBeNull();
});

test('変換元になる問題にはすべて入力の定義がある', () => {
  for (const id of sourceIds) expect(getInputSpec(id), id).toBeDefined();
});

/** 入力の定義ごとに、それを使う帰着をまとめる（帰着ごとの上書きは別のまとまりになる） */
const specGroups: [string, InputSpec, typeof REDUCTIONS][] = [];
for (const r of REDUCTIONS) {
  const spec = inputSpecFor(r.id) as InputSpec;
  const g = specGroups.find(([, s]) => s === spec);
  if (g) g[2].push(r);
  else specGroups.push([Object.prototype.hasOwnProperty.call(REDUCTION_INPUT_SPECS, r.id) ? `${r.from}（${r.id} 用）` : r.from, spec, [r]]);
}

test('帰着ごとの上書きは、変換元の問題が同じ', () => {
  for (const [rid, spec] of Object.entries(REDUCTION_INPUT_SPECS)) expect(spec.problem).toBe(REDUCTIONS.find((r) => r.id === rid)?.from);
});

describe.each(specGroups)('入力：%s', (_, spec, reductions) => {
  const id = spec.problem;

  test('例題は上限内で、スキーマを満たす', () => {
    expect(spec.presets.length).toBeGreaterThan(0);
    for (const p of spec.presets) {
      expect(checkInput(spec, p.instance), p.id).toEqual([]);
      expect(getProblem(id).schema.safeParse(p.instance).success).toBe(true);
    }
  });

  test('既定の例には解がある。解のある論理式は「全部真」「全部偽」では解けない', () => {
    const def = getProblem(id);
    expect(def.solveSmall?.(spec.presets[0].instance), 'default preset should be solvable').not.toBeNull();
    if (spec.editor !== 'formula') return;
    for (const p of spec.presets) {
      const f = p.instance;
      if (def.solveSmall?.(f) === null) continue;
      expect(def.verify(f, new Array<boolean>(f.numVars).fill(true)), p.id).toBe(false);
      expect(def.verify(f, new Array<boolean>(f.numVars).fill(false)), p.id).toBe(false);
    }
  });

  test('例題の名前の「解あり」「解なし」が、実際の答えと合っている', () => {
    const def = getProblem(id);
    for (const p of spec.presets) {
      const yes = p.name.ja.includes('解あり');
      const no = p.name.ja.includes('解なし');
      if (!yes && !no) continue;
      expect(def.solveSmall?.(p.instance) !== null, p.id).toBe(yes);
    }
  });

  test('ラテン方陣の既定の例の解は、数独の下地（1 つずつずらした方陣）と違う', () => {
    if (spec.editor !== 'grid') return;
    const s = spec.presets[0].instance;
    const sol = getProblem(id).solveSmall?.(s) as number[][];
    const cyclic = s.cells.map((row, i) => row.map((_, k) => ((i + k) % s.order) + 1));
    expect(sol).not.toEqual(cyclic);
  });

  test('共有URLの往復', () => {
    fc.assert(
      fc.property(arbInput(spec), (instance) => {
        fc.pre(checkInput(spec, instance).length === 0);
        for (const r of reductions) {
          expect(decodeShareHash('#' + encodeShareHash({ reductionId: r.id, instance }))).toEqual({ reductionId: r.id, instance });
        }
      }),
      { numRuns: 60 },
    );
  });

  test.each(reductions.map((r) => r.id))('上限内の入力なら %s の結果を描画できる', (rid) => {
    fc.assert(
      fc.property(arbInput(spec), (instance) => {
        fc.pre(checkInput(spec, instance).length === 0);
        const [, out] = runReduction(rid, instance);
        const o = out.instance as {
          vertices?: unknown[];
          edges?: unknown[];
          arcs?: unknown[];
          items?: unknown[];
          cells?: unknown[];
          rows?: number;
          cols?: number;
          gates?: { inputs: unknown[] }[];
          numInputs?: number;
          constraints?: unknown[];
          universe?: unknown[];
          sets?: unknown[];
          jobs?: unknown[];
        };
        // 正方形のマス目（ラテン方陣・数独）。行と列の数を持つ盤面（美術館など）は下で調べる
        if (o.cells && o.rows === undefined) expect(o.cells.length ** 2).toBeLessThanOrEqual(RENDER_LIMITS.maxCells);
        if (out.problem === 'kakuro') {
          // カックロは盤面が大きく、ほとんどが黒マス。白マスの数と一辺の長さで調べる
          const k = out.instance as KakuroInstance;
          const white = k.cells.reduce((n, row) => n + row.filter((c) => c === -1).length, 0);
          expect(white).toBeLessThanOrEqual(RENDER_LIMITS.maxKakuroWhite);
          expect(Math.max(k.rows, k.cols)).toBeLessThanOrEqual(MAX_KAKURO_SIDE);
        } else if (o.rows !== undefined && o.cols !== undefined) expect(o.rows * o.cols).toBeLessThanOrEqual(RENDER_LIMITS.maxBoardCells);
        if (o.vertices) expect(o.vertices.length).toBeLessThanOrEqual(RENDER_LIMITS.maxVertices);
        if (o.edges ?? o.arcs) expect((o.edges ?? o.arcs ?? []).length).toBeLessThanOrEqual(RENDER_LIMITS.maxEdges);
        if (o.items) expect(o.items.length).toBeLessThanOrEqual(RENDER_LIMITS.maxItems);
        if (o.gates) {
          expect(o.gates.length + (o.numInputs ?? 0)).toBeLessThanOrEqual(RENDER_LIMITS.maxVertices);
          expect(o.gates.reduce((n, g) => n + g.inputs.length, 0)).toBeLessThanOrEqual(RENDER_LIMITS.maxEdges);
        }
        if (o.constraints) expect(o.constraints.length).toBeLessThanOrEqual(RENDER_LIMITS.maxItems);
        if (o.universe) expect(o.universe.length).toBeLessThanOrEqual(RENDER_LIMITS.maxVertices);
        if (o.sets) expect(o.sets.length).toBeLessThanOrEqual(RENDER_LIMITS.maxItems);
        if (o.jobs) expect(o.jobs.length).toBeLessThanOrEqual(RENDER_LIMITS.maxItems);
      }),
      { numRuns: 25 },
    );
  });
});

describe('共有URLの拒否', () => {
  test.each([
    '',
    '#r=unknown&n=2&c=1',
    '#r=__proto__&n=2&c=1',
    '#n=2&c=1',
    '#r=sat-to-3sat&n=2&c=1.3', // 範囲外
    '#r=sat-to-3sat&n=9&c=1', // 上限超え
    '#r=sat-to-3sat&n=2&c=<script>',
    '#r=sat-to-3sat&n=2&c=1.0',
    '#r=3sat-to-clique&n=3&c=1.2.3.-1', // 3-SAT は1節3リテラルまで
    '#r=independent-set-to-clique&v=3&e=1-2_2-1&k=1', // 多重辺
    '#r=independent-set-to-clique&v=3&e=1-4&k=1', // 存在しない頂点
    '#r=independent-set-to-clique&v=3&e=1-2&k=4', // k が大きすぎる
    '#r=independent-set-to-clique&v=11&e=&k=1', // 頂点が多すぎる
    '#r=directed-hamiltonian-cycle-to-hamiltonian-cycle&v=2&e=1-1', // 自己ループ
    '#r=hamiltonian-cycle-to-hamiltonian-path&v=2&e=1-2', // 頂点が少なすぎる
    '#r=subset-sum-to-knapsack&a=1.2&s=-3',
    '#r=subset-sum-to-knapsack&a=10000000&s=1', // 値が大きすぎる
    '#r=subset-sum-to-knapsack&a=&s=1', // 数がない
    '#r=latin-square-completion-to-sudoku&o=5&g=0.0.0.0.0_0.0.0.0.0_0.0.0.0.0_0.0.0.0.0_0.0.0.0.0', // 位数が大きすぎる
    '#r=latin-square-completion-to-sudoku&o=2&g=1.1_0.0', // 行で重なり
    '#r=latin-square-completion-to-sudoku&o=2&g=1.0_1.0', // 列で重なり
    '#r=latin-square-completion-to-sudoku&o=2&g=3.0_0.0', // 範囲外
    '#r=latin-square-completion-to-sudoku&o=2&g=1.0_0', // 形が違う
    '#r=3sat-to-tripartite-triangle-partition&n=4&c=1.2', // この帰着は変数3個まで
    '#r=3sat-to-tripartite-triangle-partition&n=2&c=1_2_-1', // この帰着は節2個まで
    '#r=tripartite-triangle-partition-to-latin-square-completion&p=2.2.2&e=a1a2', // 同じグループの辺
    '#r=tripartite-triangle-partition-to-latin-square-completion&p=1.1.1&e=a1b2', // 存在しない頂点
    '#r=tripartite-triangle-partition-to-latin-square-completion&p=4.1.1&e=', // グループが大きすぎる
    '#r=tripartite-triangle-partition-to-latin-square-completion&p=0.1.1&e=', // 空のグループ
    '#r=tripartite-triangle-partition-to-latin-square-completion&p=1.1.1&e=a1b1_b1a1', // 多重辺
    '#r=planar-3sat-to-nurikabe&n=3&c=1.2', // 上下がない
    '#r=planar-3sat-to-nurikabe&n=3&c=1.2_3&s=a', // 上下の数が節と合わない
    '#r=planar-3sat-to-nurikabe&n=3&c=1.2&s=x', // 上下の書き方が違う
    '#r=planar-3sat-to-nurikabe&n=4&c=1.2&s=a', // 変数が多すぎる
    '#r=3sat-to-3dm&n=2&c=1_2_-1', // この帰着は節2個まで
    '#r=3dm-to-4-partition&q=4&t=1.1.1', // q が大きすぎる
    '#r=3dm-to-4-partition&q=2&t=1.1.3', // 範囲外の要素
    '#r=3dm-to-4-partition&q=2&t=1.1.1_1.1.1', // 同じ三つ組
    '#r=3dm-to-4-partition&q=2&t=', // 三つ組がない
    '#r=4-partition-to-3-partition&a=10.10.10&s=30', // 4の倍数でない
    '#r=4-partition-to-3-partition&a=5.10.10.15&s=40', // 範囲外（B/5 < a < B/3）
    '#r=3-partition-to-tetris&a=4.4.5&s=12', // 合計が T でない
    '#r=3-partition-to-tetris&a=4.4.4.4.4.4.4.4.4&s=12', // 数が多すぎる
    '#r=3-partition-to-tetris&a=5.5.5&s=15', // T が大きすぎる
    '#r=exact-cover-to-hitting-set&t=3&f=1.4', // 範囲外の要素
    '#r=exact-cover-to-hitting-set&t=3&f=1.1', // 集合の中で重複
    '#r=exact-cover-to-hitting-set&t=7&f=1', // 要素が多すぎる
    '#r=exact-cover-to-hitting-set&t=3&f=1.2_2.1', // 同じ集合が2回
    '#r=exact-cover-to-3dm&t=3&f=1.2.3_1.2_2.3_1.3', // この帰着は札8枚まで
    '#r=partition-to-max-cut&a=', // 数がない
    '#r=partition-to-max-cut&a=1.2.3.4.5.6.7.8.9', // 数が多すぎる
    '#r=chromatic-number-to-exact-cover&v=3&e=1-2&k=4', // この帰着は k = 3 まで
    '#r=vertex-cover-to-directed-hamiltonian-cycle&v=4&e=1-2_1-3_1-4_2-3_2-4_3-4_1-2&k=1', // 辺が多すぎる
  ])('%s', (hash) => {
    expect(decodeShareHash(hash)).toBeNull();
  });
});
