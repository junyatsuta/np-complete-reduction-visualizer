# X3C → 三角形への分割

## 出典

Garey & Johnson 1979, *Computers and Intractability*, §3.2.2（局所置換の例）、[GT11] PARTITION INTO TRIANGLES（X3C から）。
本の図と頂点の番号の付け方は確かめていない（部品の働きはテストで確かめた）。

## 構成

- X3C の要素をそのまま頂点にする（要素どうしは結ばない）。
- 集合 C_j = {x, y, z} ごとに新しい頂点 a1 … a9（ID `{集合ID}:a{k}`）と 18 本の辺：
  x–a1, x–a2, a1–a2, a1–a3, a2–a3（y は a4 a5 a6、z は a7 a8 a9 で同じ形）と、真ん中の三角形 a3–a6–a9。
- 部品の分け方は2通りだけ：
  - 選ぶ：{x,a1,a2} {y,a4,a5} {z,a7,a8} {a3,a6,a9}
  - 選ばない：{a1,a2,a3} {a4,a5,a6} {a7,a8,a9}

## 図

要素を上の行に並べ、部品を下の行に左から並べる。部品は枠（グループ）で囲む。

## 大きさ

頂点 3q + 9|C|、辺 18|C|。入力は要素6・集合5まで（`INPUT_SPECS` の x3c）。
SAT からつなぐと X3C の集合が数千個になるので、`src/core/chain.test.ts` のチェーン全体のテストからは外している。

## テスト

`reduction.test.ts`：性質ベーステスト（`describeReduction`、`arbX3c`）と手で作った例。
