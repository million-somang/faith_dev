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
import {
  createInitialGameState,
  placeUnit,
  startNextWave,
  stepSimulation,
  triggerSupportSkill,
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
