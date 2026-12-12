import { describe, expect, test } from 'vitest';
import { cliqueToSubgraphIsomorphism } from '.';
import { cliqueProblem } from '../../problems/clique';
import { subgraphIsoProblem } from '../../problems/subgraph-isomorphism';
import { arbKGraph } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(cliqueToSubgraphIsomorphism, cliqueProblem, subgraphIsoProblem, arbKGraph(0, 8), {
  numRuns: 300,
  maxSize: (g) => 2 * g.vertices.length + g.edges.length + (g.k * (g.k - 1)) / 2,
});

describe('クリーク → 部分グラフ同型：境界例', () => {
  test('k = 0 なら H は空で、いつでも解あり', () => {
    const b = cliqueToSubgraphIsomorphism.reduce({ vertices: ['a'], edges: [], k: 0 }).instance;
    expect(b.pattern).toEqual([]);
    expect(subgraphIsoProblem.solveSmall?.(b)).toEqual({});
  });

  test('G の頂点名が H1 と重なっても、H の頂点は別の名前になる', () => {
    const b = cliqueToSubgraphIsomorphism.reduce({ vertices: ['H1', 'H2'], edges: [['H1', 'H2']], k: 2 }).instance;
    expect(subgraphIsoProblem.schema.safeParse(b).success).toBe(true);
    expect(b.pattern).toEqual(["H'1", "H'2"]);
  });

  test('三角形のないグラフでは k = 3 で解なし', () => {
    const c4 = { vertices: ['a', 'b', 'c', 'd'], edges: [['a', 'b'], ['b', 'c'], ['c', 'd'], ['a', 'd']] as [string, string][], k: 3 };
    expect(subgraphIsoProblem.solveSmall?.(cliqueToSubgraphIsomorphism.reduce(c4).instance)).toBeNull();
  });
});
