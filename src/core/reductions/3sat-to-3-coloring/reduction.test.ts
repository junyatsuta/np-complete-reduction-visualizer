import { threeSatToThreeColoring } from '.';
import { threeSatProblem } from '../../problems/3sat';
import { threeColoringProblem } from '../../problems/3-coloring';
import { arbThreeSat } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(threeSatToThreeColoring, threeSatProblem, threeColoringProblem, arbThreeSat(3, 4), {
  numRuns: 200,
  maxSize: (f) => 3 + 2 * f.numVars + 6 * f.clauses.length + (3 + 3 * f.numVars + 12 * f.clauses.length),
});
