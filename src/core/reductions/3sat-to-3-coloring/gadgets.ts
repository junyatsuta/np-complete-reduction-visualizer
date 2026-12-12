/** 3-SAT → 3彩色のガジェット（パレット三角形・変数三角形・OR ガジェット） */
import type { Edge } from '../../shared/graph';

export const T = 'T';
export const F = 'F';
export const B = 'B';

export const posVertex = (i: number): string => `x${i}`;
export const negVertex = (i: number): string => `nx${i}`;
export const literalVertex = (lit: number): string => (lit > 0 ? posVertex(lit) : negVertex(-lit));

export const GADGET_PARTS = ['p1', 'q1', 'r1', 'p2', 'q2', 'o'] as const;
export type GadgetPart = (typeof GADGET_PARTS)[number];
export const gadgetVertex = (j: number, part: GadgetPart): string => `g${j}:${part}`;

/** 節のリテラルを3つの入力にそろえる（短い節は最後のリテラルを繰り返す） */
export function clauseInputs(clause: number[]): [string, string, string] {
  const padded = [...clause];
  while (padded.length < 3) padded.push(padded[padded.length - 1]);
  return [literalVertex(padded[0]), literalVertex(padded[1]), literalVertex(padded[2])];
}

/**
 * 節 j の OR ガジェット。2つの OR ゲートをつなぎ、出力 o を F と B に結んで o = T を強制する。
 * ゲート (a, b) → r：a–p, b–q, p–q, p–r, q–r。a, b がともに F なら r は F しかとれない。
 */
export function orGadgetEdges(j: number, clause: number[]): Edge[] {
  const [a, b, c] = clauseInputs(clause);
  const v = (p: GadgetPart) => gadgetVertex(j, p);
  return [
    [a, v('p1')],
    [b, v('q1')],
    [v('p1'), v('q1')],
    [v('p1'), v('r1')],
    [v('q1'), v('r1')],
    [v('r1'), v('p2')],
    [c, v('q2')],
    [v('p2'), v('q2')],
    [v('p2'), v('o')],
    [v('q2'), v('o')],
    [v('o'), F],
    [v('o'), B],
  ];
}
