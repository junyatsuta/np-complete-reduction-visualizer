import type { SetFamily } from '@/core/problems/set-family';
import { fmt } from '@/i18n';
import { useI18n } from '@/i18n/client';
import { ParamChip } from '../ParamChip';
import { emphasisOf, isVisible, type Emphasis, type RendererProps } from '../types';

const cls = (em: Emphasis, chosen: boolean): string => {
  if (em === 'src') return 'bg-hl-src-soft outline-2 outline-hl-src -outline-offset-2';
  if (em === 'fresh') return 'bg-hl-new-soft outline-2 outline-dashed outline-hl-new -outline-offset-2 fig-new';
  if (chosen) return 'bg-sol-soft';
  return '';
};

/**
 * 集合族の問題（集合パッキング・集合被覆・完全被覆・ヒッティング集合）の描画。
 * 上に要素の一覧、下に「集合 → 含む要素」の表。名前は帰着のヒント（labels）があればそれを使う。
 * 解を重ねると、選んだ集合（ヒッティング集合では選んだ要素）を塗り、✓ と数でも示す。
 * 集合分割では、組 A の要素を塗って「A」、組 B の要素に「B」を添え、集合ごとに両方の組の要素があるかを示す。
 */
export function SetsView({ problem, instance, layout, view, cert, title }: RendererProps<SetFamily & { k?: number }>) {
  const { dict } = useI18n();
  const labels = layout?.type === 'labels' ? layout.labels : {};
  const name = (id: string) => labels[id] ?? id;
  const splitting = problem === 'set-splitting';
  const pickElements = problem === 'hitting-set' || splitting;
  const picked = new Set(Array.isArray(cert) ? (cert as string[]) : []);
  const showCert = Array.isArray(cert);
  // 要素ごとに、選んだ集合に何回入っているか（集合を選ぶ問題のとき）
  const coverCount = new Map<string, number>();
  if (showCert && !pickElements)
    for (const s of instance.sets) if (picked.has(s.id)) for (const m of s.members) coverCount.set(m, (coverCount.get(m) ?? 0) + 1);

  return (
    <div role="img" aria-label={title} className="h-full overflow-auto p-3 text-sm">
      {instance.k !== undefined && (
        <div className="mb-2">
          <ParamChip refKey="param:k" view={view} label={fmt(dict.sets.k, { k: instance.k })} />
        </div>
      )}
      <div className="mb-3 flex flex-wrap items-center gap-1">
        <span className="mr-1 text-xs font-semibold text-muted">{dict.sets.elements}</span>
        {instance.universe.map((e) => {
          const key = `vertex:${e}`;
          if (!isVisible(view, key)) return null;
          const n = coverCount.get(e) ?? 0;
          const chosen = pickElements ? picked.has(e) : n > 0;
          return (
            <span key={e} data-ref={key} className={`rounded-md border border-line px-1.5 py-0.5 font-mono text-xs ${cls(emphasisOf(view, key), chosen)}`}>
              {name(e)}
              {showCert && !pickElements && <span className={`ml-1 ${n === 1 ? 'text-sol' : 'text-bad'}`}>×{n}</span>}
              {showCert && splitting && <span className={`ml-1 ${chosen ? 'text-sol' : 'text-muted'}`}>{chosen ? dict.sets.sideA : dict.sets.sideB}</span>}
              {showCert && pickElements && !splitting && chosen && <span className="ml-1 text-sol">✓</span>}
            </span>
          );
        })}
      </div>
      <table className="mx-auto border-collapse font-mono text-xs sm:text-sm">
        <thead>
          <tr className="border-b border-line text-muted">
            <th className="px-2 py-1 text-left">{dict.sets.set}</th>
            <th className="px-2 py-1 text-left">{dict.sets.members}</th>
            {showCert && <th className="px-2 py-1 text-left">{splitting ? dict.sets.split : pickElements ? dict.sets.hits : dict.sets.chosen}</th>}
          </tr>
        </thead>
        <tbody>
          {instance.sets.map((s) => {
            const key = `item:${s.id}`;
            if (!isVisible(view, key)) return null;
            const chosen = !pickElements && picked.has(s.id);
            const hits = pickElements ? s.members.filter((m) => picked.has(m)).length : 0;
            return (
              <tr key={s.id} data-ref={key} className={cls(emphasisOf(view, key), chosen)}>
                <th scope="row" className="px-2 py-0.5 text-left align-top font-semibold whitespace-nowrap">
                  {name(s.id)}
                </th>
                <td className="px-2 py-0.5">
                  {'{ '}
                  {s.members.map((m, i) => {
                    const em = emphasisOf(view, `vertex:${m}`);
                    const strong = em !== 'none' || (pickElements && picked.has(m));
                    return (
                      <span key={m}>
                        {i > 0 && ', '}
                        <span className={strong ? `font-bold ${em === 'src' ? 'text-hl-src' : em === 'fresh' ? 'text-hl-new' : 'text-sol'}` : ''}>{name(m)}</span>
                      </span>
                    );
                  })}
                  {' }'}
                </td>
                {showCert && (
                  <td className="px-2 text-sol">
                    {splitting ? (
                      <span className={hits > 0 && hits < s.members.length ? 'text-sol' : 'text-bad'}>
                        {dict.sets.sideA} {hits}・{dict.sets.sideB} {s.members.length - hits} {hits > 0 && hits < s.members.length ? '✓' : '✗'}
                      </span>
                    ) : pickElements ? (
                      <span className={hits === 1 ? 'text-sol' : 'text-bad'}>
                        {hits} {hits === 1 ? '✓' : '✗'}
                      </span>
                    ) : chosen ? (
                      '✓'
                    ) : (
                      ''
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
