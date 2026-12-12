import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { planar3SatToNumberlinkNoncovering as red } from '.';
import { solveNumberlink } from '../../problems/numberlink';
import { numberlinkNoncoveringProblem } from '../../problems/numberlink-noncovering';
import { planar3SatProblem, type Planar3SatInstance } from '../../problems/planar-3sat';
import { arbPlanar3Sat } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';
import { buildNoncoveringBoard } from './layout';

describeReduction(red, planar3SatProblem, numberlinkNoncoveringProblem, arbPlanar3Sat(3, 3), {
  maxRuns: 60,
  timeout: 600_000,
  maxSize: (f) => (25 + 10 * f.clauses.length) * (40 * (f.numVars + 3 * f.clauses.length) + 20),
});

const F = (numVars: number, clauses: number[][], sides: ('above' | 'below')[]): Planar3SatInstance => ({ numVars, clauses, sides });

describe('盤面の形', () => {
  test('通路は、上の側（上の口と上の節）と下の側に分かれ、数字のマスを通らずには行き来できない', () => {
    for (const f of fc.sample(arbPlanar3Sat(3, 3), { numRuns: 40, seed: 3 })) {
      const b = buildNoncoveringBoard(f.numVars, f.clauses, f.sides);
      const { rows, cols, cells } = b.instance;
      const free = (x: number) => cells[Math.floor(x / cols)][x % cols] === 0;
      for (const l of b.links) {
        // 上回りの途中のマスから、数字を通らずに下回りの途中のマスへ行けない
        const start = l.upper[1];
        const seen = new Set([start]);
        const st = [start];
        while (st.length) {
          const x = st.pop() as number;
          const r = Math.floor(x / cols);
          const c = x % cols;
          for (const y of [r > 0 ? x - cols : -1, r < rows - 1 ? x + cols : -1, c > 0 ? x - 1 : -1, c < cols - 1 ? x + 1 : -1])
            if (y >= 0 && free(y) && !seen.has(y)) {
              seen.add(y);
              st.push(y);
            }
        }
        expect(seen.has(l.lower[1])).toBe(false);
      }
    }
  });
});

describe('盤面全体を解く', () => {
  test.each([
    F(1, [[1], [-1]], ['above', 'below']),
    F(1, [[1], [-1]], ['above', 'above']),
    F(1, [[-1], [1]], ['below', 'below']),
    F(2, [[1, 2], [-1, 2], [1, -2], [-1, -2]], ['above', 'below', 'above', 'below']),
    F(3, [[1, 2, 3], [-1], [-2], [-3]], ['above', 'below', 'below', 'below']),
    F(3, [[1, 2, 3], [-2], [-1], [-3]], ['above', 'above', 'below', 'below']),
    F(3, [[-1, -2, -3], [1], [2], [3]], ['below', 'above', 'below', 'above']),
  ])('満たせない式 %# の盤面には解がない', (f) => {
    expect(planar3SatProblem.schema.safeParse(f).success).toBe(true);
    expect(planar3SatProblem.solveSmall?.(f)).toBeNull();
    const { instance } = red.reduce(f);
    expect(solveNumberlink(instance, { cover: false, budget: 20_000_000 })).toBeNull();
  }, 600_000);

  test.each([
    F(3, [[1, 2, 3]], ['above']),
    F(3, [[-1, 2, -3]], ['below']),
    F(3, [[1, -2, 3], [-1, 2]], ['above', 'below']),
    F(2, [[1, -2]], ['above']),
    F(1, [[-1]], ['below']),
  ])('式 %# で、満たす割り当てだけが盤面の解に送れ、解から元の割り当てに戻る', (f) => {
    const { instance } = red.reduce(f);
    for (let mask = 0; mask < 1 << f.numVars; mask++) {
      const a = Array.from({ length: f.numVars }, (_, i) => (mask & (1 << i)) !== 0);
      const push = () => red.pushCertificate!(f, instance, a);
      if (planar3SatProblem.verify(f, a)) {
        const cert = push();
        expect(numberlinkNoncoveringProblem.verify(instance, cert)).toBe(true);
        const back = red.liftCertificate(f, instance, cert);
        for (const v of new Set(f.clauses.flat().map(Math.abs))) expect(back[v - 1]).toBe(a[v - 1]);
      } else expect(push).toThrow();
    }
  });
});
