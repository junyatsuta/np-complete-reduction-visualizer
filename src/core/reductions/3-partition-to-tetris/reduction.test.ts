import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { threePartitionToTetris as red } from '.';
import { threePartitionProblem } from '../../problems/3-partition';
import { tetrisProblem } from '../../problems/tetris';
import { gridOf } from '../../problems/tetris/engine';
import { arbPartition } from '../../testing/arbitraries';
import { describeReduction } from '../../testing/reduction-harness';
import { buildTetris, normalize, satisfiesProperties } from './construct';

// テトリスの総当たりは、バケツ1つ（s = 1）の小さな盤面でしか終わらない。
// s = 1 の 3分割はいつも解があるので、解のない場合は下の「バケツ2つ」のテストで別に確かめる。
describeReduction(red, threePartitionProblem, tetrisProblem, arbPartition(3, 1, 6, 10), {
  maxRuns: 12,
  timeout: 120_000,
  maxSize: (a) => {
    const n = normalize(a);
    const T = Number(n.T);
    return (6 * T + 22 + 3 * n.s + 4) * (6 * n.s + 3) + 16 * n.s + 5 * n.s * T + (3 * T) / 2 + 6;
  },
});

const inst = (vs: number[], T: number) => ({ items: vs.map((v, i) => ({ id: `a${i + 1}`, value: BigInt(v) })), target: BigInt(T) });

describe('3分割 → テトリス', () => {
  test('論文 Fact 5.1・5.2：遊ぶ部分の空きマスと駒のマスの数が等しい（64s + 20sT + 6T + 24）', () => {
    fc.assert(
      fc.property(arbPartition(3, 3, 6, 14), (a) => {
        const b = buildTetris(a);
        const { s } = b.norm;
        const T = Number(b.norm.T);
        const g = gridOf(b.instance);
        let empty = 0;
        for (let r = 0; r < b.H; r++) for (let c = 0; c < g.cols; c++) if (!g.filled[r * g.cols + c]) empty++;
        expect(empty).toBe(64 * s + 20 * s * T + 6 * T + 24);
        expect(4 * b.instance.pieces.length).toBe(empty);
        expect(b.instance.pieces.length).toBe(16 * s + 5 * s * T + (3 * T) / 2 + 6);
      }),
      { numRuns: 40 },
    );
  });

  test('条件をそろえたあとは、T が偶数で、合計が T でない部分集合は T から 3s 以上離れる', () => {
    fc.assert(
      fc.property(arbPartition(3, 3, 6, 14), (a) => {
        const n = normalize(a);
        expect(satisfiesProperties(n.values, n.T, n.s)).toBe(true);
        expect(n.factor === 1n || n.factor === BigInt(4 * n.s)).toBe(true);
      }),
      { numRuns: 60 },
    );
  });

  test('バケツ2つ：解のある 3分割なら、意図した置き方で全行が消え、逆算すると元の解になる', () => {
    fc.assert(
      fc.property(arbPartition(3, 2, 6, 10), (a) => {
        const sa = threePartitionProblem.solveSmall?.(a) ?? null;
        if (sa === null) return;
        const b = red.reduce(a).instance;
        const cb = red.pushCertificate?.(a, b, sa) ?? [];
        expect(tetrisProblem.verify(b, cb)).toBe(true);
        expect(threePartitionProblem.verify(a, red.liftCertificate(a, b, cb))).toBe(true);
      }),
      { numRuns: 6, seed: 7 },
    );
  }, 300_000);

  test('バケツ2つ・解のない例：盤面と駒の列は論文の形どおり', () => {
    const a = inst([4, 4, 4, 4, 4, 6], 13);
    expect(threePartitionProblem.solveSmall?.(a)).toBeNull();
    const b = buildTetris(a);
    expect(b.norm.factor).toBe(8n);
    expect(b.instance.cols).toBe(15);
    expect(b.H).toBe(6 * 104 + 22);
    expect(tetrisProblem.schema.safeParse(b.instance).success).toBe(true);
  });

  test('ある数の駒を2つのバケツに分けた置き方は、検証を通らない（壊した解を拒否する）', () => {
    const a = inst([4, 4, 4], 12);
    const b = red.reduce(a).instance;
    const cb = red.pushCertificate?.(a, b, [['a1', 'a2', 'a3']]) ?? [];
    expect(tetrisProblem.verify(b, cb)).toBe(true);
    const broken = cb.map((p, i) => (i === 1 ? { ...p, c: p.c + 1 } : p));
    expect(tetrisProblem.verify(b, broken)).toBe(false);
  });
});
