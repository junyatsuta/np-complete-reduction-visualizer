/** 分割問題 → ビンパッキング／マルチプロセッサスケジューリング（どちらも「容量 ⌊合計/2⌋ の組 2 つ」） */
import type { ElementRef, LocalizedText, ProblemId, Reference, ReductionDef } from '../types';
import type { PartitionInstance } from '../problems/partition';
import type { BinsInstance } from '../problems/bins-common';
import { param, step } from './helpers';

const abs = (x: bigint): bigint => (x < 0n ? -x : x);
const itemRef = (id: string): ElementRef => ({ kind: 'item', id });

interface Words {
  item: LocalizedText;
  capacity: LocalizedText;
  bins: LocalizedText;
}

export function partitionToBins(
  id: string,
  to: ProblemId,
  name: LocalizedText,
  summary: LocalizedText,
  words: Words,
  references: Reference[],
): ReductionDef<PartitionInstance, string[], BinsInstance, string[][]> {
  return {
    id,
    from: 'partition',
    to,
    name,
    summary,
    blowup: { ja: '数の個数は同じか減る', en: 'Same number of items or fewer' },
    references,
    reduce(s) {
      const kept = s.items.filter((i) => i.value !== 0n);
      const zeros = s.items.filter((i) => i.value === 0n);
      const negatives = s.items.filter((i) => i.value < 0n);
      const items = kept.map((i) => ({ id: i.id, value: abs(i.value) }));
      const total = items.reduce((a, i) => a + i.value, 0n);
      const instance: BinsInstance = { items, capacity: total / 2n, bins: 2 };
      const trace = [
        step(
          { ja: `数をそのまま${words.item.ja}にする`, en: `Each number becomes ${words.item.en}` },
          {
            ja:
              `${words.item.ja}の大きさは正の数なので、負の数は符号を取ります。分割では「どちらの組に入れるか」を入れ替えれば符号を変えたのと同じなので、答えは変わりません。` +
              (zeros.length > 0 ? `0 はどちらの組に入れても合計を変えないので省きます。` : ''),
            en:
              `Sizes must be positive, so negative numbers lose their sign — moving a number to the other group has the same effect as flipping its sign.` +
              (zeros.length > 0 ? ' Zeros change no sum, so they are dropped.' : ''),
          },
          s.items.map((i) => itemRef(i.id)),
          items.map((i) => itemRef(i.id)),
        ),
        step(
          { ja: `${words.bins.ja}を 2、${words.capacity.ja}を合計の半分にする`, en: `Use 2 ${words.bins.en} with ${words.capacity.en} = half the total` },
          {
            ja: `合計は ${total}。容量 ${instance.capacity} の組 2 つに収まる ⇔ ちょうど半分ずつに分けられる${total % 2n === 1n ? '（合計が奇数なので、合わせて 1 足りず、収まりません）' : ''}。`,
            en: `The total is ${total}. Fitting into two groups of capacity ${instance.capacity} ⇔ splitting exactly in half${total % 2n === 1n ? ' (the total is odd, so the two groups are 1 short)' : ''}.`,
          },
          negatives.length > 0 ? negatives.map((i) => itemRef(i.id)) : [],
          [param('capacity'), param('bins')],
        ),
      ];
      return { instance, trace };
    },
    liftCertificate(s, _b, groups) {
      const first = new Set(groups[0] ?? []);
      // 符号を取った数は、もとの組では反対側に入る
      return s.items.filter((i) => i.value === 0n || first.has(i.id) !== i.value < 0n).map((i) => i.id);
    },
    pushCertificate(s, _b, side) {
      const a = new Set(side);
      const kept = s.items.filter((i) => i.value !== 0n);
      const first = kept.filter((i) => a.has(i.id) !== i.value < 0n).map((i) => i.id);
      const second = kept.filter((i) => a.has(i.id) === i.value < 0n).map((i) => i.id);
      return [first, second];
    },
  };
}
