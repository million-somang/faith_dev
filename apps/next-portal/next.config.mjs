/** @type {import('next').NextConfig} */
const backendUrl = process.env.API_SERVER_URL || 'http://127.0.0.1:4200';

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ['@faithportal/alarm-core'],
  async headers() {
    const noindexHeader = [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }];
    const noStoreHeader = [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }];
    const alarmNoStoreSources = [
      '/app/alarm',
      '/app/alarm/',
      '/app/alarm/index.html',
      '/apps/alarm/popup',
    ];
    const bibleNoStoreSources = [
      '/app/bible',
      '/app/bible/',
      '/app/bible/index.html',
    ];
    const steelFrontNoStoreSources = [
      '/app/steel-front',
      '/app/steel-front/',
      '/app/steel-front/index.html',
    ];
    const noindexSources = [
      '/news',
      '/news/:path*',
      '/shopping',
      '/shopping/:path*',
      '/reward',
      '/reward/:path*',
      '/entertainment/travel',
      '/entertainment/travel/:path*',
      '/entertainment/novel',
      '/entertainment/novel/:path*',
      '/novel',
      '/novel/:path*',
      '/lounge',
      '/lounge/:path*',
      '/minihome',
      '/minihome/:path*',
      '/mypage',
      '/mypage/:path*',
      '/login',
      '/signup',
      '/finance',
      '/finance/stocks',
      '/finance/stock/:path*',
      '/finance/exchange',
      '/finance/banking',
      '/game/comboy',
      '/game/sfc',
      '/apps/alarm/popup',
    ];

    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
        ],
      },
      ...noindexSources.map((source) => ({
        source,
        headers: noindexHeader,
      })),
      ...alarmNoStoreSources.map((source) => ({
        source,
        headers: noStoreHeader,
      })),
      ...bibleNoStoreSources.map((source) => ({
        source,
        headers: noStoreHeader,
      })),
      ...steelFrontNoStoreSources.map((source) => ({
        source,
        headers: noStoreHeader,
      })),
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: '**',
      },
    ],
  },
  async rewrites() {
    return [
      {
        source: '/apps/alarm/popup',
        destination: `${backendUrl}/app/alarm/`,
      },
      {
        source: '/api/:path*',
        destination: `${backendUrl}/api/:path*`,
      },
      {
        source: '/uploads/:path*',
        destination: `${backendUrl}/uploads/:path*`,
      },
      {
        source: '/app/:path*',
        destination: `${backendUrl}/app/:path*`,
      },
      {
        source: '/onlinegame/:path*',
        destination: `${backendUrl}/onlinegame/:path*`,
      },
      {
        source: '/admin',
        destination: `${backendUrl}/admin`,
      },
      {
        source: '/admin/:path*',
        destination: `${backendUrl}/admin/:path*`,
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/travel',
        destination: '/entertainment/travel',
        permanent: true,
      },
      {
        source: '/saju',
        destination: '/entertainment/saju',
        permanent: true,
      },
      {
        source: '/utility',
        destination: '/lifestyle',
        permanent: true,
      },
      {
        source: '/novel',
        destination: '/entertainment/novel',
        permanent: true,
      },
      {
        source: '/game/tetris',
        destination: '/game/vera-pop',
        permanent: true,
      },
      {
        source: '/entertainment',
        destination: '/entertainment/saju',
        permanent: true,
      },
      {
        source: '/apps/calculator',
        destination: '/tools/calculator',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
