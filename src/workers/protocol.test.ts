import { expect, test } from 'vitest';
import { runReduction, solveStages } from './protocol';
import { graphFromPairs } from '@/lib/inputs';

test('1つの帰着を実行し、変換元と変換先の2段を返す', () => {
  const stages = runReduction('3sat-to-clique', { numVars: 3, clauses: [[1, -2, 3], [-1, 2], [2, -3]] });
  expect(stages.map((s) => s.problem)).toEqual(['3sat', 'clique']);
  expect(stages[1].trace.length).toBeGreaterThan(0);
});

test('グラフの入力には円形の配置が付く', () => {
  const stages = runReduction('hamiltonian-cycle-to-hamiltonian-path', graphFromPairs(3, [[1, 2], [2, 3], [1, 3]]));
  expect(stages[0].layout?.type).toBe('positions');
  expect(stages[1].layout?.type).toBe('positions');
});

test('上限を超える入力・存在しない帰着は拒否する', () => {
  expect(() => runReduction('sat-to-3sat', { numVars: 7, clauses: [[1]] })).toThrow();
  expect(() => runReduction('3sat-to-clique', { numVars: 2, clauses: [[1, 2, -1, -2]] })).toThrow();
  expect(() => runReduction('nope', { numVars: 1, clauses: [[1]] })).toThrow();
});

test('solveStages', () => {
  const stages = runReduction('directed-hamiltonian-cycle-to-hamiltonian-cycle', {
    vertices: ['v1', 'v2', 'v3'],
    arcs: [
      ['v1', 'v2'],
      ['v2', 'v3'],
      ['v3', 'v1'],
    ],
  });
  const sol = solveStages(stages);
  expect(sol.satisfiable).toBe(true);
  expect(sol.verified?.every(Boolean)).toBe(true);
});
