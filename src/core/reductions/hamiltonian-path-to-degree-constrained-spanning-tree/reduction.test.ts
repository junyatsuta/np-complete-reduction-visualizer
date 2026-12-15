import { describe, expect, test } from 'vitest';
import { hamPathToDegreeSpanningTree } from '.';
import { hamPathProblem } from '../../problems/hamiltonian-path';
import { degreeSpanningTreeProblem } from '../../problems/degree-constrained-spanning-tree';
import { arbGraph } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(hamPathToDegreeSpanningTree, hamPathProblem, degreeSpanningTreeProblem, arbGraph(1, 7, 0.45), {
  numRuns: 300,
  maxSize: (g) => g.vertices.length + g.edges.length,
});

describe('hamiltonian-path-to-degree-constrained-spanning-tree（手で作った例）', () => {
  test('星形は次数 2 の全域木を持たない', () => {
    const g = { vertices: ['c', 'a', 'b', 'd'], edges: [['c', 'a'], ['c', 'b'], ['c', 'd']] as [string, string][] };
    const { instance } = hamPathToDegreeSpanningTree.reduce(g);
    expect(instance.k).toBe(2);
    expect(degreeSpanningTreeProblem.solveSmall?.(instance)).toBeNull();
    expect(degreeSpanningTreeProblem.solveSmall?.({ ...instance, k: 3 })).not.toBeNull();
  });
  test('頂点1つなら k = 1 で、辺のない木', () => {
    const { instance } = hamPathToDegreeSpanningTree.reduce({ vertices: ['a'], edges: [] });
    expect(instance.k).toBe(1);
    expect(degreeSpanningTreeProblem.verify(instance, [])).toBe(true);
  });
  test('閉路を含む辺の組は木ではない', () => {
    const tri = { vertices: ['a', 'b', 'c'], edges: [['a', 'b'], ['b', 'c'], ['a', 'c']] as [string, string][], k: 2 };
    expect(degreeSpanningTreeProblem.verify(tri, ['a--b', 'b--c', 'a--c'])).toBe(false);
    expect(degreeSpanningTreeProblem.verify(tri, ['a--b', 'b--c'])).toBe(true);
  });
});
