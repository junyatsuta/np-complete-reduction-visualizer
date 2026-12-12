import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LANGS, fmt, i18nFor, isLang } from '@/i18n';
import { alternatesFor } from '@/lib/pages';
import { REDUCTIONS, findReduction, getProblem, getReduction } from '@/core/registry';
import { pathFromSat } from '@/core/graph';
import { ReferenceList } from '@/components/ReferenceList';
import { ReductionInputForm } from '@/components/reduction/ReductionInputForm';
import { RelatedReductions } from '@/components/reduction/RelatedReductions';
import { ExperimentalNotice } from '@/components/reduction/ExperimentalNotice';

export const dynamicParams = false;

export function generateStaticParams() {
  return LANGS.flatMap((lang) => REDUCTIONS.map((r) => ({ lang, id: r.id })));
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string; id: string }> }): Promise<Metadata> {
  const { lang, id } = await params;
  const r = findReduction(id);
  if (!r || !isLang(lang)) return {};
  return { title: r.name[lang], description: r.summary[lang], alternates: alternatesFor(lang, `/reductions/${id}`) };
}

export default async function ReductionPage({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang, id } = await params;
  const r = findReduction(id);
  if (!r || !isLang(lang)) notFound();
  const { dict, loc, href } = i18nFor(lang);
  const from = getProblem(r.from);
  const fromSat = pathFromSat(r.from);
  const path = fromSat ?? [];

  return (
    <div className="mx-auto max-w-5xl px-4 pt-8">
      <nav className="text-sm text-muted" aria-label="breadcrumb">
        <Link href={href('/reductions')} className="hover:text-ink">
          {dict.nav.reductions}
        </Link>{' '}
        / {loc(r.name)}
      </nav>
      <h1 className="mt-2 text-2xl font-bold sm:text-3xl">{loc(r.name)}</h1>
      <p className="mt-3 max-w-3xl text-muted">{loc(r.summary)}</p>
      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <div className="flex gap-2">
          <dt className="text-muted">{dict.reduction.blowup}</dt>
          <dd className="font-mono">{loc(r.blowup)}</dd>
        </div>
      </dl>
      {r.experimental && <ExperimentalNotice lang={lang} note={r.experimentalNote} className="mt-2 max-w-3xl" />}

      <section aria-labelledby="input-title" className="mt-8">
        <h2 id="input-title" className="mb-3 text-lg font-bold">
          {fmt(dict.reduction.inputTitle, { name: loc(from.name) })}
        </h2>
        <ReductionInputForm reductionId={r.id} />
      </section>

      <div className="mt-14 grid gap-5 lg:grid-cols-2">
        <section aria-labelledby="path-title" className="rounded-sm border border-line bg-surface p-5">
          <h2 id="path-title" className="mb-2 text-base font-bold">
            {dict.reduction.pathTitle}
          </h2>
          <p className="mb-3 text-sm text-muted">{fromSat === null ? dict.reduction.pathPending : path.length === 0 ? dict.reduction.pathSelf : dict.reduction.pathLead}</p>
          <ol className="flex flex-wrap items-center gap-1.5 text-sm">
            {[...path, r.id].map((rid, i) => {
              const x = getReduction(rid);
              const current = rid === r.id;
              return (
                <li key={rid} className="flex items-center gap-1.5">
                  {i === 0 && <span className="rounded-lg bg-surface-2 px-2 py-0.5">{loc(getProblem(x.from).name)}</span>}
                  {current ? (
                    <span className="font-bold text-accent" aria-current="page">
                      →
                    </span>
                  ) : (
                    <Link href={href(`/reductions/${rid}`)} className="text-accent hover:underline" title={loc(x.name)}>
                      →
                    </Link>
                  )}
                  <span className={`rounded-lg px-2 py-0.5 ${current ? 'bg-accent-soft font-semibold' : 'bg-surface-2'}`}>{loc(getProblem(x.to).name)}</span>
                </li>
              );
            })}
          </ol>
        </section>
        <section aria-labelledby="related-title" className="rounded-sm border border-line bg-surface p-5">
          <h2 id="related-title" className="mb-3 text-base font-bold">
            {dict.reduction.related}
          </h2>
          <RelatedReductions lang={lang} reductionId={r.id} />
        </section>
      </div>

      <section aria-labelledby="refs-title" className="mt-5 rounded-sm border border-line bg-surface p-5">
        <h2 id="refs-title" className="mb-2 text-base font-bold">
          {dict.reduction.references}
        </h2>
        <ReferenceList refs={r.references} />
      </section>

    </div>
  );
}
