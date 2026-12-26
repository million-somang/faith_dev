import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  type ActiveEnemy,
  type OutpostUpgrades,
} from '../src/types/steelFront';
import { getMapDefinition, isDeployableTile } from '../src/data/maps';
import { ENEMY_MAP } from '../src/data/enemies';
import { getUnitRepairCost } from '../src/data/units';
import {
  createInitialGameState,
  placeUnit,
  repairUnit,
  sellUnit,
  startNextWave,
  stepSimulation,
  triggerEmergencyRecovery,
  triggerSupportSkill,
  upgradeUnit,
} from '../src/engine/simulator';

const DEFAULT_OUTPOST: OutpostUpgrades = {
  wallDurabilityLv: 0,
  startingFundsLv: 0,
  armyFirepowerLv: 0,
};

function makeEnemy(
  mapId: 's-curve' | 'y-branch',
  enemyId: keyof typeof ENEMY_MAP,
  overrides: Partial<ActiveEnemy> = {}
): ActiveEnemy {
  const def = ENEMY_MAP[enemyId];
  const mapDef = getMapDefinition(mapId);
  const pathIdx = overrides.pathIndex ?? 0;
  const p = mapDef.paths[pathIdx];
  const prog = overrides.pathProgress ?? 1;
  const idx = Math.min(p.length - 1, Math.floor(prog));
  const pt = p[idx];
  return {
    instanceId: overrides.instanceId ?? `reg-${enemyId}`,
    enemyId,
    pathIndex: pathIdx,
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

// ---------------------------------------------------------------------------
// Regression 1: stepSimulation with rawDtSec = NaN must not poison state
// ---------------------------------------------------------------------------
test('Regression: stepSimulation ignores NaN rawDtSec without poisoning simTimeSec or entities', () => {
  const s = startNextWave(createInitialGameState('s-curve', DEFAULT_OUTPOST)).state;
  const next = stepSimulation(s, Number.NaN, DEFAULT_OUTPOST);
  assert.ok(Number.isFinite(next.simTimeSec), `simTimeSec became ${next.simTimeSec}`);
  assert.equal(next.simTimeSec, s.simTimeSec);
  assert.ok(Number.isFinite(next.supportEnergy));
  assert.ok(Number.isFinite(next.score));
});

// ---------------------------------------------------------------------------
// Regression 2: triggerSupportSkill with NaN coordinates must not emit NaN zones/explosions
// ---------------------------------------------------------------------------
test('Regression: triggerSupportSkill sanitizes NaN target coordinates for fx22-airstrike, drop-pod, and ac90-loitering', () => {
  let s = startNextWave(createInitialGameState('s-curve', DEFAULT_OUTPOST)).state;
  s = { ...s, supportEnergy: 100 };

  const air = triggerSupportSkill(s, 'fx22-airstrike', {
    x: Number.NaN,
    y: Number.NaN,
    endX: Number.NaN,
    endY: Number.NaN,
  });
  for (const exp of air.state.explosions) {
    assert.ok(
      Number.isFinite(exp.x) && Number.isFinite(exp.y),
      `fx22-airstrike produced non-finite explosion (${exp.x}, ${exp.y})`
    );
  }

  const ac90 = triggerSupportSkill(s, 'ac90-loitering', { x: Number.NaN, y: Number.NaN });
  for (const zone of ac90.state.activeSupportZones) {
    assert.ok(
      Number.isFinite(zone.x) && Number.isFinite(zone.y),
      `ac90-loitering produced non-finite zone (${zone.x}, ${zone.y})`
    );
  }

  const pod = triggerSupportSkill(s, 'drop-pod', { x: Number.NaN, y: Number.NaN });
  for (const exp of pod.state.explosions) {
    assert.ok(
      Number.isFinite(exp.x) && Number.isFinite(exp.y),
      `drop-pod produced non-finite explosion (${exp.x}, ${exp.y})`
    );
  }
});

// ---------------------------------------------------------------------------
// Regression 3: isDeployableTile / placeUnit with row = NaN must return false, not throw TypeError
// ---------------------------------------------------------------------------
test('Regression: isDeployableTile and placeUnit handle NaN or non-integer row/col safely without throwing', () => {
  assert.equal(isDeployableTile('s-curve', 0, Number.NaN), false);
  assert.equal(isDeployableTile('s-curve', Number.NaN, 1), false);
  assert.equal(isDeployableTile('s-curve', 0, 1.5), false);

  const s = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  const res = placeUnit(s, 'alpha-squad', 0, Number.NaN);
  assert.equal(res.ok, false);
});

// ---------------------------------------------------------------------------
// Regression 4: Omega Spire single-frame burst from Phase 1 directly to <=33% HP must still trigger Phase 2 summon
// ---------------------------------------------------------------------------
test('Regression: omega-spire Phase 1 -> <=33% HP burst still triggers Phase 2 minion summon without skipping', () => {
  const baseHp = ENEMY_MAP['omega-spire'].baseHp; // 3400
  let s = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  s = {
    ...s,
    status: 'playing',
    waveActive: true,
    supportEnergy: 100,
    enemies: [
      makeEnemy('s-curve', 'omega-spire', {
        hp: Math.round(baseHp * 0.36), // 1224 (>33%, still Phase 1)
        shield: 0,
        bossPhase: 1,
        spawnedMinionsAtHalfHp: false,
        x: 2.5,
        y: 1.5,
      }),
    ],
  };

  s = triggerSupportSkill(s, 'fx22-airstrike', { x: 2.0, y: 1.5, endX: 3.0, endY: 1.5 }).state;
  s = triggerSupportSkill(s, 'satellite-emp', { x: 3, y: 4 }).state;

  const afterStep = stepSimulation(s, 0.05, DEFAULT_OUTPOST);
  const omega = afterStep.enemies.find((e) => e.enemyId === 'omega-spire')!;
  assert.equal(omega.bossPhase, 3);
  assert.equal(omega.spawnedMinionsAtHalfHp, true);
  assert.equal(afterStep.enemies.length, 4, 'Omega Spire must summon 3 minions even when bursted past 66% straight into Phase 3');
});

// ---------------------------------------------------------------------------
// Regression 5: Shield Weaver shield grant must persist for earlier-indexed allies and itself
// ---------------------------------------------------------------------------
test('Regression: shield-weaver shield grant applies to earlier-indexed allies and shield-weaver itself', () => {
  let s = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  s = {
    ...s,
    status: 'playing',
    waveActive: true,
    enemies: [
      makeEnemy('s-curve', 'skitterling', {
        instanceId: 'e-earlier',
        x: 2.5,
        y: 1.5,
        shield: 0,
        maxShield: 0,
      }),
      makeEnemy('s-curve', 'shield-weaver', {
        instanceId: 'e-weaver',
        x: 2.5,
        y: 1.5,
        shield: 0,
        maxShield: 130,
        abilityTimerSec: 0.01,
      }),
      makeEnemy('s-curve', 'skitterling', {
        instanceId: 'e-later',
        x: 2.5,
        y: 1.5,
        shield: 0,
        maxShield: 0,
      }),
    ],
  };

  const after = stepSimulation(s, 0.05, DEFAULT_OUTPOST);
  const earlier = after.enemies.find((e) => e.instanceId === 'e-earlier')!;
  const weaver = after.enemies.find((e) => e.instanceId === 'e-weaver')!;
  const later = after.enemies.find((e) => e.instanceId === 'e-later')!;

  assert.ok(later.shield > 0, 'later ally should receive shield');
  assert.ok(earlier.shield > 0, 'earlier ally must also receive shield');
  assert.ok(weaver.shield > 0, 'shield-weaver itself must retain granted shield');
});

// ---------------------------------------------------------------------------
// Regression 6: normalizeMetaState must use own-property checks (Object.hasOwn), not `in` operator
// ---------------------------------------------------------------------------
test('Regression: useSteelFrontGame normalizeMetaState does not accept Object.prototype keys via `in` operator', () => {
  const hookSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, '../src/hooks/useSteelFrontGame.ts'),
    'utf8'
  );
  assert.equal(
    /\bid\s+in\s+UNIT_MAP\b/.test(hookSrc),
    false,
    'useSteelFrontGame.ts must use Object.hasOwn(UNIT_MAP, id) instead of `id in UNIT_MAP`'
  );
  assert.equal(
    /\bid\s+in\s+SUPPORT_MAP\b/.test(hookSrc),
    false,
    'useSteelFrontGame.ts must use Object.hasOwn(SUPPORT_MAP, id) instead of `id in SUPPORT_MAP`'
  );
});

