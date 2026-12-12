import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { planar3SatToJuosan as red } from '.';
import { juosanProblem, solveJuosan, verifyJuosan, type JuosanInstance } from '../../problems/juosan';
import { planar3SatProblem, type Planar3SatInstance } from '../../problems/planar-3sat';
import { arbPlanar3Sat } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';
import { assemble, BLOCK, BLOCK_PROBE, LINK_E, LINK_N, LINK_S, NOT_H, NOT_V, rotate, UNIT, type Placed, type Rect } from './gadgets';
import { buildUnitLayout } from './layout';

describeReduction(red, planar3SatProblem, juosanProblem, arbPlanar3Sat(3, 3), {
  maxRuns: 60,
  timeout: 300_000,
  // 行：上下それぞれ深さ m + 2 単位まで。列：足 3m 本を 2 単位おき + 変数の間の空き
  maxSize: (f) => UNIT * UNIT * (2 * (f.clauses.length + 2) + 1) * (6 * f.clauses.length + f.numVars + 1),
});

/** 部品を (R, C) に置く */
const at = (xs: readonly Rect[], R: number, C: number): Placed[] => xs.map((x) => ({ ...x, r: x.r + R, c: x.c + C, tag: 'g' }));
function board(rows: number, cols: number, placed: Placed[]): JuosanInstance {
  const { regions, numbers } = assemble(rows, cols, placed);
  return { rows, cols, regions, numbers };
}
/** (R, C) に置いたブロックの、値を読むマス（縦棒なら状態 0） */
const probe = (R: number, C: number, cols: number) => (R + BLOCK_PROBE[0]) * cols + C + BLOCK_PROBE[1];
function solvable(p: JuosanInstance, fixed: [number, boolean][]): boolean {
  const sol = solveJuosan(p, { fixed: new Map(fixed) });
  if (sol) expect(verifyJuosan(p, sol)).toBe(true);
  return sol !== null;
}
/** 2つのブロックの状態の組 (0/1) ごとに解けるかの表 */
function table(p: JuosanInstance, a: number, b: number): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const x of [0, 1]) for (const y of [0, 1]) out[`${x}${y}`] = solvable(p, [[a, x === 0], [b, y === 0]]);
  return out;
}

describe('部品の働き（まわりは数字のないマス）', () => {
  test('ブロックは 90° 回しても同じ形', () => {
    const key = (xs: readonly Rect[]) => xs.map((x) => `${x.r},${x.c},${x.h},${x.w}`).sort().join(' ');
    expect(key(rotate(BLOCK, 1))).toBe(key(BLOCK));
    expect(BLOCK).toHaveLength(20);
  });

  test('ブロック1つは2つの状態のどちらにもなれる', () => {
    const p = board(30, 30, at(BLOCK, 10, 10));
    expect([solvable(p, [[probe(10, 10, 30), true]]), solvable(p, [[probe(10, 10, 30), false]])]).toEqual([true, true]);
  });

  test('辺で接するブロックは同じ状態になる（横・縦）', () => {
    const same = { '00': true, '01': false, '10': false, '11': true };
    const h = board(30, 40, [...at(BLOCK, 10, 10), ...at(BLOCK, 10, 20)]);
    expect(table(h, probe(10, 10, 40), probe(10, 20, 40))).toEqual(same);
    const v = board(40, 30, [...at(BLOCK, 10, 10), ...at(BLOCK, 20, 10)]);
    expect(table(v, probe(10, 10, 30), probe(20, 10, 30))).toEqual(same);
  });

  test('NOT をはさんだブロックは逆の状態になる（横・縦）', () => {
    const opposite = { '00': false, '01': true, '10': true, '11': false };
    const h = board(30, 50, [...at(BLOCK, 10, 5), ...at(NOT_H, 10, 15), ...at(BLOCK, 10, 25)]);
    expect(table(h, probe(10, 5, 50), probe(10, 25, 50))).toEqual(opposite);
    const v = board(50, 30, [...at(BLOCK, 5, 10), ...at(NOT_V, 15, 10), ...at(BLOCK, 25, 10)]);
    expect(table(v, probe(5, 10, 30), probe(25, 10, 30))).toEqual(opposite);
  });

  test.each([
    ['右', LINK_E, false],
    ['上', LINK_N, true],
    ['下', LINK_S, true],
  ] as const)('%s へのつなぎ：状態 0 のときだけ、先のマスに少ないほうの棒が入る', (_, link, minorIsBar) => {
    const p = board(40, 40, [...at(BLOCK, 15, 15), ...at(link.rects, 15, 15)]);
    const t = (15 + link.target[0]) * 40 + 15 + link.target[1];
    const res: Record<string, boolean> = {};
    for (const st of [0, 1]) for (const bar of [true, false]) res[`${st}${bar === minorIsBar ? 'minor' : 'major'}`] = solvable(p, [[probe(15, 15, 40), st === 0], [t, bar]]);
    expect(res).toEqual({ '0minor': true, '0major': false, '1minor': true, '1major': true });
  });
});

