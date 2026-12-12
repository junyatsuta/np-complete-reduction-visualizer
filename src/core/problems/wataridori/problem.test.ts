import { describe, expect, test } from 'vitest';
import fc from 'fast-check';
import { solveWataridori, verifyWataridori, wataridoriProblem, wataridoriRegionCount, wataridoriSchema, type WataridoriInstance } from './index';

/** 文字列から盤面を作る。regions は領域の文字、circles は '.' が丸なし、'o' が数字のない丸、数字はその数の丸 */
function board(regions: string[], circles: string[]): WataridoriInstance {
  const ids = new Map<string, number>();
  return {
    rows: regions.length,
    cols: regions[0].length,
    regions: regions.map((row) => [...row].map((ch) => ids.get(ch) ?? (ids.set(ch, ids.size), ids.size - 1))),
    circles: circles.map((row) => [...row].map((ch) => (ch === '.' ? -1 : ch === 'o' ? 0 : Number(ch)))),
  };
}

/** 総当たり：番号の小さい丸から順に、まだ組になっていない丸への線をすべて試す */
function bruteForce(p: WataridoriInstance): boolean {
  const { rows, cols } = p;
  const N = rows * cols;
  const circ = (x: number) => p.circles[Math.floor(x / cols)][x % cols];
  const used = new Uint8Array(N);
  const nb = (x: number) => {
    const r = Math.floor(x / cols);
    const c = x % cols;
    return [r > 0 ? x - cols : -1, r < rows - 1 ? x + cols : -1, c > 0 ? x - 1 : -1, c < cols - 1 ? x + 1 : -1].filter((y) => y >= 0);
  };
  const ok = (path: number[]) => {
    const a = circ(path[0]);
    const b = circ(path[path.length - 1]);
    if (a > 0 && b > 0 && a !== b) return false;
    const n = wataridoriRegionCount(p, path);
    return n !== null && (Math.max(a, b) === 0 || n === Math.max(a, b));
  };
  const solve = (): boolean => {
    let s = -1;
    for (let x = 0; x < N; x++)
      if (circ(x) >= 0 && !used[x]) {
        s = x;
        break;
      }
    if (s < 0) return true;
    used[s] = 1;
    const path = [s];
    const dfs = (x: number): boolean => {
      for (const y of nb(x)) {
        if (used[y]) continue;
        path.push(y);
        used[y] = 1;
        if (circ(y) >= 0) {
          if (ok(path) && solve()) return true;
        } else if (dfs(y)) return true;
        used[y] = 0;
        path.pop();
      }
      return false;
    };
    const found = dfs(s);
    if (!found) used[s] = 0;
    return found;
  };
  return solve();
}

describe('ワタリドリ', () => {
  test('数字は通る領域の数', () => {
    const p = board(['aab', 'ccb'], ['2..', '..2']);
    // (0,0) → (0,1) → (0,2) → (1,2)：領域 a, b の2つ
    expect(verifyWataridori(p, { paths: [[0, 1, 2, 5]] })).toBe(true);
    // (0,0) → (1,0) → (1,1) → (1,2)：領域 a, c, b の3つ
    expect(verifyWataridori(p, { paths: [[0, 3, 4, 5]] })).toBe(false);
    expect(solveWataridori(p)).not.toBeNull();
  });

  test('同じ領域に戻ってはいけない', () => {
    // a の中を通り、b に出て、また a に戻る線しかない
    const p = board(['aaa', 'aba', 'aaa'], ['...', '...', '...']);
    p.circles[0][0] = 0;
    p.circles[2][0] = 0;
    expect(verifyWataridori(p, { paths: [[0, 3, 6]] })).toBe(true);
    const q = board(['aba', 'aba', 'aaa'], ['2.2', '...', '...']);
    // (0,0) → (0,1) → (0,2)：a, b, a に戻るので不可。下を回ると a だけで 1 になる
    expect(verifyWataridori(q, { paths: [[0, 1, 2]] })).toBe(false);
    expect(solveWataridori(q)).toBeNull();
    expect(bruteForce(q)).toBe(false);
  });

  test('すべての丸を組にする・丸を通り抜けない', () => {
    const p = board(['aaa'], ['o1o']);
    expect(solveWataridori(p)).toBeNull();
    const q = board(['aaaa'], ['oo11']);
    expect(verifyWataridori(q, { paths: [[0, 1], [2, 3]] })).toBe(true);
    expect(verifyWataridori(q, { paths: [[0, 1]] })).toBe(false);
  });

  test('つながっていない領域は受け付けない', () => {
    expect(wataridoriSchema.safeParse(board(['aba'], ['...'])).success).toBe(false);
    expect(wataridoriSchema.safeParse(board(['abb'], ['...'])).success).toBe(true);
  });

  test('ソルバーの答えは総当たりと一致し、解は検証を通る', () => {
    const arb = fc
      .record({
        rows: fc.integer({ min: 1, max: 3 }),
        cols: fc.integer({ min: 2, max: 4 }),
      })
      .chain(({ rows, cols }) =>
        fc.record({
          rows: fc.constant(rows),
          cols: fc.constant(cols),
          raw: fc.array(fc.integer({ min: 0, max: 2 }), { minLength: rows * cols, maxLength: rows * cols }),
          circ: fc.array(fc.integer({ min: -4, max: 3 }), { minLength: rows * cols, maxLength: rows * cols }),
        }),
      );
    const samples = fc.sample(arb, { numRuns: 400, seed: 5 });
    let solvable = 0;
    for (const { rows, cols, raw, circ } of samples) {
      // 同じ数のつながった部分ごとに領域にする
      const regions = Array.from({ length: rows }, () => new Array<number>(cols).fill(-1));
      let next = 0;
      for (let s = 0; s < rows * cols; s++) {
        if (regions[Math.floor(s / cols)][s % cols] >= 0) continue;
        const stack = [s];
        regions[Math.floor(s / cols)][s % cols] = next;
        while (stack.length) {
          const x = stack.pop() as number;
          const r = Math.floor(x / cols);
          const c = x % cols;
          for (const [rr, cc] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
            if (rr < 0 || cc < 0 || rr >= rows || cc >= cols || regions[rr][cc] >= 0 || raw[rr * cols + cc] !== raw[x]) continue;
            regions[rr][cc] = next;
            stack.push(rr * cols + cc);
          }
        }
        next++;
      }
      const p: WataridoriInstance = {
        rows,
        cols,
        regions,
        circles: Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => Math.max(-1, circ[r * cols + c]))),
      };
      expect(wataridoriSchema.safeParse(p).success).toBe(true);
      const sol = solveWataridori(p);
      expect(sol !== null).toBe(bruteForce(p));
      if (sol) {
        solvable++;
        expect(verifyWataridori(p, sol)).toBe(true);
      }
    }
    expect(solvable).toBeGreaterThan(30);
  });

  test('solveSmall は大きすぎる盤面を断る', () => {
    const big = { rows: 200, cols: 200, regions: Array.from({ length: 200 }, () => new Array<number>(200).fill(0)), circles: Array.from({ length: 200 }, () => new Array<number>(200).fill(-1)) };
    expect(() => wataridoriProblem.solveSmall!(big)).toThrow();
  });
});
