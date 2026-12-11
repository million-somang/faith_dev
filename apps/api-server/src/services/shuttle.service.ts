import { pool } from '@faithportal/database';
import type { ShuttleLevel } from '../../../app-shuttle/src/engine/types.js';
import {
    PointLedgerService,
    runSerializedTransaction,
} from './point-ledger.service.js';
import {
    buildDailyPuzzle,
    getKstDateString,
    getNextKstMidnightIso,
} from './shuttlePuzzle.service.js';

export type ShuttleMode = 'infinite' | 'daily' | 'practice';
export type ShuttleLeaderboardMode = 'daily' | 'infinite' | 'all';

export class ShuttleValidationError extends Error {
    public readonly statusCode: number;

    constructor(statusCode = 400, message = '잘못된 요청입니다.') {
        super(message);
        this.name = 'ShuttleValidationError';
        this.statusCode = statusCode;
    }
}

export interface ShuttleRecordInput {
    mode: unknown;
    stageNumber: unknown;
    challengeDate?: unknown;
    remainingHalfSlots: unknown;
    clearTimeMs: unknown;
    movesCount: unknown;
}

export interface ShuttleClearRecord {
    id: number;
    userId: number;
    mode: ShuttleMode;
    stageNumber: number;
    challengeDate: string | null;
    remainingHalfSlots: number;
    remainingSlots: number;
    clearTimeMs: number;
    movesCount: number;
    efficiencyScore: number;
    created_at: string;
}

export interface ShuttleLeaderboardEntry {
    rank: number;
    email: string;
    remainingHalfSlots: number;
    remainingSlots: number;
    clearTimeMs: number;
    movesCount: number;
    efficiencyScore: number;
    mode: ShuttleMode;
    challengeDate: string | null;
    created_at: string;
}

export interface ShuttleDailyChallengeData {
    challengeDate: string;
    nextResetAtKst: string;
    seed: string;
    puzzle: ShuttleLevel;
    userBestRecord: ShuttleClearRecord | null;
}

export interface ShuttleRecordSaveResult {
    record: ShuttleClearRecord;
    efficiencyScore: number;
}

export interface ShuttleLeaderboardData {
    mode: ShuttleLeaderboardMode;
    challengeDate: string | null;
    leaderboard: ShuttleLeaderboardEntry[];
}

export interface ShuttleMyRecordsData {
    isMember: boolean;
    dailyClearedToday: boolean;
    records: ShuttleClearRecord[];
}

interface DailyChallengeRow {
    challenge_date: string;
    seed: string;
    puzzle_json: string;
}

interface ClearRecordRow {
    id: number;
    user_id: number;
    mode: string;
    stage_number: number;
    challenge_date: string | null;
    remaining_half_slots: number;
    clear_time_ms: number;
    moves_count: number;
    efficiency_score: number;
    created_at: string;
}

interface LeaderboardJoinedRow extends ClearRecordRow {
    email: string;
}

const VALID_MODES: readonly ShuttleMode[] = ['infinite', 'daily', 'practice'];
const VALID_LEADERBOARD_MODES: readonly ShuttleLeaderboardMode[] = ['daily', 'infinite', 'all'];
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

let tablesInitialized = false;
let initPromise: Promise<void> | null = null;

