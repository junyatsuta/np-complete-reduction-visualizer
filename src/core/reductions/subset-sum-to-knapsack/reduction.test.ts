import { subsetSumToKnapsack } from '.';
import { subsetSumProblem } from '../../problems/subset-sum';
import { knapsackProblem } from '../../problems/knapsack';
import { arbSubsetSum } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(subsetSumToKnapsack, subsetSumProblem, knapsackProblem, arbSubsetSum(10, 40), {
  numRuns: 300,
  maxSize: (s) => s.items.length,
});
