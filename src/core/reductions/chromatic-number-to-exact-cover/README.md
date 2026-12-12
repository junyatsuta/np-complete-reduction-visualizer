# 彩色数 → 完全被覆

## 出典

Karp 1972, *Reducibility Among Combinatorial Problems*, p. 99（CHROMATIC NUMBER ∝ EXACT COVER）。

## 構成

- 要素：頂点 u（`n:u`）、辺 e（`e:i`）、辺 e の端点 u と色 f の印（`s:u:i:f`）。
- 集合：「u を色 f で塗る」＝ {u} ∪ {(u, e, f) : e は u に接する}（`c:u:f`）。「辺 e を補う」＝ {e, (u, e, f1), (v, e, f2)}、f1 ≠ f2（`d:i:f1:f2`）。
- 頂点ごとに1色を選び、辺ごとに残った印を補う。両端が同じ色だと同じ色の印が2回要り、補えない。

## 図

要素と集合の名前は `labels` で「u←2」（頂点 u を色 2 で塗る）、「⟨u,e1,2⟩」（辺 e1 の端点 u の色 2 の印）のように付ける。

## 大きさ

要素 n + m + 2mk、集合 nk + mk(k−1)。入力は頂点5・辺6・k ≤ 3 まで（要素 ≤ 47、集合 ≤ 51）。

## テスト

`reduction.test.ts`：性質ベーステスト（`describeReduction`）と手で作った境界例。
