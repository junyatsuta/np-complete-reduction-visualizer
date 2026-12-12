# 3分割 → テトリス（オフライン版）

## 出典

Breukelaar, Demaine, Hohenberger, Hoogeboom, Kosters, Liben-Nowell, "Tetris is Hard, Even to Approximate",
IJCGA 14(1–2), 2004。実装は arXiv 版（cs/0210020、Demaine–Hohenberger–Liben-Nowell）の §2–5 と Figure 1–5 で確認した。

## 規則（`src/core/problems/tetris/engine.ts`）

論文 §2 のとおり。駒の形と中心は Figure 1・2。回転は「中心を固定して回す」（instantaneous rotation）。
論文の駒の名前：Sq = O、LG = J、RG = L、LS = Z、RS = S。

## 構成（§3）

1. 条件をそろえる：T が偶数で、合計が T でない（空でない）部分集合の合計が T から 3s 以上離れていなければ、
   すべての数と T を 4s 倍する（論文の写像。解の有無は変わらない）。
2. 盤面：下 6T + 22 行が遊ぶ部分、その上に駒を動かす空き行 3s + 4 行（論文の 3s + O(1)。O(1) は回転で見る範囲）。
   列は 6s + 3。バケツ（6列）を s 個と、錠（3列）。
3. 駒：数ごとに ⟨I, LG, Sq⟩、⟨LG, LS, LG, LG, Sq⟩ × a、⟨Sq, Sq⟩。最後に I × s、RG、I × (3T/2 + 5)。
4. 6T + 22 行をすべて消せるか。

## 意図した置き方（§4、Figure 4・5。`construct.ts` の `intendedPlacements`）

目標のマスを決め、実際に動きをたどって届く置き方を探して置く（`isLegalPlacement`）。

## テストについて

- 盤面の空きマスと駒のマスの数が等しいこと（Fact 5.1・5.2）、条件をそろえたあとの性質、
  意図した置き方で全行が消えることを確かめる。
- テトリスの総当たり（`solveTetris`）は、バケツ1つ（s = 1）の盤面でしか現実的な時間で終わらない。
  s = 1 の 3分割はいつも解があるため、性質ベーステストの「同値性」は解がある側しか確かめられない。
  解がないとき全行を消せないこと（論文 §5 の健全性）は、論文の証明に頼っている。
