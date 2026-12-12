import type { BinsInstance } from '@/core/problems/bins-common';
import { fmt } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { ParamChip } from '../ParamChip';
import { emphasisOf, isVisible, type Emphasis, type RendererProps } from '../types';

const rowClass = (em: Emphasis): string => {
  if (em === 'src') return 'bg-hl-src-soft outline-2 outline-hl-src -outline-offset-2';
  if (em === 'fresh') return 'bg-hl-new-soft outline-2 outline-dashed outline-hl-new -outline-offset-2 fig-new';
  return '';
};

/**
 * ビンパッキング・マルチプロセッサスケジューリングの描画。
 * 品物（仕事）の表と、解があれば箱（機械）ごとの棒。棒の長さは容量（締切）に対する割合。
 */
export function BinsView({ problem, instance, view, cert, title }: RendererProps<BinsInstance>) {
  const { dict } = useI18n();
  const scheduling = problem === 'multiprocessor-scheduling';
  const groups = Array.isArray(cert) ? (cert as string[][]) : null;
  const value = new Map(instance.items.map((i) => [i.id, i.value]));
  const cap = instance.capacity;
  const pct = (x: bigint) => (cap === 0n ? 0 : Number((x * 10000n) / cap) / 100);
  return (
    <div role="img" aria-label={title} className="h-full overflow-auto p-3">
      <div className="mb-3 flex flex-wrap gap-2">
        <ParamChip refKey="param:capacity" view={view} label={fmt(scheduling ? dict.bins.deadline : dict.bins.capacity, { b: cap.toString() })} />
        <ParamChip refKey="param:bins" view={view} label={fmt(scheduling ? dict.bins.machines : dict.bins.bins, { k: instance.bins })} />
      </div>
      <table className="mx-auto border-collapse font-mono text-sm">
        <thead>
          <tr className="border-b border-line text-xs text-muted">
            <th className="px-2 py-1 text-left">{dict.bins.item}</th>
            <th className="px-2 py-1 text-right">{scheduling ? dict.bins.length : dict.bins.size}</th>
          </tr>
        </thead>
        <tbody>
          {instance.items.map((it) => {
            const key = `item:${it.id}`;
            if (!isVisible(view, key)) return null;
            return (
              <tr key={it.id} data-ref={key} className={rowClass(emphasisOf(view, key))}>
                <th scope="row" className="px-2 py-0.5 text-left font-semibold">
                  {it.id}
                </th>
                <td className="px-2 text-right">{it.value.toString()}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {groups && (
        <ol className="mx-auto mt-4 max-w-md space-y-2 text-sm">
          {groups.map((g, i) => {
            const load = g.reduce((s, id) => s + (value.get(id) ?? 0n), 0n);
            const ok = load <= cap;
            return (
              <li key={i}>
                <div className="mb-0.5 flex justify-between font-mono text-xs">
                  <span className="font-semibold">
                    {scheduling ? dict.bins.machine : dict.bins.bin} {i + 1}
                  </span>
                  <span className={ok ? 'text-sol' : 'text-bad'}>
                    {load.toString()} / {cap.toString()} {ok ? '✓' : '✗'}
                  </span>
                </div>
                {/* 容量（締切）までの枠の中に、入れた品物（仕事）を順に並べる */}
                <div className="flex h-7 overflow-hidden rounded-sm border border-line-strong bg-surface">
                  {g.map((id) => (
                    <span
                      key={id}
                      className="flex items-center justify-center overflow-hidden border-r border-surface bg-sol-soft font-mono text-[0.7rem] text-sol"
                      style={{ width: `${Math.min(100, pct(value.get(id) ?? 0n))}%` }}
                    >
                      {id}
                    </span>
                  ))}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
