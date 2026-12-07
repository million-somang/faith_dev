import type {
    AzitCombatFrame,
    AzitCombatFrameUnit,
    AzitCombatVfxEvent,
} from '@/types/azit-game.types';

type AzitCombatVfxKind = AzitCombatVfxEvent['kind'];

export const SKILL_VFX_DURATION_MS = 1000;
export const SKILL_VFX_DURATION_FAST_MS = 750;
export const BASIC_VFX_DURATION_MS = 340;
export const SKILL_CALLOUT_DURATION_MS = 1000;
export const SKILL_CALLOUT_DURATION_FAST_MS = 750;
export const SKILL_BANNER_DURATION_MS = 1000;
export const SKILL_BANNER_DURATION_FAST_MS = 750;
export const CAMERA_SHAKE_DURATION_MS = 260;
export const MAX_ACTIVE_VFX_ENTRIES = 48;
export const MAX_VISIBLE_BANNERS = 2;

export interface ActiveVfxEntry {
    id: number;
    fx: AzitCombatVfxEvent;
    isSkill: boolean;
    startedPerfMs: number;
    durationMs: number;
}

export interface ActiveUnitSkillCast {
    unitId: string;
    code: string;
    name: string;
    side: 'ally' | 'enemy';
    isBoss: boolean;
    skillSlot: 'main' | 'sub';
    skillName: string;
    isSpecial: boolean;
    startedPerfMs: number;
    durationMs: number;
}

export interface ActiveSkillBanner {
    unitId: string;
    code: string;
    casterName: string;
    skillName: string;
    side: 'ally' | 'enemy';
    isBoss: boolean;
    skillSlot: 'main' | 'sub';
    isSpecial: boolean;
    startedPerfMs: number;
    durationMs: number;
}

export interface ActiveCameraShake {
    startedPerfMs: number;
    durationMs: number;
    magnitude: number;
}

export interface IngestedPopupEvent {
    x: number;
    y: number;
    value: number;
    isCrit: boolean;
    isHeal: boolean;
}

export interface BattleVfxTimelineState {
    nextEntryId: number;
    lastFrameIdx: number;
    vfxEntries: ActiveVfxEntry[];
    unitCasts: Map<string, ActiveUnitSkillCast>;
    skillBanners: ActiveSkillBanner[];
    shake: ActiveCameraShake | null;
}

const ALWAYS_SKILL_VFX_KINDS: ReadonlySet<AzitCombatVfxKind> = new Set<AzitCombatVfxKind>([
    'solar_wave',
    'solar_explosion',
    'infinite_swords',
    'summon_chess',
    'meteor',
    'whirlwind',
    'dash',
    'heal',
    'shield',
    'mars_intercept',
]);

const STRONG_SHAKE_KINDS: ReadonlySet<AzitCombatVfxKind> = new Set<AzitCombatVfxKind>([
    'solar_wave',
    'solar_explosion',
    'infinite_swords',
    'meteor',
]);

const MEDIUM_SHAKE_KINDS: ReadonlySet<AzitCombatVfxKind> = new Set<AzitCombatVfxKind>([
    'whirlwind',
    'dash',
]);

/** 주어진 전투 VFX 이벤트가 일반 평타가 아닌 스킬 연출인지 판별합니다. */
export function isSkillVfxEvent(fx: AzitCombatVfxEvent): boolean {
    if (ALWAYS_SKILL_VFX_KINDS.has(fx.kind)) {
        return true;
    }
    return Boolean(fx.label && fx.label !== '빗나감!');
}

function isSpecialUnitCode(code: string): boolean {
    return code === 'merc-kain' || code === 'merc-jupiter';
}

function resolveDurations(speed = 1): {
    skillVfxMs: number;
    calloutMs: number;
    bannerMs: number;
} {
    const isFast = speed >= 2;
    return {
        skillVfxMs: isFast ? SKILL_VFX_DURATION_FAST_MS : SKILL_VFX_DURATION_MS,
        calloutMs: isFast ? SKILL_CALLOUT_DURATION_FAST_MS : SKILL_CALLOUT_DURATION_MS,
        bannerMs: isFast ? SKILL_BANNER_DURATION_FAST_MS : SKILL_BANNER_DURATION_MS,
    };
}

