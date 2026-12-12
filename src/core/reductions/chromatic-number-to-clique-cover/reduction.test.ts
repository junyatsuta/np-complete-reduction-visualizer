import { chromaticNumberToCliqueCover } from '.';
import { chromaticNumberProblem } from '../../problems/chromatic-number';
import { cliqueCoverProblem } from '../../problems/clique-cover';
import { arbKColorGraph } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(chromaticNumberToCliqueCover, chromaticNumberProblem, cliqueCoverProblem, arbKColorGraph(0, 8, 4), {
  numRuns: 300,
  maxSize: (g) => g.vertices.length + (g.vertices.length * (g.vertices.length - 1)) / 2,
});
