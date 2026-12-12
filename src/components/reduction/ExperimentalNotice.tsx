import { i18nFor, type Lang } from '@/i18n';
import type { LocalizedText } from '@/core/types';

/** 実験的な帰着の注意書き。note があればどこが自作かを、なければ出典がないことを書く */
export function ExperimentalNotice({ lang, note, className = '' }: { lang: Lang; note?: LocalizedText; className?: string }) {
  const { dict, loc } = i18nFor(lang);
  return (
    <p className={`text-sm text-bad ${className}`}>
      <span className="font-semibold">⚠ {dict.viz.experimental}</span>
      {dict.viz.experimentalSep}
      {note ? loc(note) : dict.viz.experimentalNoSource}
    </p>
  );
}
