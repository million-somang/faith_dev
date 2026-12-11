import { generateLevel } from '../../../app-shuttle/src/engine/generator.js';
import { verifySolvable } from '../../../app-shuttle/src/engine/solver.js';
import type { ShuttleLevel } from '../../../app-shuttle/src/engine/types.js';

export const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function getKstDateString(nowMs: number = Date.now()): string {
    return new Date(nowMs + KST_OFFSET_MS).toISOString().slice(0, 10);
}

export function getNextKstMidnightIso(nowMs: number = Date.now()): string {
    const kstMs = nowMs + KST_OFFSET_MS;
    const nextKstMidnightShifted = (Math.floor(kstMs / DAY_MS) + 1) * DAY_MS;
    const nextResetUtcMs = nextKstMidnightShifted - KST_OFFSET_MS;
    return new Date(nextResetUtcMs).toISOString();
}

export function getDailySeed(challengeDate: string): string {
    return `veranex-shuttle-daily-${challengeDate}`;
}

export interface DailyPuzzleBuildResult {
    readonly seed: string;
    readonly puzzle: ShuttleLevel;
}

export function buildDailyPuzzle(challengeDate: string): DailyPuzzleBuildResult {
    const seed = getDailySeed(challengeDate);
    const puzzle = generateLevel(seed, {
        mode: 'daily',
        stageNumber: 1,
        challengeDate,
    });

    const solverResult = verifySolvable(puzzle);
    if (!solverResult.solvable) {
        throw new Error(`Generated daily puzzle for ${challengeDate} failed solvability verification`);
    }

    return { seed, puzzle };
}
