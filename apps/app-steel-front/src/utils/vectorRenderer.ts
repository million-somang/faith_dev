import { ENEMY_MAP } from '../data/enemies';
import { getMapDefinition, isDeployableTile } from '../data/maps';
import { computeActiveSynergies } from '../data/synergies';
import { UNIT_MAP, getUnitEffectiveStats } from '../data/units';
import {
  GRID_COLS,
  GRID_ROWS,
  type ActiveEnemy,
  type AllyUnitId,
  type BiomeTheme,
  type EnemyId,
  type OutpostUpgrades,
  type PlacedUnit,
  type SteelFrontGameState,
  type SupportSkillId,
} from '../types/steelFront';
import {
  getBiomeAssetKey,
  getEnemyAssetKey,
  getSteelFrontAsset,
  getUnitAssetKey,
} from './steelFrontAssets';

const OUTLINE = '#1E1B18';

let flashCanvas: HTMLCanvasElement | null = null;
let flashCtx: CanvasRenderingContext2D | null = null;

function getWhiteFlashCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === 'undefined') return null;
  if (!flashCanvas) {
    flashCanvas = document.createElement('canvas');
    flashCtx = flashCanvas.getContext('2d');
  }
  if (!flashCanvas || !flashCtx) return null;
  const w = Math.max(1, Math.ceil(width));
  const h = Math.max(1, Math.ceil(height));
  if (flashCanvas.width !== w || flashCanvas.height !== h) {
    flashCanvas.width = w;
    flashCanvas.height = h;
  } else {
    flashCtx.clearRect(0, 0, w, h);
  }
  return { canvas: flashCanvas, ctx: flashCtx };
}

function drawWhiteFlashForImage(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const scratch = getWhiteFlashCanvas(w, h);
  if (scratch) {
    const cw = scratch.canvas.width;
    const ch = scratch.canvas.height;
    scratch.ctx.save();
    scratch.ctx.globalCompositeOperation = 'source-over';
    scratch.ctx.drawImage(sprite, 0, 0, cw, ch);
    scratch.ctx.globalCompositeOperation = 'source-in';
    scratch.ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    scratch.ctx.fillRect(0, 0, cw, ch);
    scratch.ctx.restore();
    ctx.drawImage(scratch.canvas, x, y, w, h);
  } else {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.72;
    ctx.drawImage(sprite, x, y, w, h);
    ctx.restore();
  }
}

interface BiomePalette {
  readonly skyBase: string;
  readonly terrainTint: string;
  readonly roadFill: string;
  readonly roadBorder: string;
  readonly deployFill: string;
  readonly deployBorder: string;
  readonly wallFill: string;
  readonly accentPatch: string;
}

const BIOME_PALETTES: Record<BiomeTheme, BiomePalette> = {
  grassland: {
    skyBase: '#CFE9A8',
    terrainTint: '#BCE08D',
    roadFill: '#E6D6B8',
    roadBorder: '#B99F78',
    deployFill: '#F4EFE4',
    deployBorder: '#8EB668',
    wallFill: '#8D99AE',
    accentPatch: '#9ECF6B',
  },
  snowfield: {
    skyBase: '#E5F2FA',
    terrainTint: '#CFE6F5',
    roadFill: '#D4DEE8',
    roadBorder: '#8EA5BA',
    deployFill: '#F8FBFF',
    deployBorder: '#9EC3E0',
    wallFill: '#64748B',
    accentPatch: '#B6D9F0',
  },
  riftland: {
    skyBase: '#F2E7FA',
    terrainTint: '#E5D1F5',
    roadFill: '#E8DACD',
    roadBorder: '#A98BB8',
    deployFill: '#FAF4FF',
    deployBorder: '#C19BE0',
    wallFill: '#78688C',
    accentPatch: '#D7B5F2',
  },
};

export interface PlacementGhostPreview {
  readonly unitId: AllyUnitId;
  readonly col: number;
  readonly row: number;
  readonly canPlace: boolean;
}

export interface AirstrikeLinePreview {
  readonly startX: number;
  readonly startY: number;
  readonly endX: number;
  readonly endY: number;
}

export interface PointTargetPreview {
  readonly supportId: SupportSkillId;
  readonly x: number;
  readonly y: number;
  readonly radiusCells: number;
}

