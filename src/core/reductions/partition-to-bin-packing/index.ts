import { REFS } from '../helpers';
import { partitionToBins } from '../partition-bins';

export const partitionToBinPacking = partitionToBins(
  'partition-to-bin-packing',
  'bin-packing',
  { ja: '分割問題 → ビンパッキング', en: 'Partition → Bin Packing' },
  {
    ja: '数を品物の大きさにし、容量が合計の半分の箱を 2 つ用意する。2 箱に収まる ⇔ ちょうど半分ずつに分けられる。',
    en: 'Numbers become item sizes; use 2 bins of capacity half the total. They fit ⇔ the numbers split exactly in half.',
  },
  {
    item: { ja: '品物', en: 'an item' },
    capacity: { ja: '箱の容量', en: 'capacity' },
    bins: { ja: '箱の数', en: 'bins' },
  },
  [{ ...REFS.gareyJohnson1979, locator: '[SR1] BIN PACKING（PARTITION から）' }],
);
