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
    ctx.fillStyle = 'rgba(250, 248, 245, 0.14)';
    ctx.fillRect(0, 0, width, height);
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
  isSelected: boolean
): void {
  const cx = (unit.col + 0.5) * cellW;
  const cy = (unit.row + 0.5) * cellH;
  const drawSize = Math.min(cellW, cellH) * 0.84;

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
    ctx.translate(cx, cy);
    ctx.rotate(unit.aimAngleRad + Math.PI / 2);
    ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
    ctx.restore();
  } else {
    drawUnitVectorSprite(ctx, unit.unitId, cx, cy, drawSize, unit.aimAngleRad);
  }

  // 레벨 배지 (우상단) 또는 임시 드롭 포드 표시
  ctx.save();
  const badgeX = cx + cellW * 0.28;
  const badgeY = cy - cellH * 0.28;
  ctx.fillStyle = unit.isTemporaryDropPod ? '#2563EB' : '#FFFFFF';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(badgeX, badgeY, Math.max(7, cellW * 0.14), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = unit.isTemporaryDropPod ? '#FFFFFF' : OUTLINE;
  ctx.font = `800 ${Math.max(9, Math.round(cellW * 0.17))}px "JetBrains Mono", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    unit.isTemporaryDropPod
      ? `${Math.ceil(unit.remainingLifetimeSec ?? 0)}`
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
  simTimeSec: number
): void {
  const cx = enemy.x * cellW;
  const cy = enemy.y * cellH;
  const def = ENEMY_MAP[enemy.enemyId];
  const scale = def.tier === 'boss' ? 1.15 : def.tier === 'miniboss' ? 1.05 : 0.78;
  const drawSize = Math.min(cellW, cellH) * scale;

  const sprite = getSteelFrontAsset(getEnemyAssetKey(enemy.enemyId));
  if (sprite && !enemy.isBurrowed) {
    ctx.save();
    ctx.drawImage(sprite, cx - drawSize / 2, cy - drawSize / 2, drawSize, drawSize);
    ctx.restore();
  } else {
    drawEnemyVectorSprite(ctx, enemy.enemyId, cx, cy, drawSize, enemy.isBurrowed);
  }

  // 상태 효과 링 (EMP 스턴 / 빙결 / 화상)
  if (enemy.stunUntilSec > simTimeSec) {
    ctx.save();
    ctx.strokeStyle = '#6366F1';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(cx, cy, drawSize * 0.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (enemy.slowUntilSec > simTimeSec) {
    ctx.save();
    ctx.strokeStyle = '#06B6D4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, drawSize * 0.44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // HP + Shield 바
  const barW = Math.max(24, cellW * (def.tier === 'boss' ? 0.85 : 0.65));
  const barH = 5;
  const barX = cx - barW / 2;
  const barY = cy - drawSize * 0.48 - 6;

  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.5;
  ctx.fillRect(barX, barY, barW, barH);
  ctx.strokeRect(barX, barY, barW, barH);

  const hpRatio = Math.max(0, Math.min(1, enemy.hp / Math.max(1, enemy.maxHp)));
  ctx.fillStyle = def.tier === 'boss' || def.tier === 'miniboss' ? '#E11D48' : '#EF4444';
  ctx.fillRect(barX + 0.5, barY + 0.5, (barW - 1) * hpRatio, barH - 1);

  if (enemy.shield > 0 && enemy.maxShield > 0) {
    const shieldRatio = Math.max(0, Math.min(1, enemy.shield / enemy.maxShield));
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(barX, barY - 4, barW * shieldRatio, 2.5);
  }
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

  // 1. 지형 배경
  drawCartoonBiomeBackground(ctx, width, height, state.biome);

  // 2. 타일 그리드 (길 / 배치 거점 / 스폰 / 하단 방벽)
  for (let row = 0; row < GRID_ROWS; row += 1) {
    for (let col = 0; col < GRID_COLS; col += 1) {
      const kind = mapDef.tiles[row][col];
      const tx = col * cellW;
      const ty = row * cellH;
      const pad = 2.5;

      if (kind === 'road' || kind === 'spawn') {
        ctx.fillStyle = palette.roadFill;
        ctx.strokeStyle = palette.roadBorder;
        ctx.lineWidth = 1.5;
        drawRoundedRect(ctx, tx + 1, ty + 1, cellW - 2, cellH - 2, 6);
        ctx.fill();
        ctx.stroke();

        if (kind === 'spawn') {
          ctx.fillStyle = '#E11D48';
          ctx.strokeStyle = OUTLINE;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(tx + cellW / 2, ty + cellH / 2, Math.min(cellW, cellH) * 0.24, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else if (kind === 'deploy') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.strokeStyle = palette.deployBorder;
        ctx.lineWidth = 1.5;
        drawRoundedRect(ctx, tx + pad, ty + pad, cellW - pad * 2, cellH - pad * 2, 8);
        ctx.fill();
        ctx.stroke();
      } else if (kind === 'wall') {
        ctx.fillStyle = palette.wallFill;
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 2;
        drawRoundedRect(ctx, tx + 1.5, ty + 3, cellW - 3, cellH - 5, 6);
        ctx.fill();
        ctx.stroke();

        // 방벽 장갑 슬릿 디테일
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(tx + cellW * 0.2, ty + cellH * 0.38, cellW * 0.6, cellH * 0.16);
      }
    }
  }

  // 3. 진행 방향 화살표 가이드 (연한 카툰 도트)
  ctx.save();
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
    renderUnitOnGrid(ctx, unit, cellW, cellH, unit.instanceId === options.selectedUnitInstanceId);
  }

  // 8. 크리살리스 적군 렌더링
  for (const enemy of state.enemies) {
    renderEnemyOnGrid(ctx, enemy, cellW, cellH, state.simTimeSec);
  }

  // 9. 탄환/레이저/화염/냉기 투사체
  for (const p of state.projectiles) {
    const px = (p.fromX + (p.toX - p.fromX) * p.progress) * cellW;
    const py = (p.fromY + (p.toY - p.fromY) * p.progress) * cellH;
    ctx.save();
    if (p.kind === 'laser') {
      ctx.strokeStyle = p.colorHex;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(p.fromX * cellW, p.fromY * cellH);
      ctx.lineTo(p.toX * cellW, p.toY * cellH);
      ctx.stroke();
    } else {
      ctx.fillStyle = p.colorHex;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(px, py, p.kind === 'shell' ? 5.5 : 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // 10. 폭발 & 전술 지원 이펙트
  for (const exp of state.explosions) {
    const t = Math.max(0, Math.min(1, exp.elapsedSec / Math.max(0.01, exp.durationSec)));
    const alpha = 1 - t;
    ctx.save();
    ctx.globalAlpha = alpha;
    if (exp.kind === 'airstrike' && exp.endX !== undefined && exp.endY !== undefined) {
      ctx.strokeStyle = exp.colorHex;
      ctx.lineWidth = exp.radiusCells * Math.min(cellW, cellH) * 0.75;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(exp.x * cellW, exp.y * cellH);
      ctx.lineTo(exp.endX * cellW, exp.endY * cellH);
      ctx.stroke();
    } else {
      const rPx = exp.radiusCells * Math.min(cellW, cellH) * (0.45 + 0.65 * t);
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
}
