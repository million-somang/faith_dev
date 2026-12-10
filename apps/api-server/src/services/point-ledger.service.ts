import { AsyncLocalStorage } from 'node:async_hooks';
import { pool } from '@faithportal/database';

interface SqliteQueueContext {
    inQueue: boolean;
    inTx: boolean;
}

let sqliteTxQueue: Promise<void> = Promise.resolve();
const sqliteQueueStorage = new AsyncLocalStorage<SqliteQueueContext>();

/**
 * Serializes SQLite write/read operations within this Node process to prevent
 * concurrent transaction collisions on a single better-sqlite3 connection.
 */
export async function runSerializedDbOp<T>(fn: () => Promise<T>): Promise<T> {
    const store = sqliteQueueStorage.getStore();
    if (store?.inQueue) {
        return fn();
    }

    const previous = sqliteTxQueue;
    let release!: () => void;
    sqliteTxQueue = new Promise<void>((resolve) => {
        release = resolve;
    });

    await previous;
    try {
        return await sqliteQueueStorage.run({ inQueue: true, inTx: false }, fn);
    } finally {
        release();
    }
}

/**
 * Runs `fn` inside a serialized SQLite `BEGIN IMMEDIATE ... COMMIT` transaction.
 * Re-entrant when already inside an active transaction context.
 */
export async function runSerializedTransaction<T>(fn: () => Promise<T>): Promise<T> {
    const store = sqliteQueueStorage.getStore();
    if (store?.inTx) {
        return fn();
    }

    return runSerializedDbOp(async () => {
        await pool.query('BEGIN IMMEDIATE');
        try {
            const result = await sqliteQueueStorage.run({ inQueue: true, inTx: true }, fn);
            await pool.query('COMMIT');
            return result;
        } catch (err) {
            try {
                await pool.query('ROLLBACK');
            } catch (rollbackErr) {
                console.error('[PointLedgerService] SQLite ROLLBACK failed:', rollbackErr);
            }
            throw err;
        }
    });
}

export class PointLedgerError extends Error {
    public readonly statusCode: number;

    constructor(statusCode = 400, message = '포인트 처리 중 오류가 발생했습니다.') {
        super(message);
        this.name = 'PointLedgerError';
        this.statusCode = statusCode;
    }
}

export interface PointBalanceResult {
    points: number;
    pendingAmount: number;
    attendancePoints: number;
    activityPoints: number;
    isFrozen: boolean;
    status: string;
}

export interface ApplyPointDeltaParams {
    userId: number;
    delta: number;
    title: string;
    kind?: 'activity' | 'attendance' | 'adjustment';
    allowZero?: boolean;
}

export interface ApplyPointDeltaResult {
    balanceAfter: number;
    delta: number;
}

export class PointLedgerService {
    static async assertActiveUser(userId: number): Promise<void> {
        const res = await pool.query('SELECT status FROM users WHERE id = $1', [userId]);
        const status = res.rows[0]?.status;
        if (!status || status !== 'active') {
            throw new PointLedgerError(403, '비활성화되었거나 정지된 계정입니다.');
        }
    }

    static async getBalance(userId: number): Promise<PointBalanceResult> {
        const userRes = await pool.query('SELECT status FROM users WHERE id = $1', [userId]);
        const status = String(userRes.rows[0]?.status || 'missing');

        if (status !== 'active') {
            const frozenRes = await pool.query(
                `SELECT points, pending_amount, attendance_points, activity_points
                 FROM user_points
                 WHERE user_id = $1`,
                [userId]
            );
            const row = frozenRes.rows[0];
            return {
                points: 0,
                pendingAmount: 0,
                attendancePoints: Number(row?.attendance_points || 0),
                activityPoints: Number(row?.activity_points || 0),
                isFrozen: true,
                status,
            };
        }

        let res = await pool.query(
            `SELECT points, pending_amount, attendance_points, activity_points
             FROM user_points
             WHERE user_id = $1`,
            [userId]
        );

        if (res.rows.length === 0) {
            await pool.query(
                `INSERT INTO user_points (user_id, points, pending_amount, attendance_points, activity_points)
                 VALUES ($1, 0, 0, 0, 0)
                 ON CONFLICT (user_id) DO NOTHING`,
                [userId]
            );
            res = await pool.query(
                `SELECT points, pending_amount, attendance_points, activity_points
                 FROM user_points
                 WHERE user_id = $1`,
                [userId]
            );
        }

        const data = res.rows[0] || {
            points: 0,
            pending_amount: 0,
            attendance_points: 0,
            activity_points: 0,
        };

        return {
            points: Number(data.points || 0),
            pendingAmount: Number(data.pending_amount || 0),
            attendancePoints: Number(data.attendance_points || 0),
            activityPoints: Number(data.activity_points || 0),
            isFrozen: false,
            status: 'active',
        };
    }

    static async applyDeltaInTx(params: ApplyPointDeltaParams): Promise<ApplyPointDeltaResult> {
        const { userId, title, kind = 'activity', allowZero = false } = params;
        const normalizedDelta = Number.isFinite(params.delta)
            ? (params.delta < 0 ? -Math.floor(Math.abs(params.delta)) : Math.floor(params.delta))
            : 0;

        await this.assertActiveUser(userId);

        await pool.query(
            `INSERT INTO user_points (user_id, points, pending_amount, attendance_points, activity_points)
             VALUES ($1, 0, 0, 0, 0)
             ON CONFLICT (user_id) DO NOTHING`,
            [userId]
        );

        if (normalizedDelta === 0) {
            const balRes = await pool.query('SELECT points FROM user_points WHERE user_id = $1', [userId]);
            const currentBalance = Number(balRes.rows[0]?.points || 0);
            if (allowZero) {
                await pool.query(
                    `INSERT INTO user_point_logs (user_id, title, points, is_plus)
                     VALUES ($1, $2, 0, 1)`,
                    [userId, title]
                );
            }
            return { balanceAfter: currentBalance, delta: 0 };
        }

        if (normalizedDelta < 0) {
            const cost = Math.abs(normalizedDelta);
            const updateRes = await pool.query(
                `UPDATE user_points
                 SET points = points - $1,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE user_id = $2 AND points >= $3`,
                [cost, userId, cost]
            );
            if (updateRes.rowCount === 0) {
                throw new PointLedgerError(409, '베라포인트가 부족합니다.');
            }
        } else {
            const gain = normalizedDelta;
            const attendanceInc = kind === 'attendance' ? gain : 0;
            const activityInc = kind === 'activity' ? gain : 0;
            await pool.query(
                `UPDATE user_points
                 SET points = points + $1,
                     attendance_points = attendance_points + $2,
                     activity_points = activity_points + $3,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE user_id = $4`,
                [gain, attendanceInc, activityInc, userId]
            );
        }

        await pool.query(
            `INSERT INTO user_point_logs (user_id, title, points, is_plus)
             VALUES ($1, $2, $3, $4)`,
            [userId, title, Math.abs(normalizedDelta), normalizedDelta >= 0 ? 1 : 0]
        );

        const afterRes = await pool.query('SELECT points FROM user_points WHERE user_id = $1', [userId]);
        return {
            balanceAfter: Number(afterRes.rows[0]?.points || 0),
            delta: normalizedDelta,
        };
    }

    static async applyDelta(params: ApplyPointDeltaParams): Promise<ApplyPointDeltaResult> {
        return runSerializedTransaction(() => this.applyDeltaInTx(params));
    }
}
