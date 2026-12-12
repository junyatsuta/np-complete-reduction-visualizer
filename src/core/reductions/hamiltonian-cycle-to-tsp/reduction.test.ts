import { hamCycleToTsp } from '.';
import { hamCycleProblem } from '../../problems/hamiltonian-cycle';
import { tspProblem } from '../../problems/tsp';
import { arbGraph } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(hamCycleToTsp, hamCycleProblem, tspProblem, arbGraph(3, 7), {
  numRuns: 200,
  maxSize: (g) => g.vertices.length + (g.vertices.length * (g.vertices.length - 1)) / 2,
});