// ---------------------------------------------------------------------------
// Regression 7: Boss stun clears active telegraph so boss cannot instant-fire after stun
// ---------------------------------------------------------------------------
test('Regression: satellite-emp and emergency recovery clear boss telegraphUntilSec & telegraphTargetUnitId', () => {
  let base = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  base = { ...base, funds: 1000, status: 'playing', waveActive: true, supportEnergy: 100, simTimeSec: 3.0 };
  base = placeUnit(base, 'mk4-sentinel', 0, 1).state;
  const targetId = base.units[0].instanceId;

  const bossTelegraphing = makeEnemy('s-curve', 'avalanche-titan', {
    x: 1.5,
    y: 1.5,
    speedCellsPerSec: 0,
    telegraphUntilSec: 3.4,
    telegraphTargetUnitId: targetId,
    telegraphTargetX: 0.5,
    telegraphTargetY: 1.5,
  });

  const afterEmp = triggerSupportSkill({ ...base, enemies: [bossTelegraphing] }, 'satellite-emp', {
    x: 3,
    y: 4,
  });
  assert.equal(afterEmp.ok, true);
  assert.equal(afterEmp.state.enemies[0].telegraphUntilSec, 0);
  assert.equal(afterEmp.state.enemies[0].telegraphTargetUnitId, null);

  const afterEmergency = triggerEmergencyRecovery({ ...base, enemies: [bossTelegraphing] });
  assert.equal(afterEmergency.ok, true);
  assert.equal(afterEmergency.state.enemies[0].telegraphUntilSec, 0);
  assert.equal(afterEmergency.state.enemies[0].telegraphTargetUnitId, null);
});

