import type { ElementRef, LayoutGroup, Point, ReductionDef } from '../../types';
import { eRef, vRef, type Edge } from '../../shared/graph';
import type { X3cInstance } from '../../problems/x3c';
import type { TrianglePartitionInstance } from '../../problems/partition-into-triangles';
import { REFS, firstAndRest, step } from '../helpers';

/** 集合 C_j の部品の頂点 a_j[1..9] */
export const gadgetVertex = (setId: string, k: number): string => `${setId}:a${k}`;

/**
 * 集合 {x, y, z} の部品（新しい9頂点・18辺）。
 * 選ぶとき：{x,a1,a2} {y,a4,a5} {z,a7,a8} {a3,a6,a9}。選ばないとき：{a1,a2,a3} {a4,a5,a6} {a7,a8,a9}
 */
function gadget(setId: string, members: string[]): { vertices: string[]; edges: Edge[]; chosen: string[][]; unchosen: string[][] } {
  const a = (k: number) => gadgetVertex(setId, k);
  const edges: Edge[] = [];
  const chosen: string[][] = [];
  const unchosen: string[][] = [];
  members.forEach((x, t) => {
    const [p, q, r] = [a(3 * t + 1), a(3 * t + 2), a(3 * t + 3)];
    edges.push([x, p], [x, q], [p, q], [p, r], [q, r]);
    chosen.push([x, p, q]);
    unchosen.push([p, q, r]);
  });
  edges.push([a(3), a(6)], [a(6), a(9)], [a(3), a(9)]);
  chosen.push([a(3), a(6), a(9)]);
  return { vertices: Array.from({ length: 9 }, (_, k) => a(k + 1)), edges, chosen, unchosen };
}

