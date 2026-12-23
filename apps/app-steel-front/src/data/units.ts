import type { AllyUnitId, PlacedUnit, UnitDefinition } from '../types/steelFront';

export const UNIT_DEFINITIONS: readonly UnitDefinition[] = [
  {
    id: 'alpha-squad',
    name: '알파 스쿼드',
    roleLabel: '돌격 보병',
    unlockType: 'starter',
    unlockOrder: 0,
    deployCost: 100,
    upgradeCosts: [90, 145],
    baseHp: 210,
    attackPattern: 'single',
    baseDamage: 20,
    attackRatePerSec: 1.9,
    rangeCells: 2.2,
    splashRadiusCells: 0,
    armorPierceRatio: 0.15,
    slowRatio: 0,
    burnDps: 0,
    accentHex: '#2563EB',
    summary: '낮은 배치 비용과 빠른 연사력으로 초반 스키터링 물량을 안정적으로 정리하는 기본 분대입니다.',
  },
  {
    id: 'iron-fang',
    name: '아이언 팽',
    roleLabel: '대전차 레인저',
    unlockType: 'starter',
    unlockOrder: 0,
    deployCost: 140,
    upgradeCosts: [120, 190],
    baseHp: 250,
    attackPattern: 'pierce',
    baseDamage: 52,
    attackRatePerSec: 0.95,
    rangeCells: 2.5,
    splashRadiusCells: 0,
    armorPierceRatio: 0.72,
    slowRatio: 0,
    burnDps: 0,
    accentHex: '#0D9488',
    summary: '중장갑 적의 방어력을 72% 관통하는 철갑탄 사수로, 카라페이스 브루트와 보스전에 강합니다.',
  },
  {
    id: 'mk4-sentinel',
    name: 'MK-4 센티넬',
    roleLabel: '중화기 유탄포',
    unlockType: 'starter',
    unlockOrder: 0,
    deployCost: 180,
    upgradeCosts: [155, 240],
    baseHp: 340,
    attackPattern: 'splash',
    baseDamage: 44,
    attackRatePerSec: 0.85,
    rangeCells: 2.35,
    splashRadiusCells: 1.05,
    armorPierceRatio: 0.25,
    slowRatio: 0,
    burnDps: 0,
    accentHex: '#4F46E5',
    summary: '착탄 지점 반경 1.05셀에 폭발 광역 피해를 입혀 밀집한 적 웨이브를 제압하는 자동 포탑입니다.',
  },
  {
    id: 'pyro-breacher',
    name: '파이로 브리처',
    roleLabel: '화염 방사병',
    unlockType: 'starter',
    unlockOrder: 0,
    deployCost: 160,
    upgradeCosts: [135, 215],
    baseHp: 280,
    attackPattern: 'burn',
    baseDamage: 25,
    attackRatePerSec: 1.35,
    rangeCells: 1.85,
    splashRadiusCells: 0.85,
    armorPierceRatio: 0.2,
    slowRatio: 0,
    burnDps: 22,
    accentHex: '#EA580C',
    summary: '범위 내 적에게 지속 화상 피해를 입히며, 크라이오 워든과 결합 시 열충격 추가 폭발을 일으킵니다.',
  },
  {
    id: 'vanguard-sniper',
    name: '뱅가드 스나이퍼',
    roleLabel: '장거리 저격수',
    unlockType: 'core',
    unlockOrder: 1,
    deployCost: 220,
    upgradeCosts: [185, 290],
    baseHp: 175,
    attackPattern: 'sniper',
    baseDamage: 100,
    attackRatePerSec: 0.6,
    rangeCells: 3.6,
    splashRadiusCells: 0,
    armorPierceRatio: 0.68,
    slowRatio: 0,
    burnDps: 0,
    accentHex: '#059669',
    summary: '초장거리 사거리에서 고화력 정밀 사격으로 후방 스피터와 보스의 체력을 깎아내는 저격 유닛입니다.',
  },
  {
    id: 'aegis-radar',
    name: '이지스 레이더',
    roleLabel: '전술 지휘 기지',
    unlockType: 'core',
    unlockOrder: 3,
    deployCost: 190,
    upgradeCosts: [160, 250],
    baseHp: 220,
    attackPattern: 'buff',
    baseDamage: 18,
    attackRatePerSec: 1.2,
    rangeCells: 1.8,
    splashRadiusCells: 0.7,
    armorPierceRatio: 0.3,
    slowRatio: 0,
    burnDps: 0,
    accentHex: '#0284C7',
    summary: '반경 1.8셀 내 관통형 아군에게 사거리 +12% 및 대갑 피해 +25% 버프를 부여하는 전술 레이더입니다.',
  },
  {
    id: 'cryo-warden',
    name: '크라이오 워든',
    roleLabel: '냉기 제어병',
    unlockType: 'core',
    unlockOrder: 4,
    deployCost: 200,
    upgradeCosts: [170, 265],
    baseHp: 240,
    attackPattern: 'cryo',
    baseDamage: 28,
    attackRatePerSec: 1.15,
    rangeCells: 2.25,
    splashRadiusCells: 0.9,
    armorPierceRatio: 0.2,
    slowRatio: 0.42,
    burnDps: 0,
    accentHex: '#06B6D4',
    summary: '냉기 광역 탄환으로 적 이동 속도를 42% 둔화시키고 화상 적에게 열충격 연쇄 폭발을 유발합니다.',
  },
  {
    id: 'rail-valkyrie',
    name: '레일 발키리',
    roleLabel: '전자기 레일건',
    unlockType: 'core',
    unlockOrder: 5,
    deployCost: 300,
    upgradeCosts: [250, 380],
    baseHp: 260,
    attackPattern: 'railgun',
    baseDamage: 138,
    attackRatePerSec: 0.68,
    rangeCells: 3.1,
    splashRadiusCells: 0,
    armorPierceRatio: 0.92,
    slowRatio: 0,
    burnDps: 0,
    accentHex: '#7C3AED',
    summary: '장갑을 92% 무력화하는 고에너지 레일건으로 애벌랜치 타이탄과 오메가 스파이어를 관통합니다.',
  },
  {
    id: 'siege-mortar',
    name: '시즈 박격포',
    roleLabel: '광역 곡사포',
    unlockType: 'core',
    unlockOrder: 7,
    deployCost: 320,
    upgradeCosts: [265, 410],
    baseHp: 320,
    attackPattern: 'mortar',
    baseDamage: 102,
    attackRatePerSec: 0.52,
    rangeCells: 3.4,
    splashRadiusCells: 1.45,
    armorPierceRatio: 0.35,
    slowRatio: 0,
    burnDps: 0,
    accentHex: '#D97706',
    summary: '전장 대부분을 커버하는 사거리와 반경 1.45셀 초대형 포격으로 적 무리를 한 번에 초토화합니다.',
  },
  {
    id: 'arc-plasma',
    name: '아크 플라즈마',
    roleLabel: '실드 파쇄 타워',
    unlockType: 'core',
    unlockOrder: 8,
    deployCost: 350,
    upgradeCosts: [290, 450],
    baseHp: 290,
    attackPattern: 'plasma',
    baseDamage: 66,
    attackRatePerSec: 1.3,
    rangeCells: 2.55,
    splashRadiusCells: 1.15,
    armorPierceRatio: 0.55,
    slowRatio: 0.15,
    burnDps: 0,
    accentHex: '#EC4899',
    summary: '실드에 2.2배 추가 피해를 가하고 전격 광역 방전을 일으키는 최상위 플라즈마 타워입니다.',
  },
];