// ---------------------------------------------------------------------------
// Regression 8: Sold/destroyed target mid-telegraph resets boss telegraph cleanly
// ---------------------------------------------------------------------------
test('Regression: boss telegraph resets cleanly when target unit is sold mid-telegraph with no fallback in range', () => {
  let s = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  s = { ...s, funds: 1000, status: 'playing', waveActive: true, simTimeSec: 3.0 };
  s = placeUnit(s, 'mk4-sentinel', 0, 1).state;
  const targetId = s.units[0].instanceId;
  s = {
    ...s,
    units: [{ ...s.units[0], cooldownSec: 99 }],
    enemies: [
      makeEnemy('s-curve', 'avalanche-titan', {
        x: 1.5,
        y: 1.5,
        speedCellsPerSec: 0,
        abilityTimerSec: 10,
        lastAttackAtSec: 0,
      }),
    ],
  };

  // Start telegraph
  s = stepSimulation(s, 0.05, DEFAULT_OUTPOST);
  assert.ok(s.enemies[0].telegraphUntilSec > s.simTimeSec);
  assert.equal(s.enemies[0].telegraphTargetUnitId, targetId);

  // Sell target mid-telegraph; no other units exist in range
  s = sellUnit(s, targetId).state;
  assert.equal(s.units.length, 0);

  // Advance past telegraphUntilSec: boss must reset cleanly and update lastAttackAtSec
  for (let i = 0; i < 15; i += 1) {
    s = stepSimulation(s, 0.05, DEFAULT_OUTPOST);
  }
  const boss = s.enemies[0];
  assert.equal(boss.telegraphUntilSec, 0);
  assert.equal(boss.telegraphTargetUnitId, null);
  assert.ok(boss.lastAttackAtSec > 3.0, 'lastAttackAtSec must advance so boss does not get stuck');
});

