import { ENEMY_MAP } from '../data/enemies';
import { getBiomeForWave, getMapDefinition, isDeployableTile } from '../data/maps';
import { SUPPORT_MAP } from '../data/supports';
import { computeActiveSynergies } from '../data/synergies';
import {
  UNIT_MAP,
  getUnitEffectiveStats,
  getUnitMaxHp,
  getUnitRepairCost,
  getUnitSellRefund,
  getUnitUpgradeCost,
} from '../data/units';
import {
  GRID_COLS,
  GRID_ROWS,
  type ActiveEnemy,
  type ActiveSupportZone,
  type AllyUnitId,
  type AttackPattern,
  type EnemyId,
  type ExplosionParticle,
  type FloatingDamageNumber,
  type GameStatus,
  type GridPoint,
  type MapId,
  type OutpostUpgrades,
  type PlacedUnit,
  type ProjectileEffect,
  type ProjectileImpactPayload,
  type ProjectileKind,
  type SimulationAudioEvent,
  type SteelFrontGameState,
  type SupportSkillId,
  type UnitLevel,
  type WaveSpawnEntry,
} from '../types/steelFront';
import { getWaveClearFundsBonus, getWaveCoreReward, getWaveSpec } from './waves';

export interface SimulationActionResult {
  readonly ok: boolean;
  readonly state: SteelFrontGameState;
  readonly reason?: string;
}

export interface SupportTargetInput {
  readonly x: number;
  readonly y: number;
  readonly endX?: number;
  readonly endY?: number;
}

const INITIAL_PREP_COUNTDOWN_SEC = 5.0;
const INTER_WAVE_COUNTDOWN_SEC = 3.0;
const WAVE_BANNER_DURATION_SEC = 2.6;

