import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { planar3SatToNurikabe as red } from '.';
import { nurikabeProblem } from '../../problems/nurikabe';
import { solveNurikabe } from '../../problems/nurikabe/solve';
import { planar3SatProblem, type Planar3SatInstance } from '../../problems/planar-3sat';
import { arbPlanar3Sat } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';
import { G_INPUT, G_NOT, G_OR, G_OUTPUT, G_PHASE, G_SPLIT, G_TERM, G_WIRE, type Gadget } from './gadgets';

// 盤面が大きく（数千〜数万マス）求解も重いので、試行回数を絞る
describeReduction(red, planar3SatProblem, nurikabeProblem, arbPlanar3Sat(3, 2), {
  maxRuns: 8,
  timeout: 300_000,
  maxSize: (f) => 4000 * (f.numVars + f.clauses.length + 1) ** 2,
});

describe('平面3-SAT → ぬりかべ の例', () => {
  const cases: [string, Planar3SatInstance, boolean][] = [
    ['1変数', { numVars: 1, clauses: [[1]], sides: ['above'] }, true],
    ['x と ¬x', { numVars: 1, clauses: [[1], [-1]], sides: ['above', 'below'] }, false],
    ['否定を含む2変数', { numVars: 2, clauses: [[1, -2]], sides: ['above'] }, true],
    ['2変数で解なし', { numVars: 2, clauses: [[1, 2], [-1], [-2]], sides: ['above', 'below', 'below'] }, false],
    ['3変数の節', { numVars: 3, clauses: [[1, 2, -3], [-1, 3]], sides: ['above', 'below'] }, true],
  ];
  test.each(cases)(
    '%s',
    (_, f, sat) => {
      const g = red.reduce(f).instance;
      expect(nurikabeProblem.schema.safeParse(g).success).toBe(true);
      const sol = solveNurikabe(g, { budget: 50_000_000 });
      expect(sol !== null).toBe(sat);
      if (sol) expect(planar3SatProblem.verify(f, red.liftCertificate(f, g, sol))).toBe(true);
    },
    300_000,
  );

  test('解のある式では、元の解から盤面の解を作れる（変数4・節3まで）', () => {
    fc.assert(
      fc.property(arbPlanar3Sat(4, 3), (f) => {
        const a = planar3SatProblem.solveSmall?.(f) ?? null;
        if (a === null) return;
        const g = red.reduce(f).instance;
        const cb = red.pushCertificate?.(f, g, a) as boolean[][];
        expect(nurikabeProblem.verify(g, cb)).toBe(true);
        expect(planar3SatProblem.verify(f, red.liftCertificate(f, g, cb))).toBe(true);
      }),
      { numRuns: 10, seed: 11 },
    );
  }, 300_000);
});

describe('部品の形', () => {
  const all: [string, Gadget][] = [
    ['線', G_WIRE],
    ['入力', G_INPUT],
    ['出力', G_OUTPUT],
    ['終端', G_TERM],
    ['分岐', G_SPLIT],
    ['NOT', G_NOT],
    ['位相', G_PHASE],
    ['OR', G_OR],
  ];
  test.each(all)('%s：出入口は上下（左右）を 1 にはさまれた 2', (_, g) => {
    for (const p of g.ports) {
      const [r, c] = p.cell;
      expect(g.art[r][c]).toBe('2');
      const [a, b] = p.dir === 'L' || p.dir === 'R' ? [g.art[r - 2]?.[c], g.art[r + 2]?.[c]] : [g.art[r][c - 2], g.art[r][c + 2]];
      expect([a, b]).toEqual(['1', '1']);
    }
  });
});
