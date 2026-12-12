import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { planar3SatToMinesweeper as red } from '.';
import { minesweeperProblem, solveMinesweeper, verifyMinesweeper, type MinesweeperInstance } from '../../problems/minesweeper';
import { planar3SatProblem, type Planar3SatInstance } from '../../problems/planar-3sat';
import { arbPlanar3Sat } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';
import { PORT_CELL, SEMANTICS, TILE, TILES, type Port, type TileName } from './tiles';

describeReduction(red, planar3SatProblem, minesweeperProblem, arbPlanar3Sat(3, 3), {
  maxRuns: 60,
  timeout: 300_000,
  maxSize: (f) => 81 * (2 * (f.numVars + 3 * f.clauses.length) + 2) * (2 * f.clauses.length + 3),
});

describe('タイルの働き', () => {
  /**
   * タイルの外に1マスずつ広げ（外側は '?'）、開いた出入口の外側のマスだけを自由にし、ほかは地雷なしに固める。
   * 出入口の値（境目のすぐ右・下のマスの地雷）を全通り決めて解けるかを調べ、SEMANTICS と比べる。
   */
  const names = Object.keys(TILES) as TileName[];
  const OUT: Record<Port, [number, number]> = { N: [-1, 0], S: [1, 0], E: [0, 1], W: [0, -1] };
  test.each(names)('%s', (name) => {
    const art = TILES[name];
    expect(art.length).toBe(TILE);
    for (const row of art) expect(row).toMatch(/^[0-8?*]{9}$/);
    // 外周は出入口のほかは開いたマス
    for (let r = 0; r < TILE; r++)
      for (let c = 0; c < TILE; c++) {
        const edge = r === 0 || c === 0 || r === TILE - 1 || c === TILE - 1;
        const port = Object.values(PORT_CELL).some(([pr, pc]) => pr === r && pc === c);
        if (edge && !port) expect(art[r][c]).toMatch(/[0-8]/);
      }
    const open = (['N', 'E', 'S', 'W'] as Port[]).filter((p) => art[PORT_CELL[p][0]][PORT_CELL[p][1]] === '?');
    expect([...open].sort()).toEqual([...SEMANTICS[name].ports].sort());
    const N = TILE + 2;
    const cells = Array.from({ length: N }, (_, r) =>
      Array.from({ length: N }, (_, c) => (r >= 1 && c >= 1 && r <= TILE && c <= TILE ? art[r - 1][c - 1] : '?')),
    );
    const board: MinesweeperInstance = { rows: N, cols: N, cells: cells.map((r) => r.join('')) };
    const outside = new Map<Port, number>();
    for (const p of open) {
      const [r, c] = PORT_CELL[p];
      outside.set(p, (r + 1 + OUT[p][0]) * N + (c + 1 + OUT[p][1]));
    }
    const frame: number[] = [];
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++)
        if ((r === 0 || c === 0 || r === N - 1 || c === N - 1) && ![...outside.values()].includes(r * N + c)) frame.push(r * N + c);
    for (let mask = 0; mask < 1 << open.length; mask++) {
      const fixed = new Map<number, boolean>(frame.map((x) => [x, false]));
      const values: Partial<Record<Port, boolean>> = {};
      open.forEach((p, i) => {
        const v = (mask & (1 << i)) !== 0;
        const [r, c] = PORT_CELL[p];
        // 左・上の出入口はタイルの中の出入口のマス、右・下は外側のマスの地雷を見る
        fixed.set(p === 'N' || p === 'W' ? (r + 1) * N + (c + 1) : (outside.get(p) as number), v);
        values[p] = v;
      });
      const sol = solveMinesweeper(board, { fixed });
      expect({ name, values, solvable: sol !== null }).toEqual({ name, values, solvable: SEMANTICS[name].ok(values) });
      if (sol) expect(verifyMinesweeper(board, sol)).toBe(true);
    }
  });

  test('隣り合う出入口の2マスは、ちょうど一方が地雷（H を2枚並べた盤面）', () => {
    const cells = TILES.H.map((row) => row + row);
    const board: MinesweeperInstance = { rows: TILE, cols: 2 * TILE, cells };
    const at = (c: number) => 4 * 2 * TILE + c;
    for (const [a, b] of [
      [true, true],
      [false, false],
    ])
      expect(solveMinesweeper(board, { fixed: new Map([[at(TILE - 1), a], [at(TILE), b]]) })).toBeNull();
  });
});

