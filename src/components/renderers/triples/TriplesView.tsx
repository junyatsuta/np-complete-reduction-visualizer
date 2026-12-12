import { DIMENSIONS, elementId, tripleId, type ThreeDmInstance } from '@/core/problems/3dm';
import { useI18n } from '@/i18n/client';
import { emphasisOf, isVisible, type Emphasis, type RendererProps } from '../types';

const GROUPS = ['W', 'X', 'Y'] as const;

const cls = (em: Emphasis, chosen: boolean): string => {
  if (em === 'src') return 'bg-hl-src-soft outline-2 outline-hl-src -outline-offset-2';
  if (em === 'fresh') return 'bg-hl-new-soft outline-2 outline-dashed outline-hl-new -outline-offset-2 fig-new';
  if (chosen) return 'bg-sol-soft';
  return '';
};

/**
 * 3次元マッチングの描画。上に W・X・Y の要素、下に三つ組の表。
 * 要素の名前は帰着が出すヒント（labels）があればそれを使う（3-SAT からなら x1[2] など）。
 */
export function TriplesView({ instance, layout, view, cert, title }: RendererProps<ThreeDmInstance>) {
  const { dict } = useI18n();
  const labels = layout?.type === 'labels' ? layout.labels : {};
  const name = (d: number, v: number) => labels[elementId(d, v)] ?? elementId(d, v);
  const chosen = new Set(Array.isArray(cert) ? (cert as string[]) : []);
  const showCert = Array.isArray(cert);
  // 解に使われた要素（解を重ねたとき、要素にも印を付ける）
  const covered = new Set<string>();
  instance.triples.forEach((t, i) => chosen.has(tripleId(i)) && t.forEach((v, d) => covered.add(elementId(d, v))));

  return (
    <div role="img" aria-label={title} className="h-full overflow-auto p-3 text-sm">
      <div className="mb-3 grid gap-1.5">
        {DIMENSIONS.map((_, d) => (
          <div key={d} className="flex flex-wrap items-center gap-1">
            <span className="w-5 font-semibold text-muted">{GROUPS[d]}</span>
            {Array.from({ length: instance.q }, (_, i) => {
              const key = `vertex:${elementId(d, i + 1)}`;
              if (!isVisible(view, key)) return null;
              const isCovered = covered.has(elementId(d, i + 1));
              return (
                <span key={i} data-ref={key} className={`rounded-md border border-line px-1.5 py-0.5 font-mono text-xs ${cls(emphasisOf(view, key), isCovered)}`}>
                  {name(d, i + 1)}
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <table className="mx-auto border-collapse font-mono text-xs sm:text-sm">
        <thead>
          <tr className="border-b border-line text-muted">
            <th className="px-2 py-1 text-left">{dict.triples.id}</th>
            {GROUPS.map((g) => (
              <th key={g} className="px-2 py-1 text-left">
                {g}
              </th>
            ))}
            {showCert && <th className="px-2" />}
          </tr>
        </thead>
        <tbody>
          {instance.triples.map((t, i) => {
            const key = `item:${tripleId(i)}`;
            if (!isVisible(view, key)) return null;
            const isChosen = chosen.has(tripleId(i));
            return (
              <tr key={i} data-ref={key} className={cls(emphasisOf(view, key), isChosen)}>
                <th scope="row" className="px-2 py-0.5 text-left font-semibold">
                  {tripleId(i)}
                </th>
                {t.map((v, d) => {
                  const ek = `vertex:${elementId(d, v)}`;
                  const em = emphasisOf(view, ek);
                  return (
                    <td key={d} className={`px-2 py-0.5 ${em === 'src' ? 'font-bold text-hl-src' : ''}`}>
                      {name(d, v)}
                    </td>
                  );
                })}
                {showCert && <td className="px-2 text-sol">{isChosen ? '✓' : ''}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
