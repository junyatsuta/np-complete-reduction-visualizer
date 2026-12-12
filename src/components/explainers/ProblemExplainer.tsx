'use client';

import { useMemo, useState } from 'react';
import type { ProblemId } from '@/core/types';
import { useI18n } from '@/i18n/client';
import type { Explainer } from '@/content/explainers/types';
import { ProblemView } from '@/components/renderers/ProblemView';
import { EMPTY_VIEW, type ViewState } from '@/components/renderers/types';

/**
 * 問題の解説ページの「どんな問題か」の図。
 * 小さな例の「素の状態」と「解が定まった状態」の2つだけを、ボタンで切り替えて見せる（自動では切り替えない）。
 */
export function ProblemExplainer({ problem, explainer }: { problem: ProblemId; explainer: Explainer }) {
  const { dict, lang } = useI18n();
  const [bare, solved] = explainer.frames;
  const [showSolved, setShowSolved] = useState(false);

  const frame = showSolved ? solved : bare;
  const view: ViewState = useMemo(() => (frame.highlight?.length ? { ...EMPTY_VIEW, highlight: new Set(frame.highlight) } : EMPTY_VIEW), [frame.highlight]);
  const tab = (on: boolean) =>
    `px-3 py-1.5 text-sm font-semibold transition-colors ${on ? 'bg-accent text-accent-ink' : 'bg-surface text-muted hover:bg-surface-2 hover:text-ink'}`;

  return (
    <section aria-labelledby="explainer-title" className="not-prose mt-6 overflow-hidden rounded-sm border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-2.5">
        <h2 id="explainer-title" className="font-display text-base">
          {dict.explainer.title}
        </h2>
        <div role="group" aria-label={dict.explainer.views} className="flex overflow-hidden rounded-lg border border-line">
          <button type="button" aria-pressed={!showSolved} onClick={() => setShowSolved(false)} className={tab(!showSolved)}>
            {dict.explainer.bare}
          </button>
          <button type="button" aria-pressed={showSolved} onClick={() => setShowSolved(true)} className={`border-l border-line ${tab(showSolved)}`}>
            {dict.explainer.solved}
          </button>
        </div>
      </div>
      <div className="h-[18rem] sm:h-[22rem]">
        <ProblemView problem={problem} instance={explainer.instance} layout={explainer.layout} view={view} cert={frame.cert} />
      </div>
      <p aria-live="polite" className="min-h-[3.5rem] border-t border-line px-4 py-3 leading-relaxed">
        {frame.verdict === 'yes' && (
          <span className="mr-2 inline-flex items-center gap-1 rounded-sm border border-sol px-1.5 py-0.5 align-[0.1em] text-xs font-semibold text-sol">✓ {dict.explainer.yes}</span>
        )}
        {frame.text[lang]}
      </p>
    </section>
  );
}
