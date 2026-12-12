import type { ElementRef, ReductionDef } from '../../types';
import type { SubsetSumInstance } from '../../problems/subset-sum';
import type { PartitionInstance } from '../../problems/partition';
import { REFS, param, step } from '../helpers';

/** 足す2つの数（Karp の c_{r+1}・c_{r+2}）のID。もとの数のIDと重ならないようにする */
export function extraIds(s: SubsetSumInstance): [string, string] {
  const used = new Set(s.items.map((i) => i.id));
  let a = 'b+1';
  let b = 'Σ+1−b';
  while (used.has(a)) a += "'";
  while (used.has(b)) b += "'";
  return [a, b];
}

export const subsetSumToPartition: ReductionDef<SubsetSumInstance, string[], PartitionInstance, string[]> = {
  id: 'subset-sum-to-partition',
  from: 'subset-sum',
  to: 'partition',
  name: { ja: '部分和（Karp の KNAPSACK） → 分割問題', en: 'Subset Sum (Karp’s KNAPSACK) → Partition' },
  summary: {
    ja: '数 a_i に、b + 1 と Σa + 1 − b の2つを足す。この2つは同じ組に入れない（合わせると半分を超える）ので、b + 1 の側に残る数の合計は Σa − b、反対側は b になる。',
    en: 'Add the two numbers b + 1 and Σa + 1 − b. They cannot share a side (together they exceed half), so the numbers beside b + 1 add to Σa − b and those on the other side to b.',
  },
  blowup: { ja: '数 r + 2 個', en: 'r + 2 numbers' },
  references: [{ ...REFS.karp1972, locator: 'p. 100（KNAPSACK ∝ PARTITION）' }],
  reduce(s) {
    const total = s.items.reduce((a, i) => a + i.value, 0n);
    const [x, y] = extraIds(s);
    const instance: PartitionInstance = {
      items: [...s.items.map((i) => ({ id: i.id, value: i.value })), { id: x, value: s.target + 1n }, { id: y, value: total + 1n - s.target }],
    };
    const items = s.items.map((i): ElementRef => ({ kind: 'item', id: i.id }));
    return {
      instance,
      trace: [
        step(
          { ja: 'もとの数をそのまま使う', en: 'Keep the original numbers' },
          { ja: 'c_i = a_i（i = 1 … r）。', en: 'c_i = a_i for i = 1 … r.' },
          items,
          items,
        ),
        step(
          { ja: '2つの数を足す', en: 'Add two numbers' },
          {
            ja: `c_{r+1} = b + 1 = ${(s.target + 1n).toString()}、c_{r+2} = Σa + 1 − b = ${(total + 1n - s.target).toString()}。全体の合計は 2Σa + 2 なので、半分は Σa + 1 = ${(total + 1n).toString()}。足した2つの和は Σa + 2 で半分を超えるため、別々の組に入ります。b + 1 の組に入るもとの数の合計は Σa − b、もう一方の組のもとの数の合計は b です。`,
            en: `c_{r+1} = b + 1 = ${(s.target + 1n).toString()} and c_{r+2} = Σa + 1 − b = ${(total + 1n - s.target).toString()}. The total is 2Σa + 2, so each side must sum to Σa + 1 = ${(total + 1n).toString()}. The two new numbers add to Σa + 2, more than half, so they go to different sides; the original numbers beside b + 1 add to Σa − b and the others to b.`,
          },
          [param('target')],
          [
            { kind: 'item', id: x },
            { kind: 'item', id: y },
          ],
        ),
      ],
    };
  },
  // b + 1 と反対の組にあるもとの数が、合計 b の部分集合
  liftCertificate: (s, _b, side) => {
    const [x] = extraIds(s);
    const inSide = new Set(side);
    const pick = (id: string) => (inSide.has(x) ? !inSide.has(id) : inSide.has(id));
    return s.items.filter((i) => pick(i.id)).map((i) => i.id);
  },
  pushCertificate: (s, _b, chosen) => [...chosen, extraIds(s)[1]],
};
