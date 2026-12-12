import { hamPathToLongestPath } from '.';
import { hamPathProblem } from '../../problems/hamiltonian-path';
import { longestPathProblem } from '../../problems/longest-path';
import { arbGraph } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(hamPathToLongestPath, hamPathProblem, longestPathProblem, arbGraph(0, 8, 0.35), {
  numRuns: 250,
  maxSize: (g) => g.vertices.length + g.edges.length,
});
