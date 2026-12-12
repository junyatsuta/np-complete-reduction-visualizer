# 部分和 → ジョブの順序づけ

## 出典

Karp 1972, *Reducibility Among Combinatorial Problems*, p. 100（KNAPSACK ∝ SEQUENCING）。

## 構成

- ジョブ i：処理時間 = 罰金 = a_i、締め切り = b。k = Σa − b。
- 間に合うジョブの合計 ≤ b、罰金の合計 = Σa −（間に合った合計）≤ k ⇔ 間に合った合計 = b。

## 論文との違い・補ったところ

- 論文には k の値が書かれていない。上の k を補ったので `experimental: true`。

## 大きさ

ジョブ r 個。

## テスト

`reduction.test.ts`：性質ベーステスト（`describeReduction`）と手で作った境界例。
