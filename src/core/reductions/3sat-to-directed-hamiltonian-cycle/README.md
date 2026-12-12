# 3-SAT → 有向ハミルトン閉路

## 構成

1. 変数ごとにダイヤモンド：上 dᵢ、下 dᵢ₊₁、その間に 3m+1 頂点の列（隣どうし往復）。
2. dₙ₊₁ → d₁ で閉路にする（Sipser の HAMPATH 版の始点・終点を結んだもの）。
3. 節 j は列の位置 3(j−1)+1, 3(j−1)+2 を使い、xᵢ なら a→cⱼ→b、¬xᵢ なら b→cⱼ→a。

## 大きさ

頂点 n(3m+2) + m + 1、辺 O(nm)

## 出典

Sipser 3rd ed. Theorem 7.46 / Karp 1972

（ページ・定理番号は `index.ts` の `references` を参照。原典で再確認すること）

## メモ

liftCertificate は dᵢ の次が列の左端か右端かで真偽を読む。t → s の辺は layoutHint.bends で左側を迂回させて描く。

## テスト

`reduction.test.ts`：同値性・解の逆算・順方向の解・決定性・トレースの整合性・レイアウト・大きさの上限（`src/core/testing/reduction-harness.ts`）。
