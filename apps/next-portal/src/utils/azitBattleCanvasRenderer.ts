import {
    AZIT_SKILL_VFX_SPRITES,
    getMercRoleBadge,
    getMonsterVisual,
    resolveSkillVfxAssetKey,
    type AzitSkillVfxAssetKey,
} from '@/data/azitCharacterAssets';
import type {
    AzitChessPieceKind,
    AzitCombatStatusKind,
    AzitCombatVfxEvent,
} from '@/types/azit-game.types';
import {
    getUnitOverheadOffsetY,
    type AzitRenderableCombatUnit,
} from '@/utils/azitMonsterRenderer';
import type {
    ActiveSkillBanner,
    ActiveUnitSkillCast,
} from '@/utils/azitBattleVfxTimeline';

export interface DrawVfxEventOptions {
    vfxImages?: Map<AzitSkillVfxAssetKey, HTMLImageElement>;
    isSkill?: boolean;
    suppressSkillLabel?: boolean;
}

export interface UnitNameplateOptions {
    overheadY?: number;
    barW?: number;
    barH?: number;
    showRoleBadge?: boolean;
    showLevel?: boolean;
    isBoss?: boolean;
    activeCast?: ActiveUnitSkillCast;
    perfNow?: number;
}

export function drawRoundedRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
): void {
    const safeW = Math.max(0, w);
    const safeH = Math.max(0, h);
    const radius = Math.max(0, Math.min(Number.isFinite(r) ? r : 0, safeW / 2, safeH / 2));
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + safeW - radius, y);
    ctx.quadraticCurveTo(x + safeW, y, x + safeW, y + radius);
    ctx.lineTo(x + safeW, y + safeH - radius);
    ctx.quadraticCurveTo(x + safeW, y + safeH, x + safeW - radius, y + safeH);
    ctx.lineTo(x + radius, y + safeH);
    ctx.quadraticCurveTo(x, y + safeH, x, y + safeH - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}

