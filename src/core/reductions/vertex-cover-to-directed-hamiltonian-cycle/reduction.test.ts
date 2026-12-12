import { describe, expect, test } from 'vitest';
import { vertexCoverToDirectedHamCycle } from '.';
import { vertexCoverProblem } from '../../problems/vertex-cover';
import { directedHamCycleProblem } from '../../problems/directed-hamiltonian-cycle';
import { arbKGraph } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(vertexCoverToDirectedHamCycle, vertexCoverProblem, directedHamCycleProblem, // 総当たりで閉路を探せる大きさ（帰着のページの入力の上限と同じく、辺 6 本まで）
  arbKGraph(0, 5, 0.4).filter((g) => g.edges.length <= 6),
  {
  numRuns: 150,
  maxSize: (g) => 4 + g.k + 12 * g.edges.length + 2 * g.k * g.vertices.length,
  timeout: 30_000,
});

describe('vertex-cover-to-directed-hamiltonian-cycle（境界の例）', () => {
  const path = { vertices: ['a', 'b', 'c'], edges: [['a', 'b'], ['b', 'c']] as [string, string][] };
  test('ℓ が辺に接する頂点の数より大きければ、その数に下げる', () => {
    const g = { ...path, vertices: [...path.vertices, 'd'], k: 4 };
    const { instance } = vertexCoverToDirectedHamCycle.reduce(g);
    expect(instance.vertices.filter((v) => /^a\d+$/.test(v))).toHaveLength(3);
    expect(directedHamCycleProblem.solveSmall?.(instance)).not.toBeNull();
  });
  test('ℓ = 0 で辺があれば閉路はない', () => {
    const { instance } = vertexCoverToDirectedHamCycle.reduce({ ...path, k: 0 });
    expect(directedHamCycleProblem.solveSmall?.(instance)).toBeNull();
  });
  test('辺がなければ「はい」の2頂点の閉路', () => {
    const { instance } = vertexCoverToDirectedHamCycle.reduce({ vertices: ['a'], edges: [], k: 0 });
    expect(directedHamCycleProblem.verify(instance, ['a1', 'a2'])).toBe(true);
  });
  test('道 a–b–c は b 1つで覆える（ℓ = 1）', () => {
    const { instance } = vertexCoverToDirectedHamCycle.reduce({ ...path, k: 1 });
    const tour = directedHamCycleProblem.solveSmall?.(instance);
    expect(tour).not.toBeNull();
    expect(vertexCoverToDirectedHamCycle.liftCertificate({ ...path, k: 1 }, instance, tour as string[])).toEqual(['b']);
  });
});