/** 전장 캔버스용 독립 VFX 타임라인 상태를 초기화해 생성합니다. */
export function createBattleVfxTimeline(): BattleVfxTimelineState {
    return {
        nextEntryId: 1,
        lastFrameIdx: -1,
        vfxEntries: [],
        unitCasts: new Map(),
        skillBanners: [],
        shake: null,
    };
}

/** 원정 전환, 루프 재시작, 결과 건너뛰기 시 타임라인 상태를 비웁니다. */
export function resetBattleVfxTimeline(state: BattleVfxTimelineState): void {
    state.lastFrameIdx = -1;
    state.vfxEntries = [];
    state.unitCasts.clear();
    state.skillBanners = [];
    state.shake = null;
}

function registerUnitSkillCast(
    state: BattleVfxTimelineState,
    unit: AzitCombatFrameUnit,
    perfNow: number,
    calloutMs: number,
    bannerMs: number
): void {
    if (!unit.alive || !unit.activeSkillName) return;
    if (unit.action !== 'skill_main' && unit.action !== 'skill_sub') return;

    const skillSlot: 'main' | 'sub' = unit.action === 'skill_main' ? 'main' : 'sub';
    const isSpecial = unit.side === 'ally' && isSpecialUnitCode(unit.code);
    const isBoss = Boolean(unit.isBoss);

    const existing = state.unitCasts.get(unit.unitId);
    const isSameRecentCast =
        existing &&
        existing.skillName === unit.activeSkillName &&
        perfNow - existing.startedPerfMs < 240;

    state.unitCasts.set(unit.unitId, {
        unitId: unit.unitId,
        code: unit.code,
        name: unit.name,
        side: unit.side,
        isBoss,
        skillSlot,
        skillName: unit.activeSkillName,
        isSpecial,
        startedPerfMs: isSameRecentCast ? existing.startedPerfMs : perfNow,
        durationMs: calloutMs,
    });

    if (unit.side === 'ally' || isBoss) {
        const bannerIdx = state.skillBanners.findIndex(
            (b) => b.unitId === unit.unitId && b.skillName === unit.activeSkillName
        );
        const nextBanner: ActiveSkillBanner = {
            unitId: unit.unitId,
            code: unit.code,
            casterName: unit.name,
            skillName: unit.activeSkillName,
            side: unit.side,
            isBoss,
            skillSlot,
            isSpecial,
            startedPerfMs: perfNow,
            durationMs: bannerMs,
        };
        if (bannerIdx >= 0) {
            state.skillBanners[bannerIdx] = nextBanner;
        } else {
            state.skillBanners.push(nextBanner);
            if (state.skillBanners.length > MAX_VISIBLE_BANNERS) {
                state.skillBanners = state.skillBanners.slice(-MAX_VISIBLE_BANNERS);
            }
        }
    }
}

function selectEffectsForTimeline(effects: AzitCombatVfxEvent[]): AzitCombatVfxEvent[] {
    const chessSummons: AzitCombatVfxEvent[] = [];
    const others: AzitCombatVfxEvent[] = [];

    for (const fx of effects) {
        if (fx.kind === 'summon_chess') {
            chessSummons.push(fx);
        } else {
            others.push(fx);
        }
    }

    if (chessSummons.length <= 3) {
        return effects;
    }

    // 7기 체스 소환 시 1개 틱에 대형 마법진 7개가 겹치지 않도록 대표 3곳만 선별
    const pickedChess = [
        chessSummons[0],
        chessSummons[Math.floor(chessSummons.length / 2)],
        chessSummons[chessSummons.length - 1],
    ];
    return [...others, ...pickedChess];
}

/**
 * 직전 렌더 시점 이후 발생한 모든 키프레임을 누락 없이 스캔해
 * 1초 지속 VFX, 시전자 오라/스킬명, 상단 컷인 배너, 카메라 셰이크, 데미지 팝업을 수집합니다.
 */
