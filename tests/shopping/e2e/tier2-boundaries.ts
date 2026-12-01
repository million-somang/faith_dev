import assert from 'node:assert/strict';
import type { Page } from 'puppeteer';
import {
  assertDisclosureVisible,
  assertNoForbiddenMockData,
  assertShoppingProductDTO,
  assertShoppingResponseMeta,
  assertTelemetryClean,
  assertZeroOverflow,
} from './helpers/assertions.js';
import type {
  ShoppingApiEnvelope,
  ShoppingProductDTO,
  TestCase,
} from './types.js';

let ipSeq = 1;
function nextTestIp(): string {
  const n = ipSeq++;
  return `10.201.${Math.floor(n / 250) % 250}.${(n % 250) + 1}`;
}

async function waitForShoppingPageReady(page: Page): Promise<void> {
  await page
    .waitForFunction(
      () => {
        const hasLink = document.querySelectorAll('a[target="_blank"][href*="coupang.com"]').length > 0;
        const bodyText = document.body?.innerText ?? '';
        const hasStateMsg =
          /검색 결과가 없습니다|상품이 없습니다|찾지 못했습니다|표시할 상품이 없습니다|일시적|다시 시도|다시 불러오기|오류|불러올 수|불러오지 못했습니다/.test(
            bodyText
          );
        return hasLink || hasStateMsg;
      },
      { timeout: 10000 }
    )
    .catch(() => {});
}

async function findVisibleSearchInputSelector(page: Page): Promise<string> {
  const selector = await page.evaluate(() => {
    const inputs = Array.from(document.querySelectorAll<HTMLInputElement>('input'));
    for (const input of inputs) {
      if (input.closest('header') || input.closest('footer')) continue;
      const type = (input.type || 'text').toLowerCase();
      if (type !== 'search' && type !== 'text') continue;
      const rect = input.getBoundingClientRect();
      if (rect.width > 80 && rect.height > 20) {
        if (input.id) return `#${CSS.escape(input.id)}`;
        if (input.name) return `input[name="${CSS.escape(input.name)}"]`;
        if (input.placeholder) return `input[placeholder="${CSS.escape(input.placeholder)}"]`;
        return 'main input[type="search"], main input[type="text"], input[type="search"]';
      }
    }
    return null;
  });
  assert.ok(selector, 'Visible shopping search input not found');
  return selector;
}

