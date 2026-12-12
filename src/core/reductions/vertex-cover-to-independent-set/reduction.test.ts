import { vertexCoverToIndependentSet } from '.';
import { vertexCoverProblem } from '../../problems/vertex-cover';
import { independentSetProblem } from '../../problems/independent-set';
import { arbKGraph } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(vertexCoverToIndependentSet, vertexCoverProblem, independentSetProblem, arbKGraph(0, 8), {
  numRuns: 300,
  maxSize: (g) => g.vertices.length + (g.vertices.length * (g.vertices.length - 1)) / 2,
});
