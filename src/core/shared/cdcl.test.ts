import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { solveCdcl } from './cdcl';
import { solveCnfSmall, verifyCnf } from './cnf';
import { arbSat } from '../testing/arbitraries';

describe('CDCL ソルバー', () => {
  test('ランダムな CNF で、総当たりと解の有無が一致し、解は正しい', () => {
    fc.assert(
      fc.property(arbSat(8, 30, 4), (f) => {
        const a = solveCdcl(f.numVars, f.clauses);
        expect(a !== null).toBe(solveCnfSmall(f) !== null);
        if (a) expect(verifyCnf(f, a)).toBe(true);
      }),
      { numRuns: 400 },
    );
  });

  test('空の節があれば解なし、節がなければ解あり', () => {
    expect(solveCdcl(2, [[1], []])).toBeNull();
    expect(solveCdcl(2, [])).toEqual([false, false]);
  });

  test('鳩の巣（4羽・3つの巣）は解なし', () => {
    const v = (p: number, h: number) => 3 * p + h + 1;
    const clauses: number[][] = [];
    for (let p = 0; p < 4; p++) clauses.push([0, 1, 2].map((h) => v(p, h)));
    for (let h = 0; h < 3; h++)
      for (let p = 0; p < 4; p++) for (let q = p + 1; q < 4; q++) clauses.push([-v(p, h), -v(q, h)]);
    expect(solveCdcl(12, clauses)).toBeNull();
  });
});
