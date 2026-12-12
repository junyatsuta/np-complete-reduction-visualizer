/** 3-SAT の「節ごとにリテラルを頂点にする」帰着（独立集合・クリーク）の共通部品 */
import type { ElementRef, LayoutGroup, Point } from '../types';
import { formatLiteral, literalId, literalValue, type Assignment, type Cnf } from '../shared/cnf';

export interface LiteralVertex {
  id: string;
  clause: number; // 1始まり
  index: number; // 1始まり
  literal: number;
}

export function literalVertices(f: Cnf): LiteralVertex[] {
  return f.clauses.flatMap((c, j) => c.map((literal, k) => ({ id: literalId(j + 1, k + 1), clause: j + 1, index: k + 1, literal })));
}

/** 節の中でのリテラル頂点の相対位置（三角形） */
export function triangleOffset(index: number, size: number): Point {
  if (size === 1) return { x: 0, y: 0 };
  if (size === 2) return { x: index === 1 ? -0.7 : 0.7, y: 0 };
  if (size > 3) {
    // 4つ以上（SAT の長い節）は正多角形に並べる。隣の頂点との間隔が三角形とほぼ同じになる半径
    const r = 0.8 / Math.sin(Math.PI / size);
    const ang = -Math.PI / 2 + (2 * Math.PI * (index - 1)) / size;
    return { x: r * Math.cos(ang), y: r * Math.sin(ang) };
  }
  return [
    { x: 0, y: -0.75 },
    { x: -0.8, y: 0.55 },
    { x: 0.8, y: 0.55 },
  ][index - 1];
}

export function literalLabels(vs: LiteralVertex[]): Record<string, string> {
  return Object.fromEntries(vs.map((v) => [v.id, formatLiteral(v.literal)]));
}

export function clauseGroups(f: Cnf, vs: LiteralVertex[]): LayoutGroup[] {
  return f.clauses.map((_, j) => ({
    id: `c${j + 1}`,
    label: `C${j + 1}`,
    members: vs.filter((v) => v.clause === j + 1).map((v) => v.id),
  }));
}

/** 選ばれたリテラル頂点から変数の割り当てを作る（選ばれなかった変数は偽） */
export function assignmentFromLiterals(f: Cnf, vs: LiteralVertex[], chosen: string[]): Assignment {
  const byId = new Map(vs.map((v) => [v.id, v]));
  const a = new Array<boolean>(f.numVars).fill(false);
  for (const id of chosen) {
    const v = byId.get(id);
    if (v) a[Math.abs(v.literal) - 1] = v.literal > 0;
  }
  return a;
}

/** 割り当てから、各節で最初に真になるリテラル頂点を1つずつ選ぶ */
export function literalsFromAssignment(f: Cnf, vs: LiteralVertex[], a: Assignment): string[] {
  const out: string[] = [];
  for (let j = 1; j <= f.clauses.length; j++) {
    const v = vs.find((x) => x.clause === j && literalValue(x.literal, a));
    if (v) out.push(v.id);
  }
  return out;
}

export const vertexRefs = (ids: string[]): ElementRef[] => ids.map((id) => ({ kind: 'vertex', id }));
