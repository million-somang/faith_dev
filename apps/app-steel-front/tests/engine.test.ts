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
import { getWaveCoreReward, getWaveSpec } from '../src/engine/waves';
import {
  continueEndlessMode,
  createInitialGameState,
  placeUnit,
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
    assert.ok(map.deployTileCount >= 26, `${mapId} must have >= 26 deploy tiles`);
    assert.equal(map.tiles[map.wallPoint.row][map.wallPoint.col], 'wall');
    assert.equal(isDeployableTile(mapId, map.wallPoint.col, map.wallPoint.row), false);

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
test('Unit placement, Lv.1->Lv.2->Lv.3 upgrades, 70% sell refund, and Outpost scaling', () => {
  const outpost: OutpostUpgrades = {
    wallDurabilityLv: 3, // +30% -> 130
    startingFundsLv: 2,  // +40 -> 220
    armyFirepowerLv: 4,  // +20% damage
  };
  let state = createInitialGameState('s-curve', outpost);
  assert.equal(state.maxWallHp, 130);
  assert.equal(state.wallHp, 130);
  assert.equal(state.funds, 220);

  // Reject placement on road/spawn/wall
  assert.equal(placeUnit(state, 'alpha-squad', 1, 0).ok, false); // spawn
  assert.equal(placeUnit(state, 'alpha-squad', 1, 1).ok, false); // road
  assert.equal(placeUnit(state, 'alpha-squad', 4, 7).ok, false); // wall

  // Place on deploy tile (0, 1)
  const placeRes = placeUnit(state, 'alpha-squad', 0, 1);
  assert.equal(placeRes.ok, true);
  state = placeRes.state;
  assert.equal(state.funds, 220 - UNIT_MAP['alpha-squad'].deployCost);
  assert.equal(state.units.length, 1);
  const unitId = state.units[0].instanceId;

  // Reject duplicate placement on occupied tile
  assert.equal(placeUnit(state, 'alpha-squad', 0, 1).ok, false);

  // Upgrade Lv.1 -> Lv.2 -> Lv.3 (give enough funds first)
  state = { ...state, funds: 500 };
  const lv1Stats = getUnitEffectiveStats('alpha-squad', 1, outpost.armyFirepowerLv);
  const lv2Stats = getUnitEffectiveStats('alpha-squad', 2, outpost.armyFirepowerLv);
  const lv3Stats = getUnitEffectiveStats('alpha-squad', 3, outpost.armyFirepowerLv);
  assert.ok(lv2Stats.damage > lv1Stats.damage && lv3Stats.damage > lv2Stats.damage);
  assert.ok(lv2Stats.attackRatePerSec > lv1Stats.attackRatePerSec);
  assert.ok(lv3Stats.rangeCells > lv2Stats.rangeCells);

  const upg1Cost = getUnitUpgradeCost('alpha-squad', 1)!;
  const upg1Res = upgradeUnit(state, unitId);
  assert.equal(upg1Res.ok, true);
  state = upg1Res.state;
  assert.equal(state.units[0].level, 2);
  assert.equal(state.funds, 500 - upg1Cost);

  const upg2Cost = getUnitUpgradeCost('alpha-squad', 2)!;
  const upg2Res = upgradeUnit(state, unitId);
  assert.equal(upg2Res.ok, true);
  state = upg2Res.state;
  assert.equal(state.units[0].level, 3);
  assert.equal(state.funds, 500 - upg1Cost - upg2Cost);

  // Reject Lv.3 -> Lv.4
  assert.equal(upgradeUnit(state, unitId).ok, false);

  // Sell Lv.3 unit -> 70% refund
  const expectedRefund = getUnitSellRefund('alpha-squad', 3);
  assert.equal(
    expectedRefund,
    Math.round(
      (UNIT_MAP['alpha-squad'].deployCost +
        UNIT_MAP['alpha-squad'].upgradeCosts[0] +
        UNIT_MAP['alpha-squad'].upgradeCosts[1]) *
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

  // Fire on an enemy and check cooldown reflects +15% AS: 1 / (1.9 * 1.15)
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

  // Selling neighbor removes concentrated-fire synergy
  const soldNeighbor = sellUnit(afterShot, afterShot.units[1].instanceId).state;
  assert.deepEqual(soldNeighbor.units[0].activeSynergies, []);

  // 2) Thermal Shock: pyro-breacher + cryo-warden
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
  });
  tsState = { ...tsState, enemies: [brute] };
  const tsEvents: string[] = [];
  const afterTs = stepSimulation(tsState, 0.05, DEFAULT_OUTPOST, (ev) => tsEvents.push(ev));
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

  // Place aegis-radar at (0, 4) -> distance 2.0 (>1.85, no link) vs (0, 3) -> distance 1.0 (links!)
  tapState = placeUnit(tapState, 'aegis-radar', 0, 3).state;
  assert.ok(tapState.units[0].activeSynergies.includes('tactical-armor-pierce'));
  const withRadar = stepSimulation({ ...tapState, enemies: [farEnemy] }, 0.05, DEFAULT_OUTPOST);
  // Sniper hits at 92 * 1.25 = 115 damage
  assert.equal(withRadar.units[0].totalDamageDealt, 115);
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
