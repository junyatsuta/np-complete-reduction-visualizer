import type { MetadataRoute } from 'next';
import { LANGS, localePath } from '@/i18n';
import { SITEMAP_PATHS } from '@/lib/pages';
import { SITE_URL } from '@/lib/env';

/** 各ページを言語ごとに1件ずつ載せ、互いの言語版を alternates で示す */
export default function sitemap(): MetadataRoute.Sitemap {
  if (!SITE_URL) return [];
  return SITEMAP_PATHS.flatMap((p) => {
    const languages = Object.fromEntries(LANGS.map((l) => [l, `${SITE_URL}${localePath(l, p)}`]));
    return LANGS.map((lang) => ({ url: `${SITE_URL}${localePath(lang, p)}`, alternates: { languages } }));
  });
}
