import type { ElementRef, Point, ReductionDef } from '../../types';
import { eRef, edgeId, vRef, type Edge } from '../../shared/graph';
import type { PartitionInstance } from '../../problems/partition';
import type { MaxCutInstance } from '../../problems/max-cut';
import { REFS, param, step } from '../helpers';

/** ⌈x / 4⌉（x ≥ 0） */
const ceilQuarter = (x: bigint) => (x + 3n) / 4n;

export const partitionToMaxCut: ReductionDef<PartitionInstance, string[], MaxCutInstance, string[]> = {
  id: 'partition-to-max-cut',
  from: 'partition',
  to: 'max-cut',
  name: { ja: '分割問題 → 最大カット', en: 'Partition → Max Cut' },
  summary: {
    ja: '数ごとに頂点を作り、すべての2頂点を重み c_i·c_j の辺で結ぶ。組の合計を X・Y とするとカットの重みは X·Y で、X + Y が一定なので X = Y のとき最大の (Σc)²/4 になる。',
    en: 'One vertex per number, and every pair joined by an edge of weight c_i·c_j. With side sums X and Y the cut weighs X·Y, which (X + Y fixed) peaks at (Σc)²/4 exactly when X = Y.',
  },
  blowup: { ja: '頂点 s、辺 s(s−1)/2', en: 's vertices, s(s−1)/2 edges' },
  references: [{ ...REFS.karp1972, locator: 'p. 100（PARTITION ∝ MAX CUT。W は ⌈(Σc_i)²/4⌉ と読む）' }],
  reduce(p) {
    const ids = p.items.map((i) => i.id);
    const edges: Edge[] = [];
    const weights: Record<string, bigint> = {};
    for (let i = 0; i < p.items.length; i++)
      for (let j = i + 1; j < p.items.length; j++) {
        edges.push([ids[i], ids[j]]);
        weights[edgeId(ids[i], ids[j])] = p.items[i].value * p.items[j].value;
      }
    const total = p.items.reduce((a, i) => a + i.value, 0n);
    const instance: MaxCutInstance = { vertices: ids, edges, weights, k: ceilQuarter(total * total) };
    const n = ids.length;
    const r = Math.max(2.4, n / 2);
    const positions: Record<string, Point> = Object.fromEntries(
      ids.map((v, i) => [v, { x: r * Math.cos((2 * Math.PI * i) / n - Math.PI / 2), y: r * Math.sin((2 * Math.PI * i) / n - Math.PI / 2) }]),
    );
    const labels = Object.fromEntries(p.items.map((i) => [i.id, i.value.toString()]));
    const items = p.items.map((i): ElementRef => ({ kind: 'item', id: i.id }));
    return {
      instance,
      layoutHint: { type: 'positions', positions, labels },
      trace: [
        step(
          { ja: '数ごとに頂点を作る', en: 'One vertex per number' },
          { ja: '頂点には数の値を書いています。', en: 'Each vertex shows its number.' },
          items,
          ids.map(vRef),
        ),
        step(
          { ja: 'すべての2頂点を重み c_i·c_j の辺で結ぶ', en: 'Join every pair with weight c_i·c_j' },
          {
            ja: '頂点を2組に分け、組の合計を X と Y とします。組をまたぐ辺の重みの合計は、X の側の数と Y の側の数の積をすべて足したもの、つまり X·Y です。',
            en: 'Split the vertices into two sides with sums X and Y. The edges between the sides weigh the sum of all products of a number on one side and a number on the other, which is X·Y.',
          },
          items,
          edges.map(([a, b]) => eRef(a, b)),
        ),
        step(
          { ja: '目標 W を ⌈(Σc)²/4⌉ にする', en: 'Set W = ⌈(Σc)²/4⌉' },
          {
            ja: `X + Y = Σc = ${total.toString()} は一定なので、X·Y ≤ (Σc)²/4 で、等号は X = Y のときだけ。W = ⌈${total.toString()}²/4⌉ = ${instance.k.toString()}。論文の式 ⌈¼ Σ c_i²⌉ は、この (Σc_i)² の意味に読んでいます。`,
            en: `X + Y = Σc = ${total.toString()} is fixed, so X·Y ≤ (Σc)²/4 with equality only when X = Y. W = ⌈${total.toString()}²/4⌉ = ${instance.k.toString()}. We read the paper’s ⌈¼ Σ c_i²⌉ as (Σc_i)².`,
          },
          items,
          [param('k')],
        ),
      ],
    };
  },
  liftCertificate: (_p, _b, side) => [...side],
  pushCertificate: (_p, _b, side) => [...side],
};
