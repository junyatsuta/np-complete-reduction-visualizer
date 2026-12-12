import { describe, expect, test } from 'vitest';
import { cliqueToSetPacking } from '.';
import { cliqueProblem } from '../../problems/clique';
import { setPackingProblem } from '../../problems/set-packing';
import { arbKGraph } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(cliqueToSetPacking, cliqueProblem, setPackingProblem, arbKGraph(1, 7), {
  numRuns: 200,
  maxSize: (g) => (3 * g.vertices.length * (g.vertices.length - 1)) / 2 + g.vertices.length,
});

describe('clique-to-set-packing（手で作った例）', () => {
  test('完全グラフではどの集合も空（どれも交わらない）', () => {
    const g = { vertices: ['a', 'b', 'c'], edges: [['a', 'b'], ['a', 'c'], ['b', 'c']] as [string, string][], k: 3 };
    const { instance } = cliqueToSetPacking.reduce(g);
    expect(instance.universe).toEqual([]);
    expect(instance.sets.every((s) => s.members.length === 0)).toBe(true);
    expect(setPackingProblem.solveSmall?.(instance)).not.toBeNull();
  });
  test('S_i と S_j が交わる ⇔ i と j が隣り合わない', () => {
    const g = { vertices: ['a', 'b', 'c'], edges: [['a', 'b']] as [string, string][], k: 2 };
    const { instance } = cliqueToSetPacking.reduce(g);
    const set = (id: string) => new Set(instance.sets.find((s) => s.id === id)?.members);
    const meet = (x: string, y: string) => [...set(x)].some((m) => set(y).has(m));
    expect(meet('a', 'b')).toBe(false);
    expect(meet('a', 'c')).toBe(true);
    expect(meet('b', 'c')).toBe(true);
  });
});
