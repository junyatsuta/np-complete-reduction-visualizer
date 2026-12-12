import { partitionToScheduling } from '.';
import { partitionProblem } from '../../problems/partition';
import { schedulingProblem } from '../../problems/multiprocessor-scheduling';
import { arbPartitionNumbers } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(partitionToScheduling, partitionProblem, schedulingProblem, arbPartitionNumbers(7, 20, true), {
  numRuns: 300,
  maxSize: (s) => s.items.length,
});
