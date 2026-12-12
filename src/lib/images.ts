/**
 * サイトで使う画像（ロゴ・タイトル・ファビコン・お問い合わせ用メールアドレス）は Git リポジトリに含めず、
 * 非公開の S3 に置いて CloudFront 経由で配信する。
 * 配信元のURL（例：https://dxxxxxxxxxxxxx.cloudfront.net）は環境変数 NEXT_PUBLIC_IMAGE_BASE_URL で渡す。
 * next.config.ts も同じ環境変数を見て、next/image で読み込めるのをその配信元の images/ 以下だけにしている。
 * アップロード元は gitignore 済みの assets/s3-images/images/（手順は docs/images-s3.md）。
 */
const IMAGE_BASE_URL = (process.env.NEXT_PUBLIC_IMAGE_BASE_URL ?? '').replace(/\/+$/, '');

export interface RemoteImage {
  src: string;
  width: number;
  height: number;
}

function remoteImage(path: string, width: number, height: number): RemoteImage {
  return { src: `${IMAGE_BASE_URL}/${path}`, width, height };
}

/** S3 上のキーは `images/<ファイル名>`。リモート画像は大きさを自動で読めないので、差し替えたら width / height も直す */
export const IMAGES = {
  logo: remoteImage('images/site-logo.png', 1024, 1024),
  title: {
    ja: { light: remoteImage('images/site-title.png', 2428, 432), dark: remoteImage('images/site-title-dark.png', 2428, 432) },
    en: { light: remoteImage('images/site-title-en.png', 2974, 432), dark: remoteImage('images/site-title-en-dark.png', 2974, 432) },
  },
  /**
   * お問い合わせ用メールアドレス（背景は透明）。本文と同じ Noto Sans JP・16px・本文の色で、3倍の解像度で書き出した。
   * 表示はこの 1/3（175×28）で、本文の1行の高さにそろう。ダークモード用は文字の色だけ違う
   */
  privacyContactEmail: {
    light: remoteImage('images/privacy-contact-email.png', 525, 84),
    dark: remoteImage('images/privacy-contact-email-dark.png', 525, 84),
  },
  icon: remoteImage('images/icon.png', 256, 256),
  appleIcon: remoteImage('images/apple-icon.png', 180, 180),
} as const;
