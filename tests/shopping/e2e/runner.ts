import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { ApiServerHarness } from './harnesses/api-server-harness.js';
import {
  BrowserHarness,
  NextServerHarness,
  UiSession,
} from './harnesses/browser-harness.js';
import { DbHarness } from './harnesses/db-harness.js';
import { MockCoupangGateway } from './harnesses/mock-coupang-gateway.js';
import { HttpClient } from './helpers/http-client.js';
import { tier1Tests } from './tier1-features.js';
import { tier2Tests } from './tier2-boundaries.js';
import { tier3Tests } from './tier3-combinations.js';
import { tier4Tests } from './tier4-browser.js';
import { tier5Tests } from './tier5-adversarial.js';
import type {
  E2ESummaryReport,
  FeatureCode,
  IsolatedEnvHandle,
  IsolatedEnvOptions,
  TestCase,
  TestContext,
  TestResult,
  Tier,
  UiSessionLike,
} from './types.js';

const execFileAsync = promisify(execFile);

const ALL_TESTS: TestCase[] = [
  ...tier1Tests,
  ...tier2Tests,
  ...tier3Tests,
  ...tier4Tests,
  ...tier5Tests,
];

const VALID_TIERS = new Set(['1', '2', '3', '4', '5', 'all']);
const VALID_FEATURES = new Set<FeatureCode>([
  'SF1',
  'SF2',
  'SF3',
  'SF4',
  'SF5',
  'SF6',
  'SF7',
  'SF8',
  'SF9',
]);

function parseTierValue(raw: string | undefined): 'all' | Tier {
  const normalized = (raw ?? 'all').trim().toLowerCase();
  if (!VALID_TIERS.has(normalized)) {
    throw new Error(`Invalid --tier="${raw}". Allowed values: 1, 2, 3, 4, 5, all`);
  }
  if (normalized === 'all') return 'all';
  return Number(normalized) as Tier;
}

function parseFeatureValue(raw: string | undefined): FeatureCode | null {
  if (!raw) return null;
  const normalized = raw.trim().toUpperCase() as FeatureCode;
  if (!VALID_FEATURES.has(normalized)) {
    throw new Error(`Invalid --feature="${raw}". Allowed values: SF1..SF9`);
  }
  return normalized;
}

function seedStandardCatalog(db: DbHarness, gatewayBaseUrl: string): void {
  db.seedCoupangSettings({
    accessKey: 'E2E_ACCESS_KEY',
    secretKey: 'E2E_SECRET_KEY',
    defaultSubId: 'faithportal',
  });

  const categories = ['digital', 'living', 'food', 'fashion'] as const;
  for (let i = 1; i <= 26; i++) {
    const prodId = String(9000100 + i);
    const cat = categories[(i - 1) % categories.length]!;
    const section = i <= 2 ? 'viral' : i === 3 ? 'goldbox' : 'general';
    const namePrefix =
      i === 1
        ? '초고속 무선충전기 스탠드'
        : i === 2
          ? '저소음 기계식 키보드'
          : i === 3
            ? '대용량 에어프라이어'
            : `큐레이션 표준 상품 ${String(i).padStart(2, '0')}`;
    db.seedShoppingProduct({
      coupangProductId: prodId,
      mallCategory: cat,
      displaySection: section,
      productName: `${namePrefix} (${cat})`,
      productPrice: 12000 + i * 2500,
      originalPrice: 18000 + i * 3000,
      discountRate: 15 + (i % 40),
      isRocket: i % 2 === 1,
      isFreeShipping: true,
      rating: Number((4.0 + ((i % 10) * 0.1)).toFixed(1)),
      reviewCount: 100 + i * 25,
      curationPoint: i <= 4 ? `E2E 추천 포인트 #${i}` : '',
      badgeTag: i <= 2 ? 'MD추천' : '',
      isPinned: i === 1,
      sortOrder: i,
      productImage: `${gatewayBaseUrl}/mock-images/std-${prodId}.svg`,
      productUrl: `https://www.coupang.com/vp/products/${prodId}?itemId=${prodId}01&vendorItemId=${prodId}02`,
    });
  }
}

