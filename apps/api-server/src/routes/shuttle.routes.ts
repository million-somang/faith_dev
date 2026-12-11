import { Hono } from 'hono';
import { optionalAuth, requireAuth, type SessionUser } from '../middleware/auth.js';
import { PointLedgerError } from '../services/point-ledger.service.js';
import {
    ShuttleValidationError,
    clearSavedShuttleProgress,
    getDailyChallenge,
    getMyShuttleRecords,
    getSavedShuttleProgress,
    getShuttleLeaderboard,
    recordShuttleClear,
    saveShuttleProgress,
    type ShuttleRecordInput,
    type ShuttleSaveInput,
} from '../services/shuttle.service.js';

export const shuttleRoutes = new Hono<{ Variables: { user?: SessionUser | null } }>();

function handleShuttleError(
    c: { json: (data: unknown, status?: 400 | 401 | 403 | 404 | 409 | 500) => Response },
    error: unknown,
    fallbackMessage: string
): Response {
    if (error instanceof ShuttleValidationError) {
        return c.json({ success: false, message: error.message }, 400);
    }
    if (error instanceof PointLedgerError) {
        const status =
            error.statusCode === 401
                ? 401
                : error.statusCode === 403
                  ? 403
                  : error.statusCode === 404
                    ? 404
                    : error.statusCode === 409
                      ? 409
                      : 400;
        return c.json({ success: false, message: error.message }, status);
    }
    console.error('[Shuttle API Error]', error);
    return c.json({ success: false, message: fallbackMessage }, 500);
}

// 1. 일일 챌린지 ('오늘의 출근길') 퍼즐 조회
shuttleRoutes.get('/api/games/shuttle/daily', optionalAuth, async (c) => {
    const user = c.get('user');
    try {
        const data = await getDailyChallenge(user ? Number(user.id) : undefined);
        return c.json({
            success: true,
            challengeDate: data.challengeDate,
            nextResetAtKst: data.nextResetAtKst,
            seed: data.seed,
            puzzle: data.puzzle,
            userBestRecord: data.userBestRecord,
        });
    } catch (error) {
        return handleShuttleError(c, error, '일일 챌린지 퍼즐을 불러오는 중 오류가 발생했습니다.');
    }
});

// 2. 스테이지 / 일일 챌린지 클리어 기록 저장 (로그인 회원 전용)
shuttleRoutes.post('/api/games/shuttle/record', requireAuth, async (c) => {
    const user = c.get('user');
    if (!user) {
        return c.json({ success: false, message: 'Unauthorized' }, 401);
    }

    let rawBody: unknown;
    try {
        rawBody = await c.req.json();
    } catch {
        return c.json({ success: false, message: '유효한 JSON 요청 본문이 필요합니다.' }, 400);
    }

    if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
        return c.json({ success: false, message: '요청 본문 형식이 올바르지 않습니다.' }, 400);
    }

    const bodyRecord = rawBody as Record<string, unknown>;
    const input: ShuttleRecordInput = {
        mode: bodyRecord.mode,
        stageNumber: bodyRecord.stageNumber,
        challengeDate: bodyRecord.challengeDate,
        remainingHalfSlots: bodyRecord.remainingHalfSlots,
        clearTimeMs: bodyRecord.clearTimeMs,
        movesCount: bodyRecord.movesCount,
    };

    try {
        const result = await recordShuttleClear(Number(user.id), input);
        return c.json({
            success: true,
            record: result.record,
            efficiencyScore: result.efficiencyScore,
            earnedPoints: 0,
        });
    } catch (error) {
        return handleShuttleError(c, error, '클리어 기록 저장 중 오류가 발생했습니다.');
    }
});

