import { LANGS, localePath, type Lang } from '@/i18n';
import { PROBLEM_IDS, REDUCTIONS } from '@/core/registry';

/** 本文のある固定ページ（言語を除いたパス） */
export const CONTENT_PAGES = ['/', '/reductions', '/problems', '/np-complete', '/p-vs-np', '/about'] as const;

/** 広告を出してよいページ（本文のあるページだけ。エラーページ・プライバシーポリシーには出さない）。言語を除いたパス */
export const AD_PATHS: string[] = [
  ...CONTENT_PAGES,
  '/visualize',
  ...PROBLEM_IDS.map((id) => `/problems/${id}`),
  ...REDUCTIONS.map((r) => `/reductions/${r.id}`),
];

/** サイトマップに載せるページ（言語を除いたパス） */
export const SITEMAP_PATHS: string[] = [
  ...CONTENT_PAGES,
  '/privacy',
  ...REDUCTIONS.map((r) => `/reductions/${r.id}`),
  ...PROBLEM_IDS.map((id) => `/problems/${id}`),
];

/** ページの各言語版の URL（<link rel="alternate" hreflang>）。path は言語を除いたもの */
export function alternatesFor(lang: Lang, path: string) {
  return {
    canonical: localePath(lang, path),
    languages: Object.fromEntries(LANGS.map((l) => [l, localePath(l, path)])),
  };
}