export const x3cToTrianglePartition: ReductionDef<X3cInstance, string[], TrianglePartitionInstance, string[][]> = {
  id: 'x3c-to-partition-into-triangles',
  from: 'x3c',
  to: 'partition-into-triangles',
  name: { ja: 'X3C → 三角形への分割', en: 'Exact Cover by 3-Sets → Partition into Triangles' },
  summary: {
    ja: '要素を頂点にし、3要素の集合ごとに9頂点・18辺の部品を足す。部品の分け方は「3つの要素を自分の三角形に取り込む（集合を選ぶ）」か「要素に触れない（選ばない）」の2通りだけ。',
    en: 'Make each element a vertex and add a 9-vertex, 18-edge gadget per 3-element set. The gadget can be split in only two ways: take its three elements into its own triangles (the set is chosen), or leave them alone (not chosen).',
  },
  blowup: { ja: '頂点 3q + 9|C|、辺 18|C|', en: '3q + 9|C| vertices, 18|C| edges' },
  references: [{ ...REFS.gareyJohnson1979, locator: '§3.2.2（局所置換の例）、[GT11] PARTITION INTO TRIANGLES（X3C から）' }],
  reduce(s) {
    const parts = s.sets.map((c) => gadget(c.id, c.members));
    const instance: TrianglePartitionInstance = {
      vertices: [...s.universe, ...parts.flatMap((p) => p.vertices)],
      edges: parts.flatMap((p) => p.edges),
    };
    // 配置：要素を上の行に並べ、部品を下の行に左から並べる（部品の中は三角形の形）
    const positions: Record<string, Point> = {};
    const labels: Record<string, string> = {};
    const groups: LayoutGroup[] = [];
    const W = 6.4;
    const SCALE = 1.35;
    const width = Math.max(s.universe.length * 1.6, s.sets.length * W);
    s.universe.forEach((u, i) => {
      positions[u] = { x: s.universe.length === 1 ? width / 2 : (i * (width - 2)) / Math.max(1, s.universe.length - 1) + 1, y: 0 };
      labels[u] = u;
    });
    // 部品の中の位置：3つの角（a1 a2 / a4 a5 / a7 a8）と真ん中の三角形（a3 a6 a9）
    const local: [number, number][] = [
      [0.2, 0],
      [1.2, 0],
      [0.9, 0.9],
      [3.8, 0],
      [2.8, 0],
      [3.1, 0.9],
      [1.5, 2.6],
      [2.5, 2.6],
      [2, 1.7],
    ];
    s.sets.forEach((c, j) => {
      const x0 = j * W + (width - s.sets.length * W) / 2;
      parts[j].vertices.forEach((v, k) => {
        positions[v] = { x: x0 + local[k][0] * SCALE, y: 4.6 + local[k][1] * SCALE };
        labels[v] = `a${k + 1}`;
      });
      groups.push({ id: c.id, label: `${c.id} = {${c.members.join(', ')}}`, members: parts[j].vertices });
    });
    const partRefs = (j: number): ElementRef[] => [...parts[j].vertices.map(vRef), ...parts[j].edges.map(([a, b]) => eRef(a, b))];
    const [first, rest] = firstAndRest(s.sets.map((_, j) => j));
    const elems = s.universe.map(vRef);
    const items = (js: number[]): ElementRef[] => js.map((j) => ({ kind: 'item', id: s.sets[j].id }));
    return {
      instance,
      layoutHint: { type: 'positions', positions, labels, groups },
      trace: [
        step(
          { ja: '要素を頂点にする', en: 'Elements become vertices' },
          {
            ja: `要素 ${s.universe.length} 個を、そのまま頂点にします。要素どうしは辺で結びません。`,
            en: `The ${s.universe.length} elements become vertices as they are. No two of them are joined.`,
          },
          elems,
          elems,
        ),
        step(
          { ja: '集合ごとに9頂点の部品を作る', en: 'A 9-vertex gadget per set' },
          {
            ja: '集合 {x, y, z} ごとに新しい頂点 a1〜a9 を作り、x・y・z のそれぞれに小さな三角形を付け、真ん中に a3・a6・a9 の三角形を置きます。部品を三角形に分ける方法は2通りです。x, y, z をそれぞれ a1 a2・a4 a5・a7 a8 との三角形に取り込み、残りの a3 a6 a9 で三角形を作る（集合を選ぶ）か、a1 a2 a3・a4 a5 a6・a7 a8 a9 の3つにして x, y, z に触れない（選ばない）かです。',
            en: 'For each set {x, y, z}, add new vertices a1–a9: a small triangle hangs off each of x, y, z, and a3, a6, a9 form a triangle in the middle. The gadget splits into triangles in exactly two ways: take x, y, z into triangles with a1 a2, a4 a5, a7 a8 and close a3 a6 a9 (the set is chosen), or form a1 a2 a3, a4 a5 a6, a7 a8 a9 and leave x, y, z alone (not chosen).',
          },
          items(first),
          first.flatMap(partRefs),
        ),
        ...(rest.length
          ? [
              step(
                { ja: '残りの集合にも部品を作る', en: 'Gadgets for the other sets' },
                {
                  ja: '要素の頂点は、自分を含む集合の部品の三角形にしか入れません。すべての頂点を三角形に分ける ⇔ どの要素も、選んだ集合のちょうど1つに取り込まれる（完全被覆）。',
                  en: 'An element vertex can only join a triangle of a gadget for a set containing it. Splitting every vertex into triangles ⇔ every element is taken by exactly one chosen set (an exact cover).',
                },
                items(rest),
                rest.flatMap(partRefs),
              ),
            ]
          : []),
      ],
    };
  },
  // 要素の頂点を含む三角形がある部品が、選んだ集合
  liftCertificate: (s, _b, tris) => {
    const elems = new Set(s.universe);
    const picked = new Set<string>();
    for (const t of tris)
      if (t.some((v) => elems.has(v)))
        for (const v of t) {
          const m = /^(.*):a\d+$/.exec(v);
          if (m) picked.add(m[1]);
        }
    return s.sets.filter((c) => picked.has(c.id)).map((c) => c.id);
  },
  pushCertificate: (s, _b, ids) => {
    const chosen = new Set(ids);
    return s.sets.flatMap((c) => {
      const g = gadget(c.id, c.members);
      return chosen.has(c.id) ? g.chosen : g.unchosen;
    });
  },
};
