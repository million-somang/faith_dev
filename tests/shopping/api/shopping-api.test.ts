import assert from 'node:assert/strict';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { Hono } from 'hono';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const ROOT_DB_PATH = path.join(REPO_ROOT, 'faith-portal.db');

interface ApiEnvelope<T> {
    success?: boolean;
    status?: string;
    data?: T;
    meta?: {
        source?: string;
        isConfigured?: boolean;
        isLiveApi?: boolean;
        cached?: boolean;
        total?: number;
        reason?: string;
        page?: number;
        limit?: number;
        hasMore?: boolean;
    };
    error?: {
        code?: string;
        message?: string;
    };
}

interface ShoppingProductPayload {
    id: number | null;
    productId: string;
    productName: string;
    productPrice: number;
    originalPrice: number | null;
    discountRate: number;
    productImage: string;
    productUrl: string;
    categoryName: string;
    mallCategory: string;
    displaySection: string;
    isRocket: boolean;
    isFreeShipping: boolean;
    rating: number | null;
    reviewCount: number;
    curationPoint: string | null;
    badgeTag: string | null;
    isPinned: boolean;
    rank: number;
}

interface ShoppingCategoryPayload {
    id: string;
    name: string;
    icon: string;
    coupangCategoryId: number;
}

interface RecordedFetchCall {
    url: string;
    method: string;
    headers: Record<string, string>;
    body?: string;
}

