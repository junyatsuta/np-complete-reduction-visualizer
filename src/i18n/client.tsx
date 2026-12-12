'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { DEFAULT_LANG, i18nFor, type I18n, type Lang } from './index';

const LangContext = createContext<Lang>(DEFAULT_LANG);

/** ページの言語をクライアントコンポーネントに渡す（app/[lang]/layout.tsx で囲む） */
export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export function useLang(): Lang {
  return useContext(LangContext);
}

/** クライアントコンポーネント用の辞書・loc・href */
export function useI18n(): I18n {
  return i18nFor(useContext(LangContext));
}
