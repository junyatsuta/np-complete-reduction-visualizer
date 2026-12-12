import { cliqueToVertexCover } from '.';
import { cliqueProblem } from '../../problems/clique';
import { vertexCoverProblem } from '../../problems/vertex-cover';
import { arbKGraph } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(cliqueToVertexCover, cliqueProblem, vertexCoverProblem, arbKGraph(0, 8), {
  numRuns: 300,
  maxSize: (g) => g.vertices.length + (g.vertices.length * (g.vertices.length - 1)) / 2,
});