function sleepMs(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function removeDirWithRetry(dirPath: string): void {
    if (!fs.existsSync(dirPath)) return;
    for (let attempt = 0; attempt < 20; attempt += 1) {
        try {
            fs.rmSync(dirPath, { recursive: true, force: true });
            return;
        } catch (err) {
            const code = err instanceof Error && 'code' in err ? String((err as NodeJS.ErrnoException).code) : '';
            if (code !== 'EBUSY' && code !== 'EPERM' && code !== 'ENOTEMPTY') {
                throw err;
            }
            const start = Date.now();
            while (Date.now() - start < 100) {
                // brief sync wait for Windows file handle release
            }
        }
    }
    fs.rmSync(dirPath, { recursive: true, force: true });
}

function killChildTreeSync(child: ChildProcess): void {
    const pid = child.pid;
    if (!pid) return;
    try {
        if (process.platform === 'win32') {
            execFileSync('taskkill', ['/T', '/F', '/PID', String(pid)], {
                stdio: 'ignore',
                windowsHide: true,
            });
        } else {
            child.kill('SIGKILL');
        }
    } catch {
        // ignore if already exited
    }
}

async function findFreePort(host = '127.0.0.1'): Promise<number> {
    return new Promise<number>((resolve, reject) => {
        const srv = net.createServer();
        srv.unref();
        srv.on('error', reject);
        srv.listen(0, host, () => {
            const addr = srv.address();
            if (!addr || typeof addr === 'string') {
                srv.close(() => reject(new Error('Failed to resolve ephemeral port')));
                return;
            }
            const port = addr.port;
            srv.close((err) => {
                if (err) reject(err);
                else resolve(port);
            });
        });
    });
}

class LocalServerHarness {
    public port = 0;
    public baseUrl = '';
    private child: ChildProcess | null = null;
    private readonly stdoutLines: string[] = [];
    private readonly stderrLines: string[] = [];
    private earlyExit: Error | null = null;
    private stopping = false;

    constructor(
        private readonly dbPath: string,
        private readonly fetchImpl: typeof fetch = globalThis.fetch
    ) {}

    public async start(): Promise<void> {
        this.port = await findFreePort('127.0.0.1');
        this.baseUrl = `http://127.0.0.1:${this.port}`;
        const tsxCli = path.resolve(REPO_ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs');
        const serverEntry = path.join('apps', 'api-server', 'src', 'server.ts');

        const child = spawn(process.execPath, [tsxCli, serverEntry], {
            cwd: REPO_ROOT,
            shell: false,
            windowsHide: true,
            stdio: ['ignore', 'pipe', 'pipe'],
            env: {
                ...process.env,
                PORT: String(this.port),
                DATABASE_PATH: this.dbPath,
                NODE_ENV: 'test',
                ENABLE_RSS_SCHEDULER: 'false',
                TELEGRAM_BOT_TOKEN: '',
                TELEGRAM_CHAT_ID: '',
                COUPANG_ACCESS_KEY: '',
                COUPANG_SECRET_KEY: '',
                COUPANG_TRACKING_CODE: '',
            },
        });

        this.child = child;
        child.stdout?.on('data', (chunk: Buffer) => {
            this.stdoutLines.push(chunk.toString('utf8'));
        });
        child.stderr?.on('data', (chunk: Buffer) => {
            this.stderrLines.push(chunk.toString('utf8'));
        });
        child.once('exit', (code, signal) => {
            if (!this.stopping) {
                this.earlyExit = new Error(`server.ts exited early (code=${code}, signal=${signal})`);
            }
        });

        const deadline = Date.now() + 15000;
        while (Date.now() < deadline) {
            if (this.earlyExit) {
                throw new Error(
                    `${this.earlyExit.message}\nstdout:\n${this.stdoutLines.join('')}\nstderr:\n${this.stderrLines.join('')}`
                );
            }
            try {
                const res = await this.fetchImpl(`${this.baseUrl}/health`, {
                    headers: { 'User-Agent': 'FaithPortal-E2E/1.0' },
                    signal: AbortSignal.timeout(1500),
                });
                if (res.status === 200) {
                    const body = (await res.json()) as { status?: string; db?: string };
                    if (body.status === 'ok' && body.db === 'connected') {
                        return;
                    }
                }
            } catch {
                // server still booting
            }
            await sleepMs(150);
        }
        const logs = `stdout:\n${this.stdoutLines.join('')}\nstderr:\n${this.stderrLines.join('')}`;
        await this.stop();
        throw new Error(`Timed out waiting for ephemeral server at ${this.baseUrl}\n${logs}`);
    }

    public async stop(): Promise<void> {
        if (!this.child) return;
        this.stopping = true;
        const child = this.child;
        const waitExit =
            child.exitCode !== null || child.signalCode !== null
                ? Promise.resolve()
                : new Promise<void>((resolve) => {
                      const timer = setTimeout(resolve, 3000);
                      child.once('close', () => {
                          clearTimeout(timer);
                          resolve();
                      });
                  });
        killChildTreeSync(child);
        await waitExit;
        this.child = null;
    }
}

async function runTests(): Promise<void> {
    const rootDbExistedBefore = fs.existsSync(ROOT_DB_PATH);
    const tempDirA = path.join(os.tmpdir(), `shopping-api-test-a-${crypto.randomUUID()}`);
    const tempDirB = path.join(os.tmpdir(), `shopping-api-test-b-${crypto.randomUUID()}`);
    fs.mkdirSync(tempDirA, { recursive: true });
    fs.mkdirSync(tempDirB, { recursive: true });

    const dbPathA = path.join(tempDirA, 'test.db');
    const dbPathB = path.join(tempDirB, 'server-test.db');

    const prevDbPath = process.env.DATABASE_PATH;
    const prevAk = process.env.COUPANG_ACCESS_KEY;
    const prevSk = process.env.COUPANG_SECRET_KEY;
    const prevTc = process.env.COUPANG_TRACKING_CODE;
    const prevTrustProxy = process.env.TRUST_PROXY;

    process.env.DATABASE_PATH = dbPathA;
    delete process.env.COUPANG_ACCESS_KEY;
    delete process.env.COUPANG_SECRET_KEY;
    delete process.env.COUPANG_TRACKING_CODE;

    const { pool } = await import('@faithportal/database');
    const { shoppingRoutes } = await import('../../../apps/api-server/src/routes/shopping.routes.js');
    const { invalidateShoppingCache } = await import(
        '../../../apps/api-server/src/services/shopping.service.js'
    );
    const { ShoppingAdminService } = await import(
        '../../../apps/api-server/src/services/shopping-admin.service.js'
    );

    const app = new Hono();
    app.route('/', shoppingRoutes);

    const originalFetch = globalThis.fetch;
    let fetchHandler: (url: string, init?: RequestInit) => Promise<Response> = async () => {
        throw new Error('Unexpected fetch call');
    };
    const recordedCalls: RecordedFetchCall[] = [];

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        const headers: Record<string, string> = {};
        if (init?.headers) {
            if (init.headers instanceof Headers) {
                init.headers.forEach((v, k) => {
                    headers[k] = v;
                });
            } else if (Array.isArray(init.headers)) {
                for (const [k, v] of init.headers) {
                    headers[k] = v;
                }
            } else {
                Object.assign(headers, init.headers);
            }
        }
        recordedCalls.push({
            url,
            method: (init?.method || 'GET').toUpperCase(),
            headers,
            body: typeof init?.body === 'string' ? init.body : undefined,
        });
        return fetchHandler(url, init);
    }) as typeof fetch;

    const serverHarness = new LocalServerHarness(dbPathB, originalFetch);
    let passed = 0;

    async function testCase(name: string, fn: () => Promise<void>): Promise<void> {
        const t0 = Date.now();
        await fn();
        passed += 1;
        console.log(`PASS ${name} (${Date.now() - t0}ms)`);
    }

    try {
        // TC-01: Categories Alignment
        await testCase('TC-01 Categories alignment with MALL_CATEGORIES & COUPANG_OFFICIAL_CATEGORIES', async () => {
            const res = await app.request('/api/shopping/categories');
            assert.equal(res.status, 200);
            const json = (await res.json()) as ApiEnvelope<ShoppingCategoryPayload[]>;
            assert.equal(json.success, true);
            assert.equal(json.status, 'success');
            assert.ok(Array.isArray(json.data));

            const catMap = new Map(json.data.map((c) => [c.id, c.coupangCategoryId]));
            assert.equal(catMap.get('digital'), 1016);
            assert.equal(catMap.get('food'), 1012);
            assert.equal(catMap.get('living'), 1014);
            assert.equal(catMap.get('fashion'), 1001);
            assert.equal(catMap.get('beauty'), 1010);
            assert.equal(catMap.get('home'), 1015);
            assert.equal(catMap.get('sports'), 1017);
            assert.equal(catMap.get('pets'), 1029);
            assert.equal(catMap.get('etc'), 1019);
            assert.equal(catMap.get('curation'), 1016);
            assert.equal(catMap.get('all'), 0);
        });

        // TC-02: Honest Empty / Unconfigured State — Zero Mock Data
        await testCase('TC-02 Honest empty state when unconfigured & DB empty (zero mock data)', async () => {
            const endpoints = [
                '/api/shopping/viral',
                '/api/shopping/goldbox',
                '/api/shopping/best?categoryId=1016',
                '/api/shopping/products',
            ];
            for (const ep of endpoints) {
                const res = await app.request(ep);
                assert.equal(res.status, 200, `${ep} should return 200`);
                const rawText = await res.text();
                assert.equal(rawText.includes('sample-'), false, `${ep} must not contain sample- URLs`);
                assert.equal(rawText.includes('unsplash.com'), false, `${ep} must not contain unsplash URLs`);

                const json = JSON.parse(rawText) as ApiEnvelope<ShoppingProductPayload[]>;
                assert.equal(json.success, true);
                assert.equal(json.status, 'success');
                assert.deepEqual(json.data, []);
                assert.equal(json.meta?.source, 'empty');
                assert.equal(json.meta?.isConfigured, false);
                assert.equal(json.meta?.isLiveApi, false);
                assert.equal(json.meta?.reason, 'COUPANG_NOT_CONFIGURED');
            }
            assert.equal(recordedCalls.length, 0);
        });

        // TC-03: Unconfigured Deeplink Rejection & Input Validation
        await testCase('TC-03 Unconfigured deeplink returns 503 & invalid URLs return 400', async () => {
            const unconfRes = await app.request('/api/shopping/deeplink', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ urls: ['https://www.coupang.com/vp/products/123456'] }),
            });
            assert.equal(unconfRes.status, 503);
            const unconfJson = (await unconfRes.json()) as ApiEnvelope<unknown>;
            assert.equal(unconfJson.success, false);
            assert.equal(unconfJson.error?.code, 'COUPANG_NOT_CONFIGURED');

            const badUrlRes = await app.request('/api/shopping/deeplink', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ urls: ['https://evil.example.com/item/1'] }),
            });
            assert.equal(badUrlRes.status, 400);
            const badUrlJson = (await badUrlRes.json()) as ApiEnvelope<unknown>;
            assert.equal(badUrlJson.success, false);
            assert.equal(badUrlJson.error?.code, 'INVALID_INPUT');

            const emptyRes = await app.request('/api/shopping/deeplink', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ urls: [] }),
            });
            assert.equal(emptyRes.status, 400);
        });

        // TC-04: Credential Resolution Priority (DB > Env)
        await testCase('TC-04 Credential resolution priority (DB overrides .env)', async () => {
            recordedCalls.length = 0;
            process.env.COUPANG_ACCESS_KEY = 'env-ak-111';
            process.env.COUPANG_SECRET_KEY = 'env-sk-111';
            process.env.COUPANG_TRACKING_CODE = 'envsub';

            fetchHandler = async () =>
                new Response(
                    JSON.stringify({
                        rCode: '0',
                        rMessage: 'SUCCESS',
                        data: [
                            {
                                productId: 9001,
                                productName: 'Env Key Test Product',
                                productPrice: 15000,
                                productImage: 'https://thumbnail6.coupangcdn.com/thumbnails/remote/test.jpg',
                                productUrl: 'https://link.coupang.com/re/AFFSDP?test=1',
                                isRocket: true,
                                isFreeShipping: true,
                            },
                        ],
                    }),
                    { status: 200, headers: { 'Content-Type': 'application/json' } }
                );

            const envRes = await app.request('/api/shopping/goldbox');
            assert.equal(envRes.status, 200);
            assert.equal(recordedCalls.length, 1);
            assert.ok(recordedCalls[0].headers.Authorization.includes('access-key=env-ak-111'));
            assert.ok(recordedCalls[0].url.includes('subId=envsub'));

            // Now save DB credentials and verify DB overrides env
            await ShoppingAdminService.saveSettings('test-admin', {
                accessKey: 'db-ak-222',
                secretKey: 'db-sk-222',
                defaultSubId: 'dbsub',
            });

            const dbRes = await app.request('/api/shopping/goldbox');
            assert.equal(dbRes.status, 200);
            assert.equal(recordedCalls.length, 2);
            assert.ok(recordedCalls[1].headers.Authorization.includes('access-key=db-ak-222'));
            assert.ok(recordedCalls[1].url.includes('subId=dbsub'));
        });

        // TC-05: HMAC-SHA256 Signature & Live Coupang API Mapping + TTL Cache
        await testCase('TC-05 HMAC-SHA256 header format, Coupang DTO mapping & TTL caching', async () => {
            invalidateShoppingCache();
            recordedCalls.length = 0;

            fetchHandler = async (url) => {
                if (url.includes('/products/bestcategories/1016')) {
                    return new Response(
                        JSON.stringify({
                            rCode: '0',
                            rMessage: 'SUCCESS',
                            data: [
                                {
                                    productId: 55501,
                                    productName: '무선 블루투스 이어폰 프로',
                                    productPrice: 39000,
                                    originalPrice: 52000,
                                    productImage: 'https://thumbnail6.coupangcdn.com/earbud.jpg',
                                    productUrl: 'https://link.coupang.com/a/earbud',
                                    categoryName: '가전디지털',
                                    isRocket: true,
                                    isFreeShipping: true,
                                    rating: 4.8,
                                    reviewCount: 412,
                                },
                            ],
                        }),
                        { status: 200, headers: { 'Content-Type': 'application/json' } }
                    );
                }
                if (url.includes('/products/search')) {
                    return new Response(
                        JSON.stringify({
                            rCode: 'SUCCESS',
                            rMessage: 'OK',
                            data: {
                                productData: [
                                    {
                                        productId: 77701,
                                        productName: '보온 스텐 텀블러 500ml',
                                        productPrice: 18900,
                                        originalPrice: 27000,
                                        discountRate: 30,
                                        productImage: 'https://thumbnail6.coupangcdn.com/tumbler.jpg',
                                        productUrl: 'https://link.coupang.com/a/tumbler',
                                        isRocket: true,
                                        isFreeShipping: true,
                                        rating: 4.9,
                                        reviewCount: 1200,
                                    },
                                ],
                            },
                        }),
                        { status: 200, headers: { 'Content-Type': 'application/json' } }
                    );
                }
                if (url.includes('/deeplink')) {
                    return new Response(
                        JSON.stringify({
                            rCode: '0',
                            rMessage: 'SUCCESS',
                            data: [
                                {
                                    originalUrl: 'https://www.coupang.com/vp/products/77701',
                                    shortenUrl: 'https://link.coupang.com/a/short77701',
                                    landingUrl: 'https://www.coupang.com/vp/products/77701?subid=dbsub',
                                },
                            ],
                        }),
                        { status: 200, headers: { 'Content-Type': 'application/json' } }
                    );
                }
                return new Response(JSON.stringify({ rCode: '0', rMessage: 'SUCCESS', data: [] }), {
                    status: 200,
                });
            };

            const hmacRegex =
                /^CEA algorithm=HmacSHA256, access-key=db-ak-222, signed-date=\d{6}T\d{6}Z, signature=[0-9a-f]{64}$/;

            // 1) Best categories 1016 + cache check
            const best1 = await app.request('/api/shopping/best?categoryId=1016&limit=5');
            assert.equal(best1.status, 200);
            const best1Json = (await best1.json()) as ApiEnvelope<ShoppingProductPayload[]>;
            assert.equal(best1Json.meta?.source, 'coupang_api');
            assert.equal(best1Json.meta?.isLiveApi, true);
            assert.equal(best1Json.meta?.cached, false);
            assert.equal(best1Json.data?.length, 1);
            assert.equal(best1Json.data?.[0].id, null);
            assert.equal(best1Json.data?.[0].productId, '55501');
            assert.equal(best1Json.data?.[0].discountRate, 25); // computed (52000-39000)/52000
            assert.match(recordedCalls[0].headers.Authorization, hmacRegex);

            const best2 = await app.request('/api/shopping/best?categoryId=1016&limit=5');
            assert.equal(best2.status, 200);
            const best2Json = (await best2.json()) as ApiEnvelope<ShoppingProductPayload[]>;
            assert.equal(best2Json.meta?.source, 'cache');
            assert.equal(best2Json.meta?.cached, true);
            assert.equal(recordedCalls.length, 1, 'TTL cache must avoid second Coupang fetch');

            // 2) Search endpoint + cache check
            const search1 = await app.request('/api/shopping/products?keyword=%ED%85%80%EB%B8%94%EB%9F%AC');
            assert.equal(search1.status, 200);
            const search1Json = (await search1.json()) as ApiEnvelope<ShoppingProductPayload[]>;
            assert.equal(search1Json.meta?.source, 'coupang_api');
            assert.equal(search1Json.data?.[0].productId, '77701');
            assert.match(recordedCalls[1].headers.Authorization, hmacRegex);

            const search2 = await app.request('/api/shopping/products?keyword=%ED%85%80%EB%B8%94%EB%9F%AC');
            assert.equal(search2.status, 200);
            const search2Json = (await search2.json()) as ApiEnvelope<ShoppingProductPayload[]>;
            assert.equal(search2Json.meta?.cached, true);
            assert.equal(recordedCalls.length, 2);

            // 3) Deeplink conversion
            const dlRes = await app.request('/api/shopping/deeplink', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ urls: ['https://www.coupang.com/vp/products/77701'] }),
            });
            assert.equal(dlRes.status, 200);
            const dlJson = (await dlRes.json()) as ApiEnvelope<Array<{ shortenUrl: string }>>;
            assert.equal(dlJson.success, true);
            assert.equal(dlJson.data?.[0].shortenUrl, 'https://link.coupang.com/a/short77701');
            assert.match(recordedCalls[2].headers.Authorization, hmacRegex);
        });

        // TC-06: DB Curation + Hybrid Merge + Soft Delete / Hidden Exclusion + Backward Compat
        await testCase('TC-06 DB curation, pinned ordering, Soft Delete/hidden exclusion & pagination', async () => {
            invalidateShoppingCache();
            recordedCalls.length = 0;

            await ShoppingAdminService.importProducts(
                [
                    {
                        productId: 'DB-VIRAL-1',
                        productName: '큐레이션 고정 신박템 A',
                        productPrice: 25000,
                        originalPrice: 35000,
                        productImage: 'https://thumbnail6.coupangcdn.com/db1.jpg',
                        productUrl: 'https://link.coupang.com/a/db1',
                        isRocket: true,
                        curationPoint: '초고속 충전 지원',
                        badgeTag: '추천',
                    },
                    {
                        productId: 'DB-VIRAL-2',
                        productName: '일반 신박템 B',
                        productPrice: 12000,
                        productImage: 'https://thumbnail6.coupangcdn.com/db2.jpg',
                        productUrl: 'https://link.coupang.com/a/db2',
                        isRocket: false,
                    },
                    {
                        productId: 'DB-HIDDEN-3',
                        productName: '숨김 처리 상품 C',
                        productPrice: 15000,
                        productImage: 'https://thumbnail6.coupangcdn.com/db3.jpg',
                        productUrl: 'https://link.coupang.com/a/db3',
                        isRocket: true,
                    },
                    {
                        productId: 'DB-DELETED-4',
                        productName: '삭제 처리 상품 D',
                        productPrice: 9000,
                        productImage: 'https://thumbnail6.coupangcdn.com/db4.jpg',
                        productUrl: 'https://link.coupang.com/a/db4',
                        isRocket: true,
                    },
                ],
                'curation',
                'viral',
                'search'
            );

            const listed = await ShoppingAdminService.listProducts({});
            const byPid = new Map(listed.products.map((p) => [p.coupangProductId, p]));
            const row1 = byPid.get('DB-VIRAL-1');
            const row2 = byPid.get('DB-VIRAL-2');
            const row3 = byPid.get('DB-HIDDEN-3');
            const row4 = byPid.get('DB-DELETED-4');
            assert.ok(row1 && row2 && row3 && row4);

            await ShoppingAdminService.updateProduct(row2.id, { isPinned: false, sortOrder: 1 });
            await ShoppingAdminService.updateProduct(row1.id, { isPinned: true, sortOrder: 50 });
            await ShoppingAdminService.toggleProductStatus(row3.id, 'hidden');
            await ShoppingAdminService.softDeleteProduct(row4.id);

            // Live API returns 1 extra item for viral fallback and digital browse
            fetchHandler = async () =>
                new Response(
                    JSON.stringify({
                        rCode: '0',
                        rMessage: 'SUCCESS',
                        data: [
                            {
                                productId: 88801,
                                productName: '라이브 API 보충 상품',
                                productPrice: 44000,
                                productImage: 'https://thumbnail6.coupangcdn.com/live88801.jpg',
                                productUrl: 'https://link.coupang.com/a/live88801',
                                isRocket: true,
                                rating: 4.7,
                                reviewCount: 50,
                            },
                        ],
                    }),
                    { status: 200, headers: { 'Content-Type': 'application/json' } }
                );

            const viralRes = await app.request('/api/shopping/viral?limit=4');
            assert.equal(viralRes.status, 200);
            const viralJson = (await viralRes.json()) as ApiEnvelope<ShoppingProductPayload[]>;
            assert.equal(viralJson.success, true);
            assert.equal(viralJson.status, 'success');
            assert.ok(Array.isArray(viralJson.data));
            const viralIds = viralJson.data.map((i) => i.productId);
            assert.equal(viralIds[0], 'DB-VIRAL-1', 'Pinned DB product must come first');
            assert.equal(viralIds[1], 'DB-VIRAL-2');
            assert.ok(!viralIds.includes('DB-HIDDEN-3'), 'Hidden product must be excluded');
            assert.ok(!viralIds.includes('DB-DELETED-4'), 'Soft-deleted product must be excluded');
            assert.ok(viralIds.includes('88801'), 'Live fallback item should supplement up to limit');
            assert.equal(viralJson.meta?.source, 'hybrid');

            // /api/shopping/products filter + sort + pagination check
            const prodRes = await app.request(
                '/api/shopping/products?category=curation&sort=price_asc&rocket=true&page=1&limit=1'
            );
            assert.equal(prodRes.status, 200);
            const prodJson = (await prodRes.json()) as ApiEnvelope<ShoppingProductPayload[]>;
            assert.equal(prodJson.data?.length, 1);
            assert.equal(prodJson.data?.[0].productId, 'DB-VIRAL-1');
            assert.equal(prodJson.meta?.page, 1);
            assert.equal(prodJson.meta?.limit, 1);
            assert.equal(prodJson.meta?.total, 2); // DB-VIRAL-1 (25000, rocket) + 88801 (44000, rocket)
            assert.equal(prodJson.meta?.hasMore, true);
        });

        // TC-07: Admin Cache Invalidation Hook
        await testCase('TC-07 Admin mutations invalidate shopping cache immediately', async () => {
            // Prime cache for /viral
            const first = await app.request('/api/shopping/viral?limit=4');
            assert.equal(first.status, 200);
            const second = await app.request('/api/shopping/viral?limit=4');
            const secondJson = (await second.json()) as ApiEnvelope<ShoppingProductPayload[]>;
            assert.equal(secondJson.meta?.cached, true);

            // Mutate via ShoppingAdminService -> must invalidate cache
            const listed = await ShoppingAdminService.listProducts({});
            const target = listed.products.find((p) => p.coupangProductId === 'DB-VIRAL-2');
            assert.ok(target);
            await ShoppingAdminService.updateProduct(target.id, { productName: '수정된 신박템 B-NEW' });

            const afterUpdate = await app.request('/api/shopping/viral?limit=4');
            assert.equal(afterUpdate.status, 200);
            const afterJson = (await afterUpdate.json()) as ApiEnvelope<ShoppingProductPayload[]>;
            assert.equal(afterJson.meta?.cached, false);
            const updatedItem = afterJson.data?.find((p) => p.productId === 'DB-VIRAL-2');
            assert.equal(updatedItem?.productName, '수정된 신박템 B-NEW');
        });

        // TC-08: Upstream Error Classification (429, 500, Timeout)
        await testCase('TC-08 Upstream 429, 500, Timeout map to 502/503 without mock fallback', async () => {
            // Clear DB products & credentials cache so live endpoints have no DB/stale fallback
            await pool.query(`UPDATE shopping_products SET is_deleted = 1, status = 'deleted'`);
            invalidateShoppingCache();

            // 1) Upstream 429 -> 503 COUPANG_RATE_LIMITED
            fetchHandler = async () => new Response('Rate limited', { status: 429 });
            const r429 = await app.request('/api/shopping/goldbox');
            assert.equal(r429.status, 503);
            const j429 = (await r429.json()) as ApiEnvelope<unknown>;
            assert.equal(j429.success, false);
            assert.equal(j429.error?.code, 'COUPANG_RATE_LIMITED');

            // 2) Upstream 500 -> 502 COUPANG_UPSTREAM_ERROR
            fetchHandler = async () => new Response('Internal server error', { status: 500 });
            const r500 = await app.request('/api/shopping/best?categoryId=1016');
            assert.equal(r500.status, 502);
            const j500 = (await r500.json()) as ApiEnvelope<unknown>;
            assert.equal(j500.success, false);
            assert.equal(j500.error?.code, 'COUPANG_UPSTREAM_ERROR');

            // 3) TimeoutError -> 502 COUPANG_UPSTREAM_TIMEOUT
            fetchHandler = async () => {
                const err = new Error('The operation timed out');
                err.name = 'TimeoutError';
                throw err;
            };
            const rTimeout = await app.request('/api/shopping/products?keyword=test');
            assert.equal(rTimeout.status, 502);
            const jTimeout = (await rTimeout.json()) as ApiEnvelope<unknown>;
            assert.equal(jTimeout.success, false);
            assert.equal(jTimeout.error?.code, 'COUPANG_UPSTREAM_TIMEOUT');

            const rDlTimeout = await app.request('/api/shopping/deeplink', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ urls: ['https://www.coupang.com/vp/products/123'] }),
            });
            assert.equal(rDlTimeout.status, 502);
            const jDlTimeout = (await rDlTimeout.json()) as ApiEnvelope<unknown>;
            assert.equal(jDlTimeout.error?.code, 'COUPANG_UPSTREAM_TIMEOUT');
        });

        // TC-09: Public Click Tracking POST /api/shopping/click
        await testCase('TC-09 Public click tracking validation & DB click_count increment', async () => {
            await ShoppingAdminService.importProducts(
                [
                    {
                        productId: 'CLICK-TARGET-1',
                        productName: '클릭 테스트 상품',
                        productPrice: 19900,
                        productImage: 'https://thumbnail6.coupangcdn.com/click.jpg',
                        productUrl: 'https://link.coupang.com/a/click1',
                    },
                ],
                'digital',
                'general',
                'search'
            );

            const listed = await ShoppingAdminService.listProducts({});
            const target = listed.products.find((p) => p.coupangProductId === 'CLICK-TARGET-1');
            assert.ok(target);

            // Invalid requests -> 400
            for (const badBody of [{}, { id: -1 }, { id: 'abc' }, { productId: '   ' }]) {
                const badRes = await app.request('/api/shopping/click', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(badBody),
                });
                assert.equal(badRes.status, 400);
                const badJson = (await badRes.json()) as ApiEnvelope<unknown>;
                assert.equal(badJson.success, false);
                assert.equal(badJson.error?.code, 'INVALID_INPUT');
            }

            // Valid by id
            const byIdRes = await app.request('/api/shopping/click', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: target.id }),
            });
            assert.equal(byIdRes.status, 200);
            const byIdJson = (await byIdRes.json()) as ApiEnvelope<{ recorded: boolean }>;
            assert.equal(byIdJson.success, true);
            assert.equal(byIdJson.data?.recorded, true);

            // Valid by productId
            const byPidRes = await app.request('/api/shopping/click', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ productId: 'CLICK-TARGET-1' }),
            });
            assert.equal(byPidRes.status, 200);
            const byPidJson = (await byPidRes.json()) as ApiEnvelope<{ recorded: boolean }>;
            assert.equal(byPidJson.data?.recorded, true);

            const after = await ShoppingAdminService.getProductById(target.id);
            assert.equal(after?.clickCount, 2);

            // Non-existent product -> 200 { recorded: false }
            const missRes = await app.request('/api/shopping/click', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ productId: 'NON-EXISTENT-999' }),
            });
            assert.equal(missRes.status, 200);
            const missJson = (await missRes.json()) as ApiEnvelope<{ recorded: boolean }>;
            assert.equal(missJson.data?.recorded, false);
        });

        // TC-10: Live Ephemeral Server Subprocess Verification
        await testCase('TC-10 Live server.ts subprocess via ServerHarness (DB, /click, /deeplink 503)', async () => {
            await serverHarness.start();

            const healthRes = await originalFetch(`${serverHarness.baseUrl}/health`, {
                headers: { 'User-Agent': 'FaithPortal-E2E/1.0' },
            });
            assert.equal(healthRes.status, 200);

            // Trigger lazy table creation on fresh DB
            const emptyRes = await originalFetch(`${serverHarness.baseUrl}/api/shopping/viral`, {
                headers: { 'User-Agent': 'FaithPortal-E2E/1.0' },
            });
            assert.equal(emptyRes.status, 200);
            const emptyJson = (await emptyRes.json()) as ApiEnvelope<ShoppingProductPayload[]>;
            assert.deepEqual(emptyJson.data, []);
            assert.equal(emptyJson.meta?.source, 'empty');

            // Seed 1 active, 1 hidden, 1 deleted row directly in temp SQLite DB
            const seedDb = new Database(dbPathB);
            try {
                const insertStmt = seedDb.prepare(`
                    INSERT INTO shopping_products (
                        coupang_product_id, source_type, mall_category, display_section,
                        product_name, product_price, product_image, product_url,
                        status, is_deleted
                    ) VALUES (?, 'search', 'curation', 'viral', ?, ?, 'https://thumbnail6.coupangcdn.com/s.jpg', ?, ?, ?)
                `);
                insertStmt.run('SRV-ACTIVE-1', '서버검증 활성상품', 29900, 'https://link.coupang.com/a/srv1', 'active', 0);
                insertStmt.run('SRV-HIDDEN-2', '서버검증 숨김상품', 19900, 'https://link.coupang.com/a/srv2', 'hidden', 0);
                insertStmt.run('SRV-DELETED-3', '서버검증 삭제상품', 9900, 'https://link.coupang.com/a/srv3', 'deleted', 1);
            } finally {
                seedDb.close();
            }

            const viralRes = await originalFetch(`${serverHarness.baseUrl}/api/shopping/viral`, {
                headers: { 'User-Agent': 'FaithPortal-E2E/1.0' },
            });
            assert.equal(viralRes.status, 200);
            const viralJson = (await viralRes.json()) as ApiEnvelope<ShoppingProductPayload[]>;
            assert.equal(viralJson.data?.length, 1);
            assert.equal(viralJson.data?.[0].productId, 'SRV-ACTIVE-1');
            assert.equal(viralJson.meta?.source, 'db');

            const activeId = viralJson.data?.[0].id;
            assert.ok(typeof activeId === 'number' && activeId > 0);

            const clickRes = await originalFetch(`${serverHarness.baseUrl}/api/shopping/click`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'User-Agent': 'FaithPortal-E2E/1.0',
                },
                body: JSON.stringify({ id: activeId }),
            });
            assert.equal(clickRes.status, 200);
            const clickJson = (await clickRes.json()) as ApiEnvelope<{ recorded: boolean }>;
            assert.equal(clickJson.data?.recorded, true);

            const checkDb = new Database(dbPathB, { readonly: true });
            try {
                const row = checkDb
                    .prepare('SELECT click_count FROM shopping_products WHERE id = ?')
                    .get(activeId) as { click_count: number } | undefined;
                assert.equal(row?.click_count, 1);
            } finally {
                checkDb.close();
            }

            const dlRes = await originalFetch(`${serverHarness.baseUrl}/api/shopping/deeplink`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'User-Agent': 'FaithPortal-E2E/1.0',
                },
                body: JSON.stringify({ urls: ['https://www.coupang.com/vp/products/12345'] }),
            });
            assert.equal(dlRes.status, 503);
            const dlJson = (await dlRes.json()) as ApiEnvelope<unknown>;
            assert.equal(dlJson.success, false);
            assert.equal(dlJson.error?.code, 'COUPANG_NOT_CONFIGURED');
        });

        // TC-11: P1-CLICK-NULL-ID — { id: null, productId } & invalid non-null id handling
        await testCase('TC-11 P1-CLICK-NULL-ID click tracking allows id: null with valid productId', async () => {
            const listed = await ShoppingAdminService.listProducts({});
            const target = listed.products.find((p) => p.coupangProductId === 'CLICK-TARGET-1');
            assert.ok(target);
            const countBefore = target.clickCount;

            // Valid DB product with id: null + productId
            const nullIdDbRes = await app.request('/api/shopping/click', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: null, productId: 'CLICK-TARGET-1' }),
            });
            assert.equal(nullIdDbRes.status, 200);
            const nullIdDbJson = (await nullIdDbRes.json()) as ApiEnvelope<{ recorded: boolean }>;
            assert.equal(nullIdDbJson.success, true);
            assert.equal(nullIdDbJson.data?.recorded, true);

            const after = await ShoppingAdminService.getProductById(target.id);
            assert.equal(after?.clickCount, countBefore + 1);

            // Live non-DB product with id: null + productId -> 200 { recorded: false }
            const nullIdLiveRes = await app.request('/api/shopping/click', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: null, productId: 'LIVE-ONLY-NON-DB' }),
            });
            assert.equal(nullIdLiveRes.status, 200);
            const nullIdLiveJson = (await nullIdLiveRes.json()) as ApiEnvelope<{ recorded: boolean }>;
            assert.equal(nullIdLiveJson.success, true);
            assert.equal(nullIdLiveJson.data?.recorded, false);

            // id: null without productId, and invalid non-null ids with productId -> 400 INVALID_INPUT
            for (const badBody of [
                { id: null },
                { id: -1, productId: 'CLICK-TARGET-1' },
                { id: 0, productId: 'CLICK-TARGET-1' },
                { id: 1.5, productId: 'CLICK-TARGET-1' },
                { id: 'abc', productId: 'CLICK-TARGET-1' },
            ]) {
                const badRes = await app.request('/api/shopping/click', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(badBody),
                });
                assert.equal(badRes.status, 400);
                const badJson = (await badRes.json()) as ApiEnvelope<unknown>;
                assert.equal(badJson.success, false);
                assert.equal(badJson.error?.code, 'INVALID_INPUT');
            }
        });

        // TC-12: P2-NULL-JSON-CRASH — Upstream HTTP 200 returning null / non-object JSON -> 502 COUPANG_UPSTREAM_ERROR
        await testCase('TC-12 P2-NULL-JSON-CRASH upstream 200 null/non-object JSON maps to 502', async () => {
            invalidateShoppingCache();

            for (const [idx, rawBody] of ['null', '[]', '123'].entries()) {
                fetchHandler = async () =>
                    new Response(rawBody, {
                        status: 200,
                        headers: { 'Content-Type': 'application/json' },
                    });

                const res = await app.request(`/api/shopping/products?keyword=badjson${idx}`);
                assert.equal(res.status, 502, `Expected 502 for upstream JSON ${rawBody}`);
                const json = (await res.json()) as ApiEnvelope<unknown>;
                assert.equal(json.success, false);
                assert.equal(json.error?.code, 'COUPANG_UPSTREAM_ERROR');
            }
        });

        // TC-13: P2-DEGRADED-CACHE-POISON — Degraded DB fallback on upstream error must not poison cache
        await testCase('TC-13 P2-DEGRADED-CACHE-POISON recovers to hybrid after transient upstream error', async () => {
            await ShoppingAdminService.importProducts(
                [
                    {
                        productId: 'DEGRADED-DB-1',
                        productName: '식품 장애복구 DB 상품',
                        productPrice: 15000,
                        productImage: 'https://thumbnail6.coupangcdn.com/degraded-db.jpg',
                        productUrl: 'https://link.coupang.com/a/degraded-db',
                    },
                ],
                'food',
                'general',
                'search'
            );
            invalidateShoppingCache();

            // 1) Transient upstream 500 -> DB fallback with reason, NOT cached
            fetchHandler = async () => new Response('Upstream error', { status: 500 });
            const degradedRes = await app.request('/api/shopping/products?category=food');
            assert.equal(degradedRes.status, 200);
            const degradedJson = (await degradedRes.json()) as ApiEnvelope<ShoppingProductPayload[]>;
            assert.equal(degradedJson.meta?.source, 'db');
            assert.equal(degradedJson.meta?.cached, false);
            assert.equal(degradedJson.meta?.reason, 'COUPANG_UPSTREAM_ERROR');
            assert.equal(degradedJson.data?.length, 1);
            assert.equal(degradedJson.data?.[0].productId, 'DEGRADED-DB-1');

            // 2) Upstream recovers -> immediate hybrid response with live items (no cache poison)
            fetchHandler = async () =>
                new Response(
                    JSON.stringify({
                        rCode: '0',
                        rMessage: 'SUCCESS',
                        data: [
                            {
                                productId: 91002,
                                productName: '식품 복구 라이브 상품',
                                productPrice: 12000,
                                productImage: 'https://thumbnail6.coupangcdn.com/degraded-live.jpg',
                                productUrl: 'https://link.coupang.com/a/degraded-live',
                                isRocket: true,
                            },
                        ],
                    }),
                    { status: 200, headers: { 'Content-Type': 'application/json' } }
                );

            const recoveredRes = await app.request('/api/shopping/products?category=food');
            assert.equal(recoveredRes.status, 200);
            const recoveredJson = (await recoveredRes.json()) as ApiEnvelope<ShoppingProductPayload[]>;
            assert.equal(recoveredJson.meta?.source, 'hybrid');
            assert.equal(recoveredJson.meta?.isLiveApi, true);
            assert.equal(recoveredJson.meta?.cached, false);
            assert.equal(recoveredJson.meta?.reason, undefined);
            const recoveredIds = (recoveredJson.data ?? []).map((item) => item.productId);
            assert.ok(recoveredIds.includes('DEGRADED-DB-1'));
            assert.ok(recoveredIds.includes('91002'));
        });

        // TC-14: P3-PAGINATION-BOUNDARY — Consistent meta.total and zero page overlap when DB rows > limit
        await testCase('TC-14 P3-PAGINATION-BOUNDARY consistent total & zero duplicates across pages', async () => {
            const dbBatch = Array.from({ length: 21 }, (_, idx) => ({
                productId: `PAG-DB-${String(idx + 1).padStart(2, '0')}`,
                productName: `생활 페이지 테스트 DB 상품 ${idx + 1}`,
                productPrice: 10000 + idx * 1000,
                productImage: `https://thumbnail6.coupangcdn.com/pag-db-${idx + 1}.jpg`,
                productUrl: `https://link.coupang.com/a/pag-db-${idx + 1}`,
                isRocket: true,
            }));
            await ShoppingAdminService.importProducts(dbBatch, 'living', 'general', 'search');
            invalidateShoppingCache();

            const liveBatch = Array.from({ length: 5 }, (_, idx) => ({
                productId: 95001 + idx,
                productName: `생활 페이지 테스트 라이브 상품 ${idx + 1}`,
                productPrice: 1000 + idx * 1000,
                productImage: `https://thumbnail6.coupangcdn.com/pag-live-${idx + 1}.jpg`,
                productUrl: `https://link.coupang.com/a/pag-live-${idx + 1}`,
                isRocket: true,
            }));
            fetchHandler = async () =>
                new Response(
                    JSON.stringify({
                        rCode: '0',
                        rMessage: 'SUCCESS',
                        data: liveBatch,
                    }),
                    { status: 200, headers: { 'Content-Type': 'application/json' } }
                );

            const page1Res = await app.request(
                '/api/shopping/products?category=living&sort=price_asc&limit=20&page=1'
            );
            assert.equal(page1Res.status, 200);
            const page1Json = (await page1Res.json()) as ApiEnvelope<ShoppingProductPayload[]>;
            assert.equal(page1Json.meta?.source, 'hybrid');
            assert.equal(page1Json.meta?.total, 26);
            assert.equal(page1Json.meta?.hasMore, true);
            assert.equal(page1Json.data?.length, 20);

            const page2Res = await app.request(
                '/api/shopping/products?category=living&sort=price_asc&limit=20&page=2'
            );
            assert.equal(page2Res.status, 200);
            const page2Json = (await page2Res.json()) as ApiEnvelope<ShoppingProductPayload[]>;
            assert.equal(page2Json.meta?.source, 'hybrid');
            assert.equal(page2Json.meta?.total, 26);
            assert.equal(page2Json.meta?.hasMore, false);
            assert.equal(page2Json.data?.length, 6);

            const page1Ids = (page1Json.data ?? []).map((item) => item.productId);
            const page2Ids = (page2Json.data ?? []).map((item) => item.productId);
            const overlap = page1Ids.filter((id) => page2Ids.includes(id));
            assert.deepEqual(overlap, [], 'Page 1 and Page 2 must have zero duplicate productIds');
            assert.equal(new Set([...page1Ids, ...page2Ids]).size, 26);

            // R3-GAP-01: Unsafe large page values must return 400 INVALID_INPUT (never 500)
            for (const unsafePage of ['500000000000000000', '1000000000000000000', '999999999999999999999']) {
                const unsafeRes = await app.request(`/api/shopping/products?page=${unsafePage}`);
                assert.equal(unsafeRes.status, 400, `Unsafe page=${unsafePage} must return 400`);
                const unsafeJson = (await unsafeRes.json()) as ApiEnvelope<unknown>;
                assert.equal(unsafeJson.success, false);
                assert.equal(unsafeJson.error?.code, 'INVALID_INPUT');
            }

            // R3-GAP-01: Safe max page (Number.MAX_SAFE_INTEGER) must return 200 empty (hasMore: false, never 500)
            const safeMaxRes = await app.request('/api/shopping/products?page=9007199254740991');
            assert.equal(safeMaxRes.status, 200, 'Safe max page=9007199254740991 must return 200');
            const safeMaxJson = (await safeMaxRes.json()) as ApiEnvelope<ShoppingProductPayload[]>;
            assert.equal(safeMaxJson.success, true);
            assert.deepEqual(safeMaxJson.data, []);
            assert.equal(safeMaxJson.meta?.page, 9007199254740991);
            assert.equal(safeMaxJson.meta?.hasMore, false);
        });

        // TC-15: GAP-01, GAP-04, GAP-06 — Malformed array elements, userinfo/control-char URLs, rating & discount=0 normalization
        await testCase('TC-15 Malformed Coupang array items, userinfo/control-char URLs, rating clamp & DB discount=0', async () => {
            await pool.query(`UPDATE shopping_products SET is_deleted = 1, status = 'deleted'`);
            invalidateShoppingCache();

            const validRaw = {
                productId: 96001,
                productName: '정상 필터링 상품',
                productPrice: -500,
                originalPrice: 20000,
                productImage: 'https://thumbnail6.coupangcdn.com/valid96001.jpg',
                productUrl: 'https://link.coupang.com/a/valid96001',
                rating: 99.5,
                reviewCount: -10,
                isRocket: true,
            };

            fetchHandler = async (url) => {
                if (url.includes('/products/search')) {
                    return new Response(
                        JSON.stringify({
                            rCode: '0',
                            rMessage: 'SUCCESS',
                            data: {
                                productData: [
                                    null,
                                    123,
                                    'bad',
                                    {},
                                    { productId: 0, productName: 'zero-id' },
                                    { productId: 96002, productName: '   ' },
                                    validRaw,
                                ],
                            },
                        }),
                        { status: 200, headers: { 'Content-Type': 'application/json' } }
                    );
                }
                if (url.includes('/deeplink')) {
                    return new Response(
                        JSON.stringify({
                            rCode: '0',
                            rMessage: 'SUCCESS',
                            data: [
                                null,
                                123,
                                {},
                                {
                                    originalUrl: 'https://www.coupang.com/vp/products/96001',
                                    shortenUrl: 'https://link.coupang.com/a/short96001',
                                    landingUrl: 'https://www.coupang.com/vp/products/96001',
                                },
                            ],
                        }),
                        { status: 200, headers: { 'Content-Type': 'application/json' } }
                    );
                }
                return new Response(
                    JSON.stringify({
                        rCode: '0',
                        rMessage: 'SUCCESS',
                        data: [null, 123, 'str', {}, validRaw],
                    }),
                    { status: 200, headers: { 'Content-Type': 'application/json' } }
                );
            };

            for (const ep of [
                '/api/shopping/goldbox',
                '/api/shopping/best?categoryId=1016',
                '/api/shopping/products?keyword=arrayresilience',
            ]) {
                const res = await app.request(ep);
                assert.equal(res.status, 200, `${ep} must not crash on [null, 123, {}]`);
                const json = (await res.json()) as ApiEnvelope<ShoppingProductPayload[]>;
                assert.equal(json.data?.length, 1, `${ep} must emit only valid product`);
                assert.equal(json.data?.[0].productId, '96001');
                assert.equal(json.data?.[0].productPrice, 0, 'Negative price must clamp to 0');
                assert.equal(json.data?.[0].reviewCount, 0, 'Negative reviewCount must clamp to 0');
                assert.equal(json.data?.[0].rating, 5, 'Rating > 5 must clamp to 5');
            }

            const prevTp = process.env.TRUST_PROXY;
            process.env.TRUST_PROXY = 'true';
            try {
                const dlRes = await app.request('/api/shopping/deeplink', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Forwarded-For': '192.0.2.15',
                    },
                    body: JSON.stringify({ urls: ['https://www.coupang.com/vp/products/96001'] }),
                });
                assert.equal(dlRes.status, 200);
                const dlJson = (await dlRes.json()) as ApiEnvelope<Array<{ shortenUrl: string }>>;
                assert.equal(dlJson.data?.length, 1);
                assert.equal(dlJson.data?.[0].shortenUrl, 'https://link.coupang.com/a/short96001');

                // GAP-04: Reject userinfo (@) and control characters
                for (const badUrl of [
                    'https://evil.com@www.coupang.com/vp/products/1',
                    'https://user:pass@www.coupang.com/vp/products/1',
                    'https://www.coupang.com/vp/products/1\n',
                    'https://www.coupang.com/vp/products/1\x00',
                ]) {
                    const badRes = await app.request('/api/shopping/deeplink', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-Forwarded-For': '192.0.2.16',
                        },
                        body: JSON.stringify({ urls: [badUrl] }),
                    });
                    assert.equal(badRes.status, 400, `Expected 400 for ${JSON.stringify(badUrl)}`);
                    const badJson = (await badRes.json()) as ApiEnvelope<unknown>;
                    assert.equal(badJson.error?.code, 'INVALID_INPUT');
                }
            } finally {
                if (prevTp === undefined) delete process.env.TRUST_PROXY;
                else process.env.TRUST_PROXY = prevTp;
            }

            // GAP-06: DB discount_rate = 0 with original_price > product_price computes discountRate
            await ShoppingAdminService.importProducts(
                [
                    {
                        productId: 'DB-DISC-ZERO',
                        productName: '할인율0 DB 계산 상품',
                        productPrice: 25000,
                        originalPrice: 50000,
                        discountRate: 0,
                        rating: 12.4,
                        productImage: 'https://thumbnail6.coupangcdn.com/disc0.jpg',
                        productUrl: 'https://link.coupang.com/a/disc0',
                    },
                ],
                'beauty',
                'general',
                'search'
            );
            invalidateShoppingCache();
            fetchHandler = async () =>
                new Response(JSON.stringify({ rCode: '0', rMessage: 'SUCCESS', data: [] }), {
                    status: 200,
                    headers: { 'Content-Type': 'application/json' },
                });
            const dbRes = await app.request('/api/shopping/products?category=beauty');
            assert.equal(dbRes.status, 200);
            const dbJson = (await dbRes.json()) as ApiEnvelope<ShoppingProductPayload[]>;
            const discItem = dbJson.data?.find((p) => p.productId === 'DB-DISC-ZERO');
            assert.ok(discItem);
            assert.equal(discItem.discountRate, 50);
            assert.equal(discItem.rating, 5);
        });

        // TC-16: GAP-08 — /click id/productId mismatch rejection & 30x concurrent burst
        await testCase('TC-16 /click id/productId mismatch returns recorded:false & 30x concurrent burst', async () => {
            await ShoppingAdminService.importProducts(
                [
                    {
                        productId: 'CLICK-PAIR-1',
                        productName: '클릭 페어 1',
                        productPrice: 10000,
                        productImage: 'https://thumbnail6.coupangcdn.com/cp1.jpg',
                        productUrl: 'https://link.coupang.com/a/cp1',
                    },
                    {
                        productId: 'CLICK-PAIR-2',
                        productName: '클릭 페어 2',
                        productPrice: 20000,
                        productImage: 'https://thumbnail6.coupangcdn.com/cp2.jpg',
                        productUrl: 'https://link.coupang.com/a/cp2',
                    },
                ],
                'sports',
                'general',
                'search'
            );
            const listed = await ShoppingAdminService.listProducts({});
            const p1 = listed.products.find((p) => p.coupangProductId === 'CLICK-PAIR-1');
            const p2 = listed.products.find((p) => p.coupangProductId === 'CLICK-PAIR-2');
            assert.ok(p1 && p2);

            // Mismatch pair must NOT mutate either row
            const mismatchRes = await app.request('/api/shopping/click', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: p1.id, productId: 'CLICK-PAIR-2' }),
            });
            assert.equal(mismatchRes.status, 200);
            const mismatchJson = (await mismatchRes.json()) as ApiEnvelope<{ recorded: boolean }>;
            assert.equal(mismatchJson.data?.recorded, false);
            assert.equal((await ShoppingAdminService.getProductById(p1.id))?.clickCount, 0);
            assert.equal((await ShoppingAdminService.getProductById(p2.id))?.clickCount, 0);

            // Matching pair increments
            const matchRes = await app.request('/api/shopping/click', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: p1.id, productId: 'CLICK-PAIR-1' }),
            });
            assert.equal(matchRes.status, 200);
            assert.equal(((await matchRes.json()) as ApiEnvelope<{ recorded: boolean }>).data?.recorded, true);
            assert.equal((await ShoppingAdminService.getProductById(p1.id))?.clickCount, 1);

            // 30x concurrent burst on p2
            const burstResults = await Promise.all(
                Array.from({ length: 30 }, () =>
                    app.request('/api/shopping/click', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id: p2.id, productId: 'CLICK-PAIR-2' }),
                    })
                )
            );
            for (const r of burstResults) {
                assert.equal(r.status, 200);
            }
            assert.equal((await ShoppingAdminService.getProductById(p2.id))?.clickCount, 30);
        });

        // TC-17: GAP-09 — >200 DB rows price_asc SQL sort & keyword+category mallCategory handling
        await testCase('TC-17 >200 DB rows SQL sort avoids truncation & keyword+category respects Coupang category', async () => {
            await pool.query(`UPDATE shopping_products SET is_deleted = 1, status = 'deleted'`);
            const batch205 = Array.from({ length: 205 }, (_, idx) => ({
                productId: `LIM-PET-${String(idx + 1).padStart(3, '0')}`,
                productName: `반려동물 테스트 ${idx + 1}`,
                productPrice: idx >= 200 ? 100 + (idx - 200) : 50000 + idx * 100,
                productImage: `https://thumbnail6.coupangcdn.com/pet-${idx + 1}.jpg`,
                productUrl: `https://link.coupang.com/a/pet-${idx + 1}`,
            }));
            await ShoppingAdminService.importProducts(batch205, 'pets', 'general', 'search');
            invalidateShoppingCache();

            fetchHandler = async () =>
                new Response(JSON.stringify({ rCode: '0', rMessage: 'SUCCESS', data: [] }), {
                    status: 200,
                    headers: { 'Content-Type': 'application/json' },
                });

            const sortedRes = await app.request(
                '/api/shopping/products?category=pets&sort=price_asc&limit=5&page=1'
            );
            assert.equal(sortedRes.status, 200);
            const sortedJson = (await sortedRes.json()) as ApiEnvelope<ShoppingProductPayload[]>;
            assert.equal(sortedJson.meta?.total, 205);
            assert.equal(sortedJson.data?.length, 5);
            assert.equal(sortedJson.data?.[0].productPrice, 100);
            assert.equal(sortedJson.data?.[0].productId, 'LIM-PET-201');

            // keyword + category: upstream '가전디지털' must not be stamped as 'living'
            invalidateShoppingCache();
            fetchHandler = async () =>
                new Response(
                    JSON.stringify({
                        rCode: '0',
                        rMessage: 'SUCCESS',
                        data: {
                            productData: [
                                {
                                    productId: 97001,
                                    productName: '무선 키보드 프로',
                                    productPrice: 45000,
                                    categoryName: '가전디지털',
                                    productImage: 'https://thumbnail6.coupangcdn.com/kb97001.jpg',
                                    productUrl: 'https://link.coupang.com/a/kb97001',
                                },
                            ],
                        },
                    }),
                    { status: 200, headers: { 'Content-Type': 'application/json' } }
                );

            const livingKwRes = await app.request(
                `/api/shopping/products?category=living&keyword=${encodeURIComponent('키보드')}`
            );
            assert.equal(livingKwRes.status, 200);
            const livingKwJson = (await livingKwRes.json()) as ApiEnvelope<ShoppingProductPayload[]>;
            assert.equal(
                livingKwJson.data?.some((p) => p.productId === '97001' && p.mallCategory === 'living'),
                false,
                '가전디지털 item must not be stamped as mallCategory=living'
            );

            const allKwRes = await app.request(
                `/api/shopping/products?category=all&keyword=${encodeURIComponent('키보드')}`
            );
            assert.equal(allKwRes.status, 200);
            const allKwJson = (await allKwRes.json()) as ApiEnvelope<ShoppingProductPayload[]>;
            const kbItem = allKwJson.data?.find((p) => p.productId === '97001');
            assert.ok(kbItem);
            assert.equal(kbItem.mallCategory, 'digital');
        });

        // TC-18: GAP-03 — /api/shopping/deeplink 429 RATE_LIMITED & X-Forwarded-For spoofing defense
        await testCase('TC-18 /api/shopping/deeplink 429 RATE_LIMITED & XFF spoofing defense', async () => {
            fetchHandler = async () =>
                new Response(
                    JSON.stringify({
                        rCode: '0',
                        rMessage: 'SUCCESS',
                        data: [
                            {
                                originalUrl: 'https://www.coupang.com/vp/products/98001',
                                shortenUrl: 'https://link.coupang.com/a/short98001',
                                landingUrl: 'https://www.coupang.com/vp/products/98001',
                            },
                        ],
                    }),
                    { status: 200, headers: { 'Content-Type': 'application/json' } }
                );

            // 1) Trusted proxy mode: 20 allowed, 21st -> 429 RATE_LIMITED
            process.env.TRUST_PROXY = 'true';
            for (let i = 1; i <= 20; i += 1) {
                const res = await app.request('/api/shopping/deeplink', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Forwarded-For': '192.0.2.50',
                    },
                    body: JSON.stringify({ urls: ['https://www.coupang.com/vp/products/98001'] }),
                });
                assert.equal(res.status, 200, `Request ${i} should succeed`);
            }
            const res21 = await app.request('/api/shopping/deeplink', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Forwarded-For': '192.0.2.50',
                },
                body: JSON.stringify({ urls: ['https://www.coupang.com/vp/products/98001'] }),
            });
            assert.equal(res21.status, 429);
            const json21 = (await res21.json()) as ApiEnvelope<unknown>;
            assert.equal(json21.success, false);
            assert.equal(json21.error?.code, 'RATE_LIMITED');

            // Spoofed left-most IP + trailing empty/whitespace tokens still resolve to right-most valid 192.0.2.50
            const spoofLeft = await app.request('/api/shopping/deeplink', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Forwarded-For': '198.51.100.77, , 192.0.2.50, ',
                },
                body: JSON.stringify({ urls: ['https://www.coupang.com/vp/products/98001'] }),
            });
            assert.equal(spoofLeft.status, 429, 'Spoofed left-most XFF must not bypass right-most proxy IP');

            // Leading empty token " , 192.0.2.51" resolves cleanly to 192.0.2.51
            const leadingEmpty = await app.request('/api/shopping/deeplink', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Forwarded-For': ' , 192.0.2.51',
                },
                body: JSON.stringify({ urls: ['https://www.coupang.com/vp/products/98001'] }),
            });
            assert.equal(leadingEmpty.status, 200);

            // 2) Untrusted mode (TRUST_PROXY unset & no loopback proxy socket): rotating XFF still hits 429
            delete process.env.TRUST_PROXY;
            let hit429Untrusted = false;
            for (let i = 1; i <= 25; i += 1) {
                const r = await app.request('/api/shopping/deeplink', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Forwarded-For': `198.51.100.${i}`,
                    },
                    body: JSON.stringify({ urls: ['https://www.coupang.com/vp/products/98001'] }),
                });
                if (r.status === 429) {
                    hit429Untrusted = true;
                    break;
                }
            }
            assert.equal(
                hit429Untrusted,
                true,
                'Rotating X-Forwarded-For without TRUST_PROXY must still hit 429 RATE_LIMITED'
            );

            // 3) R2-GAP-01: Real @hono/node-server TCP loopback (127.0.0.1) with TRUST_PROXY unset must fail closed
            const { serve } = await import('@hono/node-server');
            const tcpPort = await findFreePort('127.0.0.1');
            const tcpServer = serve({
                fetch: app.fetch,
                port: tcpPort,
                hostname: '127.0.0.1',
            });
            await new Promise<void>((resolve, reject) => {
                if (tcpServer.listening) {
                    resolve();
                    return;
                }
                tcpServer.once('listening', () => resolve());
                tcpServer.once('error', reject);
            });

            try {
                const tcpUrl = `http://127.0.0.1:${tcpPort}/api/shopping/deeplink`;

                // 3a) TRUST_PROXY unset over real 127.0.0.1 TCP: rotating XFF must NOT bypass rate limit
                delete process.env.TRUST_PROXY;
                let tcp200Count = 0;
                let tcp429Count = 0;
                for (let i = 1; i <= 25; i += 1) {
                    const tcpRes = await originalFetch(tcpUrl, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-Forwarded-For': `203.0.113.${i}`,
                        },
                        body: JSON.stringify({ urls: ['https://www.coupang.com/vp/products/98001'] }),
                    });
                    if (tcpRes.status === 200) {
                        tcp200Count += 1;
                    } else if (tcpRes.status === 429) {
                        const errJson = (await tcpRes.json()) as ApiEnvelope<unknown>;
                        assert.equal(errJson.error?.code, 'RATE_LIMITED');
                        tcp429Count += 1;
                    } else {
                        assert.fail(`Unexpected status ${tcpRes.status} from TCP loopback deeplink`);
                    }
                }
                assert.equal(tcp200Count, 20, 'First 20 loopback requests should succeed');
                assert.equal(
                    tcp429Count,
                    5,
                    'Requests 21-25 over 127.0.0.1 with TRUST_PROXY unset must return 429 RATE_LIMITED despite rotating XFF'
                );

                // 3b) TRUST_PROXY='true' over real 127.0.0.1 TCP: trusts right-most valid proxy IP
                process.env.TRUST_PROXY = 'true';
                for (let i = 1; i <= 20; i += 1) {
                    const trustedRes = await originalFetch(tcpUrl, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-Forwarded-For': `198.51.100.${i}, 203.0.113.77`,
                        },
                        body: JSON.stringify({ urls: ['https://www.coupang.com/vp/products/98001'] }),
                    });
                    assert.equal(
                        trustedRes.status,
                        200,
                        `TRUST_PROXY=true request ${i} for right-most 203.0.113.77 should succeed`
                    );
                }
                const trusted21 = await originalFetch(tcpUrl, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Forwarded-For': '198.51.100.99, 203.0.113.77',
                    },
                    body: JSON.stringify({ urls: ['https://www.coupang.com/vp/products/98001'] }),
                });
                assert.equal(trusted21.status, 429, '21st request for right-most 203.0.113.77 must return 429');
                const trusted21Json = (await trusted21.json()) as ApiEnvelope<unknown>;
                assert.equal(trusted21Json.error?.code, 'RATE_LIMITED');
            } finally {
                delete process.env.TRUST_PROXY;
                tcpServer.closeAllConnections?.();
                await new Promise<void>((resolve) => tcpServer.close(() => resolve()));
            }
        });

        // Verify workspace root faith-portal.db was never created
        if (!rootDbExistedBefore) {
            assert.equal(
                fs.existsSync(ROOT_DB_PATH),
                false,
                'faith-portal.db must never be created in repo root during tests'
            );
        }

        console.log(`\nALL ${passed}/18 SHOPPING API TESTS PASSED.`);
    } finally {
        globalThis.fetch = originalFetch;
        await serverHarness.stop().catch(() => {});
        await pool.end().catch(() => {});

        if (prevDbPath === undefined) delete process.env.DATABASE_PATH;
        else process.env.DATABASE_PATH = prevDbPath;
        if (prevAk === undefined) delete process.env.COUPANG_ACCESS_KEY;
        else process.env.COUPANG_ACCESS_KEY = prevAk;
        if (prevSk === undefined) delete process.env.COUPANG_SECRET_KEY;
        else process.env.COUPANG_SECRET_KEY = prevSk;
        if (prevTc === undefined) delete process.env.COUPANG_TRACKING_CODE;
        else process.env.COUPANG_TRACKING_CODE = prevTc;
        if (prevTrustProxy === undefined) delete process.env.TRUST_PROXY;
        else process.env.TRUST_PROXY = prevTrustProxy;

        removeDirWithRetry(tempDirA);
        removeDirWithRetry(tempDirB);
    }
}

runTests().catch((err) => {
    console.error('TEST SUITE FAILED:', err);
    process.exit(1);
});
