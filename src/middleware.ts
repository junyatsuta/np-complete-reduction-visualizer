import { NextResponse, type NextRequest } from 'next/server';

/**
 * 言語の振り分け。ページは app/[lang]/ の下にある。
 * - /en/...：英語のページをそのまま返す
 * - /ja/...：接頭辞なしの URL へ転送する（同じページが2つの URL で見えないように）
 * - それ以外：日本語のページ（/ja/...）を内部で返す（URL は変えない）
 */
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === '/en' || pathname.startsWith('/en/')) return NextResponse.next();
  if (pathname === '/ja' || pathname.startsWith('/ja/')) {
    const url = req.nextUrl.clone();
    url.pathname = pathname.slice(3) || '/';
    return NextResponse.redirect(url, 308);
  }
  const url = req.nextUrl.clone();
  url.pathname = `/ja${pathname === '/' ? '' : pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Next.js の内部ファイル、API、拡張子のあるファイル（icon.png・robots.txt・sitemap.xml・ads.txt など）は通さない
  matcher: ['/((?!_next/|api/|.*\\.[a-zA-Z0-9]+$).*)'],
};
