import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { juosanProblem, solveJuosan, verifyJuosan, type JuosanCertificate, type JuosanInstance } from '.';

const bars = (rows: string[]): JuosanCertificate => rows.map((r) => [...r].map((ch) => ch === '|'));

/** 解説ページの絵と同じ 3×5 の盤面 */
const SKETCH: JuosanInstance = {
  rows: 3,
  cols: 5,
  regions: [
    [0, 0, 3, 4, 4],
    [1, 1, 3, 4, 4],
    [2, 2, 3, 5, 5],
  ],
  numbers: [2, 2, 2, 2, 3, null],
};

/** 総当たり（テスト用） */
function brute(p: JuosanInstance): boolean {
  const N = p.rows * p.cols;
  for (let mask = 0; mask < 1 << N; mask++) {
    const cert = Array.from({ length: p.rows }, (_, r) => Array.from({ length: p.cols }, (_, c) => (mask & (1 << (r * p.cols + c))) !== 0));
    if (verifyJuosan(p, cert)) return true;
  }
  return false;
}

/** 行ごとに横長の領域へ区切った小さな盤面（数字はランダム。数字なしも混ぜる） */
const arbBoard = fc
  .record({ rows: fc.integer({ min: 1, max: 2 }), cols: fc.integer({ min: 1, max: 7 }) })
  .chain(({ rows, cols }) =>
    fc
      .array(fc.array(fc.boolean(), { minLength: cols - 1, maxLength: cols - 1 }), { minLength: rows, maxLength: rows })
      .chain((cuts) => {
        const regions: number[][] = [];
        let id = 0;
        for (let r = 0; r < rows; r++) {
          const row: number[] = [];
          for (let c = 0; c < cols; c++) {
            if (c > 0 && cuts[r][c - 1]) id++;
            row.push(id);
          }
          id++;
          regions.push(row);
        }
        const sizes = new Array<number>(id).fill(0);
        regions.flat().forEach((g) => sizes[g]++);
        return fc
          .tuple(...sizes.map((s) => fc.option(fc.integer({ min: 0, max: s + 1 }), { nil: null })))
          .map((numbers): JuosanInstance => ({ rows, cols, regions, numbers }));
      }),
  );

describe('縦横さん', () => {
  test('解説ページの絵の盤面は解ける', () => {
    const cert = bars(['||-|-', '--|--', '||-||']);
    expect(juosanProblem.schema.safeParse(SKETCH).success).toBe(true);
    expect(verifyJuosan(SKETCH, cert)).toBe(true);
    const sol = solveJuosan(SKETCH);
    expect(sol).not.toBeNull();
    expect(verifyJuosan(SKETCH, sol as JuosanCertificate)).toBe(true);
  });

  test('棒の続き方の規則', () => {
    const free: JuosanInstance = { rows: 3, cols: 3, regions: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], numbers: [null] };
    // 縦棒が横に3つ
    expect(verifyJuosan(free, bars(['|||', '---', '|||']))).toBe(false);
    // 横棒が縦に3つ
    expect(verifyJuosan(free, bars(['-|-', '-||', '-||']))).toBe(false);
    // 縦棒が縦に、横棒が横に続くのはよい
    const wide: JuosanInstance = { rows: 3, cols: 4, regions: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]], numbers: [null] };
    expect(verifyJuosan(wide, bars(['|---', '|-||', '||--']))).toBe(true);
  });

  test('数字は多いほうの棒の本数（同数ならその数）', () => {
    const p: JuosanInstance = { rows: 1, cols: 2, regions: [[0, 0]], numbers: [1] };
    expect(verifyJuosan(p, bars(['|-']))).toBe(true);
    expect(verifyJuosan(p, bars(['--']))).toBe(false);
    const q: JuosanInstance = { rows: 1, cols: 2, regions: [[0, 0]], numbers: [2] };
    expect(verifyJuosan(q, bars(['--']))).toBe(true);
    expect(verifyJuosan(q, bars(['||']))).toBe(true);
    expect(verifyJuosan(q, bars(['-|']))).toBe(false);
    // マスの数より大きい数字は満たせない
    expect(solveJuosan({ rows: 1, cols: 2, regions: [[0, 0]], numbers: [3] })).toBeNull();
  });

  test('横1列の 3 マスに 3 が3段あると解けない（横棒が縦に3つ並ぶ）', () => {
    const p: JuosanInstance = { rows: 3, cols: 3, regions: [[0, 0, 0], [1, 1, 1], [2, 2, 2]], numbers: [3, 3, 3] };
    expect(solveJuosan(p)).toBeNull();
    expect(brute(p)).toBe(false);
  });

  test('領域は長方形でなければならない', () => {
    const p: JuosanInstance = { rows: 2, cols: 2, regions: [[0, 0], [0, 1]], numbers: [null, null] };
    expect(juosanProblem.schema.safeParse(p).success).toBe(false);
  });

  test('ソルバーの答えが総当たりと一致する（小さなランダムの盤面）', () => {
    fc.assert(
      fc.property(arbBoard, (p) => {
        const sol = solveJuosan(p);
        expect(sol !== null).toBe(brute(p));
        if (sol) expect(verifyJuosan(p, sol)).toBe(true);
      }),
      { numRuns: 300, seed: 3 },
    );
  });

  test('fixed で決めたマスを守る', () => {
    const p: JuosanInstance = { rows: 1, cols: 2, regions: [[0, 0]], numbers: [2] };
    expect(solveJuosan(p, { fixed: new Map([[0, true]]) })).toEqual([[true, true]]);
    expect(solveJuosan(p, { fixed: new Map([[0, false]]) })).toEqual([[false, false]]);
    expect(solveJuosan(p, { fixed: new Map([[0, true], [1, false]]) })).toBeNull();
  });
});
