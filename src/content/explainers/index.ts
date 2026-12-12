import type { ProblemId } from '@/core/types';
import type { Explainer } from './types';
import { LOGIC_EXPLAINERS } from './logic';
import { GRAPH_EXPLAINERS } from './graph';
import { NUMBER_EXPLAINERS } from './number';
import { SET_EXPLAINERS } from './set';
import { PUZZLE_EXPLAINERS } from './puzzle';

/** 問題ごとの「どんな問題か」のアニメーション（解説ページで使う） */
export const EXPLAINERS: Partial<Record<ProblemId, Explainer>> = {
  ...LOGIC_EXPLAINERS,
  ...GRAPH_EXPLAINERS,
  ...NUMBER_EXPLAINERS,
  ...SET_EXPLAINERS,
  ...PUZZLE_EXPLAINERS,
};
