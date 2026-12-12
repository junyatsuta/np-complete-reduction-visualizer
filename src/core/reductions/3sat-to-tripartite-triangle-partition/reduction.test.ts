import { describe, expect, test } from 'vitest';
import { threeSatToTripartiteTrianglePartition as red } from '.';
import { threeSatProblem } from '../../problems/3sat';
import { isUniform, tripartiteTrianglePartitionProblem as ttp } from '../../problems/tripartite-triangle-partition';
import { adjacency } from '../../shared/graph';
import { solveCnfSmall, type Cnf } from '../../shared/cnf';
import { arbThreeSat } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';
import { latticeSize, patchAnchor } from './lattice';

const totalLattice = (f: Cnf): number => {
  const occ = new Map<number, number>();
  for (const l of f.clauses.flat()) occ.set(Math.abs(l), (occ.get(Math.abs(l)) ?? 0) + 1);
  return [...occ.values()].reduce((s, m) => s + latticeSize(m) ** 2, 0) + f.clauses.flat().length * latticeSize(2) ** 2;
};

describeReduction(red, threeSatProblem, ttp, arbThreeSat(3, 2), {
  numRuns: 60,
  // 1枚の格子は p² 頂点・3p² 辺
  maxSize: (f) => 4 * totalLattice(f),
});

/** 三角形の数（各三角形を1回ずつ） */
function triangleCount(g: { vertices: string[]; edges: [string, string][] }): number {
  const adj = adjacency(g);
  let n = 0;
  for (const [u, v] of g.edges) for (const w of adj.get(u) ?? []) if (adj.get(v)?.has(w)) n++;
  return n / 3;
}

describe('Holyer の格子の性質', () => {
  test.each([1, 2, 3, 4, 5, 6])('パッチ %i 個を置く格子で、パッチどうしが重ならない', (m) => {
    const p = latticeSize(m);
    expect(p % 3).toBe(0);
    const anchors = Array.from({ length: m }, (_, i) => patchAnchor(i, p).join('.'));
    expect(new Set(anchors).size).toBe(m);
  });

  test('貼り合わせても新しい三角形はできない（三角形の数＝格子の三角形の数 − 重なり − 抜いたもの）', () => {
    // 節1つ・リテラル1つ：x1 の格子（p=6）と C1 の格子（p=6）
    const f: Cnf = { numVars: 1, clauses: [[1]] };
    const g = red.reduce(f).instance;
    // 72 + 72 個から、貼り合わせで重なる4個と、中央を抜いて壊れる4個を引く
    expect(triangleCount(g)).toBe(72 + 72 - 4 - 4);
  });

  test('出力はいつも均一（三角形に分けられるための必要条件を満たす）', () => {
    const fs: Cnf[] = [
      { numVars: 3, clauses: [[1, 2, 3], [-1, -2]] },
      { numVars: 2, clauses: [[1, -1], [2]] },
      { numVars: 3, clauses: [[1, -2, 3], [-1, 2, -3]] },
    ];
    for (const f of fs) expect(isUniform(red.reduce(f).instance)).toBe(true);
  });

  test.each<[string, Cnf]>([
    ['1リテラルの節（真に固定）', { numVars: 1, clauses: [[1]] }],
    ['x と ¬x の両方の単位節（充足不能）', { numVars: 1, clauses: [[1], [-1]] }],
    ['ちょうど一方が真', { numVars: 2, clauses: [[1, 2], [-1, -2]] }],
    ['3リテラルの節と2リテラルの節', { numVars: 3, clauses: [[1, 2, 3], [-1, -2]] }],
    ['同じ節に x と ¬x', { numVars: 2, clauses: [[1, -1, 2], [-2]] }],
    ['充足不能（2変数4節の一部）', { numVars: 2, clauses: [[1, 2], [-1, 2], [-2]] }],
  ])('%s：解の有無が一致する', (_, f) => {
    const g = red.reduce(f).instance;
    const cut = ttp.solveSmall?.(g) ?? null;
    expect(cut !== null).toBe(solveCnfSmall(f) !== null);
    if (cut) expect(threeSatProblem.verify(f, red.liftCertificate(f, g, cut))).toBe(true);
  });
});
