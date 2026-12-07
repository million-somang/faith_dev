import type { AzitCombatFrameUnit } from '@/types/azit-game.types';
import {
    isGiantBossCode,
    type AzitAnimSheetSlotMeta,
    type AzitCharacterSpriteMeta,
    type AzitMercCombatVisualMeta,
    type AzitMonsterVisualMeta,
} from '@/data/azitCharacterAssets';
import type { ActiveUnitSkillCast } from '@/utils/azitBattleVfxTimeline';
import {
    drawDetailedMonster,
    getUnitOverheadOffsetY,
    type AzitRenderableCombatUnit,
} from '@/utils/azitMonsterRenderer';

export type AzitUnitAnimKind =
    | 'idle'
    | 'walk_left'
    | 'walk_right'
    | 'walk_up'
    | 'walk_down'
    | 'attack'
    | 'skill'
    | 'dead';

interface UnitMotionEntry {
    prevX: number;
    prevY: number;
    prevHp: number;
    smoothDx: number;
    smoothDy: number;
    lastMovePerfMs: number;
    lastAttackStartPerfMs: number;
    lastHitPerfMs: number;
    prevAction: AzitCombatFrameUnit['action'];
}

export interface UnitMotionTracker {
    entries: Map<string, UnitMotionEntry>;
}

export interface ResolvedUnitMotionState {
    animKind: AzitUnitAnimKind;
    facing: 1 | -1;
    stridePhase: number;
    attackProgress: number;
    skillProgress: number;
    hitFlashAlpha: number;
    isMoving: boolean;
    isGiantBoss: boolean;
}

const ATTACK_ANIM_WINDOW_MS = 380;
const HIT_FLASH_WINDOW_MS = 180;
const GIANT_BOSS_EXTRA_SCALE = 1.82;

export function createUnitMotionTracker(): UnitMotionTracker {
    return { entries: new Map() };
}

export function resetUnitMotionTracker(tracker: UnitMotionTracker): void {
    tracker.entries.clear();
}

