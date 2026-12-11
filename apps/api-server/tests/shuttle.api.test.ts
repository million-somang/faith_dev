import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { Hono } from 'hono';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shuttle-api-test-'));
const tempDbPath = path.join(tempDir, 'shuttle-test.db');

// Initialize isolated SQLite schema before importing @faithportal/database
{
    const rawDb = new Database(tempDbPath);
    rawDb.exec(`
        CREATE TABLE IF NOT EXISTS migrations_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            filename TEXT NOT NULL UNIQUE,
            executed_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL DEFAULT 'test',
            name TEXT NOT NULL DEFAULT '테스터',
            role TEXT NOT NULL DEFAULT 'user',
            level INTEGER NOT NULL DEFAULT 1,
            status TEXT NOT NULL DEFAULT 'active',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS sessions (
            session_id TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL,
            expires_at TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS game_scores (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            game_id TEXT NOT NULL,
            user_id INTEGER NOT NULL,
            score INTEGER NOT NULL DEFAULT 0,
            metadata TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
    `);

    const migrationsDir = path.resolve(__dirname, '../../../packages/database/migrations');
    if (fs.existsSync(migrationsDir)) {
        const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();
        const insertMig = rawDb.prepare('INSERT OR IGNORE INTO migrations_history (filename) VALUES (?)');
        for (const file of files) {
            insertMig.run(file);
        }
    }

    const futureExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    rawDb.prepare("INSERT INTO users (id, email, name, status) VALUES (1, 'driver1@veranex.app', '드라이버1', 'active')").run();
    rawDb.prepare("INSERT INTO users (id, email, name, status) VALUES (2, 'driver2@veranex.app', '드라이버2', 'active')").run();
    rawDb.prepare("INSERT INTO users (id, email, name, status) VALUES (3, 'suspended@veranex.app', '정지계정', 'suspended')").run();

    rawDb.prepare('INSERT INTO sessions (session_id, user_id, expires_at) VALUES (?, ?, ?)').run('sess_user_1', 1, futureExpiry);
    rawDb.prepare('INSERT INTO sessions (session_id, user_id, expires_at) VALUES (?, ?, ?)').run('sess_user_2', 2, futureExpiry);
    rawDb.prepare('INSERT INTO sessions (session_id, user_id, expires_at) VALUES (?, ?, ?)').run('sess_suspended', 3, futureExpiry);

    rawDb.close();
}

process.env.DATABASE_PATH = tempDbPath;

const { pool } = await import('@faithportal/database');
const { shuttleRoutes } = await import('../src/routes/shuttle.routes.js');
const { gameRoutes } = await import('../src/routes/game.routes.js');
const {
    getDailyChallenge,
    recordShuttleClear,
} = await import('../src/services/shuttle.service.js');
const {
    getKstDateString,
    getNextKstMidnightIso,
} = await import('../src/services/shuttlePuzzle.service.js');
const { verifySolvable } = await import('../../app-shuttle/src/engine/solver.js');

const app = new Hono();
app.route('/', shuttleRoutes);
app.route('/', gameRoutes);

before(() => {
    assert.ok(fs.existsSync(tempDbPath));
});

after(async () => {
    await pool.end();
    fs.rmSync(tempDir, { recursive: true, force: true });
});

