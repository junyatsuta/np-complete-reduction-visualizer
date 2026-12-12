# 頂点被覆 → フィードバック頂点集合

## 出典

Karp 1972, *Reducibility Among Combinatorial Problems*, p. 98（NODE COVER ∝ FEEDBACK NODE SET）。

## 構成

- 各辺 {u, v} を2本の矢印 u → v、v → u にする。k はそのまま。
- 各辺が長さ2の閉路になるので、閉路を壊すには端点のどちらかを取り除く必要がある。逆に頂点被覆を取り除くと矢印が残らない。

## 図

入力の頂点の位置を引き継ぐ。

## 大きさ

頂点 n、有向辺 2m。

## テスト

`reduction.test.ts`：性質ベーステスト（`describeReduction`）と手で作った境界例。
