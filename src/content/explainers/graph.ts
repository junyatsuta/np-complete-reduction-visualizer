import type { LayoutHint, ProblemId } from '@/core/types';
import { L, type Explainer } from './types';

type P = [number, number];
const at = (ps: Record<string, P>, labels?: Record<string, string>): LayoutHint => ({
  type: 'positions',
  positions: Object.fromEntries(Object.entries(ps).map(([k, [x, y]]) => [k, { x, y }])),
  ...(labels ? { labels } : {}),
});

/** 家の形（屋根の三角形＋四角）。どの例でも同じ形を使って見比べやすくする */
const HOUSE_V = ['v1', 'v2', 'v3', 'v4', 'v5'];
const HOUSE_E: [string, string][] = [
  ['v1', 'v2'],
  ['v1', 'v3'],
  ['v2', 'v3'],
  ['v2', 'v4'],
  ['v3', 'v5'],
  ['v4', 'v5'],
];
const HOUSE_POS = at({ v1: [0, 0], v2: [-1, 1], v3: [1, 1], v4: [-1, 2.6], v5: [1, 2.6] });
const house = (extra: Record<string, unknown> = {}) => ({ vertices: HOUSE_V, edges: HOUSE_E, ...extra });

/** 4頂点の正方形 */
const SQ_POS = at({ v1: [0, 0], v2: [2, 0], v3: [2, 2], v4: [0, 2] });

