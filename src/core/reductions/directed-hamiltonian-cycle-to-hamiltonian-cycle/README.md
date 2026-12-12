# 有向ハミルトン閉路 → ハミルトン閉路

## 構成

1. 頂点 v を v/in — v/mid — v/out に分ける。
2. 有向辺 u→v を u/out — v/in に。

## 大きさ

頂点 3n、辺 2n + |A|

## 出典

Karp 1972 / Garey & Johnson 1979 §3.1.4

（ページ・定理番号は `index.ts` の `references` を参照。原典で再確認すること）

## メモ

入力の頂点が2個以上であることをスキーマで要求（1頂点の有向閉路は扱わない）。

## テスト

`reduction.test.ts`：同値性・解の逆算・順方向の解・決定性・トレースの整合性・レイアウト・大きさの上限（`src/core/testing/reduction-harness.ts`）。