// ---------------------------------------------------------------------------
// Regression 9: NaN safety on repair, counter-attack, screenShakeIntensity, and destroyed selected unit
// ---------------------------------------------------------------------------
test('Regression: NaN guards on repair/counter-attack/screenShakeIntensity and safe handling of destroyed selected unit', () => {
  let s = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  s = { ...s, funds: 1000, status: 'playing', waveActive: true };
  s = placeUnit(s, 'alpha-squad', 0, 1).state;
  const unit = s.units[0];

  // NaN hp/maxHp on getUnitRepairCost & repairUnit must never produce NaN cost or poison funds
  const nanUnit = { ...unit, hp: Number.NaN };
  assert.equal(getUnitRepairCost(nanUnit), 0);
  const repairNan = repairUnit({ ...s, units: [nanUnit] }, unit.instanceId);
  assert.equal(repairNan.ok, false);
  assert.ok(Number.isFinite(repairNan.state.funds));

  // Poisoned screenShakeIntensity & walkPhase must recover to finite numbers
  const poisonedState = {
    ...s,
    screenShakeIntensity: Number.NaN,
    bossBannerUntilSec: Number.NaN,
    units: [{ ...unit, hp: 5, cooldownSec: 99 }],
    enemies: [
      makeEnemy('s-curve', 'carapace-brute', {
        x: 1.5,
        y: 1.5,
        speedCellsPerSec: 0,
        walkPhase: Number.NaN,
        lastAttackAtSec: -5,
      }),
    ],
  };
  const afterPoison = stepSimulation(poisonedState, 0.05, DEFAULT_OUTPOST);
  assert.ok(Number.isFinite(afterPoison.screenShakeIntensity));
  assert.ok(Number.isFinite(afterPoison.funds));
  assert.ok(Number.isFinite(afterPoison.enemies[0].walkPhase));

  // Destroyed selected unit instanceId: repair/upgrade/sell all reject safely
  assert.equal(afterPoison.units.length, 0);
  assert.equal(repairUnit(afterPoison, unit.instanceId).ok, false);
  assert.equal(upgradeUnit(afterPoison, unit.instanceId).ok, false);
  assert.equal(sellUnit(afterPoison, unit.instanceId).ok, false);
});

// ---------------------------------------------------------------------------
// Regression 10: Burn DOT and AC-90 loitering kills must process handleEnemyDeathsAndSplits
// ---------------------------------------------------------------------------
test('Regression: burn DOT and ac90-loitering kills increment kills, award rewardFunds/energy, and trigger brood-carrier split', () => {
  // 1. Burn DOT lethal tick on brood-carrier (with another enemy alive so wave does not clear)
  let burnState = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  burnState = {
    ...burnState,
    status: 'playing',
    waveActive: true,
    funds: 100,
    supportEnergy: 50,
    kills: 0,
    enemies: [
      makeEnemy('s-curve', 'brood-carrier', {
        instanceId: 'burn-carrier',
        hp: 2,
        shield: 0,
        speedCellsPerSec: 0,
        burnUntilSec: 5.0,
        burnDps: 100,
      }),
      makeEnemy('s-curve', 'carapace-brute', {
        instanceId: 'witness-brute',
        hp: 500,
        speedCellsPerSec: 0,
        pathProgress: 0.1,
      }),
    ],
  };

  const afterBurn = stepSimulation(burnState, 0.05, DEFAULT_OUTPOST);
  assert.equal(afterBurn.kills, 1, 'burn DOT kill must increment kills');
  assert.equal(
    afterBurn.funds,
    100 + ENEMY_MAP['brood-carrier'].rewardFunds,
    'burn DOT kill must award enemy rewardFunds'
  );
  assert.equal(
    afterBurn.enemies.filter((e) => e.enemyId === 'skitterling').length,
    2,
    'brood-carrier killed by burn DOT must split into 2 skitterlings'
  );

  // 2. AC-90 loitering lethal tick on brood-carrier
  let acState = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  acState = {
    ...acState,
    status: 'playing',
    waveActive: true,
    funds: 100,
    supportEnergy: 100,
    kills: 0,
    enemies: [
      makeEnemy('s-curve', 'brood-carrier', {
        instanceId: 'ac-carrier',
        hp: 10,
        shield: 0,
        x: 1.5,
        y: 1.5,
        speedCellsPerSec: 0,
      }),
      makeEnemy('s-curve', 'carapace-brute', {
        instanceId: 'witness-brute-2',
        hp: 500,
        x: 4.5,
        y: 5.5,
        speedCellsPerSec: 0,
        pathProgress: 0.1,
      }),
    ],
  };
  acState = triggerSupportSkill(acState, 'ac90-loitering', { x: 1.5, y: 1.5 }).state;

  const afterAc90 = stepSimulation(acState, 0.05, DEFAULT_OUTPOST);
  assert.equal(afterAc90.kills, 1, 'AC-90 loitering kill must increment kills');
  assert.equal(
    afterAc90.funds,
    100 + ENEMY_MAP['brood-carrier'].rewardFunds,
    'AC-90 loitering kill must award enemy rewardFunds'
  );
  assert.equal(
    afterAc90.enemies.filter((e) => e.enemyId === 'skitterling').length,
    2,
    'brood-carrier killed by AC-90 loitering must split into 2 skitterlings'
  );
});

