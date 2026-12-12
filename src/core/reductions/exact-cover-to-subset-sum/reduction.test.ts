import { describe, expect, test } from 'vitest';
import { exactCoverToSubsetSum } from '.';
import { exactCoverProblem } from '../../problems/exact-cover';
import { subsetSumProblem } from '../../problems/subset-sum';
import { arbExactCover } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(exactCoverToSubsetSum, exactCoverProblem, subsetSumProblem, arbExactCover(6, 7), {
  numRuns: 300,
  maxSize: (ec) => ec.sets.length,
});

describe('exact-cover-to-subset-sum（手で作った例）', () => {
  test('集合が2つなら 3 進数。全部の桁が 1 の目標', () => {
    const ec = { universe: ['1', '2', '3'], sets: [{ id: 'A', members: ['1', '3'] }, { id: 'B', members: ['2'] }] };
    const { instance } = exactCoverToSubsetSum.reduce(ec);
    expect(instance.items.map((i) => i.value)).toEqual([1n + 9n, 3n]);
    expect(instance.target).toBe(13n);
  });
});
