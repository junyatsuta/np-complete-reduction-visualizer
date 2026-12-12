import { withCondition } from '../condition';
import { binsProblem, type BinsCertificate, type BinsInstance } from '../bins-common';

/**
 * マルチプロセッサスケジューリング（Garey & Johnson [SS8] MULTIPROCESSOR SCHEDULING）。
 * 長さの決まった仕事を m 台の機械に割り振って、どの機械も締切 D までに終えられるか。
 * 形はビンパッキングと同じ（items＝仕事の長さ、capacity＝締切 D、bins＝機械の数 m）。
 */
export type SchedulingInstance = BinsInstance;
export type SchedulingCertificate = BinsCertificate;

export const schedulingProblem = binsProblem(
  'multiprocessor-scheduling',
  withCondition({ ja: 'マルチプロセッサスケジューリング', en: 'Multiprocessor Scheduling' }, { ja: '締切 D までに終える', en: 'finish by deadline D' }),
  {
    ja: '長さの決まった仕事を m 台の機械に分けて、全部を時刻 D までに終えられるか',
    en: 'Can the jobs be split among m machines so that all finish by time D?',
  },
  {
    items: { ja: '仕事', en: 'Jobs' },
    capacity: { ja: '締切 D', en: 'Deadline D' },
    bins: { ja: '機械の数 m', en: 'Machines m' },
  },
);
