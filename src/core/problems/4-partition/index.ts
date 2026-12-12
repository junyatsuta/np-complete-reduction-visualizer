import { makePartitionProblem } from '../partition-common';

/** 4分割：4m 個の数を、合計 B の4つ組 m 個に分けられるか（B/5 < a < B/3） */
export const fourPartitionProblem = makePartitionProblem(
  '4-partition',
  4,
  { ja: '4分割問題', en: '4-Partition' },
  {
    ja: '数を4個ずつの組に分けて、どの組の合計も同じ値 B にできるか',
    en: 'Can the numbers be split into quadruples that all add up to the same B?',
  },
  40,
);
