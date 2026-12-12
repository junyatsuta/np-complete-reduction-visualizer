import { describe, expect, test } from 'vitest';
import fc from 'fast-check';
import { numberlinkNoncoveringProblem } from '../../problems/numberlink-noncovering';
import { solveNumberlink } from '../../problems/numberlink';
import { solveWataridori, verifyWataridori, wataridoriProblem } from '../../problems/wataridori';
import { describeReduction } from '../../testing/reduction-harness';
import { arbNumberlink } from '../../testing/arbitraries';
import { emptyBlock, numberBlock, numberExit, pairCircles } from './blocks';
import { numberlinkNoncoveringToWataridori as red, wataridoriK } from './index';

const side = (pairs: number) => 4 * wataridoriK(pairs) + 5;
const pairsOf = (g: { cells: number[][] }) => Math.max(0, ...g.cells.flat());

describeReduction(red, numberlinkNoncoveringProblem, wataridoriProblem, arbNumberlink(3, 3, 2), {
  maxRuns: 60,
  timeout: 120_000,
  maxSize: (g) => g.rows * g.cols * side(pairsOf(g)) ** 2,
});

describe('ブロック（Fig. 3・Fig. 4）', () => {
  test.each([0, 1, 2, 3])('k = %i：マスの数が合い、角の丸はすべて隣どうしの組にできる', (k) => {
    for (const b of [numberBlock(k), emptyBlock(k)]) {
      const S = b.S;
      const cells = new Set<string>();
      const add = ([y, x]: [number, number]) => {
        const key = `${y},${x}`;
        expect(cells.has(key)).toBe(false);
        expect(y >= 0 && x >= 0 && y < S && x < S).toBe(true);
        cells.add(key);
      };
      b.corners.forEach((q) => q.cells.forEach(add));
      b.arms.forEach((arm) => arm.flat().forEach(add));
      b.center.forEach(add);
      b.corridor.filter(([y, x]) => !b.center.some(([cy, cx]) => cy === y && cx === x)).forEach(add);
      expect(cells.size).toBe(S * S);
      for (const q of b.corners) expect(pairCircles(q.circles).length * 2).toBe(q.circles.length);
    }
  });

  test('k = 2 の数字のブロックは Fig. 3 と同じ形', () => {
    const b = numberBlock(2);
    const grid = Array.from({ length: 13 }, () => new Array<string>(13).fill('.'));
    b.corners.forEach((q) => q.circles.forEach(([y, x]) => (grid[y][x] = '1')));
    b.arms.forEach((arm) => arm.flat().forEach(([y, x]) => (grid[y][x] = '#')));
    grid[6][6] = 'x';
    expect(grid.map((r) => r.join(''))).toEqual([
      '111111.111111',
      '1....1##1...1',
      '1....1##1...1',
      '1....1##1...1',
      '111111##1...1',
      '1####1.111111',
      '.####.x.####.',
      '111111.1####1',
      '1...1##111111',
      '1...1##1....1',
      '1...1##1....1',
      '1...1##1....1',
      '111111.111111',
    ]);
  });

  test('腕のジグザグ：z 回で通る領域が 2k + 2 + 2z（中心・腕・出口）', () => {
    for (const k of [1, 2, 3])
      for (let z = 0; z <= k; z++) {
        const path = numberExit(k, 0, z);
        // 中心の丸と中心の領域のマスが2つ、出口が1つ、残りが腕の1マスの領域
        expect(path.length - 3 + 2).toBe(2 * k + 2 + 2 * z);
      }
  });
});

describe('盤面全体', () => {
  test('論文の考え方どおり、数で組の結び方が決まる（交差する2組は結べない）', () => {
    const g = { rows: 2, cols: 2, cells: [[1, 2], [2, 1]] };
    const { instance } = red.reduce(g);
    expect(solveNumberlink(g, { cover: false })).toBeNull();
    expect(solveWataridori(instance)).toBeNull();
  });

  test('解の押し出しと逆算（ランダムな盤面）', () => {
    const samples = fc.sample(arbNumberlink(4, 4, 3), { numRuns: 60, seed: 11 });
    let solved = 0;
    for (const g of samples) {
      const cert = solveNumberlink(g, { cover: false });
      if (!cert) continue;
      solved++;
      const { instance } = red.reduce(g);
      const w = red.pushCertificate!(g, instance, cert);
      expect(verifyWataridori(instance, w)).toBe(true);
      const back = red.liftCertificate(g, instance, w);
      expect(numberlinkNoncoveringProblem.verify(g, back)).toBe(true);
    }
    expect(solved).toBeGreaterThan(20);
  });
});
