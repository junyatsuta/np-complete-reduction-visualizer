import { subsetSumToJobSequencing } from '.';
import { subsetSumProblem } from '../../problems/subset-sum';
import { jobSequencingProblem } from '../../problems/job-sequencing';
import { arbSubsetSum } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(subsetSumToJobSequencing, subsetSumProblem, jobSequencingProblem, arbSubsetSum(8, 30), {
  numRuns: 300,
  maxSize: (s) => s.items.length,
});
