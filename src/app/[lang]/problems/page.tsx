import type { Metadata } from 'next';
import Link from 'next/link';
import { i18nFor, isLang } from '@/i18n';
import { notFound } from 'next/navigation';
import { alternatesFor } from '@/lib/pages';
import { PROBLEM_IDS, getProblem } from '@/core/registry';
import { ProblemSketch } from '@/components/illustrations/ProblemSketch';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const { dict } = i18nFor(lang);
  return { title: dict.problems.title, description: dict.problems.lead, alternates: alternatesFor(lang, '/problems') };
}

export default async function ProblemsPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const { dict, loc, href } = i18nFor(lang);
  return (
    <div className="mx-auto max-w-6xl px-4 pt-10">
      <h1 className="text-2xl font-bold sm:text-3xl">{dict.problems.title}</h1>
      <p className="mt-2 max-w-3xl text-muted">{dict.problems.lead}</p>
      {/* 問題ごとにポンチ絵を添える（帰着一覧のカードと同じ形） */}
      <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {PROBLEM_IDS.map((id) => {
          const p = getProblem(id);
          return (
            <li key={id}>
              <Link href={href(`/problems/${id}`)} className="flex h-full flex-col overflow-hidden rounded-sm border border-line bg-surface transition-colors hover:border-ink">
                <span className="block border-b border-dashed border-line px-4 py-2">
                  <ProblemSketch lang={lang} problem={id} className="mx-auto h-28 w-full max-w-[14rem]" />
                </span>
                <span className="flex flex-1 flex-col p-4">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-display mb-1.5 text-lg leading-snug sm:text-xl">{loc(p.name)}</span>
                    <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted">{dict.target.categories[p.category]}</span>
                  </span>
                  <span className="text-sm leading-snug text-muted">{loc(p.summary)}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
