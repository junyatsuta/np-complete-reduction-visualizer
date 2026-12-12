import { vertexCoverToClique } from '.';
import { vertexCoverProblem } from '../../problems/vertex-cover';
import { cliqueProblem } from '../../problems/clique';
import { arbKGraph } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(vertexCoverToClique, vertexCoverProblem, cliqueProblem, arbKGraph(0, 8), {
  numRuns: 300,
  maxSize: (g) => g.vertices.length + (g.vertices.length * (g.vertices.length - 1)) / 2,
});
