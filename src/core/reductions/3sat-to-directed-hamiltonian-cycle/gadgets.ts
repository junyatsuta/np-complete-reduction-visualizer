/**
 * Sipser の 3SAT → HAMPATH の構成を閉路版にしたもの。
 * 変数 xᵢ ごとに「ダイヤモンド」：上の頂点 dᵢ、下の頂点 dᵢ₊₁、その間に 3m+1 頂点の横一列（双方向につながる）。
 * 列を左→右に通れば xᵢ = 真、右→左なら偽。
 */
import type { Edge } from '../../shared/graph';

export const diamondTop = (i: number): string => `d${i}`;
export const rowVertex = (i: number, p: number): string => `r${i}:${p}`;
export const clauseVertex = (j: number): string => `c${j}`;
export const rowLength = (m: number): number => 3 * m + 1;
/** 節 j（1始まり）に対応する列内の位置の組 (a, b)。a が左、b が右 */
export const clauseSlot = (j: number): [number, number] => [3 * (j - 1) + 1, 3 * (j - 1) + 2];

/** 変数 i のダイヤモンドの辺（上下の頂点との辺と、横一列の往復の辺） */
export function diamondArcs(i: number, m: number): Edge[] {
  const last = rowLength(m) - 1;
  const arcs: Edge[] = [
    [diamondTop(i), rowVertex(i, 0)],
    [diamondTop(i), rowVertex(i, last)],
    [rowVertex(i, 0), diamondTop(i + 1)],
    [rowVertex(i, last), diamondTop(i + 1)],
  ];
  for (let p = 0; p < last; p++) {
    arcs.push([rowVertex(i, p), rowVertex(i, p + 1)], [rowVertex(i, p + 1), rowVertex(i, p)]);
  }
  return arcs;
}

/** 節 j の頂点への寄り道の辺。正リテラルは a→c→b（左→右で通れる）、負リテラルは b→c→a */
export function clauseArcs(j: number, clause: number[]): Edge[] {
  const [a, b] = clauseSlot(j);
  const c = clauseVertex(j);
  return clause.flatMap((lit): Edge[] => {
    const i = Math.abs(lit);
    return lit > 0
      ? [
          [rowVertex(i, a), c],
          [c, rowVertex(i, b)],
        ]
      : [
          [rowVertex(i, b), c],
          [c, rowVertex(i, a)],
        ];
  });
}