export const UNIT_MAP: Record<AllyUnitId, UnitDefinition> = {
  'alpha-squad': UNIT_DEFINITIONS[0],
  'iron-fang': UNIT_DEFINITIONS[1],
  'mk4-sentinel': UNIT_DEFINITIONS[2],
  'pyro-breacher': UNIT_DEFINITIONS[3],
  'vanguard-sniper': UNIT_DEFINITIONS[4],
  'aegis-radar': UNIT_DEFINITIONS[5],
  'cryo-warden': UNIT_DEFINITIONS[6],
  'rail-valkyrie': UNIT_DEFINITIONS[7],
  'siege-mortar': UNIT_DEFINITIONS[8],
  'arc-plasma': UNIT_DEFINITIONS[9],
};

export const STARTER_UNIT_IDS: readonly AllyUnitId[] = [
  'alpha-squad',
  'iron-fang',
  'mk4-sentinel',
  'pyro-breacher',
];

export function getUnitUpgradeCost(unitId: AllyUnitId, currentLevel: 1 | 2 | 3): number | null {
  if (currentLevel >= 3) return null;
  const def = UNIT_MAP[unitId];
  return currentLevel === 1 ? def.upgradeCosts[0] : def.upgradeCosts[1];
}

export function getUnitTotalInvested(unitId: AllyUnitId, level: 1 | 2 | 3): number {
  const def = UNIT_MAP[unitId];
  if (level === 1) return def.deployCost;
  if (level === 2) return def.deployCost + def.upgradeCosts[0];
  return def.deployCost + def.upgradeCosts[0] + def.upgradeCosts[1];
}

