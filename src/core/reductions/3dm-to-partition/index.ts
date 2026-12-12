import type { ElementRef, ReductionDef } from '../../types';
import { tripleId, type ThreeDmInstance } from '../../problems/3dm';
import type { PartitionInstance } from '../../problems/partition';
import { REFS, step } from '../helpers';

/** 数の ID：三つ組ごとの a、調整用の b1・b2 */
export const B1 = 'b1';
export const B2 = 'b2';
export const numberId = (i: number): string => `a${i + 1}`;

/** 1つの区画の幅（ビット数）。三つ組を全部足しても区画からあふれないよう、2^p > 三つ組の数 にする */
export const zoneBits = (k: number): number => {
  let p = 1;
  while (1 << p <= k) p += 1;
  return p;
};

function numbers(s: ThreeDmInstance) {
  const p = BigInt(zoneBits(s.triples.length));
  const q = BigInt(s.q);
  const bit = (zone: bigint) => 1n << (p * zone);
  // 区画は 3q 個。左から w1..wq、x1..xq、y1..yq の順（w_f は区画 3q − f、x_g は 2q − g、y_h は q − h）
  const a = s.triples.map(([f, g, h]) => bit(3n * q - BigInt(f)) + bit(2n * q - BigInt(g)) + bit(q - BigInt(h)));
  let target = 0n;
  for (let z = 0n; z < 3n * q; z++) target += bit(z);
  const sum = a.reduce((x, y) => x + y, 0n);
  return { p: Number(p), a, target, b1: 2n * sum - target, b2: sum + target, sum };
}

export const threeDmToPartition: ReductionDef<ThreeDmInstance, string[], PartitionInstance, string[]> = {
  id: '3dm-to-partition',
  from: '3dm',
  to: 'partition',
  name: { ja: '3次元マッチング → 分割問題', en: '3DM → Partition' },
  summary: {
    ja: '3q 個の要素ごとに桁の区画を用意し、三つ組を「3つの区画に 1 が立った数」にする。全区画が 1 になる組み合わせ（＝完全マッチング）を、2つの調整用の数 b1・b2 で「ちょうど半分」の問題に直す。',
    en: 'Give each of the 3q elements its own block of digits, and turn each triple into a number with a 1 in three blocks. Two balancing numbers b1, b2 turn “all blocks equal 1” (a perfect matching) into “split exactly in half”.',
  },
  blowup: { ja: '数 k + 2 個、各 3qp ビット（p ≈ log₂ k）', en: 'k + 2 numbers of 3qp bits each (p ≈ log₂ k)' },
  references: [{ ...REFS.gareyJohnson1979, locator: 'Theorem 3.5（3DM ∝ PARTITION）' }],
  reduce(s) {
    const { p, a, target, b1, b2, sum } = numbers(s);
    // 三つ組が1つもないと S = 0 で、b1 と b2 を同じ組に入れられてしまう。そのときは合計が奇数の数1つにして「いいえ」にそろえる
    const items =
      s.triples.length === 0
        ? [{ id: B1, value: 1n }]
        : [...a.map((value, i) => ({ id: numberId(i), value })), { id: B1, value: b1 }, { id: B2, value: b2 }];
    const instance: PartitionInstance = { items };
    const tripleRefs: ElementRef[] = s.triples.map((_, i) => ({ kind: 'item', id: tripleId(i) }));
    const aRefs: ElementRef[] = a.map((_, i) => ({ kind: 'item', id: numberId(i) }));
    return {
      instance,
      trace: [
        step(
          { ja: '三つ組を、3つの区画に 1 が立った数にする', en: 'Each triple becomes a number with three 1-blocks' },
          {
            ja: `2進数の桁を ${p} 桁ずつの区画に分け、要素 w1〜wq・x1〜xq・y1〜yq に1区画ずつ割り当てます（全部で ${3 * s.q} 区画）。三つ組 (w, x, y) は、その3要素の区画の一番下の桁に 1 を立てた数です。区画は ${p} 桁あるので、三つ組を全部足しても隣の区画に繰り上がりません。`,
            en: `Split the binary digits into blocks of ${p}, one block per element w1…wq, x1…xq, y1…yq (${3 * s.q} blocks). Triple (w, x, y) is the number with a 1 at the bottom of each of its three blocks. With ${p} digits per block, adding all triples never carries into the next block.`,
          },
          tripleRefs,
          aRefs,
        ),
        step(
          { ja: '目標 B：全区画が 1 の数', en: 'Target B: every block equal to 1' },
          {
            ja: `三つ組の数を選んで合計が B = ${target}（全区画が 1）になる ⇔ どの要素もちょうど1回ずつ覆われる ⇔ 完全マッチング。`,
            en: `Choosing triples whose numbers add up to B = ${target} (every block 1) ⇔ every element is covered exactly once ⇔ a perfect matching.`,
          },
          [],
          [],
        ),
        step(
          { ja: '調整用の数 b1・b2 を足す', en: 'Add the balancing numbers b1, b2' },
          {
            ja: `三つ組の数の合計を S = ${sum} として、b1 = 2S − B、b2 = S + B を足します。全体の合計は 4S なので、半分は 2S。b1 と b2 は一緒の組に入れられない（合わせると 3S）ので、b1 の組の残りの合計がちょうど B になる ⇔ 完全マッチング。`,
            en: `With S = ${sum} the sum of the triple numbers, add b1 = 2S − B and b2 = S + B. The total is 4S, half is 2S. b1 and b2 cannot share a group (together 3S), so b1’s group must contain triples adding to exactly B ⇔ a perfect matching.`,
          },
          [],
          items.filter((i) => i.id === B1 || i.id === B2).map((i): ElementRef => ({ kind: 'item', id: i.id })),
        ),
      ],
    };
  },
  liftCertificate(s, _b, side) {
    const set = new Set(side);
    const withB1 = set.has(B1);
    return s.triples.map((_, i) => i).filter((i) => set.has(numberId(i)) === withB1).map(tripleId);
  },
  pushCertificate(s, _b, matching) {
    const chosen = new Set(matching);
    return [...s.triples.map((_, i) => i).filter((i) => chosen.has(tripleId(i))).map(numberId), B1];
  },
};
