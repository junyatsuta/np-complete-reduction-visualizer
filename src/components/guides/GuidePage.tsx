import Link from 'next/link';
import type { Guide } from '@/content/guides';
import { i18nFor, type Lang } from '@/i18n';
import { GuideFigureView } from './figures';

/** 読み物のページ（「NP完全とは」「P対NP問題とは」）の本文 */
export function GuidePage({ guide, lang }: { guide: Guide; lang: Lang }) {
  const { dict, href } = i18nFor(lang);
  return (
    <article className="mx-auto max-w-3xl px-4 pt-10">
      <h1 className="text-2xl font-bold sm:text-4xl">{guide.title}</h1>
      <p className="mt-4 text-[1.05rem] leading-relaxed sm:text-lg">{guide.lead}</p>

      <nav aria-labelledby="toc" className="mt-6 rounded-sm border border-line bg-surface px-5 py-4 text-sm">
        <h2 id="toc" className="font-semibold">
          {dict.guide.toc}
        </h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          {guide.sections.map((s, i) => (
            <li key={s.heading}>
              <a href={`#s${i + 1}`} className="text-accent underline-offset-2 hover:underline">
                {s.heading}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="prose-np mt-2">
        {guide.sections.map((s, i) => (
          <section key={s.heading} aria-labelledby={`s${i + 1}`}>
            <h2 id={`s${i + 1}`} className="scroll-mt-20">
              {s.heading}
            </h2>
            {s.paragraphs?.map((p) => (
              <p key={p}>{p}</p>
            ))}
            {s.figure && <GuideFigureView id={s.figure} lang={lang} />}
            {s.after?.map((p) => (
              <p key={p}>{p}</p>
            ))}
            {s.list && (
              <ul>
                {s.list.map((li) => (
                  <li key={li}>{li}</li>
                ))}
              </ul>
            )}
            {s.links && (
              <p className="flex flex-wrap gap-x-5 gap-y-1">
                {s.links.map((l) => (
                  <Link key={l.path} href={href(l.path)}>
                    {l.label}
                  </Link>
                ))}
              </p>
            )}
          </section>
        ))}
        <h2>{dict.problems.references}</h2>
        <ul className="text-sm">
          {guide.references.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </div>
    </article>
  );
}
