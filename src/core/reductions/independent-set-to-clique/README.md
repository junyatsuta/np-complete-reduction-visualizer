# 独立集合 → クリーク

## 構成

1. 補グラフをとる。
2. k はそのまま。

## 大きさ

頂点は同じ、辺 ≤ n(n−1)/2

## 出典

Garey & Johnson 1979 Lemma 3.1 / Karp 1972

（ページ・定理番号は `index.ts` の `references` を参照。原典で再確認すること）

## メモ

実装は complement.ts を共有（クリーク → 独立集合と同じ）。

## テスト

`reduction.test.ts`：同値性・解の逆算・順方向の解・決定性・トレースの整合性・レイアウト・大きさの上限（`src/core/testing/reduction-harness.ts`）。
