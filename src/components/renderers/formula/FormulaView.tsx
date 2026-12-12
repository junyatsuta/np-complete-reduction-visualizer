import { literalValue, type Assignment, type Cnf } from '@/core/shared/cnf';
import type { ProblemId } from '@/core/types';
import { fmt } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { ParamChip } from '../ParamChip';
import { emphasisOf, isVisible, type Emphasis, type RendererProps } from '../types';

/** 節の条件は問題ごとに違う（SAT：どれか真、NAE：真と偽が両方、1-in-3：ちょうど1つ真） */
function clauseOk(problem: ProblemId, values: boolean[]): boolean {
  if (problem === 'nae-3sat') return values.some((v) => v) && values.some((v) => !v);
  if (problem === '1-in-3-sat') return values.filter((v) => v).length === 1;
  return values.some((v) => v);
}

const emClass = (em: Emphasis): string =>
  em === 'src'
    ? 'border-2 border-hl-src bg-hl-src-soft'
    : em === 'fresh'
      ? 'border-2 border-dashed border-hl-new bg-hl-new-soft fig-new'
      : 'border border-line bg-surface';

/** CNF論理式の描画。変数の列と、節ごとのカード */
export function FormulaView({ problem, instance, layout, view, cert, title }: RendererProps<Cnf & { k?: number }>) {
  const { dict } = useI18n();
  const a = Array.isArray(cert) ? (cert as Assignment) : undefined;
  const vars = Array.from({ length: instance.numVars }, (_, i) => i + 1);
  // 帰着で足した変数（z・w1 など）は表示名で出す
  const labels = layout?.type === 'labels' ? layout.labels : undefined;
  const name = (i: number) => labels?.[`x${i}`] ?? `x${i}`;
  const lit = (l: number) => (l > 0 ? name(l) : `¬${name(-l)}`);
  const satisfiedCount = a ? instance.clauses.filter((c) => c.some((l) => literalValue(l, a))).length : 0;
  return (
    <div role="img" aria-label={title} className="h-full p-4">
      {instance.k !== undefined && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <ParamChip refKey="param:k" view={view} label={fmt(dict.formula.k, { k: instance.k })} />
          {a && (
            <span className={`text-sm font-semibold ${satisfiedCount >= instance.k ? 'text-sol' : 'text-bad'}`}>
              {fmt(dict.formula.satisfied, { n: satisfiedCount, k: instance.k })} {satisfiedCount >= instance.k ? '✓' : '✗'}
            </span>
          )}
        </div>
      )}
      <div className="mb-4 flex flex-wrap gap-1.5">
        {vars.map((i) => {
          const key = `variable:x${i}`;
          if (!isVisible(view, key)) return null;
          const val = a?.[i - 1];
          return (
            <span
              key={i}
              data-ref={key}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-sm ${emClass(emphasisOf(view, key))}`}
            >
              {name(i)}
              {val !== undefined && (
                <span className={`rounded px-1 text-xs font-bold ${val ? 'bg-sol text-accent-ink' : 'bg-line-strong text-ink'}`}>
                  {val ? dict.cert.trueV : dict.cert.falseV}
                </span>
              )}
            </span>
          );
        })}
      </div>
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-2.5">
        {instance.clauses.map((c, idx) => {
          const j = idx + 1;
          const key = `clause:c${j}`;
          if (!isVisible(view, key)) return null;
          const satisfied = a ? clauseOk(problem, c.map((l) => literalValue(l, a))) : undefined;
          return (
            <li key={j} className="flex items-center gap-1.5">
              {idx > 0 && (
                <span aria-hidden="true" className="text-muted">
                  ∧
                </span>
              )}
              <span data-ref={key} className={`inline-flex items-center gap-1 rounded-lg px-1.5 py-1 ${emClass(emphasisOf(view, key))}`}>
                <span className="mr-0.5 text-[0.7rem] font-semibold text-muted">C{j}</span>
                <span className="text-muted">(</span>
                {c.map((l, k) => {
                  const lkey = `literal:c${j}:l${k + 1}`;
                  const isTrue = a ? literalValue(l, a) : false;
                  return (
                    <span key={k} className="inline-flex items-center gap-1">
                      {k > 0 && <span className="text-muted">∨</span>}
                      <span
                        data-ref={lkey}
                        className={`rounded px-1 font-mono text-sm ${isTrue ? 'bg-sol-soft font-bold text-sol underline decoration-2 underline-offset-2' : ''}`}
                      >
                        {lit(l)}
                      </span>
                    </span>
                  );
                })}
                <span className="text-muted">)</span>
                {satisfied !== undefined && (
                  <span aria-label={satisfied ? dict.solution.verified : dict.solution.notVerified} className={satisfied ? 'text-sol' : 'text-bad'}>
                    {satisfied ? '✓' : '✗'}
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
