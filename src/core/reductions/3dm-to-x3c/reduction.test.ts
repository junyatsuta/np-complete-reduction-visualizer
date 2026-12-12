import { threeDmToX3c } from '.';
import { threeDmProblem } from '../../problems/3dm';
import { x3cProblem } from '../../problems/x3c';
import { arbThreeDm } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(threeDmToX3c, threeDmProblem, x3cProblem, arbThreeDm(3, 4), {
  numRuns: 250,
  maxSize: (s) => 3 * s.q + 4 * s.triples.length,
});