async function runSelfTestHarnesses(repoRoot: string): Promise<void> {
  console.log('[E2E Self-Test] Verifying all shopping E2E harnesses...');

  // 1. DbHarness
  const db = new DbHarness('e2e-shopping-selftest-');
  const dbTempDir = db.tempDir;
  try {
    db.initializeBaseline();
    db.seedCoupangSettings({
      accessKey: 'SELF_TEST_KEY',
      secretKey: 'SELF_TEST_SECRET',
      defaultSubId: 'selftest_sub',
    });
    const rowId = db.seedShoppingProduct({
      coupangProductId: '9990001',
      productName: '셀프테스트 상품',
      productPrice: 25000,
      productUrl: 'https://www.coupang.com/vp/products/9990001',
      clickCount: 0,
    });
    assert.ok(rowId > 0, 'DbHarness should insert row and return id');
    assert.equal(db.getProductClickCount({ id: rowId }), 0);
    db.execute('UPDATE shopping_products SET click_count = click_count + 1 WHERE id = ?', [rowId]);
    assert.equal(db.getProductClickCount({ coupangProductId: '9990001' }), 1);
    console.log('  [PASS] DbHarness: isolated SQLite init, settings/product seed, query, click_count');
  } finally {
    await db.cleanup();
  }
  assert.equal(fs.existsSync(dbTempDir), false, 'DbHarness tempDir must be removed after cleanup');
  console.log('  [PASS] DbHarness cleanup: tempDir removed cleanly');

  // 2. MockCoupangGateway
  const gateway = new MockCoupangGateway();
  await gateway.start();
  try {
    const client = new HttpClient(gateway.baseUrl);
    const svgRes = await client.get('/mock-images/selftest.svg');
    assert.equal(svgRes.status, 200);
    assert.ok((svgRes.headers.get('content-type') ?? '').includes('image/svg+xml'));

    const searchRes = await client.get<{ rCode: string; data: { productData: unknown[] } }>(
      '/v2/providers/affiliate_open_api/apis/openapi/v1/products/search?keyword=%EB%AC%B4%EC%84%A0%EC%B6%A9%EC%A0%84%EA%B8%B0',
      { Authorization: 'CEA algorithm=HmacSHA256, access-key=TEST' }
    );
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.json?.rCode, '0');
    assert.ok((searchRes.json?.data?.productData?.length ?? 0) >= 1);

    const goldRes = await client.get<{ rCode: string; data: unknown[] }>(
      '/v2/providers/affiliate_open_api/apis/openapi/v1/products/goldbox'
    );
    assert.equal(goldRes.status, 200);
    assert.ok((goldRes.json?.data?.length ?? 0) >= 1);

    const bestRes = await client.get<{ rCode: string; data: unknown[] }>(
      '/v2/providers/affiliate_open_api/apis/openapi/v1/products/bestcategories/1016?limit=3'
    );
    assert.equal(bestRes.status, 200);
    assert.equal(bestRes.json?.data?.length, 3);

    const dlRes = await client.post<{ rCode: string; data: Array<{ shortenUrl: string }> }>(
      '/v2/providers/affiliate_open_api/apis/openapi/v1/deeplink',
      { coupangUrls: ['https://www.coupang.com/vp/products/9001001'], subId: 'selftest' }
    );
    assert.equal(dlRes.status, 200);
    assert.ok(dlRes.json?.data?.[0]?.shortenUrl.includes('subid=selftest'));

    gateway.setMode('error_502');
    assert.equal((await client.get('/v2/providers/affiliate_open_api/apis/openapi/v1/products/goldbox')).status, 502);
    gateway.setMode('rate_limit_429');
    assert.equal((await client.get('/v2/providers/affiliate_open_api/apis/openapi/v1/products/goldbox')).status, 429);
    gateway.setMode('business_error');
    const biz = await client.get<{ rCode: string }>('/v2/providers/affiliate_open_api/apis/openapi/v1/products/goldbox');
    assert.equal(biz.status, 200);
    assert.equal(biz.json?.rCode, '-1');
    gateway.setMode('malformed_json');
    const mal = await client.get('/v2/providers/affiliate_open_api/apis/openapi/v1/products/goldbox');
    assert.equal(mal.status, 200);
    assert.equal(mal.json, null);
    gateway.setMode('empty');
    const emp = await client.get<{ data: unknown[] }>('/v2/providers/affiliate_open_api/apis/openapi/v1/products/goldbox');
    assert.deepEqual(emp.json?.data, []);
    gateway.setMode('healthy');

    assert.ok(gateway.getCapturedRequests().length >= 9, 'MockCoupangGateway must capture requests');
    console.log('  [PASS] MockCoupangGateway: all 4 Coupang routes, SVG assets, 6 modes & request capture');

    // 3. fetch-interceptor-preload.mjs probe via tsx --import
    gateway.clearCapturedRequests();
    const tsxCli = path.resolve(repoRoot, 'node_modules', 'tsx', 'dist', 'cli.mjs');
    const preloadPath = path.resolve(
      repoRoot,
      'tests',
      'shopping',
      'e2e',
      'harnesses',
      'fetch-interceptor-preload.mjs'
    );
    const { stdout: preloadStdout } = await execFileAsync(
      process.execPath,
      [
        tsxCli,
        '--import',
        pathToFileURL(preloadPath).href,
        '-e',
        'fetch("https://api-gateway.coupang.com/v2/providers/affiliate_open_api/apis/openapi/v1/products/goldbox").then(r=>r.json()).then(j=>console.log("PRELOAD_OK:" + j.rCode))',
      ],
      {
        cwd: repoRoot,
        windowsHide: true,
        env: {
          ...process.env,
          MOCK_COUPANG_GATEWAY_URL: gateway.baseUrl,
        },
      }
    );
    assert.ok(
      preloadStdout.includes('PRELOAD_OK:0'),
      `Expected PRELOAD_OK:0 from fetch-interceptor-preload.mjs, got ${preloadStdout}`
    );
    assert.equal(gateway.getCapturedRequests().length, 1);
    console.log('  [PASS] fetch-interceptor-preload.mjs: rewrites api-gateway.coupang.com under tsx --import');

    // 4. ApiServerHarness (mock + unconfigured modes)
    const apiDb = new DbHarness('e2e-shopping-selftest-api-');
    apiDb.initializeBaseline();
    const apiMock = new ApiServerHarness({
      repoRoot,
      dbPath: apiDb.dbPath,
      mode: 'mock',
      mockGatewayUrl: gateway.baseUrl,
    });
    try {
      await apiMock.start();
      const healthRes = await new HttpClient(apiMock.baseUrl).get<{ status: string; db: string }>(
        '/health'
      );
      assert.equal(healthRes.status, 200);
      assert.equal(healthRes.json?.status, 'ok');
      assert.equal(healthRes.json?.db, 'connected');
      console.log(`  [PASS] ApiServerHarness (mock): booted on ${apiMock.baseUrl}, /health 200`);
    } finally {
      await apiMock.stop();
      await apiDb.cleanup();
    }

    const apiUnconfDb = new DbHarness('e2e-shopping-selftest-unconf-');
    apiUnconfDb.initializeBaseline();
    const apiUnconf = new ApiServerHarness({
      repoRoot,
      dbPath: apiUnconfDb.dbPath,
      mode: 'unconfigured',
    });
    try {
      await apiUnconf.start();
      const healthRes = await new HttpClient(apiUnconf.baseUrl).get<{ status: string; db: string }>(
        '/health'
      );
      assert.equal(healthRes.status, 200);
      console.log(`  [PASS] ApiServerHarness (unconfigured): booted on ${apiUnconf.baseUrl}, /health 200`);
    } finally {
      await apiUnconf.stop();
      await apiUnconfDb.cleanup();
    }

    // 5. BrowserHarness + NextServerHarness static build check
    const nextBuildStatus = NextServerHarness.hasShoppingBuild(repoRoot);
    console.log(
      `  [INFO] NextServerHarness.hasShoppingBuild: ready=${String(nextBuildStatus.ready)}${nextBuildStatus.reason ? ` (${nextBuildStatus.reason})` : ''}`
    );
    const nextCheckHarness = new NextServerHarness({
      repoRoot,
      apiBaseUrl: 'http://127.0.0.1:4200',
    });
    nextCheckHarness.setApiTarget(gateway.baseUrl);
    assert.equal(nextCheckHarness.getApiTarget(), gateway.baseUrl);

    const browser = new BrowserHarness();
    const chromeDir = browser.userDataDir;
    try {
      await browser.start();
      await browser.withPage(
        { viewport: { width: 1280, height: 800 }, baseUrl: gateway.baseUrl },
        async (page, telemetry) => {
          await page.goto(`${gateway.baseUrl}/mock-images/browser-selftest.svg`, {
            waitUntil: 'networkidle2',
          });
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth
          );
          assert.equal(overflow, true);
          assert.deepEqual(telemetry.pageErrors, []);
          assert.deepEqual(telemetry.sameOrigin5xx, []);
        }
      );
      console.log('  [PASS] BrowserHarness: Chromium launched, isolated BrowserContext page & telemetry OK');
    } finally {
      await browser.stop();
    }
    assert.equal(fs.existsSync(chromeDir), false, 'BrowserHarness userDataDir must be removed');
    console.log('  [PASS] BrowserHarness cleanup: Chromium exited and userDataDir removed');
  } finally {
    await gateway.stop();
  }

  console.log('\n[E2E Self-Test] All harness checks passed cleanly.');
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      tier: { type: 'string' },
      feature: { type: 'string' },
      'build-next': { type: 'boolean', default: false },
      'json-out': { type: 'string' },
      'self-test-harnesses': { type: 'boolean', default: false },
    },
    strict: true,
    allowPositionals: false,
  });

  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const repoRoot = path.resolve(__dirname, '..', '..', '..');

  if (values['self-test-harnesses']) {
    await runSelfTestHarnesses(repoRoot);
    process.exitCode = 0;
    return;
  }

  const tierFilter = parseTierValue(values.tier);
  const featureFilter = parseFeatureValue(values.feature);
  const buildNext = Boolean(values['build-next']);
  const jsonOutPath = values['json-out'];

  const matched = ALL_TESTS.filter((tc) => {
    const tierMatches = tierFilter === 'all' || tc.tier === tierFilter;
    const featureMatches = !featureFilter || tc.feature === featureFilter;
    return tierMatches && featureMatches;
  });

  if (matched.length === 0) {
    console.error(
      `[E2E Runner] ERROR: 0 tests matched filter (tier=${String(tierFilter)}, feature=${featureFilter ?? 'any'}). Refusing false pass.`
    );
    if (jsonOutPath) {
      const emptyReport: E2ESummaryReport = {
        tierFilter: String(tierFilter),
        featureFilter,
        totalMatched: 0,
        executed: 0,
        passed: 0,
        failed: 0,
        durationMs: 0,
        results: [],
      };
      fs.mkdirSync(path.dirname(path.resolve(jsonOutPath)), { recursive: true });
      fs.writeFileSync(path.resolve(jsonOutPath), JSON.stringify(emptyReport, null, 2), 'utf8');
    }
    process.exitCode = 1;
    return;
  }

  const gateway = new MockCoupangGateway();
  await gateway.start();

  const db = new DbHarness('e2e-shopping-');
  db.initializeBaseline();
  seedStandardCatalog(db, gateway.baseUrl);

  const server = new ApiServerHarness({
    repoRoot,
    dbPath: db.dbPath,
    mode: 'mock',
    mockGatewayUrl: gateway.baseUrl,
  });

  const runStart = Date.now();
  const results: TestResult[] = [];
  let passed = 0;
  let failed = 0;

  let uiSessionPromise: Promise<UiSessionLike> | null = null;
  let uiSessionInstance: UiSession | null = null;

  try {
    console.log(
      `[E2E Runner] Starting default ApiServerHarness (DB=${db.dbPath}, Gateway=${gateway.baseUrl})...`
    );
    await server.start();
    console.log(
      `[E2E Runner] Default server ready at ${server.baseUrl} (PID=${server.pid ?? 'unknown'}). Running ${matched.length} test(s)...`
    );

    const ctx: TestContext = {
      repoRoot,
      db,
      gateway,
      server,
      baseUrl: server.baseUrl,
      buildNext,
      createClient: (baseUrl?: string) => new HttpClient(baseUrl ?? server.baseUrl),
      resetDefaultState: () => {
        gateway.reset();
        db.clearShoppingProducts();
        db.clearCoupangSettings();
        seedStandardCatalog(db, gateway.baseUrl);
      },
      withIsolatedEnv: async <T>(
        opts: IsolatedEnvOptions,
        fn: (env: IsolatedEnvHandle) => Promise<T>
      ): Promise<T> => {
        const isoDb = new DbHarness('e2e-shopping-iso-');
        isoDb.initializeBaseline();
        const useGateway = opts.serverMode === 'mock' && opts.seedGateway !== false;
        const isoGateway = useGateway ? new MockCoupangGateway() : null;
        if (isoGateway) {
          await isoGateway.start();
          if (opts.gatewayMode) {
            isoGateway.setMode(opts.gatewayMode);
          }
        }
        if (opts.seedDefaultDb && isoGateway) {
          seedStandardCatalog(isoDb, isoGateway.baseUrl);
        }
        if (opts.dbCoupangSettings) {
          isoDb.seedCoupangSettings(opts.dbCoupangSettings);
        } else if (opts.dbCoupangSettings === null) {
          isoDb.clearCoupangSettings();
        }

        const isoServer = new ApiServerHarness({
          repoRoot,
          dbPath: isoDb.dbPath,
          mode: opts.serverMode,
          mockGatewayUrl: isoGateway?.baseUrl,
          coupangEnv: opts.coupangEnv,
          readyTimeoutMs: opts.readyTimeoutMs,
        });

        try {
          await isoServer.start();
          const handle: IsolatedEnvHandle = {
            db: isoDb,
            gateway: isoGateway,
            server: isoServer,
            baseUrl: isoServer.baseUrl,
            createClient: () => new HttpClient(isoServer.baseUrl),
          };
          return await fn(handle);
        } finally {
          await isoServer.stop().catch(() => {});
          if (isoGateway) {
            await isoGateway.stop().catch(() => {});
          }
          await isoDb.cleanup().catch(() => {});
        }
      },
      getUiSession: () => {
        if (!uiSessionPromise) {
          const session = new UiSession(repoRoot, server.baseUrl, buildNext);
          uiSessionInstance = session;
          uiSessionPromise = session.start().then(() => session);
        }
        return uiSessionPromise;
      },
    };

    for (const tc of matched) {
      const t0 = Date.now();
      try {
        await tc.run(ctx);
        const durationMs = Date.now() - t0;
        passed++;
        results.push({
          id: tc.id,
          tier: tc.tier,
          feature: tc.feature,
          name: tc.name,
          status: 'pass',
          durationMs,
        });
        console.log(`  [PASS] ${tc.id} (${durationMs}ms) - ${tc.name}`);
      } catch (err: unknown) {
        const durationMs = Date.now() - t0;
        failed++;
        const errMessage = err instanceof Error ? err.stack ?? err.message : String(err);
        results.push({
          id: tc.id,
          tier: tc.tier,
          feature: tc.feature,
          name: tc.name,
          status: 'fail',
          durationMs,
          error: errMessage,
        });
        console.error(`  [FAIL] ${tc.id} (${durationMs}ms) - ${tc.name}\n${errMessage}`);
      }
    }
  } finally {
    const activeUi = uiSessionInstance as UiSession | null;
    if (activeUi) {
      await activeUi.stop().catch(() => {});
    }
    await server.stop().catch(() => {});
    await gateway.stop().catch(() => {});
    await db.cleanup().catch(() => {});
  }

  const totalDurationMs = Date.now() - runStart;
  const summary: E2ESummaryReport = {
    tierFilter: String(tierFilter),
    featureFilter,
    totalMatched: matched.length,
    executed: results.length,
    passed,
    failed,
    durationMs: totalDurationMs,
    results,
  };

  if (jsonOutPath) {
    fs.mkdirSync(path.dirname(path.resolve(jsonOutPath)), { recursive: true });
    fs.writeFileSync(path.resolve(jsonOutPath), JSON.stringify(summary, null, 2), 'utf8');
  }

  console.log(
    `\n[E2E Summary] tier=${String(tierFilter)} feature=${featureFilter ?? 'any'} | matched=${matched.length} executed=${results.length} passed=${passed} failed=${failed} duration=${totalDurationMs}ms`
  );

  process.exitCode = results.length > 0 && failed === 0 ? 0 : 1;
}

main().catch((err) => {
  console.error('[E2E Runner] Fatal error:', err);
  process.exitCode = 1;
});
