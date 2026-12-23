import type {
  SupportDefinition,
  SupportSkillId,
  UnlockQueueItem,
} from '../types/steelFront';
import { UNIT_MAP } from './units';

export const SUPPORT_DEFINITIONS: readonly SupportDefinition[] = [
  {
    id: 'fx22-airstrike',
    name: 'FX-22 공습',
    unlockType: 'starter',
    unlockOrder: 0,
    targetMode: 'line',
    energyCost: 35,
    cooldownSec: 12,
    durationSec: 0,
    tickIntervalSec: 0,
    damage: 145,
    stunDurationSec: 0.9,
    radiusCells: 1.25,
    accentHex: '#EF4444',
    summary: '지정한 직선·대각선 궤적을 따라 FX-22 전투기가 편대 폭격을 감행해 광역 피해와 경직을 줍니다.',
  },
  {
    id: 'drop-pod',
    name: '드롭 포드',
    unlockType: 'starter',
    unlockOrder: 0,
    targetMode: 'point',
    energyCost: 40,
    cooldownSec: 16,
    durationSec: 18,
    tickIntervalSec: 0,
    damage: 85,
    stunDurationSec: 1.1,
    radiusCells: 1.4,
    accentHex: '#2563EB',
    summary: '지점 반경 2셀 내 빈 배치 타일에 18초간 활약하는 임시 정예 강습병 최대 2기를 투하합니다.',
  },
  {
    id: 'ac90-loitering',
    name: 'AC-90 선회 화력',
    unlockType: 'core',
    unlockOrder: 2,
    targetMode: 'point',
    energyCost: 45,
    cooldownSec: 18,
    durationSec: 6,
    tickIntervalSec: 0.5,
    damage: 34,
    stunDurationSec: 0,
    radiusCells: 1.65,
    accentHex: '#F59E0B',
    summary: '6초 동안 지정 구역 상공을 선회하며 0.5초마다 기관포·유탄 융단 포격을 퍼붓습니다.',
  },
  {
    id: 'satellite-emp',
    name: '위성 EMP',
    unlockType: 'core',
    unlockOrder: 6,
    targetMode: 'global',
    energyCost: 55,
    cooldownSec: 24,
    durationSec: 0,
    tickIntervalSec: 0,
    damage: 90,
    stunDurationSec: 3.5,
    radiusCells: 10,
    accentHex: '#6366F1',
    summary: '전장 전체 적군의 에너지 실드를 즉시 파쇄하고 3.5초간 모든 이동·능력을 정지시킵니다.',
  },
];

export const SUPPORT_MAP: Record<SupportSkillId, SupportDefinition> = {
  'fx22-airstrike': SUPPORT_DEFINITIONS[0],
  'drop-pod': SUPPORT_DEFINITIONS[1],
  'ac90-loitering': SUPPORT_DEFINITIONS[2],
  'satellite-emp': SUPPORT_DEFINITIONS[3],
};

export const STARTER_SUPPORT_IDS: readonly SupportSkillId[] = ['fx22-airstrike', 'drop-pod'];

/**
 * 보상 코어 13개 순차 해금 큐 (W1~W10 1회 완주 시 총 15코어 수급 → 13코어로 전원 해금 + 2코어 여유)
 */
export const UNLOCK_QUEUE: readonly UnlockQueueItem[] = [
  {
    kind: 'unit',
    id: 'vanguard-sniper',
    unlockOrder: 1,
    coreCost: 1,
    name: UNIT_MAP['vanguard-sniper'].name,
  },
  {
    kind: 'support',
    id: 'ac90-loitering',
    unlockOrder: 2,
    coreCost: 1,
    name: SUPPORT_MAP['ac90-loitering'].name,
  },
  {
    kind: 'unit',
    id: 'aegis-radar',
    unlockOrder: 3,
    coreCost: 1,
    name: UNIT_MAP['aegis-radar'].name,
  },
  {
    kind: 'unit',
    id: 'cryo-warden',
    unlockOrder: 4,
    coreCost: 1,
    name: UNIT_MAP['cryo-warden'].name,
  },
  {
    kind: 'unit',
    id: 'rail-valkyrie',
    unlockOrder: 5,
    coreCost: 2,
    name: UNIT_MAP['rail-valkyrie'].name,
  },
  {
    kind: 'support',
    id: 'satellite-emp',
    unlockOrder: 6,
    coreCost: 2,
    name: SUPPORT_MAP['satellite-emp'].name,
  },
  {
    kind: 'unit',
    id: 'siege-mortar',
    unlockOrder: 7,
    coreCost: 2,
    name: UNIT_MAP['siege-mortar'].name,
  },
  {
    kind: 'unit',
    id: 'arc-plasma',
    unlockOrder: 8,
    coreCost: 3,
    name: UNIT_MAP['arc-plasma'].name,
  },
];

export const TOTAL_UNLOCK_CORE_COST = UNLOCK_QUEUE.reduce((acc, item) => acc + item.coreCost, 0);
