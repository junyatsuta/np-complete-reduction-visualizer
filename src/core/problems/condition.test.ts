import { describe, expect, test } from 'vitest';
import { PROBLEM_IDS, getProblem } from '../registry';
import type { ProblemId } from '../types';

/** 最適化の形が NP 困難で、しきい値の条件を付けた判定の形が NP 完全な問題 */
const CONDITIONED: ProblemId[] = [
  'tsp',
  'longest-path',
  'max-2sat',
  'max-cut',
  'knapsack',
  'bin-packing',
  'multiprocessor-scheduling',
  'clique',
  'independent-set',
  'vertex-cover',
  'dominating-set',
  'set-cover',
  'set-packing',
  'feedback-vertex-set',
  'feedback-arc-set',
  'clique-cover',
  'chromatic-number',
  'steiner-tree',
  'job-sequencing',
  'degree-constrained-spanning-tree',
];

describe('条件付きの問題の名前', () => {
  test('しきい値を持つ問題には条件があり、それ以外にはない', () => {
    const withCondition = PROBLEM_IDS.filter((id) => getProblem(id).condition).sort();
    expect(withCondition).toEqual([...CONDITIONED].sort());
  });

  test('名前は「短い名前（条件）」の形', () => {
    for (const id of CONDITIONED) {
      const { name, condition } = getProblem(id);
      expect(name.ja).toBe(`${condition?.base.ja}（${condition?.text.ja}）`);
      expect(name.en).toBe(`${condition?.base.en} (${condition?.text.en})`);
    }
  });
});
