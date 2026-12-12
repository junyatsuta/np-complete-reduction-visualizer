import { z } from 'zod';
import type { ElementRef, ProblemDef } from '../../types';
import { TooLargeError } from '../../errors';

/**
 * 回路充足可能性（回路SAT）：AND・OR・NOT のゲートでできた論理回路に、
 * 出力を 1（真）にする入力の割り当てがあるか。
 *
 * 線（ワイヤ）の名前は、入力が x1, x2, …、ゲートの出力が g1, g2, …。
 * ゲート g_j の入力に使えるのは、回路の入力と g_1 … g_{j−1} だけ（並び順がそのまま評価の順になり、閉路ができない）。
 */
export type GateOp = 'and' | 'or' | 'not';
export interface Gate {
  op: GateOp;
  inputs: string[];
}
export interface CircuitInstance {
  numInputs: number;
  gates: Gate[];
  /** 出力の線 */
  output: string;
}
/** 入力 x_{i+1} の値 */
export type CircuitCertificate = boolean[];

export const inputWire = (i: number): string => `x${i}`;
export const gateWire = (j: number): string => `g${j}`;
/** 線 from がゲート to の入力になっていることを表す辺の ID */
export const wireId = (from: string, to: string): string => `${from}>${to}`;

const MAX_GATES = 5000;
const SOLVE_MAX_INPUTS = 20;

function wireIndex(c: CircuitInstance, w: string): { kind: 'x' | 'g'; i: number } | null {
  const m = /^([xg])([1-9][0-9]*)$/.exec(w);
  if (!m) return null;
  const i = Number(m[2]);
  if (m[1] === 'x') return i <= c.numInputs ? { kind: 'x', i } : null;
  return i <= c.gates.length ? { kind: 'g', i } : null;
}

export const circuitSchema = z
  .object({
    numInputs: z.number().int().min(1).max(5000),
    gates: z
      .array(z.object({ op: z.enum(['and', 'or', 'not']), inputs: z.array(z.string().max(16)).min(1).max(5000) }))
      .min(1)
      .max(MAX_GATES),
    output: z.string().max(16),
  })
  .superRefine((c, ctx) => {
    c.gates.forEach((g, j) => {
      if (g.op === 'not' && g.inputs.length !== 1) ctx.addIssue({ code: 'custom', message: `gate g${j + 1}: NOT takes one input` });
      for (const w of g.inputs) {
        const ix = wireIndex(c, w);
        // 自分より前のゲートか、回路の入力だけ
        if (!ix || (ix.kind === 'g' && ix.i > j)) ctx.addIssue({ code: 'custom', message: `gate g${j + 1}: bad input ${w}` });
      }
      if (new Set(g.inputs).size !== g.inputs.length) ctx.addIssue({ code: 'custom', message: `gate g${j + 1}: repeated input` });
    });
    if (!wireIndex(c, c.output)) ctx.addIssue({ code: 'custom', message: 'bad output' });
  }) as z.ZodType<CircuitInstance>;

/** すべての線の値（入力 → ゲートの順に評価する） */
export function wireValues(c: CircuitInstance, a: CircuitCertificate): Map<string, boolean> {
  const val = new Map<string, boolean>();
  for (let i = 1; i <= c.numInputs; i++) val.set(inputWire(i), a[i - 1] === true);
  c.gates.forEach((g, j) => {
    const xs = g.inputs.map((w) => val.get(w) === true);
    val.set(gateWire(j + 1), g.op === 'and' ? xs.every(Boolean) : g.op === 'or' ? xs.some(Boolean) : !xs[0]);
  });
  return val;
}

export function verifyCircuit(c: CircuitInstance, a: unknown): boolean {
  if (!Array.isArray(a) || a.length !== c.numInputs || a.some((v) => typeof v !== 'boolean')) return false;
  return wireValues(c, a as boolean[]).get(c.output) === true;
}

export function solveCircuitSmall(c: CircuitInstance): CircuitCertificate | null {
  if (c.numInputs > SOLVE_MAX_INPUTS) throw new TooLargeError(`circuit-sat: too many inputs (${c.numInputs})`);
  const n = c.numInputs;
  const a = new Array<boolean>(n).fill(false);
  for (let mask = 0; mask < 2 ** n; mask++) {
    for (let i = 0; i < n; i++) a[i] = ((mask >> i) & 1) === 1;
    if (wireValues(c, a).get(c.output) === true) return [...a];
  }
  return null;
}

export function circuitRefs(c: CircuitInstance): ElementRef[] {
  const out: ElementRef[] = [];
  for (let i = 1; i <= c.numInputs; i++) out.push({ kind: 'vertex', id: inputWire(i) });
  c.gates.forEach((g, j) => {
    out.push({ kind: 'vertex', id: gateWire(j + 1) });
    for (const w of g.inputs) out.push({ kind: 'edge', id: wireId(w, gateWire(j + 1)) });
  });
  out.push({ kind: 'param', id: 'output' });
  return out;
}

const wireCount = (c: CircuitInstance) => c.gates.reduce((s, g) => s + g.inputs.length, 0);

export const circuitSatProblem: ProblemDef<CircuitInstance, CircuitCertificate> = {
  id: 'circuit-sat',
  name: { ja: '回路充足可能性問題（回路SAT）', en: 'Circuit Satisfiability (Circuit-SAT)' },
  category: 'logic',
  shape: 'circuit',
  summary: {
    ja: 'AND・OR・NOT でできた論理回路の出力を 1 にする入力があるか',
    en: 'Is there an input that makes an AND/OR/NOT circuit output 1?',
  },
  schema: circuitSchema,
  verify: verifyCircuit,
  solveSmall: (c) => solveCircuitSmall(c),
  size: (c) => c.numInputs + c.gates.length + wireCount(c),
  refs: circuitRefs,
  stats: (c) => [
    { label: { ja: '入力', en: 'Inputs' }, value: c.numInputs },
    { label: { ja: 'ゲート', en: 'Gates' }, value: c.gates.length },
    { label: { ja: '配線', en: 'Wires' }, value: wireCount(c) },
  ],
};
