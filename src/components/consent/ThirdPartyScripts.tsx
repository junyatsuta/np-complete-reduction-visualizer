import { ADS_ENABLED, ADSENSE_CLIENT, GA_ID, TRACKING_ENABLED } from '@/lib/env';

/**
 * EEA・英国・スイス。この地域の利用者には、AdSense の「プライバシーとメッセージ」（Google 認定の CMP）が
 * 同意のメッセージを出し、選んだ結果で同意モードを更新する。それまでは拒否として扱う。
 * それ以外の地域にはメッセージが出ないので、既定で同意済みとして扱う。
 */
const CONSENT_REGIONS = [
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL',
  'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS', 'LI', 'NO', 'GB', 'CH',
];

/**
 * 同意モード（Consent Mode v2）の既定値を先に設定してから、GA4 と AdSense を読み込む。
 * 同意のメッセージは AdSense のスクリプトが出す（AdSense の管理画面の「プライバシーとメッセージ」で設定する）。
 * 環境変数で有効にしたとき（本番）だけ出力する。値は env.ts で形式を検証済み。
 */
export function ThirdPartyScripts() {
  if (!TRACKING_ENABLED) return null;
  const denied = `{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',region:${JSON.stringify(CONSENT_REGIONS)},wait_for_update:500}`;
  const init = `
window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;
gtag('consent','default',${denied});
gtag('consent','default',{ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted',analytics_storage:'granted'});
gtag('js',new Date());
${GA_ID ? `gtag('config',${JSON.stringify(GA_ID)});` : ''}
`;
  return (
    <>
      <script id="consent-init" dangerouslySetInnerHTML={{ __html: init }} />
      {GA_ID && <script async src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} />}
      {ADS_ENABLED && (
        <script
          async
          src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`}
          crossOrigin="anonymous"
        />
      )}
    </>
  );
}
