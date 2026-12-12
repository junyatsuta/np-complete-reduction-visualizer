import type { Metadata } from 'next';
import { i18nFor, isLang } from '@/i18n';
import { notFound } from 'next/navigation';
import { alternatesFor } from '@/lib/pages';
import { ReductionList } from '@/components/home/ReductionList';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const { dict } = i18nFor(lang);
  return { title: dict.reductions.title, description: dict.reductions.lead, alternates: alternatesFor(lang, '/reductions') };
}

/** 帰着一覧：変換元の問題ごとに、選べる帰着を並べる */
export default async function ReductionsPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const { dict } = i18nFor(lang);
  return (
    <div className="mx-auto max-w-6xl px-4 pt-10">
      <h1 className="text-2xl font-bold sm:text-3xl">{dict.reductions.title}</h1>
      <p className="mt-2 max-w-3xl text-muted">{dict.reductions.lead}</p>
      <div className="mt-6">
        <ReductionList lang={lang} />
      </div>
    </div>
  );
}
