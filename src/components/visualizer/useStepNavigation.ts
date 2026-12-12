'use client';

import { useCallback, useEffect, useState } from 'react';

const INTERVAL_MS = 2600;

/** ステップの位置と自動再生。total はステップ数 */
export function useStepNavigation(total: number) {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);

  const canPrev = step > 0;
  const lastStep = Math.max(total - 1, 0);
  const canNext = step < lastStep;

  const advance = useCallback(() => setStep((s) => Math.min(s + 1, lastStep)), [lastStep]);
  const next = useCallback(() => {
    setPlaying(false);
    advance();
  }, [advance]);
  const prev = useCallback(() => {
    setPlaying(false);
    setStep((s) => Math.max(s - 1, 0));
  }, []);
  const goto = useCallback((target: number) => {
    setPlaying(false);
    setStep(Math.min(Math.max(target, 0), lastStep));
  }, [lastStep]);

  const togglePlay = useCallback(() => {
    if (total < 2) return;
    // 最後まで来ていたら最初から再生する
    if (!playing && !canNext) setStep(0);
    setPlaying(!playing);
  }, [playing, canNext, total]);

  // 自動再生
  useEffect(() => {
    if (!playing) return;
    if (!canNext) {
      setPlaying(false);
      return;
    }
    const id = window.setTimeout(advance, INTERVAL_MS);
    return () => window.clearTimeout(id);
  }, [playing, canNext, advance, step]);

  return {
    step,
    playing,
    canPrev,
    canNext,
    togglePlay,
    /** ユーザー操作による移動（再生は止める） */
    goto,
    next,
    prev,
  };
}
