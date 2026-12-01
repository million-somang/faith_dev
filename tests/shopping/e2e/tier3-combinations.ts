import assert from 'node:assert/strict';
import type { Page } from 'puppeteer';
import {
  assertDisclosureVisible,
  assertMaxW6xlAligned,
  assertNoForbiddenMockData,
  assertOutboundNewTabLink,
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

export const tier3Tests: TestCase[] = [
  {
    id: 'T3-01',
    tier: 3,
    feature: 'SF3',
    name: 'Category + Keyword + Rocket + Sort combined query',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'empty',
          dbCoupangSettings: { accessKey: 'K_T301', secretKey: 'S_T301' },
        },
        async (env) => {
          env.db.seedShoppingProduct({
            coupangProductId: '9301001',
            mallCategory: 'digital',
            productName: '저소음 기계식 키보드 프로',
            productPrice: 79000,
            isRocket: true,
            productUrl: 'https://www.coupang.com/vp/products/9301001',
          });
          env.db.seedShoppingProduct({
            coupangProductId: '9301002',
            mallCategory: 'digital',
            productName: '무선 키보드 보급형',
            productPrice: 29000,
            isRocket: true,
            productUrl: 'https://www.coupang.com/vp/products/9301002',
          });
          env.db.seedShoppingProduct({
            coupangProductId: '9301003',
            mallCategory: 'digital',
            productName: '일반배송 게이밍 키보드',
            productPrice: 19000,
            isRocket: false,
            productUrl: 'https://www.coupang.com/vp/products/9301003',
          });
          env.db.seedShoppingProduct({
            coupangProductId: '9301004',
            mallCategory: 'living',
            productName: '키보드 청소 브러쉬',
            productPrice: 9000,
            isRocket: true,
            productUrl: 'https://www.coupang.com/vp/products/9301004',
          });

          const res = await env
            .createClient()
            .get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
              `/api/shopping/products?category=digital&keyword=${encodeURIComponent('키보드')}&rocket=true&sort=price_asc`
            );
          assert.equal(res.status, 200);
          const list = res.json?.data ?? [];
          assert.equal(list.length, 2, `Expected 2 matching items, got ${list.length}`);
          assert.equal(list[0]?.productId, '9301002');
          assert.equal(list[1]?.productId, '9301001');
          for (const item of list) {
            assert.equal(item.mallCategory, 'digital');
            assert.equal(item.isRocket, true);
            assert.ok(item.productName.includes('키보드'));
          }
        }
      );
    },
  },
  {
    id: 'T3-02',
    tier: 3,
    feature: 'SF7',
    name: 'Portal Navbar -> /shopping -> Search -> Click tracking DB increment',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'empty',
          dbCoupangSettings: { accessKey: 'K_T302', secretKey: 'S_T302' },
        },
        async (env) => {
          const seededId = env.db.seedShoppingProduct({
            coupangProductId: '9302001',
            mallCategory: 'digital',
            productName: '조합테스트 전용 트래킹 마우스 9302001',
            productPrice: 33000,
            clickCount: 0,
            productImage: `${env.gateway?.baseUrl}/mock-images/9302001.svg`,
            productUrl: 'https://www.coupang.com/vp/products/9302001',
          });
          ui.setApiTarget(env.baseUrl);
          try {
            await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
              await page.goto(`${ui.nextBaseUrl}/`, { waitUntil: 'networkidle2' });
              await Promise.all([
                page.waitForNavigation({ waitUntil: 'networkidle2' }),
                page.click('header nav a[href="/shopping"]'),
              ]);
              await waitForShoppingPageReady(page);

              const inputSel = await findVisibleSearchInputSelector(page);
              const searchResp = page.waitForResponse(
                (r) => r.url().includes('/api/shopping/products'),
                { timeout: 8000 }
              );
              await page.click(inputSel, { clickCount: 3 });
              await page.type(inputSel, '9302001');
              await page.keyboard.press('Enter');
              await searchResp;
              await page.waitForFunction(
                () => Boolean(document.querySelector('a[target="_blank"][href*="9302001"]')),
                { timeout: 8000 }
              );

              await assertDisclosureVisible(page);
              await assertOutboundNewTabLink(page);

              const clickApi = page.waitForResponse(
                (r) => r.url().includes('/api/shopping/click') && r.request().method() === 'POST',
                { timeout: 8000 }
              );
              const targetPromise = page
                .browserContext()
                .waitForTarget((t) => t.opener() === page.target(), { timeout: 8000 });
              await page.click('a[target="_blank"][href*="9302001"]');
              const clickRes = await clickApi;
              assert.equal(clickRes.status(), 200);
              const target = await targetPromise;
              assert.ok(target.url().includes('9302001'));
              const newPage = await target.page().catch(() => null);
              if (newPage && !newPage.isClosed()) await newPage.close().catch(() => {});

              assert.equal(env.db.getProductClickCount({ id: seededId }), 1);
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
    id: 'T3-03',
    tier: 3,
    feature: 'SF4',
    name: 'Goldbox + main grid coexistence, category filter update & reset restoration',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        await waitForShoppingPageReady(page);

        // 1. Initial load: Goldbox strip and main grid coexist
        const initial = await page.evaluate(() => {
          const goldbox = document.querySelector('section[aria-label*="골드박스"]');
          const mainGrid = document.querySelector('section[aria-label*="상품 목록"]');
          const goldboxCards = goldbox
            ? goldbox.querySelectorAll('a[target="_blank"][href*="coupang.com"]').length
            : 0;
          const mainGridCards = mainGrid
            ? mainGrid.querySelectorAll('a[target="_blank"][href*="coupang.com"]').length
            : 0;
          return { hasGoldbox: Boolean(goldbox), goldboxCards, mainGridCards };
        });
        assert.ok(
          initial.hasGoldbox && initial.goldboxCards >= 1,
          'Goldbox strip must render on initial /shopping load'
        );
        assert.ok(initial.mainGridCards >= 1, 'Main product grid must coexist with Goldbox on initial load');

        // 2. Scoped click on ShoppingFilterBar category tab (생활 · 주방) updates main grid
        const filterRespPromise = page.waitForResponse(
          (r) => r.url().includes('/api/shopping/products') && r.url().includes('category=living'),
          { timeout: 8000 }
        );
        const clickedLiving = await page.evaluate(() => {
          const filterRoot =
            document.querySelector('section[aria-label*="카테고리"], section[aria-label*="필터"]') ??
            document.querySelector('main');
          if (!filterRoot) return false;
          const btn = Array.from(filterRoot.querySelectorAll<HTMLButtonElement>('button')).find(
            (b) =>
              !b.closest('section[aria-label*="검색"]') &&
              !(b.textContent ?? '').trim().startsWith('#') &&
              /생활\s*·\s*주방/.test((b.textContent ?? '').trim())
          );
          if (!btn) return false;
          btn.click();
          return true;
        });
        assert.ok(clickedLiving, 'Expected 생활 · 주방 category button inside ShoppingFilterBar');
        const filterResp = await filterRespPromise;
        assert.equal(filterResp.status(), 200);

        await page.waitForFunction(
          () =>
            !document.querySelector('section[aria-label*="골드박스"]') &&
            document.querySelectorAll('section[aria-label*="상품 목록"] a[target="_blank"][href*="coupang.com"]')
              .length >= 1,
          { timeout: 8000 }
        );

        // 3. Reset filter back to 전체 restores Goldbox strip cleanly
        const resetRespPromise = page.waitForResponse(
          (r) => r.url().includes('/api/shopping/products') && !r.url().includes('category=living'),
          { timeout: 8000 }
        );
        const clickedAll = await page.evaluate(() => {
          const filterRoot =
            document.querySelector('section[aria-label*="카테고리"], section[aria-label*="필터"]') ??
            document.querySelector('main');
          if (!filterRoot) return false;
          const btn = Array.from(filterRoot.querySelectorAll<HTMLButtonElement>('button')).find(
            (b) => !b.closest('section[aria-label*="검색"]') && (b.textContent ?? '').trim() === '전체'
          );
          if (!btn) return false;
          btn.click();
          return true;
        });
        assert.ok(clickedAll, 'Expected 전체 category reset button inside ShoppingFilterBar');
        const resetResp = await resetRespPromise;
        assert.equal(resetResp.status(), 200);

        await page.waitForFunction(
          () =>
            Boolean(document.querySelector('section[aria-label*="골드박스"]')) &&
            document.querySelectorAll('section[aria-label*="상품 목록"] a[target="_blank"][href*="coupang.com"]')
              .length >= 1,
          { timeout: 8000 }
        );
        await assertZeroOverflow(page, 'T3-03');
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T3-04',
    tier: 3,
    feature: 'SF1',
    name: 'Cross-page portal navigation consistency across Desktop & Mobile',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      for (const viewport of [
        { width: 1280, height: 800 },
        { width: 375, height: 812 },
      ]) {
        await ui.withPage({ viewport }, async (page, telemetry) => {
          for (const route of ['/', '/shopping', '/news', '/shopping']) {
            await page.goto(`${ui.nextBaseUrl}${route}`, { waitUntil: 'networkidle2' });
            await assertZeroOverflow(page, `T3-04 ${viewport.width} ${route}`);
            if (route === '/shopping') {
              await waitForShoppingPageReady(page);
              if (viewport.width === 1280) {
                await assertMaxW6xlAligned(page);
              } else {
                const isActive = await page.evaluate(() => {
                  const tab = document.querySelector<HTMLAnchorElement>(
                    '.mobile-tab-bar a[href="/shopping"]'
                  );
                  return Boolean(
                    tab &&
                      (tab.className.includes('active') ||
                        tab.getAttribute('aria-current') === 'page')
                  );
                });
                assert.ok(isActive, 'MobileTabBar /shopping must highlight on /shopping');
              }
            }
          }
          assertTelemetryClean(telemetry);
        });
      }
    },
  },
  {
    id: 'T3-05',
    tier: 3,
    feature: 'SF5',
    name: 'Hybrid DB-seeded + live Coupang gateway merge, pinned priority & deduplication',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'healthy',
          dbCoupangSettings: { accessKey: 'K_HYB', secretKey: 'S_HYB' },
        },
        async (env) => {
          const seededId = env.db.seedShoppingProduct({
            coupangProductId: '9001001',
            mallCategory: 'digital',
            productName: '초고속 Qi2 맥세이프 무선충전기 스탠드 [큐레이션]',
            productPrice: 34900,
            isRocket: true,
            isPinned: true,
            curationPoint: 'MD 1순위 추천',
            badgeTag: 'BEST',
            productUrl: 'https://www.coupang.com/vp/products/9001001',
          });

          const res = await env
            .createClient()
            .get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
              `/api/shopping/products?keyword=${encodeURIComponent('무선충전기')}`
            );
          assert.equal(res.status, 200);
          const list = res.json?.data ?? [];
          const matching9001001 = list.filter((p) => p.productId === '9001001');
          assert.equal(matching9001001.length, 1, 'Duplicate productId 9001001 must be deduplicated');
          assert.equal(matching9001001[0]?.id, seededId, 'DB curated row should win deduplication');
          assert.equal(matching9001001[0]?.isPinned, true);
          assert.equal(list[0]?.productId, '9001001', 'Pinned DB product must rank first');
          assert.ok(
            list.some((p) => p.productId === '9001008'),
            'Live gateway item 9001008 should merge alongside DB item'
          );
          assert.equal(
            res.json?.meta?.source,
            'hybrid',
            `Expected meta.source='hybrid' when DB and live gateway merge, got ${String(res.json?.meta?.source)}`
          );
          assert.equal(res.json?.meta?.isConfigured, true);
          assert.equal(res.json?.meta?.isLiveApi, true);
        }
      );
    },
  },
  {
    id: 'T3-06',
    tier: 3,
    feature: 'SF5',
    name: 'Admin mutation invalidates cache and blocks click tracking on hidden item',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'empty',
          dbCoupangSettings: { accessKey: 'K_INV', secretKey: 'S_INV' },
        },
        async (env) => {
          const seededId = env.db.seedShoppingProduct({
            coupangProductId: '9306001',
            productName: '캐시 무효화 대상 상품',
            productPrice: 28000,
            status: 'active',
            clickCount: 0,
            productUrl: 'https://www.coupang.com/vp/products/9306001',
          });
          const admin = env.db.seedAdminSession();
          const client = env.createClient();
          client.setCookie('session_id', admin.sessionId);

          // Warm cache
          const warm = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
            '/api/shopping/products'
          );
          assert.equal(warm.status, 200);
          assert.ok((warm.json?.data ?? []).some((p) => p.productId === '9306001'));

          // Hide via Admin API (triggers cache invalidation)
          const hideRes = await client.put(`/api/admin/shopping/products/${seededId}/status`, {
            status: 'hidden',
          });
          assert.equal(hideRes.status, 200, `Admin status update failed: ${hideRes.text}`);

          // Re-fetch public products -> must no longer contain hidden item
          const after = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
            '/api/shopping/products'
          );
          assert.equal(after.status, 200);
          assert.ok(
            !(after.json?.data ?? []).some((p) => p.productId === '9306001'),
            'Hidden product must disappear immediately after cache invalidation'
          );

          // Click tracking must refuse to increment hidden row
          await client.post('/api/shopping/click', { id: seededId });
          assert.equal(env.db.getProductClickCount({ id: seededId }), 0);
        }
      );
    },
  },
  {
    id: 'T3-07',
    tier: 3,
    feature: 'SF8',
    name: 'Unconfigured API + curated DB products coexistence while deeplink rejects 503',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ctx.withIsolatedEnv(
        {
          serverMode: 'unconfigured',
          dbCoupangSettings: null,
        },
        async (env) => {
          for (let i = 1; i <= 3; i++) {
            env.db.seedShoppingProduct({
              coupangProductId: String(9307000 + i),
              productName: `DB 전용 큐레이션 상품 ${i}`,
              productPrice: 15000 + i * 2000,
              productUrl: `https://www.coupang.com/vp/products/${9307000 + i}`,
            });
          }

          const client = env.createClient();
          const prodRes = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
            '/api/shopping/products'
          );
          assert.equal(prodRes.status, 200);
          assert.equal(prodRes.json?.data?.length, 3);
          assert.equal(prodRes.json?.meta?.source, 'db');
          assert.equal(prodRes.json?.meta?.isConfigured, false);

          const dlRes = await client.post('/api/shopping/deeplink', {
            urls: ['https://www.coupang.com/vp/products/9307001'],
          });
          assert.equal(dlRes.status, 503);

          ui.setApiTarget(env.baseUrl);
          try {
            await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
              await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
              await waitForShoppingPageReady(page);
              await assertDisclosureVisible(page);
              await assertOutboundNewTabLink(page);
              assertNoForbiddenMockData(await page.content());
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
    id: 'T3-08',
    tier: 3,
    feature: 'SF8',
    name: 'Partial endpoint failure isolation (/goldbox 502 while /products stays healthy)',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'healthy',
          dbCoupangSettings: { accessKey: 'K_PART', secretKey: 'S_PART' },
        },
        async (env) => {
          env.db.seedShoppingProduct({
            coupangProductId: '9308001',
            productName: '부분장애 격리 정상 상품 9308001',
            productPrice: 27000,
            productImage: `${env.gateway?.baseUrl}/mock-images/9308001.svg`,
            productUrl: 'https://www.coupang.com/vp/products/9308001',
          });
          ui.setApiTarget(env.baseUrl);
          try {
            await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
              await page.setRequestInterception(true);
              const handler = (req: import('puppeteer').HTTPRequest) => {
                if (req.url().includes('/api/shopping/goldbox')) {
                  void req
                    .respond({
                      status: 502,
                      contentType: 'application/json',
                      body: JSON.stringify({
                        success: false,
                        error: { code: 'UPSTREAM_502', message: 'Goldbox simulated 502' },
                      }),
                    })
                    .catch(() => {});
                } else {
                  void req.continue().catch(() => {});
                }
              };
              page.on('request', handler);
              try {
                await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
                await waitForShoppingPageReady(page);
                const hasHealthyProduct = await page.evaluate(() =>
                  (document.body.innerText ?? '').includes('부분장애 격리 정상 상품 9308001')
                );
                assert.ok(hasHealthyProduct, 'Main product grid must render despite goldbox 502');
                assertNoForbiddenMockData(await page.content());
                assertTelemetryClean(telemetry, ['/api/shopping/goldbox']);
              } finally {
                page.off('request', handler);
                await page.setRequestInterception(false).catch(() => {});
              }
            });
          } finally {
            ui.setApiTarget(ctx.baseUrl);
          }
        }
      );
    },
  },
  {
    id: 'T3-09',
    tier: 3,
    feature: 'SF1',
    name: '/api/shopping/viral, / zero-mock compliance & / -> /shopping parity',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      // Part 1: seeded viral item appears in /api/shopping/viral and on /shopping via / nav
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'empty',
          dbCoupangSettings: { accessKey: 'K_WDG', secretKey: 'S_WDG' },
        },
        async (env) => {
          env.db.seedShoppingProduct({
            coupangProductId: '9309001',
            displaySection: 'viral',
            isPinned: true,
            productName: '바이럴 실데이터 상품 9309001',
            productPrice: 19900,
            productImage: `${env.gateway?.baseUrl}/mock-images/9309001.svg`,
            productUrl: 'https://www.coupang.com/vp/products/9309001',
          });
          const viralRes = await env
            .createClient()
            .get<ShoppingApiEnvelope<ShoppingProductDTO[]>>('/api/shopping/viral');
          assert.equal(viralRes.status, 200);
          assert.equal(viralRes.json?.success, true);
          const viralData = viralRes.json?.data ?? [];
          assert.ok(
            viralData.some((p) => p.productId === '9309001'),
            'Expected seeded viral product 9309001 in /api/shopping/viral'
          );
          for (const item of viralData) {
            assertShoppingProductDTO(item, 'T3-09 viral');
          }
          assertShoppingResponseMeta(viralRes.json?.meta, { context: 'T3-09 viral' });
          assertNoForbiddenMockData(viralRes.text, 'T3-09 viral');

          ui.setApiTarget(env.baseUrl);
          try {
            await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
              await page.goto(`${ui.nextBaseUrl}/`, { waitUntil: 'networkidle2' });
              assertNoForbiddenMockData(await page.content(), 'T3-09 home seeded');
              await assertZeroOverflow(page, 'T3-09 home');

              await Promise.all([
                page.waitForNavigation({ waitUntil: 'networkidle2' }),
                page.click('header nav a[href="/shopping"]'),
              ]);
              await waitForShoppingPageReady(page);
              const shoppingText = await page.evaluate(() => document.body.innerText ?? '');
              assert.ok(
                shoppingText.includes('바이럴 실데이터 상품 9309001'),
                'Expected seeded product 9309001 on /shopping after navigating from /'
              );
              await assertDisclosureVisible(page);
              await assertOutboundNewTabLink(page);
              assertNoForbiddenMockData(await page.content(), 'T3-09 shopping seeded');
              assertTelemetryClean(telemetry);
            });
          } finally {
            ui.setApiTarget(ctx.baseUrl);
          }
        }
      );

      // Part 2: empty unconfigured state shows zero fake DEFAULT_SHOPPING_ITEMS
      await ctx.withIsolatedEnv(
        {
          serverMode: 'unconfigured',
          dbCoupangSettings: null,
        },
        async (env) => {
          const viralEmptyRes = await env
            .createClient()
            .get<ShoppingApiEnvelope<ShoppingProductDTO[]>>('/api/shopping/viral');
          assert.equal(viralEmptyRes.status, 200);
          assert.deepEqual(viralEmptyRes.json?.data, []);
          assert.equal(viralEmptyRes.json?.meta?.source, 'empty');
          assert.equal(viralEmptyRes.json?.meta?.isConfigured, false);
          assertNoForbiddenMockData(viralEmptyRes.text, 'T3-09 viral empty');

          ui.setApiTarget(env.baseUrl);
          try {
            await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
              await page.goto(`${ui.nextBaseUrl}/`, { waitUntil: 'networkidle2' });
              assertNoForbiddenMockData(await page.evaluate(() => document.body.innerText ?? ''));

              await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
              await waitForShoppingPageReady(page);
              assertNoForbiddenMockData(await page.content(), 'T3-09 shopping empty');
              const cardCount = await page.evaluate(
                () => document.querySelectorAll('a[href*="coupang.com"]').length
              );
              assert.equal(cardCount, 0, 'Unconfigured /shopping must render 0 Coupang product cards');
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
    id: 'T3-10',
    tier: 3,
    feature: 'SF9',
    name: 'Multi-page pagination + category + discount sort across pages',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'empty',
          dbCoupangSettings: { accessKey: 'K_PG', secretKey: 'S_PG' },
        },
        async (env) => {
          for (let i = 1; i <= 25; i++) {
            env.db.seedShoppingProduct({
              coupangProductId: String(9310000 + i),
              mallCategory: 'digital',
              productName: `디지털 할인 상품 ${i}`,
              productPrice: 20000 + i * 100,
              discountRate: 10 + ((i * 3) % 70),
              productUrl: `https://www.coupang.com/vp/products/${9310000 + i}`,
            });
          }

          const client = env.createClient();
          const p1 = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
            '/api/shopping/products?category=digital&sort=discount&page=1&limit=10'
          );
          const p2 = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
            '/api/shopping/products?category=digital&sort=discount&page=2&limit=10'
          );
          const p3 = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
            '/api/shopping/products?category=digital&sort=discount&page=3&limit=10'
          );

          assert.equal(p1.status, 200);
          assert.equal(p2.status, 200);
          assert.equal(p3.status, 200);

          const d1 = p1.json?.data ?? [];
          const d2 = p2.json?.data ?? [];
          const d3 = p3.json?.data ?? [];
          assert.equal(d1.length, 10);
          assert.equal(d2.length, 10);
          assert.equal(d3.length, 5);
          assert.equal(p1.json?.meta?.hasMore, true);
          assert.equal(p2.json?.meta?.hasMore, true);
          assert.equal(p3.json?.meta?.hasMore, false);

          const allIds = [...d1, ...d2, ...d3].map((x) => x.productId);
          assert.equal(new Set(allIds).size, 25, 'Zero overlap across pages');

          const allDiscounts = [...d1, ...d2, ...d3].map((x) => x.discountRate);
          for (let i = 1; i < allDiscounts.length; i++) {
            assert.ok(
              allDiscounts[i]! <= allDiscounts[i - 1]!,
              `Global discount sort violated across pages at index ${i}: ${allDiscounts}`
            );
          }
          for (const item of [...d1, ...d2, ...d3]) {
            assertShoppingProductDTO(item, 'T3-10');
          }
        }
      );
    },
  },
];
