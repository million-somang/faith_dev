import assert from 'node:assert/strict';
import http from 'node:http';
import type { Page } from 'puppeteer';
import { findFreePort } from './harnesses/api-server-harness.js';
import {
  assertNoForbiddenMockData,
  assertTelemetryClean,
  assertZeroOverflow,
} from './helpers/assertions.js';
import type { TestCase } from './types.js';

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

export const tier5Tests: TestCase[] = [
  {
    id: 'T5-01',
    tier: 5,
    feature: 'SF8',
    name: 'Transient SSR/mount 502 auto-recovers products, category tabs, and Goldbox strip',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'healthy',
          dbCoupangSettings: { accessKey: 'K_T501', secretKey: 'S_T501' },
        },
        async (env) => {
          env.db.seedShoppingProduct({
            coupangProductId: '9501001',
            displaySection: 'goldbox',
            productName: 'T501 복구 골드박스 상품',
            productPrice: 29900,
            isPinned: true,
            productImage: `${env.gateway?.baseUrl}/mock-images/9501001.svg`,
            productUrl: 'https://www.coupang.com/vp/products/9501001',
          });
          env.db.seedShoppingProduct({
            coupangProductId: '9501002',
            displaySection: 'general',
            mallCategory: 'digital',
            productName: 'T501 복구 메인 상품',
            productPrice: 39900,
            isPinned: true,
            productImage: `${env.gateway?.baseUrl}/mock-images/9501002.svg`,
            productUrl: 'https://www.coupang.com/vp/products/9501002',
          });

          let failAllShopping = true;
          let blockedCount = 0;
          const target = new URL(env.baseUrl);
          const proxyPort = await findFreePort('127.0.0.1');
          const proxyServer = http.createServer((req, res) => {
            const reqUrl = req.url ?? '/';
            if (failAllShopping && reqUrl.startsWith('/api/shopping/')) {
              blockedCount += 1;
              res.writeHead(502, { 'Content-Type': 'application/json' });
              res.end(
                JSON.stringify({
                  success: false,
                  error: { code: 'TRANSIENT_502', message: 'Simulated transient SSR/mount 502' },
                })
              );
              return;
            }
            const fwd = http.request(
              {
                hostname: target.hostname,
                port: Number(target.port),
                path: reqUrl,
                method: req.method,
                headers: { ...req.headers, host: target.host },
              },
              (upRes) => {
                res.writeHead(upRes.statusCode ?? 502, upRes.headers);
                upRes.pipe(res);
              }
            );
            fwd.on('error', (err) => {
              if (!res.headersSent) {
                res.writeHead(502, { 'Content-Type': 'application/json' });
              }
              res.end(JSON.stringify({ success: false, error: { message: err.message } }));
            });
            req.pipe(fwd);
          });

          await new Promise<void>((resolve) => proxyServer.listen(proxyPort, '127.0.0.1', resolve));
          ui.setApiTarget(`http://127.0.0.1:${proxyPort}`);

          try {
            await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
              // Ensure SSR (3 calls) and initial client mount (>=1 call) both hit 502 before recovering
              const recoverTimer = setInterval(() => {
                if (blockedCount >= 4) {
                  failAllShopping = false;
                  clearInterval(recoverTimer);
                }
              }, 100);
              const fallbackRecover = setTimeout(() => {
                failAllShopping = false;
                clearInterval(recoverTimer);
              }, 1200);

              try {
                await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'domcontentloaded' });
                await page.waitForFunction(
                  () =>
                    Boolean(document.querySelector('a[target="_blank"][href*="9501002"]')) &&
                    Boolean(document.querySelector('section[aria-label*="골드박스"]')) &&
                    document.querySelectorAll(
                      'section[aria-label*="카테고리"] button'
                    ).length > 3,
                  { timeout: 12000 }
                );
              } finally {
                clearInterval(recoverTimer);
                clearTimeout(fallbackRecover);
                failAllShopping = false;
              }

              const state = await page.evaluate(() => {
                const filterButtons = Array.from(
                  document.querySelectorAll<HTMLButtonElement>('section[aria-label*="카테고리"] button')
                ).map((b) => (b.textContent ?? '').trim());
                return {
                  hasMainProduct: Boolean(
                    document.querySelector('a[target="_blank"][href*="9501002"]')
                  ),
                  hasGoldbox: Boolean(document.querySelector('section[aria-label*="골드박스"]')),
                  goldboxHasProduct: Boolean(
                    document.querySelector(
                      'section[aria-label*="골드박스"] a[target="_blank"][href*="9501001"]'
                    )
                  ),
                  filterButtonCount: filterButtons.length,
                  hasDigitalTab: filterButtons.some((t) => /가전/.test(t)),
                  alertCount: document.querySelectorAll('[role="alert"]').length,
                };
              });

              assert.equal(state.hasMainProduct, true, 'Main products must recover');
              assert.equal(state.hasGoldbox, true, 'Goldbox strip must recover');
              assert.equal(state.goldboxHasProduct, true, 'Goldbox item must render after recovery');
              assert.ok(
                state.filterButtonCount > 3 && state.hasDigitalTab,
                `Category tabs must recover, got ${state.filterButtonCount}`
              );
              assert.equal(state.alertCount, 0, 'Error banner must clear after auto-recovery');
              await assertZeroOverflow(page, 'T5-01');
              assertTelemetryClean(telemetry, ['/api/shopping/']);
            });
          } finally {
            ui.setApiTarget(ctx.baseUrl);
            proxyServer.closeAllConnections?.();
            await new Promise<void>((resolve) => proxyServer.close(() => resolve()));
          }
        }
      );
    },
  },
  {
    id: 'T5-02',
    tier: 5,
    feature: 'SF2',
    name: 'Deep-link /shopping?keyword=...&category=...&sort=...&rocket=true initializes SSR & CSR state',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'empty',
          dbCoupangSettings: { accessKey: 'K_T502', secretKey: 'S_T502' },
        },
        async (env) => {
          env.db.seedShoppingProduct({
            coupangProductId: '9502001',
            mallCategory: 'digital',
            productName: '딥링크 로켓 마우스 9502001',
            productPrice: 29000,
            isRocket: true,
            productImage: `${env.gateway?.baseUrl}/mock-images/9502001.svg`,
            productUrl: 'https://www.coupang.com/vp/products/9502001',
          });
          env.db.seedShoppingProduct({
            coupangProductId: '9502002',
            mallCategory: 'digital',
            productName: '딥링크 일반배송 마우스 9502002',
            productPrice: 19000,
            isRocket: false,
            productImage: `${env.gateway?.baseUrl}/mock-images/9502002.svg`,
            productUrl: 'https://www.coupang.com/vp/products/9502002',
          });
          env.db.seedShoppingProduct({
            coupangProductId: '9502003',
            mallCategory: 'living',
            productName: '딥링크 생활 마우스 패드 9502003',
            productPrice: 9000,
            isRocket: true,
            productImage: `${env.gateway?.baseUrl}/mock-images/9502003.svg`,
            productUrl: 'https://www.coupang.com/vp/products/9502003',
          });

          ui.setApiTarget(env.baseUrl);
          try {
            await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
              const targetUrl = `${ui.nextBaseUrl}/shopping?keyword=${encodeURIComponent(
                '마우스'
              )}&category=digital&sort=price_asc&rocket=true`;
              const res = await page.goto(targetUrl, { waitUntil: 'networkidle2' });
              assert.equal(res?.status(), 200);
              await waitForShoppingPageReady(page);

              const domState = await page.evaluate(() => {
                const input = document.querySelector<HTMLInputElement>('#shopping-search-input');
                const activeCatBtn = Array.from(
                  document.querySelectorAll<HTMLButtonElement>('section[aria-label*="카테고리"] button')
                ).find((b) => b.className.includes('bg-rose-600'));
                const rocketBtn = document.querySelector<HTMLButtonElement>(
                  'section[aria-label*="카테고리"] button[aria-pressed]'
                );
                const sortSelect = document.querySelector<HTMLSelectElement>(
                  'select[aria-label="상품 정렬 기준"]'
                );
                const hrefs = Array.from(
                  document.querySelectorAll<HTMLAnchorElement>(
                    'section[aria-label*="상품 목록"] a[target="_blank"]'
                  )
                ).map((a) => a.href);
                return {
                  inputValue: input?.value ?? '',
                  activeCatText: (activeCatBtn?.textContent ?? '').trim(),
                  rocketPressed: rocketBtn?.getAttribute('aria-pressed'),
                  sortValue: sortSelect?.value ?? '',
                  hrefs,
                };
              });

              assert.equal(domState.inputValue, '마우스', 'Search input must initialize from ?keyword=');
              assert.match(domState.activeCatText, /가전/, 'Active tab must match ?category=digital');
              assert.equal(domState.rocketPressed, 'true', 'Rocket toggle must match ?rocket=true');
              assert.equal(domState.sortValue, 'price_asc', 'Sort select must match ?sort=price_asc');
              assert.ok(
                domState.hrefs.some((h) => h.includes('9502001')),
                'Expected matching digital rocket mouse 9502001'
              );
              assert.ok(
                !domState.hrefs.some((h) => h.includes('9502002')),
                'Non-rocket 9502002 must be excluded by ?rocket=true'
              );
              assert.ok(
                !domState.hrefs.some((h) => h.includes('9502003')),
                'Living category 9502003 must be excluded by ?category=digital'
              );
              await assertZeroOverflow(page, 'T5-02');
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
    id: 'T5-03',
    tier: 5,
    feature: 'SF3',
    name: 'Out-of-order tab switch response race discards stale delayed response',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'empty',
          dbCoupangSettings: { accessKey: 'K_T503', secretKey: 'S_T503' },
        },
        async (env) => {
          env.db.seedShoppingProduct({
            coupangProductId: '9503001',
            mallCategory: 'digital',
            productName: '디지털 지연 응답 상품 9503001',
            productPrice: 41000,
            productImage: `${env.gateway?.baseUrl}/mock-images/9503001.svg`,
            productUrl: 'https://www.coupang.com/vp/products/9503001',
          });
          env.db.seedShoppingProduct({
            coupangProductId: '9503002',
            mallCategory: 'food',
            productName: '식품 빠른 응답 상품 9503002',
            productPrice: 12000,
            productImage: `${env.gateway?.baseUrl}/mock-images/9503002.svg`,
            productUrl: 'https://www.coupang.com/vp/products/9503002',
          });

          ui.setApiTarget(env.baseUrl);
          try {
            await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
              await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
              await waitForShoppingPageReady(page);

              await page.setRequestInterception(true);
              const handler = (req: import('puppeteer').HTTPRequest) => {
                if (req.url().includes('/api/shopping/products') && req.url().includes('category=digital')) {
                  setTimeout(() => {
                    void req.continue().catch(() => {});
                  }, 1200);
                } else {
                  void req.continue().catch(() => {});
                }
              };
              page.on('request', handler);

              try {
                const clickedDigital = await page.evaluate(() => {
                  const btn = Array.from(
                    document.querySelectorAll<HTMLButtonElement>('section[aria-label*="카테고리"] button')
                  ).find((b) => /가전/.test(b.textContent ?? ''));
                  if (!btn) return false;
                  btn.click();
                  return true;
                });
                assert.ok(clickedDigital, 'Expected 가전 · 디지털 category button');

                await new Promise((r) => setTimeout(r, 100));

                const fastFoodResp = page.waitForResponse(
                  (r) => r.url().includes('/api/shopping/products') && r.url().includes('category=food'),
                  { timeout: 8000 }
                );
                const slowDigitalResp = page.waitForResponse(
                  (r) => r.url().includes('/api/shopping/products') && r.url().includes('category=digital'),
                  { timeout: 8000 }
                );

                const clickedFood = await page.evaluate(() => {
                  const btn = Array.from(
                    document.querySelectorAll<HTMLButtonElement>('section[aria-label*="카테고리"] button')
                  ).find((b) => /식품/.test(b.textContent ?? ''));
                  if (!btn) return false;
                  btn.click();
                  return true;
                });
                assert.ok(clickedFood, 'Expected 식품 · 건강 category button');

                await fastFoodResp;
                await slowDigitalResp;
                await new Promise((r) => setTimeout(r, 200));

                const dom = await page.evaluate(() => {
                  const text = document.body.innerText ?? '';
                  return {
                    hasFastFood: text.includes('식품 빠른 응답 상품 9503002'),
                    hasDelayedDigital: text.includes('디지털 지연 응답 상품 9503001'),
                  };
                });
                assert.equal(dom.hasFastFood, true, 'Fast food response must remain visible');
                assert.equal(dom.hasDelayedDigital, false, 'Stale delayed digital response must be discarded');
                assertTelemetryClean(telemetry);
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
    id: 'T5-04',
    tier: 5,
    feature: 'SF8',
    name: 'LoadMore (append: true) 502 preserves Page 1 items and manual Retry recovers Page 2',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'empty',
          dbCoupangSettings: { accessKey: 'K_T504', secretKey: 'S_T504' },
        },
        async (env) => {
          for (let i = 1; i <= 25; i += 1) {
            env.db.seedShoppingProduct({
              coupangProductId: String(9504000 + i),
              productName: `더보기 복구 상품 ${String(i).padStart(2, '0')}`,
              productPrice: 10000 + i * 500,
              sortOrder: i,
              productImage: `${env.gateway?.baseUrl}/mock-images/t504-${i}.svg`,
              productUrl: `https://www.coupang.com/vp/products/${9504000 + i}`,
            });
          }

          ui.setApiTarget(env.baseUrl);
          try {
            await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
              await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'networkidle2' });
              await waitForShoppingPageReady(page);

              let failNextPage2 = true;
              await page.setRequestInterception(true);
              const handler = (req: import('puppeteer').HTTPRequest) => {
                if (
                  failNextPage2 &&
                  req.url().includes('/api/shopping/products') &&
                  req.url().includes('page=2')
                ) {
                  failNextPage2 = false;
                  void req
                    .respond({
                      status: 502,
                      contentType: 'application/json',
                      body: JSON.stringify({
                        success: false,
                        error: { code: 'UPSTREAM_502', message: '추가 상품 일시 오류' },
                      }),
                    })
                    .catch(() => {});
                } else {
                  void req.continue().catch(() => {});
                }
              };
              page.on('request', handler);

              try {
                const clickedMore = await page.evaluate(() => {
                  const btn = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
                    (b) => /상품\s*더보기/.test(b.textContent ?? '')
                  );
                  if (!btn) return false;
                  btn.click();
                  return true;
                });
                assert.ok(clickedMore, 'Expected 상품 더보기 button on Page 1');

                await page.waitForFunction(
                  () => document.querySelectorAll('[role="alert"]').length === 1,
                  { timeout: 8000 }
                );

                const midState = await page.evaluate(() => {
                  const cards = document.querySelectorAll(
                    'section[aria-label*="상품 목록"] a[target="_blank"][href*="95040"]'
                  ).length;
                  const alertCount = document.querySelectorAll('[role="alert"]').length;
                  return { cards, alertCount };
                });
                assert.equal(midState.cards, 20, 'Page 1 items must be preserved when LoadMore fails');
                assert.equal(midState.alertCount, 1, 'Expected single error alert banner');

                const page2Ok = page.waitForResponse(
                  (r) =>
                    r.url().includes('/api/shopping/products') &&
                    r.url().includes('page=2') &&
                    r.status() === 200,
                  { timeout: 8000 }
                );
                const clickedRetry = await page.evaluate(() => {
                  const btn = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
                    (b) => /다시\s*불러오기/.test(b.textContent ?? '')
                  );
                  if (!btn) return false;
                  btn.click();
                  return true;
                });
                assert.ok(clickedRetry, 'Expected 다시 불러오기 button on error banner');
                await page2Ok;
                await new Promise((r) => setTimeout(r, 200));

                const endState = await page.evaluate(() => {
                  const hrefs = Array.from(
                    document.querySelectorAll<HTMLAnchorElement>(
                      'section[aria-label*="상품 목록"] a[target="_blank"][href*="95040"]'
                    )
                  ).map((a) => a.href);
                  return {
                    total: hrefs.length,
                    unique: new Set(hrefs).size,
                    alertCount: document.querySelectorAll('[role="alert"]').length,
                  };
                });
                assert.equal(endState.total, 25, 'All 25 items must load after manual retry');
                assert.equal(endState.unique, 25, 'Zero duplicates after manual retry');
                assert.equal(endState.alertCount, 0, 'Error banner must clear after recovery');
                assertNoForbiddenMockData(await page.content(), 'T5-04');
                assertTelemetryClean(telemetry, ['/api/shopping/products']);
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
    id: 'T5-05',
    tier: 5,
    feature: 'SF8',
    name: 'Partial-SSR 502 on categories & goldbox for 2000ms auto-recovers via exponential backoff while products succeed',
    run: async (ctx) => {
      const ui = await ctx.getUiSession();
      await ctx.withIsolatedEnv(
        {
          serverMode: 'mock',
          gatewayMode: 'healthy',
          dbCoupangSettings: { accessKey: 'K_T505', secretKey: 'S_T505' },
        },
        async (env) => {
          env.db.seedShoppingProduct({
            coupangProductId: '9505001',
            displaySection: 'goldbox',
            productName: 'T505 부분복구 골드박스 상품',
            productPrice: 24900,
            isPinned: true,
            productImage: `${env.gateway?.baseUrl}/mock-images/9505001.svg`,
            productUrl: 'https://www.coupang.com/vp/products/9505001',
          });
          env.db.seedShoppingProduct({
            coupangProductId: '9505002',
            displaySection: 'general',
            mallCategory: 'digital',
            productName: 'T505 부분복구 메인 상품',
            productPrice: 34900,
            isPinned: true,
            productImage: `${env.gateway?.baseUrl}/mock-images/9505002.svg`,
            productUrl: 'https://www.coupang.com/vp/products/9505002',
          });

          let failAux = true;
          let blockedAuxCount = 0;
          let recoveryTimer: ReturnType<typeof setTimeout> | null = null;
          const target = new URL(env.baseUrl);
          const proxyPort = await findFreePort('127.0.0.1');
          const proxyServer = http.createServer((req, res) => {
            const reqUrl = req.url ?? '/';
            const isAuxEndpoint =
              reqUrl.startsWith('/api/shopping/categories') ||
              reqUrl.startsWith('/api/shopping/goldbox');
            if (failAux && isAuxEndpoint) {
              blockedAuxCount += 1;
              if (!recoveryTimer) {
                recoveryTimer = setTimeout(() => {
                  failAux = false;
                }, 2000);
              }
              res.writeHead(502, { 'Content-Type': 'application/json' });
              res.end(
                JSON.stringify({
                  success: false,
                  error: { code: 'TRANSIENT_AUX_502', message: 'Simulated partial SSR aux 502' },
                })
              );
              return;
            }
            const fwd = http.request(
              {
                hostname: target.hostname,
                port: Number(target.port),
                path: reqUrl,
                method: req.method,
                headers: { ...req.headers, host: target.host },
              },
              (upRes) => {
                res.writeHead(upRes.statusCode ?? 502, upRes.headers);
                upRes.pipe(res);
              }
            );
            fwd.on('error', (err) => {
              if (!res.headersSent) {
                res.writeHead(502, { 'Content-Type': 'application/json' });
              }
              res.end(JSON.stringify({ success: false, error: { message: err.message } }));
            });
            req.pipe(fwd);
          });

          await new Promise<void>((resolve) => proxyServer.listen(proxyPort, '127.0.0.1', resolve));
          ui.setApiTarget(`http://127.0.0.1:${proxyPort}`);

          try {
            await ui.withPage({ viewport: { width: 1280, height: 800 } }, async (page, telemetry) => {
              try {
                await page.goto(`${ui.nextBaseUrl}/shopping`, { waitUntil: 'domcontentloaded' });
                await page.waitForFunction(
                  () =>
                    Boolean(document.querySelector('a[target="_blank"][href*="9505002"]')) &&
                    Boolean(
                      document.querySelector(
                        'section[aria-label*="골드박스"] a[target="_blank"][href*="9505001"]'
                      )
                    ) &&
                    document.querySelectorAll('section[aria-label*="카테고리"] button').length > 3,
                  { timeout: 12000 }
                );
              } finally {
                if (recoveryTimer) {
                  clearTimeout(recoveryTimer);
                  recoveryTimer = null;
                }
                failAux = false;
              }

              const state = await page.evaluate(() => {
                const filterButtons = Array.from(
                  document.querySelectorAll<HTMLButtonElement>('section[aria-label*="카테고리"] button')
                ).map((b) => (b.textContent ?? '').trim());
                return {
                  hasMainProduct: Boolean(
                    document.querySelector('a[target="_blank"][href*="9505002"]')
                  ),
                  hasGoldbox: Boolean(document.querySelector('section[aria-label*="골드박스"]')),
                  goldboxHasProduct: Boolean(
                    document.querySelector(
                      'section[aria-label*="골드박스"] a[target="_blank"][href*="9505001"]'
                    )
                  ),
                  filterButtonCount: filterButtons.length,
                  hasDigitalTab: filterButtons.some((t) => /가전/.test(t)),
                  alertCount: document.querySelectorAll('[role="alert"]').length,
                };
              });

              assert.ok(
                blockedAuxCount >= 4,
                `Expected SSR + mount + 1500ms retry to hit aux 502 (>=4), got ${blockedAuxCount}`
              );
              assert.equal(state.hasMainProduct, true, 'Main products must render immediately from SSR');
              assert.equal(state.hasGoldbox, true, 'Goldbox strip must recover after 2000ms aux 502');
              assert.equal(state.goldboxHasProduct, true, 'Goldbox item must render after recovery');
              assert.ok(
                state.filterButtonCount > 3 && state.hasDigitalTab,
                `Category tabs must recover after 2000ms aux 502, got ${state.filterButtonCount}`
              );
              assert.equal(state.alertCount, 0, 'No error banner should appear for partial aux recovery');
              await assertZeroOverflow(page, 'T5-05');
              assertTelemetryClean(telemetry, ['/api/shopping/categories', '/api/shopping/goldbox']);
            });
          } finally {
            ui.setApiTarget(ctx.baseUrl);
            proxyServer.closeAllConnections?.();
            await new Promise<void>((resolve) => proxyServer.close(() => resolve()));
          }
        }
      );
    },
  },
];