export function formatWaveBannerText(
  wave: number,
  isEndless: boolean,
  isBossWave: boolean
): string {
  const base = isEndless ? `Wave ${wave} ∞` : `Wave ${wave}`;
  return isBossWave ? `${base} · BOSS` : base;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function finiteOr(val: number | undefined, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

export function calculateScore(
  wave: number,
  kills: number,
  wallHp: number,
  maxWallHp: number
): number {
  const safeMax = Math.max(1, maxWallHp);
  const safeHp = clamp(wallHp, 0, safeMax);
  return Math.max(0, Math.round(wave * 1000 + kills * 25 + Math.round((safeHp / safeMax) * 500)));
}

export function createInitialGameState(
  mapId: MapId,
  outpost: OutpostUpgrades
): SteelFrontGameState {
  const wallLv = clamp(outpost.wallDurabilityLv, 0, 10);
  const fundsLv = clamp(outpost.startingFundsLv, 0, 10);
  const maxWallHp = Math.round(100 * (1 + wallLv * 0.1));
  const startingFunds = 150 + fundsLv * 20;

  return {
    mapId,
    biome: getBiomeForWave(1),
    wave: 1,
    isEndless: false,
    status: 'ready',
    simTimeSec: 0,
    speedMultiplier: 1,
    funds: startingFunds,
    supportEnergy: 55,
    maxSupportEnergy: 100,
    wallHp: maxWallHp,
    maxWallHp,
    emergencyUsed: false,
    kills: 0,
    score: calculateScore(1, 0, maxWallHp, maxWallHp),
    coresEarnedThisRun: 0,
    waveActive: false,
    nextWaveCountdownSec: INITIAL_PREP_COUNTDOWN_SEC,
    waveBannerText: null,
    waveBannerUntilSec: 0,
    spawnQueueRemaining: 0,
    pendingSpawns: [],
    spawnTimerSec: 0,
    nextEntitySeq: 1,
    units: [],
    enemies: [],
    projectiles: [],
    explosions: [],
    floatingTexts: [],
    activeSupportZones: [],
    supportCooldowns: {
      'fx22-airstrike': 0,
      'drop-pod': 0,
      'ac90-loitering': 0,
      'satellite-emp': 0,
    },
    bossBannerText: null,
    bossBannerUntilSec: 0,
    screenShakeIntensity: 0,
  };
}

function getWaypointCoords(path: readonly GridPoint[], progress: number): { x: number; y: number } {
  if (path.length === 0) return { x: 3, y: 4 };
  if (progress <= 0) {
    return { x: path[0].col + 0.5, y: path[0].row + 0.5 };
  }
  const maxIdx = path.length - 1;
  if (progress >= maxIdx) {
    return { x: path[maxIdx].col + 0.5, y: path[maxIdx].row + 0.5 };
  }
  const idx = Math.floor(progress);
  const frac = progress - idx;
  const a = path[idx];
  const b = path[idx + 1];
  return {
    x: a.col + 0.5 + (b.col - a.col) * frac,
    y: a.row + 0.5 + (b.row - a.row) * frac,
  };
}

function spawnEnemyFromEntry(
  mapId: MapId,
  entry: WaveSpawnEntry,
  seq: number,
  initialProgress = 0,
  simTimeSec = 0
): ActiveEnemy {
  const mapDef = getMapDefinition(mapId);
  const pathIdx = entry.pathIndex % mapDef.paths.length;
  const path = mapDef.paths[pathIdx];
  const pos = getWaypointCoords(path, initialProgress);
  const def = ENEMY_MAP[entry.enemyId];

  const maxHp = Math.max(10, Math.round(def.baseHp * entry.hpMultiplier));
  const maxShield = Math.round(def.baseShield * entry.hpMultiplier);

  return {
    instanceId: `enemy-${seq}`,
    enemyId: entry.enemyId,
    pathIndex: pathIdx,
    pathProgress: initialProgress,
    x: pos.x,
    y: pos.y,
    hp: maxHp,
    maxHp,
    shield: maxShield,
    maxShield,
    armor: def.baseArmor,
    speedCellsPerSec: Number((def.speedCellsPerSec * entry.speedMultiplier).toFixed(3)),
    slowUntilSec: 0,
    burnUntilSec: 0,
    burnDps: 0,
    stunUntilSec: 0,
    armorBreakUntilSec: 0,
    abilityTimerSec: entry.enemyId === 'burrower' ? 2.4 : 3.2,
    isBurrowed: false,
    bossPhase: 1,
    spawnedMinionsAtHalfHp: false,
    walkPhase: 0,
    hitFlashUntilSec: 0,
    attackLungeUntilSec: 0,
    telegraphUntilSec: 0,
    telegraphTargetUnitId: null,
    telegraphTargetX: 0,
    telegraphTargetY: 0,
    lastAttackAtSec: simTimeSec,
  };
}

export function startNextWave(
  state: SteelFrontGameState,
  onEvent?: (event: SimulationAudioEvent) => void
): SimulationActionResult {
  if (state.status === 'defeat') {
    return { ok: false, state, reason: '이미 방벽이 파괴되었습니다.' };
  }
  if (state.waveActive) {
    return { ok: false, state, reason: '현재 웨이브가 진행 중입니다.' };
  }

  const targetWave = state.status === 'victory' ? 11 : state.wave;
  const isEndless = state.isEndless || targetWave >= 11;
  const spec = getWaveSpec(targetWave, state.mapId);
  const firstDelay = spec.entries.length > 0 ? spec.entries[0].delayAfterPrevSec : 0;
  const safeSimTime = Number.isFinite(state.simTimeSec) ? state.simTimeSec : 0;

  onEvent?.('wave-start');

  return {
    ok: true,
    state: {
      ...state,
      wave: targetWave,
      isEndless,
      biome: spec.biome,
      status: 'playing',
      waveActive: true,
      nextWaveCountdownSec: 0,
      waveBannerText: formatWaveBannerText(targetWave, isEndless, spec.isBossWave),
      waveBannerUntilSec: safeSimTime + WAVE_BANNER_DURATION_SEC,
      pendingSpawns: spec.entries,
      spawnQueueRemaining: spec.entries.length,
      spawnTimerSec: firstDelay,
    },
  };
}

export function continueEndlessMode(
  state: SteelFrontGameState,
  onEvent?: (event: SimulationAudioEvent) => void
): SimulationActionResult {
  if (state.status !== 'victory') {
    return { ok: false, state, reason: '웨이브 10 승리 후 진입할 수 있습니다.' };
  }
  const nextWave = 11;
  const spec = getWaveSpec(nextWave, state.mapId);
  const firstDelay = spec.entries.length > 0 ? spec.entries[0].delayAfterPrevSec : 0;
  const safeSimTime = Number.isFinite(state.simTimeSec) ? state.simTimeSec : 0;

  onEvent?.('wave-start');

  return {
    ok: true,
    state: {
      ...state,
      wave: nextWave,
      isEndless: true,
      biome: spec.biome,
      status: 'playing',
      waveActive: true,
      nextWaveCountdownSec: 0,
      waveBannerText: formatWaveBannerText(nextWave, true, spec.isBossWave),
      waveBannerUntilSec: safeSimTime + WAVE_BANNER_DURATION_SEC,
      pendingSpawns: spec.entries,
      spawnQueueRemaining: spec.entries.length,
      spawnTimerSec: firstDelay,
    },
  };
}

function reapplySynergies(units: readonly PlacedUnit[]): PlacedUnit[] {
  const { activeByUnitId } = computeActiveSynergies(units);
  return units.map((u) => ({
    ...u,
    activeSynergies: activeByUnitId[u.instanceId] ?? [],
  }));
}

export function placeUnit(
  state: SteelFrontGameState,
  unitId: AllyUnitId,
  col: number,
  row: number
): SimulationActionResult {
  if (state.status === 'defeat') {
    return { ok: false, state, reason: '패배 상태에서는 배치할 수 없습니다.' };
  }
  if (!isDeployableTile(state.mapId, col, row)) {
    return { ok: false, state, reason: '배치 가능한 거점 타일이 아닙니다.' };
  }
  const occupied = state.units.some((u) => u.col === col && u.row === row);
  if (occupied) {
    return { ok: false, state, reason: '이미 다른 아군 유닛이 배치되어 있습니다.' };
  }
  const def = UNIT_MAP[unitId];
  if (state.funds < def.deployCost) {
    return { ok: false, state, reason: `군자금이 부족합니다. (필요: ${def.deployCost})` };
  }

  const seq = state.nextEntitySeq;
  const maxHp = getUnitMaxHp(unitId, 1);
  const newUnit: PlacedUnit = {
    instanceId: `unit-${seq}`,
    unitId,
    col,
    row,
    level: 1,
    hp: maxHp,
    maxHp,
    hitFlashUntilSec: 0,
    recoilUntilSec: 0,
    cooldownSec: 0,
    aimAngleRad: -Math.PI / 2,
    totalDamageDealt: 0,
    activeSynergies: [],
    slowUntilSec: 0,
  };

  const nextUnits = reapplySynergies([...state.units, newUnit]);

  return {
    ok: true,
    state: {
      ...state,
      funds: state.funds - def.deployCost,
      nextEntitySeq: seq + 1,
      units: nextUnits,
    },
  };
}

export function upgradeUnit(
  state: SteelFrontGameState,
  instanceId: string
): SimulationActionResult {
  const target = state.units.find((u) => u.instanceId === instanceId);
  if (!target) {
    return { ok: false, state, reason: '대상 유닛을 찾을 수 없습니다.' };
  }
  if (target.isTemporaryDropPod) {
    return { ok: false, state, reason: '드롭 포드 임시 강습병은 강화할 수 없습니다.' };
  }
  const cost = getUnitUpgradeCost(target.unitId, target.level);
  if (cost === null) {
    return { ok: false, state, reason: '이미 최고 레벨(Lv.5)입니다.' };
  }
  if (state.funds < cost) {
    return { ok: false, state, reason: `강화 군자금이 부족합니다. (필요: ${cost})` };
  }

  const nextLevel = (target.level + 1) as UnitLevel;
  const nextMaxHp = getUnitMaxHp(target.unitId, nextLevel);
  const safeHp = Number.isFinite(target.hp) ? target.hp : target.maxHp;
  const safeMaxHp = Number.isFinite(target.maxHp) ? target.maxHp : nextMaxHp;
  const nextHp = Math.min(nextMaxHp, Math.max(1, safeHp + (nextMaxHp - safeMaxHp)));
  const nextUnits = state.units.map((u) =>
    u.instanceId === instanceId
      ? { ...u, level: nextLevel, hp: nextHp, maxHp: nextMaxHp }
      : u
  );

  return {
    ok: true,
    state: {
      ...state,
      funds: state.funds - cost,
      units: nextUnits,
    },
  };
}

export { getUnitRepairCost };

export function repairUnit(
  state: SteelFrontGameState,
  instanceId: string,
  onEvent?: (event: SimulationAudioEvent) => void
): SimulationActionResult {
  const target = state.units.find((u) => u.instanceId === instanceId);
  if (!target) {
    return { ok: false, state, reason: '대상 유닛을 찾을 수 없습니다.' };
  }
  if (target.isTemporaryDropPod) {
    return { ok: false, state, reason: '드롭 포드 임시 강습병은 수리할 수 없습니다.' };
  }
  if (!Number.isFinite(target.hp) || !Number.isFinite(target.maxHp) || target.maxHp <= 0) {
    return { ok: false, state, reason: '유닛 내구도 정보를 확인할 수 없습니다.' };
  }
  if (target.hp >= target.maxHp) {
    return { ok: false, state, reason: '이미 최대 내구도입니다.' };
  }
  const cost = getUnitRepairCost(target);
  if (cost <= 0) {
    return { ok: false, state, reason: '수리가 필요하지 않습니다.' };
  }
  if (state.funds < cost) {
    return { ok: false, state, reason: `수리 코인이 부족합니다. (필요: ${cost}G)` };
  }

  const seq = state.nextEntitySeq + 1;
  const repairText: FloatingDamageNumber = {
    id: `ft-${seq}`,
    x: target.col + 0.5,
    y: target.row + 0.25,
    valueText: '+수리 완료',
    colorHex: '#10B981',
    elapsedSec: 0,
    durationSec: 0.9,
    isCritOrSynergy: true,
  };
  const nextUnits = state.units.map((u) =>
    u.instanceId === instanceId ? { ...u, hp: target.maxHp } : u
  );

  onEvent?.('repair');

  return {
    ok: true,
    state: {
      ...state,
      funds: state.funds - cost,
      nextEntitySeq: seq,
      units: nextUnits,
      floatingTexts:
        state.floatingTexts.length > 36
          ? state.floatingTexts
          : [...state.floatingTexts, repairText],
    },
  };
}

export function sellUnit(
  state: SteelFrontGameState,
  instanceId: string
): SimulationActionResult {
  const target = state.units.find((u) => u.instanceId === instanceId);
  if (!target) {
    return { ok: false, state, reason: '대상 유닛을 찾을 수 없습니다.' };
  }
  if (target.isTemporaryDropPod) {
    return { ok: false, state, reason: '드롭 포드 임시 강습병은 회수할 수 없습니다.' };
  }
  const refund = getUnitSellRefund(target.unitId, target.level);
  const nextUnits = reapplySynergies(state.units.filter((u) => u.instanceId !== instanceId));

  return {
    ok: true,
    state: {
      ...state,
      funds: state.funds + refund,
      units: nextUnits,
    },
  };
}

export function toggleSpeedMultiplier(state: SteelFrontGameState): SteelFrontGameState {
  return {
    ...state,
    speedMultiplier: state.speedMultiplier === 1 ? 2 : 1,
  };
}

export function setGameStatus(
  state: SteelFrontGameState,
  status: GameStatus
): SteelFrontGameState {
  return {
    ...state,
    status,
  };
}

function distPointToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0.0001) return Math.hypot(px - ax, py - ay);
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

interface MutableSimContext {
  seq: number;
  simTimeSec: number;
  kills: number;
  funds: number;
  supportEnergy: number;
  maxSupportEnergy: number;
  screenShakeIntensity: number;
  enemies: ActiveEnemy[];
  units: PlacedUnit[];
  explosions: ExplosionParticle[];
  floatingTexts: FloatingDamageNumber[];
  projectiles: ProjectileEffect[];
  audioEvents: Set<SimulationAudioEvent>;
}

function pushFloatingText(
  ctx: MutableSimContext,
  x: number,
  y: number,
  valueText: string,
  colorHex: string,
  isCritOrSynergy = false
): void {
  if (ctx.floatingTexts.length > 36) return;
  ctx.seq += 1;
  ctx.floatingTexts.push({
    id: `ft-${ctx.seq}`,
    x,
    y,
    valueText,
    colorHex,
    elapsedSec: 0,
    durationSec: isCritOrSynergy ? 0.95 : 0.7,
    isCritOrSynergy,
  });
}

function pushExplosion(
  ctx: MutableSimContext,
  x: number,
  y: number,
  radiusCells: number,
  colorHex: string,
  kind: ExplosionParticle['kind'],
  durationSec = 0.45,
  endX?: number,
  endY?: number,
  extra?: {
    readonly vx?: number;
    readonly vy?: number;
    readonly angleRad?: number;
    readonly sizeScale?: number;
  }
): void {
  ctx.seq += 1;
  ctx.explosions.push({
    id: `exp-${ctx.seq}`,
    x,
    y,
    radiusCells,
    elapsedSec: 0,
    durationSec,
    colorHex,
    kind,
    endX,
    endY,
    vx: extra?.vx,
    vy: extra?.vy,
    angleRad: extra?.angleRad,
    sizeScale: extra?.sizeScale,
  });
}

function applyDamageToEnemy(
  ctx: MutableSimContext,
  enemyIndex: number,
  rawDamage: number,
  armorPierceRatio: number,
  shieldMultiplier = 1,
  sourceUnitIndex = -1
): boolean {
  const enemy = ctx.enemies[enemyIndex];
  if (!enemy || enemy.hp <= 0) return false;

  const armorBrokenReduction = enemy.armorBreakUntilSec > ctx.simTimeSec ? 0.2 : 0;
  const effectiveArmor = clamp(
    (enemy.armor - armorBrokenReduction) * (1 - clamp(armorPierceRatio, 0, 1)),
    0,
    0.75
  );

  let remaining = Math.max(1, rawDamage * (1 - effectiveArmor));
  let shield = enemy.shield;
  let hp = enemy.hp;

  if (shield > 0) {
    const shieldDmg = remaining * shieldMultiplier;
    if (shield >= shieldDmg) {
      shield -= shieldDmg;
      remaining = 0;
    } else {
      const consumedRatio = shield / Math.max(1, shieldDmg);
      shield = 0;
      remaining = remaining * (1 - consumedRatio);
    }
  }

  if (remaining > 0) {
    hp = Math.max(0, hp - remaining);
  }

  const totalApplied = Math.round(enemy.shield - shield + (enemy.hp - hp));
  if (sourceUnitIndex >= 0 && ctx.units[sourceUnitIndex] && totalApplied > 0) {
    const u = ctx.units[sourceUnitIndex];
    ctx.units[sourceUnitIndex] = {
      ...u,
      totalDamageDealt: u.totalDamageDealt + totalApplied,
    };
  }

  ctx.enemies[enemyIndex] = {
    ...enemy,
    shield,
    hp,
    hitFlashUntilSec: totalApplied > 0 ? ctx.simTimeSec + 0.14 : enemy.hitFlashUntilSec,
  };

  if (totalApplied > 0) {
    pushFloatingText(
      ctx,
      enemy.x + ((ctx.seq % 3) - 1) * 0.12,
      enemy.y - 0.2,
      `${totalApplied}`,
      enemy.shield > shield && shield > 0 ? '#38BDF8' : '#1E1B18',
      totalApplied >= 90
    );
  }

  return hp <= 0;
}

function handleEnemyDeathsAndSplits(
  ctx: MutableSimContext,
  mapId: MapId
): void {
  const survivors: ActiveEnemy[] = [];
  const newlySpawned: ActiveEnemy[] = [];

  for (const enemy of ctx.enemies) {
    if (enemy.hp > 0) {
      survivors.push(enemy);
      continue;
    }

    const def = ENEMY_MAP[enemy.enemyId];
    ctx.kills += 1;
    ctx.funds += def.rewardFunds;
    ctx.supportEnergy = Math.min(ctx.maxSupportEnergy, ctx.supportEnergy + 2);
    ctx.audioEvents.add('explosion');
    pushExplosion(ctx, enemy.x, enemy.y, 0.55, '#F97316', 'explosion', 0.38);
    pushExplosion(ctx, enemy.x, enemy.y, 0.65, '#57534E', 'smoke', 0.52);
    for (let k = 0; k < 5; k += 1) {
      const angle = (Math.PI * 2 * k) / 5 + (ctx.seq % 7) * 0.25;
      const speed = 1.6 + (k % 3) * 0.65;
      pushExplosion(ctx, enemy.x, enemy.y, 0.22, '#FBBF24', 'shard', 0.42, undefined, undefined, {
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        angleRad: angle,
        sizeScale: 1,
      });
    }
    const deathShake = def.tier === 'boss' || def.tier === 'miniboss' ? 0.55 : 0.16;
    ctx.screenShakeIntensity = Math.max(ctx.screenShakeIntensity, deathShake);

    // 브루드 캐리어: 격파 시 스키터링 2기 분열
    if (enemy.enemyId === 'brood-carrier') {
      const mapDef = getMapDefinition(mapId);
      const path = mapDef.paths[enemy.pathIndex % mapDef.paths.length];
      for (let s = 0; s < 2; s += 1) {
        ctx.seq += 1;
        const prog = clamp(enemy.pathProgress + (s === 0 ? -0.18 : 0.12), 0, path.length - 1.1);
        const child = spawnEnemyFromEntry(
          mapId,
          {
            enemyId: 'skitterling',
            pathIndex: enemy.pathIndex,
            delayAfterPrevSec: 0,
            hpMultiplier: 1.0,
            speedMultiplier: 1.05,
          },
          ctx.seq,
          prog,
          ctx.simTimeSec
        );
        newlySpawned.push(child);
      }
      pushFloatingText(ctx, enemy.x, enemy.y - 0.35, '분열!', '#EA580C', true);
    }
  }

  ctx.enemies = [...survivors, ...newlySpawned];
}

function findAvailableDropPodTiles(
  state: SteelFrontGameState,
  targetX: number,
  targetY: number
): GridPoint[] {
  const occupied = new Set(state.units.map((u) => `${u.col},${u.row}`));
  const candidates: Array<{ col: number; row: number; dist: number }> = [];

  for (let row = 0; row < GRID_ROWS - 1; row += 1) {
    for (let col = 0; col < GRID_COLS; col += 1) {
      if (!isDeployableTile(state.mapId, col, row)) continue;
      if (occupied.has(`${col},${row}`)) continue;
      const dist = Math.hypot(col + 0.5 - targetX, row + 0.5 - targetY);
      if (dist <= 2.15) {
        candidates.push({ col, row, dist });
      }
    }
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => a.dist - b.dist);
    return candidates.slice(0, 2).map((c) => ({ col: c.col, row: c.row }));
  }

  // Fallback: 아군 밀집 지점 인접 빈 deploy 타일 탐색
  const fallbackCandidates: Array<{ col: number; row: number; score: number }> = [];
  for (let row = 0; row < GRID_ROWS - 1; row += 1) {
    for (let col = 0; col < GRID_COLS; col += 1) {
      if (!isDeployableTile(state.mapId, col, row)) continue;
      if (occupied.has(`${col},${row}`)) continue;
      let neighborCount = 0;
      for (const u of state.units) {
        if (Math.abs(u.col - col) + Math.abs(u.row - row) <= 1) {
          neighborCount += 1;
        }
      }
      if (neighborCount > 0) {
        fallbackCandidates.push({
          col,
          row,
          score: -neighborCount * 10 + Math.hypot(col + 0.5 - targetX, row + 0.5 - targetY),
        });
      }
    }
  }

  fallbackCandidates.sort((a, b) => a.score - b.score);
  return fallbackCandidates.slice(0, 2).map((c) => ({ col: c.col, row: c.row }));
}