export async function ensureShuttleTables(): Promise<void> {
    if (tablesInitialized) return;
    if (initPromise) return initPromise;

    initPromise = (async () => {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS shuttle_daily_challenges (
                challenge_date TEXT PRIMARY KEY,
                seed TEXT NOT NULL,
                puzzle_json TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS shuttle_clear_records (
                id SERIAL PRIMARY KEY,
                user_id INTEGER NOT NULL,
                mode TEXT NOT NULL,
                stage_number INTEGER NOT NULL DEFAULT 1,
                challenge_date TEXT,
                remaining_half_slots INTEGER NOT NULL,
                clear_time_ms INTEGER NOT NULL,
                moves_count INTEGER NOT NULL DEFAULT 0,
                efficiency_score INTEGER NOT NULL DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        await pool.query(`
            CREATE INDEX IF NOT EXISTS idx_shuttle_records_ranking
                ON shuttle_clear_records(mode, challenge_date, remaining_half_slots DESC, clear_time_ms ASC)
        `);

        await pool.query(`
            CREATE INDEX IF NOT EXISTS idx_shuttle_records_user
                ON shuttle_clear_records(user_id, created_at DESC)
        `);

        tablesInitialized = true;
    })().catch((err) => {
        initPromise = null;
        throw err;
    });

    return initPromise;
}

function mapClearRecordRow(row: ClearRecordRow): ShuttleClearRecord {
    const halfSlots = Number(row.remaining_half_slots) || 0;
    const modeValue = VALID_MODES.includes(row.mode as ShuttleMode)
        ? (row.mode as ShuttleMode)
        : 'practice';

    return {
        id: Number(row.id),
        userId: Number(row.user_id),
        mode: modeValue,
        stageNumber: Number(row.stage_number) || 1,
        challengeDate: row.challenge_date ?? null,
        remainingHalfSlots: halfSlots,
        remainingSlots: halfSlots / 2,
        clearTimeMs: Number(row.clear_time_ms) || 0,
        movesCount: Number(row.moves_count) || 0,
        efficiencyScore: Number(row.efficiency_score) || 0,
        created_at: String(row.created_at),
    };
}

function parseStrictInt(value: unknown, min: number, max: number, fieldName: string): number {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
        throw new ShuttleValidationError(
            400,
            `${fieldName} 값은 ${min} 이상 ${max} 이하의 정수여야 합니다.`
        );
    }
    return value;
}

async function getOrCreateDailyChallengeRow(challengeDate: string): Promise<DailyChallengeRow> {
    const existing = await pool.query(
        'SELECT challenge_date, seed, puzzle_json FROM shuttle_daily_challenges WHERE challenge_date = $1',
        [challengeDate]
    );
    if (existing.rows.length > 0) {
        return existing.rows[0] as DailyChallengeRow;
    }

    const { seed, puzzle } = buildDailyPuzzle(challengeDate);
    await pool.query(
        `INSERT INTO shuttle_daily_challenges (challenge_date, seed, puzzle_json)
         VALUES ($1, $2, $3)
         ON CONFLICT (challenge_date) DO NOTHING`,
        [challengeDate, seed, JSON.stringify(puzzle)]
    );

    const persisted = await pool.query(
        'SELECT challenge_date, seed, puzzle_json FROM shuttle_daily_challenges WHERE challenge_date = $1',
        [challengeDate]
    );
    if (persisted.rows.length === 0) {
        throw new Error(`Failed to persist daily challenge for ${challengeDate}`);
    }
    return persisted.rows[0] as DailyChallengeRow;
}

export async function getDailyChallenge(
    userId?: number,
    nowMs: number = Date.now()
): Promise<ShuttleDailyChallengeData> {
    await ensureShuttleTables();

    const challengeDate = getKstDateString(nowMs);
    const nextResetAtKst = getNextKstMidnightIso(nowMs);
    const row = await getOrCreateDailyChallengeRow(challengeDate);
    const puzzle = JSON.parse(row.puzzle_json) as ShuttleLevel;

    let userBestRecord: ShuttleClearRecord | null = null;
    if (typeof userId === 'number' && Number.isInteger(userId) && userId > 0) {
        const bestRes = await pool.query(
            `SELECT id, user_id, mode, stage_number, challenge_date, remaining_half_slots,
                    clear_time_ms, moves_count, efficiency_score, created_at
             FROM shuttle_clear_records
             WHERE user_id = $1 AND mode = 'daily' AND challenge_date = $2
             ORDER BY remaining_half_slots DESC, clear_time_ms ASC, moves_count ASC, id ASC
             LIMIT 1`,
            [userId, challengeDate]
        );
        if (bestRes.rows.length > 0) {
            userBestRecord = mapClearRecordRow(bestRes.rows[0] as ClearRecordRow);
        }
    }

    return {
        challengeDate: row.challenge_date,
        nextResetAtKst,
        seed: row.seed,
        puzzle,
        userBestRecord,
    };
}

export async function recordShuttleClear(
    userId: number,
    input: ShuttleRecordInput,
    nowMs: number = Date.now()
): Promise<ShuttleRecordSaveResult> {
    await ensureShuttleTables();

    if (typeof input.mode !== 'string' || !VALID_MODES.includes(input.mode as ShuttleMode)) {
        throw new ShuttleValidationError(400, "mode는 'infinite', 'daily', 'practice' 중 하나여야 합니다.");
    }
    const mode = input.mode as ShuttleMode;

    const remainingHalfSlots = parseStrictInt(input.remainingHalfSlots, 0, 8, 'remainingHalfSlots');
    const clearTimeMs = parseStrictInt(input.clearTimeMs, 100, 3_600_000, 'clearTimeMs');
    const movesCount = parseStrictInt(input.movesCount, 1, 500, 'movesCount');
    const stageNumber = parseStrictInt(input.stageNumber, 1, 9999, 'stageNumber');

    let effectiveChallengeDate: string | null = null;
    if (mode === 'daily') {
        if (typeof input.challengeDate !== 'string' || !DATE_REGEX.test(input.challengeDate)) {
            throw new ShuttleValidationError(400, 'daily 모드에서는 YYYY-MM-DD 형식의 challengeDate가 필요합니다.');
        }
        const candidateDate = input.challengeDate;
        const todayKst = getKstDateString(nowMs);
        const yesterdayKst = getKstDateString(nowMs - DAY_MS);

        if (candidateDate > todayKst) {
            throw new ShuttleValidationError(400, '미래 날짜의 일일 챌린지는 기록할 수 없습니다.');
        }

        if (candidateDate === todayKst) {
            await getOrCreateDailyChallengeRow(todayKst);
            effectiveChallengeDate = todayKst;
        } else if (candidateDate === yesterdayKst) {
            const yesterdayRow = await pool.query(
                'SELECT challenge_date FROM shuttle_daily_challenges WHERE challenge_date = $1',
                [yesterdayKst]
            );
            if (yesterdayRow.rows.length === 0) {
                throw new ShuttleValidationError(
                    400,
                    '어제 날짜의 일일 챌린지 기록이 존재하지 않아 제출할 수 없습니다.'
                );
            }
            effectiveChallengeDate = yesterdayKst;
        } else {
            throw new ShuttleValidationError(400, '제출 가능 기한이 지난 일일 챌린지 날짜입니다.');
        }
    }

    const efficiencyScore =
        remainingHalfSlots * 1000 + Math.max(0, 600 - Math.floor(clearTimeMs / 1000));

    const savedRecord = await runSerializedTransaction(async () => {
        await PointLedgerService.assertActiveUser(userId);

        const insertRes = await pool.query(
            `INSERT INTO shuttle_clear_records (
                user_id, mode, stage_number, challenge_date,
                remaining_half_slots, clear_time_ms, moves_count, efficiency_score
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [
                userId,
                mode,
                stageNumber,
                effectiveChallengeDate,
                remainingHalfSlots,
                clearTimeMs,
                movesCount,
                efficiencyScore,
            ]
        );

        let insertedRow: ClearRecordRow | null = null;
        if (insertRes.lastInsertRowid !== undefined) {
            const rowRes = await pool.query(
                `SELECT id, user_id, mode, stage_number, challenge_date, remaining_half_slots,
                        clear_time_ms, moves_count, efficiency_score, created_at
                 FROM shuttle_clear_records
                 WHERE id = $1`,
                [Number(insertRes.lastInsertRowid)]
            );
            if (rowRes.rows.length > 0) {
                insertedRow = rowRes.rows[0] as ClearRecordRow;
            }
        }

        if (!insertedRow) {
            const fallbackRes = await pool.query(
                `SELECT id, user_id, mode, stage_number, challenge_date, remaining_half_slots,
                        clear_time_ms, moves_count, efficiency_score, created_at
                 FROM shuttle_clear_records
                 WHERE user_id = $1
                 ORDER BY id DESC
                 LIMIT 1`,
                [userId]
            );
            insertedRow = fallbackRes.rows[0] as ClearRecordRow;
        }

        // Phase 0 VP freeze: earnedPoints = 0
        await pool.query(
            `INSERT INTO game_scores (game_id, user_id, score, metadata)
             VALUES ('shuttle', $1, $2, $3)`,
            [
                userId,
                efficiencyScore,
                JSON.stringify({
                    mode,
                    stageNumber,
                    challengeDate: effectiveChallengeDate,
                    remainingHalfSlots,
                    remainingSlots: remainingHalfSlots / 2,
                    clearTimeMs,
                    movesCount,
                    efficiencyScore,
                    earnedPoints: 0,
                }),
            ]
        );

        return mapClearRecordRow(insertedRow);
    });

    return {
        record: savedRecord,
        efficiencyScore,
    };
}

export async function getShuttleLeaderboard(params: {
    mode?: string;
    date?: string;
    limit?: number;
    nowMs?: number;
}): Promise<ShuttleLeaderboardData> {
    await ensureShuttleTables();

    const rawMode = params.mode ?? 'daily';
    if (!VALID_LEADERBOARD_MODES.includes(rawMode as ShuttleLeaderboardMode)) {
        throw new ShuttleValidationError(400, "mode는 'daily', 'infinite', 'all' 중 하나여야 합니다.");
    }
    const mode = rawMode as ShuttleLeaderboardMode;
    const nowMs = params.nowMs ?? Date.now();

    const parsedLimit =
        typeof params.limit === 'number' && Number.isFinite(params.limit)
            ? Math.floor(params.limit)
            : 20;
    const limit = Math.min(Math.max(parsedLimit, 1), 50);

    let challengeDate: string | null = null;
    if (mode === 'daily') {
        if (params.date !== undefined && params.date !== '') {
            if (!DATE_REGEX.test(params.date)) {
                throw new ShuttleValidationError(400, 'date는 YYYY-MM-DD 형식이어야 합니다.');
            }
            challengeDate = params.date;
        } else {
            challengeDate = getKstDateString(nowMs);
        }
    }

    let sql = `
        SELECT
            r.id,
            r.user_id,
            r.mode,
            r.stage_number,
            r.challenge_date,
            r.remaining_half_slots,
            r.clear_time_ms,
            r.moves_count,
            r.efficiency_score,
            r.created_at,
            u.email
        FROM shuttle_clear_records r
        JOIN users u ON r.user_id = u.id
    `;
    const queryParams: Array<string | number> = [];

    if (mode === 'daily' && challengeDate !== null) {
        sql += ' WHERE r.mode = $1 AND r.challenge_date = $2';
        queryParams.push('daily', challengeDate);
    } else if (mode === 'infinite') {
        sql += ' WHERE r.mode = $1';
        queryParams.push('infinite');
    }

    sql += ' ORDER BY r.remaining_half_slots DESC, r.clear_time_ms ASC, r.moves_count ASC, r.id ASC';

    const result = await pool.query(sql, queryParams);
    const rows = result.rows as LeaderboardJoinedRow[];

    const seenUsers = new Set<number>();
    const leaderboard: ShuttleLeaderboardEntry[] = [];

    for (const row of rows) {
        const uid = Number(row.user_id);
        if (seenUsers.has(uid)) {
            continue;
        }
        seenUsers.add(uid);

        const halfSlots = Number(row.remaining_half_slots) || 0;
        const entryMode = VALID_MODES.includes(row.mode as ShuttleMode)
            ? (row.mode as ShuttleMode)
            : 'daily';

        leaderboard.push({
            rank: leaderboard.length + 1,
            email: String(row.email),
            remainingHalfSlots: halfSlots,
            remainingSlots: halfSlots / 2,
            clearTimeMs: Number(row.clear_time_ms) || 0,
            movesCount: Number(row.moves_count) || 0,
            efficiencyScore: Number(row.efficiency_score) || 0,
            mode: entryMode,
            challengeDate: row.challenge_date ?? null,
            created_at: String(row.created_at),
        });

        if (leaderboard.length >= limit) {
            break;
        }
    }

    return {
        mode,
        challengeDate,
        leaderboard,
    };
}

export async function getMyShuttleRecords(
    userId?: number,
    nowMs: number = Date.now()
): Promise<ShuttleMyRecordsData> {
    await ensureShuttleTables();

    if (typeof userId !== 'number' || !Number.isInteger(userId) || userId <= 0) {
        return {
            isMember: false,
            dailyClearedToday: false,
            records: [],
        };
    }

    const todayKst = getKstDateString(nowMs);

    const recordsRes = await pool.query(
        `SELECT id, user_id, mode, stage_number, challenge_date, remaining_half_slots,
                clear_time_ms, moves_count, efficiency_score, created_at
         FROM shuttle_clear_records
         WHERE user_id = $1
         ORDER BY created_at DESC, id DESC
         LIMIT 20`,
        [userId]
    );

    const dailyRes = await pool.query(
        `SELECT id
         FROM shuttle_clear_records
         WHERE user_id = $1 AND mode = 'daily' AND challenge_date = $2
         LIMIT 1`,
        [userId, todayKst]
    );

    const records = (recordsRes.rows as ClearRecordRow[]).map(mapClearRecordRow);

    return {
        isMember: true,
        dailyClearedToday: dailyRes.rows.length > 0,
        records,
    };
}