export function resolveUnitMotionState(
    tracker: UnitMotionTracker,
    unit: AzitRenderableCombatUnit,
    activeCast: ActiveUnitSkillCast | undefined,
    perfNow: number
): ResolvedUnitMotionState {
    let entry = tracker.entries.get(unit.unitId);
    if (!entry) {
        entry = {
            prevX: unit.x,
            prevY: unit.y,
            prevHp: unit.hp,
            smoothDx: 0,
            smoothDy: 0,
            lastMovePerfMs: -10000,
            lastAttackStartPerfMs: -10000,
            lastHitPerfMs: -10000,
            prevAction: unit.action,
        };
        tracker.entries.set(unit.unitId, entry);
    }

    const rawDx = unit.x - entry.prevX;
    const rawDy = unit.y - entry.prevY;
    // Ignore large wave-transition teleports in velocity smoothing
    if (Math.hypot(rawDx, rawDy) < 90) {
        entry.smoothDx = entry.smoothDx * 0.68 + rawDx * 0.32;
        entry.smoothDy = entry.smoothDy * 0.68 + rawDy * 0.32;
    } else {
        entry.smoothDx = 0;
        entry.smoothDy = 0;
    }

    if (unit.hp < entry.prevHp - 0.5 && unit.alive) {
        entry.lastHitPerfMs = perfNow;
    }
    if (
        unit.action === 'attack' &&
        (entry.prevAction !== 'attack' || perfNow - entry.lastAttackStartPerfMs > ATTACK_ANIM_WINDOW_MS)
    ) {
        entry.lastAttackStartPerfMs = perfNow;
    }
    if (unit.action === 'move' || Math.hypot(entry.smoothDx, entry.smoothDy) > 0.28) {
        entry.lastMovePerfMs = perfNow;
    }

    entry.prevX = unit.x;
    entry.prevY = unit.y;
    entry.prevHp = unit.hp;
    entry.prevAction = unit.action;

    const isGiantBoss = isGiantBossCode(unit.code);
    const speedMag = Math.hypot(entry.smoothDx, entry.smoothDy);
    const isMoving = unit.alive && (unit.action === 'move' || speedMag > 0.35);

    const attackElapsed = perfNow - entry.lastAttackStartPerfMs;
    const isAttackActive =
        unit.alive && (unit.action === 'attack' || (attackElapsed >= 0 && attackElapsed < ATTACK_ANIM_WINDOW_MS));

    const isSkillActive =
        unit.alive &&
        (activeCast !== undefined || unit.action === 'skill_main' || unit.action === 'skill_sub');

    let animKind: AzitUnitAnimKind = 'idle';
    if (!unit.alive) {
        animKind = 'dead';
    } else if (isSkillActive) {
        animKind = 'skill';
    } else if (isAttackActive) {
        animKind = 'attack';
    } else if (isMoving) {
        if (Math.abs(entry.smoothDy) > Math.abs(entry.smoothDx) * 1.15) {
            animKind = entry.smoothDy < 0 ? 'walk_up' : 'walk_down';
        } else {
            const dirRight =
                Math.abs(entry.smoothDx) > 0.08 ? entry.smoothDx > 0 : unit.facing >= 0;
            animKind = dirRight ? 'walk_right' : 'walk_left';
        }
    }

    const attackProgress = isAttackActive
        ? Math.max(0, Math.min(1, attackElapsed / ATTACK_ANIM_WINDOW_MS))
        : 0;
    const skillProgress = activeCast
        ? Math.max(0, Math.min(1, (perfNow - activeCast.startedPerfMs) / Math.max(1, activeCast.durationMs)))
        : unit.action === 'skill_main' || unit.action === 'skill_sub'
          ? ((perfNow / 1000) % 1)
          : 0;

    const hitElapsed = perfNow - entry.lastHitPerfMs;
    const hitFlashAlpha =
        unit.alive && hitElapsed >= 0 && hitElapsed < HIT_FLASH_WINDOW_MS
            ? Math.max(0, 1 - hitElapsed / HIT_FLASH_WINDOW_MS)
            : 0;

    const facing: 1 | -1 = unit.facing >= 0 ? 1 : -1;
    const stridePhase = (perfNow * 0.012 + (unit.x + unit.y) * 0.03) % (Math.PI * 2);

    return {
        animKind,
        facing,
        stridePhase,
        attackProgress,
        skillProgress,
        hitFlashAlpha,
        isMoving,
        isGiantBoss,
    };
}

export function getAnimatedUnitOverheadOffsetY(
    unit: AzitRenderableCombatUnit,
    monsterVisual?: AzitMonsterVisualMeta
): number {
    const base = getUnitOverheadOffsetY(unit, monsterVisual);
    if (isGiantBossCode(unit.code)) {
        return Math.round(base * 1.48);
    }
    return base;
}

interface KinTransform {
    tx: number;
    ty: number;
    rotRad: number;
    scaleX: number;
    scaleY: number;
    depthScale: number;
    lunge: number;
}

