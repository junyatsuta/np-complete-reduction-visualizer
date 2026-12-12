# 分割 → 最大カット

## 出典

Karp 1972, *Reducibility Among Combinatorial Problems*, p. 100（PARTITION ∝ MAX CUT）。

## 構成

- 頂点 s 個の完全グラフ、辺 {i, j} の重み c_i·c_j。W = ⌈(Σc)²/4⌉。
- グループの合計を A、B とするとカットの重みは A·B ≤ (A + B)²/4。等号は A = B のときだけ。

## 論文との違い・補ったところ

- 論文の W の式は読みにくいが、(Σc)²/4 と読むと正しい（テストで W = 9 for {1, 2, 3} を確かめた）。整数にするため切り上げる。

## 図

円形に並べ、頂点に数を添える。

## 大きさ

頂点 s、辺 s(s−1)/2。入力は数8個まで。

## テスト

`reduction.test.ts`：性質ベーステスト（`describeReduction`）と手で作った境界例。
