import { withCondition } from '../condition';
import { binsProblem, type BinsCertificate, type BinsInstance } from '../bins-common';

/** ビンパッキング（Garey & Johnson [SR1] BIN PACKING）：品物を、容量 B の箱 k 個に詰められるか */
export type BinPackingInstance = BinsInstance;
export type BinPackingCertificate = BinsCertificate;

export const binPackingProblem = binsProblem(
  'bin-packing',
  withCondition({ ja: 'ビンパッキング', en: 'Bin Packing' }, { ja: '箱 k 個以内', en: '≤ k bins' }),
  {
    ja: '大きさの決まった品物を、容量 B の箱 k 個に詰め込めるか',
    en: 'Can the items be packed into k bins of capacity B?',
  },
  {
    items: { ja: '品物', en: 'Items' },
    capacity: { ja: '箱の容量 B', en: 'Capacity B' },
    bins: { ja: '箱の数 k', en: 'Bins k' },
  },
);
