# ラテン方陣補完 → 数独

## 構成（Yato–Seta 2003, §3.2。0 始まりで記す）

位数 n の部分ラテン方陣 L から、一辺 n² の数独 S を作る。

1. 下地：S(i, j) = (j + (i mod n)·n + ⌊i/n⌋) mod n² + 1。数独として正しい盤面になる。
2. 埋め込み先 B = { (i, j) : i < n, j mod n = 0 }（一番上の帯で、各ブロックの左端の列）。
3. B 以外のマスには下地の数字を書く。
4. L(i, k) = s が書かれていれば、S(i, n·k) = n·(s − 1) + 1。L の空きマスは S でも空き。

## なぜ正しいか

- B のマスと同じ行・列にある B 以外のマスには、「n で割って 1 余る数」（1, n+1, …）が入っていない。
  一番上の帯の B 以外のマスは j mod n ≠ 0 なので、値 − 1 ≡ j ≢ 0 (mod n)。
  B の列（j = n·k）の下の帯のマスは、値 − 1 ≡ ⌊i/n⌋ ≢ 0 (mod n)。
- よって B の空きマスに入れられるのは {1, n+1, …, (n−1)n+1} だけ。
- B の行 i（数独の行 i の B 部分）と列 k（数独の列 n·k の B 部分）の制約が、L の行・列の制約と一致する。
  ブロックの制約は、B 部分ではブロックの中の1列なので、列の制約と同じ。
- 解は1対1に対応する（解の個数を保つ）。

## 大きさ

位数 n → n⁴ マス。空きマスの数は L と同じ。

## 出典

- T. Yato, T. Seta, Complexity and Completeness of Finding Another Solution and Its Application to Puzzles,
  IEICE Trans. Fundamentals E86-A(5), 2003, pp. 1052–1060（§3.2）。
- 式の 1 始まりでの書き直しは E. S. Hoexum の学士論文（University of Groningen, 2020）§3.3 も参照。
- ラテン方陣補完の NP 完全性：C. J. Colbourn, The complexity of completing partial Latin squares,
  Discrete Applied Mathematics 8 (1984), pp. 25–30。

## SAT からのつながり

3-SAT → 三部グラフの三角形分割（Holyer 1981、Colbourn 1984 Thm 2.1）→ ラテン方陣補完（Colbourn 1984 §3）。
それぞれ別の帰着として選べる（`3sat-to-tripartite-triangle-partition`、`tripartite-triangle-partition-to-latin-square-completion`）。

## テスト

`reduction.test.ts`：同値性・解の逆算・順方向の解・決定性・トレースの整合性・大きさの上限（`src/core/testing/reduction-harness.ts`）。
