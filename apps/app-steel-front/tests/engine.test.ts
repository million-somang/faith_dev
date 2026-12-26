import test from 'node:test';
import assert from 'node:assert/strict';

import {
  GRID_COLS,
  GRID_ROWS,
  parseSteelFrontMetadata,
  type ActiveEnemy,
  type OutpostUpgrades,
  type SteelFrontGameState,
} from '../src/types/steelFront';
import {
  MAPS,
  getBiomeForWave,
  getMapDefinition,
  isDeployableTile,
} from '../src/data/maps';
import {
  STARTER_UNIT_IDS,
  UNIT_DEFINITIONS,
  UNIT_MAP,
  getUnitEffectiveStats,
  getUnitMaxHp,
  getUnitRepairCost,
  getUnitSellRefund,
  getUnitUpgradeCost,
} from '../src/data/units';
import {
  STARTER_SUPPORT_IDS,
  SUPPORT_DEFINITIONS,
  TOTAL_UNLOCK_CORE_COST,
  UNLOCK_QUEUE,
} from '../src/data/supports';
import { ENEMY_DEFINITIONS, ENEMY_MAP } from '../src/data/enemies';
import { SYNERGY_DEFINITIONS } from '../src/data/synergies';
import { getWaveClearFundsBonus, getWaveCoreReward, getWaveSpec } from '../src/engine/waves';
import {
  continueEndlessMode,
  createInitialGameState,
  formatWaveBannerText,
  placeUnit,
  repairUnit,
  sellUnit,
  startNextWave,
  stepSimulation,
  triggerEmergencyRecovery,
  triggerSupportSkill,
  upgradeUnit,
} from '../src/engine/simulator';
import {
  escapeHtml,
  sanitizeHref,
  sanitizeIntegerScore,
  sanitizeText,
} from '../src/utils/security';
import {
  ALL_STEEL_FRONT_ASSET_KEYS,
  getAssetLoadStatus,
  resetAssetCacheForTest,
} from '../src/utils/steelFrontAssets';
import { resolveMiniAppLocale } from '../src/i18n';

const DEFAULT_OUTPOST: OutpostUpgrades = {
  wallDurabilityLv: 0,
  startingFundsLv: 0,
  armyFirepowerLv: 0,
};

function makeEnemyOnMap(
  mapId: 's-curve' | 'y-branch',
  enemyId: keyof typeof ENEMY_MAP,
  overrides: Partial<ActiveEnemy> = {}
): ActiveEnemy {
  const def = ENEMY_MAP[enemyId];
  const mapDef = getMapDefinition(mapId);
  const path = mapDef.paths[0];
  const prog = overrides.pathProgress ?? 3;
  const idx = Math.min(path.length - 1, Math.floor(prog));
  const pt = path[idx];
  return {
    instanceId: overrides.instanceId ?? `enemy-test-${enemyId}`,
    enemyId,
    pathIndex: 0,
    pathProgress: prog,
    x: overrides.x ?? pt.col + 0.5,
    y: overrides.y ?? pt.row + 0.5,
    hp: overrides.hp ?? def.baseHp,
    maxHp: overrides.maxHp ?? def.baseHp,
    shield: overrides.shield ?? def.baseShield,
    maxShield: overrides.maxShield ?? def.baseShield,
    armor: overrides.armor ?? def.baseArmor,
    speedCellsPerSec: overrides.speedCellsPerSec ?? def.speedCellsPerSec,
    slowUntilSec: 0,
    burnUntilSec: 0,
    burnDps: 0,
    stunUntilSec: 0,
    armorBreakUntilSec: 0,
    abilityTimerSec: 1.0,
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
    lastAttackAtSec: 0,
    ...overrides,
  };
}

function advanceSim(
  initial: SteelFrontGameState,
  totalSec: number,
  stepSec = 0.05,
  outpost: OutpostUpgrades = DEFAULT_OUTPOST,
  eventsOut?: string[]
): SteelFrontGameState {
  let state = initial;
  const steps = Math.round(totalSec / stepSec);
  for (let i = 0; i < steps; i += 1) {
    state = stepSimulation(state, stepSec, outpost, (ev) => {
      eventsOut?.push(ev);
    });
  }
  return state;
}

// ---------------------------------------------------------------------------
// 1. Maps & Biomes
// ---------------------------------------------------------------------------
test('Maps & Biomes: 6x8 s-curve and y-branch grids, tile kinds, and wave biome transitions', () => {
  assert.equal(GRID_COLS, 6);
  assert.equal(GRID_ROWS, 8);

  for (const mapId of ['s-curve', 'y-branch'] as const) {
    const map = MAPS[mapId];
    assert.equal(map.tiles.length, 8, `${mapId} must have 8 rows`);
    for (const row of map.tiles) {
      assert.equal(row.length, 6, `${mapId} each row must have 6 columns`);
    }
    assert.equal(
      map.deployTileCount,
      mapId === 's-curve' ? 11 : 12,
      `${mapId} must have exact strategic deploy tile count`
    );
    assert.equal(map.tiles[map.wallPoint.row][map.wallPoint.col], 'wall');
    assert.equal(isDeployableTile(mapId, map.wallPoint.col, map.wallPoint.row), false);

    // Blocked tiles must not be deployable
    let blockedCount = 0;
    for (let r = 0; r < GRID_ROWS - 1; r += 1) {
      for (let c = 0; c < GRID_COLS; c += 1) {
        if (map.tiles[r][c] === 'blocked') {
          blockedCount += 1;
          assert.equal(isDeployableTile(mapId, c, r), false);
        }
      }
    }
    assert.ok(blockedCount > 0, `${mapId} must have blocked non-deployable terrain tiles`);

    for (const sp of map.spawnPoints) {
      assert.equal(map.tiles[sp.row][sp.col], 'spawn');
      assert.equal(isDeployableTile(mapId, sp.col, sp.row), false);
    }

    // Road tiles must not be deployable
    for (const path of map.paths) {
      for (const pt of path) {
        if (pt.row < GRID_ROWS - 1 && !map.spawnPoints.some((s) => s.col === pt.col && s.row === pt.row)) {
          assert.equal(map.tiles[pt.row][pt.col], 'road');
          assert.equal(isDeployableTile(mapId, pt.col, pt.row), false);
        }
      }
    }

    // Out-of-bounds checks
    assert.equal(isDeployableTile(mapId, -1, 0), false);
    assert.equal(isDeployableTile(mapId, 6, 0), false);
    assert.equal(isDeployableTile(mapId, 0, -1), false);
    assert.equal(isDeployableTile(mapId, 0, 8), false);
  }

  // S-curve has 1 spawn; Y-branch has 2 spawns
  assert.equal(MAPS['s-curve'].spawnPoints.length, 1);
  assert.equal(MAPS['y-branch'].spawnPoints.length, 2);

  // Biome transitions: W1-4 grassland, W5-7 snowfield, W8+ riftland
  for (let w = 1; w <= 4; w += 1) assert.equal(getBiomeForWave(w), 'grassland');
  for (let w = 5; w <= 7; w += 1) assert.equal(getBiomeForWave(w), 'snowfield');
  for (let w = 8; w <= 15; w += 1) assert.equal(getBiomeForWave(w), 'riftland');
});

