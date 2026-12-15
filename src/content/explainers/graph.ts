import type { LayoutHint, ProblemId } from '@/core/types';
import { L, type Explainer } from './types';

type P = [number, number];
const at = (ps: Record<string, P>, labels?: Record<string, string>): LayoutHint => ({
  type: 'positions',
  positions: Object.fromEntries(Object.entries(ps).map(([k, [x, y]]) => [k, { x, y }])),
  ...(labels ? { labels } : {}),
});

/**
 * 共通の例のグラフ（8頂点・13辺）。上に3つ、真ん中に2つ、下に3つの頂点を並べ、三角形が6つある形。
 * どの例でも同じ形を使って見比べやすくする。座標は図の枠いっぱいに描かれる大きさにしてある
 */
const G8_V = ['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8'];
const G8_E: [string, string][] = [
  ['v1', 'v2'],
  ['v2', 'v3'],
  ['v1', 'v4'],
  ['v2', 'v4'],
  ['v2', 'v5'],
  ['v3', 'v5'],
  ['v4', 'v5'],
  ['v4', 'v6'],
  ['v4', 'v7'],
  ['v5', 'v7'],
  ['v5', 'v8'],
  ['v6', 'v7'],
  ['v7', 'v8'],
];
const G8_XY: Record<string, P> = { v1: [0, 0], v2: [3, 0], v3: [6, 0], v4: [1.5, 2], v5: [4.5, 2], v6: [0, 4], v7: [3, 4], v8: [6, 4] };
const G8_POS = at(G8_XY);
const g8 = (extra: Record<string, unknown> = {}) => ({ vertices: G8_V, edges: G8_E, ...extra });

/** 4頂点の正方形 */
const SQ_POS = at({ v1: [0, 0], v2: [4, 0], v3: [4, 4], v4: [0, 4] });

