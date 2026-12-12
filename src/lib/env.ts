/**
 * 公開してよい環境変数（NEXT_PUBLIC_*）だけをここで読む。秘密情報は置かない。
 * 値の形式を検証し、不正な値は無視する（スクリプトURLなどへの混入を防ぐ）。
 */
const gaId = process.env.NEXT_PUBLIC_GA_ID ?? '';
const adsClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT ?? '';
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? '';

export const GA_ID = /^G-[A-Z0-9]{4,16}$/.test(gaId) ? gaId : '';
export const ADSENSE_CLIENT = /^ca-pub-\d{10,20}$/.test(adsClient) ? adsClient : '';
export const ADS_ENABLED = process.env.NEXT_PUBLIC_ADS_ENABLED === 'true' && ADSENSE_CLIENT !== '';
/**
 * 広告の場所の確認用。広告を読み込まず、広告が入る場所に点線の枠を出す。
 * 開発サーバー（npm run dev）では既定で出す（NEXT_PUBLIC_ADS_PREVIEW=false で消せる）。本番では true のときだけ。
 */
const adsPreview = process.env.NEXT_PUBLIC_ADS_PREVIEW ?? '';
export const ADS_PREVIEW = !ADS_ENABLED && (adsPreview === 'true' || (process.env.NODE_ENV === 'development' && adsPreview !== 'false'));
export const SITE_URL = /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(siteUrl) ? siteUrl : '';
/** 同意バナーを出す必要があるか（GA か広告が有効なとき） */
export const TRACKING_ENABLED = GA_ID !== '' || ADS_ENABLED;
/** GitHub リポジトリ（このサイトについて・フッターにリンクを出す）。環境変数で別の URL に変えられる */
const repoUrl = process.env.NEXT_PUBLIC_REPO_URL || 'https://github.com/junyatsuta/np-complete-reduction-visualizer';
export const REPO_URL = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(repoUrl) ? repoUrl : '';
