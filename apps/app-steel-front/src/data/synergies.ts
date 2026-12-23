import type {
  AllyUnitId,
  PlacedUnit,
  SynergyDefinition,
  SynergyId,
  SynergyLink,
} from '../types/steelFront';

export const SYNERGY_DEFINITIONS: readonly SynergyDefinition[] = [
  {
    id: 'concentrated-fire',
    name: '화력 집중 링크',
    shortLabel: '화력 집중',
    accentHex: '#4F46E5',
    conditionText: '직교 인접 4방향에 아군 유닛 1기 이상 배치',
    effectText: '연결된 유닛의 공격 속도 +15%',
  },
  {
    id: 'thermal-shock',
    name: '빙결-화염 열충격 링크',
    shortLabel: '열충격',
    accentHex: '#F97316',
    conditionText: '파이로 브리처 + 크라이오 워든 인접 또는 화상·빙결 교차 적중',
    effectText: '반경 1.2셀 열충격 추가 폭발(+35% 피해) 및 방어력 -20%',
  },
  {
    id: 'tactical-armor-pierce',
    name: '전술 지휘·대갑 링크',
    shortLabel: '지휘·대갑',
    accentHex: '#0284C7',
    conditionText: '이지스 레이더 반경 1.8셀 내 아이언 팽·뱅가드 스나이퍼·레일 발키리 배치',
    effectText: '사거리 +12% 및 장갑 관통 피해 +25%',
  },
];

export const SYNERGY_MAP: Record<SynergyId, SynergyDefinition> = {
  'concentrated-fire': SYNERGY_DEFINITIONS[0],
  'thermal-shock': SYNERGY_DEFINITIONS[1],
  'tactical-armor-pierce': SYNERGY_DEFINITIONS[2],
};

const TACTICAL_PIERCE_RECEIVERS: ReadonlySet<AllyUnitId> = new Set<AllyUnitId>([
  'iron-fang',
  'vanguard-sniper',
  'rail-valkyrie',
]);

export interface SynergyEvaluationResult {
  readonly activeByUnitId: Record<string, readonly SynergyId[]>;
  readonly links: readonly SynergyLink[];
}

export function computeActiveSynergies(units: readonly PlacedUnit[]): SynergyEvaluationResult {
  const activeSets = new Map<string, Set<SynergyId>>();
  for (const unit of units) {
    activeSets.set(unit.instanceId, new Set<SynergyId>());
  }

  const links: SynergyLink[] = [];
  const seenPairs = new Set<string>();

  const pushLink = (synergyId: SynergyId, a: PlacedUnit, b: PlacedUnit) => {
    const ordered =
      a.instanceId < b.instanceId
        ? `${a.instanceId}:${b.instanceId}`
        : `${b.instanceId}:${a.instanceId}`;
    const key = `${synergyId}:${ordered}`;
    if (seenPairs.has(key)) return;
    seenPairs.add(key);

    activeSets.get(a.instanceId)?.add(synergyId);
    activeSets.get(b.instanceId)?.add(synergyId);

    links.push({
      synergyId,
      fromUnitInstanceId: a.instanceId,
      toUnitInstanceId: b.instanceId,
      fromCol: a.col,
      fromRow: a.row,
      toCol: b.col,
      toRow: b.row,
      colorHex: SYNERGY_MAP[synergyId].accentHex,
    });
  };

  for (let i = 0; i < units.length; i += 1) {
    const a = units[i];
    for (let j = i + 1; j < units.length; j += 1) {
      const b = units[j];
      const manhattan = Math.abs(a.col - b.col) + Math.abs(a.row - b.row);
      const euclidean = Math.hypot(a.col - b.col, a.row - b.row);

      // 1. 화력 집중 링크: 직교 인접 4방향 (맨해튼 거리 1)
      if (manhattan === 1) {
        pushLink('concentrated-fire', a, b);
      }

      // 2. 열충격 링크: 파이로 브리처 + 크라이오 워든 인접 (거리 <= 1.6셀)
      if (
        euclidean <= 1.6 &&
        ((a.unitId === 'pyro-breacher' && b.unitId === 'cryo-warden') ||
          (a.unitId === 'cryo-warden' && b.unitId === 'pyro-breacher'))
      ) {
        pushLink('thermal-shock', a, b);
      }

      // 3. 전술 지휘·대갑 링크: 이지스 레이더 반경 1.8셀 내 관통형 화력기
      if (euclidean <= 1.85) {
        if (a.unitId === 'aegis-radar' && TACTICAL_PIERCE_RECEIVERS.has(b.unitId)) {
          pushLink('tactical-armor-pierce', a, b);
        } else if (b.unitId === 'aegis-radar' && TACTICAL_PIERCE_RECEIVERS.has(a.unitId)) {
          pushLink('tactical-armor-pierce', b, a);
        }
      }
    }
  }

  const activeByUnitId: Record<string, readonly SynergyId[]> = {};
  for (const [id, set] of activeSets.entries()) {
    activeByUnitId[id] = Array.from(set);
  }

  return { activeByUnitId, links };
}
