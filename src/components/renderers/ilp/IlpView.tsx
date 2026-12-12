import { constraintId, ilpVarId, lhs, type IlpInstance } from '@/core/problems/0-1-integer-programming';
import { useI18n } from '@/i18n/client';
import { emphasisOf, isVisible, type Emphasis, type RendererProps } from '../types';

const chip = (em: Emphasis): string =>
  em === 'src'
    ? 'border-2 border-hl-src bg-hl-src-soft'
    : em === 'fresh'
      ? 'border-2 border-dashed border-hl-new bg-hl-new-soft fig-new'
      : 'border border-line bg-surface';

const row = (em: Emphasis): string =>
  em === 'src'
    ? 'bg-hl-src-soft outline-2 outline-hl-src -outline-offset-2'
    : em === 'fresh'
      ? 'bg-hl-new-soft outline-2 outline-dashed outline-hl-new -outline-offset-2 fig-new'
      : '';

const minus = (v: number) => (v < 0 ? `−${-v}` : String(v));

/** 不等式の左辺を「x1 − x2 + 2x3」の形にする */
function terms(coeffs: number[]): { sign: string; text: string }[] {
  const out: { sign: string; text: string }[] = [];
  coeffs.forEach((a, j) => {
    if (a === 0) return;
    const mag = Math.abs(a) === 1 ? '' : String(Math.abs(a));
    out.push({
      sign: a < 0 ? '−' : out.length === 0 ? '' : '+',
      text: `${mag}x${j + 1}`,
    });
  });
  return out;
}

/** 0-1整数計画の描画。変数の列と、不等式を1行ずつ並べた表 */
export function IlpView({ problem, instance: s, layout, view, cert, title }: RendererProps<IlpInstance>) {
  const { dict } = useI18n();
  const labels = layout?.type === 'labels' ? layout.labels : {};
  const x = Array.isArray(cert) && cert.length === s.numVars ? (cert as number[]) : undefined;
  // まだどの制約も作られていないステップでは、空の表を出さない
  const anyRow = s.constraints.some((_, i) => isVisible(view, `item:${constraintId(i + 1)}`));
  return (
    <div role="img" aria-label={title} className="h-full overflow-auto p-4 text-sm">
      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-xs text-muted">{problem === 'integer-programming' ? dict.ilp.domainInteger : dict.ilp.domain}</span>
        {Array.from({ length: s.numVars }, (_, j) => {
          const key = `variable:${ilpVarId(j + 1)}`;
          if (!isVisible(view, key)) return null;
          return (
            <span
              key={j}
              data-ref={key}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono ${chip(emphasisOf(view, key))}`}
            >
              x{j + 1}
              {x && (
                <span className={`rounded px-1 text-xs font-bold ${x[j] === 1 ? 'bg-sol text-accent-ink' : 'bg-line-strong text-ink'}`}>{x[j]}</span>
              )}
            </span>
          );
        })}
      </div>
      {anyRow && (
        <table className="border-collapse font-mono">
          <thead>
            <tr className="border-b border-line text-left text-xs text-muted">
              <th className="px-2 py-1 font-semibold">{dict.ilp.constraint}</th>
              <th className="px-2 py-1 font-semibold">{dict.ilp.inequality}</th>
              {x && <th className="px-2 py-1 font-semibold">{dict.ilp.lhsValue}</th>}
            </tr>
          </thead>
          <tbody>
            {s.constraints.map((c, i) => {
              const key = `item:${constraintId(i + 1)}`;
              if (!isVisible(view, key)) return null;
              const ts = terms(c.coeffs);
              const v = x ? lhs(c, x) : undefined;
              const ok = v !== undefined && v >= c.rhs;
              return (
                <tr key={i} data-ref={key} className={row(emphasisOf(view, key))}>
                  <th scope="row" className="px-2 py-1 text-left text-xs font-semibold text-muted">
                    {labels[constraintId(i + 1)] ?? constraintId(i + 1)}
                  </th>
                  <td className="px-2 py-1 whitespace-nowrap">
                    {ts.length === 0 ? '0' : ts.map((t, k) => <span key={k}>{`${t.sign ? (k === 0 ? t.sign : ` ${t.sign} `) : ''}${t.text}`}</span>)}
                    {` ≥ ${minus(c.rhs)}`}
                  </td>
                  {v !== undefined && (
                    <td className={`px-2 py-1 whitespace-nowrap ${ok ? 'text-sol' : 'text-bad'}`}>
                      {minus(v)} {ok ? '✓' : '✗'}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