export const tier2Tests: TestCase[] = [
  // ================= SF1 Boundary =================
  {
    id: 'T2-F1-01',
    tier: 2,
    feature: 'SF1',
    name: 'Direct deep-link /shopping?keyword=마우스&category=digital opens cleanly',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
        const res = await page.goto(
          `${ui.nextBaseUrl}/shopping?keyword=${encodeURIComponent('마우스')}&category=digital`,
          { waitUntil: 'networkidle2' }
        );
        assert.equal(res?.status(), 200);
        await waitForShoppingPageReady(page);
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T2-F1-02',
    tier: 2,
    feature: 'SF1',
    name: 'Portal/Lounge mode switch round-trip restores /shopping navbar link',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        const switchedToLounge = await page.evaluate(() => {
          const links = Array.from(document.querySelectorAll<HTMLElement>('header a, header button'));
          const lounge = links.find((el) => (el.textContent ?? '').trim() === '라운지');
          if (!lounge) return false;
          lounge.click();
          return true;
        });
        assert.ok(switchedToLounge, 'Expected 라운지 mode switch in PortalNavbar');
        await page.waitForFunction(
          () =>
            window.location.pathname.startsWith('/lounge') &&
            !document.querySelector('header nav a[href="/shopping"]'),
          { timeout: 10000 }
        );
        const loungeState = await page.evaluate(() => ({
          pathname: window.location.pathname,
          portalMode: localStorage.getItem('vera_portal_mode'),
          hasShoppingNav: Boolean(document.querySelector('header nav a[href="/shopping"]')),
        }));
        assert.ok(loungeState.pathname.startsWith('/lounge'), 'Must navigate to /lounge');
        assert.equal(loungeState.portalMode, 'lounge', 'Lounge mode must be persisted');
        assert.equal(loungeState.hasShoppingNav, false, 'Portal nav must hide during lounge mode');

        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        const hasShoppingNav = await page.evaluate(() => {
          const link = document.querySelector<HTMLAnchorElement>('header nav a[href="/shopping"]');
          return Boolean(link && link.getBoundingClientRect().width > 0);
        });
        assert.ok(hasShoppingNav, 'Desktop navbar /shopping link must restore after returning from lounge');
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T2-F1-03',
    tier: 2,
    feature: 'SF1',
    name: 'MobileTabBar auto-scrolls /shopping tab into 375px viewport',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 375, height: 812 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        await new Promise((r) => setTimeout(r, 350));
        const rect = await page.evaluate(() => {
          const el = document.querySelector<HTMLAnchorElement>(
            '.mobile-tab-bar a[href="/shopping"], nav[aria-label="하단 네비게이션 바"] a[href="/shopping"]'
          );
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { left: r.left, right: r.right, width: r.width };
        });
        assert.ok(rect && rect.width > 0, 'MobileTabBar /shopping item must exist');
        assert.ok(
          rect.left >= -2 && rect.right <= 377,
          `Expected /shopping mobile tab scrolled into [0..375], got left=${rect.left}, right=${rect.right}`
        );
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T2-F1-04',
    tier: 2,
    feature: 'SF1',
    name: 'Unknown sub-route /shopping/nonexistent-999 returns clean 404 without 5xx',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
        const res = await page.goto(`${ui.nextBaseUrl}/shopping/nonexistent-999`, {
          waitUntil: 'networkidle2',
        });
        assert.equal(res?.status(), 404);
        const bodyText = await page.evaluate(() => document.body.innerText ?? '');
        assert.ok(!/SyntaxError|TypeError|at\s+Object\./.test(bodyText), 'No raw stack trace on 404');
        assertTelemetryClean(telemetry, {
          allowedResourceErrors: [{ path: '/shopping/nonexistent-999', statuses: [404] }],
        });
      });
    },
  },
  {
    id: 'T2-F1-05',
    tier: 2,
    feature: 'SF1',
    name: 'Responsive nav breakpoints (767/768/1024/1025) leave zero dead-zone',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      const widths = [767, 768, 1024, 1025];
      await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        for (const width of widths) {
          await page.setViewport({ width, height: 800 });
          await new Promise((r) => setTimeout(r, 100));
          const vis = await page.evaluate(() => {
            const desktopLink = document.querySelector<HTMLElement>('header nav a[href="/shopping"]');
            const desktopVisible = Boolean(
              desktopLink && desktopLink.getBoundingClientRect().width > 0
            );
            const mobileBar = document.querySelector<HTMLElement>(
              '.mobile-tab-bar, nav[aria-label="하단 네비게이션 바"]'
            );
            const mobileVisible = Boolean(
              mobileBar && window.getComputedStyle(mobileBar).display !== 'none'
            );
            return { desktopVisible, mobileVisible };
          });
          if (width < 768) {
            assert.equal(vis.desktopVisible, false, `Desktop nav should hide at ${width}px`);
            assert.equal(vis.mobileVisible, true, `Mobile tab bar should show at ${width}px`);
          } else if (width <= 1024) {
            assert.equal(vis.desktopVisible, true, `Desktop nav should show at ${width}px`);
            assert.equal(vis.mobileVisible, true, `Mobile tab bar should show at ${width}px`);
          } else {
            assert.equal(vis.desktopVisible, true, `Desktop nav should show at ${width}px`);
            assert.equal(vis.mobileVisible, false, `Mobile tab bar should hide at ${width}px`);
          }
          assert.ok(
            vis.desktopVisible || vis.mobileVisible,
            `Navigation dead-zone at width=${width}px`
          );
        }
        assertTelemetryClean(telemetry);
      });
    },
  },

  // ================= SF2 Boundary =================
  {
    id: 'T2-F2-01',
    tier: 2,
    feature: 'SF2',
    name: 'Empty & whitespace-only search keyword handled cleanly with 200',
    run: async (ctx) => {
      const res = await ctx
        .createClient()
        .get<ShoppingApiEnvelope<ShoppingProductDTO[]>>('/api/shopping/products?keyword=%20%20%20');
      assert.equal(res.status, 200);
      assert.equal(res.json?.success, true);
      assert.ok(Array.isArray(res.json?.data));
      assertShoppingResponseMeta(res.json?.meta, { expectPagination: true, context: 'T2-F2-01' });
    },
  },
  {
    id: 'T2-F2-02',
    tier: 2,
    feature: 'SF2',
    name: 'Very long search keyword (210 chars) handled without 500 or overflow',
    run: async (ctx) => {
      const longKeyword = '노트북'.repeat(70); // 210 chars
      const res = await ctx
        .createClient()
        .get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
          `/api/shopping/products?keyword=${encodeURIComponent(longKeyword)}`
        );
      assert.ok(res.status === 200 || res.status === 400, `Expected 200/400, got ${res.status}`);
      assert.notEqual(res.status, 500);

      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 375, height: 812 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        await waitForShoppingPageReady(page);
        const inputSel = await findVisibleSearchInputSelector(page);
        await page.click(inputSel);
        await page.evaluate((sel, val) => {
          const el = document.querySelector<HTMLInputElement>(sel);
          if (el) {
            const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
            setter?.call(el, val);
            el.dispatchEvent(new Event('input', { bubbles: true }));
          }
        }, inputSel, longKeyword);
        await page.keyboard.press('Enter');
        await new Promise((r) => setTimeout(r, 400));
        await assertZeroOverflow(page, 'T2-F2-02');
        assertTelemetryClean(telemetry, {
          allowedResourceErrors: [{ path: '/api/shopping/products', statuses: [400] }],
        });
      });
    },
  },
  {
    id: 'T2-F2-03',
    tier: 2,
    feature: 'SF2',
    name: 'XSS & SQL injection payloads in keyword are neutralized',
    run: async (ctx) => {
      const payloads = ['<script>window.__xss=1</script>', "' OR 1=1 --", '%_\\'];
      const client = ctx.createClient();
      for (const payload of payloads) {
        const res = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
          `/api/shopping/products?keyword=${encodeURIComponent(payload)}`
        );
        assert.ok(res.status === 200 || res.status === 400, `Unexpected ${res.status} for ${payload}`);
        assert.notEqual(res.status, 500);
      }

      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
        await page.goto(
          `${ui.nextBaseUrl}/shopping?keyword=${encodeURIComponent('<script>window.__xss=1</script>')}`,
          { waitUntil: 'networkidle2' }
        );
        const xssTriggered = await page.evaluate(
          () => (window as unknown as { __xss?: number }).__xss !== undefined
        );
        assert.equal(xssTriggered, false, 'XSS payload must never execute');
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T2-F2-04',
    tier: 2,
    feature: 'SF2',
    name: 'page boundary clamping (0, -1, abc, 99999)',
    run: async (ctx) => {
      const client = ctx.createClient();
      for (const badPage of ['0', '-1', 'abc']) {
        const res = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
          `/api/shopping/products?page=${badPage}&limit=5`
        );
        assert.ok(
          res.status === 200 || res.status === 400,
          `Expected 200/400 for page=${badPage}, got ${res.status}`
        );
        assert.notEqual(res.status, 500);
        if (res.status === 400) {
          assert.equal(res.json?.success, false);
          assert.equal(res.json?.error?.code, 'INVALID_INPUT');
        } else {
          assert.equal(res.json?.success, true);
          assert.equal(res.json?.meta?.page, 1, `page=${badPage} must clamp to 1`);
        }
      }

      const huge = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
        '/api/shopping/products?page=99999&limit=10'
      );
      assert.equal(huge.status, 200);
      assert.deepEqual(huge.json?.data, []);
      assert.equal(huge.json?.meta?.hasMore, false);
    },
  },
  {
    id: 'T2-F2-05',
    tier: 2,
    feature: 'SF2',
    name: 'limit boundary clamping (0, -5, 999, NaN)',
    run: async (ctx) => {
      const client = ctx.createClient();
      for (const badLimit of ['0', '-5', 'NaN']) {
        const res = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
          `/api/shopping/products?limit=${badLimit}`
        );
        assert.ok(
          res.status === 200 || res.status === 400,
          `Expected 200/400 for limit=${badLimit}, got ${res.status}`
        );
        assert.notEqual(res.status, 500);
        if (res.status === 400) {
          assert.equal(res.json?.success, false);
          assert.equal(res.json?.error?.code, 'INVALID_INPUT');
        } else {
          const limit = res.json?.meta?.limit ?? 0;
          assert.ok(limit >= 1 && limit <= 40, `limit=${badLimit} clamped to ${limit} (expected 1..40)`);
          assert.ok((res.json?.data?.length ?? 0) <= 40);
        }
      }
      const hugeLimitRes = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
        '/api/shopping/products?limit=999'
      );
      assert.equal(hugeLimitRes.status, 200, 'limit=999 must clamp to <=40 and return 200');
      const hugeLimit = hugeLimitRes.json?.meta?.limit ?? 0;
      assert.ok(hugeLimit >= 1 && hugeLimit <= 40, `limit=999 clamped to ${hugeLimit}`);
      assert.ok((hugeLimitRes.json?.data?.length ?? 0) <= 40);
    },
  },

  // ================= SF3 Boundary =================
  {
    id: 'T2-F3-01',
    tier: 2,
    feature: 'SF3',
    name: 'Unknown category ID returns clean 200 or 400 INVALID_INPUT',
    run: async (ctx) => {
      const res = await ctx
        .createClient()
        .get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
          '/api/shopping/products?category=unknown_xyz_999'
        );
      assert.ok(res.status === 200 || res.status === 400, `Expected 200/400, got ${res.status}`);
      assert.notEqual(res.status, 500);
      if (res.status === 400) {
        assert.equal(res.json?.success, false);
        assert.equal(res.json?.error?.code, 'INVALID_INPUT');
      } else {
        assert.equal(res.json?.success, true);
        assert.deepEqual(res.json?.data, []);
        assertShoppingResponseMeta(res.json?.meta, { expectPagination: true, context: 'T2-F3-01' });
      }
    },
  },
  {
    id: 'T2-F3-02',
    tier: 2,
    feature: 'SF3',
    name: 'Unknown sort parameter returns 400 INVALID_INPUT or safely defaults without 500',
    run: async (ctx) => {
      const res = await ctx
        .createClient()
        .get<ShoppingApiEnvelope<ShoppingProductDTO[]>>('/api/shopping/products?sort=hacker_sort');
      assert.ok(res.status === 200 || res.status === 400, `Expected 200/400, got ${res.status}`);
      assert.notEqual(res.status, 500);
      if (res.status === 400) {
        assert.equal(res.json?.success, false);
        assert.equal(res.json?.error?.code, 'INVALID_INPUT');
      } else {
        assert.equal(res.json?.success, true);
        assert.ok(Array.isArray(res.json?.data));
      }
    },
  },
  {
    id: 'T2-F3-03',
    tier: 2,
    feature: 'SF3',
    name: 'Rocket filter excludes pinned non-Rocket DB rows',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'empty',
          dbCoupangSettings: { accessKey: 'K_R3', secretKey: 'S_R3' },
        },
        async (env) => {
          env.db.seedShoppingProduct({
            coupangProductId: '9203001',
            productName: '고정 일반배송 상품',
            productPrice: 12000,
            isPinned: true,
            isRocket: false,
            productUrl: 'https://www.coupang.com/vp/products/9203001',
          });
          env.db.seedShoppingProduct({
            coupangProductId: '9203002',
            productName: '로켓배송 상품',
            productPrice: 15000,
            isPinned: false,
            isRocket: true,
            productUrl: 'https://www.coupang.com/vp/products/9203002',
          });

          const res = await env
            .createClient()
            .get<ShoppingApiEnvelope<ShoppingProductDTO[]>>('/api/shopping/products?rocket=true');
          assert.equal(res.status, 200);
          const list = res.json?.data ?? [];
          assert.ok(list.length >= 1);
          assert.ok(list.every((item) => item.isRocket === true));
          assert.ok(!list.some((item) => item.productId === '9203001'));
        }
      );
    },
  },
  {
    id: 'T2-F3-04',
    tier: 2,
    feature: 'SF3',
    name: 'Null rating & 0 price handled cleanly without NaN in sort=rating & sort=price_asc',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'empty',
          dbCoupangSettings: { accessKey: 'K_NUL', secretKey: 'S_NUL' },
        },
        async (env) => {
          env.db.seedShoppingProduct({
            coupangProductId: '9203101',
            productName: '평점 없음 0원 상품',
            productPrice: 0,
            rating: null,
            productUrl: 'https://www.coupang.com/vp/products/9203101',
          });
          env.db.seedShoppingProduct({
            coupangProductId: '9203102',
            productName: '고평점 상품',
            productPrice: 10000,
            rating: 4.8,
            productUrl: 'https://www.coupang.com/vp/products/9203102',
          });

          const client = env.createClient();
          const ratRes = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
            '/api/shopping/products?sort=rating'
          );
          assert.equal(ratRes.status, 200);
          const ratList = ratRes.json?.data ?? [];
          assert.equal(ratList[0]?.productId, '9203102', 'Rated item must rank ahead of null rating');

          const ascRes = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
            '/api/shopping/products?sort=price_asc'
          );
          assert.equal(ascRes.status, 200);
          const ascList = ascRes.json?.data ?? [];
          assert.equal(ascList[0]?.productId, '9203101', '0-price item must sort first in price_asc');
        }
      );
    },
  },
  {
    id: 'T2-F3-05',
    tier: 2,
    feature: 'SF3',
    name: 'GET /api/shopping/best handles invalid categoryId and extreme limit safely',
    run: async (ctx) => {
      const client = ctx.createClient();
      for (const qs of [
        'categoryId=abc&limit=5',
        'categoryId=-1&limit=5',
        'categoryId=1016&limit=999',
        'categoryId=1016&limit=0',
      ]) {
        const res = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
          `/api/shopping/best?${qs}`
        );
        assert.ok(
          res.status === 200 || res.status === 400,
          `Expected 200/400 for /api/shopping/best?${qs}, got ${res.status}`
        );
        assert.notEqual(res.status, 500);
        if (res.status === 200 && Array.isArray(res.json?.data)) {
          assert.ok(res.json.data.length <= 40, `Expected best limit clamped <= 40 for ${qs}`);
        }
      }
    },
  },

  // ================= SF4 Boundary =================
  {
    id: 'T2-F4-01',
    tier: 2,
    feature: 'SF4',
    name: 'GET /api/shopping/goldbox unconfigured + empty DB returns empty meta',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'unconfigured',
          dbCoupangSettings: null,
        },
        async (env) => {
          const res = await env
            .createClient()
            .get<ShoppingApiEnvelope<ShoppingProductDTO[]>>('/api/shopping/goldbox');
          assert.equal(res.status, 200);
          assert.deepEqual(res.json?.data, []);
          assert.equal(res.json?.meta?.source, 'empty');
          assert.equal(res.json?.meta?.isConfigured, false);
          assert.equal(res.json?.meta?.isLiveApi, false);
          assertNoForbiddenMockData(res.text);
        }
      );
    },
  },
  {
    id: 'T2-F4-02',
    tier: 2,
    feature: 'SF4',
    name: 'GET /api/shopping/viral excludes hidden and soft-deleted rows',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'empty',
          dbCoupangSettings: { accessKey: 'K_VIR', secretKey: 'S_VIR' },
        },
        async (env) => {
          env.db.seedShoppingProduct({
            coupangProductId: '9204001',
            displaySection: 'viral',
            status: 'hidden',
            productName: '숨김 바이럴 상품',
            productPrice: 10000,
            productUrl: 'https://www.coupang.com/vp/products/9204001',
          });
          env.db.seedShoppingProduct({
            coupangProductId: '9204002',
            displaySection: 'viral',
            status: 'active',
            isDeleted: 1,
            deletedAt: '2026-12-01T00:00:00Z',
            productName: '삭제된 바이럴 상품',
            productPrice: 11000,
            productUrl: 'https://www.coupang.com/vp/products/9204002',
          });
          env.db.seedShoppingProduct({
            coupangProductId: '9204003',
            displaySection: 'viral',
            status: 'active',
            isDeleted: 0,
            productName: '정상 활성 바이럴 상품',
            productPrice: 12000,
            productUrl: 'https://www.coupang.com/vp/products/9204003',
          });

          const res = await env
            .createClient()
            .get<ShoppingApiEnvelope<ShoppingProductDTO[]>>('/api/shopping/viral');
          assert.equal(res.status, 200);
          const ids = (res.json?.data ?? []).map((p) => p.productId);
          assert.ok(ids.includes('9204003'));
          assert.ok(!ids.includes('9204001'), 'Hidden viral product must be excluded');
          assert.ok(!ids.includes('9204002'), 'Soft-deleted viral product must be excluded');
        }
      );
    },
  },
  {
    id: 'T2-F4-03',
    tier: 2,
    feature: 'SF4',
    name: 'Gateway Coupang business error (rCode: -1) on /goldbox returns 502/503',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'business_error',
          dbCoupangSettings: { accessKey: 'K_BIZ', secretKey: 'S_BIZ' },
        },
        async (env) => {
          const res = await env
            .createClient()
            .get<ShoppingApiEnvelope<unknown>>('/api/shopping/goldbox');
          assert.ok(res.status === 502 || res.status === 503, `Expected 502/503, got ${res.status}`);
          assert.equal(res.json?.success, false);
          assertNoForbiddenMockData(res.text);
        }
      );
    },
  },
  {
    id: 'T2-F4-04',
    tier: 2,
    feature: 'SF4',
    name: 'Gateway malformed non-JSON body on /best returns 502/503',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'malformed_json',
          dbCoupangSettings: { accessKey: 'K_MAL', secretKey: 'S_MAL' },
        },
        async (env) => {
          const res = await env
            .createClient()
            .get<ShoppingApiEnvelope<unknown>>('/api/shopping/best?categoryId=1016&limit=5');
          assert.ok(res.status === 502 || res.status === 503, `Expected 502/503, got ${res.status}`);
          assert.equal(res.json?.success, false);
          assertNoForbiddenMockData(res.text);
        }
      );
    },
  },
  {
    id: 'T2-F4-05',
    tier: 2,
    feature: 'SF4',
    name: 'Gateway network hang / timeout on /best aborts cleanly within <12s',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'timeout',
          dbCoupangSettings: { accessKey: 'K_TMO', secretKey: 'S_TMO' },
        },
        async (env) => {
          const t0 = Date.now();
          const res = await env
            .createClient()
            .get<ShoppingApiEnvelope<unknown>>('/api/shopping/best?categoryId=1016&limit=5');
          const elapsed = Date.now() - t0;
          assert.ok(
            elapsed < 12000,
            `Expected upstream timeout abort within <12s, took ${elapsed}ms`
          );
          assert.ok(
            res.status === 502 || res.status === 503 || res.status === 504,
            `Expected 502/503/504 on timeout, got ${res.status}`
          );
          assertNoForbiddenMockData(res.text);
        }
      );
    },
  },

  // ================= SF5 Boundary =================
  {
    id: 'T2-F5-01',
    tier: 2,
    feature: 'SF5',
    name: 'Strictly unconfigured API + empty DB returns empty & zero mock data',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'unconfigured',
          dbCoupangSettings: null,
        },
        async (env) => {
          const res = await env
            .createClient()
            .get<ShoppingApiEnvelope<ShoppingProductDTO[]>>('/api/shopping/products');
          assert.equal(res.status, 200);
          assert.deepEqual(res.json?.data, []);
          assert.equal(res.json?.meta?.isConfigured, false);
          assert.equal(res.json?.meta?.source, 'empty');
          assertNoForbiddenMockData(res.text);
        }
      );
    },
  },
  {
    id: 'T2-F5-02',
    tier: 2,
    feature: 'SF5',
    name: 'Hidden DB product (status = hidden) excluded from all public endpoints',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'empty',
          dbCoupangSettings: { accessKey: 'K_HID', secretKey: 'S_HID' },
        },
        async (env) => {
          env.db.seedShoppingProduct({
            coupangProductId: '9205001',
            status: 'hidden',
            displaySection: 'viral',
            productName: '유니크숨김상품XYZ',
            productPrice: 50000,
            productUrl: 'https://www.coupang.com/vp/products/9205001',
          });
          const client = env.createClient();
          for (const ep of [
            '/api/shopping/products',
            '/api/shopping/products?keyword=유니크숨김상품XYZ',
            '/api/shopping/viral',
            '/api/shopping/goldbox',
            '/api/shopping/best?categoryId=1016&limit=5',
          ]) {
            const res = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(ep);
            assert.equal(res.status, 200);
            assert.ok(
              !(res.json?.data ?? []).some((p) => p.productId === '9205001'),
              `Hidden product must not appear in ${ep}`
            );
          }
        }
      );
    },
  },
  {
    id: 'T2-F5-03',
    tier: 2,
    feature: 'SF5',
    name: 'Soft-deleted DB product (is_deleted = 1) excluded even when is_pinned = 1',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'empty',
          dbCoupangSettings: { accessKey: 'K_DEL', secretKey: 'S_DEL' },
        },
        async (env) => {
          env.db.seedShoppingProduct({
            coupangProductId: '9205002',
            status: 'active',
            isDeleted: 1,
            deletedAt: '2026-12-01T01:00:00Z',
            isPinned: true,
            displaySection: 'goldbox',
            productName: '유니크삭제핀상품XYZ',
            productPrice: 40000,
            productUrl: 'https://www.coupang.com/vp/products/9205002',
          });
          const client = env.createClient();
          for (const ep of [
            '/api/shopping/products',
            '/api/shopping/viral',
            '/api/shopping/goldbox',
            '/api/shopping/best?categoryId=1016&limit=5',
          ]) {
            const res = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(ep);
            assert.equal(res.status, 200);
            assert.ok(
              !(res.json?.data ?? []).some((p) => p.productId === '9205002'),
              `Soft-deleted pinned product must not appear in ${ep}`
            );
          }
        }
      );
    },
  },
  {
    id: 'T2-F5-04',
    tier: 2,
    feature: 'SF5',
    name: 'Partial/whitespace Coupang credentials treated as unconfigured with zero gateway calls',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'healthy',
          dbCoupangSettings: { accessKey: 'ONLY_ACCESS', secretKey: '   ' },
        },
        async (env) => {
          env.gateway?.clearCapturedRequests();
          const res = await env
            .createClient()
            .get<ShoppingApiEnvelope<ShoppingProductDTO[]>>('/api/shopping/goldbox');
          assert.equal(res.status, 200);
          assert.equal(res.json?.meta?.isConfigured, false);
          assert.equal(env.gateway?.getCapturedRequests().length, 0);
        }
      );
    },
  },
  {
    id: 'T2-F5-05',
    tier: 2,
    feature: 'SF5',
    name: 'Partial Coupang fields & null payload shape (data: null / productData: null) handled without 500 or NaN',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'healthy',
          dbCoupangSettings: { accessKey: 'K_SHAPE', secretKey: 'S_SHAPE' },
        },
        async (env) => {
          env.gateway?.setFixtures({
            searchProducts: [
              {
                productId: '9205099',
                productName: '비정형 필드 상품',
                productPrice: 19900,
                productImage: '',
                productUrl: 'https://www.coupang.com/vp/products/9205099',
              },
            ],
          });
          const res = await env
            .createClient()
            .get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
              '/api/shopping/products?keyword=비정형'
            );
          assert.equal(res.status, 200);
          const items = res.json?.data ?? [];
          assert.ok(
            items.length >= 1,
            'Expected at least 1 normalized item for partial-field product 9205099'
          );
          assert.ok(
            items.some((it) => it.productId === '9205099'),
            'Expected 9205099 in normalized results'
          );
          for (const item of items) {
            assertShoppingProductDTO(item, 'T2-F5-05 partial');
          }

          env.gateway?.setMode('null_data');
          const nullSearch = await env
            .createClient()
            .get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
              '/api/shopping/products?keyword=널데이터테스트'
            );
          assert.equal(nullSearch.status, 200);
          assert.equal(nullSearch.json?.success, true);
          assert.deepEqual(nullSearch.json?.data, []);
          assertShoppingResponseMeta(nullSearch.json?.meta, {
            expectPagination: true,
            context: 'T2-F5-05 null search',
          });
          assertNoForbiddenMockData(nullSearch.text, 'T2-F5-05 null search');

          const nullGoldbox = await env
            .createClient()
            .get<ShoppingApiEnvelope<ShoppingProductDTO[]>>('/api/shopping/goldbox');
          assert.equal(nullGoldbox.status, 200);
          assert.equal(nullGoldbox.json?.success, true);
          assert.deepEqual(nullGoldbox.json?.data, []);
          assertShoppingResponseMeta(nullGoldbox.json?.meta, {
            context: 'T2-F5-05 null goldbox',
          });
          assertNoForbiddenMockData(nullGoldbox.text, 'T2-F5-05 null goldbox');
        }
      );
    },
  },

  // ================= SF6 Boundary =================
  {
    id: 'T2-F6-01',
    tier: 2,
    feature: 'SF6',
    name: 'Complex Coupang URL query params preserved in outbound link',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'empty',
          dbCoupangSettings: { accessKey: 'K_URL', secretKey: 'S_URL' },
        },
        async (env) => {
          const complexUrl =
            'https://www.coupang.com/vp/products/9206001?itemId=123&vendorItemId=456&subId=test';
          env.db.seedShoppingProduct({
            coupangProductId: '9206001',
            productName: '복합 쿼리 상품 9206001',
            productPrice: 25000,
            isPinned: true,
            productImage: `${env.gateway?.baseUrl}/mock-images/9206001.svg`,
            productUrl: complexUrl,
          });
          ui.setApiTarget(env.baseUrl);
          try {
            await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
              await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
              await waitForShoppingPageReady(page);
              const link = await page.evaluate(() => {
                const a = document.querySelector<HTMLAnchorElement>(
                  'a[target="_blank"][href*="9206001"]'
                );
                if (!a) return null;
                return {
                  href: a.href,
                  target: a.target,
                  rel: a.rel,
                };
              });
              assert.ok(link, 'Expected product card link for 9206001');
              assert.ok(link.href.includes('itemId=123'));
              assert.ok(link.href.includes('vendorItemId=456'));
              assert.ok(link.href.includes('subId=test'));
              assert.equal(link.target, '_blank');
              assert.ok(link.rel.toLowerCase().includes('noopener'));
              assertTelemetryClean(telemetry);
            });
          } finally {
            ui.setApiTarget(ctx.baseUrl);
          }
        }
      );
    },
  },
  {
    id: 'T2-F6-02',
    tier: 2,
    feature: 'SF6',
    name: 'Zero discount & null originalPrice renders without 0% badge or null원',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'empty',
          dbCoupangSettings: { accessKey: 'K_ZERO', secretKey: 'S_ZERO' },
        },
        async (env) => {
          env.db.seedShoppingProduct({
            coupangProductId: '9206002',
            productName: '무할인 테스트 상품 9206002',
            productPrice: 17500,
            originalPrice: null,
            discountRate: 0,
            isPinned: true,
            productImage: `${env.gateway?.baseUrl}/mock-images/9206002.svg`,
            productUrl: 'https://www.coupang.com/vp/products/9206002',
          });
          ui.setApiTarget(env.baseUrl);
          try {
            await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
              await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
              await waitForShoppingPageReady(page);
              const cardText = await page.evaluate(() => {
                const a = document.querySelector<HTMLAnchorElement>(
                  'a[target="_blank"][href*="9206002"]'
                );
                return (a?.closest('article, li, div') ?? a)?.textContent ?? '';
              });
              assert.ok(cardText.includes('17,500'), 'Expected formatted price 17,500');
              assert.ok(!/\b0%/.test(cardText), `Should not render 0% discount badge: ${cardText}`);
              assert.ok(!cardText.includes('null'), `Should not render "null" text: ${cardText}`);
              assertTelemetryClean(telemetry);
            });
          } finally {
            ui.setApiTarget(ctx.baseUrl);
          }
        }
      );
    },
  },
  {
    id: 'T2-F6-03',
    tier: 2,
    feature: 'SF6',
    name: '160-char unbroken productName stays inside grid without overflow',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'empty',
          dbCoupangSettings: { accessKey: 'K_LONG', secretKey: 'S_LONG' },
        },
        async (env) => {
          const longTitle = '초고속무선충전거치대'.repeat(16); // 160 chars unbroken
          env.db.seedShoppingProduct({
            coupangProductId: '9206003',
            productName: longTitle,
            productPrice: 32000,
            isPinned: true,
            productImage: `${env.gateway?.baseUrl}/mock-images/9206003.svg`,
            productUrl: 'https://www.coupang.com/vp/products/9206003',
          });
          ui.setApiTarget(env.baseUrl);
          try {
            for (const viewport of [
              { width: 1280, height: 800 },
              { width: 375, height: 812 },
            ]) {
              await ui.withPage({ viewport }, async (page, telemetry) => {
                await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
                await waitForShoppingPageReady(page);
                await assertZeroOverflow(page, `T2-F6-03 ${viewport.width}`);
                assertTelemetryClean(telemetry);
              });
            }
          } finally {
            ui.setApiTarget(ctx.baseUrl);
          }
        }
      );
    },
  },
  {
    id: 'T2-F6-04',
    tier: 2,
    feature: 'SF6',
    name: 'Broken/404 productImage URL handled gracefully without pageerror or 5xx',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'empty',
          dbCoupangSettings: { accessKey: 'K_IMG', secretKey: 'S_IMG' },
        },
        async (env) => {
          env.db.seedShoppingProduct({
            coupangProductId: '9206004',
            productName: '이미지 404 폴백 테스트 상품',
            productPrice: 21000,
            isPinned: true,
            productImage: `${env.gateway?.baseUrl}/nonexistent-image-404.jpg`,
            productUrl: 'https://www.coupang.com/vp/products/9206004',
          });
          ui.setApiTarget(env.baseUrl);
          try {
            await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
              await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
              await waitForShoppingPageReady(page);
              const clickable = await page.evaluate(() => {
                const a = document.querySelector<HTMLAnchorElement>(
                  'a[target="_blank"][href*="9206004"]'
                );
                if (!a) return false;
                const r = a.getBoundingClientRect();
                return r.width > 50 && r.height > 50;
              });
              assert.ok(clickable, 'Product card with broken image must remain clickable');
              assert.deepEqual(telemetry.pageErrors, []);
              assert.deepEqual(telemetry.sameOrigin5xx, []);
            });
          } finally {
            ui.setApiTarget(ctx.baseUrl);
          }
        }
      );
    },
  },
  {
    id: 'T2-F6-05',
    tier: 2,
    feature: 'SF6',
    name: 'Fee disclosure not obscured by sticky header or MobileTabBar',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      for (const viewport of [
        { width: 1280, height: 800 },
        { width: 375, height: 812 },
      ]) {
        await ui.withPage({ viewport }, async (page, telemetry) => {
          await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
          await waitForShoppingPageReady(page);
          await assertDisclosureVisible(page);
          const overlapCheck = await page.evaluate(() => {
            const all = Array.from(document.querySelectorAll('p, div, span, section'));
            const disc = all.find((el) => {
              const t = (el.textContent ?? '').replace(/\s+/g, ' ');
              return (
                /쿠팡\s*파트너스/.test(t) &&
                /수수료/.test(t) &&
                !Array.from(el.children).some((c) => {
                  const ct = (c.textContent ?? '').replace(/\s+/g, ' ');
                  return /쿠팡\s*파트너스/.test(ct) && /수수료/.test(ct);
                })
              );
            });
            if (!disc) return { ok: false, reason: 'Disclosure element not found' };
            disc.scrollIntoView({ block: 'center' });
            const dr = disc.getBoundingClientRect();
            const header = document.querySelector('header')?.getBoundingClientRect();
            const tab = document.querySelector('.mobile-tab-bar')?.getBoundingClientRect();
            const visibleTop = Math.max(dr.top, header ? header.bottom : 0);
            const visibleBottom = Math.min(
              dr.bottom,
              tab && tab.height > 0 ? tab.top : window.innerHeight
            );
            return {
              ok: visibleBottom - visibleTop >= 12,
              visibleHeight: visibleBottom - visibleTop,
            };
          });
          assert.ok(
            overlapCheck.ok,
            `Disclosure obscured at ${viewport.width}x${viewport.height}: ${JSON.stringify(overlapCheck)}`
          );
          assertTelemetryClean(telemetry);
        });
      }
    },
  },

  // ================= SF7 Boundary =================
  {
    id: 'T2-F7-01',
    tier: 2,
    feature: 'SF7',
    name: 'POST /api/shopping/click invalid inputs return 400 INVALID_INPUT',
    run: async (ctx) => {
      const client = ctx.createClient();
      for (const badBody of [{}, { id: -1 }, { id: 'abc', productId: '' }, '{invalid-json']) {
        const res = await client.post<ShoppingApiEnvelope<unknown>>(
          '/api/shopping/click',
          badBody
        );
        assert.equal(res.status, 400, `Expected 400 for click body ${JSON.stringify(badBody)}, got ${res.status}`);
        assert.equal(res.json?.success, false);
        assert.equal(res.json?.error?.code, 'INVALID_INPUT');
      }
    },
  },
  {
    id: 'T2-F7-02',
    tier: 2,
    feature: 'SF7',
    name: 'POST /api/shopping/click does not increment hidden or soft-deleted DB rows',
    run: async (ctx) => {
      const hiddenId = ctx.db.seedShoppingProduct({
        coupangProductId: '9207001',
        status: 'hidden',
        productName: '숨김 클릭 금지',
        productPrice: 10000,
        clickCount: 0,
        productUrl: 'https://www.coupang.com/vp/products/9207001',
      });
      const deletedId = ctx.db.seedShoppingProduct({
        coupangProductId: '9207002',
        status: 'active',
        isDeleted: 1,
        deletedAt: '2026-12-01T00:00:00Z',
        productName: '삭제 클릭 금지',
        productPrice: 10000,
        clickCount: 0,
        productUrl: 'https://www.coupang.com/vp/products/9207002',
      });

      const client = ctx.createClient();
      await client.post('/api/shopping/click', { id: hiddenId });
      await client.post('/api/shopping/click', { id: deletedId });
      assert.equal(ctx.db.getProductClickCount({ id: hiddenId }), 0);
      assert.equal(ctx.db.getProductClickCount({ id: deletedId }), 0);
    },
  },
  {
    id: 'T2-F7-03',
    tier: 2,
    feature: 'SF7',
    name: 'POST /api/shopping/deeplink rejected with 503 when unconfigured (no mock links)',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'unconfigured',
          dbCoupangSettings: null,
        },
        async (env) => {
          const res = await env.createClient().post<ShoppingApiEnvelope<unknown>>(
            '/api/shopping/deeplink',
            { urls: ['https://www.coupang.com/vp/products/9001001'] },
            { 'X-Forwarded-For': nextTestIp() }
          );
          assert.equal(res.status, 503, `Expected 503 when deeplink unconfigured, got ${res.status}`);
          assert.equal(res.json?.success, false);
          assertNoForbiddenMockData(res.text);
        }
      );
    },
  },
  {
    id: 'T2-F7-04',
    tier: 2,
    feature: 'SF7',
    name: 'POST /api/shopping/deeplink rejects invalid URLs with 400',
    run: async (ctx) => {
      const client = ctx.createClient();
      const tooMany = Array.from({ length: 25 }, (_, i) => `https://www.coupang.com/vp/products/${i + 1}`);
      for (const badUrls of [
        [],
        ['not-a-url'],
        ['https://evil.com/vp/products/1'],
        ['javascript:alert(1)'],
        tooMany,
      ]) {
        const res = await client.post<ShoppingApiEnvelope<unknown>>(
          '/api/shopping/deeplink',
          { urls: badUrls },
          { 'X-Forwarded-For': nextTestIp() }
        );
        assert.equal(
          res.status,
          400,
          `Expected 400 for invalid deeplink urls (${JSON.stringify(badUrls).slice(0, 60)}), got ${res.status}`
        );
        assert.equal(res.json?.success, false);
      }
    },
  },
  {
    id: 'T2-F7-05',
    tier: 2,
    feature: 'SF7',
    name: 'POST /api/shopping/deeplink upstream 429/502 returns 502/503 without mock link fallback',
    run: async (ctx) => {
      for (const mode of ['rate_limit_429', 'error_502'] as const) {
        await ctx.withIsolatedEnv(
          {
            serverMode: 'mock',
            gatewayMode: mode,
            dbCoupangSettings: { accessKey: 'K_DLERR', secretKey: 'S_DLERR' },
          },
          async (env) => {
            const res = await env.createClient().post<ShoppingApiEnvelope<unknown>>(
              '/api/shopping/deeplink',
              { urls: ['https://www.coupang.com/vp/products/9001001'] },
              { 'X-Forwarded-For': nextTestIp() }
            );
            assert.ok(
              res.status === 502 || res.status === 503,
              `Expected 502/503 for deeplink under ${mode}, got ${res.status}`
            );
            assert.equal(res.json?.success, false);
            assertNoForbiddenMockData(res.text);
          }
        );
      }
    },
  },

  // ================= SF8 Boundary =================
  {
    id: 'T2-F8-01',
    tier: 2,
    feature: 'SF8',
    name: 'Empty search state on 375x812 mobile has zero overflow & reachable reset button',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 375, height: 812 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        await waitForShoppingPageReady(page);
        const inputSel = await findVisibleSearchInputSelector(page);
        const emptyResp = page.waitForResponse((r) => r.url().includes('/api/shopping/products'), {
          timeout: 8000,
        });
        await page.click(inputSel, { clickCount: 3 });
        await page.type(inputSel, '없는상품XYZ98765');
        await page.keyboard.press('Enter');
        await emptyResp;
        await page.waitForFunction(
          () =>
            /상품이 없습니다|검색 결과가 없습니다|조건에 맞는|찾지 못했습니다|전체\s*상품\s*보기|초기화/.test(
              document.body.innerText ?? ''
            ),
          { timeout: 8000 }
        );
        await assertZeroOverflow(page, 'T2-F8-01');
        const resetRect = await page.evaluate(() => {
          const btn = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
            /초기화|전체\s*보기|전체\s*상품\s*보기|필터\s*해제/.test(b.textContent ?? '')
          );
          if (!btn) return null;
          btn.scrollIntoView({ block: 'center' });
          const r = btn.getBoundingClientRect();
          const tab = document.querySelector('.mobile-tab-bar')?.getBoundingClientRect();
          return {
            width: r.width,
            height: r.height,
            bottom: r.bottom,
            tabTop: tab && tab.height > 0 ? tab.top : 812,
          };
        });
        assert.ok(resetRect && resetRect.width > 0 && resetRect.height > 0);
        assert.ok(resetRect.bottom <= resetRect.tabTop, 'Reset button obscured by MobileTabBar');
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T2-F8-02',
    tier: 2,
    feature: 'SF8',
    name: '502/503 error banner on 375x812 mobile has zero overflow & unobstructed Retry button',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'error_502',
          dbCoupangSettings: { accessKey: 'K_MOBERR', secretKey: 'S_MOBERR' },
        },
        async (env) => {
          ui.setApiTarget(env.baseUrl);
          try {
            await ui.withPage({ viewport: { width: 375, height: 812 } }, async (page, telemetry) => {
              await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
              await page.waitForFunction(
                () =>
                  /다시\s*시도|다시\s*불러오기|오류|불러올 수|불러오지 못했습니다/.test(
                    document.body.innerText ?? ''
                  ) &&
                  Array.from(document.querySelectorAll<HTMLButtonElement>('button')).some((b) =>
                    /다시\s*시도|재시도|다시\s*불러오기/.test(b.textContent ?? '')
                  ),
                { timeout: 18000 }
              );
              await assertZeroOverflow(page, 'T2-F8-02');
              const retryRect = await page.evaluate(() => {
                const btn = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
                  (b) => /다시\s*시도|재시도|다시\s*불러오기/.test(b.textContent ?? '')
                );
                if (!btn) return null;
                btn.scrollIntoView({ block: 'center' });
                const r = btn.getBoundingClientRect();
                const tab = document.querySelector('.mobile-tab-bar')?.getBoundingClientRect();
                return {
                  width: r.width,
                  height: r.height,
                  bottom: r.bottom,
                  tabTop: tab && tab.height > 0 ? tab.top : 812,
                };
              });
              assert.ok(retryRect && retryRect.width > 0);
              assert.ok(retryRect.bottom <= retryRect.tabTop, 'Retry button covered by MobileTabBar');
              assertTelemetryClean(telemetry, ['/api/shopping/']);
            });
          } finally {
            ui.setApiTarget(ctx.baseUrl);
          }
        }
      );
    },
  },
  {
    id: 'T2-F8-03',
    tier: 2,
    feature: 'SF8',
    name: 'Repeated Retry clicks under persistent 503 do not stack banners or loop',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'error_502',
          dbCoupangSettings: { accessKey: 'K_LOOP', secretKey: 'S_LOOP' },
        },
        async (env) => {
          ui.setApiTarget(env.baseUrl);
          try {
            await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
              let apiCallCount = 0;
              page.on('request', (req) => {
                if (req.url().includes('/api/shopping/')) apiCallCount++;
              });
              await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
              await page.waitForFunction(
                () =>
                  Array.from(document.querySelectorAll<HTMLButtonElement>('button')).some((b) =>
                    /다시\s*시도|재시도|다시\s*불러오기/.test(b.textContent ?? '')
                  ),
                { timeout: 18000 }
              );
              const callsBefore = apiCallCount;
              let clickedCount = 0;
              for (let i = 0; i < 3; i++) {
                const retryRespPromise = page
                  .waitForResponse((r) => r.url().includes('/api/shopping/products'), {
                    timeout: 8000,
                  })
                  .catch(() => null);
                const didClick = await page.evaluate(() => {
                  const btn = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
                    (b) => !b.disabled && /다시\s*시도|재시도|다시\s*불러오기/.test(b.textContent ?? '')
                  );
                  if (!btn) return false;
                  btn.click();
                  return true;
                });
                if (didClick) {
                  clickedCount++;
                  await retryRespPromise;
                }
                await page.waitForFunction(
                  () =>
                    !document.querySelector('[role="status"][aria-label*="불러오는 중"]') &&
                    Array.from(document.querySelectorAll<HTMLButtonElement>('button')).some(
                      (b) => !b.disabled && /다시\s*시도|재시도|다시\s*불러오기/.test(b.textContent ?? '')
                    ),
                  { timeout: 8000 }
                );
              }
              assert.equal(clickedCount, 3, 'Expected all 3 manual retry clicks to trigger');
              const retryBtnCount = await page.evaluate(
                () =>
                  Array.from(document.querySelectorAll<HTMLButtonElement>('button')).filter((b) =>
                    /다시\s*시도|재시도|다시\s*불러오기/.test(b.textContent ?? '')
                  ).length
              );
              const alertCount = await page.evaluate(
                () => document.querySelectorAll('[role="alert"]').length
              );
              assert.equal(retryBtnCount, 1, 'Expected single clean error banner, not stacked banners');
              assert.equal(alertCount, 1, 'Expected exactly 1 error alert banner');
              assert.ok(
                apiCallCount - callsBefore <= 15,
                `Expected bounded retry requests, saw ${apiCallCount - callsBefore}`
              );
              assertTelemetryClean(telemetry, ['/api/shopping/']);
            });
          } finally {
            ui.setApiTarget(ctx.baseUrl);
          }
        }
      );
    },
  },
  {
    id: 'T2-F8-04',
    tier: 2,
    feature: 'SF8',
    name: 'SidebarShoppingWidget handles 503/malformed /viral without DEFAULT_SHOPPING_ITEMS',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
        await page.setRequestInterception(true);
        const handler = (req: import('puppeteer').HTTPRequest) => {
          if (req.url().includes('/api/shopping/viral')) {
            void req
              .respond({
                status: 503,
                contentType: 'application/json',
                body: '{invalid',
              })
              .catch(() => {});
          } else {
            void req.continue().catch(() => {});
          }
        };
        page.on('request', handler);
        try {
          await page.goto(`${ui.nextBaseUrl}/`, { waitUntil: 'networkidle2' });
          const bodyText = await page.evaluate(() => document.body.innerText ?? '');
          assertNoForbiddenMockData(bodyText, 'T2-F8-04');
          await assertZeroOverflow(page, 'T2-F8-04');
          assert.deepEqual(telemetry.pageErrors, []);
        } finally {
          page.off('request', handler);
          await page.setRequestInterception(false).catch(() => {});
        }
      });
    },
  },
  {
    id: 'T2-F8-05',
    tier: 2,
    feature: 'SF8',
    name: 'Reset button after empty search clears input and restores product grid',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        await waitForShoppingPageReady(page);
        const inputSel = await findVisibleSearchInputSelector(page);

        await page.click(inputSel, { clickCount: 3 });
        await page.type(inputSel, '존재하지않는초기화대상999');
        await page.keyboard.press('Enter');
        await page.waitForFunction(
          () =>
            /상품이 없습니다|검색 결과가 없습니다|조건에 맞는|찾지 못했습니다|전체\s*상품\s*보기|초기화/.test(
              document.body.innerText ?? ''
            ),
          { timeout: 8000 }
        );

        const restoreResp = page.waitForResponse(
          (r) => r.url().includes('/api/shopping/products'),
          { timeout: 8000 }
        );
        const clickedReset = await page.evaluate(() => {
          const btn = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
            /초기화|전체\s*보기|전체\s*상품\s*보기|필터\s*해제/.test(b.textContent ?? '')
          );
          if (!btn) return false;
          btn.click();
          return true;
        });
        assert.ok(clickedReset, 'Reset button must exist');
        await restoreResp;
        await page.waitForFunction(
          () => document.querySelectorAll('a[target="_blank"][href*="coupang.com"]').length > 0,
          { timeout: 8000 }
        );
        const inputVal = await page.$eval(inputSel, (el) => (el as HTMLInputElement).value);
        assert.equal(inputVal, '', 'Search input should clear after reset');
        assertTelemetryClean(telemetry);
      });
    },
  },

  // ================= SF9 Boundary =================
  {
    id: 'T2-F9-01',
    tier: 2,
    feature: 'SF9',
    name: '375x812 with 1.2x font scaling & long price (99,999,000원) zero overflow',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'empty',
          dbCoupangSettings: { accessKey: 'K_PRC', secretKey: 'S_PRC' },
        },
        async (env) => {
          env.db.seedShoppingProduct({
            coupangProductId: '9209001',
            productName: '초고가 프리미엄 워크스테이션 풀세트',
            productPrice: 99999000,
            originalPrice: 120000000,
            discountRate: 17,
            isRocket: true,
            isFreeShipping: true,
            badgeTag: '초특가추천',
            isPinned: true,
            productImage: `${env.gateway?.baseUrl}/mock-images/9209001.svg`,
            productUrl: 'https://www.coupang.com/vp/products/9209001',
          });
          ui.setApiTarget(env.baseUrl);
          try {
            await ui.withPage({ viewport: { width: 375, height: 812 } }, async (page, telemetry) => {
              await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
              await waitForShoppingPageReady(page);
              await assertZeroOverflow(page, 'T2-F9-01');
              assertTelemetryClean(telemetry);
            });
          } finally {
            ui.setApiTarget(ctx.baseUrl);
          }
        }
      );
    },
  },
  {
    id: 'T2-F9-02',
    tier: 2,
    feature: 'SF9',
    name: '1280x800 heavy catalog sticky header check on 1000px scroll',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        await waitForShoppingPageReady(page);
        await page.evaluate(() => window.scrollTo(0, 1000));
        await new Promise((r) => setTimeout(r, 150));
        const headerTop = await page.evaluate(() => {
          const h = document.querySelector('header');
          return h ? h.getBoundingClientRect().top : -999;
        });
        assert.ok(headerTop >= -1 && headerTop <= 2, `Sticky header top expected ~0, got ${headerTop}`);
        await assertZeroOverflow(page, 'T2-F9-02');
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T2-F9-03',
    tier: 2,
    feature: 'SF9',
    name: '639px vs 640px (1.2x font cutoff) layout stability',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 639, height: 800 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        await waitForShoppingPageReady(page);
        await assertZeroOverflow(page, 'T2-F9-03 639px');
        await page.setViewport({ width: 640, height: 800 });
        await new Promise((r) => setTimeout(r, 150));
        await assertZeroOverflow(page, 'T2-F9-03 640px');
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T2-F9-04',
    tier: 2,
    feature: 'SF9',
    name: 'Ultra-narrow 320x568 mobile sanity check with zero overflow',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 320, height: 568 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        await waitForShoppingPageReady(page);
        await assertZeroOverflow(page, 'T2-F9-04 320px');
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T2-F9-05',
    tier: 2,
    feature: 'SF9',
    name: 'Pagination Load More boundary (page=1 -> page=2, hasMore=false, zero duplicates)',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'empty',
          dbCoupangSettings: { accessKey: 'K_LM', secretKey: 'S_LM' },
        },
        async (env) => {
          for (let i = 1; i <= 25; i++) {
            env.db.seedShoppingProduct({
              coupangProductId: String(9209500 + i),
              productName: `더보기 경계 상품 ${String(i).padStart(2, '0')}`,
              productPrice: 10000 + i * 500,
              sortOrder: i,
              productImage: `${env.gateway?.baseUrl}/mock-images/lm-${i}.svg`,
              productUrl: `https://www.coupang.com/vp/products/${9209500 + i}`,
            });
          }
          ui.setApiTarget(env.baseUrl);
          try {
            await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
              await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
              await waitForShoppingPageReady(page);

              const loadMoreResp = page.waitForResponse(
                (r) => r.url().includes('/api/shopping/products') && r.url().includes('page=2'),
                { timeout: 8000 }
              );
              const clickedMore = await page.evaluate(() => {
                const btn = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
                  (b) => /더\s*보기|더보기|다음/.test(b.textContent ?? '')
                );
                if (!btn) return false;
                btn.click();
                return true;
              });
              assert.ok(clickedMore, 'Expected Load More button when 25 items exist');
              await loadMoreResp;
              await new Promise((r) => setTimeout(r, 250));

              const result = await page.evaluate(() => {
                const links = Array.from(
                  document.querySelectorAll<HTMLAnchorElement>('main a[target="_blank"][href*="92095"]')
                );
                const hrefs = links.map((a) => a.href);
                const moreBtn = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
                  (b) => /더\s*보기|더보기/.test(b.textContent ?? '')
                );
                return {
                  totalRendered: hrefs.length,
                  uniqueCount: new Set(hrefs).size,
                  moreBtnVisible: Boolean(moreBtn && !moreBtn.disabled),
                };
              });
              assert.equal(result.totalRendered, 25, `Expected 25 items after Load More, got ${result.totalRendered}`);
              assert.equal(result.uniqueCount, 25, 'Zero duplicate items allowed across pages');
              assert.equal(result.moreBtnVisible, false, 'Load More button should hide/disable when hasMore=false');
              assertTelemetryClean(telemetry);
            });
          } finally {
            ui.setApiTarget(ctx.baseUrl);
          }
        }
      );
    },
  },
];
