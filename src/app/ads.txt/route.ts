import { ADSENSE_CLIENT } from '@/lib/env';

/** AdSense 用の ads.txt。パブリッシャーIDは環境変数から作る */
export function GET() {
  if (!ADSENSE_CLIENT) return new Response('Not found', { status: 404 });
  const pub = ADSENSE_CLIENT.replace(/^ca-/, '');
  return new Response(`google.com, ${pub}, DIRECT, f08c47fec0942fa0\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' },
  });
}