// ---------------------------------------------------------------------------
// 2. Catalog Completeness & Core Economy
// ---------------------------------------------------------------------------
test('Catalog & Economy: 10 units, 4 supports, 9 enemies, 3 synergies, 13-Core unlock queue vs 15-Core W1-10 rewards', () => {
  assert.equal(UNIT_DEFINITIONS.length, 10);
  assert.equal(STARTER_UNIT_IDS.length, 4);
  const starterUnits = UNIT_DEFINITIONS.filter((u) => u.unlockType === 'starter');
  const unlockableUnits = UNIT_DEFINITIONS.filter((u) => u.unlockType === 'core');
  assert.equal(starterUnits.length, 4);
  assert.equal(unlockableUnits.length, 6);

  assert.equal(SUPPORT_DEFINITIONS.length, 4);
  assert.equal(STARTER_SUPPORT_IDS.length, 2);
  assert.equal(SUPPORT_DEFINITIONS.filter((s) => s.unlockType === 'starter').length, 2);
  assert.equal(SUPPORT_DEFINITIONS.filter((s) => s.unlockType === 'core').length, 2);

  assert.equal(ENEMY_DEFINITIONS.length, 9);
  assert.equal(ENEMY_MAP['avalanche-titan'].tier, 'miniboss');
  assert.equal(ENEMY_MAP['omega-spire'].tier, 'boss');

  assert.equal(SYNERGY_DEFINITIONS.length, 3);
  assert.deepEqual(
    SYNERGY_DEFINITIONS.map((s) => s.id),
    ['concentrated-fire', 'thermal-shock', 'tactical-armor-pierce']
  );

  // Sequential unlock queue 1..8 totaling 13 Cores
  assert.equal(UNLOCK_QUEUE.length, 8);
  assert.deepEqual(
    UNLOCK_QUEUE.map((q) => q.unlockOrder),
    [1, 2, 3, 4, 5, 6, 7, 8]
  );
  assert.equal(TOTAL_UNLOCK_CORE_COST, 13);

  // W1-W10 rewards total 15 Cores; W11+ awards +1 Core per wave
  let regularRunCores = 0;
  for (let w = 1; w <= 10; w += 1) {
    regularRunCores += getWaveCoreReward(w);
  }
  assert.equal(regularRunCores, 15);
  assert.equal(getWaveCoreReward(5), 2);
  assert.equal(getWaveCoreReward(8), 2);
  assert.equal(getWaveCoreReward(10), 3);
  assert.equal(getWaveCoreReward(11), 1);
  assert.equal(getWaveCoreReward(20), 1);
});

// ---------------------------------------------------------------------------
// 3. Combat, Upgrades, Sell Refund & Synergies
// ---------------------------------------------------------------------------
test('Unit placement, Lv.1->Lv.5 upgrades, HP scaling, 70% sell refund, and Outpost scaling', () => {
  const outpost: OutpostUpgrades = {
    wallDurabilityLv: 3, // +30% -> 130
    startingFundsLv: 2,  // 150 + 40 -> 190
    armyFirepowerLv: 4,  // +20% damage
  };
  let state = createInitialGameState('s-curve', outpost);
  assert.equal(state.maxWallHp, 130);
  assert.equal(state.wallHp, 130);
  assert.equal(state.funds, 190);

  // Reject placement on road/spawn/wall/blocked
  assert.equal(placeUnit(state, 'alpha-squad', 1, 0).ok, false); // spawn
  assert.equal(placeUnit(state, 'alpha-squad', 1, 1).ok, false); // road
  assert.equal(placeUnit(state, 'alpha-squad', 4, 7).ok, false); // wall
  assert.equal(placeUnit(state, 'alpha-squad', 0, 0).ok, false); // blocked

  // Place on deploy tile (0, 1)
  const placeRes = placeUnit(state, 'alpha-squad', 0, 1);
  assert.equal(placeRes.ok, true);
  state = placeRes.state;
  assert.equal(state.funds, 190 - UNIT_MAP['alpha-squad'].deployCost);
  assert.equal(state.units.length, 1);
  const unitId = state.units[0].instanceId;
  assert.equal(state.units[0].hp, getUnitMaxHp('alpha-squad', 1));
  assert.equal(state.units[0].maxHp, getUnitMaxHp('alpha-squad', 1));
  assert.equal(state.units[0].hitFlashUntilSec, 0);
  assert.equal(state.units[0].recoilUntilSec, 0);

  // Reject duplicate placement on occupied tile
  assert.equal(placeUnit(state, 'alpha-squad', 0, 1).ok, false);

  // Upgrade Lv.1 -> Lv.2 -> Lv.3 -> Lv.4 -> Lv.5 (give enough funds first)
  state = { ...state, funds: 2000 };
  const statsList = ([1, 2, 3, 4, 5] as const).map((lv) =>
    getUnitEffectiveStats('alpha-squad', lv, outpost.armyFirepowerLv)
  );
  for (let i = 0; i < 4; i += 1) {
    assert.ok(statsList[i + 1].damage > statsList[i].damage, `Lv.${i + 2} damage must exceed Lv.${i + 1}`);
    assert.ok(statsList[i + 1].attackRatePerSec > statsList[i].attackRatePerSec, `Lv.${i + 2} AS must exceed Lv.${i + 1}`);
    assert.ok(statsList[i + 1].rangeCells > statsList[i].rangeCells, `Lv.${i + 2} range must exceed Lv.${i + 1}`);
    assert.ok(
      getUnitMaxHp('alpha-squad', (i + 2) as 1 | 2 | 3 | 4 | 5) >
        getUnitMaxHp('alpha-squad', (i + 1) as 1 | 2 | 3 | 4 | 5),
      `Lv.${i + 2} maxHp must exceed Lv.${i + 1}`
    );
  }

  let spent = 0;
  for (const currentLv of [1, 2, 3, 4] as const) {
    const cost = getUnitUpgradeCost('alpha-squad', currentLv)!;
    assert.ok(cost > 0);
    const res = upgradeUnit(state, unitId);
    assert.equal(res.ok, true);
    state = res.state;
    spent += cost;
    assert.equal(state.units[0].level, currentLv + 1);
    assert.equal(state.funds, 2000 - spent);
    assert.equal(state.units[0].maxHp, getUnitMaxHp('alpha-squad', (currentLv + 1) as 1 | 2 | 3 | 4 | 5));
  }

  // Reject Lv.5 -> Lv.6
  assert.equal(getUnitUpgradeCost('alpha-squad', 5), null);
  assert.equal(upgradeUnit(state, unitId).ok, false);

  // Sell Lv.5 unit -> 70% refund across all 4 upgradeCosts
  const expectedRefund = getUnitSellRefund('alpha-squad', 5);
  assert.equal(
    expectedRefund,
    Math.round(
      (UNIT_MAP['alpha-squad'].deployCost +
        UNIT_MAP['alpha-squad'].upgradeCosts.reduce((a, b) => a + b, 0)) *
        0.7
    )
  );
  const preSellFunds = state.funds;
  const sellRes = sellUnit(state, unitId);
  assert.equal(sellRes.ok, true);
  state = sellRes.state;
  assert.equal(state.units.length, 0);
  assert.equal(state.funds, preSellFunds + expectedRefund);
});

