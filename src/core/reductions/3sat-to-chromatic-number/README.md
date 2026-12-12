# 3-SAT → 彩色数

## 出典

Karp 1972, *Reducibility Among Combinatorial Problems*, p. 99（SATISFIABILITY WITH AT MOST 3 LITERALS PER CLAUSE ∝ CHROMATIC NUMBER）。

## 構成

- 頂点：x_i、¬x_i、v_i（i = 1..n）と、節ごとの F_f（ID `x{i}`、`nx{i}`、`v{i}`、`D{f}`）。
- 辺：v_i–v_j（i ≠ j）、v_i–x_j と v_i–¬x_j（i ≠ j）、x_i–¬x_i、F_f–（節 f に含まれないリテラル）。
- k = n + 1。

## 論文との違い・補ったところ

- 論文には k = r + 1 と印刷されているが、r は論文では節の数を表す。証明が働くのは「変数の数 + 1」色なので n + 1 と読む（`reduction.test.ts` に r + 1 では足りない例がある）。
- 構成は n ≥ 4 を前提にする（節の頂点が必ず「偽の色」のリテラルと隣り合うため）。変数が少ないときは、使わない変数を足して n = 4 にする。
- 解の逆算：どの v_i も使っていない色を「偽」と読み、x_i がその色でなければ真。

## 大きさ

頂点 3n + m、辺 ≤ n + n(n−1)/2 + 2n(n−1) + 2nm。

## テスト

`reduction.test.ts`：性質ベーステスト（`describeReduction`）と手で作った境界例。
