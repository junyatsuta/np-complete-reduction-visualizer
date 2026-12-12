import type { ElementRef, ReductionDef } from '../../types';
import type { ExactCoverInstance } from '../../problems/exact-cover';
import type { SubsetSumInstance } from '../../problems/subset-sum';
import { REFS, param, step } from '../helpers';

const labelOf = (layout: { type: string; labels?: Record<string, string> } | undefined, id: string) =>
  layout?.type === 'labels' ? (layout.labels?.[id] ?? id) : id;

export const exactCoverToSubsetSum: ReductionDef<ExactCoverInstance, string[], SubsetSumInstance, string[]> = {
  id: 'exact-cover-to-subset-sum',
  from: 'exact-cover',
  to: 'subset-sum',
  name: { ja: '完全被覆 → 部分和（Karp の KNAPSACK）', en: 'Exact Cover → Subset Sum (Karp’s KNAPSACK)' },
  summary: {
    ja: 'd = 集合の数 + 1 進数で、集合 S_j を「含む要素の桁が 1」の数 a_j にする。目標は全部の桁が 1 の数。d 進数なので繰り上がりが起きず、和が目標 ⇔ どの要素もちょうど1回。',
    en: 'In base d = (number of sets) + 1, set S_j becomes the number a_j with digit 1 at each of its elements. The target has every digit 1. With no carries in base d, hitting the target ⇔ each element exactly once.',
  },
  blowup: { ja: '数 r 個、桁数 t（d = r + 1 進）', en: 'r numbers with t digits in base d = r + 1' },
  references: [{ ...REFS.karp1972, locator: 'p. 100（EXACT COVER ∝ KNAPSACK。Karp の KNAPSACK は Σ a_j x_j = b の形）' }],
  reduce(ec, inputLayout) {
    const r = ec.sets.length;
    const d = BigInt(r + 1);
    const t = ec.universe.length;
    const place = new Map(ec.universe.map((u, i) => [u, d ** BigInt(i)]));
    const instance: SubsetSumInstance = {
      items: ec.sets.map((s) => ({ id: s.id, value: s.members.reduce((a, u) => a + (place.get(u) ?? 0n), 0n) })),
      target: ec.universe.reduce((a, u) => a + (place.get(u) ?? 0n), 0n),
    };
    return {
      instance,
      layoutHint: {
        type: 'table',
        // 上の桁（最後の要素）から並べる
        columnLabels: [...ec.universe].reverse().map((u) => labelOf(inputLayout, u)),
        base: r + 1,
        rowLabels: Object.fromEntries(ec.sets.map((s) => [s.id, labelOf(inputLayout, s.id)])),
      },
      trace: [
        step(
          { ja: '集合を d 進数の数にする', en: 'Sets become base-d numbers' },
          {
            ja: `d = ${r} + 1 = ${r + 1}。要素 u_i に d^(i−1) の桁を割り当て、集合 S_j を「含む要素の桁が 1、ほかが 0」の数 a_j にします。桁ごとの 1 の数は集合の数 ${r} 以下なので、いくつ足しても繰り上がりません。`,
            en: `d = ${r} + 1 = ${r + 1}. Element u_i gets the digit d^(i−1), and set S_j becomes a_j with digit 1 at its elements and 0 elsewhere. A digit collects at most ${r} ones, so adding never carries.`,
          },
          ec.sets.map((s): ElementRef => ({ kind: 'item', id: s.id })),
          ec.sets.map((s): ElementRef => ({ kind: 'item', id: s.id })),
        ),
        step(
          { ja: '目標値を「全部の桁が 1」にする', en: 'The target has every digit 1' },
          {
            ja: `b = (d^t − 1)/(d − 1) = ${instance.target.toString()}（${t} 桁すべて 1）。繰り上がりがないので、和が b ⇔ どの桁もちょうど1回 1 になる ⇔ どの要素もちょうど1つの集合に入る。`,
            en: `b = (d^t − 1)/(d − 1) = ${instance.target.toString()} (all ${t} digits are 1). Without carries, the sum is b ⇔ every digit gets exactly one 1 ⇔ every element is in exactly one chosen set.`,
          },
          ec.universe.map((u): ElementRef => ({ kind: 'vertex', id: u })),
          [param('target')],
        ),
      ],
    };
  },
  liftCertificate: (_ec, _b, ids) => [...ids],
  pushCertificate: (_ec, _b, ids) => [...ids],
};