// ---------------------------------------------------------------------------
// Regression 11: Paused state freezes nextWaveCountdownSec & simTimeSec
// ---------------------------------------------------------------------------
test('Regression: paused status freezes nextWaveCountdownSec and simTimeSec without starting wave', () => {
  const initial = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  const paused = {
    ...initial,
    status: 'paused' as const,
    nextWaveCountdownSec: 4.2,
    simTimeSec: 1.5,
  };

  let cur = paused;
  for (let i = 0; i < 60; i += 1) {
    cur = stepSimulation(cur, 0.1, DEFAULT_OUTPOST);
  }
  assert.equal(cur.status, 'paused');
  assert.equal(cur.waveActive, false);
  assert.equal(cur.nextWaveCountdownSec, 4.2);
  assert.equal(cur.simTimeSec, 1.5);
  assert.equal(cur.waveBannerText, null);
});

// ---------------------------------------------------------------------------
// Regression 12: NaN-guarding on nextWaveCountdownSec, waveBannerUntilSec, simTimeSec
// ---------------------------------------------------------------------------
test('Regression: stepSimulation recovers safely when nextWaveCountdownSec, waveBannerUntilSec, or simTimeSec are NaN', () => {
  const initial = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  const poisoned = {
    ...initial,
    status: 'playing' as const,
    waveActive: true,
    simTimeSec: Number.NaN,
    nextWaveCountdownSec: Number.NaN,
    waveBannerText: 'Wave 1',
    waveBannerUntilSec: Number.NaN,
    enemies: [makeEnemy('s-curve', 'carapace-brute', { speedCellsPerSec: 0 })],
  };

  const after = stepSimulation(poisoned, 0.05, DEFAULT_OUTPOST);
  assert.ok(Number.isFinite(after.simTimeSec), `simTimeSec became ${after.simTimeSec}`);
  assert.ok(
    Number.isFinite(after.nextWaveCountdownSec),
    `nextWaveCountdownSec became ${after.nextWaveCountdownSec}`
  );
  assert.ok(
    Number.isFinite(after.waveBannerUntilSec),
    `waveBannerUntilSec became ${after.waveBannerUntilSec}`
  );
  assert.equal(after.nextWaveCountdownSec, 0);
  assert.equal(after.waveBannerUntilSec, 0);
});

// ---------------------------------------------------------------------------
// Regression 13: public/audio/bgm.json & bgm.mp3 contract
// ---------------------------------------------------------------------------
test('Regression: public/audio/bgm.json points to existing bgm.mp3 asset', () => {
  const bgmPath = path.resolve(import.meta.dirname, '../public/audio/bgm.json');
  const mp3Path = path.resolve(import.meta.dirname, '../public/audio/bgm.mp3');
  const raw = fs.readFileSync(bgmPath, 'utf8');
  const parsed = JSON.parse(raw) as { track: string | null; volume: number };
  assert.deepEqual(parsed, { track: 'bgm.mp3', volume: 0.35 });
  assert.equal(fs.existsSync(mp3Path), true, 'bgm.mp3 must exist in public/audio/');
  const stats = fs.statSync(mp3Path);
  assert.ok(stats.size > 100_000, `bgm.mp3 size too small: ${stats.size}`);
});

// ---------------------------------------------------------------------------
// Regression 14: Mid-flight projectile impact when firing unit is sold/destroyed
// ---------------------------------------------------------------------------
test('Regression: projectile impact resolves cleanly when firing unit is sold mid-flight', () => {
  let s = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  s = { ...s, funds: 1000, status: 'playing', waveActive: true };
  s = placeUnit(s, 'alpha-squad', 0, 1).state;
  const unitId = s.units[0].instanceId;
  s = {
    ...s,
    enemies: [
      makeEnemy('s-curve', 'carapace-brute', {
        x: 1.5,
        y: 1.5,
        hp: 400,
        maxHp: 400,
        speedCellsPerSec: 0,
        lastAttackAtSec: 99,
      }),
    ],
  };

  s = stepSimulation(s, 0.05, DEFAULT_OUTPOST);
  assert.equal(s.projectiles.length, 1);
  assert.equal(s.enemies[0].hp, 400);

  // Sell firing unit while bullet is mid-flight
  s = sellUnit(s, unitId).state;
  assert.equal(s.units.length, 0);

  // Advance until impact: damage applies cleanly without crash or NaN
  for (let i = 0; i < 12; i += 1) {
    s = stepSimulation(s, 0.05, DEFAULT_OUTPOST);
  }
  assert.ok(Number.isFinite(s.enemies[0].hp));
  assert.ok(s.enemies[0].hp < 400);
});