function computeKinematicTransform(
    motion: ResolvedUnitMotionState,
    perfNow: number,
    unitSeed: number,
    isGiant = false
): KinTransform {
    const timeSec = perfNow / 1000;
    const stride = motion.stridePhase;
    const hopSin = Math.abs(Math.sin(stride));
    const swayCos = Math.cos(stride);
    const scaleFactor = isGiant ? 0.72 : 1.0;

    if (motion.animKind === 'dead') {
        return {
            tx: 0,
            ty: 4,
            rotRad: -motion.facing * 0.14,
            scaleX: 1.04,
            scaleY: 0.92,
            depthScale: 1,
            lunge: 0,
        };
    }

    if (motion.animKind === 'skill') {
        const p = motion.skillProgress;
        if (p < 0.24) {
            const c = p / 0.24;
            return {
                tx: -motion.facing * 4 * c,
                ty: 5 * c,
                rotRad: -motion.facing * 0.14 * c,
                scaleX: 1 + 0.12 * c,
                scaleY: 1 - 0.13 * c,
                depthScale: 1,
                lunge: -4 * c,
            };
        }
        if (p < 0.78) {
            const a = (p - 0.24) / 0.54;
            const arc = Math.sin(a * Math.PI);
            return {
                tx: motion.facing * (12 * Math.sin(a * Math.PI * 0.85)) * scaleFactor,
                ty: -16 * arc * scaleFactor,
                rotRad: motion.facing * 0.16 * arc,
                scaleX: 1.06 + arc * 0.08,
                scaleY: 0.94 + arc * 0.08,
                depthScale: 1 + arc * 0.04,
                lunge: 12 * arc,
            };
        }
        const s = (p - 0.78) / 0.22;
        const settle = Math.sin(s * Math.PI);
        return {
            tx: motion.facing * (4 * (1 - s)),
            ty: 4 * settle,
            rotRad: 0,
            scaleX: 1 + 0.08 * settle,
            scaleY: 1 - 0.08 * settle,
            depthScale: 1,
            lunge: 0,
        };
    }

    if (motion.animKind === 'attack') {
        const p = motion.attackProgress;
        if (p < 0.28) {
            const w = p / 0.28;
            return {
                tx: -motion.facing * 5 * w,
                ty: 2 * w,
                rotRad: -motion.facing * 0.19 * w,
                scaleX: 0.94,
                scaleY: 1.04,
                depthScale: 1,
                lunge: -5 * w,
            };
        }
        if (p < 0.65) {
            const f = (p - 0.28) / 0.37;
            const snap = Math.sin(f * Math.PI);
            return {
                tx: motion.facing * 15 * snap * scaleFactor,
                ty: -5 * snap * scaleFactor,
                rotRad: motion.facing * 0.24 * snap,
                scaleX: 1 + 0.13 * snap,
                scaleY: 1 - 0.08 * snap,
                depthScale: 1,
                lunge: 15 * snap,
            };
        }
        const r = (p - 0.65) / 0.35;
        return {
            tx: motion.facing * 3 * (1 - r),
            ty: 0,
            rotRad: motion.facing * 0.05 * (1 - r),
            scaleX: 1,
            scaleY: 1,
            depthScale: 1,
            lunge: 0,
        };
    }

    if (motion.animKind === 'walk_up') {
        return {
            tx: Math.sin(stride) * 1.8,
            ty: -hopSin * 5.2,
            rotRad: Math.sin(stride) * 0.08,
            scaleX: 1 - hopSin * 0.04,
            scaleY: 1 + hopSin * 0.04,
            depthScale: 0.94,
            lunge: 0,
        };
    }

    if (motion.animKind === 'walk_down') {
        return {
            tx: Math.sin(stride) * 2.2,
            ty: -hopSin * 5.0,
            rotRad: Math.sin(stride) * 0.095,
            scaleX: 1 + hopSin * 0.05,
            scaleY: 1 - hopSin * 0.04,
            depthScale: 1.06,
            lunge: 0,
        };
    }

    if (motion.animKind === 'walk_left' || motion.animKind === 'walk_right') {
        const moveSign = motion.animKind === 'walk_right' ? 1 : -1;
        return {
            tx: swayCos * 1.4,
            ty: -hopSin * 6.5,
            rotRad: moveSign * (0.09 + swayCos * 0.05),
            scaleX: 1 + swayCos * 0.05,
            scaleY: 1 - swayCos * 0.05,
            depthScale: 1,
            lunge: 0,
        };
    }

    // Idle breathing
    const breath = Math.sin(timeSec * 3.4 + unitSeed);
    return {
        tx: 0,
        ty: breath * 1.5,
        rotRad: 0,
        scaleX: 1 - breath * 0.02,
        scaleY: 1 + breath * 0.025,
        depthScale: 1,
        lunge: 0,
    };
}