test('1. Empty leaderboard returns [] (no mock/seed data) and guest endpoints work without auth while POST /record returns 401', async () => {
    const emptyLbRes = await app.request('/api/games/shuttle/leaderboard');
    assert.equal(emptyLbRes.status, 200);
    const emptyLbBody = (await emptyLbRes.json()) as {
        success: boolean;
        mode: string;
        challengeDate: string | null;
        leaderboard: unknown[];
    };
    assert.equal(emptyLbBody.success, true);
    assert.equal(emptyLbBody.mode, 'daily');
    assert.deepEqual(emptyLbBody.leaderboard, []);

    const guestRecordsRes = await app.request('/api/games/shuttle/my-records');
    assert.equal(guestRecordsRes.status, 200);
    const guestRecordsBody = (await guestRecordsRes.json()) as {
        success: boolean;
        isMember: boolean;
        dailyClearedToday: boolean;
        records: unknown[];
    };
    assert.equal(guestRecordsBody.success, true);
    assert.equal(guestRecordsBody.isMember, false);
    assert.equal(guestRecordsBody.dailyClearedToday, false);
    assert.deepEqual(guestRecordsBody.records, []);

    const guestPostRes = await app.request('/api/games/shuttle/record', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            mode: 'practice',
            stageNumber: 1,
            remainingHalfSlots: 6,
            clearTimeMs: 12000,
            movesCount: 8,
        }),
    });
    assert.equal(guestPostRes.status, 401);
});

test('2. Repeated GET /api/games/shuttle/daily on same KST date returns identical puzzle that passes verifySolvable', async () => {
    const res1 = await app.request('/api/games/shuttle/daily');
    assert.equal(res1.status, 200);
    const body1 = (await res1.json()) as {
        success: boolean;
        challengeDate: string;
        nextResetAtKst: string;
        seed: string;
        puzzle: Parameters<typeof verifySolvable>[0];
        userBestRecord: unknown;
    };

    const res2 = await app.request('/api/games/shuttle/daily');
    assert.equal(res2.status, 200);
    const body2 = (await res2.json()) as typeof body1;

    assert.equal(body1.success, true);
    assert.equal(body1.challengeDate, getKstDateString());
    assert.equal(body1.challengeDate, body2.challengeDate);
    assert.equal(body1.seed, `veranex-shuttle-daily-${body1.challengeDate}`);
    assert.equal(body1.seed, body2.seed);
    assert.deepEqual(body1.puzzle, body2.puzzle);
    assert.equal(body1.userBestRecord, null);

    const solved = verifySolvable(body1.puzzle);
    assert.equal(solved.solvable, true);
});

test('3. KST midnight boundary transition (23:59:59 KST vs 00:00:01 KST) switches challengeDate and puzzle deterministically', async () => {
    // 2026-12-11 23:59:59 KST == 2026-12-11 14:59:59 UTC
    const beforeMidnightUtc = Date.parse('2026-12-11T14:59:59.000Z');
    // 2026-12-12 00:00:01 KST == 2026-12-11 15:00:01 UTC
    const afterMidnightUtc = Date.parse('2026-12-11T15:00:01.000Z');

    assert.equal(getKstDateString(beforeMidnightUtc), '2026-12-11');
    assert.equal(getNextKstMidnightIso(beforeMidnightUtc), '2026-12-11T15:00:00.000Z');

    assert.equal(getKstDateString(afterMidnightUtc), '2026-12-12');
    assert.equal(getNextKstMidnightIso(afterMidnightUtc), '2026-12-12T15:00:00.000Z');

    const day1First = await getDailyChallenge(undefined, beforeMidnightUtc);
    const day1Second = await getDailyChallenge(undefined, beforeMidnightUtc);
    const day2First = await getDailyChallenge(undefined, afterMidnightUtc);
    const day2Second = await getDailyChallenge(undefined, afterMidnightUtc);

    assert.equal(day1First.challengeDate, '2026-12-11');
    assert.equal(day2First.challengeDate, '2026-12-12');
    assert.deepEqual(day1First.puzzle, day1Second.puzzle);
    assert.deepEqual(day2First.puzzle, day2Second.puzzle);
    assert.notDeepEqual(day1First.puzzle, day2First.puzzle);
    assert.equal(verifySolvable(day1First.puzzle).solvable, true);
    assert.equal(verifySolvable(day2First.puzzle).solvable, true);
});

