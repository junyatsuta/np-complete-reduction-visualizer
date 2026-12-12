import { describe, expect, test } from 'vitest';
import { exactCoverTo3dm } from '.';
import { exactCoverProblem } from '../../problems/exact-cover';
import { threeDmProblem } from '../../problems/3dm';
import { arbExactCover } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(exactCoverTo3dm, exactCoverProblem, threeDmProblem, arbExactCover(3, 3), {
  numRuns: 300,
  maxSize: (ec) => {
    const q = ec.sets.reduce((n, s) => n + s.members.length, 0);
    return Math.max(4, 4 * q + (q - ec.universe.length) * q);
  },
});

describe('exact-cover-to-3dm（手で作った例）', () => {
  test('要素1つの集合（論文は大きさ 2 以上を仮定）があっても正しい', () => {
    const ec = { universe: ['1', '2'], sets: [{ id: 'A', members: ['1'] }, { id: 'B', members: ['2'] }, { id: 'C', members: ['1', '2'] }] };
    const { instance } = exactCoverTo3dm.reduce(ec);
    const m = threeDmProblem.solveSmall?.(instance);
    expect(m).not.toBeNull();
    expect(exactCoverProblem.verify(ec, exactCoverTo3dm.liftCertificate(ec, instance, m as string[]))).toBe(true);
  });
  test('どの集合にも入らない要素があれば「いいえ」', () => {
    const { instance } = exactCoverTo3dm.reduce({ universe: ['1', '2'], sets: [{ id: 'A', members: ['1'] }] });
    expect(threeDmProblem.solveSmall?.(instance)).toBeNull();
  });
});
