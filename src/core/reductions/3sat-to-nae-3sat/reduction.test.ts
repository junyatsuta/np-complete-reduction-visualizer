import { threeSatToNae3Sat } from '.';
import { threeSatProblem } from '../../problems/3sat';
import { nae3SatProblem } from '../../problems/nae-3sat';
import { arbThreeSat } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(threeSatToNae3Sat, threeSatProblem, nae3SatProblem, arbThreeSat(4, 5), {
  numRuns: 300,
  maxSize: (f) => f.numVars + 1 + f.clauses.length + 2 * f.clauses.length * 3,
});