test('Synergies: concentrated-fire (+15% AS), thermal-shock (explosion + armor break), and tactical-armor-pierce (+12% range, +25% dmg)', () => {
  // 1) Concentrated Fire: orthogonal adjacent units get +15% attack speed
  let cfState = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  cfState = { ...cfState, funds: 1000, status: 'playing', waveActive: true };
  // (0,1) and (0,2) are both deploy tiles on s-curve and orthogonally adjacent
  cfState = placeUnit(cfState, 'alpha-squad', 0, 1).state;
  assert.deepEqual(cfState.units[0].activeSynergies, []);
  cfState = placeUnit(cfState, 'alpha-squad', 0, 2).state;
  assert.ok(cfState.units[0].activeSynergies.includes('concentrated-fire'));
  assert.ok(cfState.units[1].activeSynergies.includes('concentrated-fire'));

  // Fire on an enemy and check cooldown reflects +15% AS: 1 / (1.5 * 1.15)
  const target = makeEnemyOnMap('s-curve', 'carapace-brute', {
    pathProgress: 1,
    x: 1.5,
    y: 1.5,
    hp: 500,
    maxHp: 500,
  });
  cfState = { ...cfState, enemies: [target] };
  const afterShot = stepSimulation(cfState, 0.05, DEFAULT_OUTPOST);
  const expectedCd = 1 / (UNIT_MAP['alpha-squad'].attackRatePerSec * 1.15);
  assert.ok(Math.abs(afterShot.units[0].cooldownSec - expectedCd) < 0.01);
  assert.ok(
    afterShot.projectiles.some((p) => p.kind === 'rifle-bullet'),
    'alpha-squad must fire rifle-bullet projectile'
  );
  const afterImpact = advanceSim(afterShot, 0.35, 0.05);
  assert.ok(afterImpact.enemies[0].hp < 500, 'rifle-bullet must deal damage upon impact');

  // Selling neighbor removes concentrated-fire synergy
  const soldNeighbor = sellUnit(afterShot, afterShot.units[1].instanceId).state;
  assert.deepEqual(soldNeighbor.units[0].activeSynergies, []);

  // 2) Thermal Shock: pyro-breacher + cryo-warden (triggered on projectile impact)
  let tsState = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  tsState = { ...tsState, funds: 1000, status: 'playing', waveActive: true };
  tsState = placeUnit(tsState, 'pyro-breacher', 0, 1).state;
  tsState = placeUnit(tsState, 'cryo-warden', 0, 2).state;
  assert.ok(tsState.units[0].activeSynergies.includes('thermal-shock'));
  assert.ok(tsState.units[1].activeSynergies.includes('thermal-shock'));

  const brute = makeEnemyOnMap('s-curve', 'carapace-brute', {
    pathProgress: 1,
    x: 1.5,
    y: 1.5,
    hp: 600,
    maxHp: 600,
    speedCellsPerSec: 0,
  });
  tsState = { ...tsState, enemies: [brute] };
  const tsEvents: string[] = [];
  const afterTs = advanceSim(tsState, 0.8, 0.05, DEFAULT_OUTPOST, tsEvents);
  assert.ok(tsEvents.includes('synergy'), 'Thermal shock must emit synergy audio event');
  assert.ok(
    afterTs.explosions.some((e) => e.kind === 'thermal-shock'),
    'Thermal shock must spawn thermal-shock explosion particle'
  );
  assert.ok(
    afterTs.floatingTexts.some((ft) => ft.valueText.includes('열충격')),
    'Thermal shock must emit floating text'
  );
  assert.ok(afterTs.enemies[0].armorBreakUntilSec > afterTs.simTimeSec);

  // 3) Tactical Armor Pierce: aegis-radar + vanguard-sniper (+12% range, +25% dmg)
  let tapState = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  tapState = { ...tapState, funds: 1000, status: 'playing', waveActive: true };
  // Place sniper at (0, 2) -> base range 3.6, buffed range 3.6 * 1.12 = 4.032
  // Path progress 3.7 on s-curve => (4.2, 1.5), distance from (0.5, 2.5) = hypot(3.7, -1) ~= 3.83 (> 3.6 base, <= 4.032 buffed!)
  tapState = placeUnit(tapState, 'vanguard-sniper', 0, 2).state;
  const farEnemy = makeEnemyOnMap('s-curve', 'skitterling', {
    pathProgress: 3.7,
    x: 4.2,
    y: 1.5,
    speedCellsPerSec: 0,
    hp: 400,
    maxHp: 400,
    armor: 0,
  });

  // Without radar, sniper cannot reach distance 3.8
  const withoutRadar = stepSimulation({ ...tapState, enemies: [farEnemy] }, 0.05, DEFAULT_OUTPOST);
  assert.equal(withoutRadar.units[0].totalDamageDealt, 0);

  // Place aegis-radar at (0, 3) -> distance 1.0 (links!)
  tapState = placeUnit(tapState, 'aegis-radar', 0, 3).state;
  assert.ok(tapState.units[0].activeSynergies.includes('tactical-armor-pierce'));
  const withRadar = stepSimulation({ ...tapState, enemies: [farEnemy] }, 0.05, DEFAULT_OUTPOST);
  // Sniper hits immediately (sniper-beam) at Math.round(125 * 1.25) = 156 damage
  assert.equal(withRadar.units[0].totalDamageDealt, 156);
});

// ---------------------------------------------------------------------------
// 4. Tactical Supports & Emergency Recovery
// ---------------------------------------------------------------------------
test('Tactical Supports: fx22-airstrike, ac90-loitering 6s ticks, satellite-emp, drop-pod + full-tile fallback, and 1-time emergency recovery', () => {
  // FX-22 Airstrike: line damage & stun only along segment
  let base = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  base = {
    ...base,
    status: 'playing',
    waveActive: true,
    supportEnergy: 100,
    enemies: [
      makeEnemyOnMap('s-curve', 'carapace-brute', { instanceId: 'e-line', x: 2.5, y: 1.5, hp: 400, maxHp: 400 }),
      makeEnemyOnMap('s-curve', 'carapace-brute', { instanceId: 'e-far', x: 4.5, y: 5.5, hp: 400, maxHp: 400 }),
    ],
  };

  const airRes = triggerSupportSkill(base, 'fx22-airstrike', { x: 1.5, y: 1.5, endX: 3.5, endY: 1.5 });
  assert.equal(airRes.ok, true);
  assert.equal(airRes.state.supportEnergy, 65);
  assert.ok(airRes.state.supportCooldowns['fx22-airstrike'] > 0);
  const lineEnemy = airRes.state.enemies.find((e) => e.instanceId === 'e-line')!;
  const farEnemy = airRes.state.enemies.find((e) => e.instanceId === 'e-far')!;
  assert.ok(lineEnemy.hp < 400);
  assert.ok(lineEnemy.stunUntilSec > 0);
  assert.equal(farEnemy.hp, 400);

  // AC-90 Loitering: 6s zone ticking every 0.5s then expiring
  const ac90Res = triggerSupportSkill(
    {
      ...base,
      enemies: [makeEnemyOnMap('s-curve', 'avalanche-titan', { instanceId: 'e-zone', x: 2.5, y: 1.5, hp: 2000, maxHp: 2000, shield: 0 })],
    },
    'ac90-loitering',
    { x: 2.5, y: 1.5 }
  );
  assert.equal(ac90Res.ok, true);
  assert.equal(ac90Res.state.activeSupportZones.length, 1);
  const midAc90 = advanceSim(ac90Res.state, 2.0, 0.1);
  assert.equal(midAc90.activeSupportZones.length, 1);
  assert.ok(midAc90.enemies[0].hp < 2000, 'AC-90 must deal tick damage inside zone');
  const endAc90 = advanceSim(midAc90, 4.5, 0.1);
  assert.equal(endAc90.activeSupportZones.length, 0, 'AC-90 zone must expire after 6s');

  // Satellite EMP: global stun + full shield strip + unburrow
  const empBase: SteelFrontGameState = {
    ...base,
    enemies: [
      makeEnemyOnMap('s-curve', 'void-stalker', { instanceId: 'e-shield', shield: 140, maxShield: 140, x: 1.5, y: 1.5 }),
      makeEnemyOnMap('s-curve', 'burrower', { instanceId: 'e-burrow', isBurrowed: true, x: 4.5, y: 5.5 }),
    ],
  };
  const empRes = triggerSupportSkill(empBase, 'satellite-emp', { x: 3, y: 4 });
  assert.equal(empRes.ok, true);
  for (const e of empRes.state.enemies) {
    assert.equal(e.shield, 0);
    assert.equal(e.isBurrowed, false);
    assert.ok(e.stunUntilSec >= 3.5);
  }

  // Drop-Pod: spawns up to 2 temporary alpha-squad units, rejects upgrade/sell, expires after 18s
  const podRes = triggerSupportSkill(base, 'drop-pod', { x: 2.5, y: 2.5 });
  assert.equal(podRes.ok, true);
  const tempUnits = podRes.state.units.filter((u) => u.isTemporaryDropPod);
  assert.equal(tempUnits.length, 2);
  assert.equal(upgradeUnit(podRes.state, tempUnits[0].instanceId).ok, false);
  assert.equal(sellUnit(podRes.state, tempUnits[0].instanceId).ok, false);
  const afterPodExpire = advanceSim(podRes.state, 18.2, 0.1);
  assert.equal(afterPodExpire.units.filter((u) => u.isTemporaryDropPod).length, 0);

  // Drop-Pod fallback when ALL deploy tiles are occupied: 0 new units, blast still damages & stuns
  let fullTilesState: SteelFrontGameState = {
    ...base,
    funds: 100000,
    enemies: [makeEnemyOnMap('s-curve', 'carapace-brute', { instanceId: 'e-pod', x: 2.5, y: 2.2, hp: 400, maxHp: 400 })],
  };
  const sCurveMap = getMapDefinition('s-curve');
  for (let r = 0; r < GRID_ROWS - 1; r += 1) {
    for (let c = 0; c < GRID_COLS; c += 1) {
      if (sCurveMap.tiles[r][c] === 'deploy') {
        fullTilesState = placeUnit(fullTilesState, 'alpha-squad', c, r).state;
      }
    }
  }
  const countBefore = fullTilesState.units.length;
  const fullPodRes = triggerSupportSkill(fullTilesState, 'drop-pod', { x: 2.5, y: 2.2 });
  assert.equal(fullPodRes.ok, true);
  assert.equal(fullPodRes.state.units.length, countBefore);
  assert.ok(fullPodRes.state.enemies[0].hp < 400);
  assert.ok(fullPodRes.state.enemies[0].stunUntilSec > 0);

  // 1-time Emergency Recovery: +50% wall HP + global EMP stun + shield strip; 2nd use rejected
  const hurtState: SteelFrontGameState = {
    ...empBase,
    wallHp: 30,
    maxWallHp: 100,
  };
  const rec1 = triggerEmergencyRecovery(hurtState);
  assert.equal(rec1.ok, true);
  assert.equal(rec1.state.wallHp, 80);
  assert.equal(rec1.state.emergencyUsed, true);
  for (const e of rec1.state.enemies) {
    assert.equal(e.shield, 0);
    assert.equal(e.isBurrowed, false);
    assert.ok(e.stunUntilSec >= 3.0);
  }
  const rec2 = triggerEmergencyRecovery(rec1.state);
  assert.equal(rec2.ok, false);
});