function drawFootstepDustPuffs(
    ctx: CanvasRenderingContext2D,
    motion: ResolvedUnitMotionState,
    scaleMultiplier = 1
): void {
    if (!motion.isMoving) return;
    ctx.save();
    for (let i = 0; i < 3; i += 1) {
        const p = ((motion.stridePhase / (Math.PI * 2)) + i * 0.33) % 1;
        const alpha = (1 - p) * 0.42;
        if (alpha <= 0.03) continue;

        let ox = 0;
        let oy = 4;
        if (motion.animKind === 'walk_up') {
            ox = (i - 1) * 5 * scaleMultiplier;
            oy = 5 + p * 12 * scaleMultiplier;
        } else if (motion.animKind === 'walk_down') {
            ox = (i % 2 === 0 ? -1 : 1) * (5 + p * 7) * scaleMultiplier;
            oy = 3 - p * 8 * scaleMultiplier;
        } else {
            const dir = motion.animKind === 'walk_right' ? -1 : 1;
            ox = dir * (6 + p * 16) * scaleMultiplier;
            oy = 3 - p * 6 * scaleMultiplier;
        }
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.ellipse(
            ox,
            oy,
            (3.2 + p * 3.5) * scaleMultiplier,
            (1.9 + p * 2.0) * scaleMultiplier,
            0,
            0,
            Math.PI * 2
        );
        ctx.fill();
    }
    ctx.restore();
}

