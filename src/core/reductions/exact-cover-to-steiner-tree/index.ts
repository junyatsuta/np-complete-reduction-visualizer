import type { ElementRef, Point, ReductionDef } from '../../types';
import { eRef, edgeId, vRef, type Edge } from '../../shared/graph';
import type { ExactCoverInstance } from '../../problems/exact-cover';
import type { SteinerTreeInstance } from '../../problems/steiner-tree';
import { REFS, param, step } from '../helpers';

/** Karp の n₀・S_j・u_i */
export const ROOT = 'n0';
export const setNode = (id: string) => `S:${id}`;
export const elemNode = (id: string) => `u:${id}`;

const labelOf = (layout: { type: string; labels?: Record<string, string> } | undefined, id: string) =>
  layout?.type === 'labels' ? (layout.labels?.[id] ?? id) : id;

export const exactCoverToSteinerTree: ReductionDef<ExactCoverInstance, string[], SteinerTreeInstance, string[]> = {
  id: 'exact-cover-to-steiner-tree',
  from: 'exact-cover',
  to: 'steiner-tree',
  name: { ja: '完全被覆 → シュタイナー木', en: 'Exact Cover → Steiner Tree' },
  summary: {
    ja: '根 n₀ から集合の頂点へ重み |S_j| の辺、集合から要素の頂点へ重い辺を引く。根と全要素をつなぐ重み k 以下の木 ⇔ 完全被覆。要素への辺の重みは、論文の 0 ではなく t + 1 にしている。',
    en: 'Join a root n₀ to each set vertex by an edge of weight |S_j| and each set to its elements by heavy edges. A tree of weight ≤ k joining the root and all elements ⇔ an exact cover. Element edges weigh t + 1 instead of the paper’s 0.',
  },
  blowup: { ja: '頂点 1 + r + t、辺 r + Σ|S_j|', en: '1 + r + t vertices, r + Σ|S_j| edges' },
  references: [{ ...REFS.karp1972, locator: 'p. 99（EXACT COVER ∝ STEINER TREE。要素への辺の重みを変えている）' }],
  experimental: true,
  experimentalNote: {
    ja: '論文どおり要素への辺の重みを 0、k = t（要素の数）にすると、要素の頂点を経由して集合どうしをつなぐ木が安く作れてしまいます。そのため、完全被覆がないのに「はい」になる例があります（要素 {1,2,3}、集合 {1,2}・{2,3}）。そこで要素への辺の重みを t + 1、k を t(t + 1) + t にしました。この修正は論文にありません。',
    en: 'With the paper’s weights (0 on element edges, k = t), a tree can join sets through element vertices cheaply, so some instances without an exact cover get the answer yes (elements {1,2,3}, sets {1,2} and {2,3}). We weight element edges t + 1 and set k = t(t + 1) + t. This fix is not in the paper.',
  },
  reduce(ec, inputLayout) {
    const t = ec.universe.length;
    const heavy = t + 1;
    const rootEdges: Edge[] = ec.sets.map((s) => [ROOT, setNode(s.id)]);
    const memberEdges: Edge[] = ec.sets.flatMap((s) => s.members.map((u): Edge => [setNode(s.id), elemNode(u)]));
    const weights: Record<string, number> = {};
    ec.sets.forEach((s) => (weights[edgeId(ROOT, setNode(s.id))] = s.members.length));
    for (const [a, b] of memberEdges) weights[edgeId(a, b)] = heavy;
    const instance: SteinerTreeInstance = {
      vertices: [ROOT, ...ec.sets.map((s) => setNode(s.id)), ...ec.universe.map(elemNode)],
      edges: [...rootEdges, ...memberEdges],
      weights,
      terminals: [ROOT, ...ec.universe.map(elemNode)],
      k: heavy * t + t,
    };
    const positions: Record<string, Point> = {};
    const labels: Record<string, string> = { [ROOT]: 'n₀' };
    const wide = Math.max(ec.sets.length, t, 2) * 1.5;
    const spread = (i: number, n: number) => (n === 1 ? wide / 2 : (wide * i) / (n - 1));
    positions[ROOT] = { x: wide / 2, y: 0 };
    ec.sets.forEach((s, i) => {
      positions[setNode(s.id)] = { x: spread(i, ec.sets.length), y: 2.6 };
      labels[setNode(s.id)] = labelOf(inputLayout, s.id);
    });
    ec.universe.forEach((u, i) => {
      positions[elemNode(u)] = { x: spread(i, t), y: 5.2 };
      labels[elemNode(u)] = labelOf(inputLayout, u);
    });
    return {
      instance,
      layoutHint: { type: 'positions', positions, labels },
      trace: [
        step(
          { ja: '根と集合の頂点を作る', en: 'A root and the set vertices' },
          {
            ja: '根 n₀ と、集合 S_j ごとの頂点を作り、n₀–S_j を重み |S_j|（集合の大きさ）の辺で結びます。',
            en: 'Make a root n₀ and a vertex per set S_j, joined to n₀ by an edge of weight |S_j|.',
          },
          ec.sets.map((s): ElementRef => ({ kind: 'item', id: s.id })),
          [vRef(ROOT), ...ec.sets.map((s) => vRef(setNode(s.id))), ...rootEdges.map(([a, b]) => eRef(a, b))],
        ),
        step(
          { ja: '要素の頂点を、それを含む集合と結ぶ', en: 'Element vertices joined to their sets' },
          {
            ja: `要素 u_i ごとの頂点を作り、u_i を含む集合の頂点と結びます。重みは t + 1 = ${heavy}（論文では 0）。重みが 0 だと、要素を経由して集合をつなぐ木が安くなり、正しく判定できません。`,
            en: `Make a vertex per element u_i and join it to every set containing it, with weight t + 1 = ${heavy} (0 in the paper). With weight 0, trees that link sets through elements become too cheap and the answer can be wrong.`,
          },
          ec.universe.map((u): ElementRef => ({ kind: 'vertex', id: u })),
          [...ec.universe.map((u) => vRef(elemNode(u))), ...memberEdges.map(([a, b]) => eRef(a, b))],
        ),
        step(
          { ja: '残す頂点と上限 k を決める', en: 'Terminals and the limit k' },
          {
            ja: `残す頂点は n₀ とすべての要素。k = ${heavy}·${t} + ${t} = ${instance.k}。要素への辺は少なくとも t 本要り、t + 1 本使うと k を超えます。だから木は「選んだ集合を n₀ に直接つなぎ、各要素をちょうど1つの集合につなぐ」形で、集合の大きさの合計が t、つまり完全被覆です。`,
            en: `Keep n₀ and every element. k = ${heavy}·${t} + ${t} = ${instance.k}. At least t element edges are needed and t + 1 already exceed k, so the tree hangs each chosen set from n₀ and each element from exactly one set, with set sizes adding to t: an exact cover.`,
          },
          [],
          [param('k')],
        ),
      ],
    };
  },
  liftCertificate: (ec, _b, ids) => {
    const used = new Set(ids);
    return ec.sets.filter((s) => used.has(edgeId(ROOT, setNode(s.id)))).map((s) => s.id);
  },
  pushCertificate: (ec, _b, chosen) => {
    const c = new Set(chosen);
    return ec.sets
      .filter((s) => c.has(s.id))
      .flatMap((s) => [edgeId(ROOT, setNode(s.id)), ...s.members.map((u) => edgeId(setNode(s.id), elemNode(u)))]);
  },
};
