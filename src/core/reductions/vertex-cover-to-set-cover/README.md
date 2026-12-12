# 頂点被覆 → 集合被覆

## 出典

Karp 1972, *Reducibility Among Combinatorial Problems*, p. 98（NODE COVER ∝ SET COVERING）。

## 構成

- 要素：辺（ID は辺のID）。集合：頂点 v ごとに v につながる辺の集合（ID は頂点のID）。k はそのまま。

## 大きさ

要素 m 個、集合 n 個。

## テスト

`reduction.test.ts`：性質ベーステスト（`describeReduction`）と手で作った境界例。