export function triggerSupportSkill(
  state: SteelFrontGameState,
  supportId: SupportSkillId,
  target: SupportTargetInput,
  onEvent?: (event: SimulationAudioEvent) => void
): SimulationActionResult {
  if (state.status === 'defeat') {
    return { ok: false, state, reason: '패배 상태에서는 지원을 호출할 수 없습니다.' };
  }
  const def = SUPPORT_MAP[supportId];
  const remainingCd = state.supportCooldowns[supportId] ?? 0;
  if (remainingCd > 0.05) {
    return { ok: false, state, reason: `재사용 대기 중 (${remainingCd.toFixed(1)}초)` };
  }
  if (state.supportEnergy < def.energyCost) {
    return { ok: false, state, reason: `전술 에너지가 부족합니다. (필요: ${def.energyCost})` };
  }

  const ctx: MutableSimContext = {
    seq: state.nextEntitySeq,
    simTimeSec: state.simTimeSec,
    kills: state.kills,
    funds: state.funds,
    supportEnergy: state.supportEnergy - def.energyCost,
    maxSupportEnergy: state.maxSupportEnergy,
    screenShakeIntensity: Number.isFinite(state.screenShakeIntensity)
      ? state.screenShakeIntensity
      : 0,
    enemies: [...state.enemies],
    units: [...state.units],
    explosions: [...state.explosions],
    floatingTexts: [...state.floatingTexts],
    projectiles: [...state.projectiles],
    audioEvents: new Set<SimulationAudioEvent>(),
  };

  let nextZones = [...state.activeSupportZones];

  if (supportId === 'fx22-airstrike') {
    const startX = clamp(finiteOr(target.x, GRID_COLS / 2), 0.2, GRID_COLS - 0.2);
    const startY = clamp(finiteOr(target.y, GRID_ROWS / 2), 0.2, GRID_ROWS - 0.2);
    const endX = clamp(finiteOr(target.endX, startX + 1.8), 0.2, GRID_COLS - 0.2);
    const endY = clamp(finiteOr(target.endY, startY), 0.2, GRID_ROWS - 0.2);

    for (let i = 0; i < ctx.enemies.length; i += 1) {
      const e = ctx.enemies[i];
      if (e.isBurrowed) continue;
      const d = distPointToSegment(e.x, e.y, startX, startY, endX, endY);
      if (d <= def.radiusCells) {
        applyDamageToEnemy(ctx, i, def.damage, 0.45, 1.1);
        ctx.enemies[i] = {
          ...ctx.enemies[i],
          stunUntilSec: Math.max(ctx.enemies[i].stunUntilSec, ctx.simTimeSec + def.stunDurationSec),
          telegraphUntilSec: 0,
          telegraphTargetUnitId: null,
          telegraphTargetX: 0,
          telegraphTargetY: 0,
        };
      }
    }
    pushExplosion(ctx, startX, startY, def.radiusCells, def.accentHex, 'airstrike', 0.65, endX, endY);
    ctx.audioEvents.add('airstrike');
  } else if (supportId === 'drop-pod') {
    const tx = clamp(finiteOr(target.x, GRID_COLS / 2), 0.3, GRID_COLS - 0.3);
    const ty = clamp(finiteOr(target.y, GRID_ROWS / 2), 0.3, GRID_ROWS - 0.3);
    const dropTiles = findAvailableDropPodTiles(state, tx, ty);

    // 착지 충격파 피해 & 스턴 (공통)
    for (let i = 0; i < ctx.enemies.length; i += 1) {
      const e = ctx.enemies[i];
      if (e.isBurrowed) continue;
      if (Math.hypot(e.x - tx, e.y - ty) <= def.radiusCells) {
        applyDamageToEnemy(ctx, i, def.damage, 0.35, 1.0);
        ctx.enemies[i] = {
          ...ctx.enemies[i],
          stunUntilSec: Math.max(ctx.enemies[i].stunUntilSec, ctx.simTimeSec + def.stunDurationSec),
          telegraphUntilSec: 0,
          telegraphTargetUnitId: null,
          telegraphTargetX: 0,
          telegraphTargetY: 0,
        };
      }
    }
    pushExplosion(ctx, tx, ty, def.radiusCells, def.accentHex, 'drop-pod', 0.6);

    const dropPodMaxHp = getUnitMaxHp('alpha-squad', 2);
    for (const tile of dropTiles) {
      ctx.seq += 1;
      ctx.units.push({
        instanceId: `droppod-${ctx.seq}`,
        unitId: 'alpha-squad',
        col: tile.col,
        row: tile.row,
        level: 2,
        hp: dropPodMaxHp,
        maxHp: dropPodMaxHp,
        hitFlashUntilSec: 0,
        recoilUntilSec: 0,
        cooldownSec: 0,
        aimAngleRad: -Math.PI / 2,
        totalDamageDealt: 0,
        activeSynergies: [],
        slowUntilSec: 0,
        isTemporaryDropPod: true,
        remainingLifetimeSec: def.durationSec,
      });
      pushExplosion(ctx, tile.col + 0.5, tile.row + 0.5, 0.7, '#3B82F6', 'drop-pod', 0.45);
    }
    ctx.units = reapplySynergies(ctx.units);
    ctx.audioEvents.add('drop-pod');
  } else if (supportId === 'ac90-loitering') {
    const tx = clamp(finiteOr(target.x, GRID_COLS / 2), 0.4, GRID_COLS - 0.4);
    const ty = clamp(finiteOr(target.y, GRID_ROWS / 2), 0.4, GRID_ROWS - 0.4);
    ctx.seq += 1;
    nextZones.push({
      id: `zone-${ctx.seq}`,
      supportId: 'ac90-loitering',
      x: tx,
      y: ty,
      radiusCells: def.radiusCells,
      remainingSec: def.durationSec,
      tickCooldownSec: 0,
      damagePerTick: def.damage,
    });
    pushExplosion(ctx, tx, ty, def.radiusCells, def.accentHex, 'explosion', 0.5);
    ctx.audioEvents.add('airstrike');
  } else if (supportId === 'satellite-emp') {
    for (let i = 0; i < ctx.enemies.length; i += 1) {
      const e = ctx.enemies[i];
      ctx.enemies[i] = {
        ...e,
        isBurrowed: false,
        shield: 0,
        stunUntilSec: Math.max(e.stunUntilSec, ctx.simTimeSec + def.stunDurationSec),
        telegraphUntilSec: 0,
        telegraphTargetUnitId: null,
        telegraphTargetX: 0,
        telegraphTargetY: 0,
      };
      applyDamageToEnemy(ctx, i, def.damage, 0.5, 1.0);
    }
    pushExplosion(ctx, GRID_COLS / 2, GRID_ROWS / 2, 4.5, def.accentHex, 'emp', 0.85);
    ctx.audioEvents.add('emp');
  }

  handleEnemyDeathsAndSplits(ctx, state.mapId);
  for (const ev of ctx.audioEvents) {
    onEvent?.(ev);
  }

  return {
    ok: true,
    state: {
      ...state,
      nextEntitySeq: ctx.seq,
      kills: ctx.kills,
      funds: ctx.funds,
      supportEnergy: ctx.supportEnergy,
      enemies: ctx.enemies,
      units: ctx.units,
      explosions: ctx.explosions,
      floatingTexts: ctx.floatingTexts,
      projectiles: ctx.projectiles,
      activeSupportZones: nextZones,
      supportCooldowns: {
        ...state.supportCooldowns,
        [supportId]: def.cooldownSec,
      },
      screenShakeIntensity: ctx.screenShakeIntensity,
      score: calculateScore(state.wave, ctx.kills, state.wallHp, state.maxWallHp),
    },
  };
}

