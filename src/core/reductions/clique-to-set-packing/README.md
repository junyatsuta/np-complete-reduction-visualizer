# クリーク → 集合パッキング

## 出典

Karp 1972, *Reducibility Among Combinatorial Problems*, p. 97（CLIQUE ∝ SET PACKING）。

## 構成

- 要素：グラフで辺のない頂点の組 {u, v}（ID は `edgeId(u, v)`）。
- 集合：頂点 v ごとに S_v = v を含む「辺のない組」の集合（ID は頂点のID）。
- ℓ = k。S_u と S_v が重なるのは u と v が結ばれていないときだけなので、重ならない集合 k 個 ⇔ 大きさ k のクリーク。

## 図

要素と集合の名前は `labels` で頂点名から作る。

## 大きさ

集合 n 個、要素 ≤ n(n−1)/2。入力の上限（頂点10）で要素 ≤ 45。

## テスト

`reduction.test.ts`：性質ベーステスト（`describeReduction`）と手で作った境界例。