// ---------------------------------------------------------------------------
// 5. Bosses, Special Enemies & Endless Mode
// ---------------------------------------------------------------------------
test('Bosses & Specials: avalanche-titan frost roar, brood-carrier split, shield-weaver shield grant, omega-spire 3 phases, W10 victory -> W11+ endless', () => {
  // W5 & W8 include avalanche-titan
  const w5 = getWaveSpec(5, 's-curve');
  const w8 = getWaveSpec(8, 'y-branch');
  assert.equal(w5.isBossWave, true);
  assert.equal(w8.isBossWave, true);
  assert.ok(w5.entries.some((e) => e.enemyId === 'avalanche-titan'));
  assert.ok(w8.entries.some((e) => e.enemyId === 'avalanche-titan'));

  // Avalanche Titan frost roar slows nearby ally units
  let titanState = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  titanState = { ...titanState, funds: 1000, status: 'playing', waveActive: true };
  titanState = placeUnit(titanState, 'alpha-squad', 2, 2).state;
  titanState = {
    ...titanState,
    enemies: [
      makeEnemyOnMap('s-curve', 'avalanche-titan', {
        pathProgress: 1,
        x: 1.5,
        y: 1.5,
        abilityTimerSec: 0.02,
      }),
    ],
  };
  const titanEvents: string[] = [];
  const afterRoar = stepSimulation(titanState, 0.05, DEFAULT_OUTPOST, (ev) => titanEvents.push(ev));
  assert.ok(titanEvents.includes('boss-roar'));
  assert.ok(afterRoar.units[0].slowUntilSec > afterRoar.simTimeSec);

  // Shield Weaver grants shield to nearby ally enemies
  let weaverState = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  weaverState = {
    ...weaverState,
    status: 'playing',
    waveActive: true,
    enemies: [
      makeEnemyOnMap('s-curve', 'shield-weaver', {
        instanceId: 'e-weaver',
        x: 2.5,
        y: 1.5,
        abilityTimerSec: 0.02,
      }),
      makeEnemyOnMap('s-curve', 'skitterling', {
        instanceId: 'e-ally',
        x: 3.0,
        y: 1.5,
        shield: 0,
        maxShield: 0,
      }),
    ],
  };
  const afterWeave = stepSimulation(weaverState, 0.05, DEFAULT_OUTPOST);
  const shieldedAlly = afterWeave.enemies.find((e) => e.instanceId === 'e-ally')!;
  assert.ok(shieldedAlly.shield > 0, 'shield-weaver must grant shield to nearby Chrysalis enemy');

  // Brood Carrier splits into 2 skitterlings upon death
  let broodState = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  broodState = {
    ...broodState,
    status: 'playing',
    waveActive: true,
    supportEnergy: 100,
    enemies: [
      makeEnemyOnMap('s-curve', 'brood-carrier', {
        instanceId: 'e-brood',
        x: 2.5,
        y: 1.5,
        hp: 5,
        maxHp: 340,
        shield: 0,
      }),
    ],
  };
  const killBrood = triggerSupportSkill(broodState, 'fx22-airstrike', { x: 2.0, y: 1.5, endX: 3.0, endY: 1.5 });
  assert.equal(killBrood.ok, true);
  assert.equal(killBrood.state.kills, 1);
  const skitterlings = killBrood.state.enemies.filter((e) => e.enemyId === 'skitterling');
  assert.equal(skitterlings.length, 2, 'brood-carrier death must split into 2 skitterlings');

  // Omega Spire 3-phase transitions: Phase 1 -> Phase 2 (summons 3 minions) -> Phase 3 (regen + speed)
  const omegaBase = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  const omegaP2 = stepSimulation(
    {
      ...omegaBase,
      status: 'playing',
      waveActive: true,
      enemies: [
        makeEnemyOnMap('s-curve', 'omega-spire', {
          hp: Math.round(ENEMY_MAP['omega-spire'].baseHp * 0.6),
          shield: 0,
          bossPhase: 1,
        }),
      ],
    },
    0.05,
    DEFAULT_OUTPOST
  );
  const omegaAfterP2 = omegaP2.enemies.find((e) => e.enemyId === 'omega-spire')!;
  assert.equal(omegaAfterP2.bossPhase, 2);
  assert.equal(omegaP2.enemies.length, 4, 'Omega Spire Phase 2 must summon 3 minions');

  const p3HpStart = Math.round(ENEMY_MAP['omega-spire'].baseHp * 0.25);
  const omegaP3 = stepSimulation(
    {
      ...omegaBase,
      status: 'playing',
      waveActive: true,
      enemies: [
        makeEnemyOnMap('s-curve', 'omega-spire', {
          hp: p3HpStart,
          shield: 0,
          bossPhase: 2,
          spawnedMinionsAtHalfHp: true,
        }),
      ],
    },
    0.05,
    DEFAULT_OUTPOST
  );
  const omegaAfterP3 = omegaP3.enemies.find((e) => e.enemyId === 'omega-spire')!;
  assert.equal(omegaAfterP3.bossPhase, 3);
  assert.ok(omegaAfterP3.hp > p3HpStart, 'Omega Spire Phase 3 must regenerate HP when unstunned');

  // W10 clear -> victory -> continueEndlessMode -> W11+
  let w10ClearState = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  w10ClearState = {
    ...w10ClearState,
    wave: 10,
    biome: 'riftland',
    status: 'playing',
    waveActive: true,
    pendingSpawns: [],
    enemies: [],
  };
  const victoryState = stepSimulation(w10ClearState, 0.05, DEFAULT_OUTPOST);
  assert.equal(victoryState.status, 'victory');
  assert.equal(victoryState.coresEarnedThisRun, 3);

  const endlessStart = continueEndlessMode(victoryState);
  assert.equal(endlessStart.ok, true);
  assert.equal(endlessStart.state.wave, 11);
  assert.equal(endlessStart.state.isEndless, true);
  assert.equal(endlessStart.state.status, 'playing');
  assert.equal(endlessStart.state.biome, 'riftland');

  // Cannot enter endless mode before victory
  assert.equal(continueEndlessMode(createInitialGameState('s-curve', DEFAULT_OUTPOST)).ok, false);

  // Clearing W11 advances to W12 and awards +1 Core
  const w11Clear = stepSimulation(
    {
      ...endlessStart.state,
      pendingSpawns: [],
      enemies: [],
    },
    0.05,
    DEFAULT_OUTPOST
  );
  assert.equal(w11Clear.wave, 12);
  assert.equal(w11Clear.coresEarnedThisRun, 4);

  // Verify startNextWave rejects during active wave
  const activeStart = startNextWave(endlessStart.state);
  assert.equal(activeStart.ok, false);
});

