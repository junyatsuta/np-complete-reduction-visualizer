import { describe, expect, test } from 'vitest';
import { vertexCoverToDominatingSet } from '.';
import { vertexCoverProblem } from '../../problems/vertex-cover';
import { dominatingSetProblem } from '../../problems/dominating-set';
import { arbKGraph } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(vertexCoverToDominatingSet, vertexCoverProblem, dominatingSetProblem, arbKGraph(0, 7, 0.35), {
  numRuns: 250,
  maxSize: (g) => g.vertices.length + 4 * g.edges.length,
});

describe('vertex-cover-to-dominating-set（手で作った例）', () => {
  test('辺のない頂点は k に足す', () => {
    const g = { vertices: ['a', 'b', 'c'], edges: [['a', 'b']] as [string, string][], k: 1 };
    const { instance } = vertexCoverToDominatingSet.reduce(g);
    expect(instance.k).toBe(2);
    expect(dominatingSetProblem.solveSmall?.(instance)).not.toBeNull();
  });
});
