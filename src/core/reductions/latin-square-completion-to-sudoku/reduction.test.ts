import { describe, expect, test } from 'vitest';
import { baseValue, latinSquareToSudoku } from '.';
import { latinSquareProblem } from '../../problems/latin-square-completion';
import { sudokuProblem } from '../../problems/sudoku';
import { verifyFilled } from '../../shared/grid';
import { arbPartialLatin } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';

describeReduction(latinSquareToSudoku, latinSquareProblem, sudokuProblem, arbPartialLatin(4), {
  numRuns: 200,
  maxSize: (a) => a.order ** 4,
});

describe('Yato–Seta の構成', () => {
  test.each([1, 2, 3, 4, 5])('下地の盤面は数独として正しい（n = %i）', (n) => {
    const N = n * n;
    const full = Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => baseValue(n, i, j)));
    const empty = full.map((row) => row.map(() => null));
    expect(verifyFilled(empty, full, n)).toBe(true);
  });

  test('3×3 の例：埋め込み先は一番上の段の 1・4・7 列目', () => {
    const { instance } = latinSquareToSudoku.reduce({
      order: 3,
      cells: [
        [null, 2, null],
        [null, null, 1],
        [3, null, null],
      ],
    });
    expect(instance.box).toBe(3);
    expect(instance.cells[0][3]).toBe(4); // 2 → 3·1 + 1
    expect(instance.cells[1][6]).toBe(1); // 1 → 1
    expect(instance.cells[2][0]).toBe(7); // 3 → 7
    const blanks = instance.cells.flatMap((row, i) => row.flatMap((v, j) => (v === null ? [[i, j]] : [])));
    expect(blanks).toEqual([
      [0, 0],
      [0, 6],
      [1, 0],
      [1, 3],
      [2, 3],
      [2, 6],
    ]);
    // 解は1つだけ（ラテン方陣の側も1つだけ）
    const sol = sudokuProblem.solveSmall?.(instance);
    expect(sol).not.toBeNull();
  });
});
