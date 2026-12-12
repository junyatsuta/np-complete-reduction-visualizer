import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LANGS, i18nFor, isLang } from '@/i18n';
import { PROBLEM_IDS, REDUCTIONS, getProblem, isProblemId } from '@/core/registry';
import { problemArticle } from '@/content/problems';
import { alternatesFor } from '@/lib/pages';
import { ProblemExplainer } from '@/components/explainers/ProblemExplainer';
import { EXPLAINERS } from '@/content/explainers';
import { ReferenceList } from '@/components/ReferenceList';

export const dynamicParams = false;

export function generateStaticParams() {
  return LANGS.flatMap((lang) => PROBLEM_IDS.map((id) => ({ lang, id })));
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string; id: string }> }): Promise<Metadata> {
  const { lang, id } = await params;
  if (!isLang(lang) || !isProblemId(id)) return {};
  return { title: getProblem(id).name[lang], description: problemArticle(lang, id).description, alternates: alternatesFor(lang, `/problems/${id}`) };
}

export default async function ProblemPage({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang, id } = await params;
  if (!isLang(lang) || !isProblemId(id)) notFound();
  const { dict, loc, href } = i18nFor(lang);
  const p = getProblem(id);
  const a = problemArticle(lang, id);
  const into = REDUCTIONS.filter((r) => r.to === id);
  const from = REDUCTIONS.filter((r) => r.from === id);

  return (
    <article className="mx-auto max-w-3xl px-4 pt-10">
      <nav className="text-sm text-muted" aria-label="breadcrumb">
        <Link href={href('/problems')} className="hover:text-ink">
          {dict.problems.title}
        </Link>{' '}
        / {dict.target.categories[p.category]}
      </nav>
      <h1 className="mt-2 text-2xl font-bold sm:text-3xl">{loc(p.name)}</h1>
      <p className="mt-2 text-muted">{loc(p.summary)}</p>
      {EXPLAINERS[id] && <ProblemExplainer problem={id} explainer={EXPLAINERS[id]} />}

      <div className="prose-np mt-4">
        <h2>{dict.problems.definition}</h2>
        {a.definition.map((t) => (
          <p key={t}>{t}</p>
        ))}
        <h2>{dict.problems.example}</h2>
        {a.example.map((t) => (
          <p key={t}>{t}</p>
        ))}
        <h2>{dict.problems.whyNp}</h2>
        <p>{a.whyNp}</p>

        <h2>{dict.problems.hardness}</h2>
        {a.hardness.map((t) => (
          <p key={t}>{t}</p>
        ))}
        {into.length > 0 && (
          <>
            <h2>{dict.problems.reductionsIn}</h2>
            <ul>
              {into.map((r) => (
                <li key={r.id}>
                  <Link href={href(`/reductions/${r.id}`)}>{loc(r.name)}</Link>{lang === 'ja' ? '：' : ': '}{loc(r.summary)}
                </li>
              ))}
            </ul>
          </>
        )}
        {from.length > 0 && (
          <>
            <h2>{dict.problems.reductionsOut}</h2>
            <ul>
              {from.map((r) => (
                <li key={r.id}>
                  <Link href={href(`/reductions/${r.id}`)}>{loc(r.name)}</Link>{lang === 'ja' ? '：' : ': '}{loc(r.summary)}
                </li>
              ))}
            </ul>
          </>
        )}
        <h2>{dict.problems.references}</h2>
      </div>
      <ReferenceList refs={a.references} />
    </article>
  );
}
