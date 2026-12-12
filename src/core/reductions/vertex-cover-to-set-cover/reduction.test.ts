import { vertexCoverToSetCover } from '.';
import { vertexCoverProblem } from '../../problems/vertex-cover';
import { setCoverProblem } from '../../problems/set-cover';
import { arbKGraph } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(vertexCoverToSetCover, vertexCoverProblem, setCoverProblem, arbKGraph(0, 8), {
  numRuns: 300,
  maxSize: (g) => 3 * g.edges.length + g.vertices.length,
});
