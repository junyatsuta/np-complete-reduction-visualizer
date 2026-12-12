import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { planar3SatToKurotto as red } from '.';
import { kurottoProblem, solveKurotto, verifyKurotto, type KurottoInstance } from '../../problems/kurotto';
import { planar3SatProblem, type Planar3SatInstance } from '../../problems/planar-3sat';
import { arbPlanar3Sat } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';
import { ORIENT, PORT_CELL, SEMANTICS, TILE, TILES, tileValue, type Port, type TileName } from './tiles';

describeReduction(red, planar3SatProblem, kurottoProblem, arbPlanar3Sat(3, 3), {
  maxRuns: 60,
  timeout: 300_000,
  maxSize: (f) => 144 * (2 * (f.numVars + 3 * f.clauses.length) + 2) * (2 * f.clauses.length + 3),
});

/**
 * タイルのまわりに 3 マスずつ広げ、開いた出入口の外には帯を1単位（1 2 2）だけ足す。ほかは数字のない丸で囲む。
 * 出入口の値を全通り決めて解けるかを調べる。
 */
const PAD = 3;
function framed(name: TileName): { board: KurottoInstance; N: number } {
  const art = TILES[name];
  const N = TILE + 2 * PAD;
  const cells = Array.from({ length: N }, () => new Array<number>(N).fill(0));
  for (let r = 0; r < TILE; r++) for (let c = 0; c < TILE; c++) cells[r + PAD][c + PAD] = tileValue(art[r][c]);
  /** 帯の断面の k 番目（0〜4）、帯に沿った位置 along の値 */
  const band = (k: number, along: number) => (k === 0 || k === 4 ? 0 : k === 2 ? (along % 3 === 0 ? 1 : 2) : -1);
  const ports = SEMANTICS[name].ports;
  for (let k = 0; k < 5; k++)
    for (let i = 0; i < 3; i++) {
      if (ports.includes('W')) cells[4 + k + PAD][i] = band(k, i);
      if (ports.includes('E')) cells[4 + k + PAD][TILE + PAD + i] = band(k, i);
      if (ports.includes('N')) cells[i][4 + k + PAD] = band(k, i);
      if (ports.includes('S')) cells[TILE + PAD + i][4 + k + PAD] = band(k, i);
    }
  return { board: { rows: N, cols: N, cells }, N };
}

