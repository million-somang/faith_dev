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

export const tier4Tests: TestCase[] = [
  {
    id: 'T4-01',
    tier: 4,
    feature: 'SF6',
    name: 'Desktop 1280x800 Full Shopping Discovery & Outbound Conversion',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'healthy',
          dbCoupangSettings: { accessKey: 'K_T401', secretKey: 'S_T401' },
        },
        async (env) => {
          const seededId = env.db.seedShoppingProduct({
            coupangProductId: '9401001',
            mallCategory: 'digital',
            displaySection: 'general',
            productName: '데스크톱 여정 무선충전기 9401001',
            productPrice: 36900,
            originalPrice: 49900,
            discountRate: 26,
            isRocket: true,
            isFreeShipping: true,
            isPinned: true,
            clickCount: 0,
            productImage: `${env.gateway?.baseUrl}/mock-images/9401001.svg`,
            productUrl: 'https://www.coupang.com/vp/products/9401001',
          });
          ui.setApiTarget(env.baseUrl);
          try {
            await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
              await page.goto(`${ui.nextBaseUrl}/`, { waitUntil: 'networkidle2' });
              await Promise.all([
                page.waitForNavigation({ waitUntil: 'networkidle2' }),
                page.click('header nav a[href="/shopping"]'),
              ]);
              assert.equal(await page.evaluate(() => window.location.pathname), '/shopping');
              await waitForShoppingPageReady(page);
              await assertMaxW6xlAligned(page);
              await assertDisclosureVisible(page);
              await assertOutboundNewTabLink(page);
              assertNoForbiddenMockData(await page.content(), 'T4-01 initial');

              const inputSel = await findVisibleSearchInputSelector(page);
              const searchResp = page.waitForResponse(
                (r) => r.url().includes('/api/shopping/products'),
                { timeout: 8000 }
              );
              await page.click(inputSel, { clickCount: 3 });
              await page.type(inputSel, '무선충전기');
              await page.keyboard.press('Enter');
              await searchResp;

              await page.waitForFunction(
                () => Boolean(document.querySelector('a[target="_blank"][href*="9401001"]')),
                { timeout: 8000 }
              );

              const clickApi = page.waitForResponse(
                (r) => r.url().includes('/api/shopping/click') && r.request().method() === 'POST',
                { timeout: 8000 }
              );
              const targetPromise = page
                .browserContext()
                .waitForTarget((t) => t.opener() === page.target(), { timeout: 8000 });
              await page.click('a[target="_blank"][href*="9401001"]');
              const clickRes = await clickApi;
              assert.equal(clickRes.status(), 200);
              const newTarget = await targetPromise;
              assert.ok(newTarget.url().includes('coupang.com'));
              const newPage = await newTarget.page().catch(() => null);
              if (newPage && !newPage.isClosed()) await newPage.close().catch(() => {});

              assert.equal(env.db.getProductClickCount({ id: seededId }), 1);
              await assertZeroOverflow(page, 'T4-01');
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
    id: 'T4-02',
    tier: 4,
    feature: 'SF9',
    name: 'Mobile 375x812 Portal Tab Navigation, 1.2x Font Scaling & Filter Flow',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 375, height: 812 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/`, { waitUntil: 'networkidle2' });
        await assertZeroOverflow(page, 'T4-02 home');

        await Promise.all([
          page.waitForNavigation({ waitUntil: 'networkidle2' }),
          page.click('.mobile-tab-bar a[href="/shopping"], nav[aria-label="하단 네비게이션 바"] a[href="/shopping"]'),
        ]);
        assert.equal(await page.evaluate(() => window.location.pathname), '/shopping');
        await waitForShoppingPageReady(page);
        await new Promise((r) => setTimeout(r, 300));

        const tabBounds = await page.evaluate(() => {
          const el = document.querySelector<HTMLAnchorElement>('.mobile-tab-bar a[href="/shopping"]');
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return {
            left: r.left,
            right: r.right,
            paddingBottom: parseFloat(window.getComputedStyle(document.body).paddingBottom || '0'),
          };
        });
        assert.ok(tabBounds && tabBounds.left >= -2 && tabBounds.right <= 377);
        assert.ok(tabBounds.paddingBottom >= 64);

        const inputSel = await findVisibleSearchInputSelector(page);
        const searchResp = page.waitForResponse(
          (r) => r.url().includes('/api/shopping/products'),
          { timeout: 8000 }
        );
        await page.click(inputSel, { clickCount: 3 });
        await page.type(inputSel, '키보드');
        await page.keyboard.press('Enter');
        await searchResp;

        await assertDisclosureVisible(page);
        await assertZeroOverflow(page, 'T4-02 /shopping');
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T4-03',
    tier: 4,
    feature: 'SF5',
    name: 'Unconfigured / Empty State & Zero-Mock Invariant (Desktop & Mobile)',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ctx.withIsolatedEnv(
        {
          serverMode: 'unconfigured',
          dbCoupangSettings: null,
        },
        async (env) => {
          ui.setApiTarget(env.baseUrl);
          try {
            for (const viewport of [
              { width: 1280, height: 800 },
              { width: 375, height: 812 },
            ]) {
              await ui.withPage({ viewport }, async (page, telemetry) => {
                await page.goto(`${ui.nextBaseUrl}/`, { waitUntil: 'networkidle2' });
                assertNoForbiddenMockData(await page.evaluate(() => document.body.innerText ?? ''));

                await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
                await waitForShoppingPageReady(page);
                await assertDisclosureVisible(page);
                assertNoForbiddenMockData(await page.content(), `T4-03 ${viewport.width}`);
                const cardCount = await page.evaluate(
                  () => document.querySelectorAll('a[target="_blank"][href*="coupang.com"]').length
                );
                assert.equal(cardCount, 0, 'Unconfigured empty DB must render 0 product cards');
                await assertZeroOverflow(page, `T4-03 ${viewport.width}`);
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
    id: 'T4-04',
    tier: 4,
    feature: 'SF8',
    name: 'Upstream 502/503 Failure & Recovery Banner Workflow (Desktop & Mobile)',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'error_502',
          dbCoupangSettings: { accessKey: 'K_T404', secretKey: 'S_T404' },
        },
        async (env) => {
          ui.setApiTarget(env.baseUrl);
          try {
            // Mobile check under 502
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
              assertNoForbiddenMockData(await page.content());
              await assertZeroOverflow(page, 'T4-04 mobile 502');
              assertTelemetryClean(telemetry, ['/api/shopping/']);
            });

            // Desktop check 502 -> switch healthy -> Retry recovers
            await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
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
              await assertZeroOverflow(page, 'T4-04 desktop 502');

              env.gateway?.setMode('healthy');
              const clickedRetry = await page.evaluate(() => {
                const btn = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
                  (b) => /다시\s*시도|재시도|다시\s*불러오기/.test(b.textContent ?? '')
                );
                if (!btn) return false;
                btn.click();
                return true;
              });
              assert.ok(clickedRetry, 'Retry button must be clickable');

              await page.waitForFunction(
                () => document.querySelectorAll('a[target="_blank"][href*="coupang.com"]').length > 0,
                { timeout: 10000 }
              );
              await assertZeroOverflow(page, 'T4-04 desktop recovered');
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
    id: 'T4-05',
    tier: 4,
    feature: 'SF5',
    name: 'Hybrid DB + Goldbox + Hidden/Soft-Deleted Exclusion + Pagination',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'healthy',
          dbCoupangSettings: { accessKey: 'K_T405', secretKey: 'S_T405' },
        },
        async (env) => {
          env.db.seedShoppingProduct({
            coupangProductId: '9405001',
            displaySection: 'general',
            productName: 'T405 핀 고정 활성 상품',
            productPrice: 31000,
            isPinned: true,
            badgeTag: 'MD픽',
            sortOrder: 1,
            productImage: `${env.gateway?.baseUrl}/mock-images/9405001.svg`,
            productUrl: 'https://www.coupang.com/vp/products/9405001',
          });
          env.db.seedShoppingProduct({
            coupangProductId: '9405002',
            displaySection: 'general',
            status: 'hidden',
            productName: 'T405 숨김처리 금지상품',
            productPrice: 12000,
            productUrl: 'https://www.coupang.com/vp/products/9405002',
          });
          env.db.seedShoppingProduct({
            coupangProductId: '9405003',
            displaySection: 'general',
            status: 'active',
            isDeleted: 1,
            deletedAt: '2026-12-01T00:00:00Z',
            productName: 'T405 소프트삭제 금지상품',
            productPrice: 13000,
            productUrl: 'https://www.coupang.com/vp/products/9405003',
          });
          for (let i = 1; i <= 24; i++) {
            env.db.seedShoppingProduct({
              coupangProductId: String(9405100 + i),
              displaySection: 'general',
              productName: `T405 카탈로그 상품 ${String(i).padStart(2, '0')}`,
              productPrice: 15000 + i * 500,
              sortOrder: 10 + i,
              productImage: `${env.gateway?.baseUrl}/mock-images/cat-${i}.svg`,
              productUrl: `https://www.coupang.com/vp/products/${9405100 + i}`,
            });
          }

          ui.setApiTarget(env.baseUrl);
          try {
            await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
              await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
              await waitForShoppingPageReady(page);
              const bodyText = await page.evaluate(() => document.body.innerText ?? '');
              assert.ok(bodyText.includes('T405 핀 고정 활성 상품'));
              assert.ok(!bodyText.includes('T405 숨김처리 금지상품'));
              assert.ok(!bodyText.includes('T405 소프트삭제 금지상품'));
              assert.ok(/골드박스/.test(bodyText));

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
              assert.ok(clickedMore, 'Expected Load More button on /shopping');
              await loadMoreResp;
              await new Promise((r) => setTimeout(r, 250));

              const dupCheck = await page.evaluate(() => {
                const hrefs = Array.from(
                  document.querySelectorAll<HTMLAnchorElement>('main a[target="_blank"][href*="9405"]')
                ).map((a) => a.href);
                return { total: hrefs.length, unique: new Set(hrefs).size };
              });
              assert.equal(dupCheck.total, dupCheck.unique, 'Zero duplicate items after pagination');
              await assertZeroOverflow(page, 'T4-05');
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
    id: 'T4-06',
    tier: 4,
    feature: 'SF5',
    name: 'Real-Environment Coupang Credential Probe (Acceptance Gate)',
    run: async (ctx) => {
      const hasHostKeys = Boolean(
        (process.env.COUPANG_ACCESS_KEY ?? '').trim() &&
          (process.env.COUPANG_SECRET_KEY ?? '').trim()
      );

      await ctx.withIsolatedEnv(
        {
          serverMode: 'real_env_probe',
          dbCoupangSettings: null,
        },
        async (env) => {
          const client = env.createClient();
          const goldRes = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
            '/api/shopping/goldbox'
          );
          assertNoForbiddenMockData(goldRes.text, 'T4-06 probe goldbox');
          assert.ok(
            goldRes.status === 200 || goldRes.status === 502 || goldRes.status === 503,
            `Unexpected status ${goldRes.status} during probe goldbox`
          );

          const serverConfigured =
            goldRes.status !== 200 ? true : Boolean(goldRes.json?.meta?.isConfigured);
          if (hasHostKeys && goldRes.status === 200) {
            assert.equal(
              goldRes.json?.meta?.isConfigured,
              true,
              'Host env Coupang keys present; server must report isConfigured=true'
            );
          }

          const searchRes = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
            `/api/shopping/products?keyword=${encodeURIComponent('노트북')}`
          );
          assertNoForbiddenMockData(searchRes.text, 'T4-06 probe search');
          assert.ok(
            searchRes.status === 200 || searchRes.status === 502 || searchRes.status === 503,
            `Unexpected status ${searchRes.status} during probe search`
          );

          if (!serverConfigured) {
            console.log(
              '  [Probe] Real Coupang API keys absent (.env & process.env); verified unconfigured honest empty-state handling instead of mock fallback'
            );
            assert.equal(goldRes.status, 200);
            assert.deepEqual(goldRes.json?.data, []);
            assert.equal(goldRes.json?.meta?.isConfigured, false);
            assert.equal(goldRes.json?.meta?.source, 'empty');
            assertShoppingResponseMeta(goldRes.json?.meta, { context: 'T4-06 unconfigured goldbox' });

            assert.equal(searchRes.status, 200);
            assert.deepEqual(searchRes.json?.data, []);
            assert.equal(searchRes.json?.meta?.isConfigured, false);
            assert.equal(searchRes.json?.meta?.source, 'empty');
            assertShoppingResponseMeta(searchRes.json?.meta, {
              expectPagination: true,
              context: 'T4-06 unconfigured search',
            });
            return;
          }

          console.log(
            '  [Probe] Real Coupang API keys active on server; verified live probe contracts...'
          );
          if (goldRes.status === 200) {
            assert.ok(Array.isArray(goldRes.json?.data));
            for (const item of goldRes.json.data) {
              assertShoppingProductDTO(item, 'T4-06 live goldbox');
            }
            assertShoppingResponseMeta(goldRes.json?.meta, { context: 'T4-06 live goldbox' });
          } else {
            assert.equal(goldRes.json?.success, false);
            console.log(
              `  [Probe] Live Coupang goldbox returned ${goldRes.status}: ${JSON.stringify(goldRes.json?.error ?? goldRes.text)}`
            );
          }

          if (searchRes.status === 200) {
            assert.ok(Array.isArray(searchRes.json?.data));
            for (const item of searchRes.json.data) {
              assertShoppingProductDTO(item, 'T4-06 live search');
            }
            assertShoppingResponseMeta(searchRes.json?.meta, {
              expectPagination: true,
              context: 'T4-06 live search',
            });
          } else {
            assert.equal(searchRes.json?.success, false);
            console.log(
              `  [Probe] Live Coupang search returned ${searchRes.status}: ${JSON.stringify(searchRes.json?.error ?? searchRes.text)}`
            );
          }
        }
      );
    },
  },
];
