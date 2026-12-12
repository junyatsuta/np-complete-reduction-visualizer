import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { arbPlanar3Sat, arbThreeSat } from '../../testing/arbitraries';
import { threeSatToPlanar3Sat } from '../../reductions/3sat-to-planar-3sat';
import { planar3SatProblem, type Planar3SatInstance } from '.';
import { crosses, findCrossing, planarLayout, type Side } from './layout';

/**
 * 配置どおりに描いた図に交差がないことを、座標で確かめる。
 * 変数 v の足は x = 10v の近くに左から順に並べ、節は高さ 10·depth の横棒にする。
 */
function drawingHasCrossing(f: Planar3SatInstance): string | null {
  const layout = planarLayout(f.clauses, f.sides);
  for (const side of ['above', 'below'] as Side[]) {
    const { depth, legs } = layout[side];
    const legX = new Map<string, number>();
    for (const [v, list] of legs) {
      list.forEach((c, i) => legX.set(`${c}:${v}`, 10 * v + (i - (list.length - 1) / 2) * (8 / list.length)));
    }
    const ids = f.clauses.map((_, i) => i).filter((i) => f.sides[i] === side);
    const bar = (c: number) => {
      const xs = [...legX.entries()].filter(([k]) => k.startsWith(`${c}:`)).map(([, x]) => x);
      return { l: Math.min(...xs), r: Math.max(...xs), h: 10 * depth[c] };
    };
    for (const x of ids) {
      const bx = bar(x);
      for (const y of ids) {
        if (x === y) continue;
        for (const [k, lx] of legX) {
          if (!k.startsWith(`${y}:`)) continue;
          // y の足が x の横棒を横切る
          if (bx.l < lx && lx < bx.r && 10 * depth[y] > bx.h) return `leg of ${y} crosses bar of ${x} (${side})`;
        }
        const by = bar(y);
        if (by.h === bx.h && Math.max(bx.l, by.l) <= Math.min(bx.r, by.r)) return `bars ${x} and ${y} overlap (${side})`;
      }
    }
  }
  return null;
}

describe('平面3-SATの配置', () => {
  test('同じ3変数の節は同じ側に置けない（足を交差させずには描けない）', () => {
    expect(crosses([1, 2, 3], [1, 2, 3])).toBe(true);
    expect(crosses([1, 3], [1, 2, 3])).toBe(false);
    expect(crosses([1, 2], [1, 2])).toBe(false);
    expect(crosses([1, 3], [2, 4])).toBe(true);
    expect(crosses([1, 2, 3], [1, 2, 4])).toBe(true);
    expect(crosses([1, 4], [2, 3])).toBe(false);
  });

  test('交差を含む入力はスキーマで弾く', () => {
    const bad = { numVars: 4, clauses: [[1, 3], [2, 4]], sides: ['above', 'above'] };
    expect(planar3SatProblem.schema.safeParse(bad).success).toBe(false);
    expect(planar3SatProblem.schema.safeParse({ ...bad, sides: ['above', 'below'] }).success).toBe(true);
    expect(findCrossing(bad.clauses, bad.sides as Side[])).toEqual([0, 1]);
  });

  test('ランダムな平面3-SATを、足と横棒が交差しないように描ける', () => {
    fc.assert(
      fc.property(arbPlanar3Sat(6, 8), (f) => {
        expect(planar3SatProblem.schema.safeParse(f).success).toBe(true);
        expect(drawingHasCrossing(f)).toBeNull();
      }),
      { numRuns: 400 },
    );
  });

  test('3-SAT から作った平面3-SATも、交差なく描ける', () => {
    fc.assert(
      fc.property(arbThreeSat(4, 4), (f) => {
        expect(drawingHasCrossing(threeSatToPlanar3Sat.reduce(f).instance)).toBeNull();
      }),
      { numRuns: 150 },
    );
  });
});
