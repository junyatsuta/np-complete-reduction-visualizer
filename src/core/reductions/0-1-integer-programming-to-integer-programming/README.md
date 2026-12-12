# 0-1整数計画 → 整数計画

## 出典

- Garey & Johnson, [MP1] INTEGER PROGRAMMING。
- Karp 1972 p. 97（0-1 INTEGER PROGRAMMING）。
- Papadimitriou, "On the complexity of integer programming", J. ACM 28 (1981)（整数計画が NP に属すること）。

## 構成

各変数 x_j に x_j ≥ 0 と −x_j ≥ −1 を足す。これで整数解は 0 か 1 に限られ、元の問題と同じになる。

## 表し方

どちらの問題も「Ax ≥ b を満たす整数ベクトル x があるか」の決定問題（目的関数なし）。

## 逆算・送り

解はそのまま。

## 大きさ

制約 + 2n。入力は変数6個・制約6本・係数と右辺の絶対値99まで。

## テスト

`reduction.test.ts`：性質ベーステスト（`describeReduction`）と境界例。