export function getUnitMaxHp(unitId: AllyUnitId, level: 1 | 2 | 3): number {
  const baseHp = UNIT_MAP[unitId].baseHp;
  if (level === 1) return baseHp;
  if (level === 2) return Math.round(baseHp * 1.35);
  return Math.round(baseHp * 1.75);
}

export function getUnitRepairCost(
  unit: Pick<PlacedUnit, 'unitId' | 'hp' | 'maxHp' | 'isTemporaryDropPod'>
): number {
  if (unit.isTemporaryDropPod || !Number.isFinite(unit.hp) || !Number.isFinite(unit.maxHp)) {
    return 0;
  }
  if (unit.hp >= unit.maxHp) return 0;
  const missingRatio = Math.min(1, Math.max(0, (unit.maxHp - unit.hp) / Math.max(1, unit.maxHp)));
  return Math.max(10, Math.round(UNIT_MAP[unit.unitId].deployCost * 0.45 * missingRatio));
}

export function getUnitSellRefund(unitId: AllyUnitId, level: 1 | 2 | 3): number {
  return Math.round(getUnitTotalInvested(unitId, level) * 0.7);
}

export interface EffectiveUnitStats {
  readonly damage: number;
  readonly attackRatePerSec: number;
  readonly rangeCells: number;
  readonly armorPierceRatio: number;
  readonly burnDps: number;
}

export function getUnitEffectiveStats(
  unitId: AllyUnitId,
  level: 1 | 2 | 3,
  armyFirepowerLv: number
): EffectiveUnitStats {
  const def = UNIT_MAP[unitId];
  const levelDamageMult = level === 1 ? 1 : level === 2 ? 1.48 : 2.15;
  const levelRateMult = level === 1 ? 1 : level === 2 ? 1.12 : 1.25;
  const levelRangeBonus = level === 1 ? 0 : level === 2 ? 0.15 : 0.35;
  const outpostMult = 1 + Math.max(0, Math.min(10, armyFirepowerLv)) * 0.05;

  return {
    damage: Math.round(def.baseDamage * levelDamageMult * outpostMult),
    attackRatePerSec: Number((def.attackRatePerSec * levelRateMult).toFixed(2)),
    rangeCells: Number((def.rangeCells + levelRangeBonus).toFixed(2)),
    armorPierceRatio: Math.min(1, def.armorPierceRatio + (level === 3 ? 0.08 : 0)),
    burnDps: Math.round(def.burnDps * levelDamageMult * outpostMult),
  };
}
