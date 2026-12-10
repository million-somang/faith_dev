import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

function parseArgs(argv: string[]) {
    let apply = false;
    let dbArg: string | undefined;

    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];
        if (arg === '--apply') {
            apply = true;
        } else if (arg === '--dry-run') {
            apply = false;
        } else if (arg === '--db' && argv[i + 1]) {
            dbArg = argv[++i];
        } else if (arg.startsWith('--db=')) {
            dbArg = arg.slice('--db='.length);
        }
    }

    return { apply, dbArg };
}

function resolveDbPath(dbArg?: string): string {
    if (dbArg) return path.resolve(dbArg);
    if (process.env.DATABASE_PATH) return path.resolve(process.env.DATABASE_PATH);

    let rootDir = process.cwd();
    while (!fs.existsSync(path.join(rootDir, 'faith-portal.db')) && rootDir !== path.parse(rootDir).root) {
        rootDir = path.dirname(rootDir);
    }
    const candidate = path.join(rootDir, 'faith-portal.db');
    if (fs.existsSync(candidate)) return candidate;
    return path.resolve(process.cwd(), 'faith-portal.db');
}

function ensureSchema(db: Database.Database): void {
    db.exec(`
        CREATE TABLE IF NOT EXISTS user_points (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL UNIQUE,
            points INTEGER DEFAULT 0,
            pending_amount INTEGER DEFAULT 0,
            attendance_points INTEGER DEFAULT 0,
            activity_points INTEGER DEFAULT 0,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS user_point_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            points INTEGER NOT NULL,
            is_plus INTEGER DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS azit_profiles (
            user_id INTEGER PRIMARY KEY,
            azit_level INTEGER NOT NULL DEFAULT 1,
            azit_xp INTEGER NOT NULL DEFAULT 0,
            azit_gold INTEGER NOT NULL DEFAULT 0,
            phase0_gold_migrated INTEGER NOT NULL DEFAULT 0,
            garden_migrated INTEGER NOT NULL DEFAULT 0,
            total_crops_sold INTEGER NOT NULL DEFAULT 0,
            total_dishes_cooked INTEGER NOT NULL DEFAULT 0,
            total_expeditions_won INTEGER NOT NULL DEFAULT 0,
            total_expeditions_lost INTEGER NOT NULL DEFAULT 0,
            is_deleted INTEGER NOT NULL DEFAULT 0,
            deleted_at DATETIME,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS azit_point_ledger (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            delta_points INTEGER NOT NULL,
            balance_after INTEGER NOT NULL,
            tx_type TEXT NOT NULL,
            ref_id TEXT,
            description TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
    `);

    const cols = db.prepare('PRAGMA table_info(azit_profiles)').all() as Array<{ name: string }>;
    const existingCols = new Set(cols.map((c) => c.name));
    if (!existingCols.has('azit_gold')) {
        db.exec('ALTER TABLE azit_profiles ADD COLUMN azit_gold INTEGER NOT NULL DEFAULT 0;');
    }
    if (!existingCols.has('phase0_gold_migrated')) {
        db.exec('ALTER TABLE azit_profiles ADD COLUMN phase0_gold_migrated INTEGER NOT NULL DEFAULT 0;');
    }
}

interface CandidateRow {
    user_id: number;
    points: number;
    pending_amount: number;
    existing_azit_gold: number;
    phase0_gold_migrated: number;
}

