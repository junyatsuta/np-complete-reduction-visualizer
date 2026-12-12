'use client';

import { usePathname } from 'next/navigation';
import { LANGS, localePath, splitLangPath, type Lang } from '@/i18n';
import { useI18n } from '@/i18n/client';

const LABEL: Record<Lang, { short: string; name: string }> = {
  ja: { short: 'JP', name: '日本語' },
  en: { short: 'EN', name: 'English' },
};

/**
 * 表示言語の切り替え（JP / EN）。同じページの、もう一方の言語の URL へ移る。
 * 可視化画面の入力は URL のハッシュにあるので、選んだ時点のハッシュも引き継ぐ。
 * 言語が変わると <html lang> も変わるので、ページごと読み直す（<a> を使う）。
 */
export function LangSwitch() {
  const { lang, dict } = useI18n();
  const path = splitLangPath(usePathname()).path;
  return (
    <nav aria-label={dict.nav.language} className="flex shrink-0 items-center rounded-sm border border-line-strong text-xs font-semibold">
      {LANGS.map((l) =>
        l === lang ? (
          <span key={l} aria-current="true" lang={l} title={LABEL[l].name} className="bg-ink px-2 py-1 text-bg">
            {LABEL[l].short}
          </span>
        ) : (
          <a
            key={l}
            href={localePath(l, path)}
            hrefLang={l}
            lang={l}
            title={LABEL[l].name}
            aria-label={LABEL[l].name}
            className="px-2 py-1 text-muted hover:text-ink"
            onClick={(e) => {
              if (!window.location.hash) return;
              e.preventDefault();
              window.location.href = localePath(l, path) + window.location.hash;
            }}
          >
            {LABEL[l].short}
          </a>
        ),
      )}
    </nav>
  );
}
