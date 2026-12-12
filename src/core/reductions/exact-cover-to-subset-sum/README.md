# 完全被覆 → 部分和（Karp の KNAPSACK）

## 出典

Karp 1972, *Reducibility Among Combinatorial Problems*, p. 100（EXACT COVER ∝ KNAPSACK）。

## 構成

- d = r + 1（r は集合の数）。a_j = Σ_{u_i ∈ S_j} d^(i−1)、目標 b = Σ_i d^(i−1)。
- d 進数で各桁が「要素 u_i を何回覆ったか」になり、桁上がりは起きない（どの桁も r 以下）。
- Karp の KNAPSACK は Σ a_j x_j = b の形で、このサイトの部分和と同じ。

## 図

表のヒント（`table`、基数 d）で各桁を並べる。

## 大きさ

数 r 個、桁数 t。

## テスト

`reduction.test.ts`：性質ベーステスト（`describeReduction`）と手で作った境界例。
