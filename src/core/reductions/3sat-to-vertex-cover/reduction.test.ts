import { describe, expect, test } from 'vitest';
import { threeSatToVertexCover } from '.';
import { threeSatProblem } from '../../problems/3sat';
import { vertexCoverProblem } from '../../problems/vertex-cover';
import { arbThreeSat } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(threeSatToVertexCover, threeSatProblem, vertexCoverProblem, arbThreeSat(3, 4), {
  numRuns: 200,
  maxSize: (f) => 2 * f.numVars + 3 * f.clauses.length + f.numVars + 6 * f.clauses.length,
});

describe('3sat-to-vertex-cover（手で作った例）', () => {
  test('節が x1 だけ、¬x1 だけの矛盾した論理式は k 以下で覆えない', () => {
    const f = { numVars: 1, clauses: [[1], [-1]] };
    const { instance } = threeSatToVertexCover.reduce(f);
    expect(instance.k).toBe(1);
    expect(vertexCoverProblem.solveSmall?.(instance)).toBeNull();
  });
  test('3リテラルの節1つなら k = n + 2', () => {
    const f = { numVars: 3, clauses: [[1, -2, 3]] };
    const { instance } = threeSatToVertexCover.reduce(f);
    expect(instance.k).toBe(5);
    expect(instance.vertices).toHaveLength(9);
    expect(instance.edges).toHaveLength(3 + 3 + 3);
  });
});
