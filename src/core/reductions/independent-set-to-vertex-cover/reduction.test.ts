import { independentSetToVertexCover } from '.';
import { independentSetProblem } from '../../problems/independent-set';
import { vertexCoverProblem } from '../../problems/vertex-cover';
import { arbKGraph } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(independentSetToVertexCover, independentSetProblem, vertexCoverProblem, arbKGraph(0, 8), {
  numRuns: 300,
  maxSize: (g) => g.vertices.length + g.edges.length,
});
