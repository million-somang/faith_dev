import { getMercRoleBadge, getMonsterVisual } from '@/data/azitCharacterAssets';
import type { AzitCombatStatusKind, AzitCombatVfxEvent } from '@/types/azit-game.types';
import {
    getUnitOverheadOffsetY,
    type AzitRenderableCombatUnit,
} from '@/utils/azitMonsterRenderer';

export interface UnitNameplateOptions {
    overheadY?: number;
    barW?: number;
    barH?: number;
    showRoleBadge?: boolean;
    showLevel?: boolean;
    isBoss?: boolean;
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

export function drawVfxEvent(
    ctx: CanvasRenderingContext2D,
    fx: AzitCombatVfxEvent,
    progress = 0.5
): void {
    const safeProgress = Number.isFinite(progress) ? progress : 0.5;
    const p = Math.max(0.05, Math.min(1, safeProgress));
    const fade = p > 0.75 ? Math.max(0.2, 1 - (p - 0.75) * 3.2) : 1;
    const dx = fx.toX - fx.fromX;
    const dy = fx.toY - fx.fromY;
    const angle = Math.atan2(dy, dx);

    ctx.save();
    ctx.globalAlpha = fade;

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

    if (fx.label) {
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

    // 4. Active Skill Callout Pill
    if (unit.alive && unit.activeSkillName) {
        ctx.font = 'bold 9.5px sans-serif';
        const labelW = Math.min(120, ctx.measureText(unit.activeSkillName).width + 14);
        ctx.fillStyle =
            unit.side === 'ally'
                ? 'rgba(79, 70, 229, 0.94)'
                : isBoss
                  ? 'rgba(159, 18, 57, 0.96)'
                  : 'rgba(190, 18, 60, 0.92)';
        drawRoundedRect(ctx, -labelW / 2, overheadY - 24, labelW, 14.5, 7);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 0.8;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(unit.activeSkillName, 0, overheadY - 16.5);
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
