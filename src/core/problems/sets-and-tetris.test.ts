/** 3次元マッチング・4分割・3分割・テトリスの検証器とソルバーを、手で作った例で確かめる */
import { describe, expect, test } from 'vitest';
import { threeDmProblem } from './3dm';
import { fourPartitionProblem } from './4-partition';
import { threePartitionProblem } from './3-partition';
import { tetrisProblem, type TetrisInstance } from './tetris';
import { TooLargeError } from '../errors';

const nums = (values: number[], target: number) => ({
  items: values.map((v, i) => ({ id: `a${i + 1}`, value: BigInt(v) })),
  target: BigInt(target),
});

describe('3次元マッチング', () => {
  const yes = { q: 2, triples: [[1, 1, 1], [1, 2, 2], [2, 2, 2], [2, 1, 1]] as [number, number, number][] };
  const no = { q: 2, triples: [[1, 1, 1], [1, 2, 2], [2, 1, 2]] as [number, number, number][] };
  test('解ありと解なし', () => {
    const cert = threeDmProblem.solveSmall?.(yes);
    expect(cert).not.toBeNull();
    expect(threeDmProblem.verify(yes, cert!)).toBe(true);
    expect(threeDmProblem.solveSmall?.(no)).toBeNull();
  });
  test('verify は要素が重なる選び方・足りない選び方を拒否する', () => {
    expect(threeDmProblem.verify(yes, ['m1', 'm2'])).toBe(false);
    expect(threeDmProblem.verify(yes, ['m1'])).toBe(false);
    expect(threeDmProblem.verify(yes, ['m9', 'm1'])).toBe(false);
  });
  test('スキーマ：範囲外・重複した三つ組を拒否', () => {
    expect(threeDmProblem.schema.safeParse({ q: 2, triples: [[1, 1, 3]] }).success).toBe(false);
    expect(threeDmProblem.schema.safeParse({ q: 2, triples: [[1, 1, 1], [1, 1, 1]] }).success).toBe(false);
  });
});

describe('4分割・3分割', () => {
  test('4分割：解ありと解なし', () => {
    const yes = nums([9, 10, 11, 9, 10, 11, 9, 11], 40);
    const cert = fourPartitionProblem.solveSmall?.(yes);
    expect(cert).not.toBeNull();
    expect(fourPartitionProblem.verify(yes, cert!)).toBe(true);
    expect(fourPartitionProblem.solveSmall?.(nums([21, 21, 21, 21, 21, 31, 32, 32], 100))).toBeNull();
  });
  test('3分割：解ありと解なし', () => {
    const yes = nums([3, 3, 4, 3, 4, 3], 10);
    const cert = threePartitionProblem.solveSmall?.(yes);
    expect(cert).not.toBeNull();
    expect(threePartitionProblem.verify(yes, cert!)).toBe(true);
    expect(threePartitionProblem.solveSmall?.(nums([4, 4, 4, 4, 4, 6], 13))).toBeNull();
  });
  test('verify は合計の違う組・同じ数の使い回しを拒否する', () => {
    const s = nums([3, 3, 4, 3, 4, 3], 10);
    expect(threePartitionProblem.verify(s, [['a1', 'a2', 'a4'], ['a3', 'a5', 'a6']])).toBe(false);
    expect(threePartitionProblem.verify(s, [['a1', 'a2', 'a3'], ['a1', 'a5', 'a6']])).toBe(false);
  });
  test('スキーマ：個数・範囲・合計の合わない入力を拒否', () => {
    expect(threePartitionProblem.schema.safeParse(nums([4, 4, 4, 4], 12)).success).toBe(false);
    expect(threePartitionProblem.schema.safeParse(nums([2, 4, 6], 12)).success).toBe(false);
    expect(threePartitionProblem.schema.safeParse(nums([4, 4, 5], 12)).success).toBe(false);
  });
});

describe('テトリス', () => {
  const board = (rows: string[]): string[] => [...rows].reverse(); // 上の行から書く
  const yes: TetrisInstance = { rows: 6, cols: 4, board: board(['....', '....', '....', '....', '....', '##..']), pieces: ['O'], goal: 1 };
  test('解ありと解なし', () => {
    const cert = tetrisProblem.solveSmall?.(yes);
    expect(cert).not.toBeNull();
    expect(tetrisProblem.verify(yes, cert!)).toBe(true);
    expect(tetrisProblem.solveSmall?.({ ...yes, goal: 2 })).toBeNull();
    const shaft = { ...yes, board: board(['....', '....', '....', '....', '....', '###.']), pieces: ['I' as const] };
    expect(tetrisProblem.solveSmall?.(shaft)).not.toBeNull();
    expect(tetrisProblem.solveSmall?.({ ...shaft, goal: 2 })).toBeNull();
  });
  test('verify は宙に浮いた置き方・届かない置き方・駒の数の違いを拒否する', () => {
    expect(tetrisProblem.verify(yes, [])).toBe(false);
    expect(tetrisProblem.verify(yes, [{ o: 0, r: 4, c: 3 }])).toBe(false);
    const cert = tetrisProblem.solveSmall?.(yes);
    expect(tetrisProblem.verify(yes, [...cert!, ...cert!])).toBe(false);
  });
  test('スキーマ：形の合わない盤面・埋まった行を拒否', () => {
    expect(tetrisProblem.schema.safeParse({ ...yes, board: yes.board.slice(1) }).success).toBe(false);
    expect(tetrisProblem.schema.safeParse({ ...yes, board: board(['....', '....', '....', '....', '....', '####']) }).success).toBe(false);
  });
  test('大きい盤面は総当たりせずに断る', () => {
    const big: TetrisInstance = { rows: 500, cols: 10, board: Array(500).fill('..........'), pieces: ['O'], goal: 1 };
    expect(() => tetrisProblem.solveSmall?.(big)).toThrow(TooLargeError);
  });
});
