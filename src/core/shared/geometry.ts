/** 平面の線分の計算（平面グラフの直線描画の確認に使う） */
import type { Point } from '../types';

const cross = (o: Point, a: Point, b: Point): number => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

/** 誤差の目安（座標の大きさに対して十分小さい値） */
export const GEOM_EPS = 1e-9;

/** 点 p が線分 ab の内部（端点を除く）にあるか */
export function pointInsideSegment(p: Point, a: Point, b: Point, eps = GEOM_EPS): boolean {
  if (Math.abs(cross(a, b, p)) > eps * Math.max(1, Math.hypot(b.x - a.x, b.y - a.y))) return false;
  const t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / ((b.x - a.x) ** 2 + (b.y - a.y) ** 2);
  return t > eps && t < 1 - eps;
}

/**
 * 線分 ab と cd の交点のパラメータ（a + t(b − a) = c + u(d − c)）。
 * 内部どうしで交わるときだけ返す（端点での接触や平行は null）。
 */
export function properCrossing(a: Point, b: Point, c: Point, d: Point, eps = GEOM_EPS): { t: number; u: number; at: Point } | null {
  const rx = b.x - a.x;
  const ry = b.y - a.y;
  const sx = d.x - c.x;
  const sy = d.y - c.y;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < eps) return null;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den;
  const u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den;
  if (t <= eps || t >= 1 - eps || u <= eps || u >= 1 - eps) return null;
  return { t, u, at: { x: a.x + t * rx, y: a.y + t * ry } };
}

/** 点 p と線分 ab の距離 */
export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const len2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / len2));
  return Math.hypot(p.x - (a.x + t * (b.x - a.x)), p.y - (a.y + t * (b.y - a.y)));
}

/**
 * 直線で描いたグラフが平面的か（辺どうしが交わらず、頂点が辺の途中に乗っていない）。
 * 交わる辺の組を1つ返す。なければ null。
 */
export function findDrawingConflict(
  vertices: readonly string[],
  edges: readonly (readonly [string, string])[],
  pos: Readonly<Record<string, Point>>,
): string | null {
  for (let i = 0; i < edges.length; i++) {
    const [a, b] = edges[i];
    for (const v of vertices) if (v !== a && v !== b && pointInsideSegment(pos[v], pos[a], pos[b])) return `vertex ${v} on edge ${a}-${b}`;
    for (let j = i + 1; j < edges.length; j++) {
      const [c, d] = edges[j];
      if (a === c || a === d || b === c || b === d) continue;
      if (properCrossing(pos[a], pos[b], pos[c], pos[d])) return `edges ${a}-${b} and ${c}-${d} cross`;
    }
  }
  return null;
}
