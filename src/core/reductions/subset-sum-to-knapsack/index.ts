import type { ElementRef, ReductionDef } from '../../types';
import type { SubsetSumInstance } from '../../problems/subset-sum';
import type { KnapsackInstance } from '../../problems/knapsack';
import { REFS, param, step } from '../helpers';

export const subsetSumToKnapsack: ReductionDef<SubsetSumInstance, string[], KnapsackInstance, string[]> = {
  id: 'subset-sum-to-knapsack',
  from: 'subset-sum',
  to: 'knapsack',
  name: { ja: '部分和 → ナップサック', en: 'Subset Sum → Knapsack' },
  summary: {
    ja: '各数を「重さ＝価値」の品物にし、容量と目標価値をどちらも目標値にする。重さ ≤ T かつ価値 ≥ T ⇔ 合計 = T。',
    en: 'Each number becomes an item whose weight equals its value; capacity and goal are both the target. Weight ≤ T and value ≥ T ⇔ sum = T.',
  },
  blowup: { ja: '線形（品物の数 = 数の個数）', en: 'Linear (one item per number)' },
  references: [{ ...REFS.gareyJohnson1979, locator: '§3.2.1, Problem [MP9] KNAPSACK' }, REFS.karp1972],
  reduce(s, inputLayout) {
    const instance: KnapsackInstance = {
      items: s.items.map((it) => ({ id: it.id, weight: it.value, value: it.value })),
      capacity: s.target,
      goal: s.target,
    };
    const items = s.items.map((it): ElementRef => ({ kind: 'item', id: it.id }));
    return {
      instance,
      layoutHint: inputLayout,
      trace: [
        step(
          { ja: '数を「重さ＝価値」の品物にする', en: 'Numbers become items with weight = value' },
          {
            ja: '各数 a を、重さ a・価値 a の品物にします。',
            en: 'Each number a becomes an item of weight a and value a.',
          },
          items,
          items,
        ),
        step(
          { ja: '容量と目標価値を目標値にする', en: 'Capacity and goal both equal the target' },
          {
            ja: `容量 = 目標価値 = ${s.target.toString()}。重さの合計が目標値以下で、価値（＝同じ合計）が目標値以上なら、合計はちょうど目標値です。`,
            en: `Capacity = goal = ${s.target.toString()}. A total that is both ≤ and ≥ the target is exactly the target.`,
          },
          [param('target')],
          [param('capacity'), param('goal')],
        ),
      ],
    };
  },
  liftCertificate: (_a, _b, ids) => [...ids],
  pushCertificate: (_a, _b, ids) => [...ids],
};
