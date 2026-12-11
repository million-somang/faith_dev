import { pool } from '@faithportal/database';
import type { ShuttleGameState, ShuttleLevel } from '../../../app-shuttle/src/engine/types.js';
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

export interface ShuttleSaveInput {
    mode: unknown;
    stageNumber: unknown;
    challengeDate?: unknown;
    levelSeed: unknown;
    level: unknown;
    gameState: unknown;
    elapsedMs: unknown;
}

export interface ShuttleSavedProgress {
    mode: ShuttleMode;
    stageNumber: number;
    highestStage: number;
    challengeDate: string | null;
    levelSeed: string;
    level: ShuttleLevel;
    gameState: ShuttleGameState;
    elapsedMs: number;
    updatedAt: string;
}

export interface ShuttleSaveGetResult {
    hasActiveSave: boolean;
    highestStage: number;
    save: ShuttleSavedProgress | null;
}

export interface ShuttleSaveWriteResult {
    savedAt: string;
    highestStage: number;
    save: ShuttleSavedProgress;
}

export interface ShuttleSaveClearResult {
    cleared: boolean;
    highestStage: number;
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

interface UserSaveRow {
    user_id: number;
    mode: string;
    stage_number: number;
    highest_stage: number;
    challenge_date: string | null;
    level_seed: string;
    level_json: string;
    state_json: string;
    elapsed_ms: number;
    is_active: number;
    updated_at: string;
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