// ---------------------------------------------------------------------------
// 6. Security, Score & Asset Manifest
// ---------------------------------------------------------------------------
test('Security & Asset Manifest: parseSteelFrontMetadata, sanitizeIntegerScore, sanitizeHref, and 26 asset keys', () => {
  // Valid JSON string
  assert.deepEqual(
    parseSteelFrontMetadata('{"wave":8,"kills":42,"mapId":"y-branch","isEndless":false,"victory":false}'),
    { wave: 8, kills: 42, mapId: 'y-branch', isEndless: false, victory: false }
  );
  // Plain object
  assert.deepEqual(
    parseSteelFrontMetadata({ wave: 12, kills: 110, mapId: 's-curve', isEndless: false, victory: true }),
    { wave: 12, kills: 110, mapId: 's-curve', isEndless: true, victory: true }
  );
  // Null / undefined / malformed JSON / empty string -> safe defaults
  const defaults = { wave: 1, kills: 0, mapId: 's-curve', isEndless: false, victory: false };
  assert.deepEqual(parseSteelFrontMetadata(null), defaults);
  assert.deepEqual(parseSteelFrontMetadata(undefined), defaults);
  assert.deepEqual(parseSteelFrontMetadata(''), defaults);
  assert.deepEqual(parseSteelFrontMetadata('{malformed-json'), defaults);
  assert.deepEqual(parseSteelFrontMetadata({ wave: -5, kills: Number.NaN, mapId: 'unknown' }), defaults);

  // Score sanitization
  assert.equal(sanitizeIntegerScore(1234.6), 1235);
  assert.equal(sanitizeIntegerScore(-500), 0);
  assert.equal(sanitizeIntegerScore(Number.NaN), 0);
  assert.equal(sanitizeIntegerScore(Number.POSITIVE_INFINITY), 0);
  assert.equal(sanitizeIntegerScore(Number.NEGATIVE_INFINITY), 0);
  assert.equal(sanitizeIntegerScore('999'), 0);

  // URL & XSS sanitization
  assert.equal(sanitizeHref('https://veranex.app/game/steel-front'), 'https://veranex.app/game/steel-front');
  assert.equal(sanitizeHref('/app/steel-front/'), '/app/steel-front/');
  assert.equal(sanitizeHref('javascript:alert(1)'), null);
  assert.equal(sanitizeHref('//evil.example.com'), null);
  assert.equal(escapeHtml('<script>"test"</script>'), '&lt;script&gt;&quot;test&quot;&lt;/script&gt;');
  assert.equal(sanitizeText('  alpha\u0000\u001F  '), 'alpha');

  // 26 asset keys completeness
  assert.equal(ALL_STEEL_FRONT_ASSET_KEYS.length, 26);
  assert.equal(new Set(ALL_STEEL_FRONT_ASSET_KEYS).size, 26);
  assert.equal(ALL_STEEL_FRONT_ASSET_KEYS.filter((k) => k.startsWith('bg-')).length, 3);
  assert.equal(ALL_STEEL_FRONT_ASSET_KEYS.filter((k) => k.startsWith('unit-')).length, 10);
  assert.equal(ALL_STEEL_FRONT_ASSET_KEYS.filter((k) => k.startsWith('support-')).length, 4);
  assert.equal(ALL_STEEL_FRONT_ASSET_KEYS.filter((k) => k.startsWith('enemy-')).length, 9);

  resetAssetCacheForTest();
  assert.deepEqual(getAssetLoadStatus(), {
    total: 26,
    loaded: 0,
    failed: 0,
    failedKeys: [],
  });
});

// ---------------------------------------------------------------------------
// 7. Coin Economy Renewal & Zero Population Cap
// ---------------------------------------------------------------------------
test('Coin Economy & Zero Population Cap: starting coins, unit/enemy/wave bounds, and 11-unit full deployment', () => {
  // Starting coins: 150 + fundsLv * 20
  assert.equal(createInitialGameState('s-curve', DEFAULT_OUTPOST).funds, 150);
  assert.equal(
    createInitialGameState('s-curve', { ...DEFAULT_OUTPOST, startingFundsLv: 10 }).funds,
    350
  );

  // All 10 unit deploy costs in 100~350G & valid baseHp for all 5 levels
  for (const unit of UNIT_DEFINITIONS) {
    assert.ok(
      unit.deployCost >= 100 && unit.deployCost <= 350,
      `${unit.id} deployCost (${unit.deployCost}) must be in 100~350G`
    );
    assert.ok(unit.baseHp > 0, `${unit.id} must have positive baseHp`);
    assert.equal(unit.upgradeCosts.length, 4, `${unit.id} must have 4 upgrade costs (Lv.1->5)`);
    assert.equal(getUnitMaxHp(unit.id, 1), unit.baseHp);
    assert.equal(getUnitMaxHp(unit.id, 2), Math.round(unit.baseHp * 1.35));
    assert.equal(getUnitMaxHp(unit.id, 3), Math.round(unit.baseHp * 1.75));
    assert.equal(getUnitMaxHp(unit.id, 4), Math.round(unit.baseHp * 2.25));
    assert.equal(getUnitMaxHp(unit.id, 5), Math.round(unit.baseHp * 2.85));
  }

  // All 9 enemy rewards in 18~300G & valid counter-attack stats
  for (const enemy of ENEMY_DEFINITIONS) {
    assert.ok(
      enemy.rewardFunds >= 18 && enemy.rewardFunds <= 300,
      `${enemy.id} rewardFunds (${enemy.rewardFunds}) must be in 18~300G`
    );
    assert.ok(enemy.attackDamage > 0, `${enemy.id} must have positive attackDamage`);
    assert.ok(
      enemy.attackRangeCells >= 1.15 && enemy.attackRangeCells <= 3.2,
      `${enemy.id} attackRangeCells (${enemy.attackRangeCells}) out of 1.15~3.2 range`
    );
    assert.ok(enemy.attackRatePerSec > 0, `${enemy.id} must have positive attackRatePerSec`);
  }

  // Wave clear bonus in 70~220G across W1..W15
  for (let w = 1; w <= 15; w += 1) {
    const bonus = getWaveClearFundsBonus(w);
    assert.ok(bonus >= 70 && bonus <= 220, `W${w} clear bonus (${bonus}) must be in 70~220G`);
  }
  assert.equal(getWaveClearFundsBonus(1), 70);
  assert.equal(getWaveClearFundsBonus(10), 220);

  // Zero population cap: placing 11 units on all strategic deploy tiles of s-curve succeeds
  const sCurve = getMapDefinition('s-curve');
  let capState = { ...createInitialGameState('s-curve', DEFAULT_OUTPOST), funds: 10000 };
  let deployCount = 0;
  for (let r = 0; r < GRID_ROWS; r += 1) {
    for (let c = 0; c < GRID_COLS; c += 1) {
      if (sCurve.tiles[r][c] === 'deploy') {
        const res = placeUnit(capState, 'alpha-squad', c, r);
        assert.equal(res.ok, true, `Placement at (${c},${r}) must not be blocked by population cap`);
        capState = res.state;
        deployCount += 1;
      }
    }
  }
  assert.equal(deployCount, 11);
  assert.equal(capState.units.length, 11);
});