// 3. 베라 셔틀 효율 랭킹 조회
shuttleRoutes.get('/api/games/shuttle/leaderboard', optionalAuth, async (c) => {
    const mode = c.req.query('mode');
    const date = c.req.query('date');
    const rawLimit = c.req.query('limit');
    const parsedLimit = rawLimit ? Number.parseInt(rawLimit, 10) : undefined;

    try {
        const data = await getShuttleLeaderboard({
            mode,
            date,
            limit: Number.isNaN(parsedLimit) ? undefined : parsedLimit,
        });
        return c.json({
            success: true,
            mode: data.mode,
            challengeDate: data.challengeDate,
            leaderboard: data.leaderboard,
        });
    } catch (error) {
        return handleShuttleError(c, error, '랭킹을 조회하는 중 오류가 발생했습니다.');
    }
});

// 4. 내 최근 클리어 기록 & 오늘의 챌린지 클리어 여부 조회
shuttleRoutes.get('/api/games/shuttle/my-records', optionalAuth, async (c) => {
    const user = c.get('user');
    try {
        const data = await getMyShuttleRecords(user ? Number(user.id) : undefined);
        return c.json({
            success: true,
            isMember: data.isMember,
            dailyClearedToday: data.dailyClearedToday,
            records: data.records,
        });
    } catch (error) {
        return handleShuttleError(c, error, '내 기록을 조회하는 중 오류가 발생했습니다.');
    }
});

// 5. 수동 저장된 진행 상태 조회 (로그인 회원 전용)
shuttleRoutes.get('/api/games/shuttle/save', requireAuth, async (c) => {
    const user = c.get('user');
    if (!user) {
        return c.json({ success: false, message: 'Unauthorized' }, 401);
    }

    try {
        const result = await getSavedShuttleProgress(Number(user.id));
        return c.json({
            success: true,
            hasActiveSave: result.hasActiveSave,
            highestStage: result.highestStage,
            save: result.save,
        });
    } catch (error) {
        return handleShuttleError(c, error, '저장된 진행 상태를 불러오는 중 오류가 발생했습니다.');
    }
});

// 6. 현재 진행 상태 수동 저장 (로그인 회원 전용)
shuttleRoutes.put('/api/games/shuttle/save', requireAuth, async (c) => {
    const user = c.get('user');
    if (!user) {
        return c.json({ success: false, message: 'Unauthorized' }, 401);
    }

    let rawBody: unknown;
    try {
        rawBody = await c.req.json();
    } catch {
        return c.json({ success: false, message: '유효한 JSON 요청 본문이 필요합니다.' }, 400);
    }

    if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
        return c.json({ success: false, message: '요청 본문 형식이 올바르지 않습니다.' }, 400);
    }

    const bodyRecord = rawBody as Record<string, unknown>;
    const input: ShuttleSaveInput = {
        mode: bodyRecord.mode,
        stageNumber: bodyRecord.stageNumber,
        challengeDate: bodyRecord.challengeDate,
        levelSeed: bodyRecord.levelSeed,
        level: bodyRecord.level,
        gameState: bodyRecord.gameState,
        elapsedMs: bodyRecord.elapsedMs,
    };

    try {
        const result = await saveShuttleProgress(Number(user.id), input);
        return c.json({
            success: true,
            savedAt: result.savedAt,
            highestStage: result.highestStage,
            save: result.save,
        });
    } catch (error) {
        return handleShuttleError(c, error, '진행 상태 저장 중 오류가 발생했습니다.');
    }
});

// 7. 저장된 진행 보드 비우기 (Soft Delete, 로그인 회원 전용)
shuttleRoutes.post('/api/games/shuttle/save/clear', requireAuth, async (c) => {
    const user = c.get('user');
    if (!user) {
        return c.json({ success: false, message: 'Unauthorized' }, 401);
    }

    try {
        const result = await clearSavedShuttleProgress(Number(user.id));
        return c.json({
            success: true,
            cleared: result.cleared,
            highestStage: result.highestStage,
        });
    } catch (error) {
        return handleShuttleError(c, error, '저장 데이터를 초기화하는 중 오류가 발생했습니다.');
    }
});