export function triggerEmergencyRecovery(
  state: SteelFrontGameState,
  onEvent?: (event: SimulationAudioEvent) => void
): SimulationActionResult {
  if (state.emergencyUsed) {
    return { ok: false, state, reason: '비상 복구는 전투당 1회만 사용할 수 있습니다.' };
  }
  if (state.status === 'defeat') {
    return { ok: false, state, reason: '이미 방벽이 파괴되었습니다.' };
  }

  const healAmount = Math.round(state.maxWallHp * 0.5);
  const nextWallHp = Math.min(state.maxWallHp, state.wallHp + healAmount);
  const stunUntil = state.simTimeSec + 3.0;

  const stunnedEnemies = state.enemies.map((e) => ({
    ...e,
    isBurrowed: false,
    shield: 0,
    stunUntilSec: Math.max(e.stunUntilSec, stunUntil),
    telegraphUntilSec: 0,
    telegraphTargetUnitId: null,
    telegraphTargetX: 0,
    telegraphTargetY: 0,
  }));

  const seq = state.nextEntitySeq + 1;
  const empExplosion: ExplosionParticle = {
    id: `exp-${seq}`,
    x: GRID_COLS / 2,
    y: GRID_ROWS / 2,
    radiusCells: 4.8,
    elapsedSec: 0,
    durationSec: 0.9,
    colorHex: '#10B981',
    kind: 'emp',
  };

  onEvent?.('emp');

  return {
    ok: true,
    state: {
      ...state,
      emergencyUsed: true,
      wallHp: nextWallHp,
      nextEntitySeq: seq,
      enemies: stunnedEnemies,
      explosions: [...state.explosions, empExplosion],
      score: calculateScore(state.wave, state.kills, nextWallHp, state.maxWallHp),
    },
  };
}

function getProjectileSpec(
  pattern: AttackPattern,
  distCells: number
): { readonly kind: ProjectileKind; readonly durationSec: number; readonly isInstant: boolean } {
  const safeDist = Number.isFinite(distCells) && distCells > 0 ? distCells : 1;
  switch (pattern) {
    case 'single':
      return { kind: 'rifle-bullet', durationSec: clamp(safeDist / 4.8, 0.18, 0.75), isInstant: false };
    case 'pierce':
      return { kind: 'ap-rocket', durationSec: clamp(safeDist / 3.8, 0.22, 0.85), isInstant: false };
    case 'splash':
      return { kind: 'tank-shell', durationSec: clamp(safeDist / 3.0, 0.28, 0.95), isInstant: false };
    case 'mortar':
      return { kind: 'mortar-shell', durationSec: clamp(safeDist / 2.3, 0.45, 1.35), isInstant: false };
    case 'burn':
      return { kind: 'flame', durationSec: clamp(safeDist / 3.4, 0.2, 0.65), isInstant: false };
    case 'cryo':
      return { kind: 'cryo', durationSec: clamp(safeDist / 3.5, 0.22, 0.75), isInstant: false };
    case 'sniper':
      return { kind: 'sniper-beam', durationSec: 0.28, isInstant: true };
    case 'railgun':
      return { kind: 'railgun-beam', durationSec: 0.34, isInstant: true };
    case 'plasma':
      return { kind: 'plasma-arc', durationSec: 0.26, isInstant: true };
    case 'buff':
      return { kind: 'radar-pulse', durationSec: 0.3, isInstant: true };
  }
}