function main() {
    const { apply, dbArg } = parseArgs(process.argv.slice(2));
    const dbPath = resolveDbPath(dbArg);

    if (!fs.existsSync(dbPath)) {
        console.error(`[Phase0 Migration] DB file not found: ${dbPath}`);
        process.exit(1);
    }

    const db = new Database(dbPath, { readonly: !apply });
    try {
        console.log(`[Phase0 Migration] Mode: ${apply ? 'APPLY' : 'DRY-RUN'}`);
        console.log(`[Phase0 Migration] Target DB: ${dbPath}`);

        if (!apply) {
            const hasUserPoints = db
                .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='user_points'")
                .get();
            if (!hasUserPoints) {
                console.log('[Phase0 Migration] user_points table does not exist. Nothing to migrate.');
                return;
            }
            const hasAzitProfiles = db
                .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='azit_profiles'")
                .get();
            const azitCols = hasAzitProfiles
                ? new Set(
                      (db.prepare('PRAGMA table_info(azit_profiles)').all() as Array<{ name: string }>).map(
                          (c) => c.name
                      )
                  )
                : new Set<string>();

            const sql =
                hasAzitProfiles && azitCols.has('phase0_gold_migrated') && azitCols.has('azit_gold')
                    ? `SELECT up.user_id,
                              COALESCE(up.points, 0) AS points,
                              COALESCE(up.pending_amount, 0) AS pending_amount,
                              COALESCE(ap.azit_gold, 0) AS existing_azit_gold,
                              COALESCE(ap.phase0_gold_migrated, 0) AS phase0_gold_migrated
                       FROM user_points up
                       LEFT JOIN azit_profiles ap ON up.user_id = ap.user_id
                       WHERE (COALESCE(up.points, 0) > 0 OR COALESCE(up.pending_amount, 0) > 0)
                         AND COALESCE(ap.phase0_gold_migrated, 0) = 0
                       ORDER BY up.user_id ASC`
                    : `SELECT up.user_id,
                              COALESCE(up.points, 0) AS points,
                              COALESCE(up.pending_amount, 0) AS pending_amount,
                              0 AS existing_azit_gold,
                              0 AS phase0_gold_migrated
                       FROM user_points up
                       WHERE COALESCE(up.points, 0) > 0 OR COALESCE(up.pending_amount, 0) > 0
                       ORDER BY up.user_id ASC`;

            const candidates = db.prepare(sql).all() as CandidateRow[];
            const totalPoints = candidates.reduce((acc, r) => acc + Math.max(0, Number(r.points || 0)), 0);
            const totalPending = candidates.reduce(
                (acc, r) => acc + Math.max(0, Number(r.pending_amount || 0)),
                0
            );
            const sumAllPoints = (
                db.prepare('SELECT COALESCE(SUM(points), 0) AS total FROM user_points').get() as { total: number }
            ).total;

            console.log(`[Phase0 Migration] Candidate users: ${candidates.length}`);
            console.log(`[Phase0 Migration] Total user_points.points to migrate -> azit_gold: ${totalPoints}`);
            console.log(`[Phase0 Migration] Total pending_amount to reset: ${totalPending}`);
            console.log(`[Phase0 Migration] Current SUM(user_points.points): ${sumAllPoints}`);
            if (candidates.length > 0) {
                console.log('[Phase0 Migration] Sample (up to 10):');
                for (const row of candidates.slice(0, 10)) {
                    console.log(
                        `  - user_id=${row.user_id}: points=${row.points}, pending=${row.pending_amount}, existing_ag=${row.existing_azit_gold}`
                    );
                }
            }
            return;
        }

        ensureSchema(db);

        const findCandidates = db.prepare(`
            SELECT up.user_id,
                   COALESCE(up.points, 0) AS points,
                   COALESCE(up.pending_amount, 0) AS pending_amount,
                   COALESCE(ap.azit_gold, 0) AS existing_azit_gold,
                   COALESCE(ap.phase0_gold_migrated, 0) AS phase0_gold_migrated
            FROM user_points up
            LEFT JOIN azit_profiles ap ON up.user_id = ap.user_id
            WHERE (COALESCE(up.points, 0) > 0 OR COALESCE(up.pending_amount, 0) > 0)
              AND COALESCE(ap.phase0_gold_migrated, 0) = 0
            ORDER BY up.user_id ASC
        `);

        const upsertAzitGold = db.prepare(`
            INSERT INTO azit_profiles (user_id, azit_level, azit_xp, azit_gold, phase0_gold_migrated, updated_at)
            VALUES (?, 1, 0, ?, 1, CURRENT_TIMESTAMP)
            ON CONFLICT (user_id) DO UPDATE SET
                azit_gold = azit_profiles.azit_gold + excluded.azit_gold,
                phase0_gold_migrated = 1,
                updated_at = CURRENT_TIMESTAMP
        `);

        const selectAzitGold = db.prepare('SELECT azit_gold FROM azit_profiles WHERE user_id = ?');

        const insertAzitLedger = db.prepare(`
            INSERT INTO azit_point_ledger (user_id, delta_points, balance_after, tx_type, ref_id, description)
            VALUES (?, ?, ?, 'phase0_migration', 'phase0_clean_start', ?)
        `);

        const insertUserPointLog = db.prepare(`
            INSERT INTO user_point_logs (user_id, title, points, is_plus)
            VALUES (?, 'Phase 0 아지트 골드(AG) 이관', ?, 0)
        `);

        const resetUserPoints = db.prepare(`
            UPDATE user_points
            SET points = 0,
                pending_amount = 0,
                updated_at = CURRENT_TIMESTAMP
            WHERE user_id = ?
        `);

        let migratedUsers = 0;
        let migratedPoints = 0;

        db.exec('BEGIN IMMEDIATE');
        try {
            const candidates = findCandidates.all() as CandidateRow[];
            for (const row of candidates) {
                const movePoints = Math.max(0, Math.floor(Number(row.points || 0)));
                upsertAzitGold.run(row.user_id, movePoints);

                if (movePoints > 0) {
                    const afterRow = selectAzitGold.get(row.user_id) as { azit_gold: number } | undefined;
                    const balanceAfter = Number(afterRow?.azit_gold ?? movePoints);
                    insertAzitLedger.run(
                        row.user_id,
                        movePoints,
                        balanceAfter,
                        `Phase 0 화폐 이원화 이관 (+${movePoints.toLocaleString()} AG)`
                    );
                    insertUserPointLog.run(row.user_id, movePoints);
                }

                resetUserPoints.run(row.user_id);
                migratedUsers += 1;
                migratedPoints += movePoints;
            }
            db.exec('COMMIT');
        } catch (err) {
            db.exec('ROLLBACK');
            throw err;
        }

        const remainingVpSum = (
            db.prepare('SELECT COALESCE(SUM(points), 0) AS total FROM user_points').get() as { total: number }
        ).total;

        console.log(`[Phase0 Migration] Migrated users: ${migratedUsers}`);
        console.log(`[Phase0 Migration] Migrated points -> azit_gold: ${migratedPoints}`);
        console.log(`[Phase0 Migration] Post-migration SUM(user_points.points): ${remainingVpSum}`);
    } finally {
        db.close();
    }
}

main();
