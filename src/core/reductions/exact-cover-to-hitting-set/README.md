# 完全被覆 → ヒッティング集合（Karp の形）

## 出典

Karp 1972, *Reducibility Among Combinatorial Problems*, p. 99（EXACT COVER ∝ HITTING SET）。

## 構成

- 要素と集合を入れ替える：新しい要素＝元の集合 S_j、新しい集合＝元の要素 u ごとの {S_j : u ∈ S_j}。
- Karp の HITTING SET は「どの集合ともちょうど1個を共有する W があるか」で、よく知られた「少なくとも1個・k 個以下」の形とは違う。

## 大きさ

大きさは同じ。

## テスト

`reduction.test.ts`：性質ベーステスト（`describeReduction`）と手で作った境界例。