function drawWeaponBasicSmear(
    ctx: CanvasRenderingContext2D,
    visual: AzitMercCombatVisualMeta,
    motion: ResolvedUnitMotionState
): void {
    if (motion.animKind !== 'attack' && motion.animKind !== 'skill') return;
    const progress =
        motion.animKind === 'skill'
            ? Math.max(0, Math.min(1, (motion.skillProgress - 0.2) / 0.65))
            : Math.max(0, Math.min(1, (motion.attackProgress - 0.2) / 0.55));
    if (progress <= 0 || progress >= 1) return;

    const alpha = Math.sin(progress * Math.PI);
    const col = motion.animKind === 'skill' ? visual.mainSkillColor : visual.projectileColor;
    const dir = motion.facing;

    ctx.save();
    ctx.globalAlpha = 0.85 * alpha;
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.lineCap = 'round';

    const wKind = visual.weaponType;
    if (wKind === 'bow' || wKind === 'orichalcum_gun') {
        const startX = dir * 16;
        const endX = dir * (28 + progress * 34);
        ctx.lineWidth = motion.animKind === 'skill' ? 3.5 : 2.3;
        ctx.beginPath();
        ctx.moveTo(startX, -26);
        ctx.lineTo(endX, -28);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(endX, -28, wKind === 'orichalcum_gun' ? 3.5 : 2.6, 0, Math.PI * 2);
        ctx.fill();
    } else if (wKind === 'staff' || wKind === 'scepter') {
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(dir * 16, -28, 11 + progress * 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 0.22 * alpha;
        ctx.fill();
    } else {
        // Melee sword / blade / axe slash smear
        ctx.lineWidth = motion.animKind === 'skill' ? 5.2 : 3.6;
        ctx.beginPath();
        if (dir >= 0) {
            ctx.arc(8, -26, 26 + progress * 8, -0.95, 0.72);
        } else {
            ctx.arc(-8, -26, 26 + progress * 8, Math.PI - 0.72, Math.PI + 0.95);
        }
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.globalAlpha = 0.7 * alpha;
        ctx.beginPath();
        if (dir >= 0) {
            ctx.arc(8, -26, 23 + progress * 8, -0.75, 0.55);
        } else {
            ctx.arc(-8, -26, 23 + progress * 8, Math.PI - 0.55, Math.PI + 0.75);
        }
        ctx.stroke();
    }
    ctx.restore();
}

function drawOptionalSheetFrame(
    ctx: CanvasRenderingContext2D,
    sheet: HTMLImageElement,
    slot: AzitAnimSheetSlotMeta | undefined,
    motion: ResolvedUnitMotionState,
    drawW: number,
    drawH: number,
    facing: 1 | -1
): boolean {
    if (!sheet.complete || sheet.naturalWidth <= 0 || !slot) return false;
    const cols = Math.max(1, slot.columns);
    const rows = Math.max(1, slot.rows);
    const cellW = sheet.naturalWidth / cols;
    const cellH = sheet.naturalHeight / rows;

    let row = 0;
    if (motion.animKind === 'walk_up') row = Math.min(rows - 1, 1);
    else if (motion.animKind === 'walk_down') row = Math.min(rows - 1, 2);
    else if (motion.animKind === 'attack' || motion.animKind === 'skill') row = Math.min(rows - 1, 3);

    const tNorm =
        motion.animKind === 'skill'
            ? motion.skillProgress
            : motion.animKind === 'attack'
              ? motion.attackProgress
              : (motion.stridePhase / (Math.PI * 2));
    const col = Math.min(cols - 1, Math.floor(tNorm * cols));

    ctx.save();
    ctx.scale(facing, 1);
    ctx.drawImage(
        sheet,
        col * cellW,
        row * cellH,
        cellW,
        cellH,
        -drawW / 2,
        -drawH + 6,
        drawW,
        drawH
    );
    ctx.restore();
    return true;
}

export interface DrawAnimatedMercenaryOptions {
    img?: HTMLImageElement;
    animSheet?: HTMLImageElement;
    sheetSlot?: AzitAnimSheetSlotMeta;
    spriteMeta: AzitCharacterSpriteMeta;
    visual: AzitMercCombatVisualMeta;
    motion: ResolvedUnitMotionState;
    activeCast?: ActiveUnitSkillCast;
    perfNow: number;
    baseScale?: number;
}

export function drawAnimatedMercenarySprite(
    ctx: CanvasRenderingContext2D,
    unit: AzitRenderableCombatUnit,
    opts: DrawAnimatedMercenaryOptions
): void {
    const { img, animSheet, sheetSlot, spriteMeta, visual, motion, perfNow, baseScale = 0.92 } = opts;
    const drawW = (spriteMeta?.spriteWidth ?? 86) * baseScale;
    const drawH = (spriteMeta?.spriteHeight ?? 86) * baseScale;
    const kin = computeKinematicTransform(motion, perfNow, unit.y * 0.05, false);

    ctx.save();
    if (!unit.alive) {
        ctx.globalAlpha = 0.35;
    }

    // Dynamic ground shadow
    const liftFactor = Math.max(0.65, 1 + kin.ty * 0.018);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
    ctx.beginPath();
    ctx.ellipse(kin.tx * 0.65, 4, 18 * liftFactor, 7 * liftFactor, 0, 0, Math.PI * 2);
    ctx.fill();

    // Footstep dust when moving in any 4 direction
    if (unit.alive) {
        drawFootstepDustPuffs(ctx, motion, 1);
    }

    // Skill ground surge ring
    if (unit.alive && motion.animKind === 'skill') {
        const ringPulse = Math.sin(motion.skillProgress * Math.PI);
        ctx.save();
        ctx.strokeStyle = unit.action === 'skill_sub' ? visual.subSkillColor : visual.mainSkillColor;
        ctx.lineWidth = 2.4;
        ctx.globalAlpha = 0.4 + ringPulse * 0.5;
        ctx.beginPath();
        ctx.ellipse(0, 3, 24 + ringPulse * 10, 10 + ringPulse * 4, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }

    // Back-side motion afterimages during skill / dash attack
    if (
        unit.alive &&
        img &&
        img.complete &&
        img.naturalWidth > 0 &&
        (motion.animKind === 'skill' || (motion.animKind === 'attack' && motion.attackProgress > 0.25 && motion.attackProgress < 0.72))
    ) {
        const ghostOffsets = motion.animKind === 'skill' ? [-14, -7] : [-8];
        for (let gi = 0; gi < ghostOffsets.length; gi += 1) {
            ctx.save();
            ctx.globalAlpha = 0.24 - gi * 0.06;
            ctx.translate(kin.tx + motion.facing * ghostOffsets[gi], kin.ty);
            ctx.rotate(kin.rotRad * 0.7);
            ctx.scale(motion.facing * kin.scaleX * kin.depthScale, kin.scaleY * kin.depthScale);
            ctx.drawImage(img, -drawW / 2, -drawH + 6, drawW, drawH);
            ctx.restore();
        }
    }

    // Main articulated transform
    ctx.save();
    ctx.translate(kin.tx, kin.ty);
    ctx.translate(0, -24);
    ctx.rotate(kin.rotRad);
    ctx.scale(kin.scaleX * kin.depthScale, kin.scaleY * kin.depthScale);
    ctx.translate(0, 24);

    // Subtle cool back-rim aura on upward walk so facing up reads distinctly
    if (unit.alive && motion.animKind === 'walk_up') {
        ctx.save();
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.ellipse(0, -26, drawW * 0.28, drawH * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    const drewSheet =
        animSheet !== undefined &&
        drawOptionalSheetFrame(ctx, animSheet, sheetSlot, motion, drawW, drawH, motion.facing);

    if (!drewSheet) {
        if (img && img.complete && img.naturalWidth > 0) {
            ctx.save();
            ctx.scale(motion.facing, 1);
            ctx.drawImage(img, -drawW / 2, -drawH + 6, drawW, drawH);
            ctx.restore();
        } else {
            ctx.fillStyle = visual?.roleColor ?? '#3b82f6';
            ctx.beginPath();
            ctx.arc(0, -20, 16, 0, Math.PI * 2);
            ctx.fill();
            ctx.font = '16px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(unit.emoji, 0, -20);
        }
    }

    // Hit flash rim
    if (motion.hitFlashAlpha > 0) {
        ctx.save();
        ctx.globalAlpha = motion.hitFlashAlpha * 0.45;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, -26, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    ctx.restore();

    // Forward weapon smear arc
    if (unit.alive) {
        drawWeaponBasicSmear(ctx, visual, motion);
    }

    ctx.restore();
}

function drawGiantBossRaidAura(
    ctx: CanvasRenderingContext2D,
    visual: AzitMonsterVisualMeta,
    motion: ResolvedUnitMotionState,
    perfNow: number
): void {
    const timeSec = perfNow / 1000;
    const pal = visual.palette;
    const rx = 68;
    const ry = 26;

    ctx.save();
    // Crimson/gold pulsing ground circle
    ctx.save();
    ctx.translate(0, 4);
    ctx.scale(1, ry / rx);
    ctx.rotate(timeSec * 0.85);
    ctx.strokeStyle = pal.glow;
    ctx.globalAlpha = 0.72 + Math.sin(timeSec * 4) * 0.16;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.stroke();

    ctx.rotate(-timeSec * 1.6);
    ctx.setLineDash([10, 7]);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, rx * 0.78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Rising dark-ember particles around giant boss
    for (let i = 0; i < 6; i += 1) {
        const ep = (timeSec * 0.85 + i * 0.165) % 1;
        const ex = Math.sin(timeSec * 2.4 + i * 1.4) * (24 + i * 5);
        const ey = -12 - ep * 125;
        ctx.globalAlpha = Math.sin(ep * Math.PI) * 0.85;
        ctx.fillStyle = i % 2 === 0 ? pal.glow : '#fbbf24';
        ctx.beginPath();
        ctx.arc(ex, ey, 3.4 - ep * 1.8, 0, Math.PI * 2);
        ctx.fill();
    }

    // Shockwave ring on Giant Boss attack/skill
    if (motion.animKind === 'attack' || motion.animKind === 'skill') {
        const sp = motion.animKind === 'skill' ? motion.skillProgress : motion.attackProgress;
        ctx.globalAlpha = Math.max(0, 1 - sp) * 0.75;
        ctx.strokeStyle = motion.animKind === 'skill' ? '#fde047' : pal.glow;
        ctx.lineWidth = motion.animKind === 'skill' ? 3.5 : 2.5;
        ctx.beginPath();
        ctx.ellipse(0, 4, rx + sp * 46, ry + sp * 18, 0, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.restore();
}

export interface DrawAnimatedMonsterOptions {
    animSheet?: HTMLImageElement;
    sheetSlot?: AzitAnimSheetSlotMeta;
    motion: ResolvedUnitMotionState;
    activeCast?: ActiveUnitSkillCast;
    perfNow: number;
    vfxProgress: number;
}

export function drawAnimatedMonsterSprite(
    ctx: CanvasRenderingContext2D,
    unit: AzitRenderableCombatUnit,
    monsterVisual: AzitMonsterVisualMeta,
    opts: DrawAnimatedMonsterOptions
): void {
    const { animSheet, sheetSlot, motion, perfNow, vfxProgress } = opts;
    const giantScale = motion.isGiantBoss ? GIANT_BOSS_EXTRA_SCALE : 1.0;
    const kin = computeKinematicTransform(motion, perfNow, unit.y * 0.07, motion.isGiantBoss);

    ctx.save();

    if (unit.alive && motion.isGiantBoss) {
        drawGiantBossRaidAura(ctx, monsterVisual, motion, perfNow);
    }

    if (unit.alive) {
        drawFootstepDustPuffs(ctx, motion, motion.isGiantBoss ? 1.55 : 0.95);
    }

    ctx.save();
    ctx.translate(kin.tx, kin.ty);
    ctx.rotate(kin.rotRad * 0.72);
    ctx.scale(
        giantScale * kin.scaleX * kin.depthScale,
        giantScale * kin.scaleY * kin.depthScale
    );

    const sheetW = 92 * monsterVisual.scale;
    const sheetH = 92 * monsterVisual.scale;
    const drewSheet =
        animSheet !== undefined &&
        drawOptionalSheetFrame(ctx, animSheet, sheetSlot, motion, sheetW, sheetH, motion.facing);

    if (!drewSheet) {
        const effProgress =
            motion.animKind === 'skill'
                ? motion.skillProgress
                : motion.animKind === 'attack'
                  ? motion.attackProgress
                  : vfxProgress;
        drawDetailedMonster(ctx, unit, monsterVisual, perfNow, effProgress);
    }

    if (motion.hitFlashAlpha > 0) {
        ctx.save();
        ctx.globalAlpha = motion.hitFlashAlpha * 0.42;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, -30, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
    ctx.restore();

    // Additional monster attack/skill arc smear scaled cleanly to giant/normal size
    if (unit.alive && (motion.animKind === 'attack' || motion.animKind === 'skill')) {
        const p = motion.animKind === 'skill' ? motion.skillProgress : motion.attackProgress;
        const arcAlpha = Math.sin(p * Math.PI);
        if (arcAlpha > 0.05) {
            ctx.save();
            ctx.globalAlpha = arcAlpha * 0.75;
            ctx.strokeStyle = motion.animKind === 'skill' ? '#fde047' : monsterVisual.palette.glow;
            ctx.lineWidth = (motion.animKind === 'skill' ? 4.8 : 3.2) * (motion.isGiantBoss ? 1.45 : 1);
            ctx.lineCap = 'round';
            const radius = (30 + p * 14) * giantScale * 0.75;
            const cy = -32 * giantScale * 0.85;
            ctx.beginPath();
            if (motion.facing >= 0) {
                ctx.arc(10 * giantScale, cy, radius, -0.85, 0.75);
            } else {
                ctx.arc(-10 * giantScale, cy, radius, Math.PI - 0.75, Math.PI + 0.85);
            }
            ctx.stroke();
            ctx.restore();
        }
    }

    ctx.restore();
}
