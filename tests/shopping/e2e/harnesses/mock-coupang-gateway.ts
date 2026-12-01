import http from 'node:http';
import type net from 'node:net';
import type {
  CapturedCoupangRequest,
  GatewayMode,
  MockCoupangFixtures,
  MockCoupangGatewayLike,
  MockCoupangRawProduct,
} from '../types.js';

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildSvgImage(label: string, accent: string): string {
  const safeLabel = label.replace(/[<>&"']/g, '');
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">',
    `<rect width="320" height="320" fill="${accent}"/>`,
    '<rect x="20" y="20" width="280" height="280" rx="24" fill="#ffffff" fill-opacity="0.92"/>',
    `<text x="160" y="165" font-family="sans-serif" font-size="22" font-weight="bold" text-anchor="middle" fill="#1e293b">${safeLabel}</text>`,
    '</svg>',
  ].join('');
}

function buildDefaultFixtures(baseUrl: string): MockCoupangFixtures {
  const img = (slug: string) => `${baseUrl}/mock-images/${slug}.svg`;
  const url = (id: number) =>
    `https://www.coupang.com/vp/products/${id}?itemId=${id}01&vendorItemId=${id}02`;

  const searchProducts: MockCoupangRawProduct[] = [
    {
      productId: 9001001,
      productName: '초고속 Qi2 맥세이프 무선충전기 스탠드',
      productPrice: 34900,
      originalPrice: 49900,
      discountRate: 30,
      productImage: img('charger-9001001'),
      productUrl: url(9001001),
      categoryName: '가전디지털',
      isRocket: true,
      isFreeShipping: true,
      rating: 4.8,
      reviewCount: 1420,
    },
    {
      productId: 9001002,
      productName: '저소음 적축 기계식 키보드 유무선 87키',
      productPrice: 59000,
      originalPrice: 79000,
      discountRate: 25,
      productImage: img('keyboard-9001002'),
      productUrl: url(9001002),
      categoryName: '가전디지털',
      isRocket: true,
      isFreeShipping: true,
      rating: 4.9,
      reviewCount: 830,
    },
    {
      productId: 9001003,
      productName: '블루투스 인체공학 버티컬 무선 마우스',
      productPrice: 24500,
      originalPrice: 35000,
      discountRate: 30,
      productImage: img('mouse-9001003'),
      productUrl: url(9001003),
      categoryName: '가전디지털',
      isRocket: false,
      isFreeShipping: true,
      rating: 4.5,
      reviewCount: 410,
    },
    {
      productId: 9001004,
      productName: '올스텐 바스켓 대용량 에어프라이어 6L',
      productPrice: 89000,
      originalPrice: 129000,
      discountRate: 31,
      productImage: img('airfryer-9001004'),
      productUrl: url(9001004),
      categoryName: '주방용품',
      isRocket: true,
      isFreeShipping: true,
      rating: 4.7,
      reviewCount: 2150,
    },
    {
      productId: 9001005,
      productName: '호텔식 고밀도 순면 수건 10매 세트',
      productPrice: 29800,
      originalPrice: 39800,
      discountRate: 25,
      productImage: img('towel-9001005'),
      productUrl: url(9001005),
      categoryName: '생활용품',
      isRocket: true,
      isFreeShipping: true,
      rating: 4.8,
      reviewCount: 950,
    },
    {
      productId: 9001006,
      productName: '프리미엄 원두 드립백 커피 30개입',
      productPrice: 18900,
      originalPrice: 24000,
      discountRate: 21,
      productImage: img('coffee-9001006'),
      productUrl: url(9001006),
      categoryName: '식품',
      isRocket: false,
      isFreeShipping: false,
      rating: 4.6,
      reviewCount: 320,
    },
    {
      productId: 9001007,
      productName: '유선형 경량 노트북 거치대 알루미늄',
      productPrice: 19900,
      originalPrice: 28000,
      discountRate: 29,
      productImage: img('stand-9001007'),
      productUrl: url(9001007),
      categoryName: '가전디지털',
      isRocket: true,
      isFreeShipping: true,
      rating: 4.7,
      reviewCount: 680,
    },
    {
      productId: 9001008,
      productName: '휴대용 PD 100W GaN 멀티 고속 무선충전기',
      productPrice: 44900,
      originalPrice: 59000,
      discountRate: 24,
      productImage: img('gan-9001008'),
      productUrl: url(9001008),
      categoryName: '가전디지털',
      isRocket: true,
      isFreeShipping: true,
      rating: 4.9,
      reviewCount: 510,
    },
  ];

  const goldboxProducts: MockCoupangRawProduct[] = [
    {
      productId: 9002001,
      productName: '[골드박스] 4K QHD 게이밍 모니터 27인치 IPS',
      productPrice: 219000,
      originalPrice: 349000,
      discountRate: 37,
      productImage: img('goldbox-9002001'),
      productUrl: url(9002001),
      categoryName: '골드박스 특가',
      isRocket: true,
      isFreeShipping: true,
      rating: 4.9,
      reviewCount: 1890,
    },
    {
      productId: 9002002,
      productName: '[골드박스] 멀티 비타민 미네랄 180정 대용량',
      productPrice: 19900,
      originalPrice: 39800,
      discountRate: 50,
      productImage: img('goldbox-9002002'),
      productUrl: url(9002002),
      categoryName: '골드박스 특가',
      isRocket: true,
      isFreeShipping: true,
      rating: 4.8,
      reviewCount: 3410,
    },
    {
      productId: 9002003,
      productName: '[골드박스] 무선 핸디 미니 청소기 BLDC',
      productPrice: 42900,
      originalPrice: 69000,
      discountRate: 38,
      productImage: img('goldbox-9002003'),
      productUrl: url(9002003),
      categoryName: '골드박스 특가',
      isRocket: true,
      isFreeShipping: true,
      rating: 4.7,
      reviewCount: 770,
    },
  ];

  const bestProducts: MockCoupangRawProduct[] = searchProducts.slice(0, 6).map((item, idx) => ({
    ...item,
    productId: 9003001 + idx,
    productUrl: url(9003001 + idx),
  }));

  return {
    searchProducts,
    goldboxProducts,
    bestProducts,
  };
}

export class MockCoupangGateway implements MockCoupangGatewayLike {
  public port = 0;
  public baseUrl = '';

  private server: http.Server | null = null;
  private mode: GatewayMode = 'healthy';
  private delayMs = 0;
  private fixtures: MockCoupangFixtures | null = null;
  private customFixtures: Partial<MockCoupangFixtures> = {};
  private readonly capturedRequests: CapturedCoupangRequest[] = [];
  private readonly openSockets = new Set<net.Socket>();

  public async start(): Promise<void> {
    if (this.server) return;

    const server = http.createServer((req, res) => {
      void this.handleRequest(req, res);
    });

    server.on('connection', (socket) => {
      this.openSockets.add(socket);
      socket.once('close', () => {
        this.openSockets.delete(socket);
      });
    });

    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', () => {
        server.off('error', reject);
        resolve();
      });
    });

    const addr = server.address();
    if (!addr || typeof addr === 'string') {
      server.close();
      throw new Error('Failed to bind MockCoupangGateway ephemeral port');
    }

    this.server = server;
    this.port = addr.port;
    this.baseUrl = `http://127.0.0.1:${this.port}`;
    this.rebuildFixtures();
  }

  private rebuildFixtures(): void {
    const base = buildDefaultFixtures(this.baseUrl);
    this.fixtures = {
      searchProducts: this.customFixtures.searchProducts ?? base.searchProducts,
      goldboxProducts: this.customFixtures.goldboxProducts ?? base.goldboxProducts,
      bestProducts: this.customFixtures.bestProducts ?? base.bestProducts,
      bestProductsByCategory: this.customFixtures.bestProductsByCategory,
    };
  }

  public setMode(mode: GatewayMode): void {
    this.mode = mode;
  }

  public getMode(): GatewayMode {
    return this.mode;
  }

  public setDelayMs(ms: number): void {
    this.delayMs = Math.max(0, ms);
  }

  public setFixtures(fixtures: Partial<MockCoupangFixtures>): void {
    this.customFixtures = { ...this.customFixtures, ...fixtures };
    if (this.baseUrl) {
      this.rebuildFixtures();
    }
  }

  public reset(): void {
    this.mode = 'healthy';
    this.delayMs = 0;
    this.customFixtures = {};
    this.capturedRequests.length = 0;
    if (this.baseUrl) {
      this.rebuildFixtures();
    }
  }

  public clearCapturedRequests(): void {
    this.capturedRequests.length = 0;
  }

  public getCapturedRequests(): CapturedCoupangRequest[] {
    return [...this.capturedRequests];
  }

  public async stop(): Promise<void> {
    const srv = this.server;
    this.server = null;
    if (!srv) return;

    for (const socket of this.openSockets) {
      try {
        socket.destroy();
      } catch {
        // Ignore
      }
    }
    this.openSockets.clear();
    srv.closeAllConnections?.();

    await new Promise<void>((resolve) => {
      srv.close(() => resolve());
    });
  }

  private async readBody(req: http.IncomingMessage): Promise<unknown> {
    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
    }
    const raw = Buffer.concat(chunks).toString('utf8');
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  }

  private async handleRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    const reqUrl = new URL(req.url ?? '/', this.baseUrl || 'http://127.0.0.1');
    const pathname = reqUrl.pathname;

    if (pathname.startsWith('/mock-images/')) {
      const slug = pathSlug(pathname);
      const colors = ['#e0f2fe', '#fef3c7', '#dcfce7', '#fce7f3', '#ede9fe'];
      const accent = colors[slug.length % colors.length] ?? '#e0f2fe';
      const svg = buildSvgImage(slug.slice(0, 18), accent);
      res.writeHead(200, {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(svg);
      return;
    }

    const query: Record<string, string> = {};
    for (const [k, v] of reqUrl.searchParams.entries()) {
      query[k] = v;
    }
    const body = req.method === 'POST' || req.method === 'PUT' ? await this.readBody(req) : null;

    this.capturedRequests.push({
      method: req.method ?? 'GET',
      path: pathname,
      query,
      rawQuery: reqUrl.search.startsWith('?') ? reqUrl.search.slice(1) : '',
      authorization:
        typeof req.headers.authorization === 'string' ? req.headers.authorization : null,
      body,
      timestamp: Date.now(),
    });

    if (this.delayMs > 0) {
      await sleepMs(this.delayMs);
      if (res.destroyed || !this.server) return;
    }

    if (this.mode === 'timeout') {
      // Intentionally hold socket open until client aborts or stop() destroys sockets
      return;
    }

    if (this.mode === 'error_502') {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ message: 'Simulated Coupang Gateway 502 Bad Gateway' }));
      return;
    }

    if (this.mode === 'rate_limit_429') {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ rCode: '429', rMessage: 'Simulated Coupang Rate Limit Exceeded' }));
      return;
    }

    if (this.mode === 'malformed_json') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{ "rCode": "0", "data": [ invalid-json ');
      return;
    }

    if (this.mode === 'business_error') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          rCode: '-1',
          rMessage: 'Simulated Coupang Business Error',
          data: null,
        })
      );
      return;
    }

    if (this.mode === 'null_data') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      if (pathname === '/v2/providers/affiliate_open_api/apis/openapi/v1/products/search') {
        res.end(JSON.stringify({ rCode: '0', rMessage: '', data: { productData: null } }));
      } else {
        res.end(JSON.stringify({ rCode: '0', rMessage: '', data: null }));
      }
      return;
    }

    const fixtures = this.fixtures ?? buildDefaultFixtures(this.baseUrl);
    const isEmptyMode = this.mode === 'empty';

    // Route 1: Search
    if (pathname === '/v2/providers/affiliate_open_api/apis/openapi/v1/products/search') {
      const keyword = (query.keyword ?? '').trim().toLowerCase();
      const limit = Math.min(Math.max(1, Number(query.limit ?? 20) || 20), 100);
      let items = isEmptyMode ? [] : fixtures.searchProducts;
      if (!isEmptyMode && keyword) {
        items = fixtures.searchProducts.filter(
          (item) =>
            item.productName.toLowerCase().includes(keyword) ||
            (item.categoryName ?? '').toLowerCase().includes(keyword)
        );
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          rCode: '0',
          rMessage: '',
          data: {
            productData: items.slice(0, limit),
          },
        })
      );
      return;
    }

    // Route 2: Goldbox
    if (pathname === '/v2/providers/affiliate_open_api/apis/openapi/v1/products/goldbox') {
      const items = isEmptyMode ? [] : fixtures.goldboxProducts;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          rCode: '0',
          rMessage: '',
          data: items,
        })
      );
      return;
    }

    // Route 3: Best Categories
    const bestPrefix = '/v2/providers/affiliate_open_api/apis/openapi/v1/products/bestcategories/';
    if (pathname.startsWith(bestPrefix)) {
      const catId = Number(pathname.slice(bestPrefix.length)) || 0;
      const limit = Math.min(Math.max(1, Number(query.limit ?? 20) || 20), 100);
      const catList = fixtures.bestProductsByCategory?.[catId] ?? fixtures.bestProducts;
      const items = isEmptyMode ? [] : catList.slice(0, limit);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          rCode: '0',
          rMessage: '',
          data: items,
        })
      );
      return;
    }

    // Route 4: Deeplink
    if (pathname === '/v2/providers/affiliate_open_api/apis/openapi/v1/deeplink') {
      const payload = (body && typeof body === 'object' ? body : {}) as {
        coupangUrls?: unknown;
        subId?: unknown;
      };
      const urls = Array.isArray(payload.coupangUrls)
        ? payload.coupangUrls.filter((u): u is string => typeof u === 'string')
        : [];
      const subId = typeof payload.subId === 'string' ? payload.subId : '';
      const mapped = isEmptyMode
        ? []
        : urls.map((originalUrl, idx) => ({
            originalUrl,
            shortenUrl: `https://link.coupang.com/re/AFFSDP?lptag=AF_E2E_${idx + 1}${subId ? `&subid=${encodeURIComponent(subId)}` : ''}`,
            landingUrl: `${originalUrl}${originalUrl.includes('?') ? '&' : '?'}traceId=e2e_${idx + 1}${subId ? `&subId=${encodeURIComponent(subId)}` : ''}`,
          }));

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          rCode: '0',
          rMessage: '',
          data: mapped,
        })
      );
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ rCode: '404', rMessage: `Unknown mock path: ${pathname}` }));
  }
}

function pathSlug(pathname: string): string {
  const base = pathname.split('/').pop() ?? 'item';
  return base.replace(/\.svg$/i, '') || 'item';
}
