/** 回路SAT・0-1整数計画の検証器とソルバーを、手で作った例で確かめる */
import { describe, expect, test } from 'vitest';
import { circuitSatProblem, type CircuitInstance } from './circuit-sat';
import { zeroOneIlpProblem } from './0-1-integer-programming';
import { TooLargeError } from '../errors';

describe('回路SAT', () => {
  // (x1 ∧ ¬x2)
  const yes: CircuitInstance = { numInputs: 2, gates: [{ op: 'not', inputs: ['x2'] }, { op: 'and', inputs: ['x1', 'g1'] }], output: 'g2' };
  // x1 ∧ ¬x1
  const no: CircuitInstance = { numInputs: 1, gates: [{ op: 'not', inputs: ['x1'] }, { op: 'and', inputs: ['x1', 'g1'] }], output: 'g2' };
  test('解ありと解なし', () => {
    expect(circuitSatProblem.solveSmall?.(yes)).toEqual([true, false]);
    expect(circuitSatProblem.solveSmall?.(no)).toBeNull();
  });
  test('verify は出力が 0 になる入力・長さの違う入力を拒否する', () => {
    expect(circuitSatProblem.verify(yes, [true, true])).toBe(false);
    expect(circuitSatProblem.verify(yes, [true])).toBe(false);
  });
  test('スキーマ：後ろのゲートを入力にする（閉路になりうる）・入力2本の NOT・存在しない線を拒否', () => {
    const bad = (c: CircuitInstance) => circuitSatProblem.schema.safeParse(c).success;
    expect(bad(yes)).toBe(true);
    expect(bad({ numInputs: 1, gates: [{ op: 'or', inputs: ['g1'] }], output: 'g1' })).toBe(false);
    expect(bad({ numInputs: 2, gates: [{ op: 'not', inputs: ['x1', 'x2'] }], output: 'g1' })).toBe(false);
    expect(bad({ numInputs: 1, gates: [{ op: 'and', inputs: ['x2'] }], output: 'g1' })).toBe(false);
    expect(bad({ numInputs: 1, gates: [{ op: 'and', inputs: ['x1'] }], output: 'g2' })).toBe(false);
  });
  test('入力が多すぎる回路は総当たりせずに断る', () => {
    const big: CircuitInstance = { numInputs: 30, gates: [{ op: 'and', inputs: ['x1'] }], output: 'g1' };
    expect(() => circuitSatProblem.solveSmall?.(big)).toThrow(TooLargeError);
  });
});

describe('0-1整数計画', () => {
  // x1 + x2 ≥ 1、−x1 − x2 ≥ −1（ちょうど一方が 1）
  const yes = { numVars: 2, constraints: [{ coeffs: [1, 1], rhs: 1 }, { coeffs: [-1, -1], rhs: -1 }] };
  // x1 ≥ 1、−x1 ≥ 0
  const no = { numVars: 1, constraints: [{ coeffs: [1], rhs: 1 }, { coeffs: [-1], rhs: 0 }] };
  test('解ありと解なし', () => {
    const x = zeroOneIlpProblem.solveSmall?.(yes);
    expect(x).not.toBeNull();
    expect(zeroOneIlpProblem.verify(yes, x!)).toBe(true);
    expect(zeroOneIlpProblem.solveSmall?.(no)).toBeNull();
  });
  test('verify は 0・1 以外の値・制約を破る値を拒否する', () => {
    expect(zeroOneIlpProblem.verify(yes, [1, 1])).toBe(false);
    expect(zeroOneIlpProblem.verify(yes, [2, -1])).toBe(false);
    expect(zeroOneIlpProblem.verify(yes, [0.5, 0.5])).toBe(false);
  });
  test('スキーマ：係数の数が変数の数と違う制約を拒否', () => {
    expect(zeroOneIlpProblem.schema.safeParse({ numVars: 2, constraints: [{ coeffs: [1], rhs: 0 }] }).success).toBe(false);
    expect(zeroOneIlpProblem.schema.safeParse({ numVars: 1, constraints: [{ coeffs: [1.5], rhs: 0 }] }).success).toBe(false);
  });
});
