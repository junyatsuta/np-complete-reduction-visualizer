/**
 * Holyer 1981 の部品。
 * 反転部品（図1）：7頂点。外に出る辺は a, b（入力の組）、c, d（出力の組）、e（1本）。
 * 3色で塗ると、組 a, b と組 c, d のうちちょうど一方が同じ色になり、残りの3本はすべて違う色になる。
 */
import type { Edge } from '../../shared/graph';
import type { Point } from '../../types';

export const INVERTER_PARTS = ['A', 'B', 'C', 'D', 'E', 'M1', 'M2'] as const;
export type InverterPart = (typeof INVERTER_PARTS)[number];

/** 反転部品の中の8本の辺（図1） */
export const INVERTER_EDGES: readonly [InverterPart, InverterPart][] = [
  ['A', 'C'],
  ['A', 'M1'],
  ['C', 'M2'],
  ['E', 'M1'],
  ['E', 'M2'],
  ['M1', 'D'],
  ['M2', 'B'],
  ['B', 'D'],
];

/** 外に出る辺がつながる頂点：a → A, b → B, c → C, d → D, e → E */
export const INVERTER_PORT = { a: 'A', b: 'B', c: 'C', d: 'D', e: 'E' } as const;

/** 図1の位置（入力の組が左、出力の組が右、e が上）。中心を原点にした、幅2ほどの大きさ */
export const INVERTER_POS: Record<InverterPart, Point> = {
  A: { x: -0.85, y: -0.55 },
  C: { x: 0.85, y: -0.55 },
  E: { x: 0, y: -0.25 },
  M1: { x: -0.32, y: 0 },
  M2: { x: 0.32, y: 0 },
  B: { x: -0.85, y: 0.55 },
  D: { x: 0.85, y: 0.55 },
};

export const invVertex = (prefix: string, p: InverterPart): string => `${prefix}:${p}`;

export function inverterEdges(prefix: string): Edge[] {
  return INVERTER_EDGES.map(([p, q]) => [invVertex(prefix, p), invVertex(prefix, q)]);
}

/**
 * 節の部品の中心（図3）：7頂点の輪 T–L1–L2–B1–B2–R2–R1–T。
 * T 以外の6頂点に、3つの反転部品の出力の組がつながる。T から出る1本は残しておく。
 */
export const CORE_PARTS = ['T', 'L1', 'L2', 'B1', 'B2', 'R2', 'R1'] as const;
export type CorePart = (typeof CORE_PARTS)[number];
/** 節の k 番目（0 始まり）の入力の組がつながる2頂点 */
export const CORE_INPUTS: readonly [CorePart, CorePart][] = [
  ['L1', 'L2'],
  ['B1', 'B2'],
  ['R1', 'R2'],
];

export const coreVertex = (j: number, p: CorePart): string => `c${j}.${p}`;

export function coreEdges(j: number): Edge[] {
  return CORE_PARTS.map((p, i) => [coreVertex(j, p), coreVertex(j, CORE_PARTS[(i + 1) % CORE_PARTS.length])]);
}
