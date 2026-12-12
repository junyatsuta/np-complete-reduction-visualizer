/** Karp 1972 の帰着で共通に使う小さな道具（入力の図のラベル・配置の引き継ぎ） */
import type { LayoutHint, Point } from '../types';

/** 入力の図での頂点の表示名（入力の配置にラベルがなければ ID のまま） */
export function vertexLabel(layout: LayoutHint | undefined, v: string): string {
  return layout?.type === 'positions' ? (layout.labels?.[v] ?? v) : v;
}

export const edgeLabel = (layout: LayoutHint | undefined, u: string, v: string): string => `{${vertexLabel(layout, u)}, ${vertexLabel(layout, v)}}`;

/** 入力の配置（なければ円形）。頂点の座標を返す */
export function inputPositions(layout: LayoutHint | undefined, vertices: string[]): Record<string, Point> {
  if (layout?.type === 'positions' && vertices.every((v) => layout.positions[v])) return layout.positions;
  const n = vertices.length;
  const r = Math.max(2.6, n / 2.4);
  return Object.fromEntries(
    vertices.map((v, i) => [v, { x: r * Math.cos((2 * Math.PI * i) / n - Math.PI / 2), y: r * Math.sin((2 * Math.PI * i) / n - Math.PI / 2) }]),
  );
}

/** 入力の配置に、ラベルを入力の図と同じにして引き継ぐ */
export function keepLayout(layout: LayoutHint | undefined, vertices: string[]): LayoutHint {
  return {
    type: 'positions',
    positions: inputPositions(layout, vertices),
    labels: Object.fromEntries(vertices.map((v) => [v, vertexLabel(layout, v)])),
  };
}