test('4. Authenticated POST /record enforces midnight rollover rules, validates fields, persists game_scores, and sorts leaderboard', async () => {
    const todayKst = getKstDateString();
    const tomorrowKst = getKstDateString(Date.now() + 24 * 60 * 60 * 1000);
    const yesterdayKst = getKstDateString(Date.now() - 24 * 60 * 60 * 1000);

    // Future date rejected with 400
    const futureRes = await app.request('/api/games/shuttle/record', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Cookie: 'session_id=sess_user_1',
        },
        body: JSON.stringify({
            mode: 'daily',
            stageNumber: 1,
            challengeDate: tomorrowKst,
            remainingHalfSlots: 6,
            clearTimeMs: 15000,
            movesCount: 10,
        }),
    });
    assert.equal(futureRes.status, 400);

    // Yesterday without existing daily challenge row rejected with 400
    const missingYesterdayRes = await app.request('/api/games/shuttle/record', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Cookie: 'session_id=sess_user_1',
        },
        body: JSON.stringify({
            mode: 'daily',
            stageNumber: 1,
            challengeDate: yesterdayKst,
            remainingHalfSlots: 6,
            clearTimeMs: 15000,
            movesCount: 10,
        }),
    });
    assert.equal(missingYesterdayRes.status, 400);

    // Midnight rollover acceptance: if a run started on 2026-12-11 (persisted in test 3) and finishes at 2026-12-12 00:02 KST
    const justAfterMidnight20261212 = Date.parse('2026-12-11T15:02:00.000Z');
    const rolloverSave = await recordShuttleClear(
        1,
        {
            mode: 'daily',
            stageNumber: 1,
            challengeDate: '2026-12-11',
            remainingHalfSlots: 5,
            clearTimeMs: 22000,
            movesCount: 11,
        },
        justAfterMidnight20261212
    );
    assert.equal(rolloverSave.record.challengeDate, '2026-12-11');

    // User 1 submits two daily records for today: (5 half-slots, 12s) then better (7 half-slots, 25s)
    const u1Rec1 = await app.request('/api/games/shuttle/record', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Cookie: 'session_id=sess_user_1',
        },
        body: JSON.stringify({
            mode: 'daily',
            stageNumber: 1,
            challengeDate: todayKst,
            remainingHalfSlots: 5,
            clearTimeMs: 12000,
            movesCount: 10,
        }),
    });
    assert.equal(u1Rec1.status, 200);

    const u1Rec2 = await app.request('/api/games/shuttle/record', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Cookie: 'session_id=sess_user_1',
        },
        body: JSON.stringify({
            mode: 'daily',
            stageNumber: 1,
            challengeDate: todayKst,
            remainingHalfSlots: 7,
            clearTimeMs: 25000,
            movesCount: 12,
        }),
    });
    assert.equal(u1Rec2.status, 200);

    // User 2 submits daily record for today: (7 half-slots, 18.4s) -> ties slots with User 1 best, beats time!
    const u2Rec = await app.request('/api/games/shuttle/record', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Cookie: 'session_id=sess_user_2',
        },
        body: JSON.stringify({
            mode: 'daily',
            stageNumber: 1,
            challengeDate: todayKst,
            remainingHalfSlots: 7,
            clearTimeMs: 18400,
            movesCount: 11,
        }),
    });
    assert.equal(u2Rec.status, 200);

    // Infinite mode ignores challengeDate -> stored as null
    const infRes = await app.request('/api/games/shuttle/record', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Cookie: 'session_id=sess_user_1',
        },
        body: JSON.stringify({
            mode: 'infinite',
            stageNumber: 4,
            challengeDate: todayKst,
            remainingHalfSlots: 6,
            clearTimeMs: 14000,
            movesCount: 9,
        }),
    });
    assert.equal(infRes.status, 200);
    const infBody = (await infRes.json()) as {
        success: boolean;
        record: { challengeDate: string | null; mode: string };
        earnedPoints: number;
    };
    assert.equal(infBody.record.mode, 'infinite');
    assert.equal(infBody.record.challengeDate, null);
    assert.equal(infBody.earnedPoints, 0);

    // Leaderboard route precedence & sorting check
    const lbRes = await app.request('/api/games/shuttle/leaderboard?mode=daily');
    assert.equal(lbRes.status, 200);
    const lbBody = (await lbRes.json()) as {
        success: boolean;
        mode: string;
        challengeDate: string;
        leaderboard: Array<{
            rank: number;
            email: string;
            remainingHalfSlots: number;
            remainingSlots: number;
            clearTimeMs: number;
            movesCount: number;
            efficiencyScore: number;
            mode: string;
            challengeDate: string | null;
            created_at: string;
        }>;
    };

    assert.equal(lbBody.success, true);
    assert.equal(lbBody.mode, 'daily');
    assert.equal(lbBody.challengeDate, todayKst);
    assert.equal(lbBody.leaderboard.length, 2);

    assert.equal(lbBody.leaderboard[0].rank, 1);
    assert.equal(lbBody.leaderboard[0].email, 'driver2@veranex.app');
    assert.equal(lbBody.leaderboard[0].remainingHalfSlots, 7);
    assert.equal(lbBody.leaderboard[0].remainingSlots, 3.5);
    assert.equal(lbBody.leaderboard[0].clearTimeMs, 18400);

    assert.equal(lbBody.leaderboard[1].rank, 2);
    assert.equal(lbBody.leaderboard[1].email, 'driver1@veranex.app');
    assert.equal(lbBody.leaderboard[1].remainingHalfSlots, 7);
    assert.equal(lbBody.leaderboard[1].clearTimeMs, 25000);

    // Verify authenticated my-records & dailyClearedToday
    const myRes = await app.request('/api/games/shuttle/my-records', {
        headers: { Cookie: 'session_id=sess_user_1' },
    });
    assert.equal(myRes.status, 200);
    const myBody = (await myRes.json()) as {
        success: boolean;
        isMember: boolean;
        dailyClearedToday: boolean;
        records: Array<{ mode: string }>;
    };
    assert.equal(myBody.isMember, true);
    assert.equal(myBody.dailyClearedToday, true);
    assert.ok(myBody.records.length >= 4);

    // Verify game_scores integration has game_id = 'shuttle' and earnedPoints = 0
    const gameScoreRes = await pool.query(
        "SELECT game_id, score, metadata FROM game_scores WHERE game_id = 'shuttle' AND user_id = $1",
        [2]
    );
    assert.equal(gameScoreRes.rows.length, 1);
    const meta = JSON.parse(String(gameScoreRes.rows[0].metadata)) as { earnedPoints: number };
    assert.equal(meta.earnedPoints, 0);
});

