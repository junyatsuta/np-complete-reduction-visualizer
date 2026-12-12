# 頂点被覆 → フィードバック辺集合

## 出典

Karp 1972, *Reducibility Among Combinatorial Problems*, p. 98（NODE COVER ∝ FEEDBACK ARC SET。Lawler と Karp による）。

## 構成

- 頂点 u を (u, 0)（入口、ID `u:0`）と (u, 1)（出口、ID `u:1`）に分け、矢印 (u, 0) → (u, 1) を置く。
- 辺 {u, v} ごとに (u, 1) → (v, 0) と (v, 1) → (u, 0)。k はそのまま。
- 解の逆算：取り除いた矢印ごとに、内部の矢印ならその頂点、(u, 1) → (v, 0) なら v（どちらでも被覆の大きさは増えない）を選ぶ。

## 図

入口と出口を、元の頂点の位置の左右に置く。

## 大きさ

頂点 2n、有向辺 n + 2m。

## テスト

`reduction.test.ts`：性質ベーステスト（`describeReduction`）と手で作った境界例。
