export const GRID_COLS = 6 as const;
export const GRID_ROWS = 8 as const;

export type MapId = 's-curve' | 'y-branch';
export type BiomeTheme = 'grassland' | 'snowfield' | 'riftland';
export type TileKind = 'road' | 'deploy' | 'blocked' | 'spawn' | 'wall';

export const MAX_UNIT_LEVEL = 5 as const;
export type UnitLevel = 1 | 2 | 3 | 4 | 5;

export type AllyUnitId =
  | 'alpha-squad'
  | 'iron-fang'
  | 'mk4-sentinel'
  | 'pyro-breacher'
  | 'vanguard-sniper'
  | 'aegis-radar'
  | 'rail-valkyrie'
  | 'cryo-warden'
  | 'siege-mortar'
  | 'arc-plasma';

export type AttackPattern =
  | 'single'
  | 'pierce'
  | 'splash'
  | 'burn'
  | 'sniper'
  | 'buff'
  | 'railgun'
  | 'cryo'
  | 'mortar'
  | 'plasma';

export type SupportSkillId =
  | 'fx22-airstrike'
  | 'drop-pod'
  | 'ac90-loitering'
  | 'satellite-emp';

export type SupportTargetMode = 'line' | 'point' | 'global';

export type EnemyId =
  | 'skitterling'
  | 'spitter'
  | 'carapace-brute'
  | 'burrower'
  | 'shield-weaver'
  | 'brood-carrier'
  | 'void-stalker'
  | 'avalanche-titan'
  | 'omega-spire';

export type SynergyId =
  | 'concentrated-fire'
  | 'thermal-shock'
  | 'tactical-armor-pierce';

export type ScreenMode = 'lobby' | 'battle';

export type ParticleKind =
  | 'explosion'
  | 'emp'
  | 'airstrike'
  | 'drop-pod'
  | 'thermal-shock'
  | 'dust'
  | 'muzzle'
  | 'smoke'
  | 'shard'
  | 'unit-destroy';

export interface UnitDefinition {
  readonly id: AllyUnitId;
  readonly name: string;
  readonly roleLabel: string;
  readonly unlockType: 'starter' | 'core';
  readonly unlockOrder: number; // 0 for starters, 1..8 shared core queue
  readonly deployCost: number;
  readonly upgradeCosts: readonly [number, number, number, number]; // Lv1->2, Lv2->3, Lv3->4, Lv4->5
  readonly baseHp: number;
  readonly attackPattern: AttackPattern;
  readonly baseDamage: number;
  readonly attackRatePerSec: number;
  readonly rangeCells: number;
  readonly splashRadiusCells: number;
  readonly armorPierceRatio: number; // 0..1
  readonly slowRatio: number; // 0..1
  readonly burnDps: number;
  readonly accentHex: string;
  readonly summary: string;
}

export interface SupportDefinition {
  readonly id: SupportSkillId;
  readonly name: string;
  readonly unlockType: 'starter' | 'core';
  readonly unlockOrder: number;
  readonly targetMode: SupportTargetMode;
  readonly energyCost: number;
  readonly cooldownSec: number;
  readonly durationSec: number; // 0 for instant, 6 for ac90-loitering, 18 for drop-pod units
  readonly tickIntervalSec: number; // 0 for instant, 0.5 for ac90-loitering
  readonly damage: number;
  readonly stunDurationSec: number;
  readonly radiusCells: number;
  readonly accentHex: string;
  readonly summary: string;
}

export interface EnemyDefinition {
  readonly id: EnemyId;
  readonly name: string;
  readonly tier: 'normal' | 'elite' | 'miniboss' | 'boss';
  readonly firstWave: number;
  readonly baseHp: number;
  readonly baseArmor: number; // 0..0.7 damage reduction mitigated by armorPierce
  readonly baseShield: number;
  readonly speedCellsPerSec: number;
  readonly wallDamage: number;
  readonly rewardFunds: number;
  readonly scoreValue: number;
  readonly attackDamage: number;
  readonly attackRangeCells: number;
  readonly attackRatePerSec: number;
  readonly altitudeCells: number;
  readonly abilitySummary: string;
}