// ---------------------------------------------------------------------------
// Regression 15: Primary target dies before splash/single projectile arrives
// ---------------------------------------------------------------------------
test('Regression: tank-shell still splashes nearby enemies and rifle-bullet handles dead target safely', () => {
  // Tank-shell splash when primary dies mid-flight
  let s = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  s = { ...s, funds: 1000, status: 'playing', waveActive: true };
  s = placeUnit(s, 'mk4-sentinel', 0, 2).state;
  s = {
    ...s,
    units: [{ ...s.units[0], cooldownSec: 0 }],
    enemies: [
      makeEnemy('s-curve', 'skitterling', {
        instanceId: 'primary-dead',
        x: 1.8,
        y: 2.5,
        hp: 100,
        maxHp: 100,
        speedCellsPerSec: 0,
        lastAttackAtSec: 99,
      }),
      makeEnemy('s-curve', 'carapace-brute', {
        instanceId: 'neighbor-alive',
        x: 2.1,
        y: 2.5,
        hp: 500,
        maxHp: 500,
        speedCellsPerSec: 0,
        lastAttackAtSec: 99,
      }),
    ],
  };

  s = stepSimulation(s, 0.05, DEFAULT_OUTPOST);
  assert.equal(s.projectiles[0]?.kind, 'tank-shell');
  // Remove primary target before shell lands
  s = {
    ...s,
    enemies: s.enemies.filter((e) => e.instanceId !== 'primary-dead'),
  };
  for (let i = 0; i < 15; i += 1) {
    s = stepSimulation(s, 0.05, DEFAULT_OUTPOST);
  }
  const neighbor = s.enemies.find((e) => e.instanceId === 'neighbor-alive')!;
  assert.ok(neighbor.hp < 500, 'tank-shell must still splash nearby enemies when primary dies');

  // Single-target rifle-bullet when all targets disappear
  let single = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  single = { ...single, funds: 1000, status: 'playing', waveActive: true };
  single = placeUnit(single, 'alpha-squad', 0, 1).state;
  single = {
    ...single,
    enemies: [
      makeEnemy('s-curve', 'skitterling', {
        instanceId: 'vanish-target',
        x: 1.5,
        y: 1.5,
        hp: 100,
        maxHp: 100,
        speedCellsPerSec: 0,
        lastAttackAtSec: 99,
      }),
    ],
  };
  single = stepSimulation(single, 0.05, DEFAULT_OUTPOST);
  single = { ...single, enemies: [] };
  // Should expire cleanly without throwing
  for (let i = 0; i < 12; i += 1) {
    single = stepSimulation(single, 0.05, DEFAULT_OUTPOST);
  }
  assert.equal(single.projectiles.length, 0);
});

// ---------------------------------------------------------------------------
// Regression 16: NaN or zero durationSec on projectile recovers cleanly
// ---------------------------------------------------------------------------
test('Regression: NaN or zero durationSec on projectile recovers cleanly without poisoning state', () => {
  let s = createInitialGameState('s-curve', DEFAULT_OUTPOST);
  s = {
    ...s,
    status: 'playing',
    waveActive: true,
    enemies: [makeEnemy('s-curve', 'carapace-brute', { speedCellsPerSec: 0, lastAttackAtSec: 99 })],
    projectiles: [
      {
        id: 'proj-nan',
        fromX: 0.5,
        fromY: 1.5,
        toX: 1.5,
        toY: 1.5,
        progress: 0,
        durationSec: Number.NaN,
        colorHex: '#2563EB',
        kind: 'rifle-bullet',
      },
      {
        id: 'proj-zero',
        fromX: 0.5,
        fromY: 1.5,
        toX: 1.5,
        toY: 1.5,
        progress: 0,
        durationSec: 0,
        colorHex: '#2563EB',
        kind: 'rifle-bullet',
      },
    ],
  };

  for (let i = 0; i < 10; i += 1) {
    s = stepSimulation(s, 0.05, DEFAULT_OUTPOST);
    for (const p of s.projectiles) {
      assert.ok(Number.isFinite(p.progress), `projectile progress became ${p.progress}`);
    }
  }
  assert.equal(s.projectiles.length, 0);
});
