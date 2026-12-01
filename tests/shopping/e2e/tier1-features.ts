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
  ShoppingCategoryDTO,
  ShoppingProductDTO,
  TestCase,
} from './types.js';

async function waitForShoppingPageReady(page: Page): Promise<void> {
  await page.waitForFunction(
    () => {
      const bodyText = document.body?.innerText ?? '';
      return bodyText.trim().length > 0;
    },
    { timeout: 10000 }
  );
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
    .catch(() => {
      // Allow assertions below to surface exact missing UI state
    });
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
  assert.ok(selector, 'Visible shopping search input not found on /shopping');
  return selector;
}

export const tier1Tests: TestCase[] = [
  // ================= SF1: Portal Navigation & /shopping Entry =================
  {
    id: 'T1-F1-01',
    tier: 1,
    feature: 'SF1',
    name: 'Desktop navbar renders /shopping link with Korean label',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/`, { waitUntil: 'networkidle2' });
        const linkInfo = await page.evaluate(() => {
          const anchor = document.querySelector<HTMLAnchorElement>('header nav a[href="/shopping"]');
          if (!anchor) return null;
          const rect = anchor.getBoundingClientRect();
          return {
            text: (anchor.textContent ?? '').trim(),
            width: rect.width,
            height: rect.height,
          };
        });
        assert.ok(linkInfo, 'header nav a[href="/shopping"] must exist on desktop');
        assert.ok(linkInfo.width > 0 && linkInfo.height > 0, 'Desktop /shopping nav link must be visible');
        assert.ok(linkInfo.text.includes('쇼핑'), `Expected Korean label "쇼핑", got "${linkInfo.text}"`);
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T1-F1-02',
    tier: 1,
    feature: 'SF1',
    name: 'Clicking desktop navbar /shopping navigates cleanly',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/`, { waitUntil: 'networkidle2' });
        await Promise.all([
          page.waitForNavigation({ waitUntil: 'networkidle2' }),
          page.click('header nav a[href="/shopping"]'),
        ]);
        const pathname = await page.evaluate(() => window.location.pathname);
        assert.equal(pathname, '/shopping');
        await waitForShoppingPageReady(page);
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T1-F1-03',
    tier: 1,
    feature: 'SF1',
    name: 'Mobile tab bar renders & highlights /shopping',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 375, height: 812 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/`, { waitUntil: 'networkidle2' });
        const homeTab = await page.evaluate(() => {
          const nav = document.querySelector('.mobile-tab-bar, nav[aria-label="하단 네비게이션 바"]');
          if (!nav) return null;
          const style = window.getComputedStyle(nav);
          const link = nav.querySelector('a[href="/shopping"]');
          return {
            display: style.display,
            hasLink: Boolean(link),
            label: link?.textContent?.trim() ?? '',
          };
        });
        assert.ok(homeTab, 'Mobile tab bar must exist at 375x812');
        assert.notEqual(homeTab.display, 'none', 'Mobile tab bar must be visible at 375x812');
        assert.ok(homeTab.hasLink, 'Mobile tab bar must contain a[href="/shopping"]');

        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        const activeTab = await page.evaluate(() => {
          const link = document.querySelector<HTMLAnchorElement>(
            '.mobile-tab-bar a[href="/shopping"], nav[aria-label="하단 네비게이션 바"] a[href="/shopping"]'
          );
          if (!link) return null;
          return {
            className: link.className,
            ariaCurrent: link.getAttribute('aria-current'),
          };
        });
        assert.ok(activeTab, 'Shopping tab link must exist on /shopping');
        assert.ok(
          activeTab.className.includes('active') || activeTab.ariaCurrent === 'page',
          `Expected /shopping mobile tab to be active, got class="${activeTab.className}"`
        );
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T1-F1-04',
    tier: 1,
    feature: 'SF1',
    name: 'Homepage shortcuts & footer include /shopping entry',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/`, { waitUntil: 'networkidle2' });
        const entries = await page.evaluate(() => ({
          shortcut: Boolean(
            document.querySelector('nav[aria-label="주요 서비스 바로가기"] a[href="/shopping"]')
          ),
          footer: Boolean(document.querySelector('footer a[href="/shopping"]')),
        }));
        assert.ok(entries.shortcut, 'Homepage shortcut nav must include a[href="/shopping"]');
        assert.ok(entries.footer, 'PortalFooter must include a[href="/shopping"]');
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T1-F1-05',
    tier: 1,
    feature: 'SF1',
    name: 'Core XML sitemap includes /shopping',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      const client = ctx.createClient(ui.nextBaseUrl);
      const res = await client.get('/sitemaps/core.xml');
      assert.equal(res.status, 200, `Expected 200 for /sitemaps/core.xml, got ${res.status}`);
      const contentType = res.headers.get('content-type') ?? '';
      assert.ok(
        contentType.toLowerCase().includes('xml'),
        `Expected XML content-type, got "${contentType}"`
      );
      assert.ok(
        res.text.includes('/shopping</loc>'),
        'Core sitemap must include /shopping <loc> entry'
      );
    },
  },

  // ================= SF2: /shopping Page Layout, max-w-6xl & Hero Search =================
  {
    id: 'T1-F2-01',
    tier: 1,
    feature: 'SF2',
    name: '/shopping returns 200 inside portal shell',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
        const res = await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        assert.equal(res?.status(), 200, 'Expected HTTP 200 for /shopping');
        await waitForShoppingPageReady(page);
        const shell = await page.evaluate(() => ({
          title: document.title.trim(),
          hasHeader: Boolean(document.querySelector('header')),
          hasFooter: Boolean(document.querySelector('footer')),
        }));
        assert.ok(shell.title.length > 0, 'Expected non-empty <title> on /shopping');
        assert.ok(shell.hasHeader, 'Expected <header> (PortalNavbar) on /shopping');
        assert.ok(shell.hasFooter, 'Expected <footer> (PortalFooter) on /shopping');
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T1-F2-02',
    tier: 1,
    feature: 'SF2',
    name: '/shopping root container aligns with max-w-6xl navbar',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        await waitForShoppingPageReady(page);
        await assertMaxW6xlAligned(page);
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T1-F2-03',
    tier: 1,
    feature: 'SF2',
    name: 'Hero & keyword search input visible and triggers products API',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        await waitForShoppingPageReady(page);

        const inputSel = await findVisibleSearchInputSelector(page);
        const top = await page.$eval(inputSel, (el) => el.getBoundingClientRect().top);
        assert.ok(top >= 0 && top < 800, `Search input should be above fold, got top=${top}`);

        const responsePromise = page.waitForResponse(
          (res) =>
            res.url().includes('/api/shopping/products') &&
            decodeURIComponent(res.url()).includes('무선충전기'),
          { timeout: 10000 }
        );
        await page.click(inputSel, { clickCount: 3 });
        await page.type(inputSel, '무선충전기');
        await page.keyboard.press('Enter');
        const apiRes = await responsePromise;
        assert.equal(apiRes.status(), 200);
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T1-F2-04',
    tier: 1,
    feature: 'SF2',
    name: 'Keyword search renders matching product cards and excludes unrelated items',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        await waitForShoppingPageReady(page);
        const inputSel = await findVisibleSearchInputSelector(page);

        const responsePromise = page.waitForResponse(
          (res) =>
            res.url().includes('/api/shopping/products') &&
            decodeURIComponent(res.url()).includes('무선충전기'),
          { timeout: 10000 }
        );
        await page.click(inputSel, { clickCount: 3 });
        await page.type(inputSel, '무선충전기');
        await page.keyboard.press('Enter');
        await responsePromise;
        await page.waitForFunction(
          () => (document.body.innerText || '').includes('무선충전기'),
          { timeout: 8000 }
        );

        const cardSummary = await page.evaluate(() => {
          const scoped = Array.from(
            document.querySelectorAll('section[aria-label*="상품 목록"] a[target="_blank"][href*="coupang.com"]')
          );
          const cards =
            scoped.length > 0
              ? scoped
              : Array.from(
                  document.querySelectorAll('a[target="_blank"][href*="coupang.com"]')
                ).filter(
                  (a) => !a.closest('section[aria-label*="골드"]') && !a.closest('[data-section="goldbox"]')
                );
          const cardTexts = cards.map((c) => (c.textContent ?? '').trim());
          const allText = cardTexts.join('\n');
          const hasImg = cards.some((c) => Boolean(c.querySelector('img')));
          return { count: cards.length, cardTexts, allText, hasImg };
        });

        assert.ok(cardSummary.count >= 1, 'Expected at least 1 product card matching 무선충전기');
        assert.ok(
          cardSummary.cardTexts.every((t) => t.includes('무선충전기')),
          `Every rendered card must match search keyword 무선충전기; got: ${JSON.stringify(cardSummary.cardTexts)}`
        );
        for (const unrelated of ['에어프라이어', '기계식 키보드', '수건', '커피', '큐레이션 표준 상품']) {
          assert.ok(
            !cardSummary.allText.includes(unrelated),
            `Unrelated catalog item "${unrelated}" must be excluded from 무선충전기 search results`
          );
        }
        assert.ok(cardSummary.allText.includes('원'), 'Matching card must display Korean price (원)');
        assert.ok(cardSummary.hasImg, 'Matching card must include an <img>');
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T1-F2-05',
    tier: 1,
    feature: 'SF2',
    name: 'Product grid uses multi-col layout on desktop & compact grid on mobile',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        await waitForShoppingPageReady(page);
        const desktopFirstRow = await page.evaluate(() => {
          const cards = Array.from(
            document.querySelectorAll<HTMLElement>(
              'section[aria-label*="상품 목록"] a[target="_blank"][href*="coupang.com"]'
            )
          )
            .map((a) => (a.closest('article, li, [class*="card"]') as HTMLElement | null) ?? a)
            .map((el) => el.getBoundingClientRect())
            .filter((r) => r.width > 100 && r.height > 100);
          if (cards.length < 3) return { count: cards.length, firstRowCount: 0 };
          const minTop = Math.min(...cards.map((r) => r.top));
          const row = cards.filter((r) => Math.abs(r.top - minTop) <= 24);
          return { count: cards.length, firstRowCount: row.length };
        });
        assert.ok(
          desktopFirstRow.firstRowCount >= 2,
          `Expected multi-column desktop row, got ${desktopFirstRow.firstRowCount} items on first row`
        );
        assertTelemetryClean(telemetry);
      });

      await ui.withPage({ viewport: { width: 375, height: 812 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        await waitForShoppingPageReady(page);
        const mobileFirstRow = await page.evaluate(() => {
          const cards = Array.from(
            document.querySelectorAll<HTMLElement>(
              'section[aria-label*="상품 목록"] a[target="_blank"][href*="coupang.com"]'
            )
          )
            .map((a) => (a.closest('article, li, [class*="card"]') as HTMLElement | null) ?? a)
            .map((el) => el.getBoundingClientRect())
            .filter((r) => r.width > 80 && r.height > 80);
          if (cards.length === 0) return { firstRowCount: 0 };
          const minTop = Math.min(...cards.map((r) => r.top));
          const row = cards.filter((r) => Math.abs(r.top - minTop) <= 24);
          return { firstRowCount: row.length };
        });
        assert.ok(
          mobileFirstRow.firstRowCount >= 1 && mobileFirstRow.firstRowCount <= 2,
          `Expected 1-2 columns on mobile 375px, got ${mobileFirstRow.firstRowCount}`
        );
        await assertZeroOverflow(page, 'T1-F2-05 mobile');
        assertTelemetryClean(telemetry);
      });
    },
  },

  // ================= SF3: Category Tabs, Sorting & Rocket Filter =================
  {
    id: 'T1-F3-01',
    tier: 1,
    feature: 'SF3',
    name: 'GET /api/shopping/categories matches contract',
    run: async (ctx) => {
      const client = ctx.createClient();
      const res = await client.get<ShoppingApiEnvelope<ShoppingCategoryDTO[]>>(
        '/api/shopping/categories'
      );
      assert.equal(res.status, 200);
      assert.equal(res.json?.success, true);
      assert.equal(res.json?.status, 'success');
      assert.ok(Array.isArray(res.json?.data), 'categories data must be array');
      assert.ok(res.json.data.length >= 4, 'Expected at least 4 categories');
      for (const cat of res.json.data) {
        assert.equal(typeof cat.id, 'string');
        assert.ok(cat.id.length > 0);
        assert.equal(typeof cat.name, 'string');
        assert.ok(cat.name.length > 0);
        assert.equal(typeof cat.icon, 'string');
        assert.ok(
          Number.isInteger(cat.coupangCategoryId),
          `coupangCategoryId must be integer, got ${String(cat.coupangCategoryId)}`
        );
      }
    },
  },
  {
    id: 'T1-F3-02',
    tier: 1,
    feature: 'SF3',
    name: 'Category filter (?category=digital) returns only matching mallCategory',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'empty',
          dbCoupangSettings: { accessKey: 'K_CAT', secretKey: 'S_CAT' },
        },
        async (env) => {
          env.db.seedShoppingProduct({
            coupangProductId: '9100001',
            mallCategory: 'digital',
            productName: '디지털 테스트 키보드',
            productPrice: 45000,
            productUrl: 'https://www.coupang.com/vp/products/9100001',
          });
          env.db.seedShoppingProduct({
            coupangProductId: '9100002',
            mallCategory: 'food',
            productName: '식품 테스트 원두',
            productPrice: 15000,
            productUrl: 'https://www.coupang.com/vp/products/9100002',
          });

          const res = await env
            .createClient()
            .get<ShoppingApiEnvelope<ShoppingProductDTO[]>>('/api/shopping/products?category=digital');
          assert.equal(res.status, 200);
          const list = res.json?.data ?? [];
          assert.ok(list.length >= 1, 'Expected at least 1 digital product');
          for (const item of list) {
            assertShoppingProductDTO(item, 'T1-F3-02');
            assert.equal(item.mallCategory, 'digital');
          }
        }
      );
    },
  },
  {
    id: 'T1-F3-03',
    tier: 1,
    feature: 'SF3',
    name: 'Sort modes (price_asc, price_desc, discount, rating) sort monotonically',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'empty',
          dbCoupangSettings: { accessKey: 'K_SORT', secretKey: 'S_SORT' },
        },
        async (env) => {
          const items = [
            { id: '9101001', price: 50000, disc: 10, rating: 4.1 },
            { id: '9101002', price: 15000, disc: 45, rating: 4.9 },
            { id: '9101003', price: 80000, disc: 25, rating: 4.4 },
            { id: '9101004', price: 30000, disc: 60, rating: 4.7 },
          ];
          for (const it of items) {
            env.db.seedShoppingProduct({
              coupangProductId: it.id,
              mallCategory: 'digital',
              productName: `정렬 테스트 상품 ${it.id}`,
              productPrice: it.price,
              originalPrice: Math.round(it.price / (1 - it.disc / 100)),
              discountRate: it.disc,
              rating: it.rating,
              productUrl: `https://www.coupang.com/vp/products/${it.id}`,
            });
          }

          const client = env.createClient();
          const asc = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
            '/api/shopping/products?sort=price_asc'
          );
          assert.equal(asc.status, 200);
          const ascPrices = (asc.json?.data ?? []).map((x) => x.productPrice);
          assert.equal(ascPrices.length, 4);
          for (let i = 1; i < ascPrices.length; i++) {
            assert.ok(ascPrices[i]! >= ascPrices[i - 1]!, `price_asc violated: ${ascPrices}`);
          }

          const desc = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
            '/api/shopping/products?sort=price_desc'
          );
          assert.equal(desc.status, 200);
          const descPrices = (desc.json?.data ?? []).map((x) => x.productPrice);
          assert.equal(descPrices.length, 4, 'price_desc must return 4 seeded items');
          for (let i = 1; i < descPrices.length; i++) {
            assert.ok(descPrices[i]! <= descPrices[i - 1]!, `price_desc violated: ${descPrices}`);
          }

          const disc = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
            '/api/shopping/products?sort=discount'
          );
          assert.equal(disc.status, 200);
          const discRates = (disc.json?.data ?? []).map((x) => x.discountRate);
          assert.equal(discRates.length, 4, 'discount sort must return 4 seeded items');
          for (let i = 1; i < discRates.length; i++) {
            assert.ok(discRates[i]! <= discRates[i - 1]!, `discount sort violated: ${discRates}`);
          }

          const rat = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
            '/api/shopping/products?sort=rating'
          );
          assert.equal(rat.status, 200);
          const ratings = (rat.json?.data ?? []).map((x) => x.rating ?? 0);
          assert.equal(ratings.length, 4, 'rating sort must return 4 seeded items');
          for (let i = 1; i < ratings.length; i++) {
            assert.ok(ratings[i]! <= ratings[i - 1]!, `rating sort violated: ${ratings}`);
          }
        }
      );
    },
  },
  {
    id: 'T1-F3-04',
    tier: 1,
    feature: 'SF3',
    name: 'Rocket filter (?rocket=true and ?rocket=1) returns only Rocket items',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'empty',
          dbCoupangSettings: { accessKey: 'K_ROC', secretKey: 'S_ROC' },
        },
        async (env) => {
          env.db.seedShoppingProduct({
            coupangProductId: '9102001',
            productName: '로켓 상품 A',
            productPrice: 20000,
            isRocket: true,
            productUrl: 'https://www.coupang.com/vp/products/9102001',
          });
          env.db.seedShoppingProduct({
            coupangProductId: '9102002',
            productName: '일반 배송 상품 B',
            productPrice: 18000,
            isRocket: false,
            productUrl: 'https://www.coupang.com/vp/products/9102002',
          });

          const client = env.createClient();
          for (const param of ['true', '1']) {
            const res = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
              `/api/shopping/products?rocket=${param}`
            );
            assert.equal(res.status, 200);
            const list = res.json?.data ?? [];
            assert.ok(list.length >= 1, `Expected Rocket item for rocket=${param}`);
            assert.ok(
              list.every((item) => item.isRocket === true),
              `All items must have isRocket=true for rocket=${param}`
            );
          }
        }
      );
    },
  },
  {
    id: 'T1-F3-05',
    tier: 1,
    feature: 'SF3',
    name: 'UI category tabs, sort selector, and Rocket toggle fire matching API queries',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        await waitForShoppingPageReady(page);

        // 1. Click a category tab in ShoppingFilterBar (excluding ShoppingHero #chips)
        const catRespPromise = page.waitForResponse(
          (res) => res.url().includes('/api/shopping/products') && res.url().includes('category='),
          { timeout: 8000 }
        );
        const clickedCat = await page.evaluate(() => {
          const filterRoot =
            document.querySelector('section[aria-label*="카테고리"], section[aria-label*="필터"]') ??
            document.querySelector('main');
          if (!filterRoot) return false;
          const btns = Array.from(filterRoot.querySelectorAll<HTMLButtonElement>('button')).filter(
            (b) => !b.closest('section[aria-label*="검색"]') && !(b.textContent ?? '').trim().startsWith('#')
          );
          const target = btns.find((b) =>
            /^(?:가전\s*·\s*디지털|생활\s*·\s*주방|식품\s*·\s*건강)$/.test(
              (b.textContent ?? '').trim()
            )
          );
          if (!target) return false;
          target.click();
          return true;
        });
        assert.ok(clickedCat, 'Expected clickable category tab button in filter bar on /shopping');
        const catResp = await catRespPromise;
        assert.equal(catResp.status(), 200);

        // 2. Toggle Rocket filter in ShoppingFilterBar
        const rocketRespPromise = page.waitForResponse(
          (res) => res.url().includes('/api/shopping/products') && res.url().includes('rocket=true'),
          { timeout: 8000 }
        );
        const clickedRocket = await page.evaluate(() => {
          const filterRoot =
            document.querySelector('section[aria-label*="카테고리"], section[aria-label*="필터"]') ??
            document.querySelector('main');
          if (!filterRoot) return false;
          const candidates = Array.from(
            filterRoot.querySelectorAll<HTMLElement>('button, label, input[type="checkbox"]')
          ).filter(
            (el) =>
              !el.closest('section[aria-label*="검색"]') && !(el.textContent ?? '').trim().startsWith('#')
          );
          const el =
            candidates.find((c) => c.matches('button[aria-pressed]') && /로켓/.test(c.textContent ?? '')) ??
            candidates.find((c) => /로켓배송만|로켓\s*필터/.test((c.textContent ?? '').trim()));
          if (!el) return false;
          el.click();
          return true;
        });
        assert.ok(clickedRocket, 'Expected Rocket filter control in filter bar on /shopping');
        const rocketResp = await rocketRespPromise;
        assert.equal(rocketResp.status(), 200);

        // 3. Change sort dropdown or sort button
        const sortRespPromise = page.waitForResponse(
          (res) => res.url().includes('/api/shopping/products') && res.url().includes('sort='),
          { timeout: 8000 }
        );
        const changedSort = await page.evaluate(() => {
          const select = document.querySelector<HTMLSelectElement>(
            'section[aria-label*="카테고리"] select[aria-label*="정렬"], main select[aria-label*="정렬"], main select'
          );
          if (select && select.options.length > 1) {
            const targetOpt =
              Array.from(select.options).find((o) => o.value === 'price_asc') ??
              select.options[1]!;
            select.value = targetOpt.value;
            select.dispatchEvent(new Event('change', { bubbles: true }));
            return true;
          }
          const filterRoot =
            document.querySelector('section[aria-label*="카테고리"], section[aria-label*="필터"]') ??
            document.querySelector('main');
          const sortBtn = filterRoot
            ? Array.from(filterRoot.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
                /낮은\s*가격|가격\s*낮은|할인/.test(b.textContent ?? '')
              )
            : null;
          if (sortBtn) {
            sortBtn.click();
            return true;
          }
          return false;
        });
        assert.ok(changedSort, 'Expected sort control (<select> or sort button) on /shopping');
        const sortResp = await sortRespPromise;
        assert.equal(sortResp.status(), 200);

        assertTelemetryClean(telemetry);
      });
    },
  },

  // ================= SF4: Goldbox, Viral & Best Product Sections =================
  {
    id: 'T1-F4-01',
    tier: 1,
    feature: 'SF4',
    name: 'GET /api/shopping/goldbox contract & healthy payload',
    run: async (ctx) => {
      const client = ctx.createClient();
      const res = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>('/api/shopping/goldbox');
      assert.equal(res.status, 200);
      assert.equal(res.json?.success, true);
      assert.equal(res.json?.status, 'success');
      assert.ok(Array.isArray(res.json?.data) && res.json.data.length >= 1, 'Expected goldbox items');
      for (const item of res.json.data) {
        assertShoppingProductDTO(item, 'T1-F4-01');
      }
      assertShoppingResponseMeta(res.json?.meta, { context: 'T1-F4-01' });
      assertNoForbiddenMockData(res.json);
    },
  },
  {
    id: 'T1-F4-02',
    tier: 1,
    feature: 'SF4',
    name: 'GET /api/shopping/viral preserves .data & DTO contract',
    run: async (ctx) => {
      const client = ctx.createClient();
      const res = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>('/api/shopping/viral');
      assert.equal(res.status, 200);
      assert.equal(res.json?.success, true);
      assert.equal(res.json?.status, 'success');
      assert.ok(Array.isArray(res.json?.data) && res.json.data.length >= 1, 'Expected viral items');
      for (const item of res.json.data) {
        assertShoppingProductDTO(item, 'T1-F4-02');
      }
      assertShoppingResponseMeta(res.json?.meta, { context: 'T1-F4-02' });
      assertNoForbiddenMockData(res.json);
    },
  },
  {
    id: 'T1-F4-03',
    tier: 1,
    feature: 'SF4',
    name: 'GET /api/shopping/best?categoryId=1016&limit=5 contract',
    run: async (ctx) => {
      const client = ctx.createClient();
      const res = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
        '/api/shopping/best?categoryId=1016&limit=5'
      );
      assert.equal(res.status, 200);
      assert.equal(res.json?.success, true);
      assert.ok(Array.isArray(res.json?.data) && res.json.data.length >= 1);
      assert.ok(res.json.data.length <= 5, `Expected <= 5 best items, got ${res.json.data.length}`);
      for (const item of res.json.data) {
        assertShoppingProductDTO(item, 'T1-F4-03');
      }
      assertShoppingResponseMeta(res.json?.meta, { context: 'T1-F4-03' });
    },
  },
  {
    id: 'T1-F4-04',
    tier: 1,
    feature: 'SF4',
    name: '/shopping renders dedicated Goldbox section distinct from main grid',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        await waitForShoppingPageReady(page);
        const sections = await page.evaluate(() => {
          const text = document.body.innerText ?? '';
          return {
            hasGoldboxHeading: /골드박스/.test(text),
            hasGoldboxItem: /게이밍 모니터|비타민|청소기/.test(text),
            totalCards: document.querySelectorAll('a[target="_blank"][href*="coupang.com"]').length,
          };
        });
        assert.ok(sections.hasGoldboxHeading, 'Expected 골드박스 section heading on /shopping');
        assert.ok(sections.hasGoldboxItem, 'Expected Goldbox product title rendered on /shopping');
        assert.ok(sections.totalCards >= 4, 'Expected Goldbox + main catalog cards rendered');
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T1-F4-05',
    tier: 1,
    feature: 'SF4',
    name: 'GET /api/shopping/products pagination meta contract',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'empty',
          dbCoupangSettings: { accessKey: 'K_PAGE', secretKey: 'S_PAGE' },
        },
        async (env) => {
          for (let i = 1; i <= 25; i++) {
            env.db.seedShoppingProduct({
              coupangProductId: String(9104000 + i),
              productName: `페이지네이션 상품 ${i}`,
              productPrice: 10000 + i * 1000,
              sortOrder: i,
              productUrl: `https://www.coupang.com/vp/products/${9104000 + i}`,
            });
          }
          const res = await env
            .createClient()
            .get<ShoppingApiEnvelope<ShoppingProductDTO[]>>('/api/shopping/products?page=1&limit=10');
          assert.equal(res.status, 200);
          assert.equal(res.json?.data?.length, 10);
          assertShoppingResponseMeta(res.json?.meta, {
            expectPagination: true,
            context: 'T1-F4-05',
          });
          assert.equal(res.json?.meta?.page, 1);
          assert.equal(res.json?.meta?.limit, 10);
          assert.ok((res.json?.meta?.total ?? 0) >= 25);
          assert.equal(res.json?.meta?.hasMore, true);
        }
      );
    },
  },

  // ================= SF5: Credential Resolution, DB Curation & No-Mock =================
  {
    id: 'T1-F5-01',
    tier: 1,
    feature: 'SF5',
    name: 'DB coupang_partner_settings overrides .env keys',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'healthy',
          dbCoupangSettings: { accessKey: 'DB_KEY_1', secretKey: 'DB_SEC_1', defaultSubId: 'dbsub' },
          coupangEnv: { accessKey: 'ENV_KEY_1', secretKey: 'ENV_SEC_1', trackingCode: 'envsub' },
        },
        async (env) => {
          env.gateway?.clearCapturedRequests();
          const res = await env.createClient().get('/api/shopping/goldbox');
          assert.equal(res.status, 200);
          const reqs = env.gateway?.getCapturedRequests() ?? [];
          assert.ok(reqs.length >= 1, 'Expected MockCoupangGateway to receive request');
          assert.ok(
            reqs.some((r) => (r.authorization ?? '').includes('access-key=DB_KEY_1')),
            `Expected DB_KEY_1 in Authorization header, got ${JSON.stringify(reqs.map((r) => r.authorization))}`
          );
        }
      );
    },
  },
  {
    id: 'T1-F5-02',
    tier: 1,
    feature: 'SF5',
    name: '.env COUPANG_* keys used when DB settings are empty',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'healthy',
          dbCoupangSettings: null,
          coupangEnv: { accessKey: 'ENV_KEY_2', secretKey: 'ENV_SEC_2', trackingCode: 'envsub2' },
        },
        async (env) => {
          env.gateway?.clearCapturedRequests();
          const res = await env
            .createClient()
            .get<ShoppingApiEnvelope<ShoppingProductDTO[]>>('/api/shopping/goldbox');
          assert.equal(res.status, 200);
          assert.equal(res.json?.meta?.isConfigured, true);
          const reqs = env.gateway?.getCapturedRequests() ?? [];
          assert.ok(reqs.length >= 1);
          assert.ok(
            reqs.some((r) => (r.authorization ?? '').includes('access-key=ENV_KEY_2')),
            `Expected ENV_KEY_2 in Authorization header`
          );
        }
      );
    },
  },
  {
    id: 'T1-F5-03',
    tier: 1,
    feature: 'SF5',
    name: 'Curated DB shopping_products served with curationPoint, badgeTag & isPinned',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'empty',
          dbCoupangSettings: { accessKey: 'K_CUR', secretKey: 'S_CUR' },
        },
        async (env) => {
          const seededId = env.db.seedShoppingProduct({
            coupangProductId: '9105001',
            productName: '큐레이션 핀 상품',
            productPrice: 39000,
            curationPoint: 'MD 강력 추천 가성비 제품',
            badgeTag: 'MD추천',
            isPinned: true,
            productUrl: 'https://www.coupang.com/vp/products/9105001',
          });
          const res = await env
            .createClient()
            .get<ShoppingApiEnvelope<ShoppingProductDTO[]>>('/api/shopping/products');
          assert.equal(res.status, 200);
          const found = (res.json?.data ?? []).find((p) => p.productId === '9105001');
          assert.ok(found, 'Expected seeded curated product in /api/shopping/products');
          assert.equal(found.id, seededId);
          assert.equal(found.curationPoint, 'MD 강력 추천 가성비 제품');
          assert.equal(found.badgeTag, 'MD추천');
          assert.equal(found.isPinned, true);
        }
      );
    },
  },
  {
    id: 'T1-F5-04',
    tier: 1,
    feature: 'SF5',
    name: 'In-memory TTL cache serves repeat requests without re-hitting upstream',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'healthy',
          dbCoupangSettings: { accessKey: 'K_TTL', secretKey: 'S_TTL' },
        },
        async (env) => {
          env.gateway?.clearCapturedRequests();
          const client = env.createClient();
          const first = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
            '/api/shopping/goldbox'
          );
          assert.equal(first.status, 200);
          const callsAfterFirst = env.gateway?.getCapturedRequests().length ?? 0;
          assert.equal(callsAfterFirst, 1, 'First call must hit upstream gateway once');

          const second = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(
            '/api/shopping/goldbox'
          );
          assert.equal(second.status, 200);
          const callsAfterSecond = env.gateway?.getCapturedRequests().length ?? 0;
          assert.equal(callsAfterSecond, 1, 'Second call must be served from cache without hitting gateway');
          assert.ok(
            second.json?.meta?.cached === true || second.json?.meta?.source === 'cache',
            `Expected cached=true or source='cache', got ${JSON.stringify(second.json?.meta)}`
          );
        }
      );
    },
  },
  {
    id: 'T1-F5-05',
    tier: 1,
    feature: 'SF5',
    name: 'Zero-Mock Invariant across all public shopping endpoints when unconfigured',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'unconfigured',
          dbCoupangSettings: null,
        },
        async (env) => {
          const client = env.createClient();
          for (const endpoint of [
            '/api/shopping/viral',
            '/api/shopping/goldbox',
            '/api/shopping/best?categoryId=1016&limit=5',
            '/api/shopping/products',
          ]) {
            const res = await client.get<ShoppingApiEnvelope<ShoppingProductDTO[]>>(endpoint);
            assert.equal(res.status, 200, `${endpoint} should return 200 empty state when unconfigured`);
            assert.deepEqual(res.json?.data, [], `${endpoint} must return [] with no mock data`);
            assertNoForbiddenMockData(res.text, endpoint);
          }
        }
      );
    },
  },

  // ================= SF6: Coupang Partners Disclosure & Outbound New-Tab Links =================
  {
    id: 'T1-F6-01',
    tier: 1,
    feature: 'SF6',
    name: 'Coupang Partners fee disclosure text visible on /shopping (Desktop)',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        await waitForShoppingPageReady(page);
        await assertDisclosureVisible(page);
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T1-F6-02',
    tier: 1,
    feature: 'SF6',
    name: 'Fee disclosure visible on mobile 375x812 without overflow',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 375, height: 812 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        await waitForShoppingPageReady(page);
        await assertDisclosureVisible(page);
        await assertZeroOverflow(page, 'T1-F6-02');
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T1-F6-03',
    tier: 1,
    feature: 'SF6',
    name: 'Outbound product links enforce target="_blank", rel="noopener", referrerPolicy="unsafe-url"',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        await waitForShoppingPageReady(page);
        await assertOutboundNewTabLink(page);
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T1-F6-04',
    tier: 1,
    feature: 'SF6',
    name: 'Outbound links point to valid Coupang URLs and never sample-*',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        await waitForShoppingPageReady(page);
        const badLinks = await page.evaluate(() => {
          const anchors = Array.from(document.querySelectorAll<HTMLAnchorElement>('main a'));
          return anchors
            .map((a) => a.getAttribute('href') ?? '')
            .filter(
              (href) =>
                href === '#' ||
                href.startsWith('javascript:') ||
                href.includes('sample-') ||
                (href.includes('coupang.com') && !/^https:\/\/(.*\.)?coupang\.com\//i.test(href))
            );
        });
        assert.deepEqual(badLinks, [], `Invalid outbound links found: ${JSON.stringify(badLinks)}`);
        const html = await page.content();
        assertNoForbiddenMockData(html, 'T1-F6-04');
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T1-F6-05',
    tier: 1,
    feature: 'SF6',
    name: 'Clicking product card opens new browser tab to Coupang URL',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        await waitForShoppingPageReady(page);

        const href = await page.$eval(
          'a[target="_blank"][href*="coupang.com"]',
          (el) => (el as HTMLAnchorElement).href
        );
        assert.match(href, /^https:\/\/(.*\.)?coupang\.com\//i);

        const browserCtx = page.browserContext();
        const targetPromise = browserCtx.waitForTarget((t) => t.opener() === page.target(), {
          timeout: 8000,
        });
        await page.click('a[target="_blank"][href*="coupang.com"]');
        const newTarget = await targetPromise;
        const newUrl = newTarget.url();
        assert.ok(
          newUrl.includes('coupang.com'),
          `Expected new tab URL to navigate to coupang.com, got ${newUrl}`
        );
        const newPage = await newTarget.page().catch(() => null);
        if (newPage && !newPage.isClosed()) {
          await newPage.close().catch(() => {});
        }
        assert.ok(page.url().includes('/shopping'), 'Original tab must remain on /shopping');
        assertTelemetryClean(telemetry);
      });
    },
  },

  // ================= SF7: Public Click Tracking & Deeplink Conversion API =================
  {
    id: 'T1-F7-01',
    tier: 1,
    feature: 'SF7',
    name: 'POST /api/shopping/click with { id } increments DB click_count',
    run: async (ctx) => {
      const seededId = ctx.db.seedShoppingProduct({
        coupangProductId: '9107001',
        productName: '클릭 추적 테스트 상품 ID',
        productPrice: 22000,
        clickCount: 0,
        productUrl: 'https://www.coupang.com/vp/products/9107001',
      });
      const res = await ctx.createClient().post<ShoppingApiEnvelope<{ recorded: boolean }>>(
        '/api/shopping/click',
        { id: seededId }
      );
      assert.equal(res.status, 200);
      assert.equal(res.json?.success, true);
      assert.equal(res.json?.data?.recorded, true);
      const count = ctx.db.getProductClickCount({ id: seededId });
      assert.equal(count, 1);
    },
  },
  {
    id: 'T1-F7-02',
    tier: 1,
    feature: 'SF7',
    name: 'POST /api/shopping/click with { productId } increments DB click_count',
    run: async (ctx) => {
      ctx.db.seedShoppingProduct({
        coupangProductId: '9107002',
        productName: '클릭 추적 테스트 상품 ProductId',
        productPrice: 31000,
        clickCount: 0,
        productUrl: 'https://www.coupang.com/vp/products/9107002',
      });
      const res = await ctx.createClient().post<ShoppingApiEnvelope<{ recorded: boolean }>>(
        '/api/shopping/click',
        { productId: '9107002' }
      );
      assert.equal(res.status, 200);
      assert.equal(res.json?.success, true);
      assert.equal(res.json?.data?.recorded, true);
      const count = ctx.db.getProductClickCount({ coupangProductId: '9107002' });
      assert.equal(count, 1);
    },
  },
  {
    id: 'T1-F7-03',
    tier: 1,
    feature: 'SF7',
    name: 'Browser product card click fires non-blocking POST /api/shopping/click',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'empty',
          dbCoupangSettings: { accessKey: 'K_CLK', secretKey: 'S_CLK' },
        },
        async (env) => {
          const seededId = env.db.seedShoppingProduct({
            coupangProductId: '9107003',
            productName: '브라우저 클릭 추적 상품 9107003',
            productPrice: 29900,
            clickCount: 0,
            isPinned: true,
            productImage: `${env.gateway?.baseUrl}/mock-images/click-9107003.svg`,
            productUrl: 'https://www.coupang.com/vp/products/9107003',
          });
          ui.setApiTarget(env.baseUrl);
          try {
            await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
              await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
              await waitForShoppingPageReady(page);

              const clickApiPromise = page.waitForResponse(
                (r) => r.url().includes('/api/shopping/click') && r.request().method() === 'POST',
                { timeout: 8000 }
              );
              const targetPromise = page
                .browserContext()
                .waitForTarget((t) => t.opener() === page.target(), { timeout: 8000 });

              await page.click('a[target="_blank"][href*="9107003"]');
              const clickApiRes = await clickApiPromise;
              assert.equal(clickApiRes.status(), 200);

              const newTarget = await targetPromise;
              const newPage = await newTarget.page().catch(() => null);
              if (newPage && !newPage.isClosed()) {
                await newPage.close().catch(() => {});
              }

              const count = env.db.getProductClickCount({ id: seededId });
              assert.equal(count, 1, 'Expected click_count in SQLite to increment to 1');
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
    id: 'T1-F7-04',
    tier: 1,
    feature: 'SF7',
    name: 'POST /api/shopping/deeplink converts Coupang URLs with explicit subId',
    run: async (ctx) => {
      ctx.gateway.clearCapturedRequests();
      const res = await ctx.createClient().post<
        ShoppingApiEnvelope<Array<{ originalUrl: string; shortenUrl: string; landingUrl: string }>>
      >('/api/shopping/deeplink', {
        urls: ['https://www.coupang.com/vp/products/9001001'],
        subId: 'e2esub',
      });
      assert.equal(res.status, 200);
      assert.equal(res.json?.success, true);
      const list = res.json?.data ?? [];
      assert.equal(list.length, 1);
      assert.equal(list[0]?.originalUrl, 'https://www.coupang.com/vp/products/9001001');
      assert.match(list[0]?.shortenUrl ?? '', /^https:\/\//);
      assert.match(list[0]?.landingUrl ?? '', /^https:\/\//);

      const reqs = ctx.gateway
        .getCapturedRequests()
        .filter((r) => r.path.endsWith('/deeplink'));
      assert.ok(reqs.length >= 1, 'Expected deeplink call to MockCoupangGateway');
      assert.equal(
        (reqs[reqs.length - 1]?.body as { subId?: string })?.subId,
        'e2esub'
      );
    },
  },
  {
    id: 'T1-F7-05',
    tier: 1,
    feature: 'SF7',
    name: 'POST /api/shopping/deeplink applies DB default_sub_id when subId omitted',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'healthy',
          dbCoupangSettings: {
            accessKey: 'K_DL',
            secretKey: 'S_DL',
            defaultSubId: 'faithportal_e2e',
          },
        },
        async (env) => {
          env.gateway?.clearCapturedRequests();
          const res = await env.createClient().post<
            ShoppingApiEnvelope<
              Array<{ originalUrl: string; shortenUrl: string; landingUrl: string }>
            >
          >('/api/shopping/deeplink', {
            urls: ['https://www.coupang.com/vp/products/9001001'],
          });
          assert.equal(res.status, 200);
          const reqs = (env.gateway?.getCapturedRequests() ?? []).filter((r) =>
            r.path.endsWith('/deeplink')
          );
          assert.ok(reqs.length >= 1);
          assert.equal(
            (reqs[reqs.length - 1]?.body as { subId?: string })?.subId,
            'faithportal_e2e'
          );
        }
      );
    },
  },

  // ================= SF8: Honest Loading, Empty State & Upstream Error/Retry UI =================
  {
    id: 'T1-F8-01',
    tier: 1,
    feature: 'SF8',
    name: 'Slow API triggers loading skeleton without crash',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        await waitForShoppingPageReady(page);

        const preSkeleton = await page.evaluate(() =>
          Boolean(document.querySelector('[role="status"][aria-label*="불러오는 중"], [class*="animate-pulse"]'))
        );
        assert.equal(preSkeleton, false, 'Expected no pre-existing loading skeleton before transition');

        await page.setRequestInterception(true);
        let sawSlowRequest = false;
        const pendingTimers = new Set<ReturnType<typeof setTimeout>>();
        const pendingReqs = new Set<import('puppeteer').HTTPRequest>();

        const handler = (req: import('puppeteer').HTTPRequest) => {
          if (req.url().includes('/api/shopping/products')) {
            sawSlowRequest = true;
            pendingReqs.add(req);
            const timer = setTimeout(() => {
              pendingTimers.delete(timer);
              pendingReqs.delete(req);
              if (!req.isInterceptResolutionHandled()) {
                void req.continue().catch(() => {});
              }
            }, 900);
            pendingTimers.add(timer);
          } else if (!req.isInterceptResolutionHandled()) {
            void req.continue().catch(() => {});
          }
        };
        page.on('request', handler);

        try {
          const slowRespPromise = page.waitForResponse(
            (res) =>
              res.url().includes('/api/shopping/products') && res.url().includes('category=digital'),
            { timeout: 10000 }
          );
          const clickedCategory = await page.evaluate(() => {
            const filterRoot =
              document.querySelector('section[aria-label*="카테고리"], section[aria-label*="필터"]') ??
              document.querySelector('main');
            if (!filterRoot) return false;
            const btn = Array.from(filterRoot.querySelectorAll<HTMLButtonElement>('button')).find(
              (b) =>
                !b.closest('section[aria-label*="검색"]') &&
                !(b.textContent ?? '').trim().startsWith('#') &&
                /가전\s*·\s*디지털/.test((b.textContent ?? '').trim())
            );
            if (!btn) return false;
            btn.click();
            return true;
          });
          assert.ok(clickedCategory, 'Expected 가전 · 디지털 category button to trigger client fetch');

          await page.waitForFunction(
            () =>
              document.querySelectorAll(
                '[role="status"][aria-label*="불러오는 중"] [class*="animate-pulse"]'
              ).length >= 1,
            { timeout: 3000 }
          );
          const hasSkeletonDuringLoad = await page.evaluate(() =>
            Boolean(
              document.querySelector(
                '[role="status"][aria-label*="불러오는 중"] [class*="animate-pulse"]'
              )
            )
          );

          assert.equal(
            sawSlowRequest,
            true,
            'Expected client-side /api/shopping/products request to be intercepted'
          );
          assert.ok(
            hasSkeletonDuringLoad,
            'Expected loading skeleton ([role="status"][aria-label*="불러오는 중"] .animate-pulse) while /api/shopping/products was delayed'
          );

          const slowResp = await slowRespPromise;
          assert.equal(slowResp.status(), 200);
          await page.waitForFunction(
            () =>
              !document.querySelector('[role="status"][aria-label*="불러오는 중"]') &&
              document.querySelectorAll('a[href*="coupang.com"]').length > 0,
            { timeout: 8000 }
          );
          const skeletonStillVisible = await page.evaluate(() =>
            Boolean(document.querySelector('[role="status"][aria-label*="불러오는 중"]'))
          );
          assert.equal(skeletonStillVisible, false, 'Loading skeleton must clear once response arrives');
          assertTelemetryClean(telemetry);
        } finally {
          for (const timer of pendingTimers) clearTimeout(timer);
          pendingTimers.clear();
          for (const req of pendingReqs) {
            if (!req.isInterceptResolutionHandled()) {
              void req.continue().catch(() => {});
            }
          }
          pendingReqs.clear();
          page.off('request', handler);
          await page.setRequestInterception(false).catch(() => {});
        }
      });
    },
  },
  {
    id: 'T1-F8-02',
    tier: 1,
    feature: 'SF8',
    name: 'Empty API result renders honest empty state with reset action',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        await waitForShoppingPageReady(page);
        const inputSel = await findVisibleSearchInputSelector(page);

        const emptyRespPromise = page.waitForResponse(
          (r) =>
            r.url().includes('/api/shopping/products') &&
            decodeURIComponent(r.url()).includes('존재하지않는상품키워드XYZ999'),
          { timeout: 8000 }
        );
        await page.click(inputSel, { clickCount: 3 });
        await page.type(inputSel, '존재하지않는상품키워드XYZ999');
        await page.keyboard.press('Enter');
        await emptyRespPromise;

        await page.waitForFunction(
          () =>
            /상품이 없습니다|검색 결과가 없습니다|조건에 맞는|찾지 못했습니다/.test(
              document.body.innerText ?? ''
            ),
          { timeout: 8000 }
        );

        const state = await page.evaluate(() => {
          const resetBtn = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
            (b) => /초기화|전체\s*보기|전체\s*상품\s*보기|필터\s*해제|다시\s*검색/.test(b.textContent ?? '')
          );
          return {
            hasResetBtn: Boolean(resetBtn),
            bodyText: document.body.innerText,
          };
        });
        assert.ok(state.hasResetBtn, 'Expected clickable reset button in empty state');
        assertNoForbiddenMockData(state.bodyText, 'T1-F8-02');
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T1-F8-03',
    tier: 1,
    feature: 'SF8',
    name: 'Upstream gateway failure returns 502/503 with zero mock fallback',
    run: async (ctx) => {
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'error_502',
          dbCoupangSettings: { accessKey: 'K_ERR', secretKey: 'S_ERR' },
        },
        async (env) => {
          const client = env.createClient();
          const goldRes = await client.get<ShoppingApiEnvelope<unknown>>('/api/shopping/goldbox');
          assert.ok(
            goldRes.status === 502 || goldRes.status === 503,
            `Expected 502/503 for goldbox on upstream error, got ${goldRes.status}`
          );
          assert.equal(goldRes.json?.success, false);
          assert.ok(goldRes.json?.error?.code, 'Error response must include error.code');
          assertNoForbiddenMockData(goldRes.text, 'T1-F8-03 goldbox');

          const prodRes = await client.get<ShoppingApiEnvelope<unknown>>(
            '/api/shopping/products?keyword=키보드'
          );
          assert.ok(
            prodRes.status === 502 || prodRes.status === 503,
            `Expected 502/503 for products search on upstream error, got ${prodRes.status}`
          );
          assert.equal(prodRes.json?.success, false);
          assertNoForbiddenMockData(prodRes.text, 'T1-F8-03 products');
        }
      );
    },
  },
  {
    id: 'T1-F8-04',
    tier: 1,
    feature: 'SF8',
    name: 'Browser renders error/retry banner on 502/503 and recovers on retry',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'error_502',
          dbCoupangSettings: { accessKey: 'K_REC', secretKey: 'S_REC' },
        },
        async (env) => {
          ui.setApiTarget(env.baseUrl);
          try {
            await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
              await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
              await page.waitForFunction(
                () =>
                  /다시\s*시도|다시\s*불러오기|오류|불러올 수|불러오지 못했습니다|일시적/.test(
                    document.body.innerText ?? ''
                  ) &&
                  Array.from(document.querySelectorAll<HTMLButtonElement>('button')).some((b) =>
                    /다시\s*시도|재시도|다시\s*불러오기/.test(b.textContent ?? '')
                  ),
                { timeout: 18000 }
              );

              assertNoForbiddenMockData(await page.content(), 'T1-F8-04 error');

              env.gateway?.setMode('healthy');
              const retryBtnExists = await page.evaluate(() => {
                const btn = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
                  (b) => /다시\s*시도|재시도|다시\s*불러오기/.test(b.textContent ?? '')
                );
                if (!btn) return false;
                btn.click();
                return true;
              });
              assert.ok(retryBtnExists, 'Expected Retry button in error banner');

              await page.waitForFunction(
                () => document.querySelectorAll('a[target="_blank"][href*="coupang.com"]').length > 0,
                { timeout: 10000 }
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
    id: 'T1-F8-05',
    tier: 1,
    feature: 'SF8',
    name: 'SidebarShoppingWidget on / shows zero DEFAULT_SHOPPING_ITEMS when unconfigured',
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
            await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
              await page.goto(`${ui.nextBaseUrl}/`, { waitUntil: 'networkidle2' });
              const bodyText = await page.evaluate(() => document.body.innerText ?? '');
              assertNoForbiddenMockData(bodyText, 'T1-F8-05');
              assertTelemetryClean(telemetry);
            });
          } finally {
            ui.setApiTarget(ctx.baseUrl);
          }
        }
      );
    },
  },

  // ================= SF9: Responsive Desktop (1280px) & Mobile (375px) Integrity =================
  {
    id: 'T1-F9-01',
    tier: 1,
    feature: 'SF9',
    name: 'Desktop 1280x800 zero horizontal overflow on / and /shopping',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/`, { waitUntil: 'networkidle2' });
        await assertZeroOverflow(page, 'T1-F9-01 /');
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        await waitForShoppingPageReady(page);
        await assertZeroOverflow(page, 'T1-F9-01 /shopping');
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T1-F9-02',
    tier: 1,
    feature: 'SF9',
    name: 'Mobile 375x812 zero horizontal overflow on / and /shopping',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 375, height: 812 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/`, { waitUntil: 'networkidle2' });
        await assertZeroOverflow(page, 'T1-F9-02 /');
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        await waitForShoppingPageReady(page);
        await assertZeroOverflow(page, 'T1-F9-02 /shopping');
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T1-F9-03',
    tier: 1,
    feature: 'SF9',
    name: 'Mobile 375x812 bottom clearance & category tabs do not widen scrollWidth',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ui.withPage({ viewport: { width: 375, height: 812 } }, async (page, telemetry) => {
        await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
        await waitForShoppingPageReady(page);
        const metrics = await page.evaluate(() => ({
          paddingBottom: parseFloat(window.getComputedStyle(document.body).paddingBottom || '0'),
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        assert.ok(
          metrics.paddingBottom >= 64,
          `Expected body paddingBottom >= 64px for .mobile-tab-bar, got ${metrics.paddingBottom}px`
        );
        assert.ok(metrics.scrollWidth <= metrics.innerWidth);
        assertTelemetryClean(telemetry);
      });
    },
  },
  {
    id: 'T1-F9-04',
    tier: 1,
    feature: 'SF9',
    name: 'Zero pageerror, same-origin console.error, or 5xx during healthy browse',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      for (const viewport of [
        { width: 1280, height: 800 },
        { width: 375, height: 812 },
      ]) {
        await ui.withPage({ viewport }, async (page, telemetry) => {
          await page.goto(`${ui.nextBaseUrl}/`, { waitUntil: 'networkidle2' });
          await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
          await waitForShoppingPageReady(page);
          assertTelemetryClean(telemetry);
        });
      }
    },
  },
  {
    id: 'T1-F9-05',
    tier: 1,
    feature: 'SF9',
    name: 'Card bounding boxes do not overlap and images have valid non-empty src',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      for (const viewport of [
        { width: 1280, height: 800 },
        { width: 375, height: 812 },
      ]) {
        await ui.withPage({ viewport }, async (page, telemetry) => {
          await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
          await waitForShoppingPageReady(page);
          const check = await page.evaluate(() => {
            const cards = Array.from(
              document.querySelectorAll<HTMLElement>('main a[target="_blank"][href*="coupang.com"]')
            );
            const rects = cards.map((c) => c.getBoundingClientRect());
            let overlapPair: [number, number] | null = null;
            for (let i = 0; i < rects.length; i++) {
              for (let j = i + 1; j < rects.length; j++) {
                const a = rects[i]!;
                const b = rects[j]!;
                const interW = Math.min(a.right, b.right) - Math.max(a.left, b.left);
                const interH = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
                if (interW > 2 && interH > 2) {
                  overlapPair = [i, j];
                  break;
                }
              }
              if (overlapPair) break;
            }
            const imgs = Array.from(document.querySelectorAll<HTMLImageElement>('main img'));
            const emptySrc = imgs.filter((img) => !(img.getAttribute('src') ?? '').trim()).length;
            return { cardCount: cards.length, overlapPair, emptySrc };
          });
          assert.ok(check.cardCount >= 1, 'Expected product cards on /shopping');
          assert.equal(check.overlapPair, null, `Overlapping cards found: ${JSON.stringify(check.overlapPair)}`);
          assert.equal(check.emptySrc, 0, 'All product card images must have non-empty src');
          assertTelemetryClean(telemetry);
        });
      }
    },
  },
];