export interface PlacedUnit {
  readonly instanceId: string;
  readonly unitId: AllyUnitId;
  readonly col: number;
  readonly row: number;
  readonly level: UnitLevel;
  readonly hp: number;
  readonly maxHp: number;
  readonly hitFlashUntilSec: number;
  readonly recoilUntilSec: number;
  readonly cooldownSec: number;
  readonly aimAngleRad: number;
  readonly totalDamageDealt: number;
  readonly activeSynergies: readonly SynergyId[];
  readonly slowUntilSec: number; // spitter / avalanche-titan 공속 디버프 만료 시각
  readonly isTemporaryDropPod?: boolean;
  readonly remainingLifetimeSec?: number;
}

export interface ActiveEnemy {
  readonly instanceId: string;
  readonly enemyId: EnemyId;
  readonly pathIndex: number;
  readonly pathProgress: number; // waypoint segment index + fraction
  readonly x: number; // normalized grid coordinates [0..6]
  readonly y: number; // normalized grid coordinates [0..8]
  readonly hp: number;
  readonly maxHp: number;
  readonly shield: number;
  readonly maxShield: number;
  readonly armor: number;
  readonly speedCellsPerSec: number;
  readonly slowUntilSec: number;
  readonly burnUntilSec: number;
  readonly burnDps: number;
  readonly stunUntilSec: number;
  readonly armorBreakUntilSec: number;
  readonly abilityTimerSec: number; // burrower / shield-weaver / avalanche-titan / omega-spire 스킬 주기 타이머
  readonly isBurrowed: boolean; // burrower 고속 잠복 이동 상태 (타겟팅 면제)
  readonly bossPhase: 1 | 2 | 3;
  readonly spawnedMinionsAtHalfHp?: boolean;
  readonly walkPhase: number;
  readonly hitFlashUntilSec: number;
  readonly attackLungeUntilSec: number;
  readonly telegraphUntilSec: number;
  readonly telegraphTargetUnitId: string | null;
  readonly telegraphTargetX: number;
  readonly telegraphTargetY: number;
  readonly lastAttackAtSec: number;
}

export type ProjectileKind =
  | 'rifle-bullet'
  | 'ap-rocket'
  | 'tank-shell'
  | 'mortar-shell'
  | 'flame'
  | 'cryo'
  | 'sniper-beam'
  | 'railgun-beam'
  | 'radar-pulse'
  | 'plasma-arc'
  | 'enemy-acid'
  | 'enemy-boss';

export interface ProjectileImpactPayload {
  readonly sourceUnitInstanceId: string;
  readonly sourceUnitId: AllyUnitId;
  readonly targetEnemyInstanceId: string;
  readonly attackPattern: AttackPattern;
  readonly hitDamage: number;
  readonly armorPierceRatio: number;
  readonly shieldMultiplier: number;
  readonly splashRadiusCells: number;
  readonly slowRatio: number;
  readonly burnDps: number;
  readonly triggerThermalShock: boolean;
}

export interface ProjectileEffect {
  readonly id: string;
  readonly fromX: number;
  readonly fromY: number;
  readonly toX: number;
  readonly toY: number;
  readonly progress: number; // 0..1
  readonly durationSec: number; // flight or beam fade duration (>0)
  readonly colorHex: string;
  readonly kind: ProjectileKind;
  readonly impact?: ProjectileImpactPayload;
}

export interface ExplosionParticle {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly radiusCells: number;
  readonly elapsedSec: number;
  readonly durationSec: number;
  readonly colorHex: string;
  readonly kind: ParticleKind;
  readonly endX?: number;
  readonly endY?: number;
  readonly vx?: number;
  readonly vy?: number;
  readonly angleRad?: number;
  readonly sizeScale?: number;
}

