/** 各問題の検証器・ソルバーを、手で作った「解あり」「解なし」の例で確かめる */
import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { satProblem } from './sat';
import { threeSatProblem } from './3sat';
import { independentSetProblem } from './independent-set';
import { vertexCoverProblem } from './vertex-cover';
import { cliqueProblem } from './clique';
import { threeColoringProblem } from './3-coloring';
import { directedHamCycleProblem } from './directed-hamiltonian-cycle';
import { hamCycleProblem } from './hamiltonian-cycle';
import { hamPathProblem } from './hamiltonian-path';
import { subsetSumProblem } from './subset-sum';
import { knapsackProblem } from './knapsack';
import { latinSquareProblem } from './latin-square-completion';
import { sudokuProblem } from './sudoku';
import { arbDigraph, arbGraph, arbKGraph, arbPartialLatin, arbSat, arbSubsetSum } from '../testing/arbitraries';
import type { Edge } from '../shared/graph';
import { TooLargeError } from '../errors';

const square = { vertices: ['a', 'b', 'c', 'd'], edges: [['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'a']] as Edge[] };
const k4 = {
  vertices: ['a', 'b', 'c', 'd'],
  edges: [['a', 'b'], ['a', 'c'], ['a', 'd'], ['b', 'c'], ['b', 'd'], ['c', 'd']] as Edge[],
};

describe('SAT / 3-SAT', () => {
  test('充足可能な式と不能な式', () => {
    expect(satProblem.solveSmall?.({ numVars: 2, clauses: [[1, 2], [-1], [-2, 1, 2]] })).toEqual([false, true]);
    expect(satProblem.solveSmall?.({ numVars: 1, clauses: [[1], [-1]] })).toBeNull();
  });
  test('verify は長さの違う割り当てを拒否する', () => {
    expect(satProblem.verify({ numVars: 2, clauses: [[1]] }, [true])).toBe(false);
  });
  test('スキーマ：空の節・範囲外のリテラルを拒否', () => {
    expect(satProblem.schema.safeParse({ numVars: 2, clauses: [[]] }).success).toBe(false);
    expect(satProblem.schema.safeParse({ numVars: 2, clauses: [[3]] }).success).toBe(false);
    expect(satProblem.schema.safeParse({ numVars: 2, clauses: [[0]] }).success).toBe(false);
  });
  test('3-SAT のスキーマ：4リテラル・重複を拒否', () => {
    expect(threeSatProblem.schema.safeParse({ numVars: 4, clauses: [[1, 2, 3, 4]] }).success).toBe(false);
    expect(threeSatProblem.schema.safeParse({ numVars: 2, clauses: [[1, 1]] }).success).toBe(false);
    expect(threeSatProblem.schema.safeParse({ numVars: 2, clauses: [[1, -1]] }).success).toBe(true);
  });
  test('solveSmall の解は verify を通る', () => {
    fc.assert(
      fc.property(arbSat(5, 6, 4), (f) => {
        const a = satProblem.solveSmall?.(f) ?? null;
        if (a) expect(satProblem.verify(f, a)).toBe(true);
      }),
    );
  });
  test('大きすぎる入力は TooLargeError', () => {
    expect(() => satProblem.solveSmall?.({ numVars: 40, clauses: [[1]] })).toThrow(TooLargeError);
  });
});

describe('独立集合・頂点被覆・クリーク', () => {
  test('正方形', () => {
    expect(independentSetProblem.verify({ ...square, k: 2 }, ['a', 'c'])).toBe(true);
    expect(independentSetProblem.verify({ ...square, k: 2 }, ['a', 'b'])).toBe(false);
    expect(independentSetProblem.solveSmall?.({ ...square, k: 3 })).toBeNull();
    expect(vertexCoverProblem.verify({ ...square, k: 2 }, ['b', 'd'])).toBe(true);
    expect(vertexCoverProblem.verify({ ...square, k: 2 }, ['a', 'b'])).toBe(false);
    expect(vertexCoverProblem.solveSmall?.({ ...square, k: 1 })).toBeNull();
    expect(cliqueProblem.solveSmall?.({ ...square, k: 3 })).toBeNull();
    expect(cliqueProblem.verify({ ...k4, k: 4 }, ['a', 'b', 'c', 'd'])).toBe(true);
  });
  test('重複した頂点・存在しない頂点を含む証拠を拒否', () => {
    expect(independentSetProblem.verify({ ...square, k: 2 }, ['a', 'a'])).toBe(false);
    expect(independentSetProblem.verify({ ...square, k: 1 }, ['z'])).toBe(false);
  });
  test('スキーマ：自己ループ・多重辺・k > |V| を拒否', () => {
    expect(independentSetProblem.schema.safeParse({ vertices: ['a'], edges: [['a', 'a']], k: 0 }).success).toBe(false);
    expect(independentSetProblem.schema.safeParse({ vertices: ['a', 'b'], edges: [['a', 'b'], ['b', 'a']], k: 0 }).success).toBe(false);
    expect(independentSetProblem.schema.safeParse({ vertices: ['a'], edges: [], k: 2 }).success).toBe(false);
  });
  test('ソルバーの結果は総当たりと一致する', () => {
    fc.assert(
      fc.property(arbKGraph(0, 9), (g) => {
        let best = 0;
        const n = g.vertices.length;
        for (let mask = 0; mask < 1 << n; mask++) {
          const s = g.vertices.filter((_, i) => (mask >> i) & 1);
          if (independentSetProblem.verify({ ...g, k: 0 }, s)) best = Math.max(best, s.length);
        }
        expect(independentSetProblem.solveSmall?.(g) !== null).toBe(best >= g.k);
      }),
      { numRuns: 200 },
    );
  });
});

describe('3彩色', () => {
  test('K4 は3彩色できない、正方形はできる', () => {
    expect(threeColoringProblem.solveSmall?.(k4)).toBeNull();
    const c = threeColoringProblem.solveSmall?.(square);
    expect(c && threeColoringProblem.verify(square, c)).toBe(true);
    expect(threeColoringProblem.verify(square, { a: 0, b: 0, c: 1, d: 2 })).toBe(false);
    expect(threeColoringProblem.verify(square, { a: 0, b: 1, c: 0, d: 3 })).toBe(false);
  });
  test('ソルバーの解は verify を通る', () => {
    fc.assert(
      fc.property(arbGraph(0, 9, 0.4), (g) => {
        const c = threeColoringProblem.solveSmall?.(g) ?? null;
        if (c) expect(threeColoringProblem.verify(g, c)).toBe(true);
      }),
    );
  });
});

describe('ハミルトン閉路・経路', () => {
  test('正方形にはハミルトン閉路がある', () => {
    expect(hamCycleProblem.verify(square, ['a', 'b', 'c', 'd'])).toBe(true);
    expect(hamCycleProblem.verify(square, ['a', 'c', 'b', 'd'])).toBe(false);
    expect(hamPathProblem.verify(square, ['a', 'b', 'c', 'd'])).toBe(true);
  });
  test('星形グラフには経路も閉路もない', () => {
    const star = { vertices: ['c', 'a', 'b', 'd'], edges: [['c', 'a'], ['c', 'b'], ['c', 'd']] as Edge[] };
    expect(hamCycleProblem.solveSmall?.(star)).toBeNull();
    expect(hamPathProblem.solveSmall?.(star)).toBeNull();
  });
  test('有向：向きを守る必要がある', () => {
    const g = { vertices: ['a', 'b', 'c'], arcs: [['a', 'b'], ['b', 'c'], ['c', 'a']] as Edge[] };
    expect(directedHamCycleProblem.verify(g, ['a', 'b', 'c'])).toBe(true);
    expect(directedHamCycleProblem.verify(g, ['a', 'c', 'b'])).toBe(false);
    expect(directedHamCycleProblem.solveSmall?.({ vertices: ['a', 'b', 'c'], arcs: [['a', 'b'], ['b', 'c'], ['a', 'c']] })).toBeNull();
  });
  test('ソルバーの解は verify を通る', () => {
    fc.assert(
      fc.property(arbGraph(3, 8, 0.5), (g) => {
        const c = hamCycleProblem.solveSmall?.(g) ?? null;
        if (c) expect(hamCycleProblem.verify(g, c)).toBe(true);
        const p = hamPathProblem.solveSmall?.(g) ?? null;
        if (p) expect(hamPathProblem.verify(g, p)).toBe(true);
        if (c) expect(p).not.toBeNull();
      }),
    );
    fc.assert(
      fc.property(arbDigraph(2, 7), (g) => {
        const c = directedHamCycleProblem.solveSmall?.(g) ?? null;
        if (c) expect(directedHamCycleProblem.verify(g, c)).toBe(true);
      }),
    );
  });
});

describe('部分和・ナップサック', () => {
  const s = { items: [3n, 34n, 4n, 12n, 5n, 2n].map((value, i) => ({ id: `a${i}`, value })), target: 9n };
  test('部分和', () => {
    const r = subsetSumProblem.solveSmall?.(s);
    expect(r && subsetSumProblem.verify(s, r)).toBe(true);
    expect(subsetSumProblem.solveSmall?.({ ...s, target: 1n })).toBeNull();
    expect(subsetSumProblem.verify(s, ['a0', 'a0', 'a5'])).toBe(false);
  });
  test('ナップサック', () => {
    const k = {
      items: [
        { id: 'a', weight: 5n, value: 10n },
        { id: 'b', weight: 4n, value: 40n },
        { id: 'c', weight: 6n, value: 30n },
        { id: 'd', weight: 3n, value: 50n },
      ],
      capacity: 10n,
      goal: 90n,
    };
    expect(knapsackProblem.verify(k, ['b', 'd'])).toBe(true);
    expect(knapsackProblem.solveSmall?.(k)).not.toBeNull();
    expect(knapsackProblem.solveSmall?.({ ...k, goal: 91n })).toBeNull();
  });
  test('部分和ソルバーは総当たりと一致する', () => {
    fc.assert(
      fc.property(arbSubsetSum(9, 20), (inst) => {
        const n = inst.items.length;
        let any = false;
        for (let mask = 0; mask < 1 << n && !any; mask++) {
          let sum = 0n;
          inst.items.forEach((it, i) => {
            if ((mask >> i) & 1) sum += it.value;
          });
          any = sum === inst.target;
        }
        expect(subsetSumProblem.solveSmall?.(inst) !== null).toBe(any);
      }),
      { numRuns: 200 },
    );
  });
});

describe('ラテン方陣補完・数独', () => {
  test('埋められる例と埋められない例', () => {
    const ok = { order: 3, cells: [[null, 2, null], [null, null, 1], [3, null, null]] };
    const sol = latinSquareProblem.solveSmall?.(ok);
    expect(sol).toEqual([
      [1, 2, 3],
      [2, 3, 1],
      [3, 1, 2],
    ]);
    // (1,3) には 3 しか入らないが、3 列目にはすでに 3 がある
    expect(latinSquareProblem.solveSmall?.({ order: 3, cells: [[1, 2, null], [null, null, 3], [null, null, null]] })).toBeNull();
  });
  test('verify は書かれた数字を変えた解・重なりのある解を拒否する', () => {
    const inst = { order: 2, cells: [[1, null], [null, null]] };
    expect(latinSquareProblem.verify(inst, [[1, 2], [2, 1]])).toBe(true);
    expect(latinSquareProblem.verify(inst, [[2, 1], [1, 2]])).toBe(false);
    expect(latinSquareProblem.verify(inst, [[1, 2], [1, 2]])).toBe(false);
    expect(latinSquareProblem.verify(inst, [[1, 2]])).toBe(false);
  });
  test('スキーマ：形の違い・範囲外・重なりを拒否', () => {
    expect(latinSquareProblem.schema.safeParse({ order: 2, cells: [[1, null]] }).success).toBe(false);
    expect(latinSquareProblem.schema.safeParse({ order: 2, cells: [[3, null], [null, null]] }).success).toBe(false);
    expect(latinSquareProblem.schema.safeParse({ order: 2, cells: [[1, 1], [null, null]] }).success).toBe(false);
    expect(sudokuProblem.schema.safeParse({ box: 2, cells: [[1, null, null, null], [null, 1, null, null], [null, null, null, null], [null, null, null, null]] }).success).toBe(false);
  });
  test('数独はブロックの制約も見る', () => {
    const empty4 = Array.from({ length: 4 }, () => new Array<number | null>(4).fill(null));
    const latinOnly = [
      [1, 2, 3, 4],
      [2, 3, 4, 1],
      [3, 4, 1, 2],
      [4, 1, 2, 3],
    ];
    expect(latinSquareProblem.verify({ order: 4, cells: empty4 }, latinOnly)).toBe(true);
    expect(sudokuProblem.verify({ box: 2, cells: empty4 }, latinOnly)).toBe(false);
    const sol = sudokuProblem.solveSmall?.({ box: 2, cells: empty4 });
    expect(sol && sudokuProblem.verify({ box: 2, cells: empty4 }, sol)).toBe(true);
  });
  test('solveSmall の解は verify を通る', () => {
    fc.assert(
      fc.property(arbPartialLatin(5), (s) => {
        const a = latinSquareProblem.solveSmall?.(s) ?? null;
        if (a) expect(latinSquareProblem.verify(s, a)).toBe(true);
      }),
    );
  });
});
