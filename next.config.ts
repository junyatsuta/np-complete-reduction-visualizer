import type { NextConfig } from 'next';

/**
 * サイトの画像は S3 + CloudFront から配信する（src/lib/images.ts）。
 * 配信元のURLがないと画像がすべて壊れるので、未設定ならビルド・起動の時点で止める。
 */
const imageBaseUrl = process.env.NEXT_PUBLIC_IMAGE_BASE_URL;
if (!imageBaseUrl) {
  throw new Error(
    '環境変数 NEXT_PUBLIC_IMAGE_BASE_URL が未設定です。画像配信用 CloudFront のURL（例：https://dxxxxxxxxxxxxx.cloudfront.net）を .env.local または Amplify の環境変数に設定してください（docs/images-s3.md）。',
  );
}
const imageOrigin = new URL(imageBaseUrl);

/**
 * セキュリティヘッダー。
 * CSP は AdSense・GA のドメインを許可する必要があり複雑なので、まず Report-Only で様子を見る
 * （deploy-aws スキル）。問題がなければ Content-Security-Policy に切り替える。
 */
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://pagead2.googlesyndication.com https://*.googlesyndication.com https://*.google.com https://*.gstatic.com https://*.adtrafficquality.google",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://*.googlesyndication.com https://*.google.com https://*.adtrafficquality.google",
  "frame-src https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://*.adtrafficquality.google",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy-Report-Only', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  images: {
    // next/image で読み込んでよいリモート画像を、画像配信用 CloudFront の images/ 以下だけに絞る
    remotePatterns: [
      {
        protocol: imageOrigin.protocol === 'http:' ? 'http' : 'https',
        hostname: imageOrigin.hostname,
        port: imageOrigin.port,
        pathname: `${imageOrigin.pathname.replace(/\/+$/, '')}/images/**`,
        search: '',
      },
    ],
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
