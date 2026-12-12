# SAT → 3-SAT

## 構成

1. 節の重複リテラルを1つにまとめる。
2. 長さ3以下の節はそのまま。
3. 長さ k ≥ 4 の節 (l1 ∨ … ∨ lk) を、新しい変数 y1…y(k−3) で (l1 ∨ l2 ∨ y1)(¬y1 ∨ l3 ∨ y2)…(¬y(k−3) ∨ l(k−1) ∨ lk) に分割する。

## 大きさ

変数 ≤ n + L、節 ≤ L（L＝リテラル総数）

## 出典

Sipser 3rd ed. Theorem 7.32 の後半 / CLRS 3rd ed. §34.4 Theorem 34.10 / Karp 1972

（ページ・定理番号は `index.ts` の `references` を参照。原典で再確認すること）

## メモ

liftCertificate は先頭 n 個の変数を返す。pushCertificate は yᵢ =「l1…l(i+1) がすべて偽」とする。

## テスト

`reduction.test.ts`：同値性・解の逆算・順方向の解・決定性・トレースの整合性・レイアウト・大きさの上限（`src/core/testing/reduction-harness.ts`）。