export interface FloatingDamageNumber {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly valueText: string;
  readonly colorHex: string;
  readonly elapsedSec: number;
  readonly durationSec: number;
  readonly isCritOrSynergy: boolean;
}

export interface OutpostUpgrades {
  readonly wallDurabilityLv: number; // 0..10 (+10% wall HP per lv)
  readonly startingFundsLv: number;  // 0..10 (+20 starting funds per lv)
  readonly armyFirepowerLv: number;  // 0..10 (+5% all unit damage per lv)
}

export interface PersistentMetaState {
  readonly rewardCores: number;
  readonly unlockedUnits: readonly AllyUnitId[];
  readonly unlockedSupports: readonly SupportSkillId[];
  readonly selectedDeck: readonly AllyUnitId[]; // length 4
  readonly selectedSupports: readonly SupportSkillId[]; // length 2
  readonly selectedMap: MapId;
  readonly outpost: OutpostUpgrades;
  readonly bestWave: number;
  readonly bestScore: number;
  readonly totalClears: number;
  readonly isMuted: boolean;
}

export type GameStatus = 'ready' | 'playing' | 'paused' | 'victory' | 'defeat';

export interface ActiveSupportZone {
  readonly id: string;
  readonly supportId: SupportSkillId;
  readonly x: number;
  readonly y: number;
  readonly radiusCells: number;
  readonly remainingSec: number;
  readonly tickCooldownSec: number;
  readonly damagePerTick: number;
}

export interface WaveSpawnEntry {
  readonly enemyId: EnemyId;
  readonly pathIndex: number;
  readonly delayAfterPrevSec: number;
  readonly hpMultiplier: number;
  readonly speedMultiplier: number;
}

export interface WaveSpec {
  readonly wave: number;
  readonly biome: BiomeTheme;
  readonly title: string;
  readonly isBossWave: boolean;
  readonly coreReward: number;
  readonly clearFundsBonus: number;
  readonly entries: readonly WaveSpawnEntry[];
}

export interface SteelFrontGameState {
  readonly mapId: MapId;
  readonly biome: BiomeTheme;
  readonly wave: number; // 1..10 regular, 11+ endless
  readonly isEndless: boolean;
  readonly status: GameStatus;
  readonly simTimeSec: number;
  readonly speedMultiplier: 1 | 2;
  readonly funds: number;
  readonly supportEnergy: number; // 0..100
  readonly maxSupportEnergy: number;
  readonly wallHp: number;
  readonly maxWallHp: number;
  readonly emergencyUsed: boolean;
  readonly kills: number;
  readonly score: number;
  readonly coresEarnedThisRun: number;
  readonly waveActive: boolean;
  readonly nextWaveCountdownSec: number;
  readonly waveBannerText: string | null;
  readonly waveBannerUntilSec: number;
  readonly spawnQueueRemaining: number;
  readonly pendingSpawns: readonly WaveSpawnEntry[];
  readonly spawnTimerSec: number;
  readonly nextEntitySeq: number;
  readonly units: readonly PlacedUnit[];
  readonly enemies: readonly ActiveEnemy[];
  readonly projectiles: readonly ProjectileEffect[];
  readonly explosions: readonly ExplosionParticle[];
  readonly floatingTexts: readonly FloatingDamageNumber[];
  readonly activeSupportZones: readonly ActiveSupportZone[];
  readonly supportCooldowns: Record<SupportSkillId, number>;
  readonly bossBannerText: string | null;
  readonly bossBannerUntilSec: number;
  readonly screenShakeIntensity: number;
}

export type BattleState = SteelFrontGameState;

export interface GridPoint {
  readonly col: number;
  readonly row: number;
}

export interface MapDefinition {
  readonly id: MapId;
  readonly name: string;
  readonly subtitle: string;
  readonly description: string;
  readonly spawnPoints: readonly GridPoint[];
  readonly wallPoint: GridPoint;
  readonly paths: readonly (readonly GridPoint[])[];
  readonly tiles: readonly (readonly TileKind[])[]; // [row][col], 8x6
  readonly deployTileCount: number;
}

