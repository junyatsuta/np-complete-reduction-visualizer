import type { JobSequencingInstance } from '@/core/problems/job-sequencing';
import { fmt } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { ParamChip } from '../ParamChip';
import { emphasisOf, isVisible, type Emphasis, type RendererProps } from '../types';

const cls = (em: Emphasis, late: boolean | null): string => {
  if (em === 'src') return 'bg-hl-src-soft outline-2 outline-hl-src -outline-offset-2';
  if (em === 'fresh') return 'bg-hl-new-soft outline-2 outline-dashed outline-hl-new -outline-offset-2 fig-new';
  if (late === false) return 'bg-sol-soft';
  return '';
};

/**
 * ジョブの順序づけの描画。ジョブの表（処理時間・締め切り・罰金）。
 * 解（処理する順番）を重ねると、その順に並べ替えて終わる時刻を書き、遅れたジョブに印を付ける。
 */
export function JobsView({ instance, view, cert, title }: RendererProps<JobSequencingInstance>) {
  const { dict } = useI18n();
  const byId = new Map(instance.jobs.map((j) => [j.id, j]));
  const order = Array.isArray(cert) ? (cert as string[]).filter((id) => byId.has(id)) : null;
  const rows = order ? order.flatMap((id) => byId.get(id) ?? []) : instance.jobs;
  const finish = new Map<string, bigint>();
  let t = 0n;
  let total = 0n;
  if (order)
    for (const j of rows) {
      t += j.time;
      finish.set(j.id, t);
      if (t > j.deadline) total += j.penalty;
    }

  return (
    <div role="img" aria-label={title} className="h-full overflow-auto p-3">
      <div className="mb-3">
        <ParamChip refKey="param:k" view={view} label={fmt(dict.jobs.limit, { k: instance.k.toString() })} />
      </div>
      <table className="w-full border-collapse font-mono text-sm">
        <thead>
          <tr className="border-b border-line text-xs text-muted">
            <th className="px-2 py-1 text-left">{dict.jobs.id}</th>
            <th className="px-2 py-1 text-right">{dict.jobs.time}</th>
            <th className="px-2 py-1 text-right">{dict.jobs.deadline}</th>
            <th className="px-2 py-1 text-right">{dict.jobs.penalty}</th>
            {order && <th className="px-2 py-1 text-right">{dict.jobs.finish}</th>}
            {order && <th className="px-2 py-1" />}
          </tr>
        </thead>
        <tbody>
          {rows.map((j) => {
            const key = `item:${j.id}`;
            if (!isVisible(view, key)) return null;
            const f = finish.get(j.id);
            const late = f === undefined ? null : f > j.deadline;
            return (
              <tr key={j.id} data-ref={key} className={cls(emphasisOf(view, key), late)}>
                <th scope="row" className="px-2 py-0.5 text-left font-semibold">
                  {j.id}
                </th>
                <td className="px-2 text-right">{j.time.toString()}</td>
                <td className="px-2 text-right">{j.deadline.toString()}</td>
                <td className="px-2 text-right">{j.penalty.toString()}</td>
                {order && <td className="px-2 text-right">{f?.toString()}</td>}
                {order && <td className={`px-2 ${late ? 'text-bad' : 'text-sol'}`}>{late ? `✗ ${dict.jobs.late}` : '✓'}</td>}
              </tr>
            );
          })}
          {order && (
            <tr className="border-t-2 border-ink font-bold">
              <th scope="row" colSpan={5} className="px-2 py-1 text-left">
                {dict.jobs.total}
              </th>
              <td className={`px-2 py-1 ${total <= instance.k ? 'text-sol' : 'text-bad'}`}>
                {total.toString()} {total <= instance.k ? '✓' : '✗'}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
