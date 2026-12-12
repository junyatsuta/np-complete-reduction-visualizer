# 分割 → マルチプロセッサスケジューリング

## 出典

Garey & Johnson 1979, [SS8] MULTIPROCESSOR SCHEDULING（PARTITION から）。

## 構成

- 共通の部品 `../partition-bins.ts` を使う。
- 長さ |a_i| のジョブを作り（0 は除く）、締め切り = 合計 / 2、機械 2 台。
- 逆算は 分割 → ビンパッキング と同じ。

## 論文との違い・補ったところ

- 負の数と0の扱いを補った（構成は同じ）。

## 大きさ

数の個数は同じか減る。入力は数8個まで。

## テスト

`reduction.test.ts`：性質ベーステスト（`describeReduction`）と手で作った境界例。
