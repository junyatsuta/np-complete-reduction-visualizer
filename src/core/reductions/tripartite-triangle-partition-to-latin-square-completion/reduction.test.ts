import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { STUCK_SQUARE, latinFramework, matchCovering, tripartiteTrianglePartitionToLatinSquare as red } from '.';
import { tripartiteTrianglePartitionProblem as ttp, isUniform, type TripartiteGraph } from '../../problems/tripartite-triangle-partition';
import { latinSquareProblem } from '../../problems/latin-square-completion';
import { givensConsistent } from '../../shared/grid';
import { arbTripartite, latinDefect } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(red, ttp, latinSquareProblem, arbTripartite(9), {
  numRuns: 150,
  maxSize: (g) => (2 * g.vertices.length) ** 2 || 4,
});

/** 辺の集合を、向きと順序によらない形にする */
const edgeSet = (g: TripartiteGraph): string[] => g.edges.map(([u, v]) => [u, v].sort().join('-')).sort();

describe('Colbourn の Latin framework', () => {
  test('均一なグラフから作った方陣は、正しい部分ラテン方陣で、その「欠け」が元のグラフになる', () => {
    fc.assert(
      fc.property(arbTripartite(9), (g) => {
        fc.pre(isUniform(g) && g.edges.length > 0);
        const cells = latinFramework(g);
        expect(cells.length).toBe(2 * g.vertices.length);
        expect(givensConsistent(cells)).toBe(true);
        // 欠けのグラフの頂点名（r/c/e と番号）を、元のグラフの頂点に読み替えて比べる
        const rows = g.vertices.filter((v) => g.part[v] === 0);
        const cols = g.vertices.filter((v) => g.part[v] === 1);
        const syms = g.vertices.filter((v) => g.part[v] === 2);
        const name = (x: string): string => {
          const i = Number(x.slice(1)) - 1;
          return (x[0] === 'r' ? rows : x[0] === 'c' ? cols : syms)[i] ?? `extra:${x}`;
        };
        const d = latinDefect({ order: cells.length, cells });
        const renamed = { ...d, edges: d.edges.map(([u, v]) => [name(u), name(v)] as [string, string]) };
        expect(edgeSet(renamed)).toEqual(edgeSet(g));
      }),
      { numRuns: 150 },
    );
  });

  test('均一でないグラフからは、埋められない 2×2 を出す', () => {
    const g: TripartiteGraph = { vertices: ['a', 'b', 'c'], edges: [['a', 'b'], ['b', 'c']], part: { a: 0, b: 1, c: 2 } };
    expect(isUniform(g)).toBe(false);
    const out = red.reduce(g).instance;
    expect(out.cells).toEqual(STUCK_SQUARE);
    expect(latinSquareProblem.solveSmall?.(out)).toBeNull();
  });

  test('三角形1つ（3頂点）は位数 6 の方陣で、空きマスは1つ', () => {
    const g: TripartiteGraph = { vertices: ['a', 'b', 'c'], edges: [['a', 'b'], ['b', 'c'], ['a', 'c']], part: { a: 0, b: 1, c: 2 } };
    const out = red.reduce(g).instance;
    expect(out.order).toBe(6);
    expect(out.cells.flat().filter((v) => v === null)).toHaveLength(1);
    const sol = latinSquareProblem.solveSmall?.(out);
    expect(sol?.[0][0]).toBe(1);
  });

  test('割り当ては、指定した右側の頂点をすべて使う', () => {
    // 左2・右3。右の 2 は左の 0 だけが取れる
    const ok = (i: number, k: number) => (k === 2 ? i === 0 : true);
    const m = matchCovering(2, 3, ok, [2]);
    expect(m).not.toBeNull();
    expect(m).toContain(2);
    expect(new Set(m).size).toBe(2);
  });
});
