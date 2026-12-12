/**
 * 平面3彩色の交差ガジェット（Garey, Johnson & Stockmeyer 1976 §2。
 * 図は Erickson『Algorithms』(2019) Figure 12.26(a) で確かめた）。
 *
 * 13 頂点・24 辺の平面グラフで、外周の4つの端子 N・E・S・W について、
 * どの3彩色でも 色(N) = 色(S)、色(W) = 色(E) になり、(色(N), 色(W)) の 9 通りすべてが実現できる。
 * 座標は W → E が x 軸の正、N → S が y 軸の正。
 */
import type { Point } from '../../types';

export type Terminal = 'N' | 'E' | 'S' | 'W';
export type Inner = 'NE' | 'SE' | 'SW' | 'NW' | 'a' | 'b' | 'c' | 'd' | 'e';
export type GadgetVertex = Terminal | Inner;

export const TERMINALS: Terminal[] = ['N', 'E', 'S', 'W'];
export const INNER: Inner[] = ['NE', 'SE', 'SW', 'NW', 'a', 'b', 'c', 'd', 'e'];

export const GADGET_POS: Record<GadgetVertex, Point> = {
  N: { x: 0, y: -1 },
  NE: { x: 0.68, y: -0.68 },
  E: { x: 1, y: 0 },
  SE: { x: 0.68, y: 0.68 },
  S: { x: 0, y: 1 },
  SW: { x: -0.68, y: 0.68 },
  W: { x: -1, y: 0 },
  NW: { x: -0.68, y: -0.68 },
  a: { x: 0.15, y: -0.39 },
  b: { x: -0.39, y: -0.15 },
  c: { x: 0, y: 0 },
  d: { x: 0.39, y: 0.15 },
  e: { x: -0.15, y: 0.39 },
};

export const GADGET_EDGES: [GadgetVertex, GadgetVertex][] = [
  // 外周の八角形
  ['N', 'NE'],
  ['NE', 'E'],
  ['E', 'SE'],
  ['SE', 'S'],
  ['S', 'SW'],
  ['SW', 'W'],
  ['W', 'NW'],
  ['NW', 'N'],
  // 外周から内側へ
  ['N', 'a'],
  ['NE', 'a'],
  ['NW', 'b'],
  ['W', 'b'],
  ['E', 'd'],
  ['SE', 'd'],
  ['SW', 'e'],
  ['S', 'e'],
  // 内側
  ['a', 'b'],
  ['b', 'c'],
  ['b', 'e'],
  ['a', 'c'],
  ['a', 'd'],
  ['c', 'd'],
  ['c', 'e'],
  ['d', 'e'],
];

/** 13 頂点の3彩色をすべて列挙（12 通り）。解を送る向きで、端子の色に合うものを選ぶ */
export function gadgetColorings(): Record<GadgetVertex, number>[] {
  const vs: GadgetVertex[] = [...TERMINALS, ...INNER];
  const adj = new Map<GadgetVertex, GadgetVertex[]>(vs.map((v) => [v, []]));
  for (const [u, v] of GADGET_EDGES) {
    adj.get(u)?.push(v);
    adj.get(v)?.push(u);
  }
  const out: Record<GadgetVertex, number>[] = [];
  const col = new Map<GadgetVertex, number>();
  const go = (i: number) => {
    if (i === vs.length) {
      out.push(Object.fromEntries(col) as Record<GadgetVertex, number>);
      return;
    }
    const v = vs[i];
    for (let c = 0; c < 3; c++) {
      if ((adj.get(v) ?? []).some((u) => col.get(u) === c)) continue;
      col.set(v, c);
      go(i + 1);
      col.delete(v);
    }
  };
  go(0);
  return out;
}
