import { describe, expect, test } from 'vitest';
import { exactCoverToSteinerTree, ROOT, elemNode, setNode } from '.';
import { exactCoverProblem } from '../../problems/exact-cover';
import { steinerTreeProblem } from '../../problems/steiner-tree';
import { arbExactCover } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';
import { edgeId } from '../../shared/graph';

describeReduction(exactCoverToSteinerTree, exactCoverProblem, steinerTreeProblem, arbExactCover(5, 6), {
  numRuns: 300,
  maxSize: (ec) => 1 + 2 * ec.sets.length + ec.universe.length + ec.sets.reduce((n, s) => n + s.members.length, 0),
});

describe('exact-cover-to-steiner-tree（論文の重みの反例）', () => {
  const ec = { universe: ['1', '2', '3'], sets: [{ id: 'A', members: ['1', '2'] }, { id: 'B', members: ['2', '3'] }] };
  test('完全被覆はない', () => {
    expect(exactCoverProblem.solveSmall?.(ec)).toBeNull();
  });
  test('論文どおりの重み（要素への辺 0、k = t）だと重み 2 の木ができてしまう', () => {
    const { instance } = exactCoverToSteinerTree.reduce(ec);
    const karp = {
      ...instance,
      weights: Object.fromEntries(Object.entries(instance.weights).map(([e, w]) => [e, e.startsWith(`${ROOT}--`) ? w : 0])),
      k: 3,
    };
    const tree = [edgeId(ROOT, setNode('B')), edgeId(setNode('B'), elemNode('2')), edgeId(setNode('B'), elemNode('3')), edgeId(setNode('A'), elemNode('2')), edgeId(setNode('A'), elemNode('1'))];
    expect(steinerTreeProblem.verify(karp, tree)).toBe(true);
    // 重みを直した版では「いいえ」
    expect(steinerTreeProblem.solveSmall?.(instance)).toBeNull();
  });
});
