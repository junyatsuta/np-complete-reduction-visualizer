import { describe, expect, test } from 'vitest';
import { x3cToTrianglePartition } from '.';
import { x3cProblem } from '../../problems/x3c';
import { trianglePartitionProblem } from '../../problems/partition-into-triangles';
import { arbX3c } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(x3cToTrianglePartition, x3cProblem, trianglePartitionProblem, arbX3c(2, 5), {
  numRuns: 300,
  maxSize: (s) => s.universe.length + 27 * s.sets.length,
});

describe('x3c-to-partition-into-triangles（手で作った例）', () => {
  const one = { universe: ['u1', 'u2', 'u3'], sets: [{ id: 'S1', members: ['u1', 'u2', 'u3'] }] };
  test('部品は9頂点・18辺', () => {
    const { instance } = x3cToTrianglePartition.reduce(one);
    expect(instance.vertices).toHaveLength(12);
    expect(instance.edges).toHaveLength(18);
  });
  test('部品だけ（要素がどの集合にも入らない）なら、要素の頂点は三角形に入れない', () => {
    const s = { universe: ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'], sets: [{ id: 'S1', members: ['u1', 'u2', 'u3'] }] };
    expect(trianglePartitionProblem.solveSmall?.(x3cToTrianglePartition.reduce(s).instance)).toBeNull();
  });
  test('重なる2つの集合では覆えない', () => {
    const s = {
      universe: ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'],
      sets: [
        { id: 'S1', members: ['u1', 'u2', 'u3'] },
        { id: 'S2', members: ['u3', 'u4', 'u5'] },
        { id: 'S3', members: ['u2', 'u5', 'u6'] },
      ],
    };
    expect(trianglePartitionProblem.solveSmall?.(x3cToTrianglePartition.reduce(s).instance)).toBeNull();
  });
  test('送った解は三角形への分割になり、逆算すると元の集合に戻る', () => {
    const { instance } = x3cToTrianglePartition.reduce(one);
    const tris = x3cToTrianglePartition.pushCertificate?.(one, instance, ['S1']) as string[][];
    expect(trianglePartitionProblem.verify(instance, tris)).toBe(true);
    expect(x3cToTrianglePartition.liftCertificate(one, instance, tris)).toEqual(['S1']);
  });
});
