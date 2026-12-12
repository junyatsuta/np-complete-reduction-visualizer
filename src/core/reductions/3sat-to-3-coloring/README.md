# 3-SAT → 3彩色

## 構成

1. パレット三角形 T・F・B。
2. 変数ごとに xᵢ — ¬xᵢ を結び、両方を B に結ぶ。
3. 節ごとに OR ゲート2つ（各3頂点）をつなぎ、出力 o を F と B に結ぶ（o は T 色に強制）。
4. リテラルが3未満の節は最後のリテラルを繰り返して入力にする。

## 大きさ

頂点 3 + 2n + 6m、辺 3 + 3n + 12m

## 出典

Garey, Johnson & Stockmeyer 1976 / CLRS 3rd ed. Problem 34-3

（ページ・定理番号は `index.ts` の `references` を参照。原典で再確認すること）

## メモ

ゲート (a,b)→r：a–p, b–q, p–q, p–r, q–r。a, b がともに F 色なら r は F 色しかとれない。pushCertificate は各ガジェット（6頂点）を 3⁶ 通り順に試す。

## テスト

`reduction.test.ts`：同値性・解の逆算・順方向の解・決定性・トレースの整合性・レイアウト・大きさの上限（`src/core/testing/reduction-harness.ts`）。
