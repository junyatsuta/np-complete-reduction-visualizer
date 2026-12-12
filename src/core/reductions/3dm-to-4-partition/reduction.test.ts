import { describe, expect, test } from 'vitest';
import { threeDmTo4Partition as red } from '.';
import { threeDmProblem } from '../../problems/3dm';
import { fourPartitionProblem } from '../../problems/4-partition';
import { arbThreeDm } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(red, threeDmProblem, fourPartitionProblem, arbThreeDm(3, 5), {
  numRuns: 200,
  maxSize: (s) => Math.max(8, 4 * s.triples.length),
});

describe('3次元マッチング → 4分割 の例', () => {
  test('完全マッチングがあれば解がある', () => {
    const s = { q: 2, triples: [[1, 1, 1], [2, 2, 2], [1, 2, 1]] as [number, number, number][] };
    const b = red.reduce(s).instance;
    expect(b.items.length).toBe(12);
    expect(b.target).toBe(40n * 64n ** 4n + 15n);
    expect(fourPartitionProblem.solveSmall?.(b)).not.toBeNull();
  });
  test('使われない要素があれば、解のない4分割を出す', () => {
    const b = red.reduce({ q: 2, triples: [[1, 1, 1]] }).instance;
    expect(fourPartitionProblem.schema.safeParse(b).success).toBe(true);
    expect(fourPartitionProblem.solveSmall?.(b)).toBeNull();
  });
});
