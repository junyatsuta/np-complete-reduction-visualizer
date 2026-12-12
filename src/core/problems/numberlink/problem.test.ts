import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { numberlinkProblem, solveNumberlink, verifyNumberlink, type NumberlinkInstance } from '.';

const inst = (cells: number[][]): NumberlinkInstance => ({ rows: cells.length, cols: cells[0].length, cells });

/** 小さな盤面用の総当たり（線を1本ずつ深さ優先でのばす） */
function brute(p: NumberlinkInstance): boolean {
  const { rows, cols, cells } = p;
  const N = rows * cols;
  const used = new Uint8Array(N);
  const terms: number[][] = [];
  cells.forEach((row, r) => row.forEach((v, c) => v > 0 && (terms[v - 1] ??= []).push(r * cols + c)));
  for (const t of terms) for (const x of t) used[x] = 1;
  const nb = (x: number) => {
    const r = Math.floor(x / cols);
    const c = x % cols;
    return [r > 0 ? x - cols : -1, r < rows - 1 ? x + cols : -1, c > 0 ? x - 1 : -1, c < cols - 1 ? x + 1 : -1].filter((y) => y >= 0);
  };
  const go = (k: number, x: number): boolean => {
    if (k === terms.length) return used.every((u) => u === 1);
    const target = terms[k][1];
    for (const y of nb(x)) {
      if (y === target) {
        if (go(k + 1, k + 1 < terms.length ? terms[k + 1][0] : -1)) return true;
        continue;
      }
      if (used[y]) continue;
      used[y] = 1;
      if (go(k, y)) return true;
      used[y] = 0;
    }
    return false;
  };
  return terms.length === 0 ? used.every((u) => u === 1) : go(0, terms[0][0]);
}

describe('ナンバーリンク', () => {
  test('手で作った例', () => {
    expect(solveNumberlink(inst([[1, 0, 0], [0, 0, 0], [0, 0, 1]]))).not.toBeNull();
    expect(solveNumberlink(inst([[1, 0], [0, 1]]))).toBeNull();
    const p = inst([[1, 0, 2], [0, 0, 0], [0, 1, 2]]);
    const s = solveNumberlink(p);
    expect(s).not.toBeNull();
    if (s) expect(verifyNumberlink(p, s)).toBe(true);
  });

  test('壊した解は拒否する', () => {
    const p = inst([[1, 0, 0], [0, 0, 0], [0, 0, 1]]);
    const s = solveNumberlink(p);
    expect(s).not.toBeNull();
    if (!s) return;
    expect(verifyNumberlink(p, { paths: [s.paths[0].slice(0, -1)] })).toBe(false);
    expect(verifyNumberlink(p, { paths: [[0, 1, 2, 5, 8]] })).toBe(false);
  });

  test('総当たりと一致する（小さな盤面）', () => {
    const arb = fc
      .record({ rows: fc.integer({ min: 2, max: 4 }), cols: fc.integer({ min: 2, max: 4 }), k: fc.integer({ min: 1, max: 3 }), seed: fc.array(fc.nat(), { minLength: 8, maxLength: 8 }) })
      .map(({ rows, cols, k, seed }) => {
        const N = rows * cols;
        const cells = Array.from({ length: rows }, () => new Array<number>(cols).fill(0));
        const free = Array.from({ length: N }, (_, i) => i);
        let s = 0;
        for (let label = 1; label <= Math.min(k, Math.floor(N / 2)); label++)
          for (let t = 0; t < 2; t++) {
            const i = free.splice(seed[s++ % seed.length] % free.length, 1)[0];
            cells[Math.floor(i / cols)][i % cols] = label;
          }
        return inst(cells);
      });
    fc.assert(
      fc.property(arb, (p) => {
        const s = solveNumberlink(p);
        expect(s !== null).toBe(brute(p));
        if (s) expect(verifyNumberlink(p, s)).toBe(true);
      }),
      { numRuns: 400, seed: 3 },
    );
  });

  test('スキーマは数字が2つずつでない盤面を拒否する', () => {
    expect(numberlinkProblem.schema.safeParse(inst([[1, 0], [0, 0]])).success).toBe(false);
    expect(numberlinkProblem.schema.safeParse(inst([[1, 2], [2, 1]])).success).toBe(true);
  });
});
