# NP完全問題の帰着可視化サイト

NP 完全問題どうしの多項式時間帰着（問題 A → 問題 B）を1つ選び、自分で作った A の入力が B に変換される様子を、ステップごとに可視化する Web サイトです。どの問題も、帰着をたどると SAT までさかのぼれます。

- トップページで帰着（問題のペア）を選ぶ。帰着ごとのページ `/reductions/<id>` で変換元の問題を作る
  - 論理式（SAT・3-SAT）：GUI または DIMACS 形式
  - グラフ：隣接行列のチェックボックス
  - 数の並び：数と目標値の入力
- 入力の上限は問題ごとに決め、変換後の図が読める大きさに収める（`src/lib/inputs.ts`）
- 変換元の要素と、作られたガジェットの対応をハイライトしながら1ステップずつ再生
- 変換先の問題の解から、変換元の解を逆算して両方で検証
- URL のハッシュで問題を共有（サーバーに保存しない）

## 必要なもの

- Node.js 22（`.nvmrc`）
- npm

## コマンド

```bash
npm install
npm run dev          # http://localhost:3000
npm run build
npm run lint
npm run typecheck
npm test             # Vitest（単体・性質ベーステスト）
npm run test:e2e     # Playwright（初回は npx playwright install chromium）
```

## 構成

| パス | 内容 |
| --- | --- |
| `src/core/` | 帰着エンジン（純粋関数のみ）。問題定義・帰着・帰着グラフ（SAT からのつながり） |
| `src/core/reductions/<from>-to-<to>/` | 各帰着の実装・性質ベーステスト・README |
| `src/workers/` | 帰着を Web Worker で実行 |
| `src/lib/inputs.ts` | 変換元として入力できる問題ごとの上限・例題・URL の書式 |
| `src/components/` | 入力エディタ（論理式・グラフ・数）、各問題の描画、ステップ再生 UI |
| `src/content/` | 解説ページなどの本文 |

## 環境変数

`.env.example` を参照。`NEXT_PUBLIC_` の値はブラウザに公開されるため、秘密情報は入れないでください。GA4・AdSense は環境変数を設定したときだけ読み込まれます。

`NEXT_PUBLIC_IMAGE_BASE_URL` は必須です。サイトの画像（ロゴ・タイトル・ファビコンなど）はリポジトリに含めず、S3 + CloudFront から配信しているため、その配信元の URL を指定します（例：`https://dxxxxxxxxxxxxx.cloudfront.net`。画像は `<URL>/images/` の下から読み込みます）。未設定だと `npm run dev` も `npm run build` もエラーで止まります。配信元がない場合は仮の URL を指定すれば起動できますが、画像は表示されません。

## ライセンス

[MIT License](LICENSE)
