import { describe, expect, test } from 'vitest';
import { partitionToMaxCut } from '.';
import { partitionProblem } from '../../problems/partition';
import { maxCutProblem } from '../../problems/max-cut';
import { arbPartitionNumbers } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(partitionToMaxCut, partitionProblem, maxCutProblem, arbPartitionNumbers(7, 20, true), {
  numRuns: 300,
  maxSize: (p) => p.items.length + (p.items.length * (p.items.length - 1)) / 2,
});

describe('partition-to-max-cut（手で作った例）', () => {
  test('W = ⌈(Σc)²/4⌉（Σc² ではない）', () => {
    const { instance } = partitionToMaxCut.reduce({ items: [1n, 2n, 3n].map((v, i) => ({ id: `a${i}`, value: v })) });
    expect(instance.k).toBe(9n);
  });
});
