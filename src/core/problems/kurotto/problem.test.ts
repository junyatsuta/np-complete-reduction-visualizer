import { describe, expect, test } from 'vitest';
import { kurottoProblem, solveKurotto, verifyKurotto, type KurottoInstance } from '.';

const row = (cells: number[]): KurottoInstance => ({ rows: 1, cols: cells.length, cells: [cells] });

describe('クロット', () => {
  test('1 の隣のマスを1つ塗る', () => {
    const p = row([1, -1, -1]);
    expect(verifyKurotto(p, [[false, true, false]])).toBe(true);
    // 2マスのかたまりが接すると 2 になる
    expect(verifyKurotto(p, [[false, true, true]])).toBe(false);
    expect(verifyKurotto(p, [[false, false, false]])).toBe(false);
    // 丸は塗れない
    expect(verifyKurotto(p, [[true, true, false]])).toBe(false);
  });

  test('2つの丸が同じかたまりを数える', () => {
    const p = row([1, -1, 1]);
    const sol = solveKurotto(p);
    expect(sol).toEqual([[false, true, false]]);
  });

  test('かたまりは丸ごとに一度だけ数える', () => {
    // 中央の 3 の上と左の黒マスが、角のマスでつながっている：かたまりは3マス
    const p: KurottoInstance = {
      rows: 3,
      cols: 3,
      cells: [
        [-1, -1, 0],
        [-1, 3, 0],
        [0, 0, 0],
      ],
    };
    expect(
      verifyKurotto(p, [
        [true, true, false],
        [true, false, false],
        [false, false, false],
      ]),
    ).toBe(true);
  });

  test('解のない盤面', () => {
    expect(solveKurotto(row([2, -1]))).toBeNull();
    // 1 の隣を塗ると 2 のかたまりとつながってしまう
    expect(solveKurotto(row([1, -1, -1, 2]))).toBeNull();
    expect(kurottoProblem.solveSmall?.(row([1, 0, -1]))).toBeNull();
  });

  test('数字のない丸はいくつ接してもよい', () => {
    const p = row([0, -1, -1, 0]);
    expect(verifyKurotto(p, [[false, true, true, false]])).toBe(true);
    expect(solveKurotto(p)).not.toBeNull();
  });

  test('解いた結果は検証を通る（数字の大きな丸）', () => {
    const p: KurottoInstance = {
      rows: 3,
      cols: 5,
      cells: [
        [-1, -1, -1, -1, -1],
        [-1, 0, 7, 0, -1],
        [-1, -1, -1, -1, -1],
      ],
    };
    const sol = solveKurotto(p);
    expect(sol).not.toBeNull();
    expect(verifyKurotto(p, sol as boolean[][])).toBe(true);
  });
});