describe('タイルの働き', () => {
  const names = Object.keys(TILES) as TileName[];
  const SIDE: Record<Port, (i: number) => [number, number]> = {
    N: (i) => [0, i],
    S: (i) => [TILE - 1, i],
    W: (i) => [i, 0],
    E: (i) => [i, TILE - 1],
  };
  /** 出入口の帯の断面（外側から見て 丸・マス・数字・マス・丸） */
  const PORT_SECTION = /^O\.[12]\.O$/;

  test.each(names)('%s', (name) => {
    const art = TILES[name];
    expect(art.length).toBe(TILE);
    for (const row of art) expect(row).toMatch(/^[O.,1-9]{12}$/);
    // 縁：開いた出入口は帯の断面、それ以外は丸か背景
    for (const p of ['N', 'E', 'S', 'W'] as Port[]) {
      const edge = Array.from({ length: TILE }, (_, i) => art[SIDE[p](i)[0]][SIDE[p](i)[1]]);
      const open = SEMANTICS[name].ports.includes(p);
      const section = edge.slice(4, 9).join('');
      if (open) expect(section, `${name} ${p}`).toMatch(PORT_SECTION);
      edge.forEach((ch, i) => {
        if (!open || i < 4 || i > 8) expect(ch, `${name} ${p} ${i}`).toMatch(/[O,]/);
      });
    }
    // 背景のマスは、部品のマスと数字の丸に接しない
    for (let r = 0; r < TILE; r++)
      for (let c = 0; c < TILE; c++) {
        if (art[r][c] !== ',') continue;
        for (const [y, x] of [
          [r - 1, c],
          [r + 1, c],
          [r, c - 1],
          [r, c + 1],
        ])
          if (y >= 0 && x >= 0 && y < TILE && x < TILE) expect(art[y][x], `${name} ${r},${c}`).toMatch(/[O,]/);
      }
    // 出入口の値を全通り試す
    const { board, N } = framed(name);
    const ports = SEMANTICS[name].ports;
    for (let mask = 0; mask < 1 << ports.length; mask++) {
      const fixed = new Map<number, boolean>();
      const values: Partial<Record<Port, boolean>> = {};
      ports.forEach((p, i) => {
        const v = (mask & (1 << i)) !== 0;
        const [r, c] = PORT_CELL[p];
        fixed.set((r + PAD) * N + c + PAD, v);
        values[p] = v;
      });
      const sol = solveKurotto(board, { fixed });
      expect({ name, values, solvable: sol !== null }).toEqual({ name, values, solvable: SEMANTICS[name].ok(values) });
      if (sol) expect(verifyKurotto(board, sol)).toBe(true);
    }
  });

  test('並べ方の定数（ORIENT）がタイルの働きと合う', () => {
    /** 出入口 a と b の値が反転するか（a = b = 真になる組がタイルの働きにあるかで調べる） */
    const rel = (name: TileName, a: Port, b: Port) => {
      const { ports, ok } = SEMANTICS[name];
      for (let mask = 0; mask < 1 << ports.length; mask++) {
        const v: Partial<Record<Port, boolean>> = {};
        ports.forEach((p, i) => (v[p] = (mask & (1 << i)) !== 0));
        if (v[a] && v[b] && ok(v)) return false;
      }
      return true;
    };
    expect(rel('BRN', 'W', 'N')).toBe(ORIENT.legOut.above.branch);
    expect(rel('WN', 'W', 'N')).toBe(ORIENT.legOut.above.last);
    expect(rel('BRS', 'W', 'S')).toBe(ORIENT.legOut.below.branch);
    expect(rel('WS', 'W', 'S')).toBe(ORIENT.legOut.below.last);
    expect(rel('ES', 'S', 'E')).toBe(ORIENT.bend.above.left);
    expect(rel('WS', 'S', 'W')).toBe(ORIENT.bend.above.right);
    expect(rel('EN', 'N', 'E')).toBe(ORIENT.bend.below.left);
    expect(rel('WN', 'N', 'W')).toBe(ORIENT.bend.below.right);
    expect(rel('BRN', 'W', 'E')).toBe(false);
    expect(rel('BRS', 'W', 'E')).toBe(false);
    expect(rel('H', 'W', 'E')).toBe(false);
    expect(rel('V', 'N', 'S')).toBe(false);
    expect(rel('NOTV', 'N', 'S')).toBe(true);
    expect(SEMANTICS.CAPS.ok({ S: ORIENT.want.cap })).toBe(true);
    expect(SEMANTICS.CAPN.ok({ N: ORIENT.want.cap })).toBe(true);
    const W2 = ORIENT.want.two;
    expect(SEMANTICS.ORT.ok({ W: !W2.W, E: !W2.E })).toBe(false);
    expect(SEMANTICS.ORT.ok({ W: W2.W, E: !W2.E })).toBe(true);
    expect(SEMANTICS.ORT.ok({ W: !W2.W, E: W2.E })).toBe(true);
    const A = ORIENT.want.threeAbove;
    expect(SEMANTICS.CL3.ok({ W: !A.W, E: !A.E, S: !A.S })).toBe(false);
    for (const p of ['W', 'E', 'S'] as const) expect(SEMANTICS.CL3.ok({ W: !A.W, E: !A.E, S: !A.S, [p]: A[p] })).toBe(true);
    const B = ORIENT.want.threeBelow;
    expect(SEMANTICS.CL3B.ok({ W: !B.W, E: !B.E, N: !B.N })).toBe(false);
    for (const p of ['W', 'E', 'N'] as const) expect(SEMANTICS.CL3B.ok({ W: !B.W, E: !B.E, N: !B.N, [p]: B[p] })).toBe(true);
  });
});

describe('平面3-SAT → クロット の例', () => {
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
      expect(kurottoProblem.schema.safeParse(g).success).toBe(true);
      const sol = solveKurotto(g, { budget: 2_000_000 });
      expect(sol !== null).toBe(sat);
      if (sol) {
        expect(verifyKurotto(g, sol)).toBe(true);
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
        expect(verifyKurotto(g, cb)).toBe(true);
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
        expect(verifyKurotto(g, cb)).toBe(true);
        expect(planar3SatProblem.verify(f, red.liftCertificate(f, g, cb))).toBe(true);
      }),
      { numRuns: 40, seed: 7 },
    );
  }, 300_000);
});
