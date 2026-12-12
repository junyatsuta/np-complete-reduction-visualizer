import { REFS } from '../helpers';
import { partitionToBins } from '../partition-bins';

export const partitionToScheduling = partitionToBins(
  'partition-to-multiprocessor-scheduling',
  'multiprocessor-scheduling',
  { ja: '分割問題 → マルチプロセッサスケジューリング', en: 'Partition → Multiprocessor Scheduling' },
  {
    ja: '数を仕事の長さにし、機械 2 台・締切を合計の半分にする。締切に間に合う ⇔ ちょうど半分ずつに分けられる。',
    en: 'Numbers become job lengths; use 2 machines and deadline half the total. All jobs finish in time ⇔ the numbers split exactly in half.',
  },
  {
    item: { ja: '仕事', en: 'a job' },
    capacity: { ja: '締切', en: 'deadline' },
    bins: { ja: '機械の数', en: 'machines' },
  },
  [{ ...REFS.gareyJohnson1979, locator: '[SS8] MULTIPROCESSOR SCHEDULING（PARTITION から）' }],
);
