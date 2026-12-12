/**
 * UI文言の辞書と言語の扱い。
 * - 日本語は接頭辞なしの URL（/problems/sat）、英語は /en を付けた URL（/en/problems/sat）
 * - サーバーコンポーネントは i18nFor(lang) を、クライアントコンポーネントは useI18n()（./client）を使う
 * - どちらにも描かれる部品は lang を props で受け取る
 */
import type { Lang, LocalizedText } from '@/core/types';
import { ja, type Dictionary } from './ja';
import { en } from './en';

export type { Lang, Dictionary };

export const LANGS: readonly Lang[] = ['ja', 'en'];
export const DEFAULT_LANG: Lang = 'ja';

const dictionaries: Record<Lang, Dictionary> = { ja, en };

export const isLang = (s: string): s is Lang => (LANGS as readonly string[]).includes(s);

export function getDict(lang: Lang): Dictionary {
  return dictionaries[lang];
}

/** サイト内のパス（言語なし、'/' から始まる）を、その言語の URL にする。ハッシュとクエリはそのまま */
export function localePath(lang: Lang, path: string): string {
  if (lang === DEFAULT_LANG) return path;
  if (path === '/' || path.startsWith('/#') || path.startsWith('/?')) return `/${lang}${path.slice(1)}`;
  return `/${lang}${path}`;
}

/** URL のパスから言語と、言語を除いたパスを取り出す（/en/problems → en, /problems） */
export function splitLangPath(pathname: string): { lang: Lang; path: string } {
  const m = /^\/(ja|en)(?=\/|$)/.exec(pathname);
  if (!m) return { lang: DEFAULT_LANG, path: pathname || '/' };
  return { lang: m[1] as Lang, path: pathname.slice(m[0].length) || '/' };
}

/** "{name}" の形の差し込み */
export function fmt(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in values ? String(values[k]) : m));
}

export interface I18n {
  lang: Lang;
  dict: Dictionary;
  /** core 側の { ja, en } をこの言語で取り出す */
  loc: (t: LocalizedText) => string;
  /** サイト内のパスをこの言語の URL にする */
  href: (path: string) => string;
}

const cache = new Map<Lang, I18n>();

export function i18nFor(lang: Lang): I18n {
  let v = cache.get(lang);
  if (!v) {
    v = { lang, dict: dictionaries[lang], loc: (t) => t[lang], href: (p) => localePath(lang, p) };
    cache.set(lang, v);
  }
  return v;
}
