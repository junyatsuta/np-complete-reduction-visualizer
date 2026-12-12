import { expect, test } from 'vitest';
import { hamCycleToHamPath } from '.';
import { hamCycleProblem } from '../../problems/hamiltonian-cycle';
import { hamPathProblem } from '../../problems/hamiltonian-path';
import { arbGraph } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(hamCycleToHamPath, hamCycleProblem, hamPathProblem, arbGraph(3, 7, 0.55), {
  numRuns: 300,
  maxSize: (g) => g.vertices.length + 3 + 2 * g.edges.length + 2,
  inputLayout: (g) => ({
    type: 'positions',
    positions: Object.fromEntries(g.vertices.map((v, i) => [v, { x: i, y: 0 }])),
  }),
});

test('新しい頂点IDは既存のIDと重ならない', () => {
  const g = { vertices: ['hp:copy', 'hp:s', 'a'], edges: [['hp:copy', 'hp:s'], ['hp:s', 'a'], ['a', 'hp:copy']] as [string, string][] };
  const { instance } = hamCycleToHamPath.reduce(g);
  expect(new Set(instance.vertices).size).toBe(6);
  expect(hamPathProblem.schema.safeParse(instance).success).toBe(true);
});