export const GRAPH_EXPLAINERS: Partial<Record<ProblemId, Explainer>> = {
  'independent-set': {
    instance: house({ k: 2 }),
    layout: HOUSE_POS,
    frames: [
      {
        text: L(
          '頂点を k 個（ここでは 2 個）選びます。条件は、選んだ頂点どうしが辺でつながっていないことです。',
          'Pick k vertices (here 2). The rule: no two chosen vertices may be joined by an edge.',
        ),
      },
      {
        text: L(
          'v1（屋根のてっぺん）と v4 なら、間に辺がありません。大きさ k の独立集合が見つかったので、答えは「はい」です。',
          'v1 (the roof top) and v4 have no edge between them. An independent set of size k exists, so the answer is “yes”.',
        ),
        cert: ['v1', 'v4'],
        verdict: 'yes',
      },
    ],
  },

  'vertex-cover': {
    instance: house({ k: 3 }),
    layout: HOUSE_POS,
    frames: [
      {
        text: L(
          '頂点を k 個以下（ここでは 3 個）選んで、どの辺も、少なくとも一方の端が選んだ頂点になるようにします。',
          'Pick at most k vertices (here 3) so that every edge has at least one end among them.',
        ),
      },
      {
        text: L(
          'v2, v3, v5 を選べば、6本の辺すべてに印の付いた端があります。選ばなかった v1, v4 は独立集合になっています。',
          'Choosing v2, v3, v5 touches all six edges. Notice that the unchosen v1, v4 form an independent set.',
        ),
        cert: ['v2', 'v3', 'v5'],
        verdict: 'yes',
      },
    ],
  },

  clique: {
    instance: house({ k: 3 }),
    layout: HOUSE_POS,
    frames: [
      {
        text: L(
          '頂点を k 個（ここでは 3 個）選び、そのどの2つの間にも辺があるようにします。そのような頂点の集まりをクリークといいます。',
          'Pick k vertices (here 3) such that every two of them are joined by an edge. Such a set is called a clique.',
        ),
      },
      {
        text: L('屋根の三角形 v1, v2, v3 は、3組すべてが辺で結ばれたクリークです。', 'The roof triangle v1, v2, v3 is a clique: all three pairs are joined.'),
        cert: ['v1', 'v2', 'v3'],
        verdict: 'yes',
      },
    ],
  },

  '3-coloring': {
    instance: house(),
    layout: HOUSE_POS,
    frames: [
      {
        text: L(
          '各頂点を3色のどれかで塗ります。辺で結ばれた2頂点は、違う色でなければなりません。',
          'Paint each vertex with one of three colors so that the two ends of every edge get different colors.',
        ),
      },
      {
        text: L('このように3色で塗れば、どの辺も両端が違う色になります。', 'Colored like this with three colors, the two ends of every edge differ.'),
        cert: { v1: 0, v2: 1, v3: 2, v4: 0, v5: 1 },
        verdict: 'yes',
      },
    ],
  },

  'planar-3-coloring': {
    instance: house({ positions: { v1: { x: 0, y: 0 }, v2: { x: -1, y: 1 }, v3: { x: 1, y: 1 }, v4: { x: -1, y: 2.6 }, v5: { x: 1, y: 2.6 } } }),
    layout: HOUSE_POS,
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
        cert: { v1: 0, v2: 1, v3: 2, v4: 0, v5: 1 },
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
    instance: house({ k: 2 }),
    layout: HOUSE_POS,
    frames: [
      {
        text: L(
          '頂点を k 組以下（ここでは 2 組）に分けて、どの組もクリーク（組の中のどの2頂点も辺で結ばれている）になるようにします。',
          'Split the vertices into at most k groups (here 2) so that each group is a clique: every two vertices in a group are joined.',
        ),
      },
      {
        text: L('屋根の三角形 {v1, v2, v3} と、床の辺 {v4, v5} に分ければ、2組ともクリークです。', 'The roof triangle {v1, v2, v3} and the floor edge {v4, v5} are both cliques.'),
        cert: { v1: 0, v2: 0, v3: 0, v4: 1, v5: 1 },
        verdict: 'yes',
      },
    ],
  },

  'hamiltonian-cycle': {
    instance: house(),
    layout: HOUSE_POS,
    frames: [
      {
        text: L(
          'すべての頂点をちょうど1回ずつ通って、出発点に戻ってくる道（ハミルトン閉路）があるかを問います。',
          'Is there a cycle that visits every vertex exactly once and returns to the start (a Hamiltonian cycle)?',
        ),
      },
      {
        text: L('v1 → v2 → v4 → v5 → v3 → v1 なら、全部の頂点を1回ずつ通って戻ってこられます。', 'v1 → v2 → v4 → v5 → v3 → v1 visits every vertex once and comes back.'),
        cert: ['v1', 'v2', 'v4', 'v5', 'v3'],
        verdict: 'yes',
      },
    ],
  },

  'hamiltonian-path': {
    instance: {
      vertices: HOUSE_V,
      edges: [
        ['v1', 'v2'],
        ['v2', 'v3'],
        ['v2', 'v4'],
        ['v3', 'v5'],
        ['v4', 'v5'],
      ],
    },
    layout: HOUSE_POS,
    frames: [
      {
        text: L(
          'すべての頂点をちょうど1回ずつ通る道（ハミルトン経路）があるかを問います。閉路と違い、出発点に戻る必要はありません。',
          'Is there a path that visits every vertex exactly once (a Hamiltonian path)? Unlike a cycle, it need not return to the start.',
        ),
      },
      {
        text: L('v1 → v2 → v3 → v5 → v4 で、5つの頂点を1回ずつ通れます。', 'v1 → v2 → v3 → v5 → v4 visits all five vertices once.'),
        cert: ['v1', 'v2', 'v3', 'v5', 'v4'],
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
    instance: house({ k: 4 }),
    layout: HOUSE_POS,
    frames: [
      {
        text: L('同じ頂点を2度通らずに、辺を k 本以上（ここでは 4 本）たどれるかを問います。', 'Can you walk along at least k edges (here 4) without visiting any vertex twice?'),
      },
      {
        text: L('v4 → v2 → v1 → v3 → v5 とたどれば、同じ頂点を通らずに 4 本の辺を進めます。', 'v4 → v2 → v1 → v3 → v5 walks along 4 edges without repeating a vertex.'),
        cert: ['v4', 'v2', 'v1', 'v3', 'v5'],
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
    layout: at({ v1: [0, 0], v2: [2, 0], v3: [1, 1.8], v4: [1, 0.65] }),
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
    instance: house({ k: 2 }),
    layout: HOUSE_POS,
    frames: [
      {
        text: L(
          '頂点を k 個以下（ここでは 2 個）選んで、選ばなかった頂点がどれも、選んだ頂点のどれかと隣り合うようにします。',
          'Pick at most k vertices (here 2) so that every unchosen vertex is next to some chosen one.',
        ),
      },
      {
        text: L('v1 と v4 を選べば、v2, v3 は v1 に、v5 は v4 に隣り合います。', 'Choosing v1 and v4 works: v2 and v3 are next to v1, and v5 is next to v4.'),
        cert: ['v1', 'v4'],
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
    layout: at({ v1: [0, 0], v2: [0, 2], v3: [1.6, 1], v4: [3.2, 1] }),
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
    layout: at({ v1: [0, 0], v2: [0, 2], v3: [1.6, 1], v4: [3.2, 1] }),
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
    layout: at({ h1: [0, 0.4], h2: [-0.6, 1.6], h3: [0.6, 1.6], g1: [2.2, 0], g2: [4.2, 0], g3: [4.2, 2], g4: [2.2, 2] }),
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
    layout: at({ a1: [-0.5, 0], a2: [0.5, 0], b1: [-1.9, 2.2], b2: [-1.3, 3], c1: [1.9, 2.2], c2: [1.3, 3] }),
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
};
