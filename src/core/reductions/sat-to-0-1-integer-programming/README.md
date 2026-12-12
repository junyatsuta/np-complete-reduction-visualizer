# SAT → 0-1整数計画

## 出典

Karp 1972, *Reducibility Among Combinatorial Problems*（SATISFIABILITY ∝ 0-1 INTEGER PROGRAMMING）。

## 問題の形

0-1整数計画（Karp の形）：整数の行列 C とベクトル d について、Cx ≥ d を満たす 0-1 のベクトル x があるか。
目的関数はない。

## 構成

節 C_i ごとに1本の不等式。真のリテラルを数えると

  Σ_{x_j ∈ C_i} x_j + Σ_{¬x_j ∈ C_i} (1 − x_j) ≥ 1

これを整理して c_ij = p_ij − q_ij、d_i = 1 − q_i（p_ij・q_ij は節の中の x_j・¬x_j の個数、q_i は否定のリテラルの個数）。

Karp は重複のない節について c_ij = 1（x_j ∈ C_i）、−1（¬x_j ∈ C_i）、0（それ以外）、d_i = 1 −（否定の数）と書いている。
ここでは SAT の入力に重複や x ∨ ¬x があってもよいように個数で数えている（重複がなければ Karp の式と同じ）。
各項が 0 か 1 なので、左辺 − 右辺 + 1 がちょうど「その節で真になるリテラルの数」になり、正しさはそのまま成り立つ。

## 解の対応

x_j = 1 ⇔ 変数 x_j が真。

## テスト

`reduction.test.ts`：性質ベーステストと、「左辺 − 右辺 + 1 ＝ 真のリテラルの数」の確認、Karp の係数の例。