// ---------------------------------------------------------------------------
// 8. Enemy Counter-Attack, Defender Destruction, Repair & Wave Auto-Heal
// ---------------------------------------------------------------------------
test('Enemy Counter-Attack & Defender Destruction: ranged enemy-acid, HP damage, tile clear, synergy recompute, 15% coin penalty, particles & shake', () => {
  // 1) Ranged enemy counter-attack emits enemy-acid projectile, reduces unit HP, sets hitFlashUntilSec & attackLungeUntilSec
  let rangedState = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  rangedState = { ...rangedState, funds: 1000, status: 'playing', waveActive: true };
  rangedState = placeUnit(rangedState, 'mk4-sentinel', 0, 1).state;
  const spitterDef = ENEMY_MAP['spitter']; // range 2.15 (>= 1.8), damage 14, rate 0.75 (interval ~1.333s)
  rangedState = {
    ...rangedState,
    simTimeSec: 2.0,
    enemies: [
      makeEnemyOnMap('s-curve', 'spitter', {
        pathProgress: 1,
        x: 1.5,
        y: 1.5,
        speedCellsPerSec: 0,
        abilityTimerSec: 10,
        lastAttackAtSec: 0,
      }),
    ],
  };
  const afterRanged = stepSimulation(rangedState, 0.05, DEFAULT_OUTPOST);
  const hitUnit = afterRanged.units[0];
  assert.equal(hitUnit.hp, hitUnit.maxHp - spitterDef.attackDamage);
  assert.ok(hitUnit.hitFlashUntilSec > afterRanged.simTimeSec);
  assert.ok(afterRanged.enemies[0].attackLungeUntilSec > afterRanged.simTimeSec);
  assert.ok(
    afterRanged.projectiles.some((p) => p.kind === 'enemy-acid'),
    'Ranged enemy (>= 1.8 cells) counter-attack must emit enemy-acid projectile'
  );

  // 2) Defender destruction at hp <= 0: clears tile, recomputes synergies, deducts 15% penalty clamped >= 0, spawns visuals & audio
  let destroyState = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  destroyState = { ...destroyState, funds: 500, status: 'playing', waveActive: true };
  destroyState = placeUnit(destroyState, 'alpha-squad', 0, 1).state;
  destroyState = placeUnit(destroyState, 'alpha-squad', 0, 2).state;
  assert.ok(destroyState.units[1].activeSynergies.includes('concentrated-fire'));
  const victimId = destroyState.units[0].instanceId;
  // Set victim HP low so brute counter-attack kills it in 1 hit; leave funds = 500 - 200 = 300
  const bruteDef = ENEMY_MAP['carapace-brute']; // melee damage 24, range 1.25
  destroyState = {
    ...destroyState,
    simTimeSec: 3.0,
    units: destroyState.units.map((u) =>
      u.instanceId === victimId ? { ...u, hp: 10, cooldownSec: 99 } : { ...u, cooldownSec: 99 }
    ),
    enemies: [
      makeEnemyOnMap('s-curve', 'carapace-brute', {
        pathProgress: 1,
        x: 1.5,
        y: 1.5, // distance to (0.5, 1.5) = 1.0 <= 1.25
        speedCellsPerSec: 0,
        lastAttackAtSec: 0,
      }),
    ],
  };

  const destroyEvents: string[] = [];
  const afterDestroy = stepSimulation(destroyState, 0.05, DEFAULT_OUTPOST, (ev) =>
    destroyEvents.push(ev)
  );
  assert.equal(afterDestroy.units.length, 1, 'Destroyed unit must be removed');
  assert.deepEqual(
    afterDestroy.units[0].activeSynergies,
    [],
    'Synergies must recompute after neighbor destruction'
  );
  const expectedPenalty = Math.round(UNIT_MAP['alpha-squad'].deployCost * 0.15); // 15G
  assert.equal(afterDestroy.funds, destroyState.funds - expectedPenalty);
  assert.ok(afterDestroy.explosions.some((e) => e.kind === 'unit-destroy'));
  assert.ok(afterDestroy.explosions.some((e) => e.kind === 'smoke'));
  assert.ok(afterDestroy.explosions.some((e) => e.kind === 'shard'));
  assert.ok(afterDestroy.screenShakeIntensity > 0);
  assert.ok(destroyEvents.includes('unit-destroy'));
  // Tile (0,1) must be deployable again
  assert.equal(placeUnit({ ...afterDestroy, funds: 500 }, 'alpha-squad', 0, 1).ok, true);

  // Penalty clamping at 0 when funds < coinLoss
  let zeroClampState = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  zeroClampState = { ...zeroClampState, funds: 500, status: 'playing', waveActive: true };
  zeroClampState = placeUnit(zeroClampState, 'alpha-squad', 0, 1).state;
  zeroClampState = {
    ...zeroClampState,
    funds: 5,
    simTimeSec: 3.0,
    units: [{ ...zeroClampState.units[0], hp: 5, cooldownSec: 99 }],
    enemies: [
      makeEnemyOnMap('s-curve', 'carapace-brute', {
        pathProgress: 1,
        x: 1.5,
        y: 1.5,
        speedCellsPerSec: 0,
        lastAttackAtSec: 0,
      }),
    ],
  };
  const afterClamp = stepSimulation(zeroClampState, 0.05, DEFAULT_OUTPOST);
  assert.equal(afterClamp.funds, 0, 'Coin penalty must clamp funds at 0');
});

test('repairUnit & Wave Clear 30% Auto-Heal: full restore, cost deduction, rejections, and wave heal clamping', () => {
  let state = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  state = { ...state, funds: 500, status: 'playing' };
  state = placeUnit(state, 'mk4-sentinel', 0, 1).state; // cost 180 -> funds 320
  const unit = state.units[0];

  // Full HP rejected
  assert.equal(repairUnit(state, unit.instanceId).ok, false);
  assert.equal(getUnitRepairCost(unit), 0);

  // Damaged unit repair
  const damagedUnit = { ...unit, hp: Math.round(unit.maxHp * 0.5) };
  const damagedState = { ...state, units: [damagedUnit] };
  const expectedCost = getUnitRepairCost(damagedUnit);
  assert.ok(expectedCost >= 10);

  // Insufficient coins rejected
  const poorRes = repairUnit({ ...damagedState, funds: expectedCost - 1 }, unit.instanceId);
  assert.equal(poorRes.ok, false);

  // Successful repair
  const repairEvents: string[] = [];
  const repairRes = repairUnit(damagedState, unit.instanceId, (ev) => repairEvents.push(ev));
  assert.equal(repairRes.ok, true);
  assert.equal(repairRes.state.units[0].hp, unit.maxHp);
  assert.equal(repairRes.state.funds, damagedState.funds - expectedCost);
  assert.ok(repairEvents.includes('repair'));
  assert.ok(repairRes.state.floatingTexts.some((ft) => ft.valueText.includes('수리')));

  // Drop-pod temporary unit cannot be repaired
  const podState = triggerSupportSkill({ ...state, supportEnergy: 100 }, 'drop-pod', {
    x: 2.5,
    y: 2.5,
  }).state;
  const podUnit = podState.units.find((u) => u.isTemporaryDropPod)!;
  assert.equal(getUnitRepairCost({ ...podUnit, hp: 50 }), 0);
  assert.equal(repairUnit({ ...podState, units: [{ ...podUnit, hp: 50 }] }, podUnit.instanceId).ok, false);

  // Wave clear auto-heals surviving units by 30% clamped to maxHp
  let healWaveState = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  healWaveState = { ...healWaveState, funds: 1000, status: 'playing', waveActive: true };
  healWaveState = placeUnit(healWaveState, 'alpha-squad', 0, 1).state; // maxHp 210 -> +63
  healWaveState = placeUnit(healWaveState, 'mk4-sentinel', 0, 2).state; // maxHp 340 -> +102
  healWaveState = {
    ...healWaveState,
    pendingSpawns: [],
    enemies: [],
    units: [
      { ...healWaveState.units[0], hp: 50 },
      { ...healWaveState.units[1], hp: 300 }, // 300 + 102 -> clamped to 340
    ],
  };
  const afterClear = stepSimulation(healWaveState, 0.05, DEFAULT_OUTPOST);
  assert.equal(afterClear.units[0].hp, 50 + Math.round(210 * 0.3));
  assert.equal(afterClear.units[1].hp, 340);
});

