import type { LocalizedText, ProblemDef } from '../types';

/**
 * 条件付きの判定の形で NP 完全になる問題の名前を作る。
 * 例：withCondition({ ja: '頂点被覆', en: 'Vertex Cover' }, { ja: 'k 頂点以下', en: 'size ≤ k' })
 *   → name は「頂点被覆（k 頂点以下）」／「Vertex Cover (size ≤ k)」
 */
export function withCondition(base: LocalizedText, text: LocalizedText): Pick<ProblemDef<unknown, unknown>, 'name' | 'condition'> {
  return {
    name: { ja: `${base.ja}（${text.ja}）`, en: `${base.en} (${text.en})` },
    condition: { base, text },
  };
}
