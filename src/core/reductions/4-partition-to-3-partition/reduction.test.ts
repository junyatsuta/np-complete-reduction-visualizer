import { describe, expect, test } from 'vitest';
import { fourPartitionTo3Partition as red } from '.';
import { fourPartitionProblem } from '../../problems/4-partition';
import { threePartitionProblem } from '../../problems/3-partition';
import { arbPartition } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(red, fourPartitionProblem, threePartitionProblem, arbPartition(4, 2, 20, 60), {
  numRuns: 120,
  maxSize: (a) => {
    const m = a.items.length / 4;
    return 24 * m * m - 3 * m;
  },
});

describe('4分割 → 3分割 の例', () => {
  test('数の個数は 24m² − 3m、目標は 64B + 4', () => {
    const a = { items: [5, 5, 5, 5].map((v, i) => ({ id: `a${i + 1}`, value: BigInt(v) })), target: 20n };
    const b = red.reduce(a).instance;
    expect(b.items.length).toBe(21);
    expect(b.target).toBe(64n * 20n + 4n);
  });
});
