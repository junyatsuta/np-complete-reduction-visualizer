# ハミルトン経路 → 次数制限つき全域木

## 出典

Garey & Johnson 1979, *Computers and Intractability*, [ND1] DEGREE-CONSTRAINED SPANNING TREE（HAMILTONIAN PATH から。K = 2 の場合）。

## 構成

グラフはそのまま、k = 2。次数 2 以下の全域木は枝分かれのない道で、全頂点を通る道はハミルトン経路そのもの。

## 補ったところ

頂点が1つのときは k ≤ |V| の制約に合わせて k = 1 にする（辺のない木で、答えは同じ）。

## 大きさ

同じグラフ。

## テスト

`reduction.test.ts`：性質ベーステスト（`describeReduction`）と手で作った例（星形は k = 2 で「いいえ」など）。