function applyAttackImpact(
  ctx: MutableSimContext,
  impact: ProjectileImpactPayload,
  impactX: number,
  impactY: number
): void {
  const def = UNIT_MAP[impact.sourceUnitId];
  const sourceUnitIndex = ctx.units.findIndex(
    (u) => u.instanceId === impact.sourceUnitInstanceId
  );
  let primaryIdx = ctx.enemies.findIndex(
    (e) => e.instanceId === impact.targetEnemyInstanceId && e.hp > 0 && !e.isBurrowed
  );

  // Check thermal shock dynamically at impact time
  let targetWasBurning = false;
  let targetWasSlowed = false;
  if (primaryIdx >= 0) {
    targetWasBurning = ctx.enemies[primaryIdx].burnUntilSec > ctx.simTimeSec;
    targetWasSlowed = ctx.enemies[primaryIdx].slowUntilSec > ctx.simTimeSec;
  } else if (impact.splashRadiusCells > 0) {
    for (const e of ctx.enemies) {
      if (e.hp <= 0 || e.isBurrowed) continue;
      if (Math.hypot(e.x - impactX, e.y - impactY) <= impact.splashRadiusCells) {
        if (e.burnUntilSec > ctx.simTimeSec) targetWasBurning = true;
        if (e.slowUntilSec > ctx.simTimeSec) targetWasSlowed = true;
      }
    }
  }

  const doThermalShock =
    (impact.attackPattern === 'cryo' && (targetWasBurning || impact.triggerThermalShock)) ||
    (impact.attackPattern === 'burn' && (targetWasSlowed || impact.triggerThermalShock));

  if (impact.splashRadiusCells > 0) {
    for (let eIdx = 0; eIdx < ctx.enemies.length; eIdx += 1) {
      const e = ctx.enemies[eIdx];
      if (e.hp <= 0 || e.isBurrowed) continue;
      const d = Math.hypot(e.x - impactX, e.y - impactY);
      if (d <= impact.splashRadiusCells) {
        const falloff = eIdx === primaryIdx ? 1.0 : 0.72;
        applyDamageToEnemy(
          ctx,
          eIdx,
          impact.hitDamage * falloff,
          impact.armorPierceRatio,
          impact.shieldMultiplier,
          sourceUnitIndex
        );

        const updated = ctx.enemies[eIdx];
        if (updated && updated.hp > 0) {
          ctx.enemies[eIdx] = {
            ...updated,
            slowUntilSec:
              impact.slowRatio > 0
                ? Math.max(updated.slowUntilSec, ctx.simTimeSec + 2.4)
                : updated.slowUntilSec,
            burnUntilSec:
              impact.burnDps > 0
                ? Math.max(updated.burnUntilSec, ctx.simTimeSec + 3.0)
                : updated.burnUntilSec,
            burnDps:
              impact.burnDps > 0
                ? Math.max(updated.burnDps, impact.burnDps)
                : updated.burnDps,
          };
        }
      }
    }
    if (impact.attackPattern === 'mortar' || impact.attackPattern === 'splash') {
      pushExplosion(
        ctx,
        impactX,
        impactY,
        impact.splashRadiusCells * 0.7,
        def.accentHex,
        'explosion',
        0.34
      );
      ctx.audioEvents.add('explosion');
    }
  } else {
    if (primaryIdx < 0) {
      let bestDist = 0.65;
      for (let eIdx = 0; eIdx < ctx.enemies.length; eIdx += 1) {
        const e = ctx.enemies[eIdx];
        if (e.hp <= 0 || e.isBurrowed) continue;
        const d = Math.hypot(e.x - impactX, e.y - impactY);
        if (d <= bestDist) {
          bestDist = d;
          primaryIdx = eIdx;
        }
      }
    }
    if (primaryIdx >= 0) {
      applyDamageToEnemy(
        ctx,
        primaryIdx,
        impact.hitDamage,
        impact.armorPierceRatio,
        impact.shieldMultiplier,
        sourceUnitIndex
      );
    }
  }

  if (doThermalShock) {
    const shockDmg = impact.hitDamage * 0.35;
    for (let eIdx = 0; eIdx < ctx.enemies.length; eIdx += 1) {
      const e = ctx.enemies[eIdx];
      if (e.hp <= 0 || e.isBurrowed) continue;
      if (Math.hypot(e.x - impactX, e.y - impactY) <= 1.2) {
        applyDamageToEnemy(ctx, eIdx, shockDmg, 0.5, 1.0, sourceUnitIndex);
        if (ctx.enemies[eIdx]) {
          ctx.enemies[eIdx] = {
            ...ctx.enemies[eIdx],
            armorBreakUntilSec: Math.max(
              ctx.enemies[eIdx].armorBreakUntilSec,
              ctx.simTimeSec + 4.0
            ),
          };
        }
      }
    }
    pushExplosion(ctx, impactX, impactY, 1.2, '#F97316', 'thermal-shock', 0.45);
    pushFloatingText(ctx, impactX, impactY - 0.38, '열충격!', '#EA580C', true);
    ctx.audioEvents.add('synergy');
  }
}

