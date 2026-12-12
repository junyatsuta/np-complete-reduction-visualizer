import { expect, test } from 'vitest';
import { heyawakeProblem, heyawakeSchema, verifyHeyawake, type HeyawakeInstance } from './index';

const twoRooms: HeyawakeInstance = {
  rows: 2,
  cols: 4,
  rooms: [
    { row: 0, col: 0, width: 2, height: 2, clue: 1 },
    { row: 0, col: 2, width: 2, height: 2, clue: 1 },
  ],
};

test('へやわけの塗り方を数と隣接と白マスの連結で検証する', () => {
  expect(verifyHeyawake(twoRooms, [[true, false, false, false], [false, false, false, true]])).toBe(true);
  expect(verifyHeyawake(twoRooms, [[false, true, true, false], [false, false, false, false]])).toBe(false);
  expect(verifyHeyawake(twoRooms, [[false, true, false, false], [false, false, true, false]])).toBe(false);
  expect(verifyHeyawake(twoRooms, [[false, false, false, false], [false, false, false, false]])).toBe(false);
  expect(heyawakeProblem.verify(twoRooms, heyawakeProblem.solveSmall!(twoRooms)!)).toBe(true);
});

test('白マスの直線は3部屋をまたげない', () => {
  const board: HeyawakeInstance = {
    rows: 2,
    cols: 3,
    rooms: Array.from({ length: 3 }, (_, col) => ({ row: 0, col, width: 1, height: 2, clue: 0 })),
  };
  expect(verifyHeyawake(board, [[false, false, false], [false, false, false]])).toBe(false);
  expect(heyawakeProblem.solveSmall!(board)).toBeNull();
});

test('部屋が重なった盤面を拒否する', () => {
  expect(heyawakeSchema.safeParse({ ...twoRooms, rooms: [twoRooms.rooms[0], twoRooms.rooms[0]] }).success).toBe(false);
});
