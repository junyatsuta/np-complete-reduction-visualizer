import { threeSatToDirectedHamPath } from '.';
import { threeSatProblem } from '../../problems/3sat';
import { directedHamPathProblem } from '../../problems/directed-hamiltonian-path';
import { arbThreeSat } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(threeSatToDirectedHamPath, threeSatProblem, directedHamPathProblem, arbThreeSat(3, 3), {
  numRuns: 150,
  maxSize: (f) => {
    const n = f.numVars;
    const m = f.clauses.length;
    const vertices = n * (3 * m + 2) + 1 + m;
    const arcs = n * (4 + 2 * 3 * m) + 6 * m;
    return vertices + arcs;
  },
});
