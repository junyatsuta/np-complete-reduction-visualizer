# SAT → 回路SAT

## 出典

- Arora, Barak, *Computational Complexity: A Modern Approach*（公開草稿 2007-01-08 版）§6.7、Definition 6.30 の直後：
  「CKT-SAT … is also clearly NP-hard as every CNF formula is in particular a Boolean circuit.」
  出版版（2009）では節・定義の番号が違うことがある。草稿の AND・OR は入力2本だが、本数を問わない形にしても大きさは多項式のまま。
- Pitassi, CS 2401 Lecture #2（トロント大学, 2015）p. 4：SAT は回路SAT の特別な場合で、回路は
  「上に入力の本数を問わない AND、その下に入力の本数を問わない OR、その下にリテラル」。この実装と同じ形。
- CLRS (3rd ed., 2009), §34.3：CIRCUIT-SAT の定義（教科書は逆向きの 回路SAT → SAT を示す）。

## 構成

n 変数・m 節の CNF 論理式から：

1. 変数 x_i を回路の入力 x_i にする。
2. 否定で現れる変数ごとに NOT ゲートを1つ（同じ否定は共有）。
3. 節 C_j ごとに OR ゲート。入力はリテラルの線（正なら x_i、負なら NOT の出力）。同じリテラルが重なっても入力は1本。
4. すべての OR を AND ゲート φ に入れ、φ を回路の出力にする。

ゲートは並び順に評価する（ゲートの入力は、それより前のゲートか回路の入力だけ）。

## 大きさ

入力 n、ゲート ≤ n + m + 1、配線 ≤ L + n + m（L はリテラルの数）。

## 解の対応

入力の割当て ＝ 変数の割当て（そのまま）。

## テスト

`reduction.test.ts`：性質ベーステストと、「どの割当てでも回路の出力が論理式の値と一致する」こと、NOT の共有。
