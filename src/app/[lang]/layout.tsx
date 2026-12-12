import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Shippori_Mincho_B1 } from 'next/font/google';
import '../globals.css';
import { LANGS, i18nFor, isLang } from '@/i18n';
import { LangProvider } from '@/i18n/client';
import { REPO_URL, SITE_URL } from '@/lib/env';
import { ThirdPartyScripts } from '@/components/consent/ThirdPartyScripts';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { AdFrame } from '@/components/ads/AdFrame';
import { AD_PATHS } from '@/lib/pages';
import { IMAGES } from '@/lib/images';

/** 見出し用の明朝。ビルド時に取得して自前で配信する（閲覧時に Google へ接続しない） */
const mincho = Shippori_Mincho_B1({ weight: ['700', '800'], preload: false, display: 'swap', variable: '--font-mincho' });

export const dynamicParams = false;

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const { dict } = i18nFor(lang);
  return {
    metadataBase: SITE_URL ? new URL(SITE_URL) : undefined,
    // ファビコンも S3 から配信する（画像を Git に入れないため。src/lib/images.ts）
    icons: { icon: [{ url: IMAGES.icon.src, type: 'image/png', sizes: '256x256' }], apple: [{ url: IMAGES.appleIcon.src, sizes: '180x180' }] },
    title: { default: dict.site.name, template: `%s | ${dict.site.shortName}` },
    description: dict.site.description,
    openGraph: { title: dict.site.name, description: dict.site.description, type: 'website', locale: lang === 'ja' ? 'ja_JP' : 'en_US' },
    twitter: { card: 'summary' },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fafbfc' },
    { media: '(prefers-color-scheme: dark)', color: '#18231f' },
  ],
};

export default async function RootLayout({ children, params }: Readonly<{ children: React.ReactNode; params: Promise<{ lang: string }> }>) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const { dict, href } = i18nFor(lang);
  return (
    <html lang={lang} className={mincho.variable}>
      <head>
        <ThirdPartyScripts />
      </head>
      <body className="min-h-dvh flex flex-col antialiased">
        <LangProvider lang={lang}>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-surface focus:px-3 focus:py-2"
          >
            {dict.nav.skip}
          </a>
          <SiteHeader lang={lang} />
          <AdFrame allowedPaths={AD_PATHS}>{children}</AdFrame>
          <footer className="mt-16 border-t border-line bg-surface">
            <div className="mx-auto flex max-w-6xl px-4 py-8 text-sm text-muted">
              <nav className="flex flex-wrap gap-x-5 gap-y-1">
                <Link href={href('/reductions')} className="hover:text-ink">
                  {dict.nav.reductions}
                </Link>
                <Link href={href('/problems')} className="hover:text-ink">
                  {dict.nav.problems}
                </Link>
                <Link href={href('/np-complete')} className="hover:text-ink">
                  {dict.nav.npComplete}
                </Link>
                <Link href={href('/p-vs-np')} className="hover:text-ink">
                  {dict.nav.pVsNp}
                </Link>
                <Link href={href('/about')} className="hover:text-ink">
                  {dict.nav.about}
                </Link>
                <Link href={href('/privacy')} className="hover:text-ink">
                  {dict.nav.privacy}
                </Link>
                {REPO_URL && (
                  <a href={REPO_URL} className="hover:text-ink" rel="noopener noreferrer">
                    {dict.footer.source}
                  </a>
                )}
              </nav>
            </div>
          </footer>
        </LangProvider>
      </body>
    </html>
  );
}
