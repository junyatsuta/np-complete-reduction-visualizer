import { makePartitionProblem } from '../partition-common';

/** 3分割：3s 個の数を、合計 T の3つ組 s 個に分けられるか（T/4 < a < T/2） */
export const threePartitionProblem = makePartitionProblem(
  '3-partition',
  3,
  { ja: '3分割問題', en: '3-Partition' },
  {
    ja: '数を3個ずつの組に分けて、どの組の合計も同じ値 T にできるか',
    en: 'Can the numbers be split into triples that all add up to the same T?',
  },
  96,
);
