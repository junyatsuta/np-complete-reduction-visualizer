import { z } from 'zod';
import type { ElementRef, ProblemDef } from '../../types';
import { TooLargeError, makeBudget } from '../../errors';
import { withCondition } from '../condition';

/**
 * ジョブの順序づけ（Karp 1972 の JOB SEQUENCING）。1台の機械でジョブを1つずつ処理する。
 * ジョブには処理時間 T・締め切り D・遅れたときの罰金 P がある。
 * 締め切りを過ぎて終わるジョブの罰金の合計が k 以下になる順番があるか。
 */
export interface Job {
  id: string;
  time: bigint;
  deadline: bigint;
  penalty: bigint;
}
export interface JobSequencingInstance {
  jobs: Job[];
  k: bigint;
}
/** 処理する順番（ジョブIDの並び） */
export type JobSequencingCertificate = string[];

export const jobSequencingSchema = z
  .object({
    jobs: z.array(z.object({ id: z.string().min(1).max(64), time: z.bigint().nonnegative(), deadline: z.bigint(), penalty: z.bigint().nonnegative() })).max(20000),
    k: z.bigint(),
  })
  .superRefine((s, ctx) => {
    if (new Set(s.jobs.map((j) => j.id)).size !== s.jobs.length) ctx.addIssue({ code: 'custom', message: 'duplicate job id' });
  });

/** 順番どおりに処理したときの罰金の合計（並びが正しくなければ null） */
export function latePenalty(s: JobSequencingInstance, order: unknown): bigint | null {
  if (!Array.isArray(order) || order.length !== s.jobs.length) return null;
  const byId = new Map(s.jobs.map((j) => [j.id, j]));
  const seen = new Set<string>();
  let t = 0n;
  let p = 0n;
  for (const x of order as unknown[]) {
    if (typeof x !== 'string' || seen.has(x)) return null;
    const j = byId.get(x);
    if (!j) return null;
    seen.add(x);
    t += j.time;
    if (t > j.deadline) p += j.penalty;
  }
  return p;
}

const SOLVE_MAX_JOBS = 20;

/**
 * 間に合わせるジョブの組を総当たりする。組を決めたら、締め切りの早い順に並べるのが最善
 * （その順で間に合わなければ、どの順でも間に合わない）。遅れるジョブは最後にまとめる。
 */
export function findJobSequence(s: JobSequencingInstance, budget = 2_000_000): string[] | null {
  const n = s.jobs.length;
  if (n > SOLVE_MAX_JOBS) throw new TooLargeError('job sequencing: too many jobs');
  const tick = makeBudget(budget, 'job sequencing');
  const edd = s.jobs.map((_, i) => i).sort((a, b) => (s.jobs[a].deadline < s.jobs[b].deadline ? -1 : s.jobs[a].deadline > s.jobs[b].deadline ? 1 : a - b));
  const total = s.jobs.reduce((a, j) => a + j.penalty, 0n);
  for (let mask = 0; mask < 1 << n; mask++) {
    tick();
    let t = 0n;
    let ok = true;
    let saved = 0n;
    for (const i of edd) {
      if (!(mask & (1 << i))) continue;
      t += s.jobs[i].time;
      if (t > s.jobs[i].deadline) {
        ok = false;
        break;
      }
      saved += s.jobs[i].penalty;
    }
    if (ok && total - saved <= s.k)
      return [...edd.filter((i) => mask & (1 << i)), ...edd.filter((i) => !(mask & (1 << i)))].map((i) => s.jobs[i].id);
  }
  return null;
}

export const jobSequencingProblem: ProblemDef<JobSequencingInstance, JobSequencingCertificate> = {
  id: 'job-sequencing',
  ...withCondition({ ja: 'ジョブの順序づけ', en: 'Job Sequencing' }, { ja: '罰金 k 以下', en: 'penalty ≤ k' }),
  category: 'number',
  shape: 'jobs',
  summary: {
    ja: 'ジョブを1つずつ処理する順番を決めて、締め切りに遅れたジョブの罰金の合計を k 以下にできるか',
    en: 'Can the jobs be ordered so that the penalties of late jobs total at most k?',
  },
  schema: jobSequencingSchema,
  verify: (s, order) => {
    const p = latePenalty(s, order);
    return p !== null && p <= s.k;
  },
  solveSmall: (s, o) => findJobSequence(s, o?.budget),
  size: (s) => s.jobs.length,
  refs: (s) => [...s.jobs.map((j): ElementRef => ({ kind: 'item', id: j.id })), { kind: 'param', id: 'k' }],
  stats: (s) => [
    { label: { ja: 'ジョブ', en: 'Jobs' }, value: s.jobs.length },
    { label: { ja: '罰金の上限 k', en: 'Penalty limit k' }, value: s.k.toString() },
  ],
};
