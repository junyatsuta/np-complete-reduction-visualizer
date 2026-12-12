import { independentSetToClique } from '.';
import { independentSetProblem } from '../../problems/independent-set';
import { cliqueProblem } from '../../problems/clique';
import { arbKGraph } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(independentSetToClique, independentSetProblem, cliqueProblem, arbKGraph(0, 8), {
  numRuns: 300,
  maxSize: (g) => g.vertices.length + (g.vertices.length * (g.vertices.length - 1)) / 2,
});
