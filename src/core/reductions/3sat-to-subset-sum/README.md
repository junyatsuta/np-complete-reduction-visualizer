# 3-SAT → 部分和

## 構成

1. 10進の桁を x1…xn, C1…Cm に割り当てる。
2. yᵢ, zᵢ：xᵢ の桁が1、yᵢ は xᵢ を含む節、zᵢ は ¬xᵢ を含む節の桁が1。
3. gⱼ, hⱼ：Cⱼ の桁だけ1。
4. 目標値：変数の桁1、節の桁3。

## 大きさ

数 2n + 2m 個、各 n + m 桁

## 出典

Sipser 3rd ed. Theorem 7.56 / CLRS 3rd ed. §34.5.5

（ページ・定理番号は `index.ts` の `references` を参照。原典で再確認すること）

## メモ

各桁の和は高々5なので繰り上がりなし。bigint を使う。

## テスト

`reduction.test.ts`：同値性・解の逆算・順方向の解・決定性・トレースの整合性・レイアウト・大きさの上限（`src/core/testing/reduction-harness.ts`）。
