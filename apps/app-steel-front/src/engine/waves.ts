import { getBiomeForWave } from '../data/maps';
import type { EnemyId, MapId, WaveSpawnEntry, WaveSpec } from '../types/steelFront';

function buildGroup(
  enemyId: EnemyId,
  count: number,
  intervalSec: number,
  hpMultiplier: number,
  speedMultiplier: number,
  mapId: MapId,
  startPathOffset = 0,
  initialDelaySec = 0
): WaveSpawnEntry[] {
  const entries: WaveSpawnEntry[] = [];
  const pathCount = mapId === 'y-branch' ? 2 : 1;
  for (let i = 0; i < count; i += 1) {
    entries.push({
      enemyId,
      pathIndex: (i + startPathOffset) % pathCount,
      delayAfterPrevSec: i === 0 ? initialDelaySec : intervalSec,
      hpMultiplier,
      speedMultiplier,
    });
  }
  return entries;
}

export function getWaveCoreReward(wave: number): number {
  if (wave <= 0) return 0;
  if (wave <= 4) return 1;
  if (wave === 5) return 2;
  if (wave <= 7) return 1;
  if (wave === 8 || wave === 9) return 2;
  if (wave === 10) return 3;
  return 1; // W11+ 무한 모드: 매 웨이브 +1 코어
}

const WAVE_CLEAR_FUNDS_BONUSES: readonly number[] = [
  70,
  85,
  100,
  115,
  135,
  150,
  165,
  185,
  205,
  220,
];

export function getWaveClearFundsBonus(wave: number): number {
  if (!Number.isFinite(wave) || wave <= 0) return 0;
  const normalizedWave = Math.floor(wave);
  if (normalizedWave <= WAVE_CLEAR_FUNDS_BONUSES.length) {
    return WAVE_CLEAR_FUNDS_BONUSES[normalizedWave - 1];
  }
  return 220;
}