export interface SynergyDefinition {
  readonly id: SynergyId;
  readonly name: string;
  readonly shortLabel: string;
  readonly accentHex: string;
  readonly conditionText: string;
  readonly effectText: string;
}

export interface SynergyLink {
  readonly synergyId: SynergyId;
  readonly fromUnitInstanceId: string;
  readonly toUnitInstanceId: string;
  readonly fromCol: number;
  readonly fromRow: number;
  readonly toCol: number;
  readonly toRow: number;
  readonly colorHex: string;
}

export type UnlockQueueItem =
  | {
      readonly kind: 'unit';
      readonly id: AllyUnitId;
      readonly unlockOrder: number;
      readonly coreCost: number;
      readonly name: string;
    }
  | {
      readonly kind: 'support';
      readonly id: SupportSkillId;
      readonly unlockOrder: number;
      readonly coreCost: number;
      readonly name: string;
    };

export interface SteelFrontScoreMetadata {
  readonly wave: number;
  readonly kills: number;
  readonly mapId: MapId;
  readonly isEndless: boolean;
  readonly victory: boolean;
}

export interface RawSteelFrontLeaderboardRow {
  readonly score: number;
  readonly email: string | null;
  readonly created_at: string;
  readonly metadata?: string | Record<string, unknown> | null;
}

export interface SteelFrontLeaderboardEntry {
  readonly rank: number;
  readonly email: string | null;
  readonly score: number;
  readonly wave: number;
  readonly kills: number;
  readonly mapId: MapId;
  readonly created_at: string;
}

export type SteelFrontAssetKey =
  | 'bg-grassland'
  | 'bg-snowfield'
  | 'bg-riftland'
  | 'unit-alpha-squad'
  | 'unit-iron-fang'
  | 'unit-mk4-sentinel'
  | 'unit-pyro-breacher'
  | 'unit-vanguard-sniper'
  | 'unit-aegis-radar'
  | 'unit-rail-valkyrie'
  | 'unit-cryo-warden'
  | 'unit-siege-mortar'
  | 'unit-arc-plasma'
  | 'support-fx22-airstrike'
  | 'support-drop-pod'
  | 'support-ac90-loitering'
  | 'support-satellite-emp'
  | 'enemy-skitterling'
  | 'enemy-spitter'
  | 'enemy-carapace-brute'
  | 'enemy-burrower'
  | 'enemy-shield-weaver'
  | 'enemy-brood-carrier'
  | 'enemy-void-stalker'
  | 'enemy-avalanche-titan'
  | 'enemy-omega-spire';

export type SimulationAudioEvent =
  | 'shot'
  | 'explosion'
  | 'airstrike'
  | 'emp'
  | 'drop-pod'
  | 'synergy'
  | 'boss-roar'
  | 'wave-start'
  | 'wave-clear'
  | 'victory'
  | 'defeat'
  | 'repair'
  | 'unit-destroy';

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function toFiniteNonNegativeInt(val: unknown, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(0, Math.round(val));
}

export function parseSteelFrontMetadata(raw: unknown): SteelFrontScoreMetadata {
  const defaults: SteelFrontScoreMetadata = {
    wave: 1,
    kills: 0,
    mapId: 's-curve',
    isEndless: false,
    victory: false,
  };

  let parsed: unknown = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return defaults;
    try {
      parsed = JSON.parse(trimmed) as unknown;
    } catch {
      return defaults;
    }
  }

  if (!isRecord(parsed)) return defaults;

  const rawWave = toFiniteNonNegativeInt(parsed.wave, 1);
  const wave = rawWave >= 1 ? rawWave : 1;
  const kills = toFiniteNonNegativeInt(parsed.kills, 0);
  const mapId: MapId = parsed.mapId === 'y-branch' ? 'y-branch' : 's-curve';
  const isEndless = parsed.isEndless === true || wave > 10;
  const victory = parsed.victory === true;

  return {
    wave,
    kills,
    mapId,
    isEndless,
    victory,
  };
}
