# 独立集合 → 頂点被覆

## 構成

1. グラフはそのまま。
2. k' ＝ |V| − k。

## 大きさ

大きさは変わらない

## 出典

Garey & Johnson 1979 Lemma 3.1 / Karp 1972

（ページ・定理番号は `index.ts` の `references` を参照。原典で再確認すること）

## メモ

解は補集合 V∖S。レイアウトは入力のものを引き継ぐ。

## テスト

`reduction.test.ts`：同値性・解の逆算・順方向の解・決定性・トレースの整合性・レイアウト・大きさの上限（`src/core/testing/reduction-harness.ts`）。
