import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { formatDimacs, parseDimacs } from './dimacs';
import { arbSat } from '@/core/testing/arbitraries';

describe('DIMACS', () => {
  test('読み込み', () => {
    expect(parseDimacs('c comment\np cnf 3 2\n1 -2 0\n2 3 -1 0\n')).toEqual({
      ok: true,
      formula: { numVars: 3, clauses: [[1, -2], [2, 3, -1]] },
    });
  });
  test('1行に複数の節・複数行にまたがる節', () => {
    expect(parseDimacs('p cnf 2 2\n1 0 -1\n 2 0')).toEqual({ ok: true, formula: { numVars: 2, clauses: [[1], [-1, 2]] } });
  });
  test('エラー', () => {
    expect(parseDimacs('1 2 0')).toEqual({ ok: false, error: { code: 'missing-header' } });
    expect(parseDimacs('p cnf 2 1\n1 3 0')).toMatchObject({ ok: false, error: { code: 'literal-out-of-range' } });
    expect(parseDimacs('p cnf 2 1\n1 x 0')).toMatchObject({ ok: false, error: { code: 'bad-token' } });
    expect(parseDimacs('p cnf 2 2\n1 0')).toMatchObject({ ok: false, error: { code: 'clause-count-mismatch' } });
    expect(parseDimacs('p cnf 2 1\n1 2')).toMatchObject({ ok: false, error: { code: 'unterminated-clause' } });
    expect(parseDimacs('x'.repeat(30000))).toMatchObject({ ok: false, error: { code: 'too-large' } });
  });
  test('書き出して読み直すと同じ', () => {
    fc.assert(
      fc.property(arbSat(6, 8, 6), (f) => {
        expect(parseDimacs(formatDimacs(f))).toEqual({ ok: true, formula: f });
      }),
    );
  });
});
