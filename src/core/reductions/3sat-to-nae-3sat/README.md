# 3-SAT → NAE-3SAT

## 出典

- Garey & Johnson 1979, [LO3] NOT-ALL-EQUAL 3SAT。
- Schaefer 1978, *The Complexity of Satisfiability Problems*。

## 構成

- すべての節に新しい変数 z を足す。NAE の解は全部反転しても解なので、z = 偽 とおける。
- 3リテラルの節 (a, b, c) は、新しい変数 w を使って (a, b, w) と (¬w, c, z) に分ける。
- 逆算：z が真なら全部反転してから元の変数を読む。送る向き：w = ¬(a ∨ b)。

## 論文との違い・補ったところ

- 長さ1・2の節には z を足すだけでよい（長さ 2・3 になる）。

## 大きさ

変数 n + 1 + m、節 ≤ 2m。入力は 3-SAT の上限（変数6個・節8個）。

## テスト

`reduction.test.ts`：性質ベーステスト（`describeReduction`）と手で作った境界例。
