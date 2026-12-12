import { describe, expect, test } from 'vitest';
import { subsetSumToPartition } from '.';
import { subsetSumProblem } from '../../problems/subset-sum';
import { partitionProblem } from '../../problems/partition';
import { arbSubsetSum } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(subsetSumToPartition, subsetSumProblem, partitionProblem, arbSubsetSum(8, 30), {
  numRuns: 300,
  maxSize: (s) => s.items.length + 2,
});

describe('subset-sum-to-partition（境界の例）', () => {
  test('目標が合計より大きいと、足す数が 0 以下になるが答えは「いいえ」のまま', () => {
    const s = { items: [{ id: 'a1', value: 2n }], target: 5n };
    const { instance } = subsetSumToPartition.reduce(s);
    expect(instance.items.map((i) => i.value)).toEqual([2n, 6n, -2n]);
    expect(partitionProblem.solveSmall?.(instance)).toBeNull();
  });
});