// ---------------------------------------------------------------------------
// 9. Boss Banner, Boss Telegraph & Drop-Pod Exemption
// ---------------------------------------------------------------------------
test('Boss Arrival Banner, Telegraph Wind-Up & Heavy Strike, and Drop-Pod 0-Coin Penalty', () => {
  // 1) Boss spawn triggers bossBannerText, bossBannerUntilSec, screenShakeIntensity, and boss-roar
  let spawnBossState = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  spawnBossState = {
    ...spawnBossState,
    wave: 5,
    biome: 'snowfield',
    status: 'playing',
    waveActive: true,
    spawnTimerSec: 0.01,
    pendingSpawns: [
      {
        enemyId: 'avalanche-titan',
        pathIndex: 0,
        delayAfterPrevSec: 0,
        hpMultiplier: 1,
        speedMultiplier: 1,
      },
    ],
  };
  const bannerEvents: string[] = [];
  const afterBossSpawn = stepSimulation(spawnBossState, 0.05, DEFAULT_OUTPOST, (ev) =>
    bannerEvents.push(ev)
  );
  assert.ok(afterBossSpawn.bossBannerText?.includes('WARNING! BOSS APPROACHING'));
  assert.ok(afterBossSpawn.bossBannerUntilSec > afterBossSpawn.simTimeSec);
  assert.ok(afterBossSpawn.screenShakeIntensity > 0);
  assert.ok(bannerEvents.includes('boss-roar'));

  // 2) Boss telegraph sets telegraphUntilSec and executes heavy strike on completion
  let telegraphState = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  telegraphState = { ...telegraphState, funds: 1000, status: 'playing', waveActive: true };
  telegraphState = placeUnit(telegraphState, 'mk4-sentinel', 0, 1).state;
  const targetId = telegraphState.units[0].instanceId;
  telegraphState = {
    ...telegraphState,
    simTimeSec: 3.0,
    units: [{ ...telegraphState.units[0], cooldownSec: 99 }],
    enemies: [
      makeEnemyOnMap('s-curve', 'omega-spire', {
        pathProgress: 1,
        x: 1.5,
        y: 1.5,
        speedCellsPerSec: 0,
        abilityTimerSec: 10,
        lastAttackAtSec: 0,
      }),
    ],
  };
  // Tick 1: starts 0.55s telegraph
  const afterStartTelegraph = stepSimulation(telegraphState, 0.05, DEFAULT_OUTPOST);
  const boss1 = afterStartTelegraph.enemies[0];
  assert.ok(boss1.telegraphUntilSec > afterStartTelegraph.simTimeSec);
  assert.equal(boss1.telegraphTargetUnitId, targetId);

  // Advance past telegraphUntilSec (~0.55s)
  const afterStrike = advanceSim(afterStartTelegraph, 0.6, 0.05);
  assert.equal(
    afterStrike.units[0].hp,
    afterStrike.units[0].maxHp - ENEMY_MAP['omega-spire'].attackDamage
  );
  assert.equal(afterStrike.enemies[0].telegraphUntilSec, 0);
  assert.equal(afterStrike.enemies[0].telegraphTargetUnitId, null);
  assert.ok(afterStrike.projectiles.some((p) => p.kind === 'enemy-boss'));

  // 3) Drop-Pod units initialize hp/maxHp and suffer 0 coin penalty on destruction
  let podState = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  podState = { ...podState, funds: 250, status: 'playing', waveActive: true, supportEnergy: 100 };
  podState = triggerSupportSkill(podState, 'drop-pod', { x: 0.5, y: 1.5 }).state;
  const pods = podState.units.filter((u) => u.isTemporaryDropPod);
  assert.ok(pods.length >= 1);
  const expectedPodHp = getUnitMaxHp('alpha-squad', 2);
  assert.equal(pods[0].hp, expectedPodHp);
  assert.equal(pods[0].maxHp, expectedPodHp);

  const victimPod = pods[0];
  const podDestroyState: SteelFrontGameState = {
    ...podState,
    simTimeSec: 3.0,
    units: [{ ...victimPod, hp: 5, cooldownSec: 99 }],
    enemies: [
      makeEnemyOnMap('s-curve', 'carapace-brute', {
        pathProgress: 1,
        x: 1.5,
        y: 1.5,
        speedCellsPerSec: 0,
        lastAttackAtSec: 0,
      }),
    ],
  };
  const afterPodDestroy = stepSimulation(podDestroyState, 0.05, DEFAULT_OUTPOST);
  assert.equal(afterPodDestroy.units.length, 0);
  assert.equal(afterPodDestroy.funds, 250, 'Temporary drop-pod destruction must incur 0 coin penalty');
});

// ---------------------------------------------------------------------------
// 10. Auto-Wave Progression, Countdown & "Wave 1" Banner State
// ---------------------------------------------------------------------------
test('Auto-Wave Progression: 5.0s prep countdown, immediate spawn on auto-start, banner formatting & 2.6s expiry, 3.0s inter-wave, W10 victory & W11+ endless', () => {
  // 1) Initial state starts with 5.0s prep countdown and clean banner fields
  const initState = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  assert.equal(initState.status, 'ready');
  assert.equal(initState.wave, 1);
  assert.equal(initState.waveActive, false);
  assert.equal(initState.nextWaveCountdownSec, 5.0);
  assert.equal(initState.waveBannerText, null);
  assert.equal(initState.waveBannerUntilSec, 0);

  // 2) formatWaveBannerText covers normal, boss, endless, and endless-boss cases
  assert.equal(formatWaveBannerText(1, false, false), 'Wave 1');
  assert.equal(formatWaveBannerText(5, false, true), 'Wave 5 · BOSS');
  assert.equal(formatWaveBannerText(11, true, false), 'Wave 11 ∞');
  assert.equal(formatWaveBannerText(15, true, true), 'Wave 15 ∞ · BOSS');

  // 3) While status === 'playing' && !waveActive, countdown decrements with no passive supportEnergy gain
  const playingPrep: SteelFrontGameState = {
    ...initState,
    status: 'playing',
    supportEnergy: 55,
  };
  const midEvents: string[] = [];
  const beforeAutoStart = advanceSim(playingPrep, 4.9375, 0.0625, DEFAULT_OUTPOST, midEvents);
  assert.equal(beforeAutoStart.waveActive, false);
  assert.equal(beforeAutoStart.nextWaveCountdownSec, 0.0625);
  assert.equal(beforeAutoStart.supportEnergy, 55, 'No passive supportEnergy gain during countdown');
  assert.equal(beforeAutoStart.waveBannerText, null);
  assert.equal(midEvents.includes('wave-start'), false);

  // 4) Stepping past countdown 0 automatically starts Wave 1, ticks spawn timer immediately on that frame, emits 'wave-start', sets banner
  const startEvents: string[] = [];
  const autoStarted = stepSimulation(beforeAutoStart, 0.0625, DEFAULT_OUTPOST, (ev) =>
    startEvents.push(ev)
  );
  assert.equal(autoStarted.wave, 1);
  assert.equal(autoStarted.waveActive, true);
  assert.equal(autoStarted.nextWaveCountdownSec, 0);
  assert.ok(startEvents.includes('wave-start'), 'Auto-start must emit wave-start audio event');
  assert.equal(autoStarted.waveBannerText, 'Wave 1');
  assert.ok(autoStarted.waveBannerUntilSec > autoStarted.simTimeSec);
  assert.equal(autoStarted.pendingSpawns.length, 8);
  assert.ok(
    autoStarted.spawnTimerSec < 0.3,
    'Wave spawn timer must tick on the exact frame countdown reaches 0'
  );

  // Enemies spawn after the initial 0.3s spawn delay without any manual wave-start call
  const spawnedState = advanceSim(autoStarted, 0.25, 0.0625);
  assert.ok(spawnedState.enemies.length >= 1, 'Enemies must spawn automatically after Wave 1 starts');

  // 5) Banner stays active before 2.6s and expires cleanly at/after 2.6s
  const beforeExpiry = advanceSim(spawnedState, 2.25, 0.0625);
  assert.equal(beforeExpiry.waveBannerText, 'Wave 1');
  assert.ok(beforeExpiry.waveBannerUntilSec > beforeExpiry.simTimeSec);

  const afterExpiry = advanceSim(beforeExpiry, 0.1875, 0.0625);
  assert.equal(afterExpiry.waveBannerText, null);
  assert.equal(afterExpiry.waveBannerUntilSec, 0);

  // 6) Inter-wave clear (W1 -> W2): sets wave=2, waveActive=false, nextWaveCountdownSec=3.0, emits 'wave-clear', then 3.0s later auto-starts Wave 2
  const w1AboutToClear: SteelFrontGameState = {
    ...afterExpiry,
    pendingSpawns: [],
    enemies: [],
  };
  const clearEvents: string[] = [];
  const w1Cleared = stepSimulation(w1AboutToClear, 0.05, DEFAULT_OUTPOST, (ev) =>
    clearEvents.push(ev)
  );
  assert.equal(w1Cleared.wave, 2);
  assert.equal(w1Cleared.waveActive, false);
  assert.equal(w1Cleared.nextWaveCountdownSec, 3.0);
  assert.ok(clearEvents.includes('wave-clear'));

  const beforeW2 = advanceSim(w1Cleared, 2.9375, 0.0625);
  assert.equal(beforeW2.waveActive, false);
  assert.equal(beforeW2.nextWaveCountdownSec, 0.0625);

  const w2StartEvents: string[] = [];
  const w2AutoStarted = stepSimulation(beforeW2, 0.0625, DEFAULT_OUTPOST, (ev) =>
    w2StartEvents.push(ev)
  );
  assert.equal(w2AutoStarted.wave, 2);
  assert.equal(w2AutoStarted.waveActive, true);
  assert.equal(w2AutoStarted.nextWaveCountdownSec, 0);
  assert.equal(w2AutoStarted.waveBannerText, 'Wave 2');
  assert.ok(w2StartEvents.includes('wave-start'));

  // 7) W10 clear -> victory with nextWaveCountdownSec === 0 -> continueEndlessMode -> W11 ∞ -> W11 clear -> W12 auto-progression
  const w10ReadyToClear: SteelFrontGameState = {
    ...initState,
    wave: 10,
    biome: 'riftland',
    status: 'playing',
    waveActive: true,
    pendingSpawns: [],
    enemies: [],
    nextWaveCountdownSec: 0,
  };
  const victoryState = stepSimulation(w10ReadyToClear, 0.05, DEFAULT_OUTPOST);
  assert.equal(victoryState.status, 'victory');
  assert.equal(victoryState.waveActive, false);
  assert.equal(victoryState.nextWaveCountdownSec, 0);

  const endlessEvents: string[] = [];
  const endlessRes = continueEndlessMode(victoryState, (ev) => endlessEvents.push(ev));
  assert.equal(endlessRes.ok, true);
  assert.equal(endlessRes.state.wave, 11);
  assert.equal(endlessRes.state.isEndless, true);
  assert.equal(endlessRes.state.waveActive, true);
  assert.equal(endlessRes.state.nextWaveCountdownSec, 0);
  assert.equal(endlessRes.state.waveBannerText, 'Wave 11 ∞');
  assert.ok(endlessEvents.includes('wave-start'));

  const w11Clear = stepSimulation(
    { ...endlessRes.state, pendingSpawns: [], enemies: [] },
    0.05,
    DEFAULT_OUTPOST
  );
  assert.equal(w11Clear.wave, 12);
  assert.equal(w11Clear.isEndless, true);
  assert.equal(w11Clear.waveActive, false);
  assert.equal(w11Clear.nextWaveCountdownSec, 3.0);

  const w12Auto = advanceSim(w11Clear, 3.0, 0.1);
  assert.equal(w12Auto.wave, 12);
  assert.equal(w12Auto.waveActive, true);
  assert.equal(w12Auto.waveBannerText, 'Wave 12 ∞ · BOSS');
});