test('5. server.ts mounts shuttleRoutes before gameRoutes and registers shuttle in miniApps', () => {
    const serverTsPath = path.resolve(__dirname, '../src/server.ts');
    const serverSource = fs.readFileSync(serverTsPath, 'utf-8');
    const shuttleMountIdx = serverSource.indexOf("app.route('/', shuttleRoutes);");
    const gameMountIdx = serverSource.indexOf("app.route('/', gameRoutes);");
    assert.ok(shuttleMountIdx !== -1, 'shuttleRoutes must be mounted in server.ts');
    assert.ok(gameMountIdx !== -1, 'gameRoutes must be mounted in server.ts');
    assert.ok(shuttleMountIdx < gameMountIdx, 'shuttleRoutes must be mounted BEFORE gameRoutes');
    assert.ok(serverSource.includes("'shuttle'"), "'shuttle' must be registered in miniApps array");
});

test('6. Security & edge probes: malformed bodies, numeric bounds, SQLi/XSS dates, suspended users, tie-breaking by movesCount, and mode isolation', async () => {
    const todayKst = getKstDateString();

    for (const badBody of ['{broken', '[]', 'null', '"str"']) {
        const res = await app.request('/api/games/shuttle/record', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Cookie: 'session_id=sess_user_1' },
            body: badBody,
        });
        assert.equal(res.status, 400, `Malformed body ${badBody} must return 400`);
    }

    const invalidPayloads = [
        { mode: 'infinite', stageNumber: 1, remainingHalfSlots: -1, clearTimeMs: 5000, movesCount: 5 },
        { mode: 'infinite', stageNumber: 1, remainingHalfSlots: 9, clearTimeMs: 5000, movesCount: 5 },
        { mode: 'infinite', stageNumber: 1, remainingHalfSlots: 3.5, clearTimeMs: 5000, movesCount: 5 },
        { mode: 'infinite', stageNumber: 1, remainingHalfSlots: 4, clearTimeMs: 0, movesCount: 5 },
        { mode: 'infinite', stageNumber: 1, remainingHalfSlots: 4, clearTimeMs: 99_999_999, movesCount: 5 },
        { mode: 'daily', stageNumber: 1, challengeDate: "2026-12-11'; DROP TABLE users;--", remainingHalfSlots: 4, clearTimeMs: 5000, movesCount: 5 },
        { mode: 'daily', stageNumber: 1, challengeDate: '<script>alert(1)</script>', remainingHalfSlots: 4, clearTimeMs: 5000, movesCount: 5 },
    ];
    for (const payload of invalidPayloads) {
        const res = await app.request('/api/games/shuttle/record', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Cookie: 'session_id=sess_user_1' },
            body: JSON.stringify(payload),
        });
        assert.equal(res.status, 400, `Invalid payload ${JSON.stringify(payload)} must return 400`);
    }

    const suspRes = await app.request('/api/games/shuttle/record', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: 'session_id=sess_suspended' },
        body: JSON.stringify({ mode: 'infinite', stageNumber: 1, remainingHalfSlots: 6, clearTimeMs: 5000, movesCount: 5 }),
    });
    assert.notEqual(suspRes.status, 200, 'Suspended user must be rejected');

    // Tie-breaking by movesCount when remainingHalfSlots & clearTimeMs are equal (mode=infinite isolation)
    const [r1, r2] = await Promise.all([
        app.request('/api/games/shuttle/record', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Cookie: 'session_id=sess_user_1' },
            body: JSON.stringify({ mode: 'infinite', stageNumber: 3, remainingHalfSlots: 8, clearTimeMs: 9000, movesCount: 18 }),
        }),
        app.request('/api/games/shuttle/record', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Cookie: 'session_id=sess_user_2' },
            body: JSON.stringify({ mode: 'infinite', stageNumber: 3, remainingHalfSlots: 8, clearTimeMs: 9000, movesCount: 11 }),
        }),
    ]);
    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);

    const infLbRes = await app.request('/api/games/shuttle/leaderboard?mode=infinite');
    assert.equal(infLbRes.status, 200);
    const infLbBody = (await infLbRes.json()) as {
        leaderboard: Array<{ email: string; remainingHalfSlots: number; clearTimeMs: number; movesCount: number }>;
    };
    assert.equal(infLbBody.leaderboard.length, 2);
    assert.equal(infLbBody.leaderboard[0].email, 'driver2@veranex.app');
    assert.equal(infLbBody.leaderboard[0].movesCount, 11);
    assert.equal(infLbBody.leaderboard[1].email, 'driver1@veranex.app');
    assert.equal(infLbBody.leaderboard[1].movesCount, 18);

    // Ensure infinite records (remainingHalfSlots=8) did not leak into daily leaderboard (best was 7)
    const dailyLbRes = await app.request(`/api/games/shuttle/leaderboard?mode=daily&date=${todayKst}`);
    assert.equal(dailyLbRes.status, 200);
    const dailyLbBody = (await dailyLbRes.json()) as {
        leaderboard: Array<{ remainingHalfSlots: number }>;
    };
    assert.equal(dailyLbBody.leaderboard[0].remainingHalfSlots, 7);
});
