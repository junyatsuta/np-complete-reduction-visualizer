import Link from 'next/link';
import type { ProblemId } from '@/core/types';
import { REDUCTIONS, getProblem } from '@/core/registry';
import { pathFromSat } from '@/core/graph';
import { i18nFor, type Lang } from '@/i18n';
import { ProblemSketch } from '@/components/illustrations/ProblemSketch';

/** 変換元ごとに帰着をまとめる。変換元は SAT に近い順（同じ近さなら登録順） */
function bySource() {
  const groups = new Map<ProblemId, typeof REDUCTIONS>();
  for (const r of REDUCTIONS) groups.set(r.from, [...(groups.get(r.from) ?? []), r]);
  // SAT からまだ届かない問題（準備中）は最後に並べる
  const depth = (p: ProblemId) => pathFromSat(p)?.length ?? 99;
  return [...groups.entries()].map((g, i) => ({ g, i })).sort((a, b) => depth(a.g[0]) - depth(b.g[0]) || a.i - b.i).map(({ g }) => g);
}

/** 「{name}から帰着」を、名前の前・名前・後ろに分ける（英語では語順が変わるため） */
function splitAroundName(template: string): [string, string] {
  const [before = '', after = ''] = template.split('{name}');
  return [before, after];
}

export function ReductionList({ lang }: { lang: Lang }) {
  const { dict, loc, href } = i18nFor(lang);
  const [before, after] = splitAroundName(dict.reductions.fromProblem);
  return (
    <div className="divide-y divide-line border-y border-line">
      {bySource().map(([source, items]) => {
        const p = getProblem(source);
        return (
          <section key={source} aria-labelledby={`from-${source}`} className="py-8">
            <div className="mb-4 flex items-center gap-3">
              <ProblemSketch lang={lang} problem={source} className="h-16 w-28 shrink-0 rounded-sm border border-line bg-surface p-1" />
              <div className="min-w-0">
                <h2 id={`from-${source}`} className="font-display">
                  {before && <span className="text-sm font-semibold text-muted">{before}</span>}
                  <Link href={href(`/problems/${source}`)} className="text-xl text-ink underline decoration-line decoration-2 underline-offset-4 transition hover:text-accent hover:decoration-accent sm:text-2xl">
                    {loc(p.name)}
                  </Link>
                  {after && <span className="ml-0.5 text-sm font-semibold text-muted">{after}</span>}
                </h2>
              </div>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((r) => {
                const to = getProblem(r.to);
                return (
                  <li key={r.id}>
                    <Link
                      href={href(`/reductions/${r.id}`)}
                      aria-label={`${loc(p.name)} → ${loc(to.name)}`}
                      className="flex h-full flex-col overflow-hidden rounded-sm border border-line bg-surface transition-colors hover:border-ink"
                    >
                      <span className="block border-b border-dashed border-line px-4 py-2">
                        <ProblemSketch lang={lang} problem={r.to} className="mx-auto h-28 w-full max-w-[14rem]" />
                      </span>
                      <span className="flex flex-1 flex-col p-4">
                        <span className="sr-only">{loc(p.name)} →</span>
                        <span className="font-display mb-1.5 text-lg leading-snug sm:text-xl">{loc(to.name)}</span>
                        <span className="text-sm leading-snug text-muted">{loc(to.summary)}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
