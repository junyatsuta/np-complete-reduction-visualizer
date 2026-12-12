import { threeSatToClique } from '.';
import { threeSatProblem } from '../../problems/3sat';
import { cliqueProblem } from '../../problems/clique';
import { arbThreeSat } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(threeSatToClique, threeSatProblem, cliqueProblem, arbThreeSat(4, 5), {
  numRuns: 300,
  maxSize: (f) => 3 * f.clauses.length + (9 * f.clauses.length ** 2) / 2,
});
