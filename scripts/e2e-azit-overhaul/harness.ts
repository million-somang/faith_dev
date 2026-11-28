import assert from 'node:assert/strict';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import Database from 'better-sqlite3';
import puppeteer, { type Browser, type Page } from 'puppeteer';

export type JsonRecord = Record<string, unknown>;

export interface ApiResponse {
    status: number;
    json: JsonRecord;
    rawText: string;
}

export interface SeededUser {
    userId: number;
    sessionId: string;
    email: string;
    name: string;
}

export interface PageMonitorStats {
    consoleErrors: string[];
    pageErrors: string[];
    serverErrors: string[];
}

export type TestStatus = 'PASS' | 'FAIL' | 'SKIP';

export interface TestCaseResult {
    id: string;
    tier: 1 | 2 | 3 | 4;
    feature: string;
    name: string;
    status: TestStatus;
    durationMs: number;
    error?: string;
    skipReason?: string;
}

export interface TestCaseDefinition {
    id: string;
    tier: 1 | 2 | 3 | 4;
    feature: string;
    name: string;
    requiresBrowser: boolean;
    run: (ctx: E2EContext) => Promise<void>;
}

export type TestCase = TestCaseDefinition;

export interface E2EContext {
    repoRoot: string;
    tmpDir: string;
    dbPath: string;
    apiPort: number;
    apiBaseUrl: string;
    apiOnly: boolean;
    tablesBootstrapped: boolean;
    restartApiServer: () => Promise<void>;
    ensureNextAndBrowser: () => Promise<{ nextBaseUrl: string; browser: Browser }>;
    cleanup: () => Promise<void>;
}

export const OVERHAUL_ROLES = ['tank', 'dealer', 'ranger', 'mage', 'healer'] as const;
export type OverhaulRole = (typeof OVERHAUL_ROLES)[number];

export const ROLE_KOREAN_LABELS: Record<OverhaulRole, string> = {
    tank: '탱커',
    dealer: '딜러',
    ranger: '원거리',
    mage: '마법',
    healer: '힐러',
};

export const EXPECTED_MERC_ROLES: Record<string, OverhaulRole> = {
    'merc-leo': 'tank',
    'merc-garr': 'dealer',
    'merc-aria': 'dealer',
    'merc-rina': 'ranger',
    'merc-kael': 'mage',
    'merc-serena': 'healer',
};

export const ALL_MERC_CODES = Object.keys(EXPECTED_MERC_ROLES);

export const DEDICATED_MATERIALS = {
    mercCore: 'mat-merc-core',
    tacticalCrest: 'mat-tactical-crest',
    veraEssence: 'mat-vera-essence',
} as const;

export const DEDICATED_MATERIAL_NAMES: Record<string, string> = {
    'mat-merc-core': '전장의 투혼석',
    'mat-tactical-crest': '고대 전술 문장',
    'mat-vera-essence': '베라의 정화 정수',
};

export const GOLD_FORBIDDEN_PAYLOADS: JsonRecord[] = [
    { useGold: true },
    { payGold: true },
    { gold: 100 },
    { points: 100 },
    { mode: 'gold' },
];

export function isRecord(val: unknown): val is JsonRecord {
    return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export function asRecord(val: unknown, label = 'value'): JsonRecord {
    assert.ok(isRecord(val), `Expected ${label} to be a plain object, got ${val === null ? 'null' : typeof val}`);
    return val;
}

export function asArray(val: unknown, label = 'array'): unknown[] {
    assert.ok(Array.isArray(val), `Expected ${label} to be an array, got ${val === null ? 'null' : typeof val}`);
    return val;
}

export function asString(val: unknown, label = 'string'): string {
    assert.equal(typeof val, 'string', `Expected ${label} to be string, got ${typeof val}`);
    return val as string;
}

export function asNumber(val: unknown, label = 'number'): number {
    assert.ok(
        typeof val === 'number' && Number.isFinite(val),
        `Expected ${label} to be finite number, got ${String(val)}`
    );
    return val as number;
}

export function sleepMs(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

export function resolveScratchTmpBase(): string {
    const envDir = process.env.E2E_TMP_ROOT?.trim();
    if (envDir) {
        fs.mkdirSync(envDir, { recursive: true });
        return envDir;
    }
    const antigravityScratch = path.join(os.homedir(), '.gemini', 'antigravity', 'scratch');
    if (fs.existsSync(antigravityScratch)) {
        const tmpRoot = path.join(antigravityScratch, 'teamwork_tmp');
        fs.mkdirSync(tmpRoot, { recursive: true });
        return tmpRoot;
    }
    return os.tmpdir();
}

export function killTreeSync(child: ChildProcess | null): void {
    if (!child?.pid) return;
    try {
        if (process.platform === 'win32') {
            execFileSync('taskkill', ['/T', '/F', '/PID', String(child.pid)], {
                stdio: 'ignore',
                windowsHide: true,
            });
        } else {
            child.kill('SIGKILL');
        }
    } catch {
        // already exited
    }
}

export async function rmDirWithRetry(dirPath: string): Promise<void> {
    if (!dirPath || !fs.existsSync(dirPath)) return;
    for (let i = 0; i < 20; i += 1) {
        try {
            fs.rmSync(dirPath, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
            return;
        } catch (err: unknown) {
            const code = isRecord(err) ? err.code : undefined;
            if (code === 'EBUSY' || code === 'EPERM' || code === 'ENOTEMPTY') {
                await sleepMs(150);
                continue;
            }
            throw err;
        }
    }
}

export async function findFreePort(host = '127.0.0.1'): Promise<number> {
    return new Promise<number>((resolve, reject) => {
        const srv = net.createServer();
        srv.unref();
        srv.on('error', reject);
        srv.listen(0, host, () => {
            const addr = srv.address();
            if (!addr || typeof addr === 'string') {
                srv.close(() => reject(new Error('Failed to resolve free port')));
                return;
            }
            const port = addr.port;
            srv.close((err) => (err ? reject(err) : resolve(port)));
        });
    });
}

export function initBaselineDb(dbPath: string): void {
    const db = new Database(dbPath);
    try {
        db.pragma('busy_timeout = 5000');
        db.exec(`
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT,
                password TEXT NOT NULL DEFAULT 'unused-hash',
                password_hash TEXT NOT NULL DEFAULT 'unused-hash',
                email TEXT UNIQUE NOT NULL,
                name TEXT,
                phone TEXT,
                role TEXT DEFAULT 'user',
                status TEXT DEFAULT 'active',
                level INTEGER DEFAULT 1,
                last_login DATETIME,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS sessions (
                session_id TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                expires_at DATETIME NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS login_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                ip_address TEXT,
                user_agent TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS news (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                content TEXT,
                category TEXT,
                summary TEXT,
                source TEXT,
                link TEXT UNIQUE,
                published_at TEXT,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                ai_summary TEXT,
                sentiment TEXT,
                ai_processed INTEGER DEFAULT 0,
                vote_up INTEGER DEFAULT 0,
                vote_down INTEGER DEFAULT 0,
                view_count INTEGER DEFAULT 0,
                comment_count INTEGER DEFAULT 0,
                popularity_score INTEGER DEFAULT 0,
                thumbnail TEXT,
                tags TEXT,
                author TEXT,
                source_url TEXT,
                description TEXT
            );
            CREATE TABLE IF NOT EXISTS notifications (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                type TEXT NOT NULL DEFAULT 'system',
                title TEXT NOT NULL,
                message TEXT NOT NULL,
                target_user_id INTEGER,
                priority TEXT DEFAULT 'normal',
                is_read INTEGER DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS mini_apps (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                slug TEXT NOT NULL UNIQUE,
                icon_url TEXT DEFAULT '',
                description TEXT DEFAULT '',
                app_url TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'active',
                require_auth INTEGER DEFAULT 0,
                sort_order INTEGER DEFAULT 0,
                category TEXT DEFAULT 'utility',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );
        `);

        // Seed 11 active non-game utility entries for Rule 6 verification (>= 10)
        const utilityTools: Array<[string, string, string, string, string]> = [
            ['다기능 계산기', 'calculator', 'fas fa-calculator', '/app/calculator/', 'calc'],
            ['이미지 업스케일 & 포맷 변환기', 'image-resizer', 'fas fa-images', '/app/image-resizer/', 'calc'],
            ['QR코드 생성기', 'qr-generator', 'fas fa-qrcode', '/app/qr-generator/', 'dev'],
            ['해외직구 관부가세 계산기', 'customs-calc', 'fas fa-plane-arrival', '/app/customs-calc/', 'calc'],
            ['이미지 글자 추출기', 'ocr', 'fas fa-file-alt', '/app/ocr/', 'text'],
            ['연차 극대화 플래너', 'vacation-planner', 'fas fa-umbrella-beach', '/app/vacation-planner/', 'calc'],
            ['스마트 투두 플래너', 'todo-list', 'fas fa-list-check', '/app/todo-list/', 'calc'],
            ['JSON 포매터', 'json-formatter', 'fas fa-code', '/app/json-formatter/', 'dev'],
            ['정규식 테스터', 'regex-tester', 'fas fa-terminal', '/app/regex-tester/', 'dev'],
            ['글자수 세기', 'char-counter', 'fas fa-align-left', '/app/char-counter/', 'text'],
            ['단위 변환기', 'unit-converter', 'fas fa-ruler', '/app/unit-converter/', 'calc'],
        ];
        const insertApp = db.prepare(`
            INSERT OR IGNORE INTO mini_apps (name, slug, icon_url, description, app_url, status, require_auth, sort_order, category)
            VALUES (?, ?, ?, ?, ?, 'active', 0, ?, ?)
        `);
        utilityTools.forEach(([name, slug, icon, url, cat], idx) => {
            insertApp.run(name, slug, icon, `${name} 도구`, url, idx + 1, cat);
        });

        // Seed 1 visible news row for Rule 6 verification (hidden column is added by migration 010)
        db.prepare(`
            INSERT OR IGNORE INTO news (id, title, summary, category, source, link, published_at)
            VALUES (1, 'Rule 6 Baseline News', 'Baseline news summary', 'tech', 'FaithPortal', 'https://example.local/news/1', datetime('now'))
        `).run();
    } finally {
        db.close();
    }
}

export async function spawnApiServer(
    repoRoot: string,
    dbPath: string,
    port: number
): Promise<{ child: ChildProcess; baseUrl: string; bootMs: number; logs: string[] }> {
    const baseUrl = `http://127.0.0.1:${port}`;
    const tsxCli = path.resolve(repoRoot, 'node_modules', 'tsx', 'dist', 'cli.mjs');
    const serverEntry = path.join('apps', 'api-server', 'src', 'server.ts');

    const bootStart = Date.now();
    const child = spawn(process.execPath, [tsxCli, serverEntry], {
        cwd: repoRoot,
        shell: false,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
            ...process.env,
            PORT: String(port),
            DATABASE_PATH: dbPath,
            NODE_ENV: 'test',
            ENABLE_RSS_SCHEDULER: 'false',
            TELEGRAM_BOT_TOKEN: '',
            TELEGRAM_CHAT_ID: '',
        },
    });

    const logs: string[] = [];
    child.stdout?.on('data', (chunk: Buffer) => logs.push(chunk.toString('utf8')));
    child.stderr?.on('data', (chunk: Buffer) => logs.push(chunk.toString('utf8')));

    let boundMs = -1;
    while (Date.now() - bootStart < 15_000) {
        if (child.exitCode !== null) {
            throw new Error(`API server exited prematurely (${child.exitCode}):\n${logs.join('')}`);
        }
        try {
            const res = await fetch(`${baseUrl}/health`, { signal: AbortSignal.timeout(1000) });
            if (res.status === 200) {
                const raw: unknown = await res.json();
                if (isRecord(raw) && raw.status === 'ok' && raw.db === 'connected') {
                    boundMs = Date.now() - bootStart;
                    break;
                }
            }
        } catch {
            // booting
        }
        await sleepMs(100);
    }

    if (boundMs < 0 || boundMs >= 10_000) {
        killTreeSync(child);
        throw new Error(`API server failed <10s health boot gate (boundMs=${boundMs}):\n${logs.join('')}`);
    }

    return { child, baseUrl, bootMs: boundMs, logs };
}

export async function startNextProxy(
    repoRoot: string,
    apiBaseUrl: string
): Promise<{ nextChild: ChildProcess; proxyServer: http.Server; baseUrl: string }> {
    const nextPortalDir = path.join(repoRoot, 'apps', 'next-portal');
    const buildIdPath = path.join(nextPortalDir, '.next', 'BUILD_ID');
    if (!fs.existsSync(buildIdPath)) {
        throw new Error(
            `Missing built Next.js artifact: ${buildIdPath}. Run "npm run build --workspace=@faithportal/next-portal" before running browser E2E tests.`
        );
    }

    const internalPort = await findFreePort('127.0.0.1');
    const proxyPort = await findFreePort('127.0.0.1');
    const nextBin = path.join(repoRoot, 'node_modules', 'next', 'dist', 'bin', 'next');

    const nextChild = spawn(
        process.execPath,
        [nextBin, 'start', '-H', '127.0.0.1', '-p', String(internalPort)],
        {
            cwd: nextPortalDir,
            shell: false,
            windowsHide: true,
            stdio: ['ignore', 'pipe', 'pipe'],
            env: {
                ...process.env,
                NODE_ENV: 'production',
                PORT: String(internalPort),
                API_SERVER_URL: apiBaseUrl,
            },
        }
    );

    const nextLogs: string[] = [];
    nextChild.stdout?.on('data', (chunk: Buffer) => nextLogs.push(chunk.toString('utf8')));
    nextChild.stderr?.on('data', (chunk: Buffer) => nextLogs.push(chunk.toString('utf8')));

    const deadline = Date.now() + 25_000;
    let nextReady = false;
    while (Date.now() < deadline) {
        if (nextChild.exitCode !== null) {
            throw new Error(`next start exited prematurely (${nextChild.exitCode}):\n${nextLogs.join('')}`);
        }
        try {
            const res = await fetch(`http://127.0.0.1:${internalPort}/minihome/me`, {
                signal: AbortSignal.timeout(1500),
                redirect: 'manual',
            });
            if (res.status >= 200 && res.status < 400) {
                nextReady = true;
                break;
            }
        } catch {
            // starting
        }
        await sleepMs(150);
    }

    if (!nextReady) {
        killTreeSync(nextChild);
        throw new Error(`Timed out waiting for next start:\n${nextLogs.join('')}`);
    }

    const apiTarget = new URL(apiBaseUrl);
    const shouldProxyToApi = (reqUrl: string): boolean => {
        const pathname = reqUrl.split('?', 1)[0] ?? '/';
        return (
            pathname === '/api' ||
            pathname.startsWith('/api/') ||
            pathname.startsWith('/uploads/') ||
            pathname.startsWith('/app/') ||
            pathname.startsWith('/onlinegame/') ||
            pathname === '/admin' ||
            pathname.startsWith('/admin/')
        );
    };

    const proxyServer = http.createServer((req, res) => {
        const reqUrl = req.url ?? '/';
        const toApi = shouldProxyToApi(reqUrl);
        const targetHost = toApi ? apiTarget.hostname : '127.0.0.1';
        const targetPort = toApi ? Number(apiTarget.port || 80) : internalPort;
        const headers: http.OutgoingHttpHeaders = { ...req.headers, host: `${targetHost}:${targetPort}` };
        const proxyReq = http.request(
            { hostname: targetHost, port: targetPort, path: reqUrl, method: req.method, headers },
            (proxyRes) => {
                res.writeHead(proxyRes.statusCode ?? 502, proxyRes.headers);
                proxyRes.pipe(res);
            }
        );
        proxyReq.on('error', (err) => {
            if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'application/json' });
            if (!res.destroyed) res.end(JSON.stringify({ success: false, error: { code: 502, message: err.message } }));
        });
        req.on('aborted', () => proxyReq.destroy());
        req.pipe(proxyReq);
    });

    try {
        await new Promise<void>((resolve, reject) => {
            proxyServer.once('error', reject);
            proxyServer.listen(proxyPort, '127.0.0.1', () => {
                proxyServer.off('error', reject);
                resolve();
            });
        });
    } catch (err) {
        proxyServer.closeAllConnections?.();
        proxyServer.close();
        killTreeSync(nextChild);
        throw err;
    }

    return { nextChild, proxyServer, baseUrl: `http://127.0.0.1:${proxyPort}` };
}