export function stepSimulation(
  state: SteelFrontGameState,
  rawDtSec: number,
  outpost: OutpostUpgrades,
  onEvent?: (event: SimulationAudioEvent) => void
): SteelFrontGameState {
  if (state.status !== 'playing') return state;
  if (!Number.isFinite(rawDtSec) || rawDtSec <= 0) return state;

  const dt = clamp(rawDtSec, 0, 0.1) * state.speedMultiplier;
  if (dt <= 0) return state;

  const baseSimTime = Number.isFinite(state.simTimeSec) ? state.simTimeSec : 0;
  const simTimeSec = baseSimTime + dt;
  const mapDef = getMapDefinition(state.mapId);

  const prevShake = Number.isFinite(state.screenShakeIntensity) ? state.screenShakeIntensity : 0;
  let bossBannerText = state.bossBannerText;
  let bossBannerUntilSec = Number.isFinite(state.bossBannerUntilSec) ? state.bossBannerUntilSec : 0;
  if (bossBannerUntilSec > 0 && simTimeSec >= bossBannerUntilSec) {
    bossBannerText = null;
    bossBannerUntilSec = 0;
  }

  let nextWaveCountdownSec = Number.isFinite(state.nextWaveCountdownSec)
    ? Math.max(0, state.nextWaveCountdownSec)
    : 0;
  let waveBannerText = state.waveBannerText;
  let waveBannerUntilSec = Number.isFinite(state.waveBannerUntilSec) ? state.waveBannerUntilSec : 0;
  if (waveBannerUntilSec > 0 && simTimeSec >= waveBannerUntilSec) {
    waveBannerText = null;
    waveBannerUntilSec = 0;
  }

  const ctx: MutableSimContext = {
    seq: state.nextEntitySeq,
    simTimeSec,
    kills: state.kills,
    funds: state.funds,
    supportEnergy: state.waveActive
      ? Math.min(state.maxSupportEnergy, state.supportEnergy + dt * 2.8)
      : state.supportEnergy,
    maxSupportEnergy: state.maxSupportEnergy,
    screenShakeIntensity: Math.max(0, prevShake - 2.8 * dt),
    enemies: [...state.enemies],
    units: [...state.units],
    explosions: [],
    floatingTexts: [],
    projectiles: [],
    audioEvents: new Set<SimulationAudioEvent>(),
  };

  // 1. Update visual effects & resolve arriving projectile impacts
  let anyProjectileImpact = false;
  for (const p of state.projectiles) {
    const safeDur = Number.isFinite(p.durationSec) && p.durationSec > 0.01 ? p.durationSec : 0.35;
    let toX = p.toX;
    let toY = p.toY;
    if (p.impact) {
      const liveTarget = ctx.enemies.find(
        (e) => e.instanceId === p.impact?.targetEnemyInstanceId && e.hp > 0 && !e.isBurrowed
      );
      if (liveTarget) {
        toX = liveTarget.x;
        toY = liveTarget.y;
      }
    }
    const nextProg = p.progress + dt / safeDur;
    if (nextProg < 1) {
      ctx.projectiles.push({ ...p, toX, toY, progress: nextProg });
    } else if (p.impact) {
      applyAttackImpact(ctx, p.impact, toX, toY);
      anyProjectileImpact = true;
    }
  }
  if (anyProjectileImpact) {
    handleEnemyDeathsAndSplits(ctx, state.mapId);
  }
  for (const exp of state.explosions) {
    const nextElapsed = exp.elapsedSec + dt;
    if (nextElapsed < exp.durationSec) {
      const vx = typeof exp.vx === 'number' && Number.isFinite(exp.vx) ? exp.vx : 0;
      const vy = typeof exp.vy === 'number' && Number.isFinite(exp.vy) ? exp.vy : 0;
      ctx.explosions.push({
        ...exp,
        x: exp.x + vx * dt,
        y: exp.y + vy * dt,
        elapsedSec: nextElapsed,
      });
    }
  }
  for (const ft of state.floatingTexts) {
    const nextElapsed = ft.elapsedSec + dt;
    if (nextElapsed < ft.durationSec) {
      ctx.floatingTexts.push({ ...ft, y: ft.y - dt * 0.45, elapsedSec: nextElapsed });
    }
  }

  // 2. Support cooldowns
  const nextCooldowns: Record<SupportSkillId, number> = {
    'fx22-airstrike': Math.max(0, state.supportCooldowns['fx22-airstrike'] - dt),
    'drop-pod': Math.max(0, state.supportCooldowns['drop-pod'] - dt),
    'ac90-loitering': Math.max(0, state.supportCooldowns['ac90-loitering'] - dt),
    'satellite-emp': Math.max(0, state.supportCooldowns['satellite-emp'] - dt),
  };

  // 3. Temporary drop-pod unit lifetime expiry
  let unitRemoved = false;
  const activeUnits: PlacedUnit[] = [];
  for (const u of ctx.units) {
    if (u.isTemporaryDropPod && typeof u.remainingLifetimeSec === 'number') {
      const nextLife = u.remainingLifetimeSec - dt;
      if (nextLife <= 0) {
        unitRemoved = true;
        continue;
      }
      activeUnits.push({ ...u, remainingLifetimeSec: nextLife });
    } else {
      activeUnits.push(u);
    }
  }
  ctx.units = unitRemoved ? reapplySynergies(activeUnits) : activeUnits;

  // 4. Auto-Wave Countdown & Wave Spawning
  let nextWave = state.wave;
  let isEndless = state.isEndless;
  let nextBiome = state.biome;
  let waveActive = state.waveActive;
  let pendingSpawns = [...state.pendingSpawns];
  let spawnTimerSec = state.spawnTimerSec;

  if (!waveActive) {
    nextWaveCountdownSec = Math.max(0, nextWaveCountdownSec - dt);
    if (nextWaveCountdownSec <= 0) {
      const spec = getWaveSpec(nextWave, state.mapId);
      isEndless = isEndless || nextWave >= 11;
      nextBiome = spec.biome;
      waveActive = true;
      nextWaveCountdownSec = 0;
      pendingSpawns = [...spec.entries];
      spawnTimerSec = spec.entries.length > 0 ? spec.entries[0].delayAfterPrevSec : 0;
      waveBannerText = formatWaveBannerText(nextWave, isEndless, spec.isBossWave);
      waveBannerUntilSec = simTimeSec + WAVE_BANNER_DURATION_SEC;
      ctx.audioEvents.add('wave-start');
    }
  }

  if (waveActive && pendingSpawns.length > 0) {
    spawnTimerSec -= dt;
    while (pendingSpawns.length > 0 && spawnTimerSec <= 0) {
      const entry = pendingSpawns[0];
      pendingSpawns = pendingSpawns.slice(1);
      ctx.seq += 1;
      ctx.enemies.push(spawnEnemyFromEntry(state.mapId, entry, ctx.seq, 0, simTimeSec));
      if (entry.enemyId === 'avalanche-titan' || entry.enemyId === 'omega-spire') {
        const bossDef = ENEMY_MAP[entry.enemyId];
        bossBannerText = `WARNING! BOSS APPROACHING · ${bossDef.name}`;
        bossBannerUntilSec = simTimeSec + 3.2;
        ctx.screenShakeIntensity = Math.max(ctx.screenShakeIntensity, 0.45);
        ctx.audioEvents.add('boss-roar');
      }
      if (pendingSpawns.length > 0) {
        spawnTimerSec += pendingSpawns[0].delayAfterPrevSec;
      }
    }
  }

  // 5. Active support zones (AC-90 loitering)
  const nextZones: ActiveSupportZone[] = [];
  for (const zone of state.activeSupportZones) {
    const remainingSec = zone.remainingSec - dt;
    if (remainingSec <= 0) continue;

    let tickCooldownSec = zone.tickCooldownSec - dt;
    if (tickCooldownSec <= 0) {
      const def = SUPPORT_MAP[zone.supportId];
      tickCooldownSec += Math.max(0.25, def.tickIntervalSec);
      for (let i = 0; i < ctx.enemies.length; i += 1) {
        const e = ctx.enemies[i];
        if (e.isBurrowed) continue;
        if (Math.hypot(e.x - zone.x, e.y - zone.y) <= zone.radiusCells) {
          applyDamageToEnemy(ctx, i, zone.damagePerTick, 0.35, 1.0);
        }
      }
      pushExplosion(ctx, zone.x, zone.y, zone.radiusCells * 0.72, '#F59E0B', 'explosion', 0.25);
    }

    nextZones.push({
      ...zone,
      remainingSec,
      tickCooldownSec,
    });
  }

  // 6. Enemy DOTs, abilities, boss phases, movement, wall collision
  let wallHp = state.wallHp;
  const omegaSummons: ActiveEnemy[] = [];
  const movingEnemies: ActiveEnemy[] = [];
  const deadEnemies: ActiveEnemy[] = [];
  const shieldWeaverPulses: Array<{ x: number; y: number }> = [];

  for (let i = 0; i < ctx.enemies.length; i += 1) {
    let e = ctx.enemies[i];
    if (e.hp <= 0) {
      deadEnemies.push(e);
      continue;
    }

    // Burn DOT
    if (e.burnUntilSec > simTimeSec && e.burnDps > 0) {
      const burnDmg = e.burnDps * dt;
      if (e.shield > 0) {
        e = { ...e, shield: Math.max(0, e.shield - burnDmg) };
      } else {
        e = { ...e, hp: Math.max(0, e.hp - burnDmg) };
      }
      if (e.hp <= 0) {
        ctx.enemies[i] = e;
        deadEnemies.push(e);
        continue;
      }
    }

    const isStunned = e.stunUntilSec > simTimeSec;

    // Omega Spire 3-Phase Logic (monotonic phases, Phase 2 summon guaranteed even on burst)
    let bossPhase: 1 | 2 | 3 = e.bossPhase;
    let spawnedMinions = e.spawnedMinionsAtHalfHp;
    if (e.enemyId === 'omega-spire') {
      const hpRatio = e.hp / Math.max(1, e.maxHp);
      if (hpRatio <= 0.66) {
        if (bossPhase < 2) bossPhase = 2;
        if (!spawnedMinions) {
          spawnedMinions = true;
          const path = mapDef.paths[e.pathIndex % mapDef.paths.length];
          for (const minionId of ['skitterling', 'skitterling', 'shield-weaver'] as readonly EnemyId[]) {
            ctx.seq += 1;
            const prog = clamp(e.pathProgress - 0.35, 0, path.length - 1.1);
            omegaSummons.push(
              spawnEnemyFromEntry(
                state.mapId,
                {
                  enemyId: minionId,
                  pathIndex: e.pathIndex,
                  delayAfterPrevSec: 0,
                  hpMultiplier: 1.25,
                  speedMultiplier: 1.05,
                },
                ctx.seq,
                prog,
                simTimeSec
              )
            );
          }
          pushFloatingText(ctx, e.x, e.y - 0.4, '오메가 소환!', '#9333EA', true);
          ctx.audioEvents.add('boss-roar');
        }
      }
      if (hpRatio <= 0.33) {
        bossPhase = 3;
      }
      if (bossPhase === 3 && !isStunned) {
        // Phase 3: 초당 체력 재생 (2.0% maxHp/s)
        e = { ...e, hp: Math.min(e.maxHp, e.hp + e.maxHp * 0.02 * dt) };
      }
    }

    // Enemy Special Abilities
    let abilityTimerSec = e.abilityTimerSec - dt;
    let isBurrowed = e.isBurrowed;
    let triggeredShieldWeaver = false;

    if (!isStunned && abilityTimerSec <= 0) {
      if (e.enemyId === 'burrower') {
        if (isBurrowed) {
          isBurrowed = false;
          abilityTimerSec = 4.2;
        } else {
          isBurrowed = true;
          abilityTimerSec = 1.8;
        }
      } else if (e.enemyId === 'spitter') {
        abilityTimerSec = 4.2;
        let nearestUnitIdx = -1;
        let bestDist = 2.6;
        for (let uIdx = 0; uIdx < ctx.units.length; uIdx += 1) {
          const u = ctx.units[uIdx];
          const d = Math.hypot(u.col + 0.5 - e.x, u.row + 0.5 - e.y);
          if (d < bestDist) {
            bestDist = d;
            nearestUnitIdx = uIdx;
          }
        }
        if (nearestUnitIdx >= 0) {
          const u = ctx.units[nearestUnitIdx];
          ctx.units[nearestUnitIdx] = {
            ...u,
            slowUntilSec: Math.max(u.slowUntilSec, simTimeSec + 3.0),
          };
          const distToUnit = Math.hypot(u.col + 0.5 - e.x, u.row + 0.5 - e.y);
          ctx.seq += 1;
          ctx.projectiles.push({
            id: `proj-${ctx.seq}`,
            fromX: e.x,
            fromY: e.y,
            toX: u.col + 0.5,
            toY: u.row + 0.5,
            progress: 0,
            durationSec: clamp(distToUnit / 3.2, 0.25, 0.75),
            colorHex: '#84CC16',
            kind: 'enemy-acid',
          });
        }
      } else if (e.enemyId === 'shield-weaver') {
        abilityTimerSec = 4.5;
        triggeredShieldWeaver = true;
        pushExplosion(ctx, e.x, e.y, 1.5, '#38BDF8', 'emp', 0.38);
      } else if (e.enemyId === 'avalanche-titan') {
        abilityTimerSec = 8.0;
        for (let uIdx = 0; uIdx < ctx.units.length; uIdx += 1) {
          const u = ctx.units[uIdx];
          if (Math.hypot(u.col + 0.5 - e.x, u.row + 0.5 - e.y) <= 2.65) {
            ctx.units[uIdx] = {
              ...u,
              slowUntilSec: Math.max(u.slowUntilSec, simTimeSec + 3.5),
            };
          }
        }
        pushExplosion(ctx, e.x, e.y, 2.5, '#06B6D4', 'emp', 0.55);
        pushFloatingText(ctx, e.x, e.y - 0.4, '냉기 포효!', '#0891B2', true);
        ctx.audioEvents.add('boss-roar');
      } else {
        abilityTimerSec = 4.0;
      }
    }

    // Movement
    const path = mapDef.paths[e.pathIndex % mapDef.paths.length];
    const maxProgress = path.length - 1;
    let nextProgress = e.pathProgress;
    if (!isStunned) {
      let speedMult = 1.0;
      if (e.slowUntilSec > simTimeSec) speedMult *= 0.58;
      if (isBurrowed) speedMult *= 1.65;
      if (e.enemyId === 'omega-spire' && bossPhase === 3) speedMult *= 1.35;
      nextProgress += e.speedCellsPerSec * speedMult * dt;
    }

    if (nextProgress >= maxProgress) {
      const def = ENEMY_MAP[e.enemyId];
      wallHp = Math.max(0, wallHp - def.wallDamage);
      pushExplosion(ctx, e.x, e.y, 0.9, '#E11D48', 'explosion', 0.45);
      pushFloatingText(ctx, e.x, e.y - 0.3, `-${def.wallDamage}`, '#E11D48', true);
      ctx.audioEvents.add('explosion');
      continue;
    }

    const nextPos = getWaypointCoords(path, nextProgress);
    let nextWalkPhase = Number.isFinite(e.walkPhase) ? e.walkPhase : 0;
    if (!isStunned) {
      const movedDist = Math.hypot(nextPos.x - e.x, nextPos.y - e.y);
      if (movedDist > 0) {
        const prevPhase = nextWalkPhase;
        nextWalkPhase = prevPhase + movedDist * 9.5;
        if (
          !isBurrowed &&
          Math.floor(nextWalkPhase / Math.PI) > Math.floor(prevPhase / Math.PI) &&
          ctx.explosions.length < 160
        ) {
          const driftX = ((ctx.seq % 3) - 1) * 0.14;
          pushExplosion(ctx, e.x, e.y + 0.18, 0.2, '#D6D3D1', 'dust', 0.34, undefined, undefined, {
            vx: driftX,
            vy: -0.18,
            sizeScale: 0.9,
          });
        }
      }
    }
    if (triggeredShieldWeaver) {
      shieldWeaverPulses.push({ x: nextPos.x, y: nextPos.y });
    }
    const updatedEnemy: ActiveEnemy = {
      ...e,
      pathProgress: nextProgress,
      x: nextPos.x,
      y: nextPos.y,
      walkPhase: nextWalkPhase,
      telegraphUntilSec: isStunned ? 0 : e.telegraphUntilSec,
      telegraphTargetUnitId: isStunned ? null : e.telegraphTargetUnitId,
      telegraphTargetX: isStunned ? 0 : e.telegraphTargetX,
      telegraphTargetY: isStunned ? 0 : e.telegraphTargetY,
      abilityTimerSec,
      isBurrowed,
      bossPhase,
      spawnedMinionsAtHalfHp: spawnedMinions,
    };
    ctx.enemies[i] = updatedEnemy;
    movingEnemies.push(updatedEnemy);
  }

  if (shieldWeaverPulses.length > 0) {
    for (let j = 0; j < movingEnemies.length; j += 1) {
      const allyEnemy = movingEnemies[j];
      if (allyEnemy.hp <= 0) continue;
      let pulseHits = 0;
      for (const pulse of shieldWeaverPulses) {
        if (Math.hypot(allyEnemy.x - pulse.x, allyEnemy.y - pulse.y) <= 1.75) {
          pulseHits += 1;
        }
      }
      if (pulseHits > 0) {
        const cap = Math.max(allyEnemy.maxShield, 95);
        movingEnemies[j] = {
          ...allyEnemy,
          maxShield: cap,
          shield: Math.min(cap, allyEnemy.shield + 55 * pulseHits),
        };
      }
    }
  }

  ctx.enemies = [...movingEnemies, ...omegaSummons, ...deadEnemies];
  handleEnemyDeathsAndSplits(ctx, state.mapId);

  // 7. Unit Targeting, Firing & Synergies
  for (let uIdx = 0; uIdx < ctx.units.length; uIdx += 1) {
    const unit = ctx.units[uIdx];
    const def = UNIT_MAP[unit.unitId];
    const stats = getUnitEffectiveStats(unit.unitId, unit.level, outpost.armyFirepowerLv);

    const hasConcentrated = unit.activeSynergies.includes('concentrated-fire');
    const hasTacticalPierce = unit.activeSynergies.includes('tactical-armor-pierce');
    const hasThermalSynergy = unit.activeSynergies.includes('thermal-shock');

    const effectiveRange = stats.rangeCells * (hasTacticalPierce ? 1.12 : 1.0);
    let effectiveRate = stats.attackRatePerSec * (hasConcentrated ? 1.15 : 1.0);
    if (unit.slowUntilSec > simTimeSec) {
      effectiveRate *= 0.8;
    }

    const nextCd = Math.max(0, unit.cooldownSec - dt);
    if (nextCd > 0) {
      ctx.units[uIdx] = { ...unit, cooldownSec: nextCd };
      continue;
    }

    const ux = unit.col + 0.5;
    const uy = unit.row + 0.5;

    // Pick enemy furthest along path inside range (not burrowed)
    let targetIdx = -1;
    let bestProgress = -1;
    for (let eIdx = 0; eIdx < ctx.enemies.length; eIdx += 1) {
      const e = ctx.enemies[eIdx];
      if (e.hp <= 0 || e.isBurrowed) continue;
      if (Math.hypot(e.x - ux, e.y - uy) <= effectiveRange && e.pathProgress > bestProgress) {
        bestProgress = e.pathProgress;
        targetIdx = eIdx;
      }
    }

    if (targetIdx < 0) {
      ctx.units[uIdx] = { ...unit, cooldownSec: 0 };
      continue;
    }

    const targetEnemy = ctx.enemies[targetIdx];
    const aimAngleRad = Math.atan2(targetEnemy.y - uy, targetEnemy.x - ux);
    const distCells = Math.hypot(targetEnemy.x - ux, targetEnemy.y - uy);
    const damageMult = hasTacticalPierce ? 1.25 : 1.0;
    const hitDamage = stats.damage * damageMult;
    const shieldMult = def.attackPattern === 'plasma' ? 2.2 : 1.0;
    const projSpec = getProjectileSpec(def.attackPattern, distCells);

    const impactPayload: ProjectileImpactPayload = {
      sourceUnitInstanceId: unit.instanceId,
      sourceUnitId: unit.unitId,
      targetEnemyInstanceId: targetEnemy.instanceId,
      attackPattern: def.attackPattern,
      hitDamage,
      armorPierceRatio: stats.armorPierceRatio,
      shieldMultiplier: shieldMult,
      splashRadiusCells: def.splashRadiusCells,
      slowRatio: def.slowRatio,
      burnDps: stats.burnDps,
      triggerThermalShock: hasThermalSynergy,
    };

    ctx.seq += 1;
    if (projSpec.isInstant) {
      ctx.projectiles.push({
        id: `proj-${ctx.seq}`,
        fromX: ux,
        fromY: uy,
        toX: targetEnemy.x,
        toY: targetEnemy.y,
        progress: 0,
        durationSec: projSpec.durationSec,
        colorHex: def.accentHex,
        kind: projSpec.kind,
      });
      applyAttackImpact(ctx, impactPayload, targetEnemy.x, targetEnemy.y);
      ctx.audioEvents.add('shot');
    } else {
      ctx.projectiles.push({
        id: `proj-${ctx.seq}`,
        fromX: ux,
        fromY: uy,
        toX: targetEnemy.x,
        toY: targetEnemy.y,
        progress: 0,
        durationSec: projSpec.durationSec,
        colorHex: def.accentHex,
        kind: projSpec.kind,
        impact: impactPayload,
      });
      ctx.audioEvents.add('shot');
    }

    pushExplosion(
      ctx,
      ux + Math.cos(aimAngleRad) * 0.28,
      uy + Math.sin(aimAngleRad) * 0.28,
      0.24,
      def.accentHex,
      'muzzle',
      0.14,
      undefined,
      undefined,
      { angleRad: aimAngleRad }
    );

    ctx.units[uIdx] = {
      ...ctx.units[uIdx],
      aimAngleRad,
      recoilUntilSec: simTimeSec + 0.14,
      cooldownSec: 1 / Math.max(0.2, effectiveRate),
    };
  }

  handleEnemyDeathsAndSplits(ctx, state.mapId);

  // 7.5 Enemy Counter-Attack, Boss Telegraph & Defender Destruction
  for (let eIdx = 0; eIdx < ctx.enemies.length; eIdx += 1) {
    const e = ctx.enemies[eIdx];
    if (e.hp <= 0 || e.isBurrowed) continue;

    if (e.stunUntilSec > simTimeSec) {
      if (e.telegraphUntilSec > 0 || e.telegraphTargetUnitId !== null) {
        ctx.enemies[eIdx] = {
          ...e,
          telegraphUntilSec: 0,
          telegraphTargetUnitId: null,
          telegraphTargetX: 0,
          telegraphTargetY: 0,
        };
      }
      continue;
    }

    const def = ENEMY_MAP[e.enemyId];
    const isBoss = e.enemyId === 'avalanche-titan' || e.enemyId === 'omega-spire';
    const safeRange = Number.isFinite(def.attackRangeCells) ? def.attackRangeCells : 1.2;
    const safeDamage = Number.isFinite(def.attackDamage) ? def.attackDamage : 0;
    const intervalSec =
      1 / Math.max(0.1, Number.isFinite(def.attackRatePerSec) ? def.attackRatePerSec : 0.6);

    let nearestUnitIdx = -1;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let uIdx = 0; uIdx < ctx.units.length; uIdx += 1) {
      const u = ctx.units[uIdx];
      if (!Number.isFinite(u.hp) || u.hp <= 0) continue;
      const d = Math.hypot(u.col + 0.5 - e.x, u.row + 0.5 - e.y);
      if (d <= safeRange && d < bestDist) {
        bestDist = d;
        nearestUnitIdx = uIdx;
      }
    }

    if (isBoss) {
      if (e.telegraphUntilSec > 0) {
        if (simTimeSec >= e.telegraphUntilSec) {
          let strikeIdx = -1;
          if (e.telegraphTargetUnitId) {
            strikeIdx = ctx.units.findIndex(
              (u) =>
                u.instanceId === e.telegraphTargetUnitId && Number.isFinite(u.hp) && u.hp > 0
            );
          }
          if (strikeIdx < 0) {
            strikeIdx = nearestUnitIdx;
          }

          let nextLunge = e.attackLungeUntilSec;
          if (strikeIdx >= 0) {
            const targetUnit = ctx.units[strikeIdx];
            const tx = targetUnit.col + 0.5;
            const ty = targetUnit.row + 0.5;
            const safeHp = Number.isFinite(targetUnit.hp) ? targetUnit.hp : targetUnit.maxHp;
            const nextHp = Math.max(0, safeHp - safeDamage);
            ctx.units[strikeIdx] = {
              ...targetUnit,
              hp: nextHp,
              hitFlashUntilSec: simTimeSec + 0.16,
            };
            ctx.seq += 1;
            ctx.projectiles.push({
              id: `proj-${ctx.seq}`,
              fromX: e.x,
              fromY: e.y,
              toX: tx,
              toY: ty,
              progress: 0,
              durationSec: 0.32,
              colorHex: '#E11D48',
              kind: 'enemy-boss',
            });
            pushExplosion(ctx, tx, ty, 0.55, '#E11D48', 'explosion', 0.36);
            for (let k = 0; k < 4; k += 1) {
              const angle = (Math.PI * 2 * k) / 4 + 0.35;
              pushExplosion(ctx, tx, ty, 0.2, '#FB7185', 'shard', 0.36, undefined, undefined, {
                vx: Math.cos(angle) * 1.9,
                vy: Math.sin(angle) * 1.9,
                angleRad: angle,
              });
            }
            pushFloatingText(ctx, tx, ty - 0.25, `-${safeDamage}`, '#E11D48', true);
            nextLunge = simTimeSec + 0.3;
            ctx.screenShakeIntensity = Math.max(ctx.screenShakeIntensity, 0.42);
          }

          ctx.enemies[eIdx] = {
            ...e,
            attackLungeUntilSec: nextLunge,
            telegraphUntilSec: 0,
            telegraphTargetUnitId: null,
            telegraphTargetX: 0,
            telegraphTargetY: 0,
            lastAttackAtSec: simTimeSec,
          };
        }
      } else if (nearestUnitIdx >= 0 && simTimeSec - e.lastAttackAtSec >= intervalSec) {
        const tUnit = ctx.units[nearestUnitIdx];
        ctx.enemies[eIdx] = {
          ...e,
          telegraphUntilSec: simTimeSec + 0.55,
          telegraphTargetUnitId: tUnit.instanceId,
          telegraphTargetX: tUnit.col + 0.5,
          telegraphTargetY: tUnit.row + 0.5,
        };
      }
    } else if (nearestUnitIdx >= 0 && simTimeSec - e.lastAttackAtSec >= intervalSec) {
      const targetUnit = ctx.units[nearestUnitIdx];
      const tx = targetUnit.col + 0.5;
      const ty = targetUnit.row + 0.5;
      const safeHp = Number.isFinite(targetUnit.hp) ? targetUnit.hp : targetUnit.maxHp;
      const nextHp = Math.max(0, safeHp - safeDamage);
      ctx.units[nearestUnitIdx] = {
        ...targetUnit,
        hp: nextHp,
        hitFlashUntilSec: simTimeSec + 0.16,
      };
      if (safeRange >= 1.8) {
        const acidDist = Math.hypot(tx - e.x, ty - e.y);
        ctx.seq += 1;
        ctx.projectiles.push({
          id: `proj-${ctx.seq}`,
          fromX: e.x,
          fromY: e.y,
          toX: tx,
          toY: ty,
          progress: 0,
          durationSec: clamp(acidDist / 3.2, 0.25, 0.75),
          colorHex: '#84CC16',
          kind: 'enemy-acid',
        });
      }
      pushFloatingText(ctx, tx, ty - 0.25, `-${safeDamage}`, '#E11D48', false);
      ctx.enemies[eIdx] = {
        ...e,
        lastAttackAtSec: simTimeSec,
        attackLungeUntilSec: simTimeSec + 0.22,
      };
    }
  }

  // Defender destruction (unit.hp <= 0)
  const survivingUnits: PlacedUnit[] = [];
  let anyUnitDestroyed = false;
  for (const unit of ctx.units) {
    if (!Number.isFinite(unit.hp) || unit.hp > 0) {
      survivingUnits.push(unit);
      continue;
    }
    anyUnitDestroyed = true;
    const ux = unit.col + 0.5;
    const uy = unit.row + 0.5;
    const coinLoss = unit.isTemporaryDropPod
      ? 0
      : Math.min(ctx.funds, Math.round(UNIT_MAP[unit.unitId].deployCost * 0.15));
    ctx.funds = Math.max(0, ctx.funds - coinLoss);
    pushExplosion(ctx, ux, uy, 0.85, '#EF4444', 'unit-destroy', 0.52);
    pushExplosion(ctx, ux, uy, 0.95, '#57534E', 'smoke', 0.6);
    for (let k = 0; k < 8; k += 1) {
      const angle = (Math.PI * 2 * k) / 8 + 0.2;
      const speed = 1.8 + (k % 3) * 0.7;
      pushExplosion(ctx, ux, uy, 0.24, '#F59E0B', 'shard', 0.48, undefined, undefined, {
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        angleRad: angle,
        sizeScale: 1.15,
      });
    }
    ctx.screenShakeIntensity = Math.max(ctx.screenShakeIntensity, 0.65);
    pushFloatingText(
      ctx,
      ux,
      uy - 0.3,
      coinLoss > 0 ? `파괴! -${coinLoss}G` : '지원 파괴!',
      '#E11D48',
      true
    );
    ctx.audioEvents.add('unit-destroy');
  }
  if (anyUnitDestroyed) {
    ctx.units = reapplySynergies(survivingUnits);
  }

  // 8. Check Defeat / Wave Clear / Victory
  let nextStatus: GameStatus = state.status;
  let coresEarnedThisRun = state.coresEarnedThisRun;

  if (wallHp <= 0) {
    wallHp = 0;
    nextStatus = 'defeat';
    waveActive = false;
    nextWaveCountdownSec = 0;
    ctx.audioEvents.add('defeat');
  } else if (waveActive && pendingSpawns.length === 0 && ctx.enemies.length === 0) {
    const coreReward = getWaveCoreReward(nextWave);
    const fundsBonus = getWaveClearFundsBonus(nextWave);
    coresEarnedThisRun += coreReward;
    ctx.funds += fundsBonus;
    waveActive = false;

    ctx.units = ctx.units.map((u) => {
      if (!Number.isFinite(u.hp) || !Number.isFinite(u.maxHp) || u.hp <= 0 || u.hp >= u.maxHp) {
        return u;
      }
      const healAmt = Math.round(u.maxHp * 0.3);
      const nextHp = Math.min(u.maxHp, u.hp + healAmt);
      if (nextHp > u.hp) {
        pushFloatingText(ctx, u.col + 0.5, u.row + 0.2, `+${nextHp - u.hp}`, '#10B981', false);
      }
      return { ...u, hp: nextHp };
    });

    if (nextWave === 10 && !isEndless) {
      nextStatus = 'victory';
      nextWaveCountdownSec = 0;
      ctx.audioEvents.add('victory');
    } else {
      nextWave += 1;
      nextBiome = getBiomeForWave(nextWave);
      nextWaveCountdownSec = INTER_WAVE_COUNTDOWN_SEC;
      ctx.audioEvents.add('wave-clear');
    }
  }

  for (const ev of ctx.audioEvents) {
    onEvent?.(ev);
  }

  const nextScore = calculateScore(nextWave, ctx.kills, wallHp, state.maxWallHp);

  return {
    ...state,
    wave: nextWave,
    isEndless,
    biome: nextBiome,
    status: nextStatus,
    simTimeSec,
    funds: ctx.funds,
    supportEnergy: ctx.supportEnergy,
    wallHp,
    kills: ctx.kills,
    score: nextScore,
    coresEarnedThisRun,
    waveActive,
    nextWaveCountdownSec,
    waveBannerText,
    waveBannerUntilSec,
    pendingSpawns,
    spawnQueueRemaining: pendingSpawns.length,
    spawnTimerSec,
    nextEntitySeq: ctx.seq,
    units: ctx.units,
    enemies: ctx.enemies,
    projectiles: ctx.projectiles,
    explosions: ctx.explosions,
    floatingTexts: ctx.floatingTexts,
    activeSupportZones: nextZones,
    supportCooldowns: nextCooldowns,
    bossBannerText,
    bossBannerUntilSec,
    screenShakeIntensity: ctx.screenShakeIntensity,
  };
}
