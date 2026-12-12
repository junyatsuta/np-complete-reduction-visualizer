import type { ElementRef, ReductionDef } from '../../types';
import { adjacency, edgeId, hasEdge, vRef } from '../../shared/graph';
import type { CliqueInstance } from '../../problems/clique';
import type { SetPackingInstance } from '../../problems/set-packing';
import { REFS, firstAndRest, param, step } from '../helpers';
import { edgeLabel, vertexLabel } from '../karp-common';

/** 頂点の組 {u, v}（辺で結ばれていないもの）を要素にする。ID は edgeId と同じ書き方 */
const pairId = (u: string, v: string) => edgeId(u, v);

export const cliqueToSetPacking: ReductionDef<CliqueInstance, string[], SetPackingInstance, string[]> = {
  id: 'clique-to-set-packing',
  from: 'clique',
  to: 'set-packing',
  name: { ja: 'クリーク → 集合パッキング', en: 'Clique → Set Packing' },
  summary: {
    ja: '辺で結ばれていない頂点の組を要素にし、頂点 i ごとに「i を含むそういう組」の集合 S_i を作る。S_i と S_j が交わらない ⇔ i と j が隣り合う。',
    en: 'Make every non-adjacent pair of vertices an element, and for each vertex i the set S_i of such pairs containing i. S_i and S_j are disjoint ⇔ i and j are adjacent.',
  },
  blowup: { ja: '集合 n 個、要素 ≤ n(n−1)/2 個', en: 'n sets, ≤ n(n−1)/2 elements' },
  references: [{ ...REFS.karp1972, locator: 'p. 97（CLIQUE ∝ SET PACKING）' }],
  reduce(g, inputLayout) {
    const adj = adjacency(g);
    const pairs: [string, string][] = [];
    for (let i = 0; i < g.vertices.length; i++)
      for (let j = i + 1; j < g.vertices.length; j++) {
        const u = g.vertices[i];
        const v = g.vertices[j];
        if (!hasEdge(adj, u, v)) pairs.push([u, v]);
      }
    const instance: SetPackingInstance = {
      universe: pairs.map(([u, v]) => pairId(u, v)),
      sets: g.vertices.map((v) => ({ id: v, members: pairs.filter((p) => p.includes(v)).map(([a, b]) => pairId(a, b)) })),
      k: g.k,
    };
    const labels: Record<string, string> = {};
    for (const [u, v] of pairs) labels[pairId(u, v)] = edgeLabel(inputLayout, u, v);
    for (const v of g.vertices) labels[v] = `S${vertexLabel(inputLayout, v)}`;
    const elems = pairs.map(([u, v]): ElementRef => ({ kind: 'vertex', id: pairId(u, v) }));
    const [first, rest] = firstAndRest(g.vertices);
    const setRef = (v: string): ElementRef => ({ kind: 'item', id: v });
    return {
      instance,
      layoutHint: { type: 'labels', labels },
      trace: [
        step(
          { ja: '辺のない頂点の組を要素にする', en: 'Non-adjacent pairs become elements' },
          {
            ja: `辺で結ばれていない頂点の組 {i, j} を1つずつ要素にします（${pairs.length} 個）。同じクリークに入れない2頂点の組です。`,
            en: `Every pair {i, j} of non-adjacent vertices becomes an element (${pairs.length} in all): two vertices that cannot be in one clique.`,
          },
          g.vertices.map(vRef),
          elems,
        ),
        step(
          { ja: '頂点ごとに集合を作る', en: 'One set per vertex' },
          {
            ja: `頂点 ${first.map((v) => vertexLabel(inputLayout, v)).join('')} の集合は、その頂点を含む「辺のない組」をすべて集めたものです。2つの集合が共通の要素 {i, j} をもつのは、i と j が辺で結ばれていないときだけです。`,
            en: `The set for vertex ${first.map((v) => vertexLabel(inputLayout, v)).join('')} collects every non-adjacent pair containing it. Two sets share an element {i, j} exactly when i and j are not adjacent.`,
          },
          first.map(vRef),
          first.map(setRef),
        ),
        ...(rest.length
          ? [
              step(
                { ja: '残りの頂点も同じように', en: 'The same for the other vertices' },
                {
                  ja: '互いに交わらない集合の組は、どの2頂点も隣り合う頂点の組、つまりクリークと対応します。',
                  en: 'A family of pairwise disjoint sets corresponds to vertices that are pairwise adjacent, that is, a clique.',
                },
                rest.map(vRef),
                rest.map(setRef),
              ),
            ]
          : []),
        step(
          { ja: '選ぶ集合の数 ℓ を k にする', en: 'Set ℓ to k' },
          {
            ja: `大きさ ${g.k} のクリーク ⇔ 互いに交わらない ${g.k} 個の集合。`,
            en: `A clique of size ${g.k} ⇔ ${g.k} pairwise disjoint sets.`,
          },
          [param('k')],
          [param('k')],
        ),
      ],
    };
  },
  liftCertificate: (_g, _b, ids) => [...ids],
  pushCertificate: (_g, _b, clique) => [...clique],
};
