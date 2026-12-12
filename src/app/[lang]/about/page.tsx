import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ABOUT } from '@/content/pages';
import { isLang } from '@/i18n';
import { alternatesFor } from '@/lib/pages';
import { StaticPage } from '@/components/layout/StaticPage';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  return { title: ABOUT[lang].title, description: ABOUT[lang].description, alternates: alternatesFor(lang, '/about') };
}

export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const c = ABOUT[lang];
  return <StaticPage title={c.title} note={c.updated} sections={c.sections} />;
}
