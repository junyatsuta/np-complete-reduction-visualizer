import type { LayoutHint, ProblemId } from '@/core/types';

/** 描画コンポーネントに渡す強調の状態。キーは refKey（"vertex:c1:l1" など） */
export interface ViewState {
  /** 変換元で強調する要素（このステップの source） */
  highlight: ReadonlySet<string>;
  /** このステップで新しく作られた要素 */
  fresh: ReadonlySet<string>;
  /** 表示する要素。null ならすべて */
  visible: ReadonlySet<string> | null;
}

export const EMPTY_VIEW: ViewState = { highlight: new Set(), fresh: new Set(), visible: null };

export interface RendererProps<I> {
  problem: ProblemId;
  instance: I;
  layout?: LayoutHint;
  view: ViewState;
  /** 重ねて表示する解（問題ごとの証拠の型） */
  cert?: unknown;
  /** 図の説明（アクセシビリティ用） */
  title: string;
}

export type Emphasis = 'none' | 'src' | 'fresh';

export function emphasisOf(view: ViewState, key: string): Emphasis {
  if (view.fresh.has(key)) return 'fresh';
  if (view.highlight.has(key)) return 'src';
  return 'none';
}

export const isVisible = (view: ViewState, key: string): boolean => view.visible === null || view.visible.has(key);