describe('並べ方', () => {
  const f: Planar3SatInstance = {
    numVars: 3,
    clauses: [[1, -2, 3], [-1, 2], [2], [-3, 1]],
    sides: ['above', 'below', 'above', 'below'],
  };
  test('別の線のブロック・NOT は辺で接しない（変数の線と足の付け根だけ）', () => {
    const L = buildUnitLayout(f.numVars, f.clauses, f.sides);
    const units = [...L.blocks, ...L.nots];
    const at = new Map(units.map((u) => [`${u.ur},${u.uc}`, u]));
    for (const u of units)
      for (const [dr, dc] of [
        [0, 1],
        [1, 0],
      ]) {
        const v = at.get(`${u.ur + dr},${u.uc + dc}`);
        if (!v || v.tag === u.tag) continue;
        // 違う部分が接してよいのは、変数の線（ur = 0）と足の付け根（ur = ±1、同じ列）だけ
        expect(dc, `${u.tag} ${v.tag}`).toBe(0);
        expect(Math.min(Math.abs(u.ur), Math.abs(v.ur))).toBe(0);
      }
  });
  test('節の領域の数字はマスの数 − (リテラルの数 − 1)', () => {
    const L = buildUnitLayout(f.numVars, f.clauses, f.sides);
    const lens = new Map(f.clauses.map((c, j) => [`clause:${j}`, c.length]));
    for (const s of L.strips) expect(s.c1 - s.c0 + 1 - s.k).toBe((lens.get(s.tag) as number) - 1);
  });
});

describe('平面3-SAT → 縦横さん の例', () => {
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
      expect(juosanProblem.schema.safeParse(g).success).toBe(true);
      const sol = solveJuosan(g, { budget: 2_000_000 });
      expect(sol !== null).toBe(sat);
      if (sol) {
        expect(verifyJuosan(g, sol)).toBe(true);
        expect(planar3SatProblem.verify(f, red.liftCertificate(f, g, sol))).toBe(true);
      }
    },
    120_000,
  );

  test('満たす割り当てすべてで盤面の解を作れ、満たさない割り当てでは作れない', () => {
    const f: Planar3SatInstance = { numVars: 3, clauses: [[1, -2, 3], [-1, 2]], sides: ['above', 'below'] };
    const g = red.reduce(f).instance;
    for (let mask = 0; mask < 8; mask++) {
      const a = [0, 1, 2].map((i) => (mask & (1 << i)) !== 0);
      if (planar3SatProblem.verify(f, a)) {
        const cb = red.pushCertificate?.(f, g, a) as boolean[][];
        expect(verifyJuosan(g, cb)).toBe(true);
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
        expect(verifyJuosan(g, cb)).toBe(true);
        expect(planar3SatProblem.verify(f, red.liftCertificate(f, g, cb))).toBe(true);
      }),
      { numRuns: 40, seed: 7 },
    );
  }, 300_000);
});
