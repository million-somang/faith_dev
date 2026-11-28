import {
    getMonsterVisual,
    type AzitMonsterPalette,
    type AzitMonsterVisualMeta,
} from '@/data/azitCharacterAssets';
import type { AzitCombatFrameUnit } from '@/types/azit-game.types';

export type AzitRenderableCombatUnit = Omit<
    AzitCombatFrameUnit,
    'level' | 'combatRole' | 'isBoss'
> & {
    level?: number;
    combatRole?: string;
    isBoss?: boolean;
};

export interface MonsterPortraitOptions {
    isBoss?: boolean;
    elapsedMs?: number;
    bgGradient?: [string, string] | null;
    showShadow?: boolean;
    facing?: 1 | -1;
}

interface AnimState {
    t: number;
    phase: number;
    seed: number;
    breath: number;
    sway: number;
    hop: number;
    lean: number;
    lunge: number;
    swing: number;
    raise: number;
    isMoving: boolean;
    isAttacking: boolean;
    isSkill: boolean;
    isMainSkill: boolean;
    isStunned: boolean;
    isDead: boolean;
    floatY: number;
}

const PORTRAIT_DATA_URL_CACHE = new Map<string, string>();

function makeBodyGrad(
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    highlight: string,
    primary: string,
    shadow: string
): CanvasGradient {
    const grad = ctx.createLinearGradient(x1, y1, x2, y2);
    grad.addColorStop(0, highlight);
    grad.addColorStop(0.42, primary);
    grad.addColorStop(1, shadow);
    return grad;
}

function makeRadialGrad(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    highlight: string,
    primary: string,
    shadow: string
): CanvasGradient {
    const grad = ctx.createRadialGradient(
        cx - r * 0.28,
        cy - r * 0.28,
        Math.max(1, r * 0.08),
        cx,
        cy,
        Math.max(2, r)
    );
    grad.addColorStop(0, highlight);
    grad.addColorStop(0.55, primary);
    grad.addColorStop(1, shadow);
    return grad;
}

function roundedPath(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}