export const GRAPH_EXPLAINERS: Partial<Record<ProblemId, Explainer>> = {
  'independent-set': {
    instance: g8({ k: 4 }),
    layout: G8_POS,
    frames: [
      {
        text: L(
          '頂点を k 個（ここでは 4 個）選びます。条件は、選んだ頂点どうしが辺でつながっていないことです。',
          'Pick k vertices (here 4). The rule: no two chosen vertices may be joined by an edge.',
        ),
      },
      {
        text: L(
          '四隅の v1, v3, v6, v8 は、どの2つの間にも辺がありません。大きさ k の独立集合が見つかったので、答えは「はい」です。',
          'The four corners v1, v3, v6, v8 have no edge between any two of them. An independent set of size k exists, so the answer is “yes”.',
        ),
        cert: ['v1', 'v3', 'v6', 'v8'],
        verdict: 'yes',
      },
    ],
  },

  'vertex-cover': {
    instance: g8({ k: 4 }),
    layout: G8_POS,
    frames: [
      {
        text: L(
          '頂点を k 個以下（ここでは 4 個）選んで、どの辺も、少なくとも一方の端が選んだ頂点になるようにします。',
          'Pick at most k vertices (here 4) so that every edge has at least one end among them.',
        ),
      },
      {
        text: L(
          'v2, v4, v5, v7 を選べば、13本の辺すべてに印の付いた端があります。選ばなかった四隅の v1, v3, v6, v8 は独立集合になっています。',
          'Choosing v2, v4, v5, v7 touches all 13 edges. Notice that the unchosen corners v1, v3, v6, v8 form an independent set.',
        ),
        cert: ['v2', 'v4', 'v5', 'v7'],
        verdict: 'yes',
      },
    ],
  },

  clique: {
    instance: g8({ k: 3 }),
    layout: G8_POS,
    frames: [
      {
        text: L(
          '頂点を k 個（ここでは 3 個）選び、そのどの2つの間にも辺があるようにします。そのような頂点の集まりをクリークといいます。',
          'Pick k vertices (here 3) such that every two of them are joined by an edge. Such a set is called a clique.',
        ),
      },
      {
        text: L(
          '三角形 v4, v5, v7 は、3組すべてが辺で結ばれたクリークです。このグラフには三角形が6つありますが、4頂点のクリークはありません。',
          'The triangle v4, v5, v7 is a clique: all three pairs are joined. This graph has six triangles but no clique of four vertices.',
        ),
        cert: ['v4', 'v5', 'v7'],
        verdict: 'yes',
      },
    ],
  },

  '3-coloring': {
    instance: g8(),
    layout: G8_POS,
    frames: [
      {
        text: L(
          '各頂点を3色のどれかで塗ります。辺で結ばれた2頂点は、違う色でなければなりません。',
          'Paint each vertex with one of three colors so that the two ends of every edge get different colors.',
        ),
      },
      {
        text: L(
          'このように3色で塗れば、13本のどの辺も両端が違う色になります。三角形の3頂点は、必ず3色すべてを使います。',
          'Colored like this, the two ends of all 13 edges differ. Every triangle uses all three colors.',
        ),
        cert: { v1: 2, v2: 0, v3: 1, v4: 1, v5: 2, v6: 2, v7: 0, v8: 1 },
        verdict: 'yes',
      },
    ],
  },

  'planar-3-coloring': {
    instance: g8({ positions: Object.fromEntries(Object.entries(G8_XY).map(([k, [x, y]]) => [k, { x, y }])) }),
    layout: G8_POS,
    frames: [
      {
        text: L(
          '3彩色と同じく、隣り合う頂点が違う色になるよう3色で塗ります。ただし、グラフは辺が交差しない形で平面に描けるものに限ります。',
          'As in 3-coloring, paint with three colors so neighbors differ, but only graphs that can be drawn in the plane without crossing edges are allowed.',
        ),
      },
      {
        text: L(
          '平面に描けるグラフは4色あれば必ず塗れます（四色定理）。3色で塗れるかどうかは、平面でも NP 完全です。',
          'Every planar graph can be colored with four colors (the four color theorem), but deciding whether three suffice is still NP-complete.',
        ),
        cert: { v1: 2, v2: 0, v3: 1, v4: 1, v5: 2, v6: 2, v7: 0, v8: 1 },
        verdict: 'yes',
      },
    ],
  },

  'chromatic-number': {
    instance: {
      vertices: ['v1', 'v2', 'v3', 'v4', 'v5'],
      edges: [
        ['v1', 'v2'],
        ['v2', 'v3'],
        ['v3', 'v4'],
        ['v4', 'v5'],
        ['v1', 'v5'],
      ],
      k: 3,
    },
    layout: at({ v1: [3, 0], v2: [5.9, 2.1], v3: [4.8, 4.6], v4: [1.2, 4.6], v5: [0.1, 2.1] }),
    frames: [
      {
        text: L(
          '隣り合う頂点が違う色になるように、k 色以下（ここでは 3 色）で塗れるかを問います。',
          'Can the vertices be colored with at most k colors (here 3) so that neighbors get different colors?',
        ),
      },
      {
        text: L(
          '5つの頂点の輪は2色では塗れませんが、1頂点だけ3色目にすれば塗れます。この輪の彩色数は 3 です。',
          'A cycle of five vertices cannot be colored with two colors, but giving one vertex a third color works. Its chromatic number is 3.',
        ),
        cert: { v1: 0, v2: 1, v3: 0, v4: 1, v5: 2 },
        verdict: 'yes',
      },
    ],
  },

  'clique-cover': {
    instance: g8({ k: 4 }),
    layout: G8_POS,
    frames: [
      {
        text: L(
          '頂点を k 組以下（ここでは 4 組）に分けて、どの組もクリーク（組の中のどの2頂点も辺で結ばれている）になるようにします。',
          'Split the vertices into at most k groups (here 4) so that each group is a clique: every two vertices in a group are joined.',
        ),
      },
      {
        text: L(
          '三角形 {v1, v2, v4} と {v5, v7, v8}、残りの {v3} と {v6} に分ければ、4組ともクリークです（1頂点だけの組もクリークです）。3組には分けられません。',
          'The triangles {v1, v2, v4} and {v5, v7, v8} plus the single vertices {v3} and {v6} are four cliques (a single vertex counts as a clique). Three groups are not enough.',
        ),
        cert: { v1: 0, v2: 0, v4: 0, v5: 1, v7: 1, v8: 1, v3: 2, v6: 3 },
        verdict: 'yes',
      },
    ],
  },

  'hamiltonian-cycle': {
    instance: g8(),
    layout: G8_POS,
    frames: [
      {
        text: L(
          'すべての頂点をちょうど1回ずつ通って、出発点に戻ってくる道（ハミルトン閉路）があるかを問います。',
          'Is there a cycle that visits every vertex exactly once and returns to the start (a Hamiltonian cycle)?',
        ),
      },
      {
        text: L(
          'v1 → v2 → v3 → v5 → v8 → v7 → v6 → v4 → v1 なら、8つの頂点を1回ずつ通って戻ってこられます。',
          'v1 → v2 → v3 → v5 → v8 → v7 → v6 → v4 → v1 visits all eight vertices once and comes back.',
        ),
        cert: ['v1', 'v2', 'v3', 'v5', 'v8', 'v7', 'v6', 'v4'],
        verdict: 'yes',
      },
    ],
  },

  'hamiltonian-path': {
    instance: { vertices: G8_V, edges: G8_E.filter(([u, v]) => !(u === 'v1' && v === 'v2')) },
    layout: G8_POS,
    frames: [
      {
        text: L(
          'すべての頂点をちょうど1回ずつ通る道（ハミルトン経路）があるかを問います。閉路と違い、出発点に戻る必要はありません。',
          'Is there a path that visits every vertex exactly once (a Hamiltonian path)? Unlike a cycle, it need not return to the start.',
        ),
      },
      {
        text: L(
          'v1 には辺が1本しかないので閉路は作れませんが、v1 から出発して v1 → v4 → v6 → v7 → v8 → v5 → v3 → v2 と進めば、8つの頂点を1回ずつ通れます。',
          'v1 has only one edge, so no cycle exists, but starting there, v1 → v4 → v6 → v7 → v8 → v5 → v3 → v2 visits all eight vertices once.',
        ),
        cert: ['v1', 'v4', 'v6', 'v7', 'v8', 'v5', 'v3', 'v2'],
        verdict: 'yes',
      },
    ],
  },

  'directed-hamiltonian-cycle': {
    instance: {
      vertices: ['v1', 'v2', 'v3', 'v4'],
      arcs: [
        ['v1', 'v2'],
        ['v2', 'v3'],
        ['v3', 'v4'],
        ['v4', 'v1'],
        ['v1', 'v3'],
        ['v4', 'v2'],
      ],
    },
    layout: SQ_POS,
    frames: [
      {
        text: L(
          '辺に向き（矢印）があるグラフで、矢印の向きにだけ進んで、全部の頂点を1回ずつ通って戻れるかを問います。',
          'In a graph whose edges are arrows, can you follow arrows only forwards, visit every vertex once, and return?',
        ),
      },
      {
        text: L('v1 → v2 → v3 → v4 → v1 なら、すべて矢印の向きに進めます。', 'v1 → v2 → v3 → v4 → v1 follows every arrow forwards.'),
        cert: ['v1', 'v2', 'v3', 'v4'],
        verdict: 'yes',
      },
    ],
  },

  'directed-hamiltonian-path': {
    instance: {
      vertices: ['v1', 'v2', 'v3', 'v4'],
      arcs: [
        ['v1', 'v2'],
        ['v2', 'v3'],
        ['v3', 'v4'],
        ['v1', 'v3'],
        ['v4', 'v2'],
      ],
    },
    layout: SQ_POS,
    frames: [
      {
        text: L('矢印の向きにだけ進んで、全部の頂点をちょうど1回ずつ通る道があるかを問います。', 'Is there a path that follows the arrows and visits every vertex exactly once?'),
      },
      {
        text: L('v1 → v2 → v3 → v4 で、全部の頂点を1回ずつ通れます。', 'v1 → v2 → v3 → v4 visits every vertex once.'),
        cert: ['v1', 'v2', 'v3', 'v4'],
        verdict: 'yes',
      },
    ],
  },

  'longest-path': {
    instance: g8({ k: 6 }),
    layout: G8_POS,
    frames: [
      {
        text: L('同じ頂点を2度通らずに、辺を k 本以上（ここでは 6 本）たどれるかを問います。', 'Can you walk along at least k edges (here 6) without visiting any vertex twice?'),
      },
      {
        text: L(
          'v6 → v4 → v1 → v2 → v3 → v5 → v8 とたどれば、同じ頂点を通らずに 6 本の辺を進めます。',
          'v6 → v4 → v1 → v2 → v3 → v5 → v8 walks along 6 edges without repeating a vertex.',
        ),
        cert: ['v6', 'v4', 'v1', 'v2', 'v3', 'v5', 'v8'],
        verdict: 'yes',
      },
    ],
  },

  tsp: {
    instance: {
      vertices: ['v1', 'v2', 'v3', 'v4'],
      edges: [
        ['v1', 'v2'],
        ['v2', 'v3'],
        ['v3', 'v4'],
        ['v1', 'v4'],
        ['v1', 'v3'],
        ['v2', 'v4'],
      ],
      weights: { 'v1--v2': 1, 'v2--v3': 1, 'v3--v4': 1, 'v1--v4': 1, 'v1--v3': 3, 'v2--v4': 3 },
      k: 4,
    },
    layout: SQ_POS,
    frames: [
      {
        text: L(
          '辺の数字は町と町の距離です。全部の町を1回ずつ回って戻る道のりを、合計 k 以下（ここでは 4）にできるかを問います。',
          'The numbers are distances between cities. Is there a tour through every city and back whose total length is at most k (here 4)?',
        ),
      },
      {
        text: L('外周を回れば 1 + 1 + 1 + 1 = 4 で、条件を満たします。', 'Going around the outside costs 1 + 1 + 1 + 1 = 4, which meets the bound.'),
        cert: ['v1', 'v2', 'v3', 'v4'],
        verdict: 'yes',
      },
    ],
  },

  'steiner-tree': {
    instance: {
      vertices: ['v1', 'v2', 'v3', 'v4'],
      edges: [
        ['v1', 'v2'],
        ['v2', 'v3'],
        ['v1', 'v3'],
        ['v1', 'v4'],
        ['v2', 'v4'],
        ['v3', 'v4'],
      ],
      weights: { 'v1--v2': 4, 'v2--v3': 4, 'v1--v3': 4, 'v1--v4': 2, 'v2--v4': 2, 'v3--v4': 2 },
      terminals: ['v1', 'v2', 'v3'],
      k: 6,
    },
    layout: at({ v1: [0, 0], v2: [4.4, 0], v3: [2.2, 3.8], v4: [2.2, 1.4] }),
    frames: [
      {
        text: L(
          '印の付いた頂点（v1, v2, v3）を全部つなぐ木を、辺の重みの合計 k 以下（ここでは 6）で作れるかを問います。印のない頂点は使っても使わなくてもかまいません。',
          'Can the marked vertices (v1, v2, v3) all be connected by a tree whose edge weights total at most k (here 6)? Unmarked vertices may be used or skipped.',
        ),
        highlight: ['vertex:v1', 'vertex:v2', 'vertex:v3'],
      },
      {
        text: L(
          '真ん中の v4 を経由すれば、2 + 2 + 2 = 6 でつなげます。寄り道の頂点をうまく選ぶのが難しいところです。',
          'Going through the middle vertex v4 costs 2 + 2 + 2 = 6. The hard part is choosing which extra vertices to use.',
        ),
        cert: ['v1--v4', 'v2--v4', 'v3--v4'],
        verdict: 'yes',
      },
    ],
  },

  'max-cut': {
    instance: {
      vertices: ['v1', 'v2', 'v3', 'v4'],
      edges: [
        ['v1', 'v2'],
        ['v2', 'v3'],
        ['v3', 'v4'],
        ['v1', 'v4'],
        ['v1', 'v3'],
      ],
      weights: { 'v1--v2': 1n, 'v2--v3': 1n, 'v3--v4': 1n, 'v1--v4': 1n, 'v1--v3': 1n },
      k: 4n,
    },
    layout: SQ_POS,
    frames: [
      {
        text: L(
          '頂点を2組に分けて、組をまたぐ辺の重みの合計を k 以上（ここでは 4）にできるかを問います。',
          'Split the vertices into two groups. Can the edges crossing between the groups weigh at least k in total (here 4)?',
        ),
      },
      {
        text: L(
          '向かい合う角どうし {v1, v3} と {v2, v4} に分ければ、外周の 4 本がすべてまたぎます。',
          'Splitting opposite corners {v1, v3} and {v2, v4}, all 4 outer edges cross.',
        ),
        cert: ['v1', 'v3'],
        verdict: 'yes',
      },
    ],
  },

  'dominating-set': {
    instance: g8({ k: 2 }),
    layout: G8_POS,
    frames: [
      {
        text: L(
          '頂点を k 個以下（ここでは 2 個）選んで、選ばなかった頂点がどれも、選んだ頂点のどれかと隣り合うようにします。',
          'Pick at most k vertices (here 2) so that every unchosen vertex is next to some chosen one.',
        ),
      },
      {
        text: L(
          'v2 と v7 を選べば、v1, v3, v4, v5 は v2 に、v6, v8 は v7 に隣り合います。',
          'Choosing v2 and v7 works: v1, v3, v4 and v5 are next to v2, and v6 and v8 are next to v7.',
        ),
        cert: ['v2', 'v7'],
        verdict: 'yes',
      },
    ],
  },

  'feedback-vertex-set': {
    instance: {
      vertices: ['v1', 'v2', 'v3', 'v4'],
      arcs: [
        ['v1', 'v2'],
        ['v2', 'v3'],
        ['v3', 'v1'],
        ['v3', 'v4'],
        ['v4', 'v3'],
      ],
      k: 1,
    },
    layout: at({ v1: [0, 0], v2: [0, 4], v3: [3, 2], v4: [6, 2] }),
    frames: [
      {
        text: L(
          '矢印をたどって元に戻れる道（有向閉路）を全部なくしたい。頂点を k 個以下（ここでは 1 個）取り除いてそれができるかを問います。',
          'We want no directed cycle to remain. Can it be done by removing at most k vertices (here 1)?',
        ),
      },
      {
        text: L('2つの閉路が共有する v3 を取り除けば、閉路は1つも残りません。', 'Removing v3, which both cycles share, leaves no cycle at all.'),
        cert: ['v3'],
        verdict: 'yes',
      },
    ],
  },

  'feedback-arc-set': {
    instance: {
      vertices: ['v1', 'v2', 'v3', 'v4'],
      arcs: [
        ['v1', 'v2'],
        ['v2', 'v3'],
        ['v3', 'v1'],
        ['v3', 'v4'],
        ['v4', 'v3'],
      ],
      k: 2,
    },
    layout: at({ v1: [0, 0], v2: [0, 4], v3: [3, 2], v4: [6, 2] }),
    frames: [
      {
        text: L(
          '矢印（辺）を k 本以下（ここでは 2 本）取り除いて、有向閉路を全部なくせるかを問います。',
          'Remove at most k arrows (here 2). Can every directed cycle be destroyed?',
        ),
      },
      {
        text: L('2つの閉路から1本ずつ、v3 → v1 と v4 → v3 を取り除けば閉路はなくなります。', 'Removing one arrow from each cycle, v3 → v1 and v4 → v3, leaves no cycle.'),
        cert: ['v3->v1', 'v4->v3'],
        verdict: 'yes',
      },
    ],
  },

  'subgraph-isomorphism': {
    instance: {
      vertices: ['h1', 'h2', 'h3', 'g1', 'g2', 'g3', 'g4'],
      edges: [
        ['h1', 'h2'],
        ['h2', 'h3'],
        ['h1', 'h3'],
        ['g1', 'g2'],
        ['g2', 'g3'],
        ['g3', 'g4'],
        ['g1', 'g4'],
        ['g1', 'g3'],
      ],
      pattern: ['h1', 'h2', 'h3'],
    },
    layout: at({ h1: [0, 0.6], h2: [-1, 2.6], h3: [1, 2.6], g1: [3, 0], g2: [6.4, 0], g3: [6.4, 3.4], g4: [3, 3.4] }),
    frames: [
      {
        text: L(
          '左の小さなグラフ H（三角形）と同じ形が、右の大きなグラフ G の中にあるかを問います。H の頂点を G の別々の頂点に対応させ、H の辺が G でも辺になればよいのです。',
          'Does the big graph G on the right contain the shape of the small graph H (a triangle) on the left? Map H’s vertices to distinct vertices of G so that every edge of H becomes an edge of G.',
        ),
        highlight: ['vertex:h1', 'vertex:h2', 'vertex:h3'],
      },
      {
        text: L('g1, g2, g3 に対応させれば、三角形の3本の辺がすべて G にあります。', 'Mapping them to g1, g2, g3 works: all three edges of the triangle exist in G.'),
        cert: { h1: 'g1', h2: 'g2', h3: 'g3' },
        verdict: 'yes',
      },
    ],
  },

  'edge-3-coloring': {
    instance: {
      vertices: ['v1', 'v2', 'v3', 'v4'],
      edges: [
        ['v1', 'v2'],
        ['v3', 'v4'],
        ['v1', 'v3'],
        ['v2', 'v4'],
        ['v1', 'v4'],
        ['v2', 'v3'],
      ],
    },
    layout: SQ_POS,
    frames: [
      {
        text: L(
          '頂点ではなく辺を3色で塗ります。同じ頂点に集まる辺どうしは、違う色でなければなりません。',
          'Color the edges, not the vertices, with three colors: edges meeting at a vertex must differ.',
        ),
      },
      {
        text: L(
          '向かい合う辺の組ごとに1色ずつ使えば、どの頂点でも3本の色がそろって違います。',
          'Using one color for each pair of opposite edges makes the three edges at every vertex all different.',
        ),
        cert: { 'v1--v2': 0, 'v3--v4': 0, 'v1--v3': 1, 'v2--v4': 1, 'v1--v4': 2, 'v2--v3': 2 },
        verdict: 'yes',
      },
    ],
  },

  'tripartite-triangle-partition': {
    instance: {
      vertices: ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'],
      edges: [
        ['a1', 'b1'],
        ['a1', 'b2'],
        ['a2', 'b1'],
        ['a2', 'b2'],
        ['a1', 'c1'],
        ['a1', 'c2'],
        ['a2', 'c1'],
        ['a2', 'c2'],
        ['b1', 'c1'],
        ['b1', 'c2'],
        ['b2', 'c1'],
        ['b2', 'c2'],
      ],
      part: { a1: 0, a2: 0, b1: 1, b2: 1, c1: 2, c2: 2 },
    },
    layout: at({ a1: [-0.7, 0], a2: [0.7, 0], b1: [-2.7, 3], b2: [-1.8, 4.1], c1: [2.7, 3], c2: [1.8, 4.1] }),
    frames: [
      {
        text: L(
          '頂点は a・b・c の3つのグループに分かれ、辺は違うグループの間にだけあります。辺を全部、三角形（a・b・c を1つずつ結ぶ3本）に分けられるかを問います。',
          'The vertices form three groups a, b, c, and edges only join different groups. Can all the edges be split into triangles, each joining one a, one b and one c?',
        ),
      },
      {
        text: L(
          '4つの三角形で12本の辺をちょうど1回ずつ使えます。ラテン方陣と同じ形をしています。',
          'Four triangles use each of the 12 edges exactly once. This has the same structure as a Latin square.',
        ),
        cert: [
          ['a1', 'b1', 'c1'],
          ['a1', 'b2', 'c2'],
          ['a2', 'b1', 'c2'],
          ['a2', 'b2', 'c1'],
        ],
        verdict: 'yes',
      },
    ],
  },

  'degree-constrained-spanning-tree': {
    instance: g8({ k: 3 }),
    layout: G8_POS,
    frames: [
      {
        text: L(
          'すべての頂点を結ぶ木を作ります。条件は、どの頂点にも木の辺が k 本以下（ここでは 3 本以下）しか接しないことです。',
          'Build a tree that connects every vertex. The rule: no vertex may touch more than k tree edges (here 3).',
        ),
      },
      {
        text: L(
          'v4 から v1・v2・v6 へ枝分かれさせ、v2 → v3 → v5 → v7 → v8 とつなげば、8頂点を結ぶ木になり、次数がいちばん大きい v4 でも 3 です。k = 2 にすると、木は枝分かれのない一本道（ハミルトン経路）に限られます。',
          'Branch from v4 to v1, v2 and v6, and continue v2 → v3 → v5 → v7 → v8. This tree connects all 8 vertices, and even v4, the busiest vertex, has degree 3. With k = 2 the tree could only be a single unbranched path (a Hamiltonian path).',
        ),
        cert: ['v1--v4', 'v2--v4', 'v4--v6', 'v2--v3', 'v3--v5', 'v5--v7', 'v7--v8'],
        verdict: 'yes',
      },
    ],
  },

  'partition-into-triangles': {
    instance: {
      vertices: ['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8', 'v9'],
      edges: [
        ['v1', 'v2'],
        ['v2', 'v3'],
        ['v3', 'v4'],
        ['v5', 'v6'],
        ['v6', 'v7'],
        ['v8', 'v9'],
        ['v1', 'v5'],
        ['v2', 'v5'],
        ['v2', 'v6'],
        ['v3', 'v6'],
        ['v3', 'v7'],
        ['v4', 'v7'],
        ['v5', 'v8'],
        ['v6', 'v8'],
        ['v6', 'v9'],
        ['v7', 'v9'],
      ],
    },
    layout: at({ v1: [0, 5.2], v2: [3, 5.2], v3: [6, 5.2], v4: [9, 5.2], v5: [1.5, 2.6], v6: [4.5, 2.6], v7: [7.5, 2.6], v8: [3, 0], v9: [6, 0] }),
    frames: [
      {
        text: L(
          '9個の頂点を3個ずつに分けて、どの組も三角形（3頂点が互いに辺で結ばれている）になるようにできるかを問います。',
          'Can the 9 vertices be split into groups of three so that every group is a triangle (all three pairwise joined)?',
        ),
      },
      {
        text: L(
          '左下の v1 が入れる三角形は v1・v2・v5 だけ、右下の v4 は v3・v4・v7 だけです。残った v6・v8・v9 も三角形なので、3つの三角形に分けられます。',
          'The bottom-left v1 fits only in the triangle v1, v2, v5, and the bottom-right v4 only in v3, v4, v7. The remaining v6, v8, v9 also form a triangle, so the vertices split into three triangles.',
        ),
        cert: [
          ['v1', 'v2', 'v5'],
          ['v3', 'v4', 'v7'],
          ['v6', 'v8', 'v9'],
        ],
        verdict: 'yes',
      },
    ],
  },
};
