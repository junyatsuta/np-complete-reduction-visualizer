import { vertexCoverToFeedbackVertexSet } from '.';
import { vertexCoverProblem } from '../../problems/vertex-cover';
import { feedbackVertexSetProblem } from '../../problems/feedback-vertex-set';
import { arbKGraph } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(vertexCoverToFeedbackVertexSet, vertexCoverProblem, feedbackVertexSetProblem, arbKGraph(0, 8), {
  numRuns: 300,
  maxSize: (g) => g.vertices.length + 2 * g.edges.length,
});
