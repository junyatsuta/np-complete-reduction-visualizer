import type { ProblemId } from '@/core/types';
import { L, type Explainer } from './types';

const items = (vals: bigint[], prefix = 'a') => vals.map((value, i) => ({ id: `${prefix}${i + 1}`, value }));

/** 数の問題の例 */
export const NUMBER_EXPLAINERS: Partial<Record<ProblemId, Explainer>> = {
  'subset-sum': {
    instance: { items: items([3n, 34n, 4n, 12n, 5n, 2n]), target: 9n },
    frames: [
      {
        text: L(
          '数の中からいくつかを選んで、合計をちょうど目標の数（ここでは 9）にできるかを問います。',
          'Can you choose some of the numbers so that they add up to exactly the target (here 9)?',
        ),
      },
      {
        text: L('4 + 5 = 9 でぴったりです。数が増えると、選び方は 2ⁿ 通りに増えていきます。', '4 + 5 = 9 hits the target exactly. With n numbers there are 2ⁿ possible choices.'),
        cert: ['a3', 'a5'],
        verdict: 'yes',
      },
    ],
  },

  knapsack: {
    instance: {
      items: [
        { id: 'a1', weight: 4n, value: 5n },
        { id: 'a2', weight: 3n, value: 4n },
        { id: 'a3', weight: 2n, value: 3n },
        { id: 'a4', weight: 1n, value: 1n },
      ],
      capacity: 5n,
      goal: 7n,
    },
    frames: [
      {
        text: L(
          '品物にはそれぞれ重さと価値があります。重さの合計を容量（5）以下に抑えながら、価値の合計を目標（7）以上にできるかを問います。',
          'Each item has a weight and a value. Can you pack items of total weight at most the capacity (5) and total value at least the goal (7)?',
        ),
      },
      {
        text: L('重さ 3 と 2 の品物を選べば、重さ 5・価値 7 で条件を満たします。', 'Choosing the items of weight 3 and 2 gives weight 5 and value 7, which meets both conditions.'),
        cert: ['a2', 'a3'],
        verdict: 'yes',
      },
    ],
  },

  partition: {
    instance: { items: items([3n, 1n, 1n, 2n, 2n, 1n]) },
    frames: [
      {
        text: L(
          '数を2つの組に分けて、両方の合計を等しくできるかを問います（ここでは全部で 10 なので、5 ずつ）。',
          'Can the numbers be split into two groups with equal sums? (They total 10 here, so 5 each.)',
        ),
      },
      {
        text: L('3 + 1 + 1 = 5 と、残りの 2 + 2 + 1 = 5 に分けられます。', '3 + 1 + 1 = 5 and the rest, 2 + 2 + 1 = 5.'),
        cert: ['a1', 'a2', 'a3'],
        verdict: 'yes',
      },
    ],
  },

  '4-partition': {
    instance: { items: items([9n, 10n, 11n, 9n, 10n, 11n, 9n, 11n]), target: 40n },
    frames: [
      {
        text: L(
          '数を4個ずつの組に分けて、どの組の合計も目標の数（ここでは 40）にできるかを問います。',
          'Can the numbers be split into groups of four, each adding up to the target (here 40)?',
        ),
      },
      {
        text: L('9 + 10 + 11 + 10 と 9 + 11 + 9 + 11 なら、どちらも 40 です。', '9 + 10 + 11 + 10 and 9 + 11 + 9 + 11 both make 40.'),
        cert: [
          ['a1', 'a2', 'a3', 'a5'],
          ['a4', 'a6', 'a7', 'a8'],
        ],
        verdict: 'yes',
      },
    ],
  },

  '3-partition': {
    instance: { items: items([4n, 5n, 6n, 4n, 4n, 7n]), target: 15n },
    frames: [
      {
        text: L(
          '数を3個ずつの組に分けて、どの組の合計も目標の数（ここでは 15）にできるかを問います。',
          'Can the numbers be split into groups of three, each adding up to the target (here 15)?',
        ),
      },
      {
        text: L(
          '5 + 6 + 4 と 4 + 4 + 7 なら、どちらも 15 です。数が小さくても難しいままなので、テトリスなどの帰着に使われます。',
          '5 + 6 + 4 and 4 + 4 + 7 both make 15. It stays hard even with small numbers, which is why it is used for puzzles such as Tetris.',
        ),
        cert: [
          ['a2', 'a3', 'a1'],
          ['a4', 'a5', 'a6'],
        ],
        verdict: 'yes',
      },
    ],
  },

  'bin-packing': {
    instance: { items: items([5n, 4n, 3n, 3n, 2n, 1n]), capacity: 9n, bins: 2 },
    frames: [
      {
        text: L(
          '大きさのある品物を、容量 9 の箱 2 個に詰め切れるかを問います。どの箱も中身の合計が容量を超えてはいけません。',
          'Can the items be packed into 2 bins of capacity 9, without any bin going over capacity?',
        ),
      },
      {
        text: L(
          '5 + 4 = 9 を1つ目の箱に、残りの 3 + 3 + 2 + 1 = 9 を2つ目の箱に入れれば、どちらもちょうど容量に収まります。',
          'Putting 5 + 4 = 9 in the first bin and the rest, 3 + 3 + 2 + 1 = 9, in the second fills both bins exactly.',
        ),
        cert: [
          ['a1', 'a2'],
          ['a3', 'a4', 'a5', 'a6'],
        ],
        verdict: 'yes',
      },
    ],
  },

  'multiprocessor-scheduling': {
    instance: { items: items([4n, 3n, 3n, 2n, 2n], 'j'), capacity: 7n, bins: 2 },
    frames: [
      {
        text: L(
          '処理時間の決まった仕事を 2 台の機械に割り振って、全部が時刻 7 までに終わるようにできるかを問います。機械は仕事を1つずつ順に処理します。',
          'Assign jobs with given lengths to 2 machines so that everything finishes by time 7. Each machine runs its jobs one after another.',
        ),
      },
      {
        text: L('4 + 3 = 7 と 3 + 2 + 2 = 7 に分ければ、両方の機械がちょうど 7 で終わります。', 'Splitting into 4 + 3 = 7 and 3 + 2 + 2 = 7 finishes both machines at exactly 7.'),
        cert: [
          ['j1', 'j2'],
          ['j3', 'j4', 'j5'],
        ],
        verdict: 'yes',
      },
    ],
  },

  'job-sequencing': {
    instance: {
      jobs: [
        { id: 'A', time: 2n, deadline: 2n, penalty: 3n },
        { id: 'B', time: 1n, deadline: 3n, penalty: 2n },
        { id: 'C', time: 2n, deadline: 3n, penalty: 1n },
      ],
      k: 1n,
    },
    frames: [
      {
        text: L(
          '仕事を1つずつ順に処理します。締め切りに遅れた仕事には罰金がかかります。罰金の合計を k 以下（ここでは 1）にできる順番があるかを問います。',
          'Jobs are done one at a time. A job that finishes after its deadline costs its penalty. Is there an order whose total penalty is at most k (here 1)?',
        ),
      },
      {
        text: L('A → B → C の順なら、遅れるのは罰金 1 の C だけです。', 'In the order A → B → C, only C (penalty 1) is late.'),
        cert: ['A', 'B', 'C'],
        verdict: 'yes',
      },
    ],
  },
};