describe('平面3-SAT → マインスイーパ の例', () => {
  const cases: [string, Planar3SatInstance, boolean][] = [
    ['1変数', { numVars: 1, clauses: [[1]], sides: ['above'] }, true],
    ['否定1つ（下）', { numVars: 1, clauses: [[-1]], sides: ['below'] }, true],
    ['x と ¬x', { numVars: 1, clauses: [[1], [-1]], sides: ['above', 'below'] }, false],
    ['否定を含む2変数', { numVars: 2, clauses: [[1, -2]], sides: ['above'] }, true],
    ['2変数で解なし', { numVars: 2, clauses: [[1, 2], [-1], [-2]], sides: ['above', 'below', 'below'] }, false],
    ['2変数で解なし（下）', { numVars: 2, clauses: [[-1, -2], [1], [2]], sides: ['below', 'above', 'above'] }, false],
    ['3変数の節', { numVars: 3, clauses: [[1, 2, -3], [-1, 3]], sides: ['above', 'below'] }, true],
    ['3変数の節で解なし', { numVars: 3, clauses: [[-1, -2, -3], [1], [2], [3]], sides: ['below', 'above', 'above', 'above'] }, false],
    ['3変数の節で解なし（上）', { numVars: 3, clauses: [[-1, 2, -3], [1], [-2], [3]], sides: ['above', 'below', 'below', 'below'] }, false],
    ['常に真の節だけ', { numVars: 2, clauses: [[1, -1, 2]], sides: ['above'] }, true],
  ];
  test.each(cases)(
    '%s',
    (_, f, sat) => {
      const g = red.reduce(f).instance;
      expect(minesweeperProblem.schema.safeParse(g).success).toBe(true);
      const sol = solveMinesweeper(g, { budget: 2_000_000 });
      expect(sol !== null).toBe(sat);
      if (sol) {
        expect(verifyMinesweeper(g, sol)).toBe(true);
        expect(planar3SatProblem.verify(f, red.liftCertificate(f, g, sol))).toBe(true);
      }
    },
    120_000,
  );

  test('節ごとに、満たす割り当てすべてで盤面の解を作れ、満たさない割り当てでは作れない', () => {
    const f: Planar3SatInstance = { numVars: 3, clauses: [[1, -2, 3], [-1, 2]], sides: ['above', 'below'] };
    const g = red.reduce(f).instance;
    for (let mask = 0; mask < 8; mask++) {
      const a = [0, 1, 2].map((i) => (mask & (1 << i)) !== 0);
      if (planar3SatProblem.verify(f, a)) {
        const cb = red.pushCertificate?.(f, g, a) as boolean[][];
        expect(verifyMinesweeper(g, cb)).toBe(true);
        expect(red.liftCertificate(f, g, cb)).toEqual(a);
      } else {
        expect(() => red.pushCertificate?.(f, g, a)).toThrow();
      }
    }
  }, 120_000);

  test('解のある式では、元の解から盤面の解を作れる（変数4・節4まで）', () => {
    fc.assert(
      fc.property(arbPlanar3Sat(4, 4), (f) => {
        const a = planar3SatProblem.solveSmall?.(f) ?? null;
        if (a === null) return;
        const g = red.reduce(f).instance;
        const cb = red.pushCertificate?.(f, g, a) as boolean[][];
        expect(verifyMinesweeper(g, cb)).toBe(true);
        expect(planar3SatProblem.verify(f, red.liftCertificate(f, g, cb))).toBe(true);
      }),
      { numRuns: 40, seed: 7 },
    );
  }, 300_000);
});