export function drawStatusDots(
    ctx: CanvasRenderingContext2D,
    statuses: AzitCombatStatusKind[],
    x: number,
    y: number
): void {
    if (!statuses || statuses.length === 0) return;
    const colorMap: Record<AzitCombatStatusKind, string> = {
        shield: '#38bdf8',
        regen: '#10b981',
        atkUp: '#f59e0b',
        defUp: '#60a5fa',
        defDown: '#f43f5e',
        burn: '#f97316',
        solar_burn: '#f59e0b',
        stun: '#fde047',
    };
    const startX = x - ((statuses.length - 1) * 7.5) / 2;
    ctx.save();
    statuses.forEach((st, idx) => {
        const cx = startX + idx * 7.5;
        ctx.fillStyle = colorMap[st] ?? '#ffffff';
        ctx.beginPath();
        ctx.arc(cx, y, 2.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.beginPath();
        ctx.arc(cx - 0.8, y - 0.8, 0.85, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.restore();
}

function computeSkillEase(p: number): { fade: number; stageScaleT: number; flashAlpha: number } {
    const fade =
        p < 0.12
            ? p / 0.12
            : p < 0.72
              ? 1
              : Math.max(0, 1 - (p - 0.72) / 0.28);
    const stageScaleT =
        p < 0.22
            ? p / 0.22
            : p < 0.72
              ? 1 + Math.sin(((p - 0.22) / 0.5) * Math.PI * 2) * 0.04
              : 1 + (p - 0.72) / 0.28;
    const flashAlpha = p < 0.22 ? Math.sin((p / 0.22) * Math.PI) * 0.42 : 0;
    return { fade, stageScaleT, flashAlpha };
}

function drawNanoBananaVfxSprite(
    ctx: CanvasRenderingContext2D,
    assetKey: AzitSkillVfxAssetKey,
    img: HTMLImageElement,
    fx: AzitCombatVfxEvent,
    p: number,
    fade: number,
    stageScaleT: number,
    flashAlpha: number
): void {
    const meta = AZIT_SKILL_VFX_SPRITES[assetKey];
    const radiusBoost =
        fx.radius && fx.radius > 70 ? Math.min(1.25, 0.92 + fx.radius / 260) : 1;
    const critBoost = fx.isCrit ? 1.12 : 1;

    let animScale = meta.scalePeak;
    if (p < 0.22) {
        const t = p / 0.22;
        animScale = meta.scaleStart + (meta.scalePeak - meta.scaleStart) * (1 - (1 - t) * (1 - t));
    } else if (p < 0.72) {
        animScale = meta.scalePeak * stageScaleT;
    } else {
        const t = (p - 0.72) / 0.28;
        animScale = meta.scalePeak + (meta.scaleEnd - meta.scalePeak) * t;
    }

    const drawW = meta.baseSize * radiusBoost * critBoost * animScale;
    const drawH = drawW * meta.heightRatio;
    const cx = fx.toX;
    const cy = fx.toY + meta.offsetY;

    ctx.save();
    ctx.translate(cx, cy);
    if (meta.rotateSpeedRad !== 0) {
        ctx.rotate(p * meta.rotateSpeedRad);
    }

    // 1. 본체 레이어 (선명한 디테일)
    ctx.globalAlpha = Math.min(1, fade * 0.96);
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);

    // 2. 가산 블렌딩 발광 레이어
    if (meta.additiveGlow) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(0.68, fade * (0.48 + flashAlpha * 0.6));
        ctx.drawImage(img, -drawW * 0.54, -drawH * 0.54, drawW * 1.08, drawH * 1.08);
    }

    ctx.restore();

    // 3. 발동 초반 백색 플래시 + 공전 마력 파티클
    if (flashAlpha > 0.02) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = flashAlpha;
        const flashR = drawW * 0.34;
        const flashGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, flashR);
        flashGrad.addColorStop(0, '#ffffff');
        flashGrad.addColorStop(0.45, fx.color || '#fef08a');
        flashGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = flashGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, flashR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    ctx.save();
    ctx.globalAlpha = fade * 0.85;
    for (let i = 0; i < 6; i += 1) {
        const ang = (i / 6) * Math.PI * 2 + p * 3.1;
        const orbitR = drawW * (0.28 + p * 0.16);
        const sx = cx + Math.cos(ang) * orbitR;
        const sy = cy + Math.sin(ang) * orbitR * 0.55 - p * 12;
        ctx.fillStyle = i % 2 === 0 ? '#ffffff' : fx.color || '#fde047';
        ctx.beginPath();
        ctx.arc(sx, sy, 2.1 * (1 - p * 0.45), 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
}

function shouldRenderVfxLabel(label: string | undefined, suppressSkillLabel?: boolean): boolean {
    if (!label) return false;
    if (!suppressSkillLabel) return true;
    return (
        label === '마르스 차단!' ||
        label === '빗나감!' ||
        label.startsWith('⬆️') ||
        label.includes('강화')
    );
}

export function drawVfxEvent(
    ctx: CanvasRenderingContext2D,
    fx: AzitCombatVfxEvent,
    progress = 0.5,
    options?: DrawVfxEventOptions
): void {
    const safeProgress = Number.isFinite(progress) ? progress : 0.5;
    const p = Math.max(0.02, Math.min(1, safeProgress));
    const assetKey = resolveSkillVfxAssetKey(fx.kind, Boolean(fx.label));
    const isSkill = options?.isSkill ?? (assetKey !== null);
    const skillEase = isSkill
        ? computeSkillEase(p)
        : {
              fade: p > 0.72 ? Math.max(0.15, 1 - (p - 0.72) * 3.2) : 1,
              stageScaleT: 1,
              flashAlpha: 0,
          };
    const fade = skillEase.fade;
    const vfxImg = assetKey ? options?.vfxImages?.get(assetKey) : undefined;
    const hasLoadedSprite = Boolean(vfxImg && vfxImg.complete && vfxImg.naturalWidth > 0);
    const dx = fx.toX - fx.fromX;
    const dy = fx.toY - fx.fromY;
    const angle = Math.atan2(dy, dx);

    ctx.save();
    ctx.globalAlpha = hasLoadedSprite ? fade * 0.55 : fade;

    switch (fx.kind) {
        case 'slash': {
            const critScale = fx.isCrit ? 1.25 : 1;
            const cx = fx.toX;
            const cy = fx.toY - 22;
            // Outer glow arc
            ctx.strokeStyle = fx.color;
            ctx.lineWidth = 4.6 * critScale;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(cx, cy, 24 * critScale, -Math.PI * 0.8, Math.PI * 0.28);
            ctx.stroke();

            // Inner white-hot core slash
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.8 * critScale;
            ctx.beginPath();
            ctx.arc(cx, cy, 22 * critScale, -Math.PI * 0.72, Math.PI * 0.22);
            ctx.stroke();

            // Secondary cross-slash when crit
            if (fx.isCrit) {
                ctx.strokeStyle = '#fde047';
                ctx.lineWidth = 2.6;
                ctx.beginPath();
                ctx.arc(cx, cy, 26, Math.PI * 0.15, Math.PI * 0.92);
                ctx.stroke();
            }
            break;
        }
        case 'arrow': {
            const tipX = fx.fromX + dx * Math.min(1, p + 0.35);
            const tipY = fx.fromY + dy * Math.min(1, p + 0.35) - 24;
            const tailX = tipX - Math.cos(angle) * 26;
            const tailY = tipY - Math.sin(angle) * 26;

            // Motion trail
            const trailGrad = ctx.createLinearGradient(fx.fromX, fx.fromY - 24, tipX, tipY);
            trailGrad.addColorStop(0, 'rgba(255,255,255,0)');
            trailGrad.addColorStop(1, fx.color);
            ctx.strokeStyle = trailGrad;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(fx.fromX, fx.fromY - 24);
            ctx.lineTo(tipX, tipY);
            ctx.stroke();

            // Arrow shaft
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(tailX, tailY);
            ctx.lineTo(tipX, tipY);
            ctx.stroke();

            // Arrowhead
            ctx.save();
            ctx.translate(tipX, tipY);
            ctx.rotate(angle);
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(5, 0);
            ctx.lineTo(-4, -3.5);
            ctx.lineTo(-2, 0);
            ctx.lineTo(-4, 3.5);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
            break;
        }
        case 'fireball': {
            const curX = fx.fromX + dx * p;
            const curY = fx.fromY + dy * p - 28 - Math.sin(p * Math.PI) * 14;

            // Comet tail
            const tailGrad = ctx.createLinearGradient(fx.fromX, fx.fromY - 26, curX, curY);
            tailGrad.addColorStop(0, 'rgba(249,115,22,0)');
            tailGrad.addColorStop(1, fx.color);
            ctx.strokeStyle = tailGrad;
            ctx.lineWidth = 9;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(fx.fromX + dx * Math.max(0, p - 0.35), fx.fromY + dy * Math.max(0, p - 0.35) - 26);
            ctx.lineTo(curX, curY);
            ctx.stroke();

            // Radial fireball core
            const r = fx.isCrit ? 20 : 16;
            const grad = ctx.createRadialGradient(curX, curY, 2, curX, curY, r);
            grad.addColorStop(0, '#ffffff');
            grad.addColorStop(0.35, '#fef08a');
            grad.addColorStop(0.7, fx.color);
            grad.addColorStop(1, 'rgba(239,68,68,0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(curX, curY, r, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'heal': {
            // Ground emerald aura ring
            ctx.strokeStyle = fx.color;
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.ellipse(fx.toX, fx.toY + 2, 22, 9.5, 0, 0, Math.PI * 2);
            ctx.stroke();

            const glow = ctx.createRadialGradient(fx.toX, fx.toY - 22, 2, fx.toX, fx.toY - 22, 26);
            glow.addColorStop(0, 'rgba(74, 222, 128, 0.36)');
            glow.addColorStop(1, 'rgba(74, 222, 128, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(fx.toX, fx.toY - 22, 26, 0, Math.PI * 2);
            ctx.fill();

            // Rising heal sparkles
            ctx.fillStyle = '#bbf7d0';
            for (let i = -1; i <= 1; i++) {
                ctx.beginPath();
                ctx.arc(fx.toX + i * 11, fx.toY - 14 - p * 24 - Math.abs(i) * 5, 2.2, 0, Math.PI * 2);
                ctx.fill();
            }

            ctx.fillStyle = '#4ade80';
            ctx.strokeStyle = '#064e3b';
            ctx.lineWidth = 2;
            ctx.font = 'bold 14px sans-serif';
            ctx.textAlign = 'center';
            ctx.strokeText('✚', fx.toX, fx.toY - 38);
            ctx.fillText('✚', fx.toX, fx.toY - 38);
            break;
        }
        case 'shield': {
            const cx = fx.toX;
            const cy = fx.toY - 26;
            const rad = 26;
            ctx.fillStyle = fx.color;
            ctx.globalAlpha = 0.16 * fade;
            ctx.beginPath();
            ctx.arc(cx, cy, rad, 0, Math.PI * 2);
            ctx.fill();

            ctx.globalAlpha = 0.8 * fade;
            ctx.strokeStyle = fx.color;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(cx, cy, rad, 0, Math.PI * 2);
            ctx.stroke();

            // Specular arc
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(cx, cy, rad - 3, -Math.PI * 0.78, -Math.PI * 0.28);
            ctx.stroke();
            break;
        }
        case 'meteor': {
            const rad = Math.min(76, Math.max(28, (fx.radius ?? 64) * 0.6));
            // Falling meteor streak
            ctx.strokeStyle = '#fb923c';
            ctx.lineWidth = 5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(fx.toX - 24, fx.toY - 82);
            ctx.lineTo(fx.toX, fx.toY - 10);
            ctx.stroke();

            const impactGrad = ctx.createRadialGradient(fx.toX, fx.toY - 10, 4, fx.toX, fx.toY - 10, rad);
            impactGrad.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
            impactGrad.addColorStop(0.5, 'rgba(249, 115, 22, 0.36)');
            impactGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
            ctx.fillStyle = impactGrad;
            ctx.beginPath();
            ctx.ellipse(fx.toX, fx.toY - 6, rad, rad * 0.52, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = fx.color;
            ctx.lineWidth = 2.8;
            ctx.beginPath();
            ctx.ellipse(fx.toX, fx.toY - 6, rad, rad * 0.52, 0, 0, Math.PI * 2);
            ctx.stroke();
            break;
        }
        case 'whirlwind': {
            const rad = Math.min(74, Math.max(26, (fx.radius ?? 60) * 0.55));
            const cx = fx.toX;
            const cy = fx.toY - 14;
            ctx.fillStyle = fx.color;
            ctx.globalAlpha = 0.16 * fade;
            ctx.beginPath();
            ctx.ellipse(cx, cy, rad, rad * 0.58, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.globalAlpha = 0.82 * fade;
            ctx.strokeStyle = fx.color;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.ellipse(cx, cy, rad, rad * 0.58, 0, -Math.PI * 0.3, Math.PI * 1.1);
            ctx.stroke();

            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.ellipse(cx, cy - 5, rad * 0.72, rad * 0.4, 0, Math.PI * 0.4, Math.PI * 1.75);
            ctx.stroke();
            break;
        }
        case 'dash': {
            const dashGrad = ctx.createLinearGradient(fx.fromX, fx.fromY - 22, fx.toX, fx.toY - 22);
            dashGrad.addColorStop(0, 'rgba(255,255,255,0)');
            dashGrad.addColorStop(1, fx.color);
            ctx.strokeStyle = dashGrad;
            ctx.lineWidth = 3.2;
            ctx.setLineDash([7, 4]);
            for (const oy of [-28, -18, -10]) {
                ctx.beginPath();
                ctx.moveTo(fx.fromX, fx.fromY + oy);
                ctx.lineTo(fx.toX, fx.toY + oy);
                ctx.stroke();
            }
            ctx.setLineDash([]);
            break;
        }
        case 'solar_wave': {
            const cx = fx.toX;
            const cy = fx.toY - 12;
            const waveR = 55 + p * 185;
            const outerGrad = ctx.createRadialGradient(cx, cy, waveR * 0.25, cx, cy, waveR);
            outerGrad.addColorStop(0, 'rgba(254, 240, 138, 0)');
            outerGrad.addColorStop(0.55, 'rgba(251, 191, 36, 0.34)');
            outerGrad.addColorStop(0.85, 'rgba(249, 115, 22, 0.48)');
            outerGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
            ctx.fillStyle = outerGrad;
            ctx.beginPath();
            ctx.ellipse(cx, cy, waveR, waveR * 0.46, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.ellipse(cx, cy, waveR * 0.92, waveR * 0.42, 0, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.ellipse(cx, cy, waveR * 0.62, waveR * 0.28, 0, 0, Math.PI * 2);
            ctx.stroke();

            // 8방향 태양 광선
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 2;
            for (let i = 0; i < 8; i += 1) {
                const ang = (i / 8) * Math.PI * 2 + p * 0.7;
                ctx.beginPath();
                ctx.moveTo(cx + Math.cos(ang) * 18, cy + Math.sin(ang) * 9);
                ctx.lineTo(cx + Math.cos(ang) * waveR * 0.85, cy + Math.sin(ang) * waveR * 0.38);
                ctx.stroke();
            }
            break;
        }
        case 'solar_explosion': {
            const cx = fx.toX;
            const cy = fx.toY - 26;
            const r = 24 + p * 54;
            const blastGrad = ctx.createRadialGradient(cx, cy, 3, cx, cy, r);
            blastGrad.addColorStop(0, '#ffffff');
            blastGrad.addColorStop(0.3, '#fef08a');
            blastGrad.addColorStop(0.65, '#f97316');
            blastGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
            ctx.fillStyle = blastGrad;
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2.6;
            for (let i = 0; i < 12; i += 1) {
                const ang = (i / 12) * Math.PI * 2 + p * 0.4;
                ctx.beginPath();
                ctx.moveTo(cx + Math.cos(ang) * (r * 0.25), cy + Math.sin(ang) * (r * 0.25));
                ctx.lineTo(cx + Math.cos(ang) * (r * 1.15), cy + Math.sin(ang) * (r * 1.15));
                ctx.stroke();
            }
            break;
        }
        case 'bullet': {
            const sy = fx.fromY - 24;
            const ty = fx.toY - 24;
            const curX = fx.fromX + (fx.toX - fx.fromX) * p;
            const curY = sy + (ty - sy) * p;
            const dx = fx.toX - fx.fromX;
            const dy = ty - sy;
            const len = Math.max(1, Math.hypot(dx, dy));
            const ux = dx / len;
            const uy = dy / len;

            // 총구 섬광
            if (p < 0.35) {
                ctx.fillStyle = '#fef08a';
                ctx.beginPath();
                ctx.arc(fx.fromX + ux * 10, sy + uy * 10, (1 - p / 0.35) * 9, 0, Math.PI * 2);
                ctx.fill();
            }

            // 마도 에너지 탄환 궤적
            const tailX = curX - ux * 22;
            const tailY = curY - uy * 22;
            const bulletGrad = ctx.createLinearGradient(tailX, tailY, curX, curY);
            bulletGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
            bulletGrad.addColorStop(1, fx.color || '#38bdf8');
            ctx.strokeStyle = bulletGrad;
            ctx.lineWidth = 4;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(tailX, tailY);
            ctx.lineTo(curX, curY);
            ctx.stroke();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(curX, curY, 3.6, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
        case 'infinite_swords': {
            const cx = fx.toX;
            const cy = fx.toY - 10;
            const sweep = Math.min(200, Math.max(85, fx.radius || 140));
            const swordAngles = [-0.28, -0.14, 0, 0.14, 0.28];
            const swordOffsets = [-sweep * 0.48, -sweep * 0.24, 0, sweep * 0.24, sweep * 0.48];

            // 황금·청록 검기 충격파 링
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.ellipse(cx, cy + 4, sweep * (0.4 + p * 0.65), sweep * 0.28 * (0.4 + p * 0.65), 0, 0, Math.PI * 2);
            ctx.stroke();

            for (let i = 0; i < swordOffsets.length; i += 1) {
                const sx = cx + swordOffsets[i];
                const dropProgress = Math.max(0, Math.min(1, p * 1.4 - i * 0.08));
                const tipY = cy + 6 - (1 - dropProgress) * 95;
                ctx.save();
                ctx.translate(sx, tipY);
                ctx.rotate(swordAngles[i]);

                // 검날
                ctx.fillStyle = i % 2 === 0 ? '#e0f2fe' : '#fef08a';
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(-4.5, -30);
                ctx.lineTo(0, -40);
                ctx.lineTo(4.5, -30);
                ctx.closePath();
                ctx.fill();

                ctx.strokeStyle = i % 2 === 0 ? '#0ea5e9' : '#f59e0b';
                ctx.lineWidth = 1.4;
                ctx.stroke();

                // 검코(크로스가드)
                ctx.strokeStyle = '#fbbf24';
                ctx.lineWidth = 2.6;
                ctx.beginPath();
                ctx.moveTo(-7, -28);
                ctx.lineTo(7, -28);
                ctx.stroke();
                ctx.restore();
            }
            break;
        }
        case 'mars_intercept': {
            const cx = fx.toX;
            const cy = fx.toY - 28;
            const ringR = 24 + p * 14;
            ctx.strokeStyle = '#22d3ee';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(cx, cy, ringR, -Math.PI * 0.45, Math.PI * 0.45);
            ctx.stroke();

            // 육각 아공간 방어막 플래시
            ctx.fillStyle = 'rgba(34, 211, 238, 0.24)';
            ctx.beginPath();
            for (let i = 0; i < 6; i += 1) {
                const a = (i / 6) * Math.PI * 2;
                const px = cx + 10 + Math.cos(a) * 16;
                const py = cy + Math.sin(a) * 16;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // 차단 스파크
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(fx.fromX, fx.fromY - 22);
            ctx.lineTo(cx + 12, cy);
            ctx.stroke();
            break;
        }
        case 'summon_chess': {
            const cx = fx.toX;
            const cy = fx.toY + 2;
            const rad = 18 + p * 26;
            const summonGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
            summonGrad.addColorStop(0, 'rgba(254, 240, 138, 0.52)');
            summonGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.32)');
            summonGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.fillStyle = summonGrad;
            ctx.beginPath();
            ctx.ellipse(cx, cy, rad, rad * 0.44, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.ellipse(cx, cy, rad * 0.88, rad * 0.38, 0, 0, Math.PI * 2);
            ctx.stroke();

            // 빛기둥
            const pillarGrad = ctx.createLinearGradient(cx, cy, cx, cy - 58);
            pillarGrad.addColorStop(0, 'rgba(186, 230, 253, 0.55)');
            pillarGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
            ctx.fillStyle = pillarGrad;
            ctx.fillRect(cx - 10, cy - 58, 20, 58);
            break;
        }
        case 'hit': {
            const cx = fx.toX;
            const cy = fx.toY - 24;
            const r = fx.isCrit ? 17 : 12;
            const hitGrad = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
            hitGrad.addColorStop(0, '#ffffff');
            hitGrad.addColorStop(0.55, fx.color);
            hitGrad.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = hitGrad;
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.fill();

            // Spark shards
            ctx.strokeStyle = fx.isCrit ? '#fde047' : '#ffffff';
            ctx.lineWidth = 1.6;
            const rays = fx.isCrit ? 6 : 4;
            for (let i = 0; i < rays; i++) {
                const ang = (i / rays) * Math.PI * 2 + 0.3;
                ctx.beginPath();
                ctx.moveTo(cx + Math.cos(ang) * 4, cy + Math.sin(ang) * 4);
                ctx.lineTo(cx + Math.cos(ang) * (r + 4), cy + Math.sin(ang) * (r + 4));
                ctx.stroke();
            }
            break;
        }
        case 'status': {
            const cx = fx.toX;
            const cy = fx.toY - 22;
            ctx.strokeStyle = fx.color;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(cx, fx.toY + 1, 18, 7.5, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = fx.color;
            ctx.globalAlpha = 0.45 * fade;
            ctx.beginPath();
            ctx.arc(cx, cy, 11, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
    }

    if (hasLoadedSprite && assetKey && vfxImg) {
        drawNanoBananaVfxSprite(
            ctx,
            assetKey,
            vfxImg,
            fx,
            p,
            fade,
            skillEase.stageScaleT,
            skillEase.flashAlpha
        );
    }

    if (shouldRenderVfxLabel(fx.label, options?.suppressSkillLabel) && fx.label) {
        ctx.globalAlpha = fade;
        ctx.font = 'bold 9.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const lw = Math.min(108, ctx.measureText(fx.label).width + 10);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        drawRoundedRect(ctx, fx.toX - lw / 2, fx.toY - 62, lw, 14, 7);
        ctx.fill();
        ctx.fillStyle = fx.isHeal ? '#86efac' : fx.isCrit ? '#fde047' : '#f8fafc';
        ctx.fillText(fx.label, fx.toX, fx.toY - 55);
    }

    ctx.restore();
}

/** 스킬 시전 중인 유닛 발밑에 1.0초간 회전하는 발광 마법진과 상승 마력 스파크를 그립니다. */
export function drawUnitCastAura(
    ctx: CanvasRenderingContext2D,
    cast: ActiveUnitSkillCast,
    perfNow: number
): void {
    const age = perfNow - cast.startedPerfMs;
    if (age < 0 || age >= cast.durationMs) return;
    const p = Math.max(0, Math.min(1, age / cast.durationMs));
    const fade =
        p < 0.14 ? p / 0.14 : p < 0.74 ? 1 : Math.max(0, 1 - (p - 0.74) / 0.26);

    const primaryColor = cast.isSpecial
        ? '#f59e0b'
        : cast.side === 'ally'
          ? cast.skillSlot === 'main'
              ? '#6366f1'
              : '#38bdf8'
          : '#f43f5e';
    const secondaryColor = cast.isSpecial
        ? '#38bdf8'
        : cast.side === 'ally'
          ? '#c4b5fd'
          : '#fda4af';

    const ringRx = (cast.isSpecial ? 32 : 27) * (0.85 + Math.sin(p * Math.PI * 2) * 0.08);
    const ringRy = ringRx * 0.42;

    ctx.save();
    ctx.globalAlpha = fade;

    // 1. 발밑 라디얼 오라 글로우
    const floorGlow = ctx.createRadialGradient(0, 3, 2, 0, 3, ringRx * 1.15);
    floorGlow.addColorStop(0, `${primaryColor}66`);
    floorGlow.addColorStop(0.65, `${secondaryColor}28`);
    floorGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = floorGlow;
    ctx.beginPath();
    ctx.ellipse(0, 3, ringRx * 1.15, ringRy * 1.15, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. 회전하는 외곽 점선 룬 링
    ctx.save();
    ctx.translate(0, 3);
    ctx.scale(1, 0.42);
    ctx.rotate(p * Math.PI * 2.2);
    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, ringRx, 0, Math.PI * 2);
    ctx.stroke();

    ctx.rotate(-p * Math.PI * 3.8);
    ctx.strokeStyle = secondaryColor;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, ringRx * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 3. 위로 솟구치는 마력 스파크 5줄기
    for (let i = 0; i < 5; i += 1) {
        const ang = (i / 5) * Math.PI * 2 + p * 2.4;
        const sx = Math.cos(ang) * (ringRx * 0.78);
        const rise = ((p * 1.4 + i * 0.2) % 1) * 44;
        const sy = 2 - rise;
        ctx.fillStyle = i % 2 === 0 ? '#ffffff' : secondaryColor;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();
}

export function drawSolarHaloGlow(
    ctx: CanvasRenderingContext2D,
    timeSec: number
): void {
    ctx.save();
    const pulse = 1 + Math.sin(timeSec * 4.2) * 0.08;
    const cy = -34;
    const auraGrad = ctx.createRadialGradient(0, cy, 4, 0, cy, 34 * pulse);
    auraGrad.addColorStop(0, 'rgba(254, 240, 138, 0.36)');
    auraGrad.addColorStop(0.55, 'rgba(245, 158, 11, 0.18)');
    auraGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(0, cy, 34 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 3, 24 * pulse, 9.5 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
}

export function drawMarsOrbitAura(
    ctx: CanvasRenderingContext2D,
    timeSec: number,
    interceptActive?: boolean
): void {
    ctx.save();
    const cy = -36;
    const pulse = 1 + Math.sin(timeSec * 3.6) * 0.06;

    // 아공간 마르스 사이언 궤도 링
    ctx.strokeStyle = interceptActive ? 'rgba(34, 211, 238, 0.92)' : 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = interceptActive ? 2.2 : 1.3;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(0, cy, 34 * pulse, 13 * pulse, -0.18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 공전하는 방어 위성 2기
    for (let i = 0; i < 2; i += 1) {
        const angle = timeSec * 2.4 + i * Math.PI;
        const sx = Math.cos(angle) * 34;
        const sy = cy + Math.sin(angle) * 13;
        ctx.save();
        ctx.translate(sx, sy);

        const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 9);
        glow.addColorStop(0, 'rgba(224, 242, 254, 0.95)');
        glow.addColorStop(0.5, 'rgba(14, 165, 233, 0.55)');
        glow.addColorStop(1, 'rgba(14, 165, 233, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();

        // 위성 코어 + 태양전지 날개
        ctx.fillStyle = '#0ea5e9';
        ctx.fillRect(-6, -1.6, 12, 3.2);
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(0, 0, 3.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
    }
    ctx.restore();
}

export function drawOrichalcumChessPiece(
    ctx: CanvasRenderingContext2D,
    piece: AzitChessPieceKind,
    timeSec: number,
    upgradeStack = 0,
    facing = 1
): void {
    ctx.save();
    const bob = Math.sin(timeSec * 4.5) * 1.6;
    const isRoyal = piece === 'king' || piece === 'queen';
    const scale = isRoyal ? 1.05 : piece === 'pawn' ? 0.86 : 0.96;
    ctx.scale(scale * facing, scale);
    ctx.translate(0, bob);

    // 바닥 마력진
    ctx.strokeStyle = upgradeStack > 0 ? 'rgba(251, 191, 36, 0.82)' : 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 2, 16, 6.2, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 오리하르콘 백금-금속 바디 그라데이션
    const bodyGrad = ctx.createLinearGradient(-10, -40, 10, 0);
    bodyGrad.addColorStop(0, '#f8fafc');
    bodyGrad.addColorStop(0.45, '#cbd5e1');
    bodyGrad.addColorStop(0.85, '#94a3b8');
    bodyGrad.addColorStop(1, '#fbbf24');

    // 받침대
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.3;
    drawRoundedRect(ctx, -12, -7, 24, 7, 3);
    ctx.fill();
    ctx.stroke();

    // 몸통 기둥
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-9, -7);
    ctx.lineTo(-5.5, -26);
    ctx.lineTo(5.5, -26);
    ctx.lineTo(9, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 말 종류별 헤드 심볼
    ctx.fillStyle = bodyGrad;
    if (piece === 'king') {
        ctx.beginPath();
        ctx.arc(0, -30, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, -43);
        ctx.lineTo(0, -35);
        ctx.moveTo(-4, -39);
        ctx.lineTo(4, -39);
        ctx.stroke();
    } else if (piece === 'queen') {
        ctx.beginPath();
        ctx.moveTo(-8, -26);
        ctx.lineTo(-9, -37);
        ctx.lineTo(-3.5, -32);
        ctx.lineTo(0, -40);
        ctx.lineTo(3.5, -32);
        ctx.lineTo(9, -37);
        ctx.lineTo(8, -26);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    } else if (piece === 'rook') {
        ctx.fillRect(-8, -36, 16, 10);
        ctx.strokeRect(-8, -36, 16, 10);
        ctx.fillRect(-8, -40, 4, 4);
        ctx.fillRect(-2, -40, 4, 4);
        ctx.fillRect(4, -40, 4, 4);
    } else if (piece === 'bishop') {
        ctx.beginPath();
        ctx.ellipse(0, -32, 6, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(0, -42, 2.6, 0, Math.PI * 2);
        ctx.fill();
    } else if (piece === 'knight') {
        ctx.beginPath();
        ctx.moveTo(-6, -26);
        ctx.lineTo(-7, -36);
        ctx.lineTo(3, -41);
        ctx.lineTo(9, -33);
        ctx.lineTo(5, -29);
        ctx.lineTo(6, -26);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    } else {
        ctx.beginPath();
        ctx.arc(0, -31, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }

    // 코어 보석 + 업그레이드 중첩 글로우
    ctx.fillStyle = upgradeStack > 0 ? '#fbbf24' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(0, -17, 2.7, 0, Math.PI * 2);
    ctx.fill();
    if (upgradeStack > 0) {
        ctx.scale(facing, 1);
        ctx.font = 'bold 8.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fef08a';
        ctx.fillText(`▲${upgradeStack}`, 0, -46);
    }
    ctx.restore();
}

export function drawUnitNameplate(
    ctx: CanvasRenderingContext2D,
    unit: AzitRenderableCombatUnit,
    options?: UnitNameplateOptions
): void {
    const monsterVisual = unit.side === 'enemy' ? getMonsterVisual(unit.code) : undefined;
    const isBoss = options?.isBoss ?? unit.isBoss ?? monsterVisual?.isBoss ?? false;
    const overheadY = options?.overheadY ?? getUnitOverheadOffsetY(unit, monsterVisual);
    const barW = options?.barW ?? (unit.side === 'enemy' ? (isBoss ? 58 : 48) : 46);
    const barH = options?.barH ?? 5.5;
    const safeMaxHp = Number.isFinite(unit.maxHp) && unit.maxHp > 0 ? unit.maxHp : 1;
    const safeHp = Number.isFinite(unit.hp) ? unit.hp : 0;
    const safeShield = Number.isFinite(unit.shield) ? Math.max(0, unit.shield) : 0;
    const hpRatio = Math.max(0, Math.min(1, safeHp / safeMaxHp));

    ctx.save();

    // 1. Overhead HP Bar Frame
    ctx.fillStyle = 'rgba(9, 13, 22, 0.84)';
    drawRoundedRect(ctx, -barW / 2 - 1.5, overheadY - 1.5, barW + 3, barH + 3, 3.5);
    ctx.fill();
    ctx.strokeStyle = isBoss ? 'rgba(250, 204, 21, 0.6)' : 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // HP Fill with gradient + glossy highlight
    if (hpRatio > 0) {
        const fillW = Math.max(2, barW * hpRatio);
        const hpGrad = ctx.createLinearGradient(0, overheadY, 0, overheadY + barH);
        if (unit.side === 'ally') {
            hpGrad.addColorStop(0, '#4ade80');
            hpGrad.addColorStop(1, '#16a34a');
        } else if (isBoss) {
            hpGrad.addColorStop(0, '#fb7185');
            hpGrad.addColorStop(1, '#be123c');
        } else {
            hpGrad.addColorStop(0, '#f87171');
            hpGrad.addColorStop(1, '#dc2626');
        }
        ctx.fillStyle = hpGrad;
        drawRoundedRect(ctx, -barW / 2, overheadY, fillW, barH, 2.5);
        ctx.fill();

        // Top specular strip
        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.fillRect(-barW / 2 + 1, overheadY + 0.6, Math.max(0, fillW - 2), 1.4);
    }

    // 2. Shield Bar above HP bar
    if (safeShield > 0) {
        const shieldRatio = Math.min(1, safeShield / Math.max(1, safeMaxHp * 0.5));
        const shieldGrad = ctx.createLinearGradient(-barW / 2, 0, barW / 2, 0);
        shieldGrad.addColorStop(0, '#7dd3fc');
        shieldGrad.addColorStop(1, '#0ea5e9');
        ctx.fillStyle = shieldGrad;
        drawRoundedRect(ctx, -barW / 2, overheadY - 3.5, Math.max(2, barW * shieldRatio), 2.5, 1.5);
        ctx.fill();
    }

    // 3. Status Dots above HP/Shield bar
    drawStatusDots(ctx, unit.statuses, 0, overheadY - 7);

    // 4. Active Skill Callout Pill (1초 유지 + 확대 발광 배지)
    const activeCast = options?.activeCast;
    const calloutName =
        unit.alive && activeCast
            ? activeCast.skillName
            : unit.alive && unit.activeSkillName
              ? unit.activeSkillName
              : '';
    if (calloutName) {
        const castPerfNow = options?.perfNow ?? performance.now();
        const castProgress = activeCast
            ? Math.max(0, Math.min(1, (castPerfNow - activeCast.startedPerfMs) / activeCast.durationMs))
            : 0.35;
        const calloutFade =
            castProgress < 0.12
                ? castProgress / 0.12
                : castProgress < 0.78
                  ? 1
                  : Math.max(0, 1 - (castProgress - 0.78) / 0.22);
        const popScale =
            castProgress < 0.16
                ? 0.82 + 0.28 * Math.sin((castProgress / 0.16) * (Math.PI / 2))
                : 1.04;
        const slotTag = activeCast?.isSpecial ? '★' : activeCast?.skillSlot === 'main' ? '⚡' : '✦';
        const displayLabel = `${slotTag} ${calloutName}`;

        ctx.save();
        ctx.globalAlpha = calloutFade;
        ctx.translate(0, overheadY - 21);
        ctx.scale(popScale, popScale);
        ctx.font = '800 10.5px sans-serif';
        const labelW = Math.min(156, Math.max(64, ctx.measureText(displayLabel).width + 18));

        const pillGrad = ctx.createLinearGradient(-labelW / 2, -9, labelW / 2, 9);
        if (activeCast?.isSpecial) {
            pillGrad.addColorStop(0, '#d97706');
            pillGrad.addColorStop(0.5, '#f59e0b');
            pillGrad.addColorStop(1, '#0284c7');
        } else if (unit.side === 'ally') {
            pillGrad.addColorStop(0, '#4338ca');
            pillGrad.addColorStop(1, '#7c3aed');
        } else if (isBoss) {
            pillGrad.addColorStop(0, '#9f1239');
            pillGrad.addColorStop(1, '#e11d48');
        } else {
            pillGrad.addColorStop(0, '#be123c');
            pillGrad.addColorStop(1, '#dc2626');
        }

        ctx.shadowColor = activeCast?.isSpecial
            ? 'rgba(251, 191, 36, 0.85)'
            : unit.side === 'ally'
              ? 'rgba(99, 102, 241, 0.8)'
              : 'rgba(244, 63, 94, 0.8)';
        ctx.shadowBlur = 8;
        ctx.fillStyle = pillGrad;
        drawRoundedRect(ctx, -labelW / 2, -9, labelW, 18, 9);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = activeCast?.isSpecial ? '#fef08a' : 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = 1.1;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(displayLabel, 0, 0.5, labelW - 10);
        ctx.restore();
    }

    // 5. Underfoot Nameplate Pill (Lv + 5-Role Dot + Boss Crown + Name)
    const showLevel =
        options?.showLevel !== false &&
        typeof unit.level === 'number' &&
        Number.isFinite(unit.level) &&
        unit.level > 0;
    const hasRoleInput = Boolean(unit.combatRole) || unit.side === 'ally';
    const showRoleBadge = options?.showRoleBadge !== false && hasRoleInput;
    const roleMeta = showRoleBadge
        ? getMercRoleBadge(unit.combatRole ?? (unit.side === 'ally' ? unit.code : undefined))
        : null;

    const pillY = 8;
    const pillH = 15;
    const pillCy = pillY + pillH / 2;

    const lvText = showLevel ? `Lv.${unit.level}` : '';
    ctx.font = 'bold 8.5px sans-serif';
    const lvWidth = lvText ? ctx.measureText(lvText).width + 6 : 0;

    const roleDotWidth = roleMeta ? 9 : 0;
    const bossTagWidth = isBoss ? 12 : 0;

    ctx.font = 'bold 9.5px sans-serif';
    const nameWidth = ctx.measureText(unit.name).width;
    const contentWidth =
        lvWidth +
        roleDotWidth +
        bossTagWidth +
        nameWidth +
        (lvWidth > 0 ? 3 : 0) +
        (bossTagWidth > 0 ? 2 : 0);
    const pillW = Math.min(138, Math.max(40, contentWidth + 12));
    const leftEdge = -pillW / 2;

    // Pill background
    ctx.fillStyle = isBoss ? 'rgba(46, 16, 42, 0.88)' : 'rgba(15, 23, 42, 0.82)';
    drawRoundedRect(ctx, leftEdge, pillY, pillW, pillH, 7.5);
    ctx.fill();
    ctx.strokeStyle = isBoss ? 'rgba(250, 204, 21, 0.55)' : 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    let cursorX = leftEdge + 6;
    ctx.textBaseline = 'middle';

    // Level tag
    if (lvText) {
        ctx.font = 'bold 8px sans-serif';
        ctx.fillStyle = isBoss ? '#fde047' : '#93c5fd';
        ctx.textAlign = 'left';
        ctx.fillText(lvText, cursorX, pillCy);
        cursorX += lvWidth - 2;
    }

    // 5-Role color dot
    if (roleMeta) {
        ctx.fillStyle = roleMeta.accentHex;
        ctx.beginPath();
        ctx.arc(cursorX + 3, pillCy, 3.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.7;
        ctx.stroke();
        cursorX += roleDotWidth;
    }

    // Boss crown glyph
    if (isBoss) {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(cursorX, pillCy + 2.5);
        ctx.lineTo(cursorX, pillCy - 2.5);
        ctx.lineTo(cursorX + 2.5, pillCy);
        ctx.lineTo(cursorX + 4.5, pillCy - 3.5);
        ctx.lineTo(cursorX + 6.5, pillCy);
        ctx.lineTo(cursorX + 9, pillCy - 2.5);
        ctx.lineTo(cursorX + 9, pillCy + 2.5);
        ctx.closePath();
        ctx.fill();
        cursorX += bossTagWidth;
    }

    // Unit name
    ctx.font = 'bold 9.5px sans-serif';
    ctx.fillStyle = unit.side === 'ally' ? '#e0e7ff' : isBoss ? '#fde68a' : '#fecdd3';
    ctx.textAlign = 'left';
    const maxTextW = Math.max(20, leftEdge + pillW - 5 - cursorX);
    ctx.fillText(unit.name, cursorX, pillCy, maxTextW);

    ctx.restore();
}

/** 캔버스 좌측 상단에 1.0초간 슬라이드 인/아웃되는 스킬 컷인 배너를 렌더링합니다. */
export function drawSkillCutinBanners(
    ctx: CanvasRenderingContext2D,
    banners: ActiveSkillBanner[],
    perfNow: number,
    spriteCache: Map<string, HTMLImageElement>
): void {
    if (!banners || banners.length === 0) return;

    const visible = banners.slice(-2);
    visible.forEach((banner, idx) => {
        const age = perfNow - banner.startedPerfMs;
        if (age < 0 || age >= banner.durationMs) return;
        const p = Math.max(0, Math.min(1, age / banner.durationMs));

        const enterT = p < 0.16 ? 1 - Math.pow(1 - p / 0.16, 3) : 1;
        const exitT = p > 0.78 ? (p - 0.78) / 0.22 : 0;
        const alpha = Math.max(0, Math.min(1, (p < 0.12 ? p / 0.12 : 1) * (1 - exitT)));
        const slideX = -46 * (1 - enterT) - 24 * exitT;

        const bx = 12 + slideX;
        const by = 10 + idx * 42;
        const bw = 222;
        const bh = 36;

        ctx.save();
        ctx.globalAlpha = alpha;

        // 반투명 네온 배너 배경
        const bgGrad = ctx.createLinearGradient(bx, by, bx + bw, by);
        if (banner.isSpecial) {
            bgGrad.addColorStop(0, 'rgba(120, 53, 15, 0.94)');
            bgGrad.addColorStop(0.55, 'rgba(30, 41, 59, 0.92)');
            bgGrad.addColorStop(1, 'rgba(14, 116, 144, 0.88)');
        } else if (banner.side === 'ally') {
            bgGrad.addColorStop(0, 'rgba(49, 46, 129, 0.94)');
            bgGrad.addColorStop(1, 'rgba(15, 23, 42, 0.88)');
        } else {
            bgGrad.addColorStop(0, 'rgba(136, 19, 55, 0.94)');
            bgGrad.addColorStop(1, 'rgba(15, 23, 42, 0.88)');
        }

        ctx.shadowColor = banner.isSpecial
            ? 'rgba(251, 191, 36, 0.55)'
            : banner.side === 'ally'
              ? 'rgba(99, 102, 241, 0.45)'
              : 'rgba(244, 63, 94, 0.45)';
        ctx.shadowBlur = 10;
        ctx.fillStyle = bgGrad;
        drawRoundedRect(ctx, bx, by, bw, bh, 10);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = banner.isSpecial
            ? 'rgba(251, 191, 36, 0.85)'
            : banner.side === 'ally'
              ? 'rgba(129, 140, 248, 0.72)'
              : 'rgba(251, 113, 133, 0.72)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // 좌측 원형 초상화 프레임
        const avatarCx = bx + 20;
        const avatarCy = by + bh / 2;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.beginPath();
        ctx.arc(avatarCx, avatarCy, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = banner.isSpecial ? '#fbbf24' : '#cbd5e1';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        const portraitImg = spriteCache.get(banner.code);
        if (portraitImg && portraitImg.complete && portraitImg.naturalWidth > 0) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(avatarCx, avatarCy, 12, 0, Math.PI * 2);
            ctx.clip();
            ctx.drawImage(portraitImg, avatarCx - 13, avatarCy - 14, 26, 26);
            ctx.restore();
        } else {
            ctx.fillStyle = banner.side === 'ally' ? '#a5b4fc' : '#fda4af';
            ctx.font = 'bold 11px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(banner.side === 'ally' ? '⚔️' : '👹', avatarCx, avatarCy);
        }

        // 태그 배지 (SPECIAL / MAIN / SUB / BOSS)
        const tagText = banner.isBoss
            ? 'BOSS'
            : banner.isSpecial
              ? 'SPECIAL'
              : banner.skillSlot === 'main'
                ? 'SKILL'
                : 'SUB';
        const tagX = bx + 38;
        const tagY = by + 6;
        ctx.font = '900 8px sans-serif';
        const tagW = Math.max(34, ctx.measureText(tagText).width + 8);
        ctx.fillStyle = banner.isBoss
            ? '#e11d48'
            : banner.isSpecial
              ? '#f59e0b'
              : banner.skillSlot === 'main'
                ? '#6366f1'
                : '#0ea5e9';
        drawRoundedRect(ctx, tagX, tagY, tagW, 12, 4);
        ctx.fill();

        ctx.fillStyle = banner.isSpecial ? '#0f172a' : '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tagText, tagX + tagW / 2, tagY + 6.5);

        // 시전자 이름
        ctx.font = 'bold 9.5px sans-serif';
        ctx.fillStyle = banner.isSpecial ? '#fde68a' : '#cbd5e1';
        ctx.textAlign = 'left';
        ctx.fillText(banner.casterName, tagX + tagW + 6, tagY + 6.5, bw - (tagW + 52));

        // 스킬명
        ctx.font = '900 11.5px sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(banner.skillName, tagX, by + 26, bw - 48);

        // 하단 진행 바 (1초 카운트다운 인디케이터)
        ctx.fillStyle = banner.isSpecial ? '#fbbf24' : '#818cf8';
        ctx.fillRect(bx + 8, by + bh - 2.5, Math.max(0, (bw - 16) * (1 - p)), 1.8);

        ctx.restore();
    });
}
