import { describe, expect, test } from 'vitest';
import fc from 'fast-check';
import { planDrawing, threeColoringToPlanar } from '.';
import { gadgetColorings } from './gadgets';
import { threeColoringProblem } from '../../problems/3-coloring';
import { planar3ColoringProblem } from '../../problems/planar-3-coloring';
import { arbGraph } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';
import type { Edge } from '../../shared/graph';

describeReduction(threeColoringToPlanar, threeColoringProblem, planar3ColoringProblem, arbGraph(1, 6), {
  numRuns: 150,
  maxSize: (g) => {
    const m = g.edges.length;
    const x = (m * (m - 1)) / 2;
    return g.vertices.length + m + 34 * x;
  },
});

const complete = (n: number): { vertices: string[]; edges: Edge[] } => {
  const vertices = Array.from({ length: n }, (_, i) => `v${i}`);
  const edges: Edge[] = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) edges.push([vertices[i], vertices[j]]);
  return { vertices, edges };
};

describe('交差ガジェット', () => {
  test('どの3彩色でも N = S、W = E。(N, W) の9通りがすべて実現できる', () => {
    const cs = gadgetColorings();
    expect(cs.length).toBe(12);
    expect(cs.every((c) => c.N === c.S && c.W === c.E)).toBe(true);
    expect(new Set(cs.map((c) => `${c.N}${c.W}`)).size).toBe(9);
  });
});

describe('グラフ3彩色 → 平面グラフの3彩色：例', () => {
  test('K4（円に並べると交点1つ）は3色で塗れない', () => {
    const b = threeColoringToPlanar.reduce(complete(4)).instance;
    expect(planar3ColoringProblem.schema.safeParse(b).success).toBe(true);
    expect(b.vertices.length).toBe(4 + 11);
    expect(planar3ColoringProblem.solveSmall?.(b)).toBeNull();
  });

  test('K5 は交点5つ。辺が交わらない描き方になり、3色で塗れない', () => {
    const b = threeColoringToPlanar.reduce(complete(5)).instance;
    expect(planDrawing(complete(5)).crossings.length).toBe(5);
    expect(planar3ColoringProblem.schema.safeParse(b).success).toBe(true);
    expect(planar3ColoringProblem.solveSmall?.(b)).toBeNull();
  });

  test('上限いっぱい（6頂点）までの、密さをいろいろ変えたグラフでも、辺が交わらない描き方になる', () => {
    fc.assert(
      fc.property(fc.double({ min: 0.3, max: 1, noNaN: true }).chain((d) => arbGraph(4, 6, d)), (g) => {
        const b = threeColoringToPlanar.reduce(g).instance;
        expect(planar3ColoringProblem.schema.safeParse(b).success).toBe(true);
      }),
      { numRuns: 150 },
    );
  });
});