// ---------------------------------------------------------------------------
// 11. Distinct Weapon Projectiles, Slower Flight Speeds & Impact Synchronization
// ---------------------------------------------------------------------------
test('Distinct Weapon Projectiles: all 10 unit projectile kinds, speed hierarchy, enemy speed reduction, and impact-on-arrival', () => {
  const expectedKindByUnit: Record<keyof typeof UNIT_MAP, string> = {
    'alpha-squad': 'rifle-bullet',
    'iron-fang': 'ap-rocket',
    'mk4-sentinel': 'tank-shell',
    'pyro-breacher': 'flame',
    'vanguard-sniper': 'sniper-beam',
    'aegis-radar': 'radar-pulse',
    'cryo-warden': 'cryo',
    'rail-valkyrie': 'railgun-beam',
    'siege-mortar': 'mortar-shell',
    'arc-plasma': 'plasma-arc',
  };

  const durationsByKind: Record<string, number> = {};
  for (const [unitId, expectedKind] of Object.entries(expectedKindByUnit) as Array<
    [keyof typeof UNIT_MAP, string]
  >) {
    let s = createInitialGameState('s-curve', DEFAULT_OUTPOST);
    s = { ...s, funds: 1000, status: 'playing', waveActive: true };
    s = placeUnit(s, unitId, 0, 2).state;
    const enemy = makeEnemyOnMap('s-curve', 'carapace-brute', {
      pathProgress: 1,
      x: 1.5,
      y: 1.5,
      hp: 800,
      maxHp: 800,
      speedCellsPerSec: 0,
      abilityTimerSec: 99,
      lastAttackAtSec: 99,
    });
    const fired = stepSimulation({ ...s, enemies: [enemy] }, 0.05, DEFAULT_OUTPOST);
    const proj = fired.projectiles[0];
    assert.ok(proj, `${unitId} must emit a projectile`);
    assert.equal(proj.kind, expectedKind, `${unitId} must emit ${expectedKind}`);
    assert.ok(proj.durationSec > 0, `${unitId} projectile must have positive durationSec`);
    durationsByKind[expectedKind] = proj.durationSec;

    // Traveling projectiles must NOT apply damage on the firing tick; instant beams DO
    const isInstant = ['sniper-beam', 'railgun-beam', 'radar-pulse', 'plasma-arc'].includes(
      expectedKind
    );
    if (isInstant) {
      assert.ok(fired.enemies[0].hp < 800, `${unitId} (${expectedKind}) must apply instant hit`);
    } else {
      assert.equal(
        fired.enemies[0].hp,
        800,
        `${unitId} (${expectedKind}) must defer damage until impact`
      );
      const impacted = advanceSim(fired, proj.durationSec + 0.1, 0.05);
      assert.ok(
        impacted.enemies[0].hp < 800,
        `${unitId} (${expectedKind}) must apply damage on arrival`
      );
    }
  }

  // Flight duration hierarchy at equal distance (1.0 cell, clamped to mins):
  // mortar-shell (0.45s) > tank-shell (0.33s) > rifle-bullet (0.21s)
  assert.ok(
    durationsByKind['mortar-shell'] > durationsByKind['tank-shell'],
    'mortar-shell must fly slower than tank-shell'
  );
  assert.ok(
    durationsByKind['tank-shell'] > durationsByKind['rifle-bullet'],
    'tank-shell must fly slower than rifle-bullet'
  );

  // Tank-shell splash explosion spawns on impact, not on firing frame
  let tankState = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  tankState = { ...tankState, funds: 1000, status: 'playing', waveActive: true };
  tankState = placeUnit(tankState, 'mk4-sentinel', 0, 2).state;
  tankState = {
    ...tankState,
    enemies: [
      makeEnemyOnMap('s-curve', 'carapace-brute', {
        pathProgress: 1,
        x: 1.5,
        y: 1.5,
        hp: 600,
        maxHp: 600,
        speedCellsPerSec: 0,
        abilityTimerSec: 99,
        lastAttackAtSec: 99,
      }),
    ],
  };
  const tankFired = stepSimulation(tankState, 0.05, DEFAULT_OUTPOST);
  assert.equal(tankFired.explosions.some((e) => e.kind === 'explosion'), false);
  const tankArrived = advanceSim(tankFired, 0.65, 0.05);
  assert.equal(tankArrived.explosions.some((e) => e.kind === 'explosion'), true);

  // All 9 enemy movement speeds reduced (~28%) vs previous baseline
  const oldSpeeds: Record<string, number> = {
    skitterling: 1.42,
    spitter: 1.08,
    'carapace-brute': 0.78,
    burrower: 1.15,
    'shield-weaver': 0.96,
    'brood-carrier': 0.82,
    'void-stalker': 1.58,
    'avalanche-titan': 0.56,
    'omega-spire': 0.44,
  };
  for (const enemy of ENEMY_DEFINITIONS) {
    assert.ok(
      enemy.speedCellsPerSec < oldSpeeds[enemy.id],
      `${enemy.id} speed (${enemy.speedCellsPerSec}) must be slower than old (${oldSpeeds[enemy.id]})`
    );
  }
});

// ---------------------------------------------------------------------------
// 12. Mini-App i18n Locale Resolution (?lang=ko|en|ja)
// ---------------------------------------------------------------------------
test('Mini-app i18n: resolveMiniAppLocale handles ?lang=en, ?lang=ja, ?lang=ko, and fallback', () => {
  assert.equal(resolveMiniAppLocale('?lang=en'), 'en');
  assert.equal(resolveMiniAppLocale('?foo=1&lang=ja'), 'ja');
  assert.equal(resolveMiniAppLocale('?lang=ko'), 'ko');
  assert.equal(resolveMiniAppLocale('?lang=fr'), 'ko');
  assert.equal(resolveMiniAppLocale(''), 'ko');
});
