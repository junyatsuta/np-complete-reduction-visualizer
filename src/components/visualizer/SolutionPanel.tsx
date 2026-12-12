'use client';

import type { ChainSolution, Stage } from '@/core/chain';
import { getProblem } from '@/core/registry';
import { useI18n } from '@/i18n/client';

/** 解の逆算パネル */
export function SolutionPanel({
  stages,
  solution,
  solving,
  failed,
  overlay,
  showRun,
  onSolve,
  onOverlay,
}: {
  stages: Stage[];
  solution: ChainSolution | null;
  solving: boolean;
  failed: boolean;
  overlay: boolean;
  /** 解を求めるボタンをこのパネルに出すか（変換の最後のステップでは、ステップ操作の横に出す） */
  showRun: boolean;
  onSolve: () => void;
  onOverlay: (on: boolean) => void;
}) {
  const { dict, loc } = useI18n();
  const sourceShape = getProblem(stages[0].problem).shape;
  const assignment = sourceShape === 'formula' ? (solution?.certs?.[0] as boolean[] | undefined) : undefined;
  return (
    <section aria-labelledby="solution-title" className="rounded-sm border border-line bg-surface p-5">
      <h2 id="solution-title" className="text-base font-bold">
        {dict.solution.title}
      </h2>
      <p className="mt-1 text-sm text-muted">{dict.solution.lead}</p>

      {!solution && showRun && <SolveButton solving={solving} onSolve={onSolve} className="mt-4" />}
      {failed && (
        <p role="alert" className="mt-3 text-sm text-bad">
          {dict.viz.error}
        </p>
      )}

      {solution && !solution.satisfiable && (
        <p className="mt-4 rounded-lg bg-surface-2 p-3 text-sm" role="status">
          {dict.solution.unsat}
        </p>
      )}

      {solution?.satisfiable && solution.certs && (
        <div className="mt-4 space-y-4" role="status">
          <p className="text-sm">{solution.source === 'pushed' ? dict.solution.pushed : dict.solution.solved}</p>
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={overlay} onChange={(e) => onOverlay(e.target.checked)} className="h-4 w-4 accent-[var(--sol)]" />
            {dict.solution.show}
          </label>
          <div>
            <p className="mb-1 text-xs font-semibold text-muted">{dict.solution.chain}</p>
            <ol className="flex flex-wrap items-center gap-1.5 text-sm">
              {[...stages].reverse().map((s, ri) => {
                const i = stages.length - 1 - ri;
                const ok = solution.verified?.[i];
                return (
                  <li key={i} className="flex items-center gap-1.5">
                    {ri > 0 && <span className="text-muted">←</span>}
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 border-sol ${ok ? 'bg-sol-soft' : 'bg-surface-2'}`}
                    >
                      {loc(getProblem(s.problem).name).replace(/[（(].*[）)]/, '')}
                      <span className={ok ? 'text-sol' : 'text-bad'} aria-label={ok ? dict.solution.verified : dict.solution.notVerified}>
                        {ok ? '✓' : '✗'}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
          {assignment && (
            <div>
              <p className="mb-1 text-xs font-semibold text-muted">{dict.solution.assignment}</p>
              <p className="flex flex-wrap gap-1.5 font-mono text-sm">
                {assignment.map((v, i) => (
                  <span key={i} className={`rounded-md px-2 py-0.5 ${v ? 'bg-sol-soft text-sol' : 'bg-surface-2 text-muted'}`}>
                    x{i + 1} = {v ? dict.cert.trueV : dict.cert.falseV}
                  </span>
                ))}
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** 「解を求めて逆算する」ボタン */
export function SolveButton({ solving, onSolve, className = '' }: { solving: boolean; onSolve: () => void; className?: string }) {
  const { dict } = useI18n();
  return (
    <button
      type="button"
      onClick={onSolve}
      disabled={solving}
      className={`rounded-lg border-2 border-sol bg-surface px-4 py-1.5 text-sm font-semibold text-sol hover:bg-sol-soft disabled:opacity-60 ${className}`}
    >
      {solving ? dict.solution.running : dict.solution.run}
    </button>
  );
}