function drawGlowingEye(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    rx: number,
    ry: number,
    color: string,
    anim: AnimState,
    slanted = 0
) {
    ctx.save();
    ctx.translate(x, y);
    if (slanted !== 0) {
        ctx.rotate(slanted);
    }

    if (anim.isDead) {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-rx, -ry * 0.5);
        ctx.lineTo(rx, ry * 0.5);
        ctx.moveTo(rx, -ry * 0.5);
        ctx.lineTo(-rx, ry * 0.5);
        ctx.stroke();
        ctx.restore();
        return;
    }

    if (anim.isStunned) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(rx, ry) * 0.9, 0, Math.PI * 1.65);
        ctx.stroke();
        ctx.restore();
        return;
    }

    // Dark socket outline
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx + 1.1, ry + 1.1, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eye glow halo during skills
    if (anim.isSkill) {
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx + 3.2, ry + 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // Iris
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Specular glint
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-rx * 0.3, -ry * 0.3, Math.max(0.9, rx * 0.32), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function drawBossCrown(
    ctx: CanvasRenderingContext2D,
    cx: number,
    y: number,
    width: number,
    height: number,
    accent: string,
    gemColor: string
) {
    ctx.save();
    ctx.translate(cx, y);
    const hw = width / 2;
    const grad = makeBodyGrad(ctx, -hw, -height, hw, 0, '#fef9c3', '#facc15', '#b45309');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 1.3;

    ctx.beginPath();
    ctx.moveTo(-hw * 0.85, 0);
    ctx.lineTo(-hw, -height * 0.85);
    ctx.lineTo(-hw * 0.42, -height * 0.45);
    ctx.lineTo(0, -height);
    ctx.lineTo(hw * 0.42, -height * 0.45);
    ctx.lineTo(hw, -height * 0.85);
    ctx.lineTo(hw * 0.85, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Center gem
    ctx.fillStyle = gemColor || accent;
    ctx.beginPath();
    ctx.arc(0, -height * 0.34, Math.max(2, width * 0.1), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();
}

function drawGroundShadowAndMagicCircle(
    ctx: CanvasRenderingContext2D,
    unit: AzitRenderableCombatUnit,
    visual: AzitMonsterVisualMeta,
    isBoss: boolean,
    anim: AnimState
) {
    const pal = visual.palette;
    const baseRx = isBoss ? 27 : Math.max(17, 15 * visual.scale);
    const floatFactor = anim.floatY < 0 ? Math.max(0.75, 1 + anim.floatY * 0.015) : 1;
    const rx = baseRx * floatFactor * (anim.isDead ? 1.25 : 1);
    const ry = rx * 0.38;

    // Soft multi-ring contact shadow
    ctx.save();
    const shadowGrad = ctx.createRadialGradient(0, 3, 2, 0, 3, rx);
    shadowGrad.addColorStop(0, 'rgba(9, 13, 22, 0.52)');
    shadowGrad.addColorStop(0.65, 'rgba(9, 13, 22, 0.25)');
    shadowGrad.addColorStop(1, 'rgba(9, 13, 22, 0)');
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.ellipse(0, 3, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (anim.isDead) return;

    // Boss or Rune Magic Circle
    if (isBoss || visual.features.hasRunes) {
        const ringR = baseRx + (isBoss ? 10 : 5);
        ctx.save();
        ctx.translate(0, 3);
        ctx.scale(1, 0.42);
        ctx.rotate(anim.t * (isBoss ? 0.9 : 0.55) * (unit.facing || 1));

        ctx.strokeStyle = pal.aura;
        ctx.globalAlpha = isBoss ? 0.62 + anim.breath * 0.14 : 0.36;
        ctx.lineWidth = isBoss ? 2.2 : 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.stroke();

        // Inner dashed rune ring
        ctx.setLineDash([6, 5]);
        ctx.strokeStyle = pal.glow;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, ringR * 0.76, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Geometric rune ticks
        const tickCount = isBoss ? 6 : 4;
        for (let i = 0; i < tickCount; i++) {
            const ang = (i / tickCount) * Math.PI * 2;
            ctx.fillStyle = pal.glow;
            ctx.beginPath();
            ctx.arc(Math.cos(ang) * ringR, Math.sin(ang) * ringR, isBoss ? 2.4 : 1.7, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    // Skill surge aura
    if (anim.isSkill) {
        const surgeColor = anim.isMainSkill ? pal.glow : pal.accent;
        ctx.save();
        ctx.globalAlpha = 0.28 + Math.sin(anim.t * 14) * 0.12;
        const auraGrad = ctx.createRadialGradient(0, -28, 4, 0, -28, baseRx * 1.65);
        auraGrad.addColorStop(0, surgeColor);
        auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(0, -28, baseRx * 1.65, 0, Math.PI * 2);
        ctx.fill();

        // Ground shockwave
        ctx.strokeStyle = surgeColor;
        ctx.lineWidth = 2.2;
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.ellipse(0, 3, baseRx + 11, (baseRx + 11) * 0.4, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }
}

function drawStunOverlay(ctx: CanvasRenderingContext2D, topY: number, anim: AnimState) {
    ctx.save();
    for (let i = 0; i < 3; i++) {
        const ang = anim.t * 5.2 + (i * Math.PI * 2) / 3;
        const sx = Math.cos(ang) * 16;
        const sy = topY + Math.sin(ang) * 4.5;
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 3.5);
        ctx.lineTo(sx + 1.4, sy - 1);
        ctx.lineTo(sx + 3.8, sy);
        ctx.lineTo(sx + 1.4, sy + 1);
        ctx.lineTo(sx, sy + 3.5);
        ctx.lineTo(sx - 1.4, sy + 1);
        ctx.lineTo(sx - 3.8, sy);
        ctx.lineTo(sx - 1.4, sy - 1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    }
    ctx.restore();
}

function drawSlimeMonster(
    ctx: CanvasRenderingContext2D,
    visual: AzitMonsterVisualMeta,
    isKing: boolean,
    isBoss: boolean,
    anim: AnimState
) {
    const pal = visual.palette;
    const w = isKing ? 34 : 23;
    const h = isKing ? 54 : 42;
    const squashX = anim.isDead
        ? 1.28
        : anim.isMoving
          ? 1 + Math.sin(anim.t * 11 + anim.seed) * 0.1
          : 1 + anim.breath * 0.055;
    const squashY = anim.isDead ? 0.45 : 1 / squashX;

    ctx.save();
    ctx.scale(squashX, squashY);

    // Outer translucent jelly dome
    const bodyGrad = makeRadialGrad(
        ctx,
        -w * 0.15,
        -h * 0.56,
        Math.max(w, h) * 0.9,
        pal.highlight,
        pal.primary,
        pal.shadow
    );
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = pal.shadow;
    ctx.lineWidth = 1.6;

    ctx.beginPath();
    ctx.moveTo(-w, 1);
    ctx.bezierCurveTo(-w * 1.06, -h * 0.62, -w * 0.68, -h, 0, -h);
    ctx.bezierCurveTo(w * 0.68, -h, w * 1.06, -h * 0.62, w, 1);
    if (isKing) {
        // Regal slime puddle skirt scallops
        ctx.quadraticCurveTo(w * 0.55, 5, 0, 2);
        ctx.quadraticCurveTo(-w * 0.55, 5, -w, 1);
    } else {
        ctx.quadraticCurveTo(0, 4, -w, 1);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner deep core & jewels
    ctx.save();
    ctx.globalAlpha = 0.52;
    if (isKing) {
        const jewels = [
            { x: -9, y: -22, r: 5.5, c: '#ef4444' },
            { x: 9, y: -19, r: 5, c: '#38bdf8' },
            { x: 0, y: -33, r: 6.5, c: '#facc15' },
        ];
        for (const j of jewels) {
            ctx.fillStyle = j.c;
            ctx.beginPath();
            ctx.arc(j.x, j.y + anim.breath * 1.5, j.r, 0, Math.PI * 2);
            ctx.fill();
        }
    } else {
        ctx.fillStyle = pal.secondary;
        ctx.beginPath();
        ctx.ellipse(0, -h * 0.42, w * 0.46, h * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();

    // Trapped floating bubbles inside slime
    ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
    const bubbleOffsets = [
        { x: -w * 0.42, y: -h * 0.48, r: 2.3 },
        { x: w * 0.45, y: -h * 0.34, r: 1.8 },
        { x: -w * 0.12, y: -h * 0.72, r: 2.1 },
    ];
    for (let i = 0; i < bubbleOffsets.length; i++) {
        const b = bubbleOffsets[i];
        const by = b.y + Math.sin(anim.t * 3 + i * 2) * 2;
        ctx.beginPath();
        ctx.arc(b.x, by, b.r * (isKing ? 1.2 : 1), 0, Math.PI * 2);
        ctx.fill();
    }

    // Top-left glossy specular crescent
    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(-w * 0.36, -h * 0.7, w * 0.22, h * 0.1, -0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Cute/fierce expressive eyes
    const eyeY = -h * 0.5;
    if (isKing) {
        drawGlowingEye(ctx, w * 0.08, eyeY, 3.6, 4.2, pal.eyeColor, anim, -0.15);
        drawGlowingEye(ctx, w * 0.44, eyeY, 3.6, 4.2, pal.eyeColor, anim, 0.15);
    } else {
        drawGlowingEye(ctx, w * 0.08, eyeY, 2.7, 3.2, pal.eyeColor, anim);
        drawGlowingEye(ctx, w * 0.42, eyeY, 2.7, 3.2, pal.eyeColor, anim);
        // Cheek blush
        ctx.fillStyle = 'rgba(244, 114, 182, 0.42)';
        ctx.beginPath();
        ctx.ellipse(-w * 0.02, eyeY + 5, 3, 1.7, 0, 0, Math.PI * 2);
        ctx.ellipse(w * 0.54, eyeY + 5, 3, 1.7, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    if (isKing || isBoss) {
        drawBossCrown(ctx, 0, -h - 2, isKing ? 26 : 20, isKing ? 16 : 12, pal.accent, '#ef4444');
    }

    ctx.restore();
}

function drawGoblinMonster(
    ctx: CanvasRenderingContext2D,
    visual: AzitMonsterVisualMeta,
    isChief: boolean,
    isBoss: boolean,
    anim: AnimState
) {
    const pal = visual.palette;
    const scale = isChief ? 1.12 : 0.96;

    ctx.save();
    ctx.scale(scale, scale);
    ctx.rotate(anim.lean);

    const stride = anim.isMoving ? Math.sin(anim.t * 11 + anim.seed) * 5 : 0;

    // Tattered cape or quiver on back
    if (isChief) {
        ctx.fillStyle = makeBodyGrad(ctx, -20, -45, -4, -6, pal.accent, '#7f1d1d', '#450a0a');
        ctx.strokeStyle = '#1f2937';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-6, -42);
        ctx.quadraticCurveTo(-22 - anim.sway * 2, -24, -18, -5);
        ctx.lineTo(-4, -8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    } else {
        // Quiver + feathered arrows
        ctx.save();
        ctx.translate(-10, -34);
        ctx.rotate(-0.35);
        ctx.fillStyle = '#78350f';
        ctx.strokeStyle = '#292524';
        ctx.lineWidth = 1.2;
        roundedPath(ctx, -3, -8, 6, 16, 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fca5a5';
        ctx.fillRect(-2, -12, 1.6, 5);
        ctx.fillRect(1, -11, 1.6, 4);
        ctx.restore();
    }

    // Legs & boots
    for (const leg of [
        { x: -7 - stride * 0.5, dark: true },
        { x: 6 + stride * 0.5, dark: false },
    ]) {
        ctx.fillStyle = leg.dark ? pal.shadow : pal.secondary;
        ctx.strokeStyle = '#1a2e05';
        ctx.lineWidth = 1.3;
        roundedPath(ctx, leg.x - 4, -18, 8, 13, 3);
        ctx.fill();
        ctx.stroke();
        // Boot
        ctx.fillStyle = '#451a03';
        roundedPath(ctx, leg.x - 4.5, -7, 10, 8, 3);
        ctx.fill();
        ctx.stroke();
    }

    // Muscular torso + armor harness
    ctx.fillStyle = makeBodyGrad(ctx, -13, -44, 13, -16, pal.highlight, pal.primary, pal.shadow);
    ctx.strokeStyle = '#1a2e05';
    ctx.lineWidth = 1.5;
    roundedPath(ctx, -13, -43, 26, 27, 8);
    ctx.fill();
    ctx.stroke();

    // War paint on Chief chest or leather strap on Scout
    if (isChief) {
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-6, -37);
        ctx.lineTo(0, -31);
        ctx.lineTo(6, -37);
        ctx.stroke();
    } else {
        ctx.strokeStyle = pal.armor;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-11, -40);
        ctx.lineTo(10, -20);
        ctx.stroke();
    }

    // Belt + buckle
    ctx.fillStyle = '#451a03';
    ctx.fillRect(-13, -22, 26, 5);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-2, -22, 6, 5);

    // Spiked Iron Pauldrons for Chief
    if (isChief) {
        for (const px of [-13, 12]) {
            ctx.fillStyle = makeRadialGrad(ctx, px, -39, 8, '#cbd5e1', '#64748b', '#1e293b');
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.arc(px, -39, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            // Spike
            ctx.fillStyle = '#e2e8f0';
            ctx.beginPath();
            ctx.moveTo(px - 2.5, -45);
            ctx.lineTo(px, -53);
            ctx.lineTo(px + 2.5, -45);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }
    }

    // Pointed goblin ears
    ctx.fillStyle = pal.primary;
    ctx.strokeStyle = '#1a2e05';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-10, -52);
    ctx.lineTo(-24, -59);
    ctx.lineTo(-10, -45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.fillStyle = makeRadialGrad(ctx, 1, -51, 14, pal.highlight, pal.primary, pal.shadow);
    ctx.beginPath();
    ctx.ellipse(1, -51, 13, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Headgear: scout bandana/hood vs chief horned iron helm
    if (isChief) {
        ctx.fillStyle = makeBodyGrad(ctx, -12, -65, 13, -52, '#cbd5e1', '#475569', '#0f172a');
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(1, -54, 13.5, Math.PI * 1.02, Math.PI * -0.02);
        ctx.lineTo(13, -52);
        ctx.lineTo(3, -49);
        ctx.lineTo(-12, -52);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Twin curved horns
        ctx.fillStyle = makeBodyGrad(ctx, -8, -72, 0, -58, '#fef3c7', '#d6d3d1', '#57534e');
        for (const dir of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(dir * 9, -60);
            ctx.quadraticCurveTo(dir * 18, -68, dir * 13, -76);
            ctx.quadraticCurveTo(dir * 10, -67, dir * 5, -62);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }
    } else {
        // Feathered bandana
        ctx.fillStyle = pal.accent;
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, -55, 12.5, Math.PI * 1.05, Math.PI * -0.05);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Feather
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.ellipse(-10, -64, 2.5, 6.5, -0.5, 0, Math.PI * 2);
        ctx.fill();
    }

    // Glowing eyes + fangs
    drawGlowingEye(ctx, 1, -50, 2.6, 2.6, pal.eyeColor, anim, 0.16);
    drawGlowingEye(ctx, 8.5, -50, 2.6, 2.6, pal.eyeColor, anim, -0.1);
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.moveTo(2, -43);
    ctx.lineTo(3.8, -46.5);
    ctx.lineTo(5.5, -43);
    ctx.moveTo(8, -43);
    ctx.lineTo(9.5, -46.5);
    ctx.lineTo(11, -43);
    ctx.fill();

    // Weapon arm
    ctx.save();
    ctx.translate(10, -34);
    ctx.rotate(anim.isAttacking ? anim.swing : anim.isSkill ? -0.7 : 0.12 + anim.breath * 0.06);
    if (isChief) {
        // Jagged bone-studded cleaver
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-2, -16, 4, 20);
        ctx.fillStyle = makeBodyGrad(ctx, 0, -28, 14, -6, '#f8fafc', '#94a3b8', '#334155');
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(1, -28);
        ctx.lineTo(15, -24);
        ctx.lineTo(12, -16);
        ctx.lineTo(14, -9);
        ctx.lineTo(1, -6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    } else {
        // Recurve bow + arrow
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(3, 0, 14, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.stroke();
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(4, -14);
        ctx.lineTo(1, 0);
        ctx.lineTo(4, 14);
        ctx.stroke();
        // Arrow
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(1, 0);
        ctx.lineTo(18, 0);
        ctx.stroke();
    }
    ctx.restore();

    if (isBoss && !isChief) {
        drawBossCrown(ctx, 0, -67, 18, 11, pal.accent, '#f97316');
    }

    ctx.restore();
}

function drawSkeletonMonster(
    ctx: CanvasRenderingContext2D,
    visual: AzitMonsterVisualMeta,
    isBoss: boolean,
    anim: AnimState
) {
    const pal = visual.palette;
    const scale = isBoss ? 1.14 : 1.0;

    ctx.save();
    ctx.scale(scale, scale);
    ctx.rotate(anim.lean);
    const stride = anim.isMoving ? Math.sin(anim.t * 10 + anim.seed) * 4.5 : 0;
    const idleBob = anim.isDead ? 0 : anim.breath * 1.8;
    const idleSway = anim.isDead ? 0 : anim.sway * 1.4;

    // Articulated leg bones + greaves
    for (const leg of [
        { x: -6 - stride * 0.45 },
        { x: 6 + stride * 0.45 },
    ]) {
        ctx.fillStyle = pal.secondary;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.fillRect(leg.x - 2, -20, 4, 14);
        ctx.strokeRect(leg.x - 2, -20, 4, 14);
        // Iron greave
        ctx.fillStyle = pal.armor;
        roundedPath(ctx, leg.x - 4, -9, 8, 9, 2);
        ctx.fill();
        ctx.stroke();
    }

    // Tattered crimson loincloth
    ctx.fillStyle = makeBodyGrad(ctx, -10, -24, 10, -10, '#ef4444', pal.accent, '#450a0a');
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-9, -24);
    ctx.lineTo(9, -24);
    ctx.lineTo(11 + idleSway * 0.4, -11);
    ctx.lineTo(3 + idleSway * 0.3, -15);
    ctx.lineTo(idleSway * 0.2, -9);
    ctx.lineTo(-4 + idleSway * 0.3, -14);
    ctx.lineTo(-10 + idleSway * 0.4, -11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Upper skeleton body (subtle breathing & sway)
    ctx.save();
    ctx.translate(idleSway * 0.35, idleBob * 0.65);

    // Spine & layered ribcage over dark necrotic core
    ctx.fillStyle = '#0f172a';
    roundedPath(ctx, -10, -45, 20, 22, 6);
    ctx.fill();
    ctx.fillStyle = pal.primary;
    ctx.strokeStyle = pal.shadow;
    ctx.lineWidth = 1.1;
    // Spine
    ctx.fillRect(-2, -45, 4, 22);
    // Ribs
    for (let r = 0; r < 3; r++) {
        const ry = -42 + r * 6;
        roundedPath(ctx, -11, ry, 22, 3.6, 2);
        ctx.fill();
        ctx.stroke();
    }

    // Iron-rimmed shoulder pauldrons
    for (const sx of [-13, 13]) {
        ctx.fillStyle = makeRadialGrad(ctx, sx, -42, 7, '#cbd5e1', pal.armor, '#0f172a');
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(sx, -42, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }

    // Articulated skull + jaw
    ctx.save();
    ctx.translate(idleSway * 0.25, idleBob * 0.35);
    ctx.fillStyle = makeRadialGrad(ctx, 1, -56, 13, pal.highlight, pal.primary, pal.secondary);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(1, -57, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Jaw / teeth
    roundedPath(ctx, -5, -50, 13, 7, 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    for (let tx = -2; tx <= 5; tx += 3) {
        ctx.beginPath();
        ctx.moveTo(tx, -49);
        ctx.lineTo(tx, -44);
        ctx.stroke();
    }

    // Glowing socket embers
    drawGlowingEye(ctx, 0, -56, 2.7, 2.9, pal.eyeColor, anim);
    drawGlowingEye(ctx, 7.5, -56, 2.7, 2.9, pal.eyeColor, anim);

    if (isBoss) {
        drawBossCrown(ctx, 1, -69, 20, 12, pal.accent, '#38bdf8');
    }
    ctx.restore();

    // Cracked iron-rimmed bone shield in front
    ctx.save();
    ctx.translate(12 + idleSway * 0.35, -31 + idleBob * 0.25);
    ctx.rotate(anim.isDead ? 0 : anim.sway * 0.06);
    ctx.fillStyle = makeBodyGrad(ctx, -6, -12, 6, 12, '#cbd5e1', '#475569', '#0f172a');
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-6, -12);
    ctx.lineTo(6, -12);
    ctx.lineTo(7, 4);
    ctx.lineTo(0, 13);
    ctx.lineTo(-7, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Shield crack
    ctx.strokeStyle = pal.glow;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-2, -6);
    ctx.lineTo(2, -1);
    ctx.lineTo(-1, 5);
    ctx.stroke();
    ctx.restore();

    // Notched gladius on weapon arm
    ctx.save();
    ctx.translate(-9 + idleSway * 0.2, -37 + idleBob * 0.2);
    ctx.rotate(
        anim.isAttacking
            ? anim.swing - 0.5
            : anim.isSkill
              ? -0.9
              : -0.35 + (anim.isDead ? 0 : anim.breath * 0.09 + anim.sway * 0.05)
    );
    ctx.fillStyle = makeBodyGrad(ctx, -3, -24, 3, 0, '#f8fafc', pal.weapon, '#475569');
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-2.5, 0);
    ctx.lineTo(-3, -20);
    ctx.lineTo(0, -26);
    ctx.lineTo(3, -20);
    ctx.lineTo(2.5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-5, -2, 10, 3);
    ctx.restore();

    ctx.restore();
    ctx.restore();
}

function drawSpiritMonster(
    ctx: CanvasRenderingContext2D,
    visual: AzitMonsterVisualMeta,
    isQueen: boolean,
    isBoss: boolean,
    anim: AnimState
) {
    const pal = visual.palette;
    const scale = isQueen ? 1.18 : 1.0;

    ctx.save();
    ctx.scale(scale, scale);

    // Iridescent butterfly/petal wings for Forest Queen
    if (isQueen) {
        const wingBeat = Math.sin(anim.t * 6.5) * 0.14;
        for (const dir of [-1, 1]) {
            ctx.save();
            ctx.translate(dir * 6, -40);
            ctx.rotate(dir * (0.25 + wingBeat));
            ctx.globalAlpha = 0.8;
            const wGrad = makeBodyGrad(ctx, 0, -24, dir * 28, 12, '#a7f3d0', pal.primary, pal.accent);
            ctx.fillStyle = wGrad;
            ctx.strokeStyle = '#065f46';
            ctx.lineWidth = 1.2;
            // Upper petal wing
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.bezierCurveTo(dir * 20, -28, dir * 34, -14, dir * 24, 4);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            // Lower petal wing
            ctx.beginPath();
            ctx.moveTo(0, 4);
            ctx.bezierCurveTo(dir * 22, 6, dir * 24, 22, dir * 6, 18);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }
    }

    // Trailing wisp tails
    for (let i = 0; i < 3; i++) {
        const wx = -6 + i * 6 + Math.sin(anim.t * 4 + i) * 3;
        ctx.save();
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = pal.glow;
        ctx.beginPath();
        ctx.moveTo(wx - 4, -14);
        ctx.quadraticCurveTo(wx - 6 + anim.sway * 4, -2, wx, 4);
        ctx.quadraticCurveTo(wx + 5, -3, wx + 4, -14);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    // Swirling layered ectoplasm gown / robes
    const robeGrad = makeBodyGrad(ctx, -16, -64, 16, -6, pal.highlight, pal.primary, pal.shadow);
    ctx.fillStyle = robeGrad;
    ctx.strokeStyle = pal.shadow;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -64);
    ctx.bezierCurveTo(18, -50, 20, -24, 15, -7);
    ctx.quadraticCurveTo(6, -1, 0, -5);
    ctx.quadraticCurveTo(-6, -1, -15, -7);
    ctx.bezierCurveTo(-20, -24, -18, -50, 0, -64);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Swirling mist ribbon & wispy arms
    ctx.save();
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 2.2;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(-14, -36);
    ctx.quadraticCurveTo(0, -26 + anim.sway * 3, 15, -34);
    ctx.stroke();
    // Misty cloak collar / hood rim
    ctx.strokeStyle = pal.highlight;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, -49, 12, Math.PI * 0.9, Math.PI * 0.1, true);
    ctx.stroke();
    ctx.restore();

    // Inner luminous core
    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = makeRadialGrad(ctx, 0, -32, 9, '#ffffff', pal.glow, pal.primary);
    ctx.beginPath();
    ctx.ellipse(0, -32, 6.5, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Hood / Face
    ctx.fillStyle = pal.secondary;
    ctx.beginPath();
    ctx.arc(0, -50, 10.5, 0, Math.PI * 2);
    ctx.fill();

    drawGlowingEye(ctx, -1.5, -50, 2.5, 3.0, pal.eyeColor, anim);
    drawGlowingEye(ctx, 5.5, -50, 2.5, 3.0, pal.eyeColor, anim);

    // Blossom & antler tiara for Queen
    if (isQueen) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-6, -60);
        ctx.quadraticCurveTo(-12, -70, -8, -74);
        ctx.moveTo(6, -60);
        ctx.quadraticCurveTo(12, -70, 8, -74);
        ctx.stroke();
        // Center blossom
        ctx.fillStyle = pal.accent;
        ctx.beginPath();
        ctx.arc(0, -63, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(0, -63, 1.8, 0, Math.PI * 2);
        ctx.fill();

        // Blooming nature staff
        ctx.save();
        ctx.translate(14, -32);
        ctx.rotate(anim.isAttacking ? anim.swing * 0.6 : 0.15);
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(0, 18);
        ctx.lineTo(0, -22);
        ctx.stroke();
        ctx.fillStyle = pal.accent;
        ctx.beginPath();
        ctx.arc(0, -25, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(0, -25, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    } else {
        // 2 orbiting spirit lanterns
        for (let i = 0; i < 2; i++) {
            const ang = anim.t * 3.2 + i * Math.PI;
            const lx = Math.cos(ang) * 19;
            const ly = -34 + Math.sin(ang) * 7;
            ctx.fillStyle = pal.glow;
            ctx.beginPath();
            ctx.arc(lx, ly, 3.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(lx, ly, 1.5, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    if (isBoss && !isQueen) {
        drawBossCrown(ctx, 0, -66, 18, 11, pal.accent, '#5eead4');
    }

    ctx.restore();
}

function drawTreantMonster(
    ctx: CanvasRenderingContext2D,
    visual: AzitMonsterVisualMeta,
    isBoss: boolean,
    anim: AnimState
) {
    const pal = visual.palette;

    ctx.save();
    ctx.rotate(anim.lean * 0.7);
    const stride = anim.isMoving ? Math.sin(anim.t * 8 + anim.seed) * 4 : 0;

    // Root-claw legs
    for (const lx of [-10 - stride * 0.4, 10 + stride * 0.4]) {
        ctx.fillStyle = makeBodyGrad(ctx, lx - 6, -20, lx + 6, 2, pal.highlight, pal.primary, pal.shadow);
        ctx.strokeStyle = pal.shadow;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(lx - 6, -18);
        ctx.lineTo(lx + 6, -18);
        ctx.lineTo(lx + 9, 2);
        ctx.lineTo(lx - 9, 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    }

    // Gnarled bark torso
    ctx.fillStyle = makeBodyGrad(ctx, -20, -60, 20, -14, pal.highlight, pal.primary, pal.shadow);
    ctx.strokeStyle = pal.shadow;
    ctx.lineWidth = 1.7;
    roundedPath(ctx, -19, -58, 38, 44, 10);
    ctx.fill();
    ctx.stroke();

    // Bark grain & glowing amber rune crystal on chest
    ctx.strokeStyle = pal.glow;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-10, -44);
    ctx.lineTo(-4, -34);
    ctx.lineTo(0, -26);
    ctx.moveTo(10, -44);
    ctx.lineTo(4, -34);
    ctx.stroke();

    ctx.fillStyle = makeRadialGrad(ctx, 0, -33, 6.5, '#fef9c3', pal.glow, '#b45309');
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, -39);
    ctx.lineTo(5, -33);
    ctx.lineTo(0, -27);
    ctx.lineTo(-5, -33);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Mossy shoulder tufts
    for (const mx of [-17, 17]) {
        ctx.fillStyle = makeRadialGrad(ctx, mx, -51, 6, pal.accent, pal.secondary, '#052e16');
        ctx.beginPath();
        ctx.arc(mx, -51, 5.5, 0, Math.PI * 2);
        ctx.fill();
    }

    // Asymmetrical wooden horns / branches
    ctx.strokeStyle = pal.primary;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12, -55);
    ctx.lineTo(-23, -72);
    ctx.moveTo(-18, -64);
    ctx.lineTo(-27, -62);
    ctx.moveTo(12, -55);
    ctx.lineTo(22, -74);
    ctx.stroke();

    // Lush multi-lobed leafy canopy crown
    const foliage = [
        { x: -12, y: -65, r: 12 },
        { x: 11, y: -64, r: 11 },
        { x: 0, y: -71, r: 14 },
    ];
    for (const f of foliage) {
        ctx.fillStyle = makeRadialGrad(ctx, f.x, f.y, f.r, pal.accent, pal.secondary, '#052e16');
        ctx.strokeStyle = '#052e16';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }

    // Glowing amber eyes
    drawGlowingEye(ctx, -2, -47, 3.0, 3.2, pal.eyeColor, anim, -0.1);
    drawGlowingEye(ctx, 8, -47, 3.0, 3.2, pal.eyeColor, anim, 0.1);

    // Root-claw arms
    ctx.save();
    ctx.translate(18, -42);
    ctx.rotate(anim.isAttacking ? anim.swing * 0.7 : 0.1 + anim.breath * 0.08);
    ctx.fillStyle = makeBodyGrad(ctx, -4, -6, 12, 24, pal.highlight, pal.primary, pal.shadow);
    ctx.strokeStyle = pal.shadow;
    ctx.lineWidth = 1.5;
    roundedPath(ctx, -5, -4, 13, 24, 5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    if (isBoss) {
        drawBossCrown(ctx, 0, -83, 22, 13, pal.accent, '#facc15');
    }

    ctx.restore();
}

function drawGolemMonster(
    ctx: CanvasRenderingContext2D,
    visual: AzitMonsterVisualMeta,
    isBoss: boolean,
    anim: AnimState
) {
    const pal = visual.palette;
    const scale = isBoss ? 1.06 : 0.94;

    ctx.save();
    ctx.scale(scale, scale);
    ctx.rotate(anim.lean * 0.5);

    // Massive stone pillar legs
    for (const lx of [-13, 13]) {
        ctx.fillStyle = makeBodyGrad(ctx, lx - 8, -24, lx + 8, 2, pal.highlight, pal.secondary, pal.shadow);
        ctx.strokeStyle = pal.shadow;
        ctx.lineWidth = 1.7;
        roundedPath(ctx, lx - 8, -22, 16, 23, 4);
        ctx.fill();
        ctx.stroke();
    }

    // Faceted monolithic stone torso
    ctx.fillStyle = makeBodyGrad(ctx, -24, -66, 24, -18, pal.highlight, pal.primary, pal.shadow);
    ctx.strokeStyle = pal.shadow;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-22, -60);
    ctx.lineTo(0, -68);
    ctx.lineTo(22, -60);
    ctx.lineTo(26, -34);
    ctx.lineTo(17, -18);
    ctx.lineTo(-17, -18);
    ctx.lineTo(-26, -34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing rune fissures
    ctx.strokeStyle = pal.glow;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-16, -50);
    ctx.lineTo(-9, -42);
    ctx.lineTo(-13, -30);
    ctx.moveTo(16, -50);
    ctx.lineTo(9, -42);
    ctx.lineTo(13, -30);
    ctx.stroke();

    // Radiant crystal chest core
    ctx.fillStyle = makeRadialGrad(ctx, 0, -40, 9, '#ffffff', pal.glow, pal.accent);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -50);
    ctx.lineTo(8, -40);
    ctx.lineTo(0, -30);
    ctx.lineTo(-8, -40);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Stone head crest
    ctx.fillStyle = makeBodyGrad(ctx, -11, -78, 11, -60, pal.highlight, pal.primary, pal.shadow);
    roundedPath(ctx, -11, -76, 22, 16, 4);
    ctx.fill();
    ctx.stroke();

    // Glowing visor eye
    drawGlowingEye(ctx, 2, -68, 4.5, 2.2, pal.eyeColor, anim);

    // Floating orbiting shoulder monoliths
    for (const dir of [-1, 1]) {
        const oy = -60 + Math.sin(anim.t * 3.5 + dir) * 3.5;
        ctx.fillStyle = makeBodyGrad(ctx, dir * 24 - 6, oy - 10, dir * 24 + 6, oy + 10, pal.highlight, pal.armor, pal.shadow);
        ctx.strokeStyle = pal.shadow;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(dir * 26, oy - 11);
        ctx.lineTo(dir * 32, oy);
        ctx.lineTo(dir * 26, oy + 11);
        ctx.lineTo(dir * 20, oy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    }

    // Heavy rune-etched gauntlets
    ctx.save();
    ctx.translate(22, -38);
    ctx.rotate(anim.isAttacking ? anim.swing * 0.65 : anim.breath * 0.05);
    ctx.fillStyle = makeBodyGrad(ctx, -6, -6, 12, 22, pal.highlight, pal.primary, pal.shadow);
    ctx.strokeStyle = pal.shadow;
    ctx.lineWidth = 1.6;
    roundedPath(ctx, -6, -4, 16, 22, 4);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = pal.glow;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-2, 4, 8, 8);
    ctx.restore();

    if (isBoss) {
        drawBossCrown(ctx, 0, -78, 20, 12, pal.accent, '#38bdf8');
    }

    ctx.restore();
}

function drawDarkKnightMonster(
    ctx: CanvasRenderingContext2D,
    visual: AzitMonsterVisualMeta,
    isBoss: boolean,
    anim: AnimState
) {
    const pal = visual.palette;
    const scale = isBoss ? 1.12 : 1.0;

    ctx.save();
    ctx.scale(scale, scale);
    ctx.rotate(anim.lean);
    const stride = anim.isMoving ? Math.sin(anim.t * 10 + anim.seed) * 4.5 : 0;

    // Billowing tattered dark cloak
    ctx.fillStyle = makeBodyGrad(ctx, -24, -52, -4, -2, pal.primary, pal.secondary, '#090d16');
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-6, -48);
    ctx.quadraticCurveTo(-28 - anim.sway * 3, -24, -22, -2);
    ctx.lineTo(-12, -7);
    ctx.lineTo(-7, -2);
    ctx.lineTo(-2, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Armored greaves
    for (const lx of [-7 - stride * 0.45, 7 + stride * 0.45]) {
        ctx.fillStyle = makeBodyGrad(ctx, lx - 5, -20, lx + 5, 2, pal.highlight, pal.armor, '#090d16');
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1.4;
        roundedPath(ctx, lx - 5, -20, 10, 21, 3);
        ctx.fill();
        ctx.stroke();
    }

    // Obsidian breastplate + silver-indigo rim + crimson trim
    ctx.fillStyle = makeBodyGrad(ctx, -15, -49, 15, -18, pal.highlight, pal.armor, '#090d16');
    ctx.strokeStyle = '#818cf8';
    ctx.lineWidth = 1.4;
    roundedPath(ctx, -15, -48, 30, 30, 7);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-10, -44);
    ctx.lineTo(0, -32);
    ctx.lineTo(10, -44);
    ctx.stroke();

    // Pauldrons with crisp metallic rim
    for (const px of [-15, 14]) {
        ctx.fillStyle = makeRadialGrad(ctx, px, -44, 8, '#c7d2fe', pal.primary, '#090d16');
        ctx.strokeStyle = '#a5b4fc';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(px, -44, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }

    // Horned Greathelm with metallic rim
    ctx.fillStyle = makeBodyGrad(ctx, -11, -69, 11, -47, '#a5b4fc', pal.secondary, '#090d16');
    ctx.strokeStyle = '#818cf8';
    ctx.lineWidth = 1.4;
    roundedPath(ctx, -11, -67, 22, 20, 6);
    ctx.fill();
    ctx.stroke();

    // Swept obsidian horns
    ctx.fillStyle = pal.accent;
    for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(dir * 8, -64);
        ctx.quadraticCurveTo(dir * 18, -72, dir * 13, -78);
        ctx.quadraticCurveTo(dir * 9, -69, dir * 5, -66);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    }

    // Glowing visor slit
    ctx.fillStyle = '#090d16';
    ctx.fillRect(-3, -58, 13, 4);
    ctx.fillStyle = pal.eyeColor;
    ctx.fillRect(-1, -57, 10, 2.2);

    // Runed Greatsword
    ctx.save();
    ctx.translate(14, -36);
    ctx.rotate(anim.isAttacking ? anim.swing : anim.isSkill ? -1.0 : -0.45);
    ctx.fillStyle = makeBodyGrad(ctx, -3, -34, 4, 0, '#f8fafc', '#94a3b8', '#1e293b');
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-3, 0);
    ctx.lineTo(-3.5, -28);
    ctx.lineTo(0, -35);
    ctx.lineTo(3.5, -28);
    ctx.lineTo(3, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Glowing sword rune line
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(0, -24);
    ctx.stroke();
    // Crossguard
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-6, -2, 12, 3.2);
    ctx.restore();

    // Spiked Tower Shield
    ctx.save();
    ctx.translate(-12, -32);
    ctx.fillStyle = makeBodyGrad(ctx, -6, -15, 6, 15, pal.highlight, pal.armor, '#090d16');
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-7, -14);
    ctx.lineTo(7, -14);
    ctx.lineTo(7, 6);
    ctx.lineTo(0, 15);
    ctx.lineTo(-7, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-3.5, -9, 7, 13);
    ctx.restore();

    if (isBoss) {
        drawBossCrown(ctx, 0, -73, 20, 12, pal.accent, '#f43f5e');
    }

    ctx.restore();
}

function drawFlameMageMonster(
    ctx: CanvasRenderingContext2D,
    visual: AzitMonsterVisualMeta,
    isBoss: boolean,
    anim: AnimState
) {
    const pal = visual.palette;

    ctx.save();
    ctx.rotate(anim.lean * 0.5);

    // Layered crimson-gold archmage robes
    ctx.fillStyle = makeBodyGrad(ctx, -18, -56, 18, -2, pal.highlight, pal.primary, pal.shadow);
    ctx.strokeStyle = pal.shadow;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-9, -48);
    ctx.lineTo(9, -48);
    ctx.quadraticCurveTo(21, -24, 17, -2);
    ctx.quadraticCurveTo(0, 3, -17, -2);
    ctx.quadraticCurveTo(-21, -24, -9, -48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gold filigree center sash
    ctx.fillStyle = pal.accent;
    ctx.fillRect(-3.5, -47, 7, 45);
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(-3.5, -47, 7, 45);

    // Ornate mantle
    ctx.fillStyle = makeBodyGrad(ctx, -15, -52, 15, -40, '#f59e0b', pal.armor, pal.shadow);
    ctx.beginPath();
    ctx.moveTo(-16, -46);
    ctx.lineTo(0, -37);
    ctx.lineTo(16, -46);
    ctx.lineTo(10, -52);
    ctx.lineTo(-10, -52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pointed horned archmage hood
    ctx.fillStyle = makeBodyGrad(ctx, -12, -74, 12, -48, pal.highlight, pal.secondary, '#090d16');
    ctx.strokeStyle = pal.shadow;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-13, -49);
    ctx.quadraticCurveTo(-11, -68, -4, -75);
    ctx.lineTo(4, -70);
    ctx.quadraticCurveTo(13, -64, 13, -49);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Shadowed hood cavity + blazing eyes
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.arc(1, -55, 8.5, 0, Math.PI * 2);
    ctx.fill();
    drawGlowingEye(ctx, -1, -55, 2.5, 2.6, pal.eyeColor, anim, -0.15);
    drawGlowingEye(ctx, 5.5, -55, 2.5, 2.6, pal.eyeColor, anim, 0.15);

    // Floating burning grimoire
    const bookY = -36 + Math.sin(anim.t * 4) * 2.5;
    ctx.save();
    ctx.translate(-19, bookY);
    ctx.rotate(-0.2);
    ctx.fillStyle = '#7f1d1d';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.1;
    roundedPath(ctx, -6, -7, 12, 14, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(-4, -5, 8, 10);
    ctx.restore();

    // Blazing phoenix-head staff
    ctx.save();
    ctx.translate(16, -34);
    ctx.rotate(anim.isAttacking ? anim.swing * 0.7 : 0.14);
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(0, 24);
    ctx.lineTo(0, -24);
    ctx.stroke();
    // Phoenix head ring + flame orb
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -27, 6.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = makeRadialGrad(ctx, 0, -27, 6, '#ffffff', '#fde047', '#ef4444');
    ctx.beginPath();
    ctx.arc(0, -27, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2 orbiting fireballs
    for (let i = 0; i < 2; i++) {
        const ang = anim.t * 3.8 + i * Math.PI;
        const fx = Math.cos(ang) * 22;
        const fy = -44 + Math.sin(ang) * 7;
        ctx.fillStyle = makeRadialGrad(ctx, fx, fy, 4.5, '#fef9c3', '#f97316', '#dc2626');
        ctx.beginPath();
        ctx.arc(fx, fy, 4.2, 0, Math.PI * 2);
        ctx.fill();
    }

    if (isBoss) {
        drawBossCrown(ctx, 0, -76, 18, 11, pal.accent, '#fde047');
    }

    ctx.restore();
}

function drawWyvernOrDragonMonster(
    ctx: CanvasRenderingContext2D,
    visual: AzitMonsterVisualMeta,
    kind: 'wyvern' | 'dragon' | 'vera',
    isBoss: boolean,
    anim: AnimState
) {
    const pal = visual.palette;
    const scale = kind === 'vera' ? 1.12 : kind === 'dragon' ? 1.14 : isBoss ? 1.05 : 0.94;
    const flap = Math.sin(anim.t * (anim.isMoving ? 9 : 4.5) + anim.seed) * (anim.isSkill ? 9 : 6);

    ctx.save();
    ctx.scale(scale, scale);
    ctx.rotate(anim.lean * 0.5);

    // Abyss Vera floating cracked halo behind head
    if (kind === 'vera') {
        ctx.save();
        ctx.translate(0, -60);
        ctx.rotate(anim.t * 0.5);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0.2, Math.PI * 0.85);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 22, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
        ctx.strokeStyle = pal.glow;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }

    // Barbed sweeping tail for wyvern / dragon
    if (kind === 'wyvern' || kind === 'dragon') {
        ctx.save();
        ctx.fillStyle = makeBodyGrad(ctx, -38, -20, -6, -4, pal.primary, pal.secondary, pal.shadow);
        ctx.strokeStyle = pal.shadow;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-8, -18);
        ctx.quadraticCurveTo(-28, -8 + anim.sway * 3, -38, -24 + anim.sway * 4);
        ctx.lineTo(-32, -28 + anim.sway * 4);
        ctx.quadraticCurveTo(-22, -16 + anim.sway * 3, -6, -24);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }

    // Multi-segment Wings
    const drawWing = (dir: -1 | 1) => {
        ctx.save();
        ctx.translate(dir * 6, -44);
        const wingGrad = makeBodyGrad(
            ctx,
            0,
            -32,
            dir * 38,
            10,
            pal.highlight,
            pal.primary,
            pal.shadow
        );
        ctx.fillStyle = wingGrad;
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1.5;

        if (kind === 'vera') {
            // Triple-tiered celestial/void wings
            for (let tier = 0; tier < 3; tier++) {
                const ty = -10 + tier * 10;
                const span = 38 - tier * 7;
                ctx.beginPath();
                ctx.moveTo(0, ty * 0.4);
                ctx.bezierCurveTo(
                    dir * span * 0.55,
                    ty - 22 + flap * (1 - tier * 0.2),
                    dir * span,
                    ty - 10 + flap,
                    dir * span * 0.72,
                    ty + 10
                );
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
            }
        } else {
            // Curved scalloped dragon/wyvern membrane wings with bone struts & wing claw
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.quadraticCurveTo(dir * 14, -26 + flap * 0.7, dir * 24, -32 + flap);
            ctx.quadraticCurveTo(dir * 36, -28 + flap * 1.1, dir * 42, -16 + flap);
            ctx.quadraticCurveTo(dir * 32, -10 + flap * 0.6, dir * 32, -2 + flap * 0.4);
            ctx.quadraticCurveTo(dir * 22, -4, dir * 20, 4);
            ctx.quadraticCurveTo(dir * 12, -2, dir * 6, 2);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Wing bone struts & tip claw
            ctx.strokeStyle = pal.accent;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(dir * 24, -32 + flap);
            ctx.moveTo(dir * 24, -32 + flap);
            ctx.lineTo(dir * 32, -2 + flap * 0.4);
            ctx.moveTo(dir * 24, -32 + flap);
            ctx.lineTo(dir * 20, 4);
            ctx.stroke();

            // Wing joint claw
            ctx.fillStyle = '#fef3c7';
            ctx.beginPath();
            ctx.moveTo(dir * 24, -32 + flap);
            ctx.lineTo(dir * 27, -37 + flap);
            ctx.lineTo(dir * 21, -33 + flap);
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();
    };
    drawWing(-1);
    drawWing(1);

    // Legs / Claws (or crystalline mantle tail for floating Vera)
    if (kind === 'vera') {
        ctx.fillStyle = makeBodyGrad(ctx, -16, -34, 16, 0, pal.highlight, pal.secondary, '#090d16');
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-14, -30);
        ctx.lineTo(14, -30);
        ctx.lineTo(10, -4);
        ctx.lineTo(0, 2);
        ctx.lineTo(-10, -4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    } else {
        for (const lx of [-10, 10]) {
            ctx.fillStyle = makeBodyGrad(ctx, lx - 5, -20, lx + 5, 2, pal.primary, pal.secondary, '#090d16');
            ctx.strokeStyle = '#090d16';
            ctx.lineWidth = 1.4;
            roundedPath(ctx, lx - 5, -20, 10, 19, 4);
            ctx.fill();
            ctx.stroke();
            // Talons
            ctx.fillStyle = '#fef3c7';
            for (const tx of [-3, 0, 3]) {
                ctx.beginPath();
                ctx.moveTo(lx + tx - 1.2, -1);
                ctx.lineTo(lx + tx, 3);
                ctx.lineTo(lx + tx + 1.2, -1);
                ctx.closePath();
                ctx.fill();
            }
        }
    }

    // Sculpted Armored / Scaled Torso
    ctx.fillStyle = makeBodyGrad(ctx, -17, -54, 17, -14, pal.highlight, pal.primary, pal.shadow);
    ctx.strokeStyle = kind === 'dragon' ? '#ef4444' : '#090d16';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-11, -52);
    ctx.quadraticCurveTo(0, -56, 11, -52);
    ctx.bezierCurveTo(18, -42, 18, -22, 12, -15);
    ctx.quadraticCurveTo(0, -11, -12, -15);
    ctx.bezierCurveTo(-18, -22, -18, -42, -11, -52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Magma chest fissures (Dragon) or Crystalline chest sigil (Vera) or Armored Belly plates (Wyvern)
    if (kind === 'dragon') {
        ctx.fillStyle = '#450a0a';
        ctx.beginPath();
        ctx.ellipse(0, -33, 9, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-6, -42);
        ctx.lineTo(0, -33);
        ctx.lineTo(6, -42);
        ctx.moveTo(0, -33);
        ctx.lineTo(0, -21);
        ctx.moveTo(-4, -29);
        ctx.lineTo(4, -29);
        ctx.stroke();
    } else if (kind === 'vera') {
        ctx.fillStyle = makeRadialGrad(ctx, 0, -35, 8, '#ffffff', pal.glow, pal.primary);
        ctx.beginPath();
        ctx.moveTo(0, -44);
        ctx.lineTo(7, -35);
        ctx.lineTo(0, -26);
        ctx.lineTo(-7, -35);
        ctx.closePath();
        ctx.fill();
    } else {
        ctx.fillStyle = makeBodyGrad(ctx, -8, -44, 8, -20, '#fef3c7', pal.highlight, pal.accent);
        for (let s = 0; s < 3; s++) {
            roundedPath(ctx, -7.5, -43 + s * 7.5, 15, 5, 2.5);
            ctx.fill();
        }
    }

    // Sculpted Head + Snout + Fangs (Wyvern/Dragon) or Sovereign Visage (Vera)
    ctx.fillStyle = makeRadialGrad(ctx, 3, -61, 14, pal.highlight, pal.primary, pal.shadow);
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1.6;
    if (kind === 'vera') {
        ctx.beginPath();
        ctx.ellipse(2, -61, 13, 11.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    } else {
        // Draconic head + projecting muzzle
        ctx.beginPath();
        ctx.moveTo(-10, -56);
        ctx.quadraticCurveTo(-11, -70, 2, -71);
        ctx.quadraticCurveTo(13, -70, 19, -61);
        ctx.lineTo(18, -54);
        ctx.quadraticCurveTo(6, -50, -8, -52);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Fangs
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.moveTo(11, -54);
        ctx.lineTo(13, -49.5);
        ctx.lineTo(15, -54);
        ctx.fill();
    }

    // Swept Horns
    ctx.fillStyle = kind === 'vera' ? '#facc15' : pal.armor;
    for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(dir * 7, -69);
        ctx.quadraticCurveTo(dir * 20, -80, dir * 13, -86);
        ctx.quadraticCurveTo(dir * 9, -74, dir * 3, -71);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    }

    // Fierce eyes + third void eye for Vera
    drawGlowingEye(ctx, 1, -61, 2.9, 2.7, pal.eyeColor, anim, -0.18);
    drawGlowingEye(ctx, 9.5, -61, 2.9, 2.7, pal.eyeColor, anim, 0.14);
    if (kind === 'vera') {
        drawGlowingEye(ctx, 4.5, -67.5, 2.4, 3.0, '#fde047', anim);
        // Twin orbiting void orbs
        for (let i = 0; i < 2; i++) {
            const ang = anim.t * 3.4 + i * Math.PI;
            const ox = Math.cos(ang) * 24;
            const oy = -36 + Math.sin(ang) * 8;
            ctx.fillStyle = makeRadialGrad(ctx, ox, oy, 5.5, '#ffffff', pal.weapon, pal.secondary);
            ctx.beginPath();
            ctx.arc(ox, oy, 5, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // Boss crown
    if (isBoss) {
        drawBossCrown(
            ctx,
            2,
            -73,
            kind === 'vera' ? 24 : 22,
            kind === 'vera' ? 14 : 13,
            pal.accent,
            kind === 'vera' ? '#f43f5e' : '#facc15'
        );
    }

    ctx.restore();
}

export function drawDetailedMonster(
    ctx: CanvasRenderingContext2D,
    unit: AzitRenderableCombatUnit,
    visual: AzitMonsterVisualMeta,
    elapsedMs: number,
    frameProgress?: number
): void {
    const isBoss = unit.isBoss ?? visual.isBoss;
    const t = elapsedMs / 1000;
    const phase = typeof frameProgress === 'number' ? frameProgress : (elapsedMs % 900) / 900;
    const seed = (unit.x || 0) * 0.05 + (unit.y || 0) * 0.03;
    const isMoving = unit.action === 'move';
    const isAttacking = unit.action === 'attack';
    const isMainSkill = unit.action === 'skill_main';
    const isSubSkill = unit.action === 'skill_sub';
    const isSkill = isMainSkill || isSubSkill;
    const isStunned = unit.action === 'stunned';
    const isDead = !unit.alive || unit.action === 'dead';

    const floatY =
        !isDead && visual.features.isFloating
            ? Math.sin(t * 3.8 + seed) * 4 - 3
            : 0;

    const anim: AnimState = {
        t,
        phase,
        seed,
        breath: Math.sin(t * 3.4 + seed),
        sway: Math.sin(t * 2.6 + seed),
        hop: isMoving ? Math.abs(Math.sin(t * 11 + seed)) : 0,
        lean: isDead
            ? 0.42
            : isStunned
              ? Math.sin(t * 9) * 0.14
              : isMoving
                ? 0.07
                : isAttacking
                  ? Math.sin(phase * Math.PI) * 0.14
                  : 0,
        lunge: isDead ? 0 : isAttacking ? Math.sin(phase * Math.PI) * 4 : 0,
        swing: isAttacking ? -0.65 + phase * 1.45 : 0,
        raise: isSkill ? 0.85 + 0.15 * Math.sin(t * 15) : 0,
        isMoving,
        isAttacking,
        isSkill,
        isMainSkill,
        isStunned,
        isDead,
        floatY,
    };

    ctx.save();
    if (isDead) {
        ctx.globalAlpha = 0.45;
    }

    // Pre-flip layer: ground shadow & boss/rune magic circle
    drawGroundShadowAndMagicCircle(ctx, unit, visual, isBoss, anim);

    // Flipped character layer
    ctx.save();
    ctx.translate(unit.facing * anim.lunge, floatY - anim.hop * 3);
    ctx.scale(unit.facing || 1, 1);

    const code = visual.monsterCode || unit.code;
    if (code === 'mon-king-slime') {
        drawSlimeMonster(ctx, visual, true, isBoss, anim);
    } else if (visual.shape === 'slime') {
        drawSlimeMonster(ctx, visual, false, isBoss, anim);
    } else if (code === 'mon-goblin-chief') {
        drawGoblinMonster(ctx, visual, true, isBoss, anim);
    } else if (visual.shape === 'goblin') {
        drawGoblinMonster(ctx, visual, false, isBoss, anim);
    } else if (visual.shape === 'skeleton') {
        drawSkeletonMonster(ctx, visual, isBoss, anim);
    } else if (code === 'mon-forest-queen') {
        drawSpiritMonster(ctx, visual, true, isBoss, anim);
    } else if (visual.shape === 'spirit') {
        drawSpiritMonster(ctx, visual, false, isBoss, anim);
    } else if (visual.shape === 'treant') {
        drawTreantMonster(ctx, visual, isBoss, anim);
    } else if (visual.shape === 'golem') {
        drawGolemMonster(ctx, visual, isBoss, anim);
    } else if (visual.shape === 'knight') {
        drawDarkKnightMonster(ctx, visual, isBoss, anim);
    } else if (visual.shape === 'mage') {
        drawFlameMageMonster(ctx, visual, isBoss, anim);
    } else if (code === 'mon-abyss-vera') {
        drawWyvernOrDragonMonster(ctx, visual, 'vera', isBoss, anim);
    } else if (visual.shape === 'dragon') {
        drawWyvernOrDragonMonster(ctx, visual, 'dragon', isBoss, anim);
    } else {
        drawWyvernOrDragonMonster(ctx, visual, 'wyvern', isBoss, anim);
    }

    // Attack slash arc VFX attached to forward swing
    if (isAttacking && !isDead) {
        ctx.save();
        ctx.strokeStyle = visual.palette.glow;
        ctx.globalAlpha = 0.72 * Math.sin(phase * Math.PI);
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(12, -32, 22, -Math.PI * 0.45, Math.PI * 0.35);
        ctx.stroke();
        ctx.restore();
    }

    ctx.restore();

    if (isStunned && !isDead) {
        const baseHeight = visual.features?.visualHeightPx ?? Math.round(48 * visual.scale);
        const stunTopY =
            -(baseHeight + (isBoss ? (visual.features?.hasCrown ? 4 : 10) : -2)) + floatY;
        drawStunOverlay(ctx, stunTopY, anim);
    }

    ctx.restore();
}

export function getMonsterOverheadOffsetY(
    unit: AzitRenderableCombatUnit,
    visual: AzitMonsterVisualMeta
): number {
    const isBoss = unit.isBoss ?? visual.isBoss;
    const baseHeight = visual.features?.visualHeightPx ?? Math.round(48 * visual.scale);
    const bossExtra = isBoss ? (visual.features?.hasCrown ? 6 : 22) : 0;
    const floatBuffer = visual.features?.isFloating ? 12 : 0;
    return -(baseHeight + 18 + bossExtra + floatBuffer);
}

export function getUnitOverheadOffsetY(
    unit: AzitRenderableCombatUnit,
    visual?: AzitMonsterVisualMeta
): number {
    if (unit.side === 'ally') {
        return -86;
    }
    return getMonsterOverheadOffsetY(unit, visual ?? getMonsterVisual(unit.code));
}

export function drawMonsterPortrait(
    ctxOrCanvas: CanvasRenderingContext2D | HTMLCanvasElement,
    code: string,
    size: number,
    optionsOrBoss?: MonsterPortraitOptions | boolean,
    elapsedMs = 450
): void {
    if (!ctxOrCanvas || !Number.isFinite(size) || size <= 0) return;

    const isCanvas =
        typeof HTMLCanvasElement !== 'undefined' && ctxOrCanvas instanceof HTMLCanvasElement;
    const ctx = isCanvas
        ? (ctxOrCanvas as HTMLCanvasElement).getContext('2d')
        : (ctxOrCanvas as CanvasRenderingContext2D);
    if (!ctx) return;

    if (isCanvas) {
        const canvas = ctxOrCanvas as HTMLCanvasElement;
        if (canvas.width !== size || canvas.height !== size) {
            canvas.width = size;
            canvas.height = size;
        }
    }

    const opts: MonsterPortraitOptions =
        typeof optionsOrBoss === 'boolean' ? { isBoss: optionsOrBoss } : (optionsOrBoss ?? {});
    const visual = getMonsterVisual(code);
    const isBoss = opts.isBoss ?? visual.isBoss;
    const renderElapsed = opts.elapsedMs ?? elapsedMs;
    const pal: AzitMonsterPalette = visual.palette;

    ctx.save();
    ctx.clearRect(0, 0, size, size);

    // Optional rounded background gradient
    if (opts.bgGradient !== null) {
        const [topCol, botCol] = opts.bgGradient ?? [pal.shadow, '#090d16'];
        const bgGrad = ctx.createLinearGradient(0, 0, 0, size);
        bgGrad.addColorStop(0, topCol);
        bgGrad.addColorStop(1, botCol);
        roundedPath(ctx, 0, 0, size, size, Math.round(size * 0.2));
        ctx.fillStyle = bgGrad;
        ctx.fill();

        // Subtle aura radial glow in center
        const glowGrad = ctx.createRadialGradient(
            size * 0.5,
            size * 0.52,
            size * 0.05,
            size * 0.5,
            size * 0.52,
            size * 0.48
        );
        glowGrad.addColorStop(0, pal.aura);
        glowGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save();
        ctx.globalAlpha = isBoss ? 0.34 : 0.22;
        ctx.fillStyle = glowGrad;
        ctx.fillRect(0, 0, size, size);
        ctx.restore();
    }

    const totalH = Math.max(66, (visual.features?.visualHeightPx ?? 68) + (isBoss ? 22 : 12));
    const fitScale = (size * 0.72) / totalH;
    const groundY = size * 0.84;

    ctx.save();
    ctx.translate(size * 0.5, groundY);
    ctx.scale(fitScale, fitScale);

    const portraitUnit: AzitRenderableCombatUnit = {
        unitId: `portrait-${code}`,
        side: 'enemy',
        code,
        name: visual.name,
        emoji: visual.emoji,
        combatRole: isBoss ? 'enemy-boss' : 'enemy-melee',
        level: 1,
        x: 0,
        y: 0,
        hp: 100,
        maxHp: 100,
        shield: 0,
        facing: opts.facing ?? -1,
        alive: true,
        action: 'idle',
        statuses: [],
        isBoss,
    };

    drawDetailedMonster(ctx, portraitUnit, visual, renderElapsed, 0.25);
    ctx.restore();

    if (isBoss && opts.bgGradient !== null) {
        roundedPath(ctx, 1, 1, size - 2, size - 2, Math.round(size * 0.2));
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = Math.max(1.2, size * 0.03);
        ctx.stroke();
    }

    ctx.restore();
}

export function renderMonsterPortraitDataUrl(
    code: string,
    size = 64,
    isBoss?: boolean
): string {
    if (typeof document === 'undefined' || !Number.isFinite(size) || size <= 0) {
        return '';
    }
    const cacheKey = `${code}|${size}|${isBoss ?? 'auto'}`;
    const cached = PORTRAIT_DATA_URL_CACHE.get(cacheKey);
    if (cached) {
        return cached;
    }
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    drawMonsterPortrait(canvas, code, size, { isBoss });
    const url = canvas.toDataURL('image/png');
    if (PORTRAIT_DATA_URL_CACHE.size > 120) {
        PORTRAIT_DATA_URL_CACHE.clear();
    }
    PORTRAIT_DATA_URL_CACHE.set(cacheKey, url);
    return url;
}
