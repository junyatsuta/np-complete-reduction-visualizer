import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PRIVACY } from '@/content/pages';
import { isLang } from '@/i18n';
import { alternatesFor } from '@/lib/pages';
import { StaticPage } from '@/components/layout/StaticPage';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  return { title: PRIVACY[lang].title, description: PRIVACY[lang].description, alternates: alternatesFor(lang, '/privacy') };
}

export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const c = PRIVACY[lang];
  return <StaticPage title={c.title} note={c.updated} sections={c.sections} />;
}
