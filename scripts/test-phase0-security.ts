import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';

async function main() {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'faithportal-phase0-'));
    const tempDbPath = path.join(tempDir, 'test-phase0.db');

    // 1. Pre-create core auth tables before @faithportal/database runs migrations
    const seedDb = new Database(tempDbPath);
    seedDb.exec(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT,
            password TEXT NOT NULL,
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
            user_id INTEGER NOT NULL,
            expires_at DATETIME NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS news (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            content TEXT,
            category TEXT,
            summary TEXT,
            source TEXT,
            link TEXT,
            published_at DATETIME,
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
        CREATE TABLE IF NOT EXISTS login_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            ip_address TEXT,
            user_agent TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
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
        CREATE TABLE IF NOT EXISTS user_keywords (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            keyword TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS user_schedules (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        INSERT INTO users (id, username, password, email, name, status) VALUES
            (1, 'active_user', 'hash', 'active@test.local', '활성유저', 'active'),
            (2, 'deleted_user', 'hash', 'deleted@test.local', '탈퇴유저', 'deleted'),
            (3, 'suspended_user', 'hash', 'suspended@test.local', '정지유저', 'suspended');
        INSERT INTO sessions (session_id, user_id, expires_at) VALUES
            ('sess-active-1', 1, datetime('now', '+7 days')),
            ('sess-deleted-2', 2, datetime('now', '+7 days')),
            ('sess-suspended-3', 3, datetime('now', '+7 days'));
    `);
    seedDb.close();

    // Point @faithportal/database at the isolated temp SQLite DB BEFORE importing it
    process.env.DATABASE_PATH = tempDbPath;

    const { Hono } = await import('hono');
    const { pool } = await import('@faithportal/database');
    const { gameRoutes } = await import('../apps/api-server/src/routes/game.routes.js');
    const { baseballRoutes } = await import('../apps/api-server/src/routes/baseball.routes.js');
    const { submarineRoutes } = await import('../apps/api-server/src/routes/submarine.routes.js');
    const { bannerRoutes } = await import('../apps/api-server/src/routes/banner.routes.js');
    const { minihomeRoutes } = await import('../apps/api-server/src/routes/minihome.routes.js');
    const { PointLedgerError, PointLedgerService } = await import(
        '../apps/api-server/src/services/point-ledger.service.js'
    );
    const { AzitGameService } = await import('../apps/api-server/src/services/azit-game.service.js');
    const { MyPageService } = await import('../apps/api-server/src/services/mypage.service.js');

    const app = new Hono();
    app.route('/', gameRoutes);
    app.route('/', baseballRoutes);
    app.route('/', submarineRoutes);
    app.route('/', bannerRoutes);
    app.route('/', minihomeRoutes);

    const activeCookie = 'session_id=sess-active-1';

    try {
        // Test 1: game.routes.ts ignores forged metadata.earnedPoints = 999999
        {
            const res = await app.request('/api/games/flight/score', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Cookie: activeCookie,
                },
                body: JSON.stringify({
                    score: 12000,
                    metadata: { kills: 50, earnedPoints: 999999 },
                }),
            });
            assert.equal(res.status, 200);
            const json = (await res.json()) as { success: boolean; earnedPoints: number };
            assert.equal(json.success, true);
            assert.equal(json.earnedPoints, 0);

            const bal = await pool.query('SELECT points FROM user_points WHERE user_id = $1', [1]);
            assert.equal(Number(bal.rows[0]?.points ?? 0), 0);

            const scoreRow = await pool.query(
                "SELECT metadata FROM game_scores WHERE game_id = 'flight' AND user_id = 1 ORDER BY id DESC LIMIT 1"
            );
            const storedMeta = JSON.parse(String(scoreRow.rows[0]?.metadata || '{}'));
            assert.equal(storedMeta.earnedPoints, 0);
            console.log('PASS [1]: game.routes.ts ignored metadata.earnedPoints=999999 and froze VP at 0');
        }

        // Test 2: baseball & submarine requireAuth (401 guest) and freeze VP at 0 for auth users
        {
            const bbGuest = await app.request('/api/games/baseball/record', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ won: true, innings: 3 }),
            });
            assert.equal(bbGuest.status, 401);

            const subGuest = await app.request('/api/games/submarine/record', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ isVictory: true, turns: 15 }),
            });
            assert.equal(subGuest.status, 401);

            const bbAuth = await app.request('/api/games/baseball/record', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Cookie: activeCookie,
                },
                body: JSON.stringify({ won: true, innings: 3, secretLength: 3 }),
            });
            assert.equal(bbAuth.status, 200);
            const bbJson = (await bbAuth.json()) as {
                success: boolean;
                earnedPoints: number;
                score: number;
                profile: { wins: number };
            };
            assert.equal(bbJson.success, true);
            assert.equal(bbJson.earnedPoints, 0);
            assert.equal(bbJson.score, 300);
            assert.equal(bbJson.profile.wins, 1);

            const subAuth = await app.request('/api/games/submarine/record', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Cookie: activeCookie,
                },
                body: JSON.stringify({ isVictory: true, turns: 20, accuracy: 90 }),
            });
            assert.equal(subAuth.status, 200);
            const subJson = (await subAuth.json()) as {
                success: boolean;
                earnedPoints: number;
                profile: { wins: number };
            };
            assert.equal(subJson.success, true);
            assert.equal(subJson.earnedPoints, 0);
            assert.equal(subJson.profile.wins, 1);

            const bal = await pool.query('SELECT points FROM user_points WHERE user_id = $1', [1]);
            assert.equal(Number(bal.rows[0]?.points ?? 0), 0);
            console.log('PASS [2]: baseball & submarine enforce 401 for unauth and 0 VP for auth');
        }

        // Test 3: PointLedgerService inactive user guard + concurrent TOCTOU defense
        {
            await assert.rejects(
                () =>
                    PointLedgerService.applyDelta({
                        userId: 2,
                        delta: 50,
                        title: '탈퇴계정 시도',
                    }),
                (err: unknown) => err instanceof PointLedgerError && err.statusCode === 403
            );

            await assert.rejects(
                () =>
                    PointLedgerService.applyDelta({
                        userId: 3,
                        delta: -10,
                        title: '정지계정 시도',
                    }),
                (err: unknown) => err instanceof PointLedgerError && err.statusCode === 403
            );

            const frozenView = await MyPageService.getVeraPoints(2);
            assert.equal(frozenView.isFrozen, true);
            assert.equal(frozenView.points, 0);

            // Credit 100 VP to user 1, then run 5 concurrent -100 deductions
            await PointLedgerService.applyDelta({
                userId: 1,
                delta: 100,
                title: '테스트 지급',
                kind: 'activity',
            });

            const results = await Promise.allSettled(
                Array.from({ length: 5 }, (_, idx) =>
                    PointLedgerService.applyDelta({
                        userId: 1,
                        delta: -100,
                        title: `동시 차감 테스트 #${idx + 1}`,
                        kind: 'adjustment',
                    })
                )
            );

            const fulfilled = results.filter((r) => r.status === 'fulfilled');
            const rejected = results.filter((r) => r.status === 'rejected') as PromiseRejectedResult[];
            assert.equal(fulfilled.length, 1);
            assert.equal(rejected.length, 4);
            for (const rej of rejected) {
                assert.ok(rej.reason instanceof PointLedgerError);
                assert.equal(rej.reason.statusCode, 409);
            }

            const finalBal = await PointLedgerService.getBalance(1);
            assert.equal(finalBal.points, 0);
            assert.equal(finalBal.activityPoints, 100); // Deduction must not inflate/corrupt activity_points

            const logsRes = await pool.query(
                'SELECT title, points, is_plus FROM user_point_logs WHERE user_id = $1 ORDER BY id ASC',
                [1]
            );
            assert.equal(logsRes.rows.length, 2);
            assert.equal(Number(logsRes.rows[0].is_plus), 1);
            assert.equal(Number(logsRes.rows[1].is_plus), 0);
            console.log('PASS [3]: PointLedgerService enforces 403 inactive guard, 409 TOCTOU race guard, and exact logs');
        }

        // Test 4: AzitGameService uses azit_profiles.azit_gold only (zero user_points mutation)
        {
            const stateBefore = await AzitGameService.getState(1);
            assert.equal(stateBefore.azitGold, 0);
            assert.equal(stateBefore.veraPoints, 0);

            await pool.query(
                `INSERT INTO azit_crop_inventory (user_id, crop_id, seed_qty, harvest_qty, is_deleted)
                 VALUES (1, 'crop-carrot', 0, 10, 0)
                 ON CONFLICT (user_id, crop_id) DO UPDATE SET harvest_qty = 10, is_deleted = 0`
            );

            await AzitGameService.sellCrop(1, 'crop-carrot', 10);
            const stateAfterSell = await AzitGameService.getState(1);
            const vpAfterSell = await PointLedgerService.getBalance(1);
            assert.ok(stateAfterSell.azitGold > 0);
            assert.equal(vpAfterSell.points, 0);

            await AzitGameService.buySeed(1, 'crop-strawberry', 1);
            const stateAfterBuy = await AzitGameService.getState(1);
            const vpAfterBuy = await PointLedgerService.getBalance(1);
            assert.ok(stateAfterBuy.azitGold < stateAfterSell.azitGold);
            assert.equal(vpAfterBuy.points, 0);

            console.log(
                `PASS [4]: AzitGameService isolated to azit_gold=${stateAfterBuy.azitGold} AG (after sell=${stateAfterSell.azitGold}) while user_points.points=${vpAfterBuy.points} VP`
            );
        }

        // Test 5: migrate-phase0-azit-gold.ts dry-run, apply, and idempotency
        {
            await PointLedgerService.applyDelta({
                userId: 1,
                delta: 12500,
                title: '과거 인플레 잔액 시뮬레이션',
                kind: 'activity',
            });

            const agBeforeRow = await pool.query('SELECT azit_gold FROM azit_profiles WHERE user_id = 1');
            const agBefore = Number(agBeforeRow.rows[0]?.azit_gold ?? 0);

            const scriptPath = path.resolve('scripts/migrate-phase0-azit-gold.ts');
            const tsxBin = process.platform === 'win32' ? 'npx.cmd' : 'npx';

            const dryOut = execFileSync(tsxBin, ['tsx', scriptPath, '--dry-run', '--db', tempDbPath], {
                encoding: 'utf8',
                shell: process.platform === 'win32',
            });
            assert.match(dryOut, /Candidate users: 1/);
            assert.match(dryOut, /12500/);

            const applyOut1 = execFileSync(tsxBin, ['tsx', scriptPath, '--apply', '--db', tempDbPath], {
                encoding: 'utf8',
                shell: process.platform === 'win32',
            });
            assert.match(applyOut1, /Migrated users: 1/);
            assert.match(applyOut1, /Migrated points -> azit_gold: 12500/);
            assert.match(applyOut1, /Post-migration SUM\(user_points\.points\): 0/);

            const agAfterRow = await pool.query(
                'SELECT azit_gold, phase0_gold_migrated FROM azit_profiles WHERE user_id = 1'
            );
            assert.equal(Number(agAfterRow.rows[0]?.azit_gold), agBefore + 12500);
            assert.equal(Number(agAfterRow.rows[0]?.phase0_gold_migrated), 1);

            const vpAfterRow = await pool.query('SELECT points, pending_amount FROM user_points WHERE user_id = 1');
            assert.equal(Number(vpAfterRow.rows[0]?.points), 0);
            assert.equal(Number(vpAfterRow.rows[0]?.pending_amount), 0);

            // Second apply must be idempotent
            const applyOut2 = execFileSync(tsxBin, ['tsx', scriptPath, '--apply', '--db', tempDbPath], {
                encoding: 'utf8',
                shell: process.platform === 'win32',
            });
            assert.match(applyOut2, /Migrated users: 0/);
            console.log('PASS [5]: migrate-phase0-azit-gold.ts --dry-run, --apply, and idempotency verified');
        }

        // Test 6: 029_add_miniapp_banner_slot.sql + GET /api/banners/miniapp_game_bottom
        {
            const slotRow = await pool.query(
                "SELECT slot_key, is_active FROM banner_slots WHERE slot_key = 'miniapp_game_bottom'"
            );
            assert.equal(slotRow.rows.length, 1);
            assert.equal(Number(slotRow.rows[0].is_active), 0);

            const res = await app.request('/api/banners/miniapp_game_bottom');
            assert.equal(res.status, 200);
            const json = (await res.json()) as { success: boolean; banners: unknown[] };
            assert.equal(json.success, true);
            assert.deepEqual(json.banners, []);
            console.log('PASS [6]: miniapp_game_bottom slot defaults to is_active=0 and returns empty banners');
        }
    } finally {
        await pool.end();
        fs.rmSync(tempDir, { recursive: true, force: true });
    }
}

main().catch((err) => {
    console.error('Phase 0 verification test FAILED:', err);
    process.exit(1);
});
