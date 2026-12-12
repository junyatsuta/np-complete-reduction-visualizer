import type { LayoutHint, LocalizedText } from '@/core/types';

/**
 * 問題の解説ページの「どんな問題か」のアニメーション。
 * 小さな例を1つ決め、「素の状態」と「解が定まった状態」の2コマだけを見せる。ユーザーが入力を決める必要はない。
 */
export interface ExplainerFrame {
  /** このコマの説明文 */
  text: LocalizedText;
  /** 強調する要素（refKey の形："vertex:v1" など。問題の refs() にあるもの） */
  highlight?: string[];
  /** 図に重ねる解（または解の候補）。問題ごとの証拠の形 */
  cert?: unknown;
  /** cert が条件を満たすか。テストで verify と一致することを確かめる */
  verdict?: 'yes';
}

export interface Explainer {
  instance: unknown;
  layout?: LayoutHint;
  /** [素の状態（解なし）, 解が定まった状態] */
  frames: [ExplainerFrame, ExplainerFrame];
}

/** 日本語・英語の組を短く書く */
export const L = (ja: string, en: string): LocalizedText => ({ ja, en });
