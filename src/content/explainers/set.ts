import type { ProblemId } from '@/core/types';
import { L, type Explainer } from './types';

const U5 = ['u1', 'u2', 'u3', 'u4', 'u5'];
const fam = (sets: Record<string, string[]>) => Object.entries(sets).map(([id, members]) => ({ id, members }));

/** 集合の問題の例 */
export const SET_EXPLAINERS: Partial<Record<ProblemId, Explainer>> = {
  'set-cover': {
    instance: { universe: U5, sets: fam({ S1: ['u1', 'u2', 'u3'], S2: ['u2', 'u4'], S3: ['u3', 'u4', 'u5'], S4: ['u1', 'u5'] }), k: 2 },
    frames: [
      {
        text: L(
          '集合を k 個以下（ここでは 2 個）選んで、要素 u1〜u5 を1つ残らず含むようにできるかを問います。',
          'Can you choose at most k sets (here 2) that together contain every element u1–u5?',
        ),
      },
      {
        text: L('S1 と S3 なら、5つの要素がすべて含まれます（u3 は両方に入っていてもかまいません）。', 'S1 and S3 contain all five elements (it is fine that u3 is in both).'),
        cert: ['S1', 'S3'],
        verdict: 'yes',
      },
    ],
  },

  'set-packing': {
    instance: { universe: U5, sets: fam({ S1: ['u1', 'u2'], S2: ['u2', 'u3'], S3: ['u3', 'u4'], S4: ['u4', 'u5'] }), k: 2 },
    frames: [
      {
        text: L(
          '集合を k 個以上（ここでは 2 個）選んで、選んだ集合どうしが要素を共有しないようにできるかを問います。',
          'Can you choose at least k sets (here 2) so that no two chosen sets share an element?',
        ),
      },
      {
        text: L('S1 と S3 なら共有する要素がありません。', 'S1 and S3 share nothing.'),
        cert: ['S1', 'S3'],
        verdict: 'yes',
      },
    ],
  },

  'exact-cover': {
    instance: { universe: U5, sets: fam({ S1: ['u1', 'u2'], S2: ['u2', 'u3'], S3: ['u3', 'u4', 'u5'], S4: ['u1', 'u4'], S5: ['u2', 'u5'] }) },
    frames: [
      {
        text: L(
          '集合をいくつか選んで、どの要素もちょうど1回ずつ含まれるようにできるかを問います。足りなくても、重なってもいけません。',
          'Can you choose sets so that every element is covered exactly once — no gaps and no overlaps?',
        ),
      },
      {
        text: L('S1 = {u1, u2} と S3 = {u3, u4, u5} なら、5つの要素をちょうど1回ずつ含みます。', 'S1 = {u1, u2} and S3 = {u3, u4, u5} cover each element exactly once.'),
        cert: ['S1', 'S3'],
        verdict: 'yes',
      },
    ],
  },

  x3c: {
    instance: { universe: ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'], sets: fam({ S1: ['u1', 'u2', 'u3'], S2: ['u3', 'u4', 'u5'], S3: ['u4', 'u5', 'u6'], S4: ['u1', 'u2', 'u4'] }) },
    frames: [
      {
        text: L(
          '完全被覆と同じですが、どの集合も要素をちょうど3個持っています（X3C は Exact Cover by 3-sets の略）。',
          'Like exact cover, but every set has exactly three elements (X3C = Exact Cover by 3-sets).',
        ),
      },
      {
        text: L('S1 と S3 なら、6つの要素をちょうど1回ずつ含みます。', 'S1 and S3 cover the six elements exactly once.'),
        cert: ['S1', 'S3'],
        verdict: 'yes',
      },
    ],
  },

  'hitting-set': {
    instance: { universe: U5, sets: fam({ S1: ['u1', 'u2'], S2: ['u2', 'u3', 'u4'], S3: ['u4', 'u5'], S4: ['u1', 'u3', 'u5'] }) },
    frames: [
      {
        text: L(
          '要素をいくつか選んで、どの集合にも選んだ要素がちょうど1つずつ入るようにできるかを問います。',
          'Can you pick elements so that every set contains exactly one of them?',
        ),
      },
      {
        text: L('u1 と u4 なら、S1, S2, S3, S4 のどれにもちょうど1つずつ入ります。', 'Picking u1 and u4 puts exactly one in each of S1, S2, S3, S4.'),
        cert: ['u1', 'u4'],
        verdict: 'yes',
      },
    ],
  },

  '3dm': {
    instance: {
      q: 3,
      triples: [
        [1, 2, 1],
        [1, 1, 2],
        [2, 3, 1],
        [3, 2, 3],
        [2, 1, 3],
      ],
    },
    frames: [
      {
        text: L(
          'W・X・Y の3つのグループに 3 個ずつ要素があり、三つ組（W・X・Y から1個ずつ）が与えられます。三つ組を選んで、全部の要素をちょうど1回ずつ使えるかを問います。',
          'Groups W, X, Y have three elements each, and some triples (one from each group) are given. Can you choose triples that use every element exactly once?',
        ),
      },
      {
        text: L('m2, m3, m4 を選べば、9個の要素をちょうど1回ずつ使えます。', 'Choosing m2, m3, m4 uses all nine elements exactly once.'),
        cert: ['m2', 'm3', 'm4'],
        verdict: 'yes',
      },
    ],
  },

  'set-splitting': {
    instance: {
      universe: ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'],
      sets: fam({ S1: ['u1', 'u2', 'u3'], S2: ['u3', 'u4'], S3: ['u4', 'u5', 'u6'], S4: ['u1', 'u5'], S5: ['u2', 'u6'] }),
    },
    frames: [
      {
        text: L(
          '要素 u1〜u6 を組 A と組 B に分けて、どの集合にも A の要素と B の要素の両方が入るようにできるかを問います。',
          'Can you split the elements u1–u6 into groups A and B so that every set contains elements of both A and B?',
        ),
      },
      {
        text: L(
          'A = {u1, u3, u6}、B = {u2, u4, u5} と分ければ、S1〜S5 のどれにも A と B の要素が両方入ります。',
          'With A = {u1, u3, u6} and B = {u2, u4, u5}, each of S1–S5 contains elements of both groups.',
        ),
        cert: ['u1', 'u3', 'u6'],
        verdict: 'yes',
      },
    ],
  },
};
