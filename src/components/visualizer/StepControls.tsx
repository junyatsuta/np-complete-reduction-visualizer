'use client';

import type { ReactNode } from 'react';
import { fmt } from '@/i18n';
import { useI18n } from '@/i18n/client';

/** ステップ操作（前へ・再生・次へ）。最後のステップでは end（解の逆算のボタン）を横に出す。広告をこの近くに置かないこと */
export function StepControls(props: {
  step: number;
  total: number;
  canPrev: boolean;
  canNext: boolean;
  playing: boolean;
  onPrev: () => void;
  onNext: () => void;
  onTogglePlay: () => void;
  onJump: (i: number) => void;
  end?: ReactNode;
}) {
  const { dict } = useI18n();
  const btn = 'inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-medium hover:bg-surface-2 disabled:opacity-40';
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <div className="flex items-center gap-2">
        <button type="button" className={btn} onClick={props.onPrev} disabled={!props.canPrev}>
          ◀ {dict.viz.prev}
        </button>
        <button
          type="button"
          className="inline-flex min-w-[6.5rem] items-center justify-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-accent-ink hover:opacity-90 disabled:opacity-40"
          onClick={props.onTogglePlay}
          disabled={props.total < 2}
          aria-pressed={props.playing}
        >
          {props.playing ? `❚❚ ${dict.viz.pause}` : `▶ ${dict.viz.play}`}
        </button>
        <button type="button" className={btn} onClick={props.onNext} disabled={!props.canNext}>
          {dict.viz.next} ▶
        </button>
      </div>

      <div className="flex items-center gap-1" role="group" aria-label={fmt(dict.viz.step, { i: props.step + 1, n: props.total })}>
        {Array.from({ length: props.total }, (_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => props.onJump(i)}
            aria-label={fmt(dict.viz.step, { i: i + 1, n: props.total })}
            aria-current={i === props.step ? 'step' : undefined}
            className={`h-2.5 rounded-full transition-all ${i === props.step ? 'w-6 bg-accent' : i < props.step ? 'w-2.5 bg-accent/50' : 'w-2.5 bg-line-strong'}`}
          />
        ))}
      </div>

      {!props.canNext && props.end}
    </div>
  );
}
