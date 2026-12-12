# 部分和 → ナップサック

## 構成

1. 各数 a を重さ a・価値 a の品物に。
2. 容量 ＝ 目標価値 ＝ 目標値 T。

## 大きさ

線形

## 出典

Garey & Johnson 1979 [MP9] / Karp 1972

（ページ・定理番号は `index.ts` の `references` を参照。原典で再確認すること）

## メモ

解はそのまま。

## テスト

`reduction.test.ts`：同値性・解の逆算・順方向の解・決定性・トレースの整合性・レイアウト・大きさの上限（`src/core/testing/reduction-harness.ts`）。
