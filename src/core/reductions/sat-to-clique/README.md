# SAT → クリーク

## 出典

Karp 1972, *Reducibility Among Combinatorial Problems*（SATISFIABILITY ∝ CLIQUE）。
Sipser Theorem 7.32 は同じ構成を 3SAT に対して示している。

## 構成（Karp の元の形）

- 頂点：節 C_i の中のリテラル σ ごとに ⟨σ, i⟩。
- 辺：⟨σ, i⟩ と ⟨δ, j⟩ を、i ≠ j かつ σ ≠ ¬δ のとき結ぶ。
- k = 節の数。

構成は 3-SAT → クリーク（`../3sat-to-clique`）と同じで、`reduce`・`liftCertificate`・`pushCertificate` をそのまま使う。
節の長さは問わない。同じ節に同じリテラルが重なっていれば、別々の頂点になる（どちらを選んでもよい）。

## 図

節ごとに、リテラルの頂点を多角形に並べ、節を円周上に置く（4リテラル以上の節は多角形を大きくし、円も広げる）。

## 大きさ

頂点 L（リテラルの数）、辺 ≤ L²/2。入力の上限（変数6・節8・節の長さ6）で頂点 ≤ 48。

## テスト

`reduction.test.ts`：性質ベーステストと、長い節・重複したリテラルの例。
