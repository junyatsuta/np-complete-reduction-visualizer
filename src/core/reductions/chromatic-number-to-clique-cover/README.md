# 彩色数 → クリーク被覆

## 出典

Karp 1972, *Reducibility Among Combinatorial Problems*, p. 99（CHROMATIC NUMBER ∝ CLIQUE COVER）。

## 構成

- 補グラフを作り、ℓ = k。同じ色の頂点は補グラフでクリークになる。

## 図

入力の頂点の位置を引き継ぐ。

## 大きさ

頂点は同じ、辺 ≤ n(n−1)/2。

## テスト

`reduction.test.ts`：性質ベーステスト（`describeReduction`）と手で作った境界例。