export function getWaveSpec(wave: number, mapId: MapId): WaveSpec {
  const biome = getBiomeForWave(wave);
  const coreReward = getWaveCoreReward(wave);
  const clearFundsBonus = getWaveClearFundsBonus(wave);

  switch (wave) {
    case 1:
      return {
        wave: 1,
        biome,
        title: '정찰 무리 침공',
        isBossWave: false,
        coreReward,
        clearFundsBonus,
        entries: [
          ...buildGroup('skitterling', 8, 1.1, 1.0, 1.0, mapId, 0, 0.3),
        ],
      };

    case 2:
      return {
        wave: 2,
        biome,
        title: '산성 포자 전선',
        isBossWave: false,
        coreReward,
        clearFundsBonus,
        entries: [
          ...buildGroup('skitterling', 7, 0.95, 1.08, 1.0, mapId, 0, 0.3),
          ...buildGroup('spitter', 4, 1.45, 1.05, 1.0, mapId, 1, 1.2),
        ],
      };

    case 3:
      return {
        wave: 3,
        biome,
        title: '중장갑 돌격대',
        isBossWave: false,
        coreReward,
        clearFundsBonus,
        entries: [
          ...buildGroup('skitterling', 8, 0.85, 1.15, 1.02, mapId, 0, 0.3),
          ...buildGroup('carapace-brute', 3, 2.1, 1.05, 1.0, mapId, 0, 1.4),
          ...buildGroup('spitter', 4, 1.3, 1.15, 1.0, mapId, 1, 1.0),
        ],
      };

    case 4:
      return {
        wave: 4,
        biome,
        title: '지중 잠복 침투',
        isBossWave: false,
        coreReward,
        clearFundsBonus,
        entries: [
          ...buildGroup('burrower', 4, 1.65, 1.1, 1.02, mapId, 0, 0.4),
          ...buildGroup('skitterling', 9, 0.78, 1.25, 1.04, mapId, 1, 0.8),
          ...buildGroup('carapace-brute', 3, 1.9, 1.15, 1.0, mapId, 0, 1.1),
        ],
      };

    case 5:
      return {
        wave: 5,
        biome,
        title: '설원 거신: 애벌랜치 타이탄',
        isBossWave: true,
        coreReward,
        clearFundsBonus,
        entries: [
          ...buildGroup('skitterling', 8, 0.75, 1.3, 1.05, mapId, 0, 0.3),
          ...buildGroup('spitter', 4, 1.25, 1.25, 1.02, mapId, 1, 1.0),
          ...buildGroup('avalanche-titan', 1, 1.0, 1.0, 1.0, mapId, 0, 2.0),
          ...buildGroup('carapace-brute', 3, 1.8, 1.2, 1.0, mapId, 1, 1.8),
        ],
      };

    case 6:
      return {
        wave: 6,
        biome,
        title: '보호막과 분열 군집',
        isBossWave: false,
        coreReward,
        clearFundsBonus,
        entries: [
          ...buildGroup('shield-weaver', 3, 1.8, 1.1, 1.0, mapId, 0, 0.4),
          ...buildGroup('brood-carrier', 3, 2.1, 1.05, 1.0, mapId, 1, 1.2),
          ...buildGroup('burrower', 5, 1.35, 1.22, 1.04, mapId, 0, 1.0),
        ],
      };

    case 7:
      return {
        wave: 7,
        biome,
        title: '빙설 총공세',
        isBossWave: false,
        coreReward,
        clearFundsBonus,
        entries: [
          ...buildGroup('carapace-brute', 5, 1.5, 1.32, 1.03, mapId, 0, 0.4),
          ...buildGroup('shield-weaver', 4, 1.5, 1.25, 1.03, mapId, 1, 0.9),
          ...buildGroup('brood-carrier', 4, 1.85, 1.22, 1.02, mapId, 0, 1.1),
          ...buildGroup('spitter', 6, 1.05, 1.35, 1.05, mapId, 1, 0.8),
        ],
      };

    case 8:
      return {
        wave: 8,
        biome,
        title: '균열 타이탄 강림',
        isBossWave: true,
        coreReward,
        clearFundsBonus,
        entries: [
          ...buildGroup('burrower', 6, 1.15, 1.4, 1.06, mapId, 0, 0.3),
          ...buildGroup('shield-weaver', 4, 1.45, 1.35, 1.04, mapId, 1, 1.0),
          ...buildGroup('avalanche-titan', 1, 1.0, 1.45, 1.06, mapId, 0, 1.8),
          ...buildGroup('brood-carrier', 4, 1.65, 1.38, 1.04, mapId, 1, 1.6),
        ],
      };

    case 9:
      return {
        wave: 9,
        biome,
        title: '공허 추적자 기습',
        isBossWave: false,
        coreReward,
        clearFundsBonus,
        entries: [
          ...buildGroup('void-stalker', 6, 1.15, 1.25, 1.04, mapId, 0, 0.4),
          ...buildGroup('shield-weaver', 4, 1.4, 1.48, 1.05, mapId, 1, 0.9),
          ...buildGroup('brood-carrier', 5, 1.5, 1.45, 1.05, mapId, 0, 1.0),
          ...buildGroup('carapace-brute', 5, 1.35, 1.52, 1.05, mapId, 1, 1.1),
        ],
      };

    case 10:
      return {
        wave: 10,
        biome,
        title: '최종 결전: 오메가 스파이어',
        isBossWave: true,
        coreReward,
        clearFundsBonus,
        entries: [
          ...buildGroup('void-stalker', 5, 1.1, 1.35, 1.06, mapId, 0, 0.3),
          ...buildGroup('shield-weaver', 4, 1.35, 1.55, 1.05, mapId, 1, 0.9),
          ...buildGroup('omega-spire', 1, 1.0, 1.0, 1.0, mapId, 0, 2.2),
          ...buildGroup('brood-carrier', 4, 1.55, 1.55, 1.05, mapId, 1, 2.0),
        ],
      };

    default: {
      const endlessStep = Math.max(1, wave - 10);
      const hpMult = Number((1.75 * Math.pow(1.22, endlessStep - 1)).toFixed(2));
      const speedMult = Number(Math.min(1.55, 1.08 + endlessStep * 0.03).toFixed(2));
      const isTitanWave = wave % 3 === 0;
      const isOmegaWave = wave % 5 === 0;
      const entries: WaveSpawnEntry[] = [
        ...buildGroup('void-stalker', 5 + Math.min(6, endlessStep), 0.9, hpMult, speedMult, mapId, 0, 0.3),
        ...buildGroup('shield-weaver', 4 + Math.min(4, Math.floor(endlessStep / 2)), 1.2, hpMult, speedMult, mapId, 1, 0.8),
        ...buildGroup('brood-carrier', 4 + Math.min(4, Math.floor(endlessStep / 2)), 1.3, hpMult, speedMult, mapId, 0, 0.9),
        ...buildGroup('burrower', 4 + Math.min(5, endlessStep), 1.0, hpMult, speedMult, mapId, 1, 0.8),
      ];
      if (isTitanWave) {
        entries.push(...buildGroup('avalanche-titan', 1, 1.0, hpMult * 1.15, speedMult, mapId, 0, 1.6));
      }
      if (isOmegaWave) {
        entries.push(...buildGroup('omega-spire', 1, 1.0, hpMult * 0.9, speedMult, mapId, 1, 2.0));
      }

      return {
        wave,
        biome,
        title: `무한 방어 웨이브 ${wave}`,
        isBossWave: isTitanWave || isOmegaWave,
        coreReward,
        clearFundsBonus,
        entries,
      };
    }
  }
}
