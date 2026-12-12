import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import type { DirectedHamPathInstance } from '../../problems/directed-hamiltonian-path';
import { directedToUndirectedHamPath } from '.';
import { directedHamPathProblem } from '../../problems/directed-hamiltonian-path';
import { hamPathProblem } from '../../problems/hamiltonian-path';
import { arbDigraph } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(directedToUndirectedHamPath, directedHamPathProblem, hamPathProblem, arbDigraph(1, 5, 0.4), {
  numRuns: 250,
  maxSize: (g) => 3 * g.vertices.length + 2 * g.vertices.length + g.arcs.length,
});


/** 変換後のグラフのハミルトン経路をすべて挙げ、どれからも元の有向ハミルトン経路を逆算できるか */
function everyPathLifts(g: DirectedHamPathInstance): boolean {
  const b = directedToUndirectedHamPath.reduce(g).instance;
  const adj = new Map<string, string[]>(b.vertices.map((v) => [v, []]));
  for (const [u, v] of b.edges) {
    adj.get(u)?.push(v);
    adj.get(v)?.push(u);
  }
  let ok = true;
  const path: string[] = [];
  const seen = new Set<string>();
  const dfs = (v: string) => {
    path.push(v);
    seen.add(v);
    if (path.length === b.vertices.length) {
      if (!directedHamPathProblem.verify(g, directedToUndirectedHamPath.liftCertificate(g, b, [...path]))) ok = false;
    } else for (const w of adj.get(v) ?? []) if (!seen.has(w)) dfs(w);
    path.pop();
    seen.delete(v);
  };
  for (const v of b.vertices) dfs(v);
  return ok;
}

describe('逆算', () => {
  test('経路の端が「真ん中」の頂点で、途中で向きが逆になる経路も逆算できる', () => {
    // 無向の経路 v0/mid v0/in v1/out v1/mid v1/in v0/out v3/in … は、縮めるだけでは有向の経路にならない
    const g: DirectedHamPathInstance = {
      vertices: ['v0', 'v1', 'v2', 'v3'],
      arcs: [
        ['v0', 'v1'],
        ['v0', 'v2'],
        ['v0', 'v3'],
        ['v1', 'v0'],
        ['v2', 'v0'],
        ['v3', 'v0'],
        ['v3', 'v1'],
        ['v3', 'v2'],
      ],
    };
    expect(everyPathLifts(g)).toBe(true);
  });

  test('小さなグラフでは、変換後のどのハミルトン経路からも逆算できる', () => {
    fc.assert(
      fc.property(arbDigraph(1, 4, 0.6), (g) => {
        expect(everyPathLifts(g)).toBe(true);
      }),
      { numRuns: 200, seed: 1 },
    );
  });
});
