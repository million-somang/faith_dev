import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  LOCALE_COOKIE_NAME,
  getLocaleFromPathname,
  isCrawlerUserAgent,
  isSupportedLocale,
  localizePath,
  resolveLocaleFromGeoAndAcceptLanguage,
} from '@/i18n/config';
import { isGlobalCleanPath } from '@/i18n/contentRegistry';

/**
 * 1) /news 차단 (404 + noindex)
 * 2) 유효하지 않은 Next-Action POST 차단 (400)
 * 3) 첫 방문 일반 유저(검색/애드센스 봇 절대 제외)에 대해 GeoIP(X-Geo-Country) -> Accept-Language 폴백으로
 *    KR -> / 유지, JP -> /ja, 기타 국가 -> /en 자동 307 분기 (수동 전환 쿠키 vera_locale 최우선)
 */
export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (
    pathname === '/api' ||
    pathname === '/app' ||
    pathname === '/onlinegame' ||
    pathname === '/uploads' ||
    pathname === '/admin'
  ) {
    return NextResponse.next();
  }

  if (pathname === '/news' || pathname.startsWith('/news/')) {
    return new NextResponse('Not Found', {
      status: 404,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'x-robots-tag': 'noindex, nofollow',
        'cache-control': 'no-store',
      },
    });
  }

  if (pathname === '/reward' || pathname.startsWith('/reward/')) {
    return new NextResponse('Not Found', {
      status: 404,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'x-robots-tag': 'noindex, nofollow',
        'cache-control': 'no-store',
      },
    });
  }

  const nextAction = request.headers.get('next-action');
  if (nextAction) {
    return new NextResponse(
      JSON.stringify({
        success: false,
        error: 'Invalid or stale Server Action request.',
      }),
      {
        status: 400,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'no-store',
        },
      }
    );
  }

  const currentLocale = getLocaleFromPathname(pathname);
  if (currentLocale === 'en' || currentLocale === 'ja') {
    const res = NextResponse.next();
    res.headers.set('Content-Language', currentLocale);
    return res;
  }

  // Only consider automatic locale redirect on GET/HEAD public global routes
  if (
    (request.method === 'GET' || request.method === 'HEAD') &&
    isGlobalCleanPath(pathname)
  ) {
    const userAgent = request.headers.get('user-agent') || '';
    if (isCrawlerUserAgent(userAgent)) {
      const res = NextResponse.next();
      res.headers.set('Content-Language', 'ko');
      return res;
    }

    const cookieLocale = request.cookies.get(LOCALE_COOKIE_NAME)?.value;
    if (isSupportedLocale(cookieLocale)) {
      const res = NextResponse.next();
      res.headers.set('Content-Language', 'ko');
      return res;
    }

    const country =
      request.headers.get('x-geo-country') ||
      request.headers.get('cf-ipcountry');
    const acceptLang = request.headers.get('accept-language');
    const detected = resolveLocaleFromGeoAndAcceptLanguage(country, acceptLang);

    if (detected === 'en' || detected === 'ja') {
      const targetUrl = new URL(`${localizePath(pathname, detected)}${search}`, request.url);
      const res = NextResponse.redirect(targetUrl, 307);
      res.headers.set('Vary', 'Accept-Language, Cookie, X-Geo-Country');
      res.headers.set('Cache-Control', 'private, no-store');
      return res;
    }
  }

  const res = NextResponse.next();
  res.headers.set('Content-Language', 'ko');
  return res;
}

export const config = {
  matcher: [
    /*
     * 정적 에셋(_next/static, _next/image, favicon.ico, uploads 등) 및 백엔드 프록시(/api, /app 등) 제외
     */
    '/((?!api/|app/|onlinegame/|uploads/|admin/|_next/static|_next/image|favicon.ico|ads.txt|robots.txt|sitemap.xml|sitemaps|rss.xml|rss-travel.xml|llms.txt|llms-full.txt|indexnow-key.txt|manifest.json|logo-192.png|logo-512.png|og-default.png|images/).*)',
  ],
};