export function withDb(dbPath: string, fn: (db: Database.Database) => void): void {
    const db = new Database(dbPath);
    try {
        db.pragma('busy_timeout = 5000');
        fn(db);
    } finally {
        db.close();
    }
}

export function queryDb<T>(dbPath: string, fn: (db: Database.Database) => T): T {
    const db = new Database(dbPath);
    try {
        db.pragma('busy_timeout = 5000');
        return fn(db);
    } finally {
        db.close();
    }
}

export function assertTableHasColumn(db: Database.Database, tableName: string, columnName: string): void {
    const tableRow = db
        .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?`)
        .get(tableName) as { name?: string } | undefined;
    assert.ok(tableRow?.name === tableName, `Missing SQLite table "${tableName}"`);
    const cols = db.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{ name: string }>;
    const hasCol = cols.some((c) => c.name === columnName);
    assert.ok(
        hasCol,
        `Missing overhaul column "${tableName}.${columnName}" (existing columns: ${cols.map((c) => c.name).join(', ')})`
    );
}

export async function jsonGet(baseUrl: string, urlPath: string, sessionId?: string): Promise<ApiResponse> {
    const headers: Record<string, string> = {
        'User-Agent': 'FaithPortal-E2E-Azit-Overhaul/1.0',
    };
    if (sessionId) {
        headers.Cookie = `session_id=${sessionId}`;
    }
    const res = await fetch(`${baseUrl}${urlPath}`, { headers });
    const rawText = await res.text();
    let json: JsonRecord = { rawText };
    try {
        const parsed: unknown = JSON.parse(rawText);
        if (isRecord(parsed)) {
            json = parsed;
        }
    } catch {
        // non-JSON
    }
    return { status: res.status, json, rawText };
}

export async function rawPost(
    baseUrl: string,
    urlPath: string,
    sessionId?: string,
    rawBody?: string,
    contentType = 'application/json'
): Promise<ApiResponse> {
    const headers: Record<string, string> = {
        'User-Agent': 'FaithPortal-E2E-Azit-Overhaul/1.0',
    };
    if (sessionId) {
        headers.Cookie = `session_id=${sessionId}`;
    }
    if (rawBody !== undefined) {
        headers['Content-Type'] = contentType;
    }
    const res = await fetch(`${baseUrl}${urlPath}`, {
        method: 'POST',
        headers,
        body: rawBody,
    });
    const rawText = await res.text();
    let json: JsonRecord = { rawText };
    try {
        const parsed: unknown = JSON.parse(rawText);
        if (isRecord(parsed)) {
            json = parsed;
        }
    } catch {
        // non-JSON
    }
    return { status: res.status, json, rawText };
}

export async function jsonPost(
    baseUrl: string,
    urlPath: string,
    sessionId: string | undefined,
    body: JsonRecord
): Promise<ApiResponse> {
    return rawPost(baseUrl, urlPath, sessionId, JSON.stringify(body), 'application/json');
}

export function extractErrorCode(res: ApiResponse): string {
    if (typeof res.json.code === 'string' && res.json.code.length > 0) {
        return res.json.code;
    }
    if (isRecord(res.json.error)) {
        if (typeof res.json.error.errorCode === 'string' && res.json.error.errorCode.length > 0) {
            return res.json.error.errorCode;
        }
        if (typeof res.json.error.code === 'string' && res.json.error.code.length > 0) {
            return res.json.error.code;
        }
    }
    return '';
}

const LEVEL_XP_MAP: Array<{ level: number; xp: number }> = [
    { level: 1, xp: 0 },
    { level: 2, xp: 80 },
    { level: 3, xp: 220 },
    { level: 4, xp: 460 },
    { level: 5, xp: 820 },
    { level: 6, xp: 1350 },
    { level: 7, xp: 2100 },
    { level: 8, xp: 3100 },
    { level: 9, xp: 4400 },
    { level: 10, xp: 6200 },
    { level: 15, xp: 19700 },
    { level: 20, xp: 40700 },
];

export function xpForAzitLevel(level: number): number {
    let best = 0;
    for (const row of LEVEL_XP_MAP) {
        if (level >= row.level) {
            best = row.xp;
        }
    }
    return best;
}

export async function ensureAzitTablesBootstrapped(ctx: E2EContext): Promise<void> {
    if (ctx.tablesBootstrapped) return;
    const bootstrapUser = await seedUser(ctx, { label: 'bootstrap', points: 0 });
    assert.ok(bootstrapUser.userId > 0);
    ctx.tablesBootstrapped = true;
}

export async function seedUser(
    ctx: E2EContext,
    opts: {
        label: string;
        points?: number;
        azitLevel?: number;
        azitXp?: number;
    }
): Promise<SeededUser> {
    const suffix = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${opts.label.replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const email = `e2e-${suffix}@test.local`;
    const name = `E2E_${opts.label}`;
    const sessionId = `sess-e2e-${suffix}`;
    const expiresAt = new Date(Date.now() + 24 * 3600_000).toISOString();

    let userId = 0;
    withDb(ctx.dbPath, (db) => {
        const res = db
            .prepare(
                `INSERT INTO users (username, email, password, password_hash, name, role, status, level)
                 VALUES (?, ?, 'unused-hash', 'unused-hash', ?, 'user', 'active', 1)`
            )
            .run(`e2e_${suffix.slice(0, 20)}`, email, name);
        userId = Number(res.lastInsertRowid);
        db.prepare(`INSERT INTO sessions (session_id, user_id, expires_at) VALUES (?, ?, ?)`).run(
            sessionId,
            userId,
            expiresAt
        );
    });

    const initRes = await jsonGet(ctx.apiBaseUrl, '/api/azit-game/state', sessionId);
    assert.equal(initRes.status, 200, `Failed to initialize user ${opts.label}: ${initRes.rawText}`);
    ctx.tablesBootstrapped = true;

    if (opts.points !== undefined) {
        withDb(ctx.dbPath, (db) => {
            db.prepare(
                `INSERT INTO user_points (user_id, points, pending_amount, attendance_points, activity_points)
                 VALUES (?, ?, 0, 0, 0)
                 ON CONFLICT(user_id) DO UPDATE SET points = excluded.points`
            ).run(userId, opts.points);
        });
    }

    if (opts.azitLevel !== undefined || opts.azitXp !== undefined) {
        const targetXp = opts.azitXp ?? xpForAzitLevel(opts.azitLevel ?? 1);
        const targetLevel = opts.azitLevel ?? 1;
        withDb(ctx.dbPath, (db) => {
            db.prepare(
                `UPDATE azit_profiles
                 SET azit_xp = ?, azit_level = ?, garden_migrated = 1
                 WHERE user_id = ?`
            ).run(targetXp, targetLevel, userId);
        });
    }

    return { userId, sessionId, email, name };
}

export async function seedLegacyPreOverhaulUser(
    ctx: E2EContext,
    opts: {
        label: string;
        points?: number;
        azitLevel?: number;
        azitXp?: number;
        legacyMercs?: Array<{ mercCode: string; level?: number; status?: 'idle' | 'expedition' | 'dead' }>;
        legacyTowerFloor?: number;
        legacyMaterials?: Record<string, number>;
        legacyCrops?: Record<string, number>;
        legacyDishes?: Record<string, { qty: number; specialQty?: number }>;
        legacyRunningExpedition?: boolean;
    }
): Promise<SeededUser> {
    await ensureAzitTablesBootstrapped(ctx);

    const suffix = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${opts.label.replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const email = `e2e-legacy-${suffix}@test.local`;
    const name = `E2E_Legacy_${opts.label}`;
    const sessionId = `sess-legacy-${suffix}`;
    const expiresAt = new Date(Date.now() + 24 * 3600_000).toISOString();

    let userId = 0;
    withDb(ctx.dbPath, (db) => {
        assertTableHasColumn(db, 'azit_profiles', 'camp_overhaul_v2');

        const userRes = db
            .prepare(
                `INSERT INTO users (username, email, password, password_hash, name, role, status, level)
                 VALUES (?, ?, 'unused-hash', 'unused-hash', ?, 'user', 'active', 1)`
            )
            .run(`leg_${suffix.slice(0, 20)}`, email, name);
        userId = Number(userRes.lastInsertRowid);
        db.prepare(`INSERT INTO sessions (session_id, user_id, expires_at) VALUES (?, ?, ?)`).run(
            sessionId,
            userId,
            expiresAt
        );

        const targetPoints = opts.points ?? 0;
        db.prepare(
            `INSERT INTO user_points (user_id, points, pending_amount, attendance_points, activity_points)
             VALUES (?, ?, 0, 0, 0)`
        ).run(userId, targetPoints);

        const targetLevel = opts.azitLevel ?? 3;
        const targetXp = opts.azitXp ?? xpForAzitLevel(targetLevel);
        db.prepare(
            `INSERT INTO azit_profiles (
                user_id, azit_xp, azit_level, garden_migrated, camp_overhaul_v2,
                total_expeditions_won, total_expeditions_lost
             )
             VALUES (?, ?, ?, 1, 0, 7, 2)`
        ).run(userId, targetXp, targetLevel);

        // Seed preserved Garden plots & crops
        for (let plotIdx = 0; plotIdx < 6; plotIdx += 1) {
            db.prepare(
                `INSERT INTO azit_garden_plots (user_id, plot_index, crop_id, stage, water_count, is_unlocked)
                 VALUES (?, ?, ?, ?, 1, 1)`
            ).run(userId, plotIdx, plotIdx === 0 ? 'crop-strawberry' : null, plotIdx === 0 ? 3 : 0);
        }

        if (opts.legacyCrops) {
            for (const [cropId, qty] of Object.entries(opts.legacyCrops)) {
                db.prepare(
                    `INSERT INTO azit_crop_inventory (user_id, crop_id, seed_qty, harvest_qty)
                     VALUES (?, ?, 2, ?)`
                ).run(userId, cropId, qty);
            }
        }

        if (opts.legacyDishes) {
            for (const [recipeId, counts] of Object.entries(opts.legacyDishes)) {
                db.prepare(
                    `INSERT INTO azit_dish_inventory (user_id, recipe_id, qty, special_qty)
                     VALUES (?, ?, ?, ?)`
                ).run(userId, recipeId, counts.qty, counts.specialQty ?? 0);
            }
        }

        // Seed legacy camp materials
        if (opts.legacyMaterials) {
            for (const [matId, qty] of Object.entries(opts.legacyMaterials)) {
                db.prepare(
                    `INSERT INTO azit_material_inventory (user_id, material_id, qty)
                     VALUES (?, ?, ?)`
                ).run(userId, matId, qty);
            }
        }

        // Seed legacy mercenaries & group
        const mercs = opts.legacyMercs ?? [
            { mercCode: 'merc-leo', level: 5, status: 'idle' },
            { mercCode: 'merc-garr', level: 4, status: 'idle' },
        ];
        for (const m of mercs) {
            db.prepare(
                `INSERT INTO azit_mercenaries (user_id, merc_code, level, xp, status)
                 VALUES (?, ?, ?, 10, ?)`
            ).run(userId, m.mercCode, m.level ?? 3, m.status ?? 'idle');
        }
        if (mercs.length > 0) {
            db.prepare(
                `INSERT INTO azit_mercenary_groups (user_id, name, slot_index, merc_codes_json)
                 VALUES (?, 'Legacy Squad', 0, ?)`
            ).run(userId, JSON.stringify(mercs.map((m) => m.mercCode)));
        }

        // Seed legacy Tower progress & runs
        const floor = opts.legacyTowerFloor ?? 20;
        if (floor > 0) {
            db.prepare(
                `INSERT INTO azit_tower_progress (user_id, highest_cleared_floor, total_clears, total_attempts)
                 VALUES (?, ?, ?, ?)`
            ).run(userId, floor, floor, floor + 2);
            db.prepare(
                `INSERT INTO azit_tower_runs (user_id, floor, party_merc_codes_json, won, is_first_clear, battle_seed, duration_ms)
                 VALUES (?, ?, ?, 1, 1, 12345, 5000)`
            ).run(userId, floor, JSON.stringify(mercs.map((m) => m.mercCode)));
        }

        if (opts.legacyRunningExpedition) {
            const nowMs = Date.now();
            db.prepare(
                `INSERT INTO azit_expeditions (
                    user_id, zone_id, party_merc_codes_json, dish_recipe_id,
                    entry_cost, predicted_win_rate, status, started_at_ms, ends_at_ms
                 )
                 VALUES (?, 'zone-slime', ?, 'dish-carrot-soup', 15, 80, 'running', ?, ?)`
            ).run(userId, JSON.stringify([mercs[0]?.mercCode ?? 'merc-leo']), nowMs - 60_000, nowMs + 3_540_000);
        }
    });

    return { userId, sessionId, email, name };
}

export async function getAzitState(ctx: E2EContext, sessionId: string): Promise<JsonRecord> {
    const res = await jsonGet(ctx.apiBaseUrl, '/api/azit-game/state', sessionId);
    assert.equal(res.status, 200, `GET /api/azit-game/state failed (${res.status}): ${res.rawText}`);
    assert.equal(res.json.success, true, `GET /api/azit-game/state success !== true: ${res.rawText}`);
    return asRecord(res.json.data, 'state.data');
}

export async function getTowerFloors(
    ctx: E2EContext,
    sessionId: string,
    from = 1,
    to = 200
): Promise<ApiResponse> {
    return jsonGet(ctx.apiBaseUrl, `/api/azit-game/tower/floors?from=${from}&to=${to}`, sessionId);
}

export async function hireMerc(ctx: E2EContext, sessionId: string, mercCode: string): Promise<ApiResponse> {
    return jsonPost(ctx.apiBaseUrl, '/api/azit-game/mercenaries/hire', sessionId, { mercCode });
}

export async function upgradeMercBody(
    ctx: E2EContext,
    sessionId: string,
    payload: JsonRecord
): Promise<ApiResponse> {
    return jsonPost(ctx.apiBaseUrl, '/api/azit-game/mercenaries/upgrade', sessionId, payload);
}

export async function upgradeMercSkill(
    ctx: E2EContext,
    sessionId: string,
    payload: JsonRecord
): Promise<ApiResponse> {
    return jsonPost(ctx.apiBaseUrl, '/api/azit-game/mercenaries/skills/upgrade', sessionId, payload);
}

export async function simulateExpedition(
    ctx: E2EContext,
    sessionId: string,
    payload: JsonRecord
): Promise<ApiResponse> {
    return jsonPost(ctx.apiBaseUrl, '/api/azit-game/expeditions/simulate', sessionId, payload);
}

export async function startExpedition(
    ctx: E2EContext,
    sessionId: string,
    payload: JsonRecord
): Promise<ApiResponse> {
    return jsonPost(ctx.apiBaseUrl, '/api/azit-game/expeditions/start', sessionId, payload);
}

export async function claimExpedition(
    ctx: E2EContext,
    sessionId: string,
    expeditionId: number
): Promise<ApiResponse> {
    return jsonPost(ctx.apiBaseUrl, '/api/azit-game/expeditions/claim', sessionId, { expeditionId });
}

export async function battleTower(
    ctx: E2EContext,
    sessionId: string,
    payload: JsonRecord
): Promise<ApiResponse> {
    return jsonPost(ctx.apiBaseUrl, '/api/azit-game/tower/battle', sessionId, payload);
}

export async function saveMercGroup(
    ctx: E2EContext,
    sessionId: string,
    name: string,
    mercCodes: string[],
    slotIndex = 0
): Promise<ApiResponse> {
    return jsonPost(ctx.apiBaseUrl, '/api/azit-game/groups/save', sessionId, { name, slotIndex, mercCodes });
}

export function findMerc(state: JsonRecord, mercCode: string): JsonRecord {
    const mercs = asArray(state.mercenaries, 'state.mercenaries');
    const found = mercs.find((m) => isRecord(m) && m.mercCode === mercCode);
    assert.ok(isRecord(found), `Expected mercenary "${mercCode}" in state.mercenaries`);
    return found;
}

export function findCatalogMerc(state: JsonRecord, mercCode: string): JsonRecord {
    const catalog = asRecord(state.catalog, 'state.catalog');
    const mercs = asArray(catalog.mercenaries, 'state.catalog.mercenaries');
    const found = mercs.find((m) => isRecord(m) && m.mercCode === mercCode);
    assert.ok(isRecord(found), `Expected mercenary "${mercCode}" in state.catalog.mercenaries`);
    return found;
}

export function findCatalogZone(state: JsonRecord, zoneId: string): JsonRecord {
    const catalog = asRecord(state.catalog, 'state.catalog');
    const zones = asArray(catalog.zones, 'state.catalog.zones');
    const found = zones.find((z) => isRecord(z) && z.zoneId === zoneId);
    assert.ok(isRecord(found), `Expected zone "${zoneId}" in state.catalog.zones`);
    return found;
}

export function getMaterialQty(state: JsonRecord, materialId: string): number {
    const materials = asRecord(state.materials, 'state.materials');
    const val = materials[materialId];
    return typeof val === 'number' && Number.isFinite(val) ? val : 0;
}

export function getCatalogMaterialEntry(state: JsonRecord, materialId: string): JsonRecord | null {
    const catalog = asRecord(state.catalog, 'state.catalog');
    const rawMats = catalog.materials;
    if (Array.isArray(rawMats)) {
        const hit = rawMats.find((m) => isRecord(m) && m.materialId === materialId);
        return isRecord(hit) ? hit : null;
    }
    if (isRecord(rawMats) && isRecord(rawMats[materialId])) {
        return rawMats[materialId] as JsonRecord;
    }
    return null;
}

export async function hireMercs(ctx: E2EContext, sessionId: string, mercCodes: string[]): Promise<void> {
    for (const code of mercCodes) {
        const res = await hireMerc(ctx, sessionId, code);
        assert.equal(res.status, 200, `Failed to hire ${code}: ${res.rawText}`);
    }
}

export function assertUpgradeCostNoGold(costObj: unknown, label: string): Array<{ materialId: string; qty: number }> {
    const cost = asRecord(costObj, label);
    assert.equal(cost.pointsCost, undefined, `${label} must NOT have pointsCost`);
    assert.equal(cost.goldCost, undefined, `${label} must NOT have goldCost`);
    assert.equal(cost.points, undefined, `${label} must NOT have points`);
    assert.equal(cost.gold, undefined, `${label} must NOT have gold`);
    const mats = asArray(cost.materials, `${label}.materials`);
    assert.ok(mats.length > 0, `${label}.materials must be non-empty`);
    return mats.map((entry, idx) => {
        const rec = asRecord(entry, `${label}.materials[${idx}]`);
        const materialId = asString(rec.materialId, `${label}.materials[${idx}].materialId`);
        const qty = asNumber(rec.qty, `${label}.materials[${idx}].qty`);
        assert.ok(qty > 0, `${label}.materials[${idx}].qty must be > 0`);
        return { materialId, qty };
    });
}

export function extractReplayFrames(payload: JsonRecord): JsonRecord[] {
    const root = isRecord(payload.data) ? payload.data : payload;
    const raw =
        root.frames ??
        root.battleFrames ??
        (isRecord(root.battleReplay) ? root.battleReplay.frames : undefined) ??
        (isRecord(root.report)
            ? root.report.battleFrames ??
              root.report.frames ??
              (isRecord(root.report.battleReplay) ? root.report.battleReplay.frames : undefined)
            : undefined);
    const arr = asArray(raw, 'battle frames');
    return arr.map((f, idx) => asRecord(f, `frames[${idx}]`));
}

export function extractBattleLog(payload: JsonRecord): string[] {
    const root = isRecord(payload.data) ? payload.data : payload;
    const raw = root.battleLog ?? (isRecord(root.report) ? root.report.battleLog : undefined);
    const arr = asArray(raw, 'battleLog');
    return arr.map((line, idx) => asString(line, `battleLog[${idx}]`));
}

export interface UnwrappedTowerResult {
    won: boolean;
    durationMs: number;
    frames: JsonRecord[];
    battleLog: string[];
    data: JsonRecord;
}

export function extractTowerResult(res: ApiResponse): UnwrappedTowerResult {
    const data = asRecord(res.json.data, 'tower.response.data');
    assert.equal(typeof data.won, 'boolean', `Expected tower data.won to be boolean, got ${typeof data.won}`);
    const durationMs = asNumber(data.durationMs, 'tower.data.durationMs');
    const frames = extractReplayFrames(res.json);
    const battleLog = extractBattleLog(res.json);
    return {
        won: data.won as boolean,
        durationMs,
        frames,
        battleLog,
        data,
    };
}

export interface UnwrappedClaimResult {
    won: boolean;
    report: JsonRecord;
    frames: JsonRecord[];
    battleLog: string[];
    data: JsonRecord;
}

export function extractClaimResult(res: ApiResponse): UnwrappedClaimResult {
    const data = asRecord(res.json.data, 'claim.response.data');
    const report = isRecord(data.report) ? data.report : data;
    assert.equal(typeof report.won, 'boolean', `Expected claim report.won to be boolean, got ${typeof report.won}`);
    const frames = extractReplayFrames(res.json);
    const battleLog = extractBattleLog(res.json);
    return {
        won: report.won as boolean,
        report,
        frames,
        battleLog,
        data,
    };
}

export function extractMercComputedStats(merc: JsonRecord): JsonRecord {
    return asRecord(merc.computedStats, `${String(merc.mercCode ?? 'merc')}.computedStats`);
}

export function getComputedStatNumber(computedStats: JsonRecord, keys: string[], label: string): number {
    for (const k of keys) {
        const v = computedStats[k];
        if (typeof v === 'number' && Number.isFinite(v)) return v;
    }
    assert.fail(`Expected numeric stat (${keys.join(' | ')}) on ${label}, got ${JSON.stringify(computedStats)}`);
}

export function extractZoneMonsterLevel(zone: JsonRecord): number {
    if (typeof zone.monsterLevel === 'number' && Number.isFinite(zone.monsterLevel)) {
        return zone.monsterLevel;
    }
    if (Array.isArray(zone.enemyPreviews) && isRecord(zone.enemyPreviews[0]) && typeof zone.enemyPreviews[0].level === 'number') {
        return zone.enemyPreviews[0].level;
    }
    if (Array.isArray(zone.monsters) && isRecord(zone.monsters[0]) && typeof zone.monsters[0].level === 'number') {
        return zone.monsters[0].level;
    }
    assert.fail(`Expected explicit monsterLevel on zone "${String(zone.zoneId ?? '?')}"`);
}

export function extractFloorMonsterLevel(floorRow: JsonRecord): number {
    if (typeof floorRow.monsterLevel === 'number' && Number.isFinite(floorRow.monsterLevel)) {
        return floorRow.monsterLevel;
    }
    if (typeof floorRow.enemyLevel === 'number' && Number.isFinite(floorRow.enemyLevel)) {
        return floorRow.enemyLevel;
    }
    if (Array.isArray(floorRow.enemies) && isRecord(floorRow.enemies[0]) && typeof floorRow.enemies[0].level === 'number') {
        return floorRow.enemies[0].level;
    }
    assert.fail(`Expected explicit monsterLevel on tower floor "${String(floorRow.floor ?? '?')}"`);
}

export function backdateExpedition(dbPath: string, expeditionId: number, endsAtMs: number): void {
    withDb(dbPath, (db) => {
        const info = db
            .prepare(`UPDATE azit_expeditions SET ends_at_ms = ? WHERE id = ?`)
            .run(endsAtMs, expeditionId);
        assert.equal(info.changes, 1, `Expected to backdate expedition ${expeditionId}, updated ${info.changes}`);
    });
}

export function seedCropHarvest(dbPath: string, userId: number, cropId: string, qty: number): void {
    withDb(dbPath, (db) => {
        db.prepare(
            `INSERT INTO azit_crop_inventory (user_id, crop_id, seed_qty, harvest_qty)
             VALUES (?, ?, 0, ?)
             ON CONFLICT(user_id, crop_id) DO UPDATE SET harvest_qty = excluded.harvest_qty, is_deleted = 0`
        ).run(userId, cropId, qty);
    });
}

export function seedMaterial(dbPath: string, userId: number, materialId: string, qty: number): void {
    withDb(dbPath, (db) => {
        db.prepare(
            `INSERT INTO azit_material_inventory (user_id, material_id, qty)
             VALUES (?, ?, ?)
             ON CONFLICT(user_id, material_id) DO UPDATE SET qty = excluded.qty, is_deleted = 0`
        ).run(userId, materialId, qty);
    });
}

export function seedDish(dbPath: string, userId: number, recipeId: string, qty: number, specialQty = 0): void {
    withDb(dbPath, (db) => {
        db.prepare(
            `INSERT INTO azit_dish_inventory (user_id, recipe_id, qty, special_qty)
             VALUES (?, ?, ?, ?)
             ON CONFLICT(user_id, recipe_id) DO UPDATE SET qty = excluded.qty, special_qty = excluded.special_qty, is_deleted = 0`
        ).run(userId, recipeId, qty, specialQty);
    });
}

export function seedItem(dbPath: string, userId: number, itemId: string, qty: number): void {
    withDb(dbPath, (db) => {
        db.prepare(
            `INSERT INTO azit_item_inventory (user_id, item_id, qty)
             VALUES (?, ?, ?)
             ON CONFLICT(user_id, item_id) DO UPDATE SET qty = excluded.qty, is_deleted = 0`
        ).run(userId, itemId, qty);
    });
}

export function setMercStatus(
    dbPath: string,
    userId: number,
    mercCode: string,
    status: 'idle' | 'expedition' | 'dead',
    deathZoneId = 'zone-wyvern'
): void {
    withDb(dbPath, (db) => {
        const res = db
            .prepare(
                `UPDATE azit_mercenaries
                 SET status = ?,
                     died_at = CASE WHEN ? = 'dead' THEN CURRENT_TIMESTAMP ELSE NULL END,
                     death_zone_id = CASE WHEN ? = 'dead' THEN ? ELSE NULL END
                 WHERE user_id = ? AND merc_code = ? AND is_deleted = 0`
            )
            .run(status, status, status, deathZoneId, userId, mercCode);
        assert.equal(res.changes, 1, `Expected to set ${mercCode} status=${status} for user ${userId}`);
    });
}

export function setMercLevelAndXp(dbPath: string, userId: number, mercCode: string, level: number, xp: number): void {
    withDb(dbPath, (db) => {
        const res = db
            .prepare(
                `UPDATE azit_mercenaries
                 SET level = ?, xp = ?
                 WHERE user_id = ? AND merc_code = ? AND is_deleted = 0`
            )
            .run(level, xp, userId, mercCode);
        assert.equal(res.changes, 1, `Expected to update level/xp on ${mercCode} for user ${userId}`);
    });
}

export function setMercUpgradeAndSkills(
    dbPath: string,
    userId: number,
    mercCode: string,
    opts: {
        upgradeLevel?: number;
        mainSkillLevel?: number;
        subSkillLevel?: number;
        passiveSkillLevel?: number;
    }
): void {
    withDb(dbPath, (db) => {
        if (opts.upgradeLevel !== undefined) {
            assertTableHasColumn(db, 'azit_mercenaries', 'upgrade_level');
            const res = db
                .prepare(
                    `UPDATE azit_mercenaries SET upgrade_level = ? WHERE user_id = ? AND merc_code = ? AND is_deleted = 0`
                )
                .run(opts.upgradeLevel, userId, mercCode);
            assert.equal(res.changes, 1, `Expected to update upgrade_level on ${mercCode}`);
        }
        if (opts.mainSkillLevel !== undefined) {
            const res = db
                .prepare(
                    `UPDATE azit_mercenaries SET main_skill_level = ? WHERE user_id = ? AND merc_code = ? AND is_deleted = 0`
                )
                .run(opts.mainSkillLevel, userId, mercCode);
            assert.equal(res.changes, 1, `Expected to update main_skill_level on ${mercCode}`);
        }
        if (opts.subSkillLevel !== undefined) {
            const res = db
                .prepare(
                    `UPDATE azit_mercenaries SET sub_skill_level = ? WHERE user_id = ? AND merc_code = ? AND is_deleted = 0`
                )
                .run(opts.subSkillLevel, userId, mercCode);
            assert.equal(res.changes, 1, `Expected to update sub_skill_level on ${mercCode}`);
        }
        if (opts.passiveSkillLevel !== undefined) {
            assertTableHasColumn(db, 'azit_mercenaries', 'passive_skill_level');
            const res = db
                .prepare(
                    `UPDATE azit_mercenaries SET passive_skill_level = ? WHERE user_id = ? AND merc_code = ? AND is_deleted = 0`
                )
                .run(opts.passiveSkillLevel, userId, mercCode);
            assert.equal(res.changes, 1, `Expected to update passive_skill_level on ${mercCode}`);
        }
    });
}

export function setTowerHighestFloor(dbPath: string, userId: number, highestClearedFloor: number): void {
    withDb(dbPath, (db) => {
        db.prepare(
            `INSERT INTO azit_tower_progress (user_id, highest_cleared_floor, total_clears, total_attempts, is_deleted)
             VALUES (?, ?, ?, ?, 0)
             ON CONFLICT(user_id) DO UPDATE SET highest_cleared_floor = excluded.highest_cleared_floor, is_deleted = 0`
        ).run(userId, highestClearedFloor, highestClearedFloor, highestClearedFloor);
    });
}

export async function openAuthedPage(
    ctx: E2EContext,
    sessionId: string,
    urlPath: string,
    viewport: { width: number; height: number },
    fn: (page: Page, stats: PageMonitorStats) => Promise<void>,
    options?: { allowErrors?: boolean }
): Promise<PageMonitorStats> {
    const { nextBaseUrl, browser } = await ctx.ensureNextAndBrowser();
    const browserCtx = await browser.createBrowserContext();
    const page = await browserCtx.newPage();
    const stats: PageMonitorStats = {
        consoleErrors: [],
        pageErrors: [],
        serverErrors: [],
    };

    page.on('console', (msg) => {
        if (msg.type() === 'error') {
            stats.consoleErrors.push(msg.text());
        }
    });
    page.on('pageerror', (err) => {
        stats.pageErrors.push(err instanceof Error ? err.message : String(err));
    });
    page.on('response', (res) => {
        if (res.status() >= 500) {
            stats.serverErrors.push(`${res.status()} ${res.url()}`);
        }
    });

    try {
        await page.setViewport(viewport);
        if (sessionId) {
            await page.setCookie({
                name: 'session_id',
                value: sessionId,
                url: nextBaseUrl,
                path: '/',
            });
        }
        await page.goto(`${nextBaseUrl}${urlPath}`, { waitUntil: 'networkidle2', timeout: 30_000 });
        await fn(page, stats);

        if (!options?.allowErrors) {
            assert.equal(
                stats.consoleErrors.length,
                0,
                `Expected 0 console.error messages, got: ${JSON.stringify(stats.consoleErrors)}`
            );
            assert.equal(
                stats.pageErrors.length,
                0,
                `Expected 0 pageerror events, got: ${JSON.stringify(stats.pageErrors)}`
            );
            assert.equal(
                stats.serverErrors.length,
                0,
                `Expected 0 HTTP 5xx responses, got: ${JSON.stringify(stats.serverErrors)}`
            );
        }
        return stats;
    } finally {
        await page.close().catch(() => {});
        await browserCtx.close().catch(() => {});
    }
}

export async function assertNoHorizontalOverflow(page: Page, contextLabel: string): Promise<void> {
    const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
    }));
    assert.ok(
        metrics.scrollWidth <= metrics.innerWidth,
        `${contextLabel}: horizontal overflow detected (scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth})`
    );
}

export async function assertRule2RootContainer(page: Page, contextLabel: string): Promise<void> {
    const check = await page.evaluate(() => {
        const candidates = Array.from(document.querySelectorAll('main, main > div, body > div, div'));
        const required = ['max-w-6xl', 'mx-auto', 'px-3', 'sm:px-4', 'w-full'];
        const matchingRoot = candidates.find((el) => required.every((cls) => el.classList.contains(cls)));
        const forbiddenRoot = Array.from(document.querySelectorAll('main > div')).find(
            (el) => el.classList.contains('max-w-4xl') || el.classList.contains('max-w-5xl')
        );
        return {
            hasMatchingRoot: Boolean(matchingRoot),
            hasForbiddenRoot: Boolean(forbiddenRoot),
            forbiddenClassName: forbiddenRoot?.className ?? null,
        };
    });
    assert.ok(
        check.hasMatchingRoot,
        `${contextLabel}: expected Rule 2 root container with classes "max-w-6xl mx-auto px-3 sm:px-4 w-full"`
    );
    assert.ok(
        !check.hasForbiddenRoot,
        `${contextLabel}: forbidden root container width found (${check.forbiddenClassName})`
    );
}

export async function assertZIndexAboveNav(page: Page, overlaySelector: string): Promise<void> {
    const result = await page.evaluate((sel) => {
        const overlay = document.querySelector(sel);
        if (!overlay) return { found: false as const };
        const oStyle = window.getComputedStyle(overlay);
        const oRect = overlay.getBoundingClientRect();
        const oZ = Number.parseInt(oStyle.zIndex || '0', 10);

        const navEl = document.querySelector('header');
        const navZ = navEl ? Number.parseInt(window.getComputedStyle(navEl).zIndex || '0', 10) : 50;

        const mobileBar = document.querySelector('.mobile-tab-bar');
        const mobileZ = mobileBar ? Number.parseInt(window.getComputedStyle(mobileBar).zIndex || '0', 10) : 50;

        const topHit = document.elementFromPoint(window.innerWidth / 2, 20);
        const bottomHit = document.elementFromPoint(window.innerWidth / 2, window.innerHeight - 15);

        return {
            found: true as const,
            position: oStyle.position,
            zIndex: Number.isFinite(oZ) ? oZ : 0,
            navZ: Number.isFinite(navZ) ? navZ : 50,
            mobileZ: Number.isFinite(mobileZ) ? mobileZ : 50,
            width: oRect.width,
            height: oRect.height,
            innerWidth: window.innerWidth,
            innerHeight: window.innerHeight,
            topCoveredByOverlay: Boolean(topHit && (overlay === topHit || overlay.contains(topHit))),
            bottomCoveredByOverlay: Boolean(bottomHit && (overlay === bottomHit || overlay.contains(bottomHit))),
        };
    }, overlaySelector);

    assert.ok(result.found, `Fullscreen overlay "${overlaySelector}" not found in DOM`);
    assert.equal(result.position, 'fixed', `Overlay "${overlaySelector}" must be position: fixed`);
    assert.ok(
        result.zIndex >= 70 && result.zIndex > result.navZ && result.zIndex > result.mobileZ,
        `Overlay z-index (${result.zIndex}) must be >= 70 and strictly above nav (${result.navZ}) & mobile bar (${result.mobileZ})`
    );
    assert.ok(
        result.width >= result.innerWidth - 2 && result.height >= result.innerHeight - 2,
        `Overlay "${overlaySelector}" (${result.width}x${result.height}) must fill viewport (${result.innerWidth}x${result.innerHeight})`
    );
    assert.ok(result.topCoveredByOverlay, 'Top viewport point (20px) is occluded by navbar instead of overlay');
    assert.ok(result.bottomCoveredByOverlay, 'Bottom viewport point (innerHeight-15) is occluded by mobile bar instead of overlay');
}

export async function assertCanvasMultiLayerAndAnimating(
    page: Page,
    selector: string,
    opts?: {
        delayMs?: number;
        minWidth?: number;
        minHeight?: number;
        minDistinctColors?: number;
        minChangedEnemyPixels?: number;
    }
): Promise<{ width: number; height: number; distinctColors: number; changedEnemyPixels: number }> {
    const delayMs = Math.max(500, opts?.delayMs ?? 550);
    const minWidth = opts?.minWidth ?? 200;
    const minHeight = opts?.minHeight ?? 100;
    const minDistinctColors = opts?.minDistinctColors ?? 12;
    const minChangedEnemyPixels = opts?.minChangedEnemyPixels ?? 50;

    await page.waitForSelector(selector, { timeout: 10_000 });

    const sample1 = await page.evaluate((sel) => {
        const el = document.querySelector(sel);
        if (!el || !(el instanceof HTMLCanvasElement)) return null;
        const rect = el.getBoundingClientRect();
        const ctx2d = el.getContext('2d');
        if (!ctx2d || el.width <= 0 || el.height <= 0) {
            return {
                hasContext: false as const,
                width: rect.width,
                height: rect.height,
                right: rect.right,
                innerWidth: window.innerWidth,
            };
        }
        const w = el.width;
        const h = el.height;
        const imgData = ctx2d.getImageData(0, 0, w, h).data;
        const xStart = Math.floor(w * 0.45);
        const yStart = Math.floor(h * 0.25);
        const yEnd = Math.floor(h * 0.90);

        const quantizedColors = new Set<number>();
        const enemyBytes: number[] = [];
        for (let y = yStart; y < yEnd; y += 2) {
            for (let x = xStart; x < w; x += 2) {
                const idx = (y * w + x) * 4;
                const r = imgData[idx];
                const g = imgData[idx + 1];
                const b = imgData[idx + 2];
                const a = imgData[idx + 3];
                if (a > 0) {
                    const q = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
                    quantizedColors.add(q);
                }
                enemyBytes.push(r, g, b);
            }
        }

        return {
            hasContext: true as const,
            width: rect.width,
            height: rect.height,
            right: rect.right,
            innerWidth: window.innerWidth,
            canvasWidth: w,
            canvasHeight: h,
            dataUrl: el.toDataURL('image/png'),
            distinctColors: quantizedColors.size,
            enemyBytes,
        };
    }, selector);

    assert.ok(sample1 !== null, `Expected canvas matching "${selector}" to exist`);
    assert.ok(sample1.hasContext, `Canvas "${selector}" has no active 2D context or 0 dimensions`);
    assert.ok(
        sample1.width >= minWidth && sample1.height >= minHeight,
        `Canvas "${selector}" bounding rect too small: ${sample1.width}x${sample1.height} (min ${minWidth}x${minHeight})`
    );
    assert.ok(
        sample1.right <= sample1.innerWidth + 2,
        `Canvas "${selector}" overflows viewport width (${sample1.right} > ${sample1.innerWidth})`
    );
    assert.ok(
        sample1.distinctColors >= minDistinctColors,
        `Canvas "${selector}" enemy region color complexity too low (distinctColors=${sample1.distinctColors} < ${minDistinctColors})`
    );

    await sleepMs(delayMs);

    const sample2 = await page.evaluate(
        ({ sel, prevBytes }) => {
            const el = document.querySelector(sel);
            if (!el || !(el instanceof HTMLCanvasElement)) return null;
            const ctx2d = el.getContext('2d');
            if (!ctx2d || el.width <= 0 || el.height <= 0) return null;
            const w = el.width;
            const h = el.height;
            const imgData = ctx2d.getImageData(0, 0, w, h).data;
            const xStart = Math.floor(w * 0.45);
            const yStart = Math.floor(h * 0.25);
            const yEnd = Math.floor(h * 0.90);

            let ptr = 0;
            let changedEnemyPixels = 0;
            for (let y = yStart; y < yEnd; y += 2) {
                for (let x = xStart; x < w; x += 2) {
                    const idx = (y * w + x) * 4;
                    const dr = Math.abs(imgData[idx] - (prevBytes[ptr] ?? 0));
                    const dg = Math.abs(imgData[idx + 1] - (prevBytes[ptr + 1] ?? 0));
                    const db = Math.abs(imgData[idx + 2] - (prevBytes[ptr + 2] ?? 0));
                    if (dr + dg + db > 12) {
                        changedEnemyPixels += 1;
                    }
                    ptr += 3;
                }
            }

            return {
                dataUrl: el.toDataURL('image/png'),
                changedEnemyPixels,
            };
        },
        { sel: selector, prevBytes: sample1.enemyBytes }
    );

    assert.ok(sample2 !== null, `Canvas "${selector}" disappeared during >=500ms animation check`);
    assert.notEqual(
        sample1.dataUrl,
        sample2.dataUrl,
        `Canvas "${selector}" toDataURL did not change over ${delayMs}ms (not animating)`
    );
    assert.ok(
        sample2.changedEnemyPixels > minChangedEnemyPixels,
        `Canvas "${selector}" enemy region pixels did not animate sufficiently (changedEnemyPixels=${sample2.changedEnemyPixels} <= ${minChangedEnemyPixels})`
    );

    return {
        width: sample1.width,
        height: sample1.height,
        distinctColors: sample1.distinctColors,
        changedEnemyPixels: sample2.changedEnemyPixels,
    };
}

export async function waitForText(page: Page, textSubstr: string, timeoutMs = 15_000): Promise<void> {
    await page.waitForFunction(
        (substr: string) => (document.body?.innerText ?? '').includes(substr),
        { timeout: timeoutMs },
        textSubstr
    );
}

export async function clickButtonByText(page: Page, textSubstr: string, scopeSelector?: string): Promise<boolean> {
    return page.evaluate(
        ({ substr, scope }) => {
            const root: ParentNode = scope ? document.querySelector(scope) ?? document : document;
            const buttons = Array.from(root.querySelectorAll('button'));
            const match = buttons.find((b) => {
                const txt = (b.textContent ?? '').replace(/\s+/g, ' ').trim();
                return txt.includes(substr) && !b.disabled;
            });
            if (!match) return false;
            match.click();
            return true;
        },
        { substr: textSubstr, scope: scopeSelector ?? null }
    );
}

export async function getOpenModalText(page: Page, modalMarker?: string): Promise<string> {
    return page.evaluate((marker: string | null) => {
        const modals = Array.from(document.querySelectorAll('[role="dialog"], .fixed.inset-0')).filter(
            (el): el is HTMLElement => el instanceof HTMLElement
        );
        if (modals.length === 0) return '';
        const target = marker
            ? modals.find((m) => (m.innerText ?? '').includes(marker)) ?? modals[modals.length - 1]
            : modals[modals.length - 1];
        return target.innerText ?? '';
    }, modalMarker ?? null);
}

export async function clickModalButtonByText(
    page: Page,
    textSubstr: string,
    modalMarker?: string
): Promise<boolean> {
    return page.evaluate(
        ({ substr, marker }) => {
            const modals = Array.from(document.querySelectorAll('[role="dialog"], .fixed.inset-0')).filter(
                (el): el is HTMLElement => el instanceof HTMLElement
            );
            if (modals.length === 0) return false;
            const target = marker
                ? modals.find((m) => (m.innerText ?? '').includes(marker)) ?? modals[modals.length - 1]
                : modals[modals.length - 1];
            const buttons = Array.from(target.querySelectorAll('button'));
            const match = buttons.find((b) => {
                const txt = (b.textContent ?? '').replace(/\s+/g, ' ').trim();
                return txt.includes(substr) && !b.disabled;
            });
            if (!match) return false;
            match.click();
            return true;
        },
        { substr: textSubstr, marker: modalMarker ?? null }
    );
}

export async function closeOpenModal(page: Page, modalMarker?: string): Promise<boolean> {
    return (
        (await clickModalButtonByText(page, '×', modalMarker)) ||
        (await page.evaluate((marker: string | null) => {
            const modals = Array.from(document.querySelectorAll('[role="dialog"], .fixed.inset-0')).filter(
                (el): el is HTMLElement => el instanceof HTMLElement
            );
            if (modals.length === 0) return false;
            const target = marker
                ? modals.find((m) => (m.innerText ?? '').includes(marker)) ?? modals[modals.length - 1]
                : modals[modals.length - 1];
            const closeBtn = target.querySelector('button[aria-label*="닫기"]');
            if (closeBtn instanceof HTMLButtonElement && !closeBtn.disabled) {
                closeBtn.click();
                return true;
            }
            return false;
        }, modalMarker ?? null))
    );
}

export async function openCampFromMinihome(page: Page): Promise<void> {
    await page.waitForFunction(
        () =>
            Array.from(document.querySelectorAll('button')).some((b) =>
                (b.textContent ?? '').includes('용병 캠프')
            ),
        { timeout: 15_000 }
    );
    const clicked = await clickButtonByText(page, '용병 캠프');
    assert.ok(clicked, 'Expected "용병 캠프" zone tab on /minihome/me');
    await waitForText(page, '용병 토벌 캠프', 10_000);
}

export async function openMercGuildModal(page: Page, tabText?: string): Promise<void> {
    const isMercModalOpen = async (): Promise<boolean> =>
        page.evaluate(() =>
            Array.from(document.querySelectorAll('[role="dialog"], .fixed.inset-0')).some((m) =>
                (m.textContent ?? '').includes('용병 길드')
            )
        );

    if (!(await isMercModalOpen())) {
        const triggered = await page.evaluate(() => {
            const buttons = Array.from(document.querySelectorAll('button'));
            const directGuildBtn = buttons.find((b) => {
                const txt = (b.textContent ?? '').replace(/\s+/g, ' ').trim();
                return (txt.includes('용병 길드') || txt.includes('부활 필요')) && !b.disabled;
            });
            if (directGuildBtn) {
                directGuildBtn.click();
                return true;
            }

            const tentNode = document.querySelector('[data-camp-node="tent"]');
            if (tentNode) {
                tentNode.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
                return true;
            }

            const titleBtn = buttons.find((b) => {
                const title = b.getAttribute('title') ?? '';
                return title.includes('용병 길드') && !b.disabled;
            });
            if (titleBtn) {
                titleBtn.click();
                return true;
            }

            const headerMercBtn = buttons.find((b) => {
                const txt = (b.textContent ?? '').replace(/\s+/g, ' ').trim();
                return txt.includes('용병') && !txt.includes('캠프') && !b.disabled;
            });
            if (headerMercBtn) {
                headerMercBtn.click();
                return true;
            }
            return false;
        });
        assert.ok(triggered, 'Expected Mercenary Guild trigger in Camp UI');

        await page
            .waitForFunction(
                () =>
                    Array.from(document.querySelectorAll('button')).some(
                        (b) => (b.textContent ?? '').includes('길드 열기') && !b.disabled
                    ) ||
                    Array.from(document.querySelectorAll('[role="dialog"], .fixed.inset-0')).some((m) =>
                        (m.textContent ?? '').includes('용병 길드')
                    ),
                { timeout: 5000 }
            )
            .catch(() => {});

        if (!(await isMercModalOpen())) {
            const clickedPopoverOpen = await clickButtonByText(page, '길드 열기');
            if (!clickedPopoverOpen) {
                await page.evaluate(() => {
                    const buttons = Array.from(document.querySelectorAll('button'));
                    const fallback = buttons.find((b) => {
                        const title = b.getAttribute('title') ?? '';
                        const txt = (b.textContent ?? '').replace(/\s+/g, ' ').trim();
                        return (
                            !b.disabled &&
                            (title.includes('용병 길드') || (txt.includes('용병') && !txt.includes('캠프')))
                        );
                    });
                    fallback?.click();
                });
            }
        }

        await page.waitForFunction(
            () =>
                Array.from(document.querySelectorAll('[role="dialog"], .fixed.inset-0')).some((m) =>
                    (m.textContent ?? '').includes('용병 길드')
                ),
            { timeout: 10_000 }
        );
    }

    if (tabText) {
        const clickedTab = await clickModalButtonByText(page, tabText, '용병 길드');
        assert.ok(clickedTab, `Expected tab "${tabText}" inside Mercenary Guild modal`);
        await sleepMs(250);
    }
}

export async function openMercDetailModal(page: Page, mercNameOrCode: string): Promise<string> {
    await openMercGuildModal(page);
    const clicked = await page.evaluate((target) => {
        const modal = Array.from(document.querySelectorAll('[role="dialog"], .fixed.inset-0')).find((m) =>
            (m.textContent ?? '').includes('용병 길드')
        );
        if (!modal) return false;

        const directDetailBtn = modal.querySelector(`[data-testid="merc-detail-btn-${target}"]`);
        if (directDetailBtn instanceof HTMLElement) {
            directDetailBtn.click();
            return true;
        }

        const cards = Array.from(modal.querySelectorAll('[data-merc-code], div, article')).filter((el) => {
            const code = el.getAttribute('data-merc-code');
            if (code === target) return true;
            const txt = el.textContent ?? '';
            return txt.includes(target) && txt.includes('Lv.') && txt.length < 900;
        });

        for (const card of cards) {
            const detailBtn = Array.from(card.querySelectorAll('button')).find((b) => {
                const txt = (b.textContent ?? '').replace(/\s+/g, ' ').trim();
                return (
                    !b.disabled &&
                    (txt.includes('상세') || txt.includes('정보') || txt.includes('강화') || txt.includes('스펙'))
                );
            });
            if (detailBtn) {
                detailBtn.click();
                return true;
            }
            if (card instanceof HTMLElement) {
                card.click();
                return true;
            }
        }
        return false;
    }, mercNameOrCode);

    assert.ok(clicked, `Expected to open Mercenary Detail view for "${mercNameOrCode}"`);
    await page.waitForFunction(
        () => {
            const dialogs = Array.from(document.querySelectorAll('[role="dialog"], .fixed.inset-0'));
            const top = dialogs[dialogs.length - 1];
            const txt = top?.textContent ?? '';
            return (
                txt.includes('패시브') ||
                txt.includes('판단력') ||
                txt.includes('힘') ||
                txt.includes('STR') ||
                txt.includes('전장의 투혼석')
            );
        },
        { timeout: 10_000 }
    );
    await sleepMs(200);
    return getOpenModalText(page);
}

export async function openExpeditionModal(page: Page): Promise<void> {
    const isOpen = await page.evaluate(() =>
        Array.from(document.querySelectorAll('[role="dialog"], .fixed.inset-0')).some((m) =>
            (m.textContent ?? '').includes('몬스터 토벌 원정 편성')
        )
    );
    if (isOpen) return;

    const clicked =
        (await clickButtonByText(page, '몬스터 원정 출정')) ||
        (await clickButtonByText(page, '출정 편성')) ||
        (await page.evaluate(() => {
            const portalNode = document.querySelector('[data-camp-node="portal"]');
            if (portalNode) {
                portalNode.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
                return true;
            }
            return false;
        }));
    assert.ok(clicked, 'Expected Expedition trigger button or portal node');

    await page.waitForFunction(
        () =>
            Array.from(document.querySelectorAll('[role="dialog"], .fixed.inset-0')).some((m) =>
                (m.textContent ?? '').includes('몬스터 토벌 원정 편성')
            ),
        { timeout: 10_000 }
    );
}

export async function openTowerLobbyModal(page: Page): Promise<void> {
    const isOpen = await page.evaluate(() =>
        Boolean(document.querySelector('[data-testid="azit-tower-lobby"], [data-tower-lobby="true"]'))
    );
    if (isOpen) return;

    const clicked = await page.evaluate(() => {
        const direct = document.querySelector('[data-testid="azit-tower-open-btn"]');
        if (direct instanceof HTMLButtonElement && !direct.disabled) {
            direct.click();
            return true;
        }
        const btn = Array.from(document.querySelectorAll('button')).find((b) =>
            (b.textContent ?? '').includes('베라의 탑')
        );
        if (btn && !btn.disabled) {
            btn.click();
            return true;
        }
        const towerNode = document.querySelector('[data-camp-node="tower"]');
        if (towerNode) {
            towerNode.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
            return true;
        }
        return false;
    });
    assert.ok(clicked, 'Expected Tower open button ("[data-testid=azit-tower-open-btn]" or "베라의 탑")');

    await page.waitForSelector('[data-testid="azit-tower-lobby"], [data-tower-lobby="true"]', {
        timeout: 10_000,
    });
    await page.waitForSelector('[data-tower-floor="1"]', { timeout: 10_000 });
}

export async function findCampBattlefieldCanvasSelector(
    page: Page,
    minWidth = 200,
    minHeight = 100
): Promise<string | null> {
    return page.evaluate(
        ({ reqW, reqH }) => {
            const directSelectors = [
                '[data-testid="azit-battlefield-canvas"]',
                '[data-camp-battlefield="true"] canvas',
                '[data-azit-battlefield="true"] canvas',
                'canvas[data-azit-battlefield]',
                '[data-camp-panel="true"] canvas',
            ];
            for (const sel of directSelectors) {
                const el = document.querySelector(sel);
                if (el instanceof HTMLCanvasElement) {
                    const r = el.getBoundingClientRect();
                    if (r.width >= reqW && r.height >= reqH) return sel;
                }
            }
            return null;
        },
        { reqW: minWidth, reqH: minHeight }
    );
}

export async function getCampBattlefieldContainerText(page: Page, canvasSelector: string): Promise<string> {
    return page.evaluate((sel) => {
        const direct = document.querySelector('[data-camp-battlefield="true"], [data-azit-battlefield="true"]');
        if (direct instanceof HTMLElement) {
            return direct.innerText ?? '';
        }
        const canvas = document.querySelector(sel);
        return canvas?.parentElement?.innerText ?? '';
    }, canvasSelector);
}

export async function createE2EContext(options?: { apiOnly?: boolean }): Promise<E2EContext> {
    const repoRoot = process.cwd();
    const scratchBase = resolveScratchTmpBase();
    const tmpDir = fs.mkdtempSync(path.join(scratchBase, 'e2e-azit-overhaul-'));
    const chromeDir = path.join(tmpDir, 'chrome-profile');
    fs.mkdirSync(chromeDir, { recursive: true });
    const dbPath = path.join(tmpDir, 'e2e-azit-overhaul.db');

    let serverChild: ChildProcess | null = null;
    let server: { child: ChildProcess; baseUrl: string; bootMs: number; logs: string[] };
    let apiPort = 0;

    try {
        initBaselineDb(dbPath);
        apiPort = await findFreePort('127.0.0.1');
        server = await spawnApiServer(repoRoot, dbPath, apiPort);
        serverChild = server.child;
    } catch (err) {
        killTreeSync(serverChild);
        await rmDirWithRetry(tmpDir).catch(() => {});
        throw err;
    }

    let nextChild: ChildProcess | null = null;
    let proxyServer: http.Server | null = null;
    let nextBaseUrl: string | null = null;
    let browser: Browser | null = null;

    const ctx: E2EContext = {
        repoRoot,
        tmpDir,
        dbPath,
        apiPort,
        apiBaseUrl: server.baseUrl,
        apiOnly: Boolean(options?.apiOnly),
        tablesBootstrapped: false,
        restartApiServer: async () => {
            killTreeSync(server.child);
            await sleepMs(200);
            server = await spawnApiServer(repoRoot, dbPath, apiPort);
        },
        ensureNextAndBrowser: async () => {
            if (!nextBaseUrl) {
                const nextSession = await startNextProxy(repoRoot, server.baseUrl);
                nextChild = nextSession.nextChild;
                proxyServer = nextSession.proxyServer;
                nextBaseUrl = nextSession.baseUrl;
            }
            if (!browser) {
                browser = await puppeteer.launch({
                    headless: true,
                    userDataDir: chromeDir,
                    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
                });
            }
            return { nextBaseUrl, browser };
        },
        cleanup: async () => {
            if (browser) {
                await browser.close().catch(() => {});
                browser = null;
            }
            if (proxyServer) {
                proxyServer.closeAllConnections?.();
                await new Promise<void>((resolve) => proxyServer!.close(() => resolve()));
                proxyServer = null;
            }
            killTreeSync(nextChild);
            killTreeSync(server.child);
            await rmDirWithRetry(tmpDir);
        },
    };

    return ctx;
}

export async function runSmokeCheck(repoRoot: string, apiOnly: boolean): Promise<void> {
    const buildIdExists = fs.existsSync(path.join(repoRoot, 'apps', 'next-portal', '.next', 'BUILD_ID'));
    const effectiveApiOnly = apiOnly || !buildIdExists;
    const ctx = await createE2EContext({ apiOnly: effectiveApiOnly });

    try {
        // 1. Rule 6 3-endpoint checks
        const healthRes = await jsonGet(ctx.apiBaseUrl, '/health');
        assert.equal(healthRes.status, 200, `SMOKE /health expected 200, got ${healthRes.status}`);
        assert.equal(healthRes.json.status, 'ok');
        assert.equal(healthRes.json.db, 'connected');

        const appsRes = await jsonGet(ctx.apiBaseUrl, '/api/mini-apps');
        assert.equal(appsRes.status, 200, `SMOKE /api/mini-apps expected 200, got ${appsRes.status}`);
        assert.equal(appsRes.json.success, true);
        const rawApps = asArray(appsRes.json.apps ?? appsRes.json.data, 'mini-apps response list');
        const activeNonGame = rawApps.filter(
            (a) => isRecord(a) && a.status === 'active' && a.category !== 'game'
        );
        assert.ok(
            activeNonGame.length >= 10,
            `SMOKE Rule 6 expected >=10 active non-game mini-apps, got ${activeNonGame.length}`
        );

        const newsRes = await jsonGet(ctx.apiBaseUrl, '/api/news?limit=1');
        assert.equal(newsRes.status, 200, `SMOKE /api/news?limit=1 expected 200, got ${newsRes.status}`);
        assert.equal(newsRes.json.success, true);

        // 2. Auth gate: unauthenticated 401 vs authenticated 200
        const unauthState = await jsonGet(ctx.apiBaseUrl, '/api/azit-game/state');
        assert.equal(unauthState.status, 401, `SMOKE unauthenticated /state must return 401`);

        const user = await seedUser(ctx, { label: 'smoke', points: 500 });
        const authedState = await getAzitState(ctx, user.sessionId);
        assert.ok(isRecord(authedState.profile), 'SMOKE authenticated /state must return profile');

        // 3. Optional browser smoke if !apiOnly and BUILD_ID present
        if (!apiOnly && buildIdExists) {
            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '용병 토벌 캠프', 15_000);
                    await assertRule2RootContainer(page, 'SMOKE /mypage');
                    await assertNoHorizontalOverflow(page, 'SMOKE /mypage');
                }
            );
            await openAuthedPage(
                ctx,
                user.sessionId,
                '/minihome/me',
                { width: 1280, height: 800 },
                async (page) => {
                    await openCampFromMinihome(page);
                    await assertRule2RootContainer(page, 'SMOKE /minihome/me');
                    await assertNoHorizontalOverflow(page, 'SMOKE /minihome/me');
                }
            );
        }

        console.log(
            `✅ SMOKE PASS (apiPort=${ctx.apiPort}, db=${path.basename(ctx.dbPath)}, browser=${
                !apiOnly && buildIdExists ? 'verified' : 'skipped'
            })`
        );
    } finally {
        await ctx.cleanup();
    }
}

export async function runCases(
    cases: TestCaseDefinition[],
    options?: {
        apiOnly?: boolean;
        filter?: string;
        keepGoing?: boolean;
        silent?: boolean;
    }
): Promise<TestCaseResult[]> {
    const apiOnly = options?.apiOnly ?? process.argv.includes('--api-only');
    const keepGoing = options?.keepGoing ?? true;
    const filter = options?.filter?.trim();
    const selected = filter
        ? cases.filter(
              (c) => c.id.includes(filter) || c.name.includes(filter) || c.feature.includes(filter)
          )
        : cases;

    const results: TestCaseResult[] = [];
    if (selected.length === 0) return results;

    const ctx = await createE2EContext({ apiOnly });
    try {
        for (const tc of selected) {
            if (apiOnly && tc.requiresBrowser) {
                const skipped: TestCaseResult = {
                    id: tc.id,
                    tier: tc.tier,
                    feature: tc.feature,
                    name: tc.name,
                    status: 'SKIP',
                    durationMs: 0,
                    skipReason: 'Skipped in --api-only mode',
                };
                results.push(skipped);
                if (!options?.silent) {
                    console.log(`⏭️  [${tc.id}] (${tc.feature}) ${tc.name} (${skipped.skipReason})`);
                }
                continue;
            }

            const t0 = Date.now();
            try {
                await tc.run(ctx);
                const passed: TestCaseResult = {
                    id: tc.id,
                    tier: tc.tier,
                    feature: tc.feature,
                    name: tc.name,
                    status: 'PASS',
                    durationMs: Date.now() - t0,
                };
                results.push(passed);
                if (!options?.silent) {
                    console.log(`✅ [${tc.id}] (${tc.feature}) ${tc.name} (${passed.durationMs}ms)`);
                }
            } catch (err: unknown) {
                const msg = err instanceof Error ? err.message : String(err);
                const failed: TestCaseResult = {
                    id: tc.id,
                    tier: tc.tier,
                    feature: tc.feature,
                    name: tc.name,
                    status: 'FAIL',
                    durationMs: Date.now() - t0,
                    error: msg,
                };
                results.push(failed);
                if (!options?.silent) {
                    console.error(`❌ [${tc.id}] (${tc.feature}) ${tc.name} (${failed.durationMs}ms)\n   → ${msg}`);
                }
                if (!keepGoing) break;
            }
        }
    } finally {
        await ctx.cleanup();
    }

    return results;
}

export function isMainModule(metaUrl: string): boolean {
    const entry = process.argv[1];
    if (!entry) return false;
    return metaUrl === pathToFileURL(path.resolve(entry)).href;
}

export async function runStandaloneTier(tierName: string, cases: TestCaseDefinition[]): Promise<void> {
    const apiOnly = process.argv.includes('--api-only');
    const filterArg = process.argv.find((a) => a.startsWith('--filter='));
    const filter = filterArg ? filterArg.slice('--filter='.length) : undefined;
    const results = await runCases(cases, { apiOnly, filter, keepGoing: true });
    const passCount = results.filter((r) => r.status === 'PASS').length;
    const failCount = results.filter((r) => r.status === 'FAIL').length;
    const skipCount = results.filter((r) => r.status === 'SKIP').length;
    console.log(`\n[${tierName}] PASS=${passCount} FAIL=${failCount} SKIP=${skipCount} TOTAL=${results.length}`);
    if (failCount > 0) {
        process.exit(1);
    }
}
