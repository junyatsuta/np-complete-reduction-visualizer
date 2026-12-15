import { describe, expect, test } from 'vitest';
import { vertexCoverToHamCycle } from '.';
import { vertexCoverProblem } from '../../problems/vertex-cover';
import { hamCycleProblem } from '../../problems/hamiltonian-cycle';
import { arbKGraph } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(
  vertexCoverToHamCycle,
  vertexCoverProblem,
  hamCycleProblem,
  // 総当たりで閉路を探せる大きさ（帰着のページの入力の上限と同じく、辺 5 本まで）
  arbKGraph(0, 5, 0.4).filter((g) => g.edges.length <= 5),
  {
    numRuns: 150,
    maxSize: (g) => 6 + g.k + 30 * g.edges.length + 2 * g.k * g.vertices.length,
    timeout: 60_000,
  },
);

describe('vertex-cover-to-hamiltonian-cycle（境界の例）', () => {
  const path = { vertices: ['a', 'b', 'c'], edges: [['a', 'b'], ['b', 'c']] as [string, string][] };
  test('部品は12頂点・14辺', () => {
    const { instance } = vertexCoverToHamCycle.reduce({ vertices: ['a', 'b'], edges: [['a', 'b']], k: 1 });
    expect(instance.vertices).toHaveLength(13);
    expect(instance.edges).toHaveLength(14 + 4);
  });
  test('K が辺に接する頂点の数より大きければ、その数に下げる', () => {
    const g = { ...path, vertices: [...path.vertices, 'd'], k: 4 };
    const { instance } = vertexCoverToHamCycle.reduce(g);
    expect(instance.vertices.filter((v) => /^a\d+$/.test(v))).toHaveLength(3);
    expect(hamCycleProblem.solveSmall?.(instance)).not.toBeNull();
  });
  test('K = 0 で辺があれば閉路はない', () => {
    const { instance } = vertexCoverToHamCycle.reduce({ ...path, k: 0 });
    expect(hamCycleProblem.solveSmall?.(instance)).toBeNull();
  });
  test('三角形は K = 1 では覆えない', () => {
    const tri = { vertices: ['a', 'b', 'c'], edges: [['a', 'b'], ['b', 'c'], ['a', 'c']] as [string, string][], k: 1 };
    expect(hamCycleProblem.solveSmall?.(vertexCoverToHamCycle.reduce(tri).instance)).toBeNull();
  });
  test('道 a–b–c は b 1つで覆える（K = 1）', () => {
    const { instance } = vertexCoverToHamCycle.reduce({ ...path, k: 1 });
    const tour = hamCycleProblem.solveSmall?.(instance);
    expect(tour).not.toBeNull();
    expect(vertexCoverToHamCycle.liftCertificate({ ...path, k: 1 }, instance, tour as string[])).toEqual(['b']);
  });
});
