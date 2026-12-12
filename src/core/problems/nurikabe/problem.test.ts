import { describe, expect, test } from 'vitest';
import { nurikabeProblem, verifyNurikabe, type NurikabeInstance } from '.';
import { solveNurikabe } from './solve';

const parse = (rows: string[]): NurikabeInstance => ({
  rows: rows.length,
  cols: rows[0].length,
  clues: rows.map((l) => [...l].map((ch) => (ch === '.' ? null : Number(ch)))),
});
const shade = (rows: string[]) => rows.map((l) => [...l].map((ch) => ch === '#'));

describe('ぬりかべ', () => {
  const p = parse(['2..1', '....', '1.3.', '....']);
  test('正しい塗り方を受け入れ、規則に反するものを拒む', () => {
    expect(verifyNurikabe(p, shade(['..#.', '####', '.#..', '##.#'].map((l, i) => (i === 3 ? '###.' : l))))).toBe(true);
    expect(verifyNurikabe(p, shade(['..#.', '####', '.#..', '##.#']))).toBe(false); // 黒の分断と島の形
    expect(verifyNurikabe(p, shade(['.##.', '####', '.#..', '###.']))).toBe(false); // 2 の島が1マス・黒の 2×2
  });

  test('小さな盤面：解いた結果を検証器が受け入れる', () => {
    const inst = p;
    const s = solveNurikabe(inst);
    expect(s).not.toBeNull();
    if (s) expect(verifyNurikabe(inst, s)).toBe(true);
  });

  test('解のない盤面（黒の 2×2 が避けられない）', () => {
    expect(solveNurikabe(parse(['1...', '....', '....', '...1']))).toBeNull();
  });

  test('手で作った解', () => {
    const inst = parse(['1.2', '...', '...']);
    expect(verifyNurikabe(inst, shade(['.#.', '##.', '###']))).toBe(false); // 2×2 の黒
    expect(verifyNurikabe(inst, shade(['.#.', '#..', '###']))).toBe(false); // 2 の島が3マス
    const inst2 = parse(['1.2', '...', '1..']);
    expect(verifyNurikabe(inst2, shade(['.#.', '##.', '.##']))).toBe(true);
    expect(verifyNurikabe(inst2, shade(['.#.', '#..', '.##']))).toBe(false); // 2 の島が3マス
    expect(verifyNurikabe(inst2, shade(['.#.', '.#.', '###']))).toBe(false); // 数字のマスを塗っている
  });

  test('スキーマ：行と列の数が合わないものを拒む', () => {
    expect(nurikabeProblem.schema.safeParse({ rows: 2, cols: 2, clues: [[1, null]] }).success).toBe(false);
    expect(nurikabeProblem.schema.safeParse(p).success).toBe(true);
  });
});
