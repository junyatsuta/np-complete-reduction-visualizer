import { partitionToBinPacking } from '.';
import { partitionProblem } from '../../problems/partition';
import { binPackingProblem } from '../../problems/bin-packing';
import { arbPartitionNumbers } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(partitionToBinPacking, partitionProblem, binPackingProblem, arbPartitionNumbers(7, 20, true), {
  numRuns: 300,
  maxSize: (s) => s.items.length,
});