export function ingestCombatFramesIntoTimeline(
    state: BattleVfxTimelineState,
    frames: AzitCombatFrame[],
    elapsedMs: number,
    perfNow: number,
    options?: { speed?: number }
): IngestedPopupEvent[] {
    const popups: IngestedPopupEvent[] = [];
    if (frames.length === 0 || !Number.isFinite(elapsedMs)) {
        return popups;
    }

    // 루프 재시작 또는 시간 역행 시 타임라인 초기화
    if (
        state.lastFrameIdx >= 0 &&
        (state.lastFrameIdx >= frames.length || elapsedMs < frames[state.lastFrameIdx].timeMs)
    ) {
        resetBattleVfxTimeline(state);
    }

    let targetIdx = state.lastFrameIdx;
    for (let i = Math.max(0, state.lastFrameIdx + 1); i < frames.length; i += 1) {
        if (frames[i].timeMs <= elapsedMs) {
            targetIdx = i;
        } else {
            break;
        }
    }

    if (targetIdx <= state.lastFrameIdx) {
        return popups;
    }

    const { skillVfxMs, calloutMs, bannerMs } = resolveDurations(options?.speed ?? 1);
    const startIdx = Math.max(0, state.lastFrameIdx + 1);

    for (let i = startIdx; i <= targetIdx; i += 1) {
        const frame = frames[i];

        for (const unit of frame.units) {
            registerUnitSkillCast(state, unit, perfNow, calloutMs, bannerMs);
        }

        for (const fx of frame.effects) {
            if (typeof fx.value === 'number' && fx.value > 0) {
                popups.push({
                    x: fx.toX,
                    y: fx.toY,
                    value: fx.value,
                    isCrit: Boolean(fx.isCrit),
                    isHeal: Boolean(fx.isHeal),
                });
            }
        }

        const chosenEffects = selectEffectsForTimeline(frame.effects);
        for (const fx of chosenEffects) {
            const isSkill = isSkillVfxEvent(fx);
            state.vfxEntries.push({
                id: state.nextEntryId++,
                fx,
                isSkill,
                startedPerfMs: perfNow,
                durationMs: isSkill ? skillVfxMs : BASIC_VFX_DURATION_MS,
            });

            if (STRONG_SHAKE_KINDS.has(fx.kind)) {
                state.shake = {
                    startedPerfMs: perfNow,
                    durationMs: CAMERA_SHAKE_DURATION_MS,
                    magnitude: 4.2,
                };
            } else if (MEDIUM_SHAKE_KINDS.has(fx.kind)) {
                const currentMag = state.shake?.magnitude ?? 0;
                if (!state.shake || currentMag <= 2.8) {
                    state.shake = {
                        startedPerfMs: perfNow,
                        durationMs: Math.round(CAMERA_SHAKE_DURATION_MS * 0.85),
                        magnitude: 2.8,
                    };
                }
            }
        }
    }

    state.lastFrameIdx = targetIdx;

    if (state.vfxEntries.length > MAX_ACTIVE_VFX_ENTRIES) {
        state.vfxEntries = state.vfxEntries.slice(-MAX_ACTIVE_VFX_ENTRIES);
    }

    return popups;
}

/** 만료된 이펙트/콜아웃/배너를 정리하고 현재 프레임의 미세 카메라 셰이크 오프셋을 반환합니다. */
export function pruneBattleVfxTimeline(
    state: BattleVfxTimelineState,
    perfNow: number
): { shakeX: number; shakeY: number } {
    state.vfxEntries = state.vfxEntries.filter(
        (entry) => perfNow - entry.startedPerfMs < entry.durationMs
    );

    for (const [unitId, cast] of state.unitCasts.entries()) {
        if (perfNow - cast.startedPerfMs >= cast.durationMs) {
            state.unitCasts.delete(unitId);
        }
    }

    state.skillBanners = state.skillBanners.filter(
        (banner) => perfNow - banner.startedPerfMs < banner.durationMs
    );

    if (!state.shake) {
        return { shakeX: 0, shakeY: 0 };
    }

    const age = perfNow - state.shake.startedPerfMs;
    if (age < 0 || age >= state.shake.durationMs) {
        state.shake = null;
        return { shakeX: 0, shakeY: 0 };
    }

    const ratio = 1 - age / state.shake.durationMs;
    const damp = ratio * ratio;
    const shakeX = Math.sin(perfNow * 0.085) * state.shake.magnitude * damp;
    const shakeY = Math.cos(perfNow * 0.11) * state.shake.magnitude * 0.65 * damp;
    return { shakeX, shakeY };
}
