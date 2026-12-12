# 3-SAT → 有向ハミルトン経路

## 出典

Sipser, *Introduction to the Theory of Computation*, Theorem 7.46（3SAT ≤p HAMPATH）。

## 構成

- 3-SAT → 有向ハミルトン閉路と同じガジェット（`../3sat-to-directed-hamiltonian-cycle/gadgets`）を使う。
- 変数ごとに左右に往復できる横の列を作り、上から下へつなぐ。節の頂点へは、リテラルの向きに合わせて寄り道できる。
- 閉路版の「最後から最初へ戻る辺」を張らず、始点 s から終点 t への経路にする。

## 図

閉路版と同じ配置で、戻りの辺（とその折れ曲がり）を描かない。

## 大きさ

頂点 n(3m+2) + m + 1、辺 O(nm)。入力は 3-SAT の上限（変数6個・節8個）。

## テスト

`reduction.test.ts`：性質ベーステスト（`describeReduction`）と手で作った境界例。
