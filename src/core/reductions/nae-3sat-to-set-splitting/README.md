# NAE-3SAT → 集合分割

## 出典

Garey & Johnson 1979, *Computers and Intractability*, [SP4] SET SPLITTING（NOT-ALL-EQUAL 3SAT から。Lovász 1973 による）。

## 構成

- 変数 x_i ごとに要素 x_i（ID `p{i}`）と ¬x_i（ID `n{i}`）。
- 集合 V_i = {x_i, ¬x_i}（ID `V{i}`）。割れる ⇔ x_i と ¬x_i が別の組。
- 節 j ごとに、そのリテラルの要素を集めた集合 C_j（ID `C{j}`。同じリテラルは1つにまとめる）。

組 A を「真のリテラル」と読むと、C_j が割れる ⇔ 節に真と偽のリテラルがある（NAE の条件）。

## 補ったところ

リテラルが1種類しかない節は要素1つの集合になり、決して割れない。NAE でも満たせないので答えは変わらない。

## 大きさ

要素 2n、集合 n + m。

## テスト

`reduction.test.ts`：性質ベーステスト（`describeReduction`）と手で作った例。
