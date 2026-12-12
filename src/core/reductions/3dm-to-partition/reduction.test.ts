import { describe, expect, test } from 'vitest';
import { threeDmToPartition, zoneBits } from '.';
import { threeDmProblem } from '../../problems/3dm';
import { partitionProblem } from '../../problems/partition';
import { arbThreeDm } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(threeDmToPartition, threeDmProblem, partitionProblem, arbThreeDm(3, 4), {
  numRuns: 200,
  maxSize: (s) => s.triples.length + 2,
});

describe('3dm-to-partition（区画の幅）', () => {
  test('2^p > 三つ組の数', () => {
    expect(zoneBits(0)).toBe(1);
    expect(zoneBits(1)).toBe(1);
    expect(zoneBits(2)).toBe(2);
    expect(zoneBits(7)).toBe(3);
    expect(zoneBits(8)).toBe(4);
  });
});
