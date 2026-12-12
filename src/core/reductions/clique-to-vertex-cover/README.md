# クリーク → 頂点被覆

## 出典

Karp 1972, *Reducibility Among Combinatorial Problems*, p. 98（CLIQUE ∝ NODE COVER）。Garey & Johnson Lemma 3.1。

## 構成

- 補グラフを作り、ℓ = n − k とする。
- C がクリーク ⇔ 補グラフで C が独立集合 ⇔ V∖C が補グラフの頂点被覆。

## 図

入力の頂点の位置を引き継ぐ。

## 大きさ

頂点は同じ、辺 ≤ n(n−1)/2。

## テスト

`reduction.test.ts`：性質ベーステスト（`describeReduction`）と手で作った境界例。
