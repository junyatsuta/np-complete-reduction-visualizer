import type { ElementRef, ReductionDef } from '../../types';
import type { SubsetSumInstance } from '../../problems/subset-sum';
import type { JobSequencingInstance } from '../../problems/job-sequencing';
import { REFS, param, step } from '../helpers';

export const subsetSumToJobSequencing: ReductionDef<SubsetSumInstance, string[], JobSequencingInstance, string[]> = {
  id: 'subset-sum-to-job-sequencing',
  from: 'subset-sum',
  to: 'job-sequencing',
  name: { ja: '部分和（Karp の KNAPSACK） → ジョブの順序づけ', en: 'Subset Sum (Karp’s KNAPSACK) → Job Sequencing' },
  summary: {
    ja: '数 a_i を、処理時間も罰金も a_i で締め切りが b のジョブにする。罰金の合計 ≤ Σa − b ⇔ 締め切りまでに合計 b 以上を終えられる ⇔ 合計がちょうど b の部分集合がある。',
    en: 'Each number a_i becomes a job with time and penalty a_i and deadline b. Total penalty ≤ Σa − b ⇔ work of at least b finishes by the deadline ⇔ some subset sums to exactly b.',
  },
  blowup: { ja: 'ジョブ r 個（数はそのまま）', en: 'r jobs (same numbers)' },
  references: [{ ...REFS.karp1972, locator: 'p. 100（KNAPSACK ∝ SEQUENCING。k の値は論文に書かれていない）' }],
  experimental: true,
  experimentalNote: {
    ja: '論文には p = r、T_i = P_i = a_i、D_i = b だけが書かれていて、罰金の上限 k の値がありません。k = Σa_i − b としました（締め切りまでに終わるジョブの合計が b になるときに限り、罰金の合計が k になる）。',
    en: 'The paper gives only p = r, T_i = P_i = a_i and D_i = b, without the penalty limit k. We use k = Σa_i − b (the penalty reaches k exactly when the on-time jobs add up to b).',
  },
  reduce(s) {
    const total = s.items.reduce((a, i) => a + i.value, 0n);
    const instance: JobSequencingInstance = {
      jobs: s.items.map((i) => ({ id: i.id, time: i.value, deadline: s.target, penalty: i.value })),
      k: total - s.target,
    };
    const items = s.items.map((i): ElementRef => ({ kind: 'item', id: i.id }));
    return {
      instance,
      trace: [
        step(
          { ja: '数をジョブにする', en: 'Numbers become jobs' },
          {
            ja: `数 a_i ごとに、処理時間 a_i・罰金 a_i・締め切り b = ${s.target.toString()} のジョブを作ります。締め切りはどれも同じなので、間に合うのは先頭から合計 b 以下までのジョブです。`,
            en: `Each a_i becomes a job with time a_i, penalty a_i and deadline b = ${s.target.toString()}. All deadlines agree, so the jobs on time are a prefix with total at most b.`,
          },
          [...items, param('target')],
          items,
        ),
        step(
          { ja: '罰金の上限 k を Σa − b にする', en: 'Set the penalty limit k = Σa − b' },
          {
            ja: `k = ${total.toString()} − ${s.target.toString()} = ${instance.k.toString()}。罰金は遅れたジョブの合計 = Σa −（間に合ったジョブの合計）。間に合ったジョブの合計は b 以下なので、罰金 ≤ k ⇔ ちょうど b 間に合う ⇔ 合計 b の部分集合がある。`,
            en: `k = ${total.toString()} − ${s.target.toString()} = ${instance.k.toString()}. The penalty is Σa minus the on-time total, and the on-time total is at most b. So penalty ≤ k ⇔ exactly b is on time ⇔ a subset sums to b.`,
          },
          [param('target')],
          [param('k')],
        ),
      ],
    };
  },
  // 順番に処理して、締め切りまでに終わったジョブが部分集合
  liftCertificate: (s, b, order) => {
    const byId = new Map(b.jobs.map((j) => [j.id, j]));
    let t = 0n;
    const onTime = new Set<string>();
    for (const id of order) {
      t += byId.get(id)?.time ?? 0n;
      if (t <= s.target) onTime.add(id);
    }
    return s.items.filter((i) => onTime.has(i.id)).map((i) => i.id);
  },
  pushCertificate: (s, _b, chosen) => {
    const c = new Set(chosen);
    return [...s.items.filter((i) => c.has(i.id)), ...s.items.filter((i) => !c.has(i.id))].map((i) => i.id);
  },
};
