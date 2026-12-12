import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { GUIDES } from '@/content/guides';
import { isLang } from '@/i18n';
import { alternatesFor } from '@/lib/pages';
import { GuidePage } from '@/components/guides/GuidePage';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const g = GUIDES['np-complete'][lang];
  return { title: g.title, description: g.description, alternates: alternatesFor(lang, '/np-complete') };
}

export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <GuidePage guide={GUIDES['np-complete'][lang]} lang={lang} />;
}
