import { directedToUndirectedHamCycle } from '.';
import { directedHamCycleProblem } from '../../problems/directed-hamiltonian-cycle';
import { hamCycleProblem } from '../../problems/hamiltonian-cycle';
import { arbDigraph } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(directedToUndirectedHamCycle, directedHamCycleProblem, hamCycleProblem, arbDigraph(2, 6), {
  numRuns: 300,
  maxSize: (g) => 3 * g.vertices.length + 2 * g.vertices.length + g.arcs.length,
  inputLayout: (g) => ({
    type: 'positions',
    positions: Object.fromEntries(g.vertices.map((v, i) => [v, { x: i, y: 0 }])),
  }),
});