export interface BattlefieldRenderOptions {
  readonly outpost: OutpostUpgrades;
  readonly selectedUnitInstanceId: string | null;
  readonly placementGhost: PlacementGhostPreview | null;
  readonly airstrikePreview: AirstrikeLinePreview | null;
  readonly pointTargetPreview: PointTargetPreview | null;
  readonly isPlacingUnit?: boolean;
  readonly animTimeSec?: number;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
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

export function drawCartoonBiomeBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  biome: BiomeTheme
): void {
  const palette = BIOME_PALETTES[biome];
  const bgImg = getSteelFrontAsset(getBiomeAssetKey(biome));

  if (bgImg) {
    ctx.drawImage(bgImg, 0, 0, width, height);
    return;
  }

  ctx.fillStyle = palette.skyBase;
  ctx.fillRect(0, 0, width, height);

  // 밝은 주간 카툰 지형 패치
  ctx.fillStyle = palette.terrainTint;
  for (let i = 0; i < 12; i += 1) {
    const px = ((i * 137) % 100) * (width / 100);
    const py = ((i * 211) % 100) * (height / 100);
    ctx.beginPath();
    ctx.ellipse(px, py, width * 0.14, height * 0.08, (i % 4) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = palette.accentPatch;
  for (let i = 0; i < 8; i += 1) {
    const px = ((i * 193 + 41) % 100) * (width / 100);
    const py = ((i * 167 + 23) % 100) * (height / 100);
    ctx.beginPath();
    ctx.arc(px, py, width * 0.035, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawUnitVectorSprite(
  ctx: CanvasRenderingContext2D,
  unitId: AllyUnitId,
  cx: number,
  cy: number,
  size: number,
  aimAngleRad = -Math.PI / 2
): void {
  const def = UNIT_MAP[unitId];
  const r = size * 0.36;

  ctx.save();
  ctx.translate(cx, cy);

  // 그림자
  ctx.fillStyle = 'rgba(30, 27, 24, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.28, r * 0.96, r * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();

  // 받침 베이스
  ctx.fillStyle = '#F7F4EE';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(2, size * 0.055);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 포신/방향 회전
  ctx.rotate(aimAngleRad + Math.PI / 2);

  ctx.fillStyle = def.accentHex;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(2, size * 0.055);

  switch (unitId) {
    case 'alpha-squad': {
      // 2인 분대 헬멧 + 소총
      ctx.fillStyle = '#3B82F6';
      ctx.beginPath();
      ctx.arc(-r * 0.3, r * 0.1, r * 0.32, 0, Math.PI * 2);
      ctx.arc(r * 0.3, r * 0.1, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#334155';
      ctx.fillRect(-r * 0.38, -r * 0.85, r * 0.14, r * 0.65);
      ctx.strokeRect(-r * 0.38, -r * 0.85, r * 0.14, r * 0.65);
      ctx.fillRect(r * 0.24, -r * 0.85, r * 0.14, r * 0.65);
      ctx.strokeRect(r * 0.24, -r * 0.85, r * 0.14, r * 0.65);
      break;
    }
    case 'iron-fang': {
      // 대전차 2연장 바주카/장갑포
      ctx.fillStyle = '#0D9488';
      drawRoundedRect(ctx, -r * 0.52, -r * 0.35, r * 1.04, r * 0.82, r * 0.2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(-r * 0.18, -r * 1.02, r * 0.36, r * 0.82);
      ctx.strokeRect(-r * 0.18, -r * 1.02, r * 0.36, r * 0.82);
      break;
    }
    case 'mk4-sentinel': {
      // 중장갑 팔각 포탑 + 쌍열 유탄포
      ctx.fillStyle = '#4F46E5';
      drawRoundedRect(ctx, -r * 0.58, -r * 0.5, r * 1.16, r * 1.0, r * 0.25);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(-r * 0.34, -r * 0.96, r * 0.24, r * 0.58);
      ctx.strokeRect(-r * 0.34, -r * 0.96, r * 0.24, r * 0.58);
      ctx.fillRect(r * 0.1, -r * 0.96, r * 0.24, r * 0.58);
      ctx.strokeRect(r * 0.1, -r * 0.96, r * 0.24, r * 0.58);
      break;
    }
    case 'pyro-breacher': {
      // 화염 탱크 + 방사 노즐
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(0, r * 0.12, r * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(-r * 0.2, -r * 0.35);
      ctx.lineTo(0, -r * 1.05);
      ctx.lineTo(r * 0.2, -r * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'vanguard-sniper': {
      // 망원 초장거리 저격총
      ctx.fillStyle = '#059669';
      ctx.beginPath();
      ctx.arc(0, r * 0.12, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#334155';
      ctx.fillRect(-r * 0.1, -r * 1.18, r * 0.2, r * 1.05);
      ctx.strokeRect(-r * 0.1, -r * 1.18, r * 0.2, r * 1.05);
      break;
    }
    case 'aegis-radar': {
      // 회전 레이더 접시
      ctx.fillStyle = '#0284C7';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E0F2FE';
      ctx.beginPath();
      ctx.arc(0, -r * 0.18, r * 0.35, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'cryo-warden': {
      // 냉기 결정 코어
      ctx.fillStyle = '#06B6D4';
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (i * Math.PI) / 3;
        const px = Math.cos(a) * r * 0.62;
        const py = Math.sin(a) * r * 0.62;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ECFEFF';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'rail-valkyrie': {
      // 듀얼 전자기 레일
      ctx.fillStyle = '#7C3AED';
      drawRoundedRect(ctx, -r * 0.52, -r * 0.38, r * 1.04, r * 0.85, r * 0.2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#DDD6FE';
      ctx.fillRect(-r * 0.32, -r * 1.12, r * 0.16, r * 0.9);
      ctx.strokeRect(-r * 0.32, -r * 1.12, r * 0.16, r * 0.9);
      ctx.fillRect(r * 0.16, -r * 1.12, r * 0.16, r * 0.9);
      ctx.strokeRect(r * 0.16, -r * 1.12, r * 0.16, r * 0.9);
      break;
    }
    case 'siege-mortar': {
      // 대구경 곡사 포신
      ctx.fillStyle = '#D97706';
      drawRoundedRect(ctx, -r * 0.62, -r * 0.45, r * 1.24, r * 0.95, r * 0.22);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.arc(0, -r * 0.25, r * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'arc-plasma': {
      // 플라즈마 코일 구
      ctx.fillStyle = '#EC4899';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FCE7F3';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

export function drawEnemyVectorSprite(
  ctx: CanvasRenderingContext2D,
  enemyId: EnemyId,
  cx: number,
  cy: number,
  size: number,
  isBurrowed = false
): void {
  const r = size * (enemyId === 'omega-spire' ? 0.45 : enemyId === 'avalanche-titan' ? 0.42 : 0.32);

  ctx.save();
  ctx.translate(cx, cy);
  if (isBurrowed) {
    ctx.globalAlpha = 0.55;
  }

  // 그림자
  ctx.fillStyle = 'rgba(30, 27, 24, 0.24)';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.32, r * 0.95, r * 0.65, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(2, size * 0.055);

  const colorMap: Record<EnemyId, string> = {
    skitterling: '#EF4444',
    spitter: '#84CC16',
    'carapace-brute': '#B45309',
    burrower: '#D97706',
    'shield-weaver': '#0EA5E9',
    'brood-carrier': '#9333EA',
    'void-stalker': '#6D28D9',
    'avalanche-titan': '#0284C7',
    'omega-spire': '#BE123C',
  };

  if (isBurrowed) {
    // 잠복 흙더미 실루엣
    ctx.fillStyle = '#92400E';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  // 다리 / 갑각 돌기
  ctx.beginPath();
  for (let i = -1; i <= 1; i += 1) {
    ctx.moveTo(-r * 0.95, i * r * 0.4);
    ctx.lineTo(r * 0.95, i * r * 0.4);
  }
  ctx.stroke();

  // 몸체
  ctx.fillStyle = colorMap[enemyId];
  ctx.beginPath();
  if (enemyId === 'omega-spire') {
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r * 0.95 : r * 0.68;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else {
    ctx.ellipse(0, 0, r * 0.78, r * 0.92, 0, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();

  // 눈/코어 하이라이트 (남쪽 방벽 방향)
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(-r * 0.25, r * 0.35, r * 0.16, 0, Math.PI * 2);
  ctx.arc(r * 0.25, r * 0.35, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function drawSupportVectorIcon(
  ctx: CanvasRenderingContext2D,
  supportId: SupportSkillId,
  cx: number,
  cy: number,
  size: number
): void {
  const r = size * 0.35;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(2, size * 0.055);

  switch (supportId) {
    case 'fx22-airstrike':
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.85, r * 0.65);
      ctx.lineTo(0, r * 0.25);
      ctx.lineTo(-r * 0.85, r * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'drop-pod':
      ctx.fillStyle = '#2563EB';
      drawRoundedRect(ctx, -r * 0.55, -r * 0.75, r * 1.1, r * 1.5, r * 0.35);
      ctx.fill();
      ctx.stroke();
      break;
    case 'ac90-loitering':
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'satellite-emp':
      ctx.fillStyle = '#6366F1';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
  }

  ctx.restore();
}

function renderUnitOnGrid(
  ctx: CanvasRenderingContext2D,
  unit: PlacedUnit,
  cellW: number,
  cellH: number,
  isSelected: boolean,
  simTimeSec: number
): void {
  const cx = (unit.col + 0.5) * cellW;
  const cy = (unit.row + 0.5) * cellH;
  const drawSize = Math.min(cellW, cellH) * 0.84;

  const isRecoiling = unit.recoilUntilSec > simTimeSec;
  const recoilShift = isRecoiling ? 3 : 0;
  const drawCx = cx - Math.cos(unit.aimAngleRad) * recoilShift;
  const drawCy = cy - Math.sin(unit.aimAngleRad) * recoilShift;
  const isHitFlashing = unit.hitFlashUntilSec > simTimeSec;

  if (!unit.isTemporaryDropPod && unit.level === 4) {
    ctx.save();
    ctx.fillStyle = 'rgba(124, 58, 237, 0.12)';
    ctx.strokeStyle = '#7C3AED';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, drawSize * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (!unit.isTemporaryDropPod && unit.level === 5) {
    const pulse = 0.5 + 0.5 * Math.sin(simTimeSec * 5.2);
    ctx.save();
    ctx.fillStyle = 'rgba(245, 158, 11, 0.18)';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, drawSize * (0.48 + pulse * 0.045), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, drawSize * (0.43 + (1 - pulse) * 0.03), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (isSelected) {
    ctx.save();
    ctx.fillStyle = 'rgba(79, 70, 229, 0.16)';
    ctx.strokeStyle = '#4F46E5';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, drawSize * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  const sprite = getSteelFrontAsset(getUnitAssetKey(unit.unitId));
  if (sprite) {
    ctx.save();
    ctx.translate(drawCx, drawCy);
    ctx.rotate(unit.aimAngleRad + Math.PI / 2);
    ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
    if (isHitFlashing) {
      drawWhiteFlashForImage(ctx, sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
    }
    ctx.restore();
  } else {
    drawUnitVectorSprite(ctx, unit.unitId, drawCx, drawCy, drawSize, unit.aimAngleRad);
    if (isHitFlashing) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.arc(drawCx, drawCy, drawSize * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // 디펜서 HP 바 (가득 찬 상태는 은은하게, 손상 시 앰버/로즈 강조)
  const fallbackHp = UNIT_MAP[unit.unitId].baseHp;
  const maxHp = Math.max(1, Number.isFinite(unit.maxHp) ? unit.maxHp : fallbackHp);
  const hp = Math.max(0, Math.min(maxHp, Number.isFinite(unit.hp) ? unit.hp : maxHp));
  const hpRatio = hp / maxHp;
  const isDamaged = hp < maxHp;
  const barW = Math.max(22, cellW * 0.62);
  const barH = 4;
  const barX = cx - barW / 2;
  const barY = cy + drawSize * 0.42;

  ctx.save();
  ctx.globalAlpha = isDamaged ? 1 : 0.45;
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.fillRect(barX, barY, barW, barH);
  ctx.strokeRect(barX, barY, barW, barH);
  ctx.fillStyle = !isDamaged ? '#10B981' : hpRatio > 0.4 ? '#F59E0B' : '#E11D48';
  ctx.fillRect(barX + 0.5, barY + 0.5, (barW - 1) * hpRatio, barH - 1);
  ctx.restore();

  // 레벨 배지 (우상단) 또는 임시 드롭 포드 표시
  ctx.save();
  const badgeX = cx + cellW * 0.28;
  const badgeY = cy - cellH * 0.28;
  const isLv5 = !unit.isTemporaryDropPod && unit.level === 5;
  const badgeBg = unit.isTemporaryDropPod
    ? '#2563EB'
    : unit.level === 5
      ? '#F59E0B'
      : unit.level === 4
        ? '#7C3AED'
        : unit.level === 3
          ? '#D1FAE5'
          : unit.level === 2
            ? '#DBEAFE'
            : '#FFFFFF';
  const badgeFg = unit.isTemporaryDropPod
    ? '#FFFFFF'
    : unit.level >= 4
      ? '#FFFFFF'
      : unit.level === 3
        ? '#047857'
        : unit.level === 2
          ? '#1D4ED8'
          : OUTLINE;
  const badgeBorder = isLv5 ? '#FEF08A' : OUTLINE;
  const badgeRadius = Math.max(isLv5 ? 8.5 : 7, cellW * (isLv5 ? 0.165 : 0.14));

  ctx.fillStyle = badgeBg;
  ctx.strokeStyle = badgeBorder;
  ctx.lineWidth = isLv5 ? 2 : 1.6;
  ctx.beginPath();
  ctx.arc(badgeX, badgeY, badgeRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (isLv5) {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(badgeX, badgeY, badgeRadius + 1.2, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = badgeFg;
  ctx.font = `800 ${Math.max(isLv5 ? 8.5 : 9, Math.round(cellW * (isLv5 ? 0.15 : 0.17)))}px "JetBrains Mono", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    unit.isTemporaryDropPod
      ? `${Math.ceil(unit.remainingLifetimeSec ?? 0)}`
      : isLv5
        ? '★5'
        : `${unit.level}`,
    badgeX,
    badgeY + 0.5
  );
  ctx.restore();
}

function renderEnemyOnGrid(
  ctx: CanvasRenderingContext2D,
  enemy: ActiveEnemy,
  cellW: number,
  cellH: number,
  simTimeSec: number,
  forwardAngleRad: number
): void {
  const cx = enemy.x * cellW;
  const cy = enemy.y * cellH;
  const def = ENEMY_MAP[enemy.enemyId];
  const scale =
    enemy.enemyId === 'omega-spire'
      ? 1.65
      : enemy.enemyId === 'avalanche-titan'
        ? 1.45
        : 0.78;
  const drawSize = Math.min(cellW, cellH) * scale;

  const isStunned = enemy.stunUntilSec > simTimeSec;
  const walkPhase = Number.isFinite(enemy.walkPhase) ? enemy.walkPhase : 0;
  const bounceY =
    isStunned || enemy.isBurrowed ? 0 : Math.abs(Math.sin(walkPhase)) * cellH * 0.08;
  const wobbleRad =
    isStunned || enemy.isBurrowed ? 0 : Math.sin(walkPhase) * 0.12;

  const altCells = Number.isFinite(def.altitudeCells) ? def.altitudeCells : 0;
  const altPx = altCells * cellH;

  const isLunging = enemy.attackLungeUntilSec > simTimeSec;
  const lungeScale = isLunging ? 1.12 : 1;
  const lungeShift = isLunging ? Math.min(cellW, cellH) * 0.12 : 0;
  const bodyX = cx + Math.cos(forwardAngleRad) * lungeShift;
  const bodyY = cy - altPx - bounceY + Math.sin(forwardAngleRad) * lungeShift;

  // 접지 그림자 vs 비행체 고도 그림자
  ctx.save();
  const shadowScale = altCells > 0 ? 0.78 : 0.92;
  ctx.fillStyle = altCells > 0 ? 'rgba(30, 27, 24, 0.18)' : 'rgba(30, 27, 24, 0.25)';
  ctx.beginPath();
  ctx.ellipse(
    cx,
    cy + drawSize * (0.28 + altCells),
    drawSize * 0.34 * shadowScale,
    drawSize * 0.16 * shadowScale,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.restore();

  // 보스 맥동 오라 & 페이즈 링
  const isBoss =
    enemy.enemyId === 'avalanche-titan' || enemy.enemyId === 'omega-spire';
  if (isBoss) {
    const isPhase3 = enemy.bossPhase === 3;
    const isPhase2 = enemy.bossPhase === 2;
    const pulseFreq = isPhase3 ? 9 : isPhase2 ? 5.5 : 3.2;
    const pulse = 0.5 + 0.5 * Math.sin(simTimeSec * pulseFreq);

    ctx.save();
    ctx.fillStyle = isPhase3
      ? 'rgba(225, 29, 72, 0.24)'
      : isPhase2
        ? 'rgba(245, 158, 11, 0.20)'
        : enemy.enemyId === 'avalanche-titan'
          ? 'rgba(56, 189, 248, 0.20)'
          : 'rgba(244, 63, 94, 0.20)';
    ctx.beginPath();
    ctx.arc(bodyX, bodyY, drawSize * (0.56 + pulse * 0.08), 0, Math.PI * 2);
    ctx.fill();

    if (isPhase3) {
      ctx.strokeStyle = '#E11D48';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(bodyX, bodyY, drawSize * (0.56 + pulse * 0.09), 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(bodyX, bodyY, drawSize * (0.47 + (1 - pulse) * 0.06), 0, Math.PI * 2);
      ctx.stroke();
    } else if (isPhase2) {
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(bodyX, bodyY, drawSize * (0.54 + pulse * 0.07), 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(bodyX, bodyY, drawSize * (0.46 + pulse * 0.04), 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = enemy.enemyId === 'avalanche-titan' ? '#38BDF8' : '#FB7185';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(bodyX, bodyY, drawSize * (0.52 + pulse * 0.06), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  const isHitFlashing = enemy.hitFlashUntilSec > simTimeSec;
  const sprite = getSteelFrontAsset(getEnemyAssetKey(enemy.enemyId));

  ctx.save();
  ctx.translate(bodyX, bodyY);
  ctx.rotate(wobbleRad);
  ctx.scale(lungeScale, lungeScale);
  if (sprite && !enemy.isBurrowed) {
    ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
    if (isHitFlashing) {
      drawWhiteFlashForImage(ctx, sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
    }
  } else {
    drawEnemyVectorSprite(ctx, enemy.enemyId, 0, 0, drawSize, enemy.isBurrowed);
    if (isHitFlashing) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.arc(0, 0, drawSize * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 상태 효과 링 (EMP 스턴 / 빙결 / 화상)
  if (isStunned) {
    ctx.save();
    ctx.strokeStyle = '#6366F1';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(bodyX, bodyY, drawSize * 0.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (enemy.slowUntilSec > simTimeSec) {
    ctx.save();
    ctx.strokeStyle = '#06B6D4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bodyX, bodyY, drawSize * 0.44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // HP + Shield 바
  const barW = Math.max(24, cellW * (isBoss ? 0.88 : 0.65));
  const barH = 5;
  const barX = bodyX - barW / 2;
  const barY = bodyY - drawSize * 0.48 - 6;

  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.fillRect(barX, barY, barW, barH);
  ctx.strokeRect(barX, barY, barW, barH);

  const hpRatio = Math.max(0, Math.min(1, enemy.hp / Math.max(1, enemy.maxHp)));
  ctx.fillStyle = isBoss ? '#E11D48' : '#EF4444';
  ctx.fillRect(barX + 0.5, barY + 0.5, (barW - 1) * hpRatio, barH - 1);

  if (enemy.shield > 0 && enemy.maxShield > 0) {
    const shieldRatio = Math.max(0, Math.min(1, enemy.shield / enemy.maxShield));
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(barX, barY - 4, barW * shieldRatio, 2.5);
  }
  ctx.restore();
}

function renderBossTelegraphLaser(
  ctx: CanvasRenderingContext2D,
  enemy: ActiveEnemy,
  cellW: number,
  cellH: number,
  simTimeSec: number
): void {
  const def = ENEMY_MAP[enemy.enemyId];
  const altCells = Number.isFinite(def.altitudeCells) ? def.altitudeCells : 0;
  const startX = enemy.x * cellW;
  const startY = enemy.y * cellH - altCells * cellH;
  const targetX = enemy.telegraphTargetX * cellW;
  const targetY = enemy.telegraphTargetY * cellH;
  const pulse = 0.5 + 0.5 * Math.sin(simTimeSec * 24);

  ctx.save();
  // 외곽 경고 레이저선
  ctx.strokeStyle = `rgba(225, 29, 72, ${0.58 + pulse * 0.36})`;
  ctx.lineWidth = 4 + pulse * 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(targetX, targetY);
  ctx.stroke();

  // 중심 앰버/옐로우 맥동 코어
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([8, 4]);
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(targetX, targetY);
  ctx.stroke();

  // 타겟 조준 레티클
  ctx.setLineDash([]);
  const reticleR = Math.min(cellW, cellH) * (0.26 + pulse * 0.06);
  ctx.strokeStyle = '#E11D48';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(targetX, targetY, reticleR, 0, Math.PI * 2);
  ctx.stroke();

  const cross = reticleR * 1.35;
  ctx.beginPath();
  ctx.moveTo(targetX - cross, targetY);
  ctx.lineTo(targetX - reticleR * 0.45, targetY);
  ctx.moveTo(targetX + reticleR * 0.45, targetY);
  ctx.lineTo(targetX + cross, targetY);
  ctx.moveTo(targetX, targetY - cross);
  ctx.lineTo(targetX, targetY - reticleR * 0.45);
  ctx.moveTo(targetX, targetY + reticleR * 0.45);
  ctx.lineTo(targetX, targetY + cross);
  ctx.stroke();

  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(targetX, targetY, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function renderBattlefieldCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: SteelFrontGameState,
  options: BattlefieldRenderOptions
): void {
  const cellW = width / GRID_COLS;
  const cellH = height / GRID_ROWS;
  const mapDef = getMapDefinition(state.mapId);
  const palette = BIOME_PALETTES[state.biome];
  const hasBgImg = getSteelFrontAsset(getBiomeAssetKey(state.biome)) !== null;
  const isPlacing = options.isPlacingUnit === true;
  const animTime =
    typeof options.animTimeSec === 'number' && Number.isFinite(options.animTimeSec)
      ? options.animTimeSec
      : state.simTimeSec;
  const occupiedSet = new Set(state.units.map((u) => `${u.col},${u.row}`));

  ctx.save();

  // 화면 흔들림 (결정론적 사인/코사인 진동)
  if (Number.isFinite(state.screenShakeIntensity) && state.screenShakeIntensity > 0.01) {
    const amp = Math.min(1, Math.max(0, state.screenShakeIntensity)) * 6;
    const shakeX = Math.sin(state.simTimeSec * 97) * amp;
    const shakeY = Math.cos(state.simTimeSec * 113) * amp;
    ctx.translate(shakeX, shakeY);
  }

  // 1. 지형 배경
  drawCartoonBiomeBackground(ctx, width, height, state.biome);

  // 2. 타일 그리드 (투명 오버레이 vs 오프라인 벡터 폴백)
  for (let row = 0; row < GRID_ROWS; row += 1) {
    for (let col = 0; col < GRID_COLS; col += 1) {
      const kind = mapDef.tiles[row][col];
      const tx = col * cellW;
      const ty = row * cellH;
      const pad = 2.5;

      if (kind === 'road' || kind === 'spawn') {
        if (!hasBgImg) {
          ctx.fillStyle = palette.roadFill;
          ctx.strokeStyle = palette.roadBorder;
          ctx.lineWidth = 1.5;
          drawRoundedRect(ctx, tx + 1, ty + 1, cellW - 2, cellH - 2, 6);
          ctx.fill();
          ctx.stroke();
        }

        if (kind === 'spawn') {
          const sx = tx + cellW / 2;
          const sy = ty + cellH / 2;
          const portalR = Math.min(cellW, cellH) * 0.26;
          ctx.save();
          ctx.fillStyle = hasBgImg ? 'rgba(225, 29, 72, 0.24)' : '#E11D48';
          ctx.strokeStyle = hasBgImg ? '#FB7185' : OUTLINE;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sx, sy, portalR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          if (hasBgImg) {
            ctx.fillStyle = '#E11D48';
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(sx, sy, portalR * 0.52, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        }

        if (isPlacing) {
          ctx.save();
          ctx.fillStyle = 'rgba(30, 27, 24, 0.14)';
          ctx.fillRect(tx, ty, cellW, cellH);
          ctx.restore();
        }
      } else if (kind === 'deploy') {
        const isOccupied = occupiedSet.has(`${col},${row}`);
        if (!isPlacing && !isOccupied) {
          // Neutral ivory/slate tactical deploy pad (no emerald green in idle state)
          ctx.save();
          ctx.fillStyle = hasBgImg
            ? 'rgba(255, 252, 245, 0.30)'
            : 'rgba(255, 255, 255, 0.78)';
          ctx.strokeStyle = hasBgImg
            ? 'rgba(51, 65, 85, 0.42)'
            : palette.deployBorder;
          ctx.lineWidth = 1.5;
          drawRoundedRect(ctx, tx + pad, ty + pad, cellW - pad * 2, cellH - pad * 2, 8);
          ctx.fill();
          ctx.stroke();

          const inset = 5;
          const bLen = Math.min(cellW, cellH) * 0.14;
          const left = tx + inset;
          const right = tx + cellW - inset;
          const top = ty + inset;
          const bottom = ty + cellH - inset;
          ctx.strokeStyle = 'rgba(51, 65, 85, 0.55)';
          ctx.lineWidth = 1.8;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(left, top + bLen);
          ctx.lineTo(left, top);
          ctx.lineTo(left + bLen, top);
          ctx.moveTo(right - bLen, top);
          ctx.lineTo(right, top);
          ctx.lineTo(right, top + bLen);
          ctx.moveTo(left, bottom - bLen);
          ctx.lineTo(left, bottom);
          ctx.lineTo(left + bLen, bottom);
          ctx.moveTo(right - bLen, bottom);
          ctx.lineTo(right, bottom);
          ctx.lineTo(right, bottom - bLen);
          ctx.stroke();

          // Faint center cross reticle (+)
          const mx = tx + cellW / 2;
          const my = ty + cellH / 2;
          const cr = Math.min(cellW, cellH) * 0.1;
          ctx.strokeStyle = 'rgba(51, 65, 85, 0.32)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(mx - cr, my);
          ctx.lineTo(mx + cr, my);
          ctx.moveTo(mx, my - cr);
          ctx.lineTo(mx, my + cr);
          ctx.stroke();
          ctx.restore();
        } else if (!hasBgImg && isOccupied) {
          ctx.save();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
          ctx.strokeStyle = palette.deployBorder;
          ctx.lineWidth = 1.5;
          drawRoundedRect(ctx, tx + pad, ty + pad, cellW - pad * 2, cellH - pad * 2, 8);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        if (isPlacing && !isOccupied) {
          const pulse = 0.5 + 0.5 * Math.sin(animTime * 4.5);
          const fillAlpha = 0.22 + pulse * 0.1;

          ctx.save();
          ctx.fillStyle = `rgba(16, 185, 129, ${fillAlpha.toFixed(3)})`;
          ctx.strokeStyle = '#059669';
          ctx.lineWidth = 2.2;
          ctx.setLineDash([]);
          drawRoundedRect(ctx, tx + pad, ty + pad, cellW - pad * 2, cellH - pad * 2, 8);
          ctx.fill();
          ctx.stroke();

          // L-shaped corner brackets at all 4 corners
          const inset = 4.5;
          const bracketLen = Math.min(cellW, cellH) * 0.18;
          const left = tx + inset;
          const right = tx + cellW - inset;
          const top = ty + inset;
          const bottom = ty + cellH - inset;

          ctx.strokeStyle = '#059669';
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          // Top-left
          ctx.moveTo(left, top + bracketLen);
          ctx.lineTo(left, top);
          ctx.lineTo(left + bracketLen, top);
          // Top-right
          ctx.moveTo(right - bracketLen, top);
          ctx.lineTo(right, top);
          ctx.lineTo(right, top + bracketLen);
          // Bottom-left
          ctx.moveTo(left, bottom - bracketLen);
          ctx.lineTo(left, bottom);
          ctx.lineTo(left + bracketLen, bottom);
          // Bottom-right
          ctx.moveTo(right - bracketLen, bottom);
          ctx.lineTo(right, bottom);
          ctx.lineTo(right, bottom - bracketLen);
          ctx.stroke();

          // Bouncing cartoon downward arrow (▼)
          const bounceY = Math.sin(animTime * 6.0) * (cellH * 0.065);
          const arrowCx = tx + cellW / 2;
          const arrowCy = ty + cellH * 0.44 + bounceY;
          const halfHeadW = Math.min(cellW, cellH) * 0.2;
          const halfStemW = halfHeadW * 0.42;
          const topY = arrowCy - cellH * 0.16;
          const shoulderY = arrowCy - cellH * 0.01;
          const tipY = arrowCy + cellH * 0.18;

          ctx.fillStyle = '#10B981';
          ctx.strokeStyle = OUTLINE;
          ctx.lineWidth = 2.4;
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(arrowCx - halfStemW, topY);
          ctx.lineTo(arrowCx + halfStemW, topY);
          ctx.lineTo(arrowCx + halfStemW, shoulderY);
          ctx.lineTo(arrowCx + halfHeadW, shoulderY);
          ctx.lineTo(arrowCx, tipY);
          ctx.lineTo(arrowCx - halfHeadW, shoulderY);
          ctx.lineTo(arrowCx - halfStemW, shoulderY);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      } else if (kind === 'blocked') {
        if (!hasBgImg) {
          ctx.save();
          ctx.fillStyle = 'rgba(45, 42, 38, 0.08)';
          drawRoundedRect(ctx, tx + pad, ty + pad, cellW - pad * 2, cellH - pad * 2, 8);
          ctx.fill();
          ctx.restore();
        }
        if (isPlacing) {
          ctx.save();
          ctx.fillStyle = 'rgba(30, 27, 24, 0.20)';
          ctx.fillRect(tx, ty, cellW, cellH);
          ctx.restore();
        }
      } else if (kind === 'wall') {
        const isWallGate =
          row === mapDef.wallPoint.row && col === mapDef.wallPoint.col;
        ctx.save();
        if (hasBgImg) {
          ctx.fillStyle = isWallGate
            ? 'rgba(51, 65, 85, 0.62)'
            : 'rgba(100, 116, 139, 0.34)';
          ctx.strokeStyle = isWallGate
            ? 'rgba(255, 255, 255, 0.68)'
            : 'rgba(255, 255, 255, 0.32)';
          ctx.lineWidth = isWallGate ? 2 : 1.5;
          drawRoundedRect(ctx, tx + 1.5, ty + 3, cellW - 3, cellH - 5, 6);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = isWallGate ? '#F8FAFC' : 'rgba(226, 232, 240, 0.72)';
          ctx.fillRect(tx + cellW * 0.2, ty + cellH * 0.38, cellW * 0.6, cellH * 0.16);
        } else {
          ctx.fillStyle = palette.wallFill;
          ctx.strokeStyle = OUTLINE;
          ctx.lineWidth = 2;
          drawRoundedRect(ctx, tx + 1.5, ty + 3, cellW - 3, cellH - 5, 6);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#E2E8F0';
          ctx.fillRect(tx + cellW * 0.2, ty + cellH * 0.38, cellW * 0.6, cellH * 0.16);
        }
        ctx.restore();
      }
    }
  }

  // 3. 진행 방향 가이드 (배경 이미지 모드에서는 점선 생략, 방향 셰브론만 유지)
  ctx.save();
  if (!hasBgImg) {
    ctx.strokeStyle = 'rgba(45, 42, 38, 0.22)';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 6]);
    for (const path of mapDef.paths) {
      ctx.beginPath();
      path.forEach((pt, idx) => {
        const px = (pt.col + 0.5) * cellW;
        const py = (pt.row + 0.5) * cellH;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }
  }

  ctx.setLineDash([]);
  ctx.fillStyle = hasBgImg ? 'rgba(255, 255, 255, 0.48)' : 'rgba(45, 42, 38, 0.32)';
  for (const path of mapDef.paths) {
    for (let i = 0; i < path.length - 1; i += 2) {
      const a = path[i];
      const b = path[i + 1];
      const mx = ((a.col + b.col) * 0.5 + 0.5) * cellW;
      const my = ((a.row + b.row) * 0.5 + 0.5) * cellH;
      const ang = Math.atan2((b.row - a.row) * cellH, (b.col - a.col) * cellW);
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(4.5, 0);
      ctx.lineTo(-3, -3);
      ctx.lineTo(-1.5, 0);
      ctx.lineTo(-3, 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();

  // 4. 화선 링크 시너지 연결선
  const { links } = computeActiveSynergies(state.units);
  for (const link of links) {
    ctx.save();
    ctx.strokeStyle = link.colorHex;
    ctx.lineWidth = 3;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo((link.fromCol + 0.5) * cellW, (link.fromRow + 0.5) * cellH);
    ctx.lineTo((link.toCol + 0.5) * cellW, (link.toRow + 0.5) * cellH);
    ctx.stroke();
    ctx.restore();
  }

  // 5. 선택된 유닛 사거리 원
  if (options.selectedUnitInstanceId) {
    const selected = state.units.find((u) => u.instanceId === options.selectedUnitInstanceId);
    if (selected) {
      const stats = getUnitEffectiveStats(
        selected.unitId,
        selected.level,
        options.outpost.armyFirepowerLv
      );
      const hasTactical = selected.activeSynergies.includes('tactical-armor-pierce');
      const rPx = stats.rangeCells * (hasTactical ? 1.12 : 1.0) * Math.min(cellW, cellH);
      ctx.save();
      ctx.fillStyle = 'rgba(79, 70, 229, 0.09)';
      ctx.strokeStyle = '#4F46E5';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc((selected.col + 0.5) * cellW, (selected.row + 0.5) * cellH, rPx, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // 6. AC-90 선회 화력 구역
  for (const zone of state.activeSupportZones) {
    ctx.save();
    const zx = zone.x * cellW;
    const zy = zone.y * cellH;
    const zr = zone.radiusCells * Math.min(cellW, cellH);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(zx, zy, zr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 7. 배치 유닛 렌더링
  for (const unit of state.units) {
    renderUnitOnGrid(
      ctx,
      unit,
      cellW,
      cellH,
      unit.instanceId === options.selectedUnitInstanceId,
      state.simTimeSec
    );
  }

  // 8. 크리살리스 적군 렌더링
  for (const enemy of state.enemies) {
    const path = mapDef.paths[enemy.pathIndex % mapDef.paths.length];
    let forwardAngleRad = Math.PI / 2;
    if (path && path.length >= 2) {
      const segIdx = Math.max(0, Math.min(path.length - 2, Math.floor(enemy.pathProgress)));
      const a = path[segIdx];
      const b = path[segIdx + 1];
      forwardAngleRad = Math.atan2((b.row - a.row) * cellH, (b.col - a.col) * cellW);
    }
    renderEnemyOnGrid(ctx, enemy, cellW, cellH, state.simTimeSec, forwardAngleRad);
  }

  // 8.5. 보스 공격 예고 레이저선 (Telegraph)
  for (const enemy of state.enemies) {
    if (enemy.telegraphUntilSec > state.simTimeSec) {
      renderBossTelegraphLaser(ctx, enemy, cellW, cellH, state.simTimeSec);
    }
  }

  // 9. 무기군별 맞춤 탄환/포탄/빔/전격/적 반격 투사체
  for (const p of state.projectiles) {
    const x1 = p.fromX * cellW;
    const y1 = p.fromY * cellH;
    const x2 = p.toX * cellW;
    const y2 = p.toY * cellH;
    const prog = Math.max(0, Math.min(1, p.progress));
    const px = x1 + (x2 - x1) * prog;
    const py = y1 + (y2 - y1) * prog;
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const fade = Math.max(0, 1 - prog);

    ctx.save();
    switch (p.kind) {
      case 'rifle-bullet': {
        // Dual-tracer golden-amber rifle burst with tapered tail
        ctx.translate(px, py);
        ctx.rotate(ang);
        for (const offsetY of [-2.2, 2.2]) {
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.52)';
          ctx.lineWidth = 2.0;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-14, offsetY);
          ctx.lineTo(-2, offsetY);
          ctx.stroke();

          ctx.fillStyle = '#FDE047';
          ctx.strokeStyle = OUTLINE;
          ctx.lineWidth = 1.0;
          drawRoundedRect(ctx, -3, offsetY - 1.1, 6, 2.2, 1.1);
          ctx.fill();
          ctx.stroke();
        }
        break;
      }
      case 'ap-rocket': {
        // Pointed teal/steel armor-piercing rocket + smoke puffs + thruster flame
        ctx.translate(px, py);
        ctx.rotate(ang);
        // Trailing smoke puffs
        ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
        ctx.beginPath();
        ctx.arc(-13, 0, 2.4, 0, Math.PI * 2);
        ctx.arc(-19, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
        // Thruster flame
        ctx.fillStyle = '#67E8F9';
        ctx.beginPath();
        ctx.moveTo(-5, -2);
        ctx.lineTo(-12, 0);
        ctx.lineTo(-5, 2);
        ctx.closePath();
        ctx.fill();
        // Finned body
        ctx.fillStyle = '#1E293B';
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1.1;
        ctx.fillRect(-6, -2.25, 8, 4.5);
        ctx.strokeRect(-6, -2.25, 8, 4.5);
        // Pointed teal warhead
        ctx.fillStyle = '#0D9488';
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(1.5, -2.8);
        ctx.lineTo(1.5, 2.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'tank-shell': {
        // Heavy rounded iron artillery shell on low parabolic arc + shadow + flame
        const arcLift = 4 * prog * (1 - prog) * 14;
        ctx.fillStyle = 'rgba(30, 27, 24, 0.22)';
        ctx.beginPath();
        ctx.ellipse(px, py + 2, 5.5, 2.6, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.translate(px, py - arcLift);
        ctx.rotate(ang);
        // Rear propellant flame
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.moveTo(-5, -2.8);
        ctx.lineTo(-13, 0);
        ctx.lineTo(-5, 2.8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.moveTo(-5, -1.4);
        ctx.lineTo(-9.5, 0);
        ctx.lineTo(-5, 1.4);
        ctx.closePath();
        ctx.fill();
        // Shell body
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1.8;
        drawRoundedRect(ctx, -6.5, -3.25, 13, 6.5, 3);
        ctx.fill();
        ctx.stroke();
        // Indigo warhead band
        ctx.fillStyle = '#4F46E5';
        ctx.fillRect(0.5, -2.6, 3.2, 5.2);
        break;
      }
      case 'mortar-shell': {
        // Large high-explosive mortar bomb on high parabolic arc with perspective scaling
        const arcLift = 4 * prog * (1 - prog) * 42;
        const scale = 1 + 0.45 * Math.sin(Math.PI * prog);
        const shadowScale = Math.max(0.55, 1 - 0.35 * Math.sin(Math.PI * prog));

        // Ground shadow on straight path
        ctx.fillStyle = 'rgba(30, 27, 24, 0.26)';
        ctx.beginPath();
        ctx.ellipse(px, py + 2, 7.5 * shadowScale, 3.6 * shadowScale, 0, 0, Math.PI * 2);
        ctx.fill();

        // Dark smoke puffs along previous trajectory
        for (const backStep of [0.06, 0.13]) {
          const bp = prog - backStep;
          if (bp > 0) {
            const bpx = x1 + (x2 - x1) * bp;
            const bpy = y1 + (y2 - y1) * bp - 4 * bp * (1 - bp) * 42;
            ctx.fillStyle = `rgba(87, 83, 78, ${(0.55 - backStep * 2).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(bpx, bpy, 3.2 + backStep * 18, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        ctx.translate(px, py - arcLift);
        ctx.scale(scale, scale);
        ctx.fillStyle = '#1E293B';
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Amber band
        ctx.fillStyle = '#D97706';
        ctx.beginPath();
        ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
        ctx.fill();
        // Specular dot
        ctx.fillStyle = '#FEF3C7';
        ctx.beginPath();
        ctx.arc(-1.8, -1.8, 1.4, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'flame': {
        // Expanding 3-layer fire plume growing from 5px to 11px
        const rOuter = 5 + prog * 6;
        const dx = Math.cos(ang);
        const dy = Math.sin(ang);
        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.arc(px - dx * 4, py - dy * 4, rOuter, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(px, py, rOuter * 0.78, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(px + dx * 2, py + dy * 2, rOuter * 0.45, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'cryo': {
        // Rotating 6-pointed ice crystal shard + trailing frost diamonds
        for (const [step, sz] of [
          [0.08, 3.0],
          [0.15, 2.2],
        ] as const) {
          const bp = Math.max(0, prog - step);
          const bx = x1 + (x2 - x1) * bp;
          const by = y1 + (y2 - y1) * bp;
          ctx.fillStyle = 'rgba(207, 250, 254, 0.75)';
          ctx.beginPath();
          ctx.moveTo(bx, by - sz);
          ctx.lineTo(bx + sz, by);
          ctx.lineTo(bx, by + sz);
          ctx.lineTo(bx - sz, by);
          ctx.closePath();
          ctx.fill();
        }
        ctx.translate(px, py);
        ctx.rotate(prog * Math.PI * 3);
        ctx.fillStyle = '#06B6D4';
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        for (let i = 0; i < 12; i += 1) {
          const a = (i * Math.PI) / 6;
          const rad = i % 2 === 0 ? 7.2 : 3.2;
          const vx = Math.cos(a) * rad;
          const vy = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ECFEFF';
        ctx.beginPath();
        ctx.arc(0, 0, 2.1, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'sniper-beam': {
        // Thin razor-sharp fading sniper tracer + impact spark ring
        ctx.globalAlpha = fade;
        ctx.strokeStyle = '#059669';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.strokeStyle = '#6EE7B7';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(x2, y2, 4 + prog * 8, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case 'railgun-beam': {
        // Thick violet electromagnetic beam + 3 shock rings
        ctx.globalAlpha = fade;
        ctx.strokeStyle = '#7C3AED';
        ctx.lineWidth = 6.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.strokeStyle = '#DDD6FE';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        const perpX = -Math.sin(ang);
        const perpY = Math.cos(ang);
        ctx.strokeStyle = '#C4B5FD';
        ctx.lineWidth = 2.0;
        for (const frac of [0.25, 0.5, 0.75]) {
          const rx = x1 + (x2 - x1) * frac;
          const ry = y1 + (y2 - y1) * frac;
          const half = 6 + prog * 8;
          ctx.beginPath();
          ctx.moveTo(rx - perpX * half, ry - perpY * half);
          ctx.lineTo(rx + perpX * half, ry + perpY * half);
          ctx.stroke();
        }
        break;
      }
      case 'plasma-arc': {
        // Deterministic jagged lightning bolt seeded by p.id
        let seed = 0;
        for (let i = 0; i < p.id.length; i += 1) {
          seed = (seed * 31 + p.id.charCodeAt(i)) | 0;
        }
        const perpX = -Math.sin(ang);
        const perpY = Math.cos(ang);
        const pts: Array<{ x: number; y: number }> = [{ x: x1, y: y1 }];
        for (let seg = 1; seg < 6; seg += 1) {
          const tSeg = seg / 6;
          seed = (seed * 1664525 + 1013904223) | 0;
          const jitter = (((seed >>> 0) % 1000) / 500 - 1) * 10;
          pts.push({
            x: x1 + (x2 - x1) * tSeg + perpX * jitter,
            y: y1 + (y2 - y1) * tSeg + perpY * jitter,
          });
        }
        pts.push({ x: x2, y: y2 });

        ctx.globalAlpha = fade;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#EC4899';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        pts.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();

        ctx.strokeStyle = '#FCE7F3';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        pts.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();
        break;
      }
      case 'radar-pulse': {
        // Dual expanding sky-blue directional signal arcs
        ctx.globalAlpha = fade;
        ctx.translate(px, py);
        ctx.rotate(ang);
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#0284C7';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(0, 0, 8 + prog * 14, -0.75, 0.75);
        ctx.stroke();
        ctx.strokeStyle = '#7DD3FC';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 0, 3 + prog * 10, -0.65, 0.65);
        ctx.stroke();
        break;
      }
      case 'enemy-boss': {
        ctx.globalAlpha = fade;
        ctx.strokeStyle = p.colorHex || '#E11D48';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        break;
      }
      case 'enemy-acid': {
        ctx.fillStyle = p.colorHex || '#84CC16';
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ECFCCB';
        ctx.beginPath();
        ctx.arc(px - 1, py - 1, 2, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
    }
    ctx.restore();
  }

  // 10. 폭발 & 다층 파티클 & 전술 지원 이펙트
  for (const exp of state.explosions) {
    const t = Math.max(0, Math.min(1, exp.elapsedSec / Math.max(0.01, exp.durationSec)));
    const alpha = 1 - t;
    const sizeScale = exp.sizeScale ?? 1;
    ctx.save();
    if (exp.kind === 'airstrike' && exp.endX !== undefined && exp.endY !== undefined) {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = exp.colorHex;
      ctx.lineWidth = exp.radiusCells * Math.min(cellW, cellH) * 0.75;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(exp.x * cellW, exp.y * cellH);
      ctx.lineTo(exp.endX * cellW, exp.endY * cellH);
      ctx.stroke();
    } else if (exp.kind === 'explosion' || exp.kind === 'unit-destroy') {
      const rPx = exp.radiusCells * Math.min(cellW, cellH) * (0.45 + 0.65 * t) * sizeScale;
      const ex = exp.x * cellW;
      const ey = exp.y * cellH;
      ctx.globalAlpha = alpha;
      // 외곽 레드
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(ex, ey, rPx, 0, Math.PI * 2);
      ctx.fill();
      // 중간 오렌지
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(ex, ey, rPx * 0.72, 0, Math.PI * 2);
      ctx.fill();
      // 중심 옐로우 화이트
      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath();
      ctx.arc(ex, ey, rPx * 0.42, 0, Math.PI * 2);
      ctx.fill();
    } else if (exp.kind === 'smoke') {
      const rPx = exp.radiusCells * Math.min(cellW, cellH) * (0.35 + 0.85 * t) * sizeScale;
      ctx.strokeStyle = `rgba(87, 83, 78, ${alpha * 0.72})`;
      ctx.lineWidth = Math.max(1.5, alpha * 6);
      ctx.beginPath();
      ctx.arc(exp.x * cellW, exp.y * cellH, rPx, 0, Math.PI * 2);
      ctx.stroke();
    } else if (exp.kind === 'shard') {
      const sx = (exp.x + (exp.vx ?? 0) * exp.elapsedSec) * cellW;
      const sy = (exp.y + (exp.vy ?? 0) * exp.elapsedSec) * cellH;
      const rot = (exp.angleRad ?? 0) + exp.elapsedSec * 12;
      const sSize = Math.max(
        3,
        exp.radiusCells * Math.min(cellW, cellH) * sizeScale * (1 - 0.35 * t)
      );
      ctx.globalAlpha = alpha;
      ctx.translate(sx, sy);
      ctx.rotate(rot);
      ctx.fillStyle = exp.colorHex || '#F59E0B';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -sSize);
      ctx.lineTo(sSize * 0.6, 0);
      ctx.lineTo(0, sSize);
      ctx.lineTo(-sSize * 0.6, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (exp.kind === 'dust') {
      const dx = (exp.x + (exp.vx ?? 0) * exp.elapsedSec) * cellW;
      const dy = (exp.y + (exp.vy ?? 0) * exp.elapsedSec) * cellH;
      const rPx = exp.radiusCells * Math.min(cellW, cellH) * (0.4 + 0.6 * t) * sizeScale;
      ctx.fillStyle = `rgba(214, 203, 185, ${alpha * 0.65})`;
      ctx.beginPath();
      ctx.arc(dx, dy, rPx, 0, Math.PI * 2);
      ctx.fill();
    } else if (exp.kind === 'muzzle') {
      const mx = exp.x * cellW;
      const my = exp.y * cellH;
      const ang = exp.angleRad ?? -Math.PI / 2;
      const len = Math.max(
        8,
        exp.radiusCells * Math.min(cellW, cellH) * sizeScale * (1 - 0.3 * t)
      );
      ctx.globalAlpha = alpha;
      ctx.translate(mx, my);
      ctx.rotate(ang);
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(len * 1.35, 0);
      ctx.lineTo(-len * 0.25, -len * 0.48);
      ctx.lineTo(0, 0);
      ctx.lineTo(-len * 0.25, len * 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath();
      ctx.arc(len * 0.25, 0, len * 0.32, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalAlpha = alpha;
      const rPx = exp.radiusCells * Math.min(cellW, cellH) * (0.45 + 0.65 * t) * sizeScale;
      ctx.fillStyle = exp.colorHex;
      ctx.beginPath();
      ctx.arc(exp.x * cellW, exp.y * cellH, rPx, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  // 11. 드래그/배치 고스트 미리보기
  if (options.placementGhost) {
    const { unitId, col, row, canPlace } = options.placementGhost;
    const validTile = isDeployableTile(state.mapId, col, row) && canPlace;
    const gx = col * cellW;
    const gy = row * cellH;
    const stats = getUnitEffectiveStats(unitId, 1, options.outpost.armyFirepowerLv);

    ctx.save();
    ctx.fillStyle = validTile ? 'rgba(16, 185, 129, 0.25)' : 'rgba(225, 29, 72, 0.25)';
    ctx.strokeStyle = validTile ? '#059669' : '#E11D48';
    ctx.lineWidth = 2.5;
    drawRoundedRect(ctx, gx + 2, gy + 2, cellW - 4, cellH - 4, 8);
    ctx.fill();
    ctx.stroke();

    // 사거리 원
    ctx.strokeStyle = validTile ? 'rgba(5, 150, 105, 0.7)' : 'rgba(225, 29, 72, 0.6)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(
      gx + cellW / 2,
      gy + cellH / 2,
      stats.rangeCells * Math.min(cellW, cellH),
      0,
      Math.PI * 2
    );
    ctx.stroke();

    ctx.globalAlpha = 0.82;
    drawUnitVectorSprite(ctx, unitId, gx + cellW / 2, gy + cellH / 2, Math.min(cellW, cellH) * 0.8);
    ctx.restore();
  }

  // 12. FX-22 공습 라인 미리보기
  if (options.airstrikePreview) {
    const { startX, startY, endX, endY } = options.airstrikePreview;
    ctx.save();
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 5]);
    ctx.beginPath();
    ctx.moveTo(startX * cellW, startY * cellH);
    ctx.lineTo(endX * cellW, endY * cellH);
    ctx.stroke();

    const angle = Math.atan2(endY - startY, endX - startX);
    const ax = endX * cellW;
    const ay = endY * cellH;
    ctx.setLineDash([]);
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax - Math.cos(angle - 0.5) * 14, ay - Math.sin(angle - 0.5) * 14);
    ctx.lineTo(ax - Math.cos(angle + 0.5) * 14, ay - Math.sin(angle + 0.5) * 14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 13. 포인트 타겟 미리보기 (드롭 포드 / AC-90)
  if (options.pointTargetPreview) {
    const { x, y, radiusCells } = options.pointTargetPreview;
    ctx.save();
    ctx.fillStyle = 'rgba(79, 70, 229, 0.14)';
    ctx.strokeStyle = '#4F46E5';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(x * cellW, y * cellH, radiusCells * Math.min(cellW, cellH), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 14. 플로팅 데미지/상태 텍스트
  for (const ft of state.floatingTexts) {
    const alpha = Math.max(0, 1 - ft.elapsedSec / Math.max(0.01, ft.durationSec));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = ft.isCritOrSynergy
      ? '900 13px "JetBrains Mono", "Pretendard", sans-serif'
      : '700 11px "JetBrains Mono", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.strokeText(ft.valueText, ft.x * cellW, ft.y * cellH);
    ctx.fillStyle = ft.colorHex;
    ctx.fillText(ft.valueText, ft.x * cellW, ft.y * cellH);
    ctx.restore();
  }

  ctx.restore();
}