        await pool.query(`
            CREATE TABLE IF NOT EXISTS shuttle_user_saves (
                user_id INTEGER PRIMARY KEY,
                mode TEXT NOT NULL DEFAULT 'infinite',
                stage_number INTEGER NOT NULL DEFAULT 1,
                highest_stage INTEGER NOT NULL DEFAULT 1,
                challenge_date TEXT,
                level_seed TEXT NOT NULL,
                level_json TEXT NOT NULL,
                state_json TEXT NOT NULL,
                elapsed_ms INTEGER NOT NULL DEFAULT 0,
                is_active INTEGER NOT NULL DEFAULT 1,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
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

const VALID_STATUSES: readonly ShuttleGameState['status'][] = ['playing', 'won', 'failed'];
const MAX_SAVE_JSON_BYTES = 131_072;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateLevelPayload(raw: unknown): ShuttleLevel {
    if (!isPlainRecord(raw)) {
        throw new ShuttleValidationError(400, '유효한 퍼즐(level) 객체가 필요합니다.');
    }
    const rows = parseStrictInt(raw.rows, 3, 16, 'level.rows');
    const cols = parseStrictInt(raw.cols, 3, 16, 'level.cols');
    if (typeof raw.id !== 'string' || raw.id.length === 0 || raw.id.length > 120) {
        throw new ShuttleValidationError(400, '유효한 level.id가 필요합니다.');
    }
    if (typeof raw.seed !== 'string' || raw.seed.length === 0 || raw.seed.length > 120) {
        throw new ShuttleValidationError(400, '유효한 level.seed가 필요합니다.');
    }
    if (!Array.isArray(raw.grid) || raw.grid.length !== rows) {
        throw new ShuttleValidationError(400, 'level.grid 크기가 일치하지 않습니다.');
    }
    for (let r = 0; r < rows; r += 1) {
        if (!Array.isArray(raw.grid[r]) || raw.grid[r].length !== cols) {
            throw new ShuttleValidationError(400, 'level.grid 열 크기가 일치하지 않습니다.');
        }
    }
    if (!Array.isArray(raw.vehicles) || raw.vehicles.length > 64) {
        throw new ShuttleValidationError(400, 'level.vehicles 형식이 올바르지 않습니다.');
    }
    if (!Array.isArray(raw.queue) || raw.queue.length > 400) {
        throw new ShuttleValidationError(400, 'level.queue 형식이 올바르지 않습니다.');
    }
    return raw as unknown as ShuttleLevel;
}

function validateGameStatePayload(
    raw: unknown,
    expectedRows: number,
    expectedCols: number
): ShuttleGameState {
    if (!isPlainRecord(raw)) {
        throw new ShuttleValidationError(400, '유효한 게임 상태(gameState) 객체가 필요합니다.');
    }
    const rows = parseStrictInt(raw.rows, 3, 16, 'gameState.rows');
    const cols = parseStrictInt(raw.cols, 3, 16, 'gameState.cols');
    if (rows !== expectedRows || cols !== expectedCols) {
        throw new ShuttleValidationError(400, '퍼즐과 게임 상태의 보드 크기가 일치하지 않습니다.');
    }
    if (
        !Array.isArray(raw.vehiclesOnGrid) ||
        raw.vehiclesOnGrid.length > 64 ||
        !Array.isArray(raw.stationVehicles) ||
        raw.stationVehicles.length > 16 ||
        !Array.isArray(raw.queue) ||
        raw.queue.length > 400 ||
        !Array.isArray(raw.openGates) ||
        raw.openGates.length > 32
    ) {
        throw new ShuttleValidationError(400, 'gameState 배열 필드가 올바르지 않습니다.');
    }
    parseStrictInt(raw.movesCount, 0, 5000, 'gameState.movesCount');
    if (
        typeof raw.status !== 'string' ||
        !VALID_STATUSES.includes(raw.status as ShuttleGameState['status'])
    ) {
        throw new ShuttleValidationError(400, 'gameState.status 값이 올바르지 않습니다.');
    }
    return raw as unknown as ShuttleGameState;
}

export async function getSavedShuttleProgress(
    userId: number,
    nowMs: number = Date.now()
): Promise<ShuttleSaveGetResult> {
    await ensureShuttleTables();

    const res = await pool.query(
        `SELECT user_id, mode, stage_number, highest_stage, challenge_date,
                level_seed, level_json, state_json, elapsed_ms, is_active, updated_at
         FROM shuttle_user_saves
         WHERE user_id = $1`,
        [userId]
    );

    if (res.rows.length === 0) {
        return { hasActiveSave: false, highestStage: 1, save: null };
    }

    const row = res.rows[0] as UserSaveRow;
    const highestStage = Math.max(1, Number(row.highest_stage) || 1);
    if (Number(row.is_active) !== 1) {
        return { hasActiveSave: false, highestStage, save: null };
    }

    const modeValue: ShuttleMode = VALID_MODES.includes(row.mode as ShuttleMode)
        ? (row.mode as ShuttleMode)
        : 'infinite';

    const todayKst = getKstDateString(nowMs);
    if (modeValue === 'daily' && row.challenge_date !== todayKst) {
        return { hasActiveSave: false, highestStage, save: null };
    }

    try {
        const level = JSON.parse(row.level_json) as ShuttleLevel;
        const gameState = JSON.parse(row.state_json) as ShuttleGameState;
        if (
            !isPlainRecord(level) ||
            !Array.isArray(level.vehicles) ||
            !isPlainRecord(gameState) ||
            !Array.isArray(gameState.vehiclesOnGrid)
        ) {
            return { hasActiveSave: false, highestStage, save: null };
        }

        return {
            hasActiveSave: true,
            highestStage,
            save: {
                mode: modeValue,
                stageNumber: Math.max(1, Number(row.stage_number) || 1),
                highestStage,
                challengeDate: row.challenge_date ?? null,
                levelSeed: String(row.level_seed),
                level,
                gameState,
                elapsedMs: Math.max(0, Number(row.elapsed_ms) || 0),
                updatedAt: String(row.updated_at),
            },
        };
    } catch {
        return { hasActiveSave: false, highestStage, save: null };
    }
}

export async function saveShuttleProgress(
    userId: number,
    input: ShuttleSaveInput,
    nowMs: number = Date.now()
): Promise<ShuttleSaveWriteResult> {
    await ensureShuttleTables();

    if (typeof input.mode !== 'string' || !VALID_MODES.includes(input.mode as ShuttleMode)) {
        throw new ShuttleValidationError(400, "mode는 'infinite', 'daily', 'practice' 중 하나여야 합니다.");
    }
    const mode = input.mode as ShuttleMode;
    const stageNumber = parseStrictInt(input.stageNumber, 1, 9999, 'stageNumber');
    const elapsedMs = parseStrictInt(input.elapsedMs, 0, 86_400_000, 'elapsedMs');

    if (
        typeof input.levelSeed !== 'string' ||
        input.levelSeed.trim().length === 0 ||
        input.levelSeed.trim().length > 120
    ) {
        throw new ShuttleValidationError(400, 'levelSeed는 1~120자의 문자열이어야 합니다.');
    }
    const levelSeed = input.levelSeed.trim();

    let challengeDate: string | null = null;
    if (mode === 'daily') {
        if (typeof input.challengeDate !== 'string' || !DATE_REGEX.test(input.challengeDate)) {
            throw new ShuttleValidationError(400, 'daily 모드에서는 YYYY-MM-DD 형식의 challengeDate가 필요합니다.');
        }
        challengeDate = input.challengeDate;
    }

    const level = validateLevelPayload(input.level);
    const gameState = validateGameStatePayload(input.gameState, level.rows, level.cols);

    const levelJson = JSON.stringify(level);
    const stateJson = JSON.stringify(gameState);
    if (levelJson.length + stateJson.length > MAX_SAVE_JSON_BYTES) {
        throw new ShuttleValidationError(400, '저장 데이터 크기가 허용 한도를 초과했습니다.');
    }

    const savedAt = new Date(nowMs).toISOString();
    const candidateHighest = mode === 'daily' ? 1 : stageNumber;

    const effectiveHighest = await runSerializedTransaction(async () => {
        await PointLedgerService.assertActiveUser(userId);

        const existingRes = await pool.query(
            'SELECT highest_stage FROM shuttle_user_saves WHERE user_id = $1',
            [userId]
        );
        const prevHighest =
            existingRes.rows.length > 0
                ? Math.max(1, Number((existingRes.rows[0] as { highest_stage?: number }).highest_stage) || 1)
                : 1;
        const nextHighest = Math.max(1, prevHighest, candidateHighest);

        await pool.query(
            `INSERT INTO shuttle_user_saves (
                user_id, mode, stage_number, highest_stage, challenge_date,
                level_seed, level_json, state_json, elapsed_ms, is_active, updated_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 1, $10)
            ON CONFLICT (user_id) DO UPDATE SET
                mode = excluded.mode,
                stage_number = excluded.stage_number,
                highest_stage = excluded.highest_stage,
                challenge_date = excluded.challenge_date,
                level_seed = excluded.level_seed,
                level_json = excluded.level_json,
                state_json = excluded.state_json,
                elapsed_ms = excluded.elapsed_ms,
                is_active = 1,
                updated_at = excluded.updated_at`,
            [
                userId,
                mode,
                stageNumber,
                nextHighest,
                challengeDate,
                levelSeed,
                levelJson,
                stateJson,
                elapsedMs,
                savedAt,
            ]
        );

        return nextHighest;
    });

    return {
        savedAt,
        highestStage: effectiveHighest,
        save: {
            mode,
            stageNumber,
            highestStage: effectiveHighest,
            challengeDate,
            levelSeed,
            level,
            gameState,
            elapsedMs,
            updatedAt: savedAt,
        },
    };
}

export async function clearSavedShuttleProgress(
    userId: number,
    nowMs: number = Date.now()
): Promise<ShuttleSaveClearResult> {
    await ensureShuttleTables();
    const updatedAt = new Date(nowMs).toISOString();

    const highestStage = await runSerializedTransaction(async () => {
        await PointLedgerService.assertActiveUser(userId);

        await pool.query(
            `UPDATE shuttle_user_saves
             SET is_active = 0, updated_at = $1
             WHERE user_id = $2`,
            [updatedAt, userId]
        );

        const existingRes = await pool.query(
            'SELECT highest_stage FROM shuttle_user_saves WHERE user_id = $1',
            [userId]
        );
        return existingRes.rows.length > 0
            ? Math.max(1, Number((existingRes.rows[0] as { highest_stage?: number }).highest_stage) || 1)
            : 1;
    });

    return { cleared: true, highestStage };
}
