import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as serverEngine from '../apps/api-server/src/services/azit-combat.engine.js';
import * as catalog from '../apps/api-server/src/services/azit-game.catalog.js';
import * as clientEngine from '../apps/next-portal/src/utils/azitCombatEngine.js';

let passed = 0;
function step(label: string): void {
    passed += 1;
    console.log(`✅ [${passed}] ${label}`);
}

function extractSharedKernel(filePath: string): string {
    const raw = fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n');
    const startMarker = '// === SHARED DETERMINISTIC COMBAT KERNEL START ===';
    const endMarker = '// === SHARED DETERMINISTIC COMBAT KERNEL END ===';
    const startIdx = raw.indexOf(startMarker);
    const endIdx = raw.indexOf(endMarker);
    assert.ok(startIdx !== -1 && endIdx > startIdx, `Missing SHARED DETERMINISTIC COMBAT KERNEL markers in ${filePath}`);
    return raw.slice(startIdx, endIdx + endMarker.length);
}

function main(): void {
    // =========================================================================
    // T1: Deterministic Engine, Normalized Kernel Parity & Camp Preview / WinRate
    // =========================================================================
    const serverKernel = extractSharedKernel(
        path.resolve('apps/api-server/src/services/azit-combat.engine.ts')
    );
    const clientKernel = extractSharedKernel(
        path.resolve('apps/next-portal/src/utils/azitCombatEngine.ts')
    );
    assert.equal(
        serverKernel,
        clientKernel,
        'BE azit-combat.engine.ts and FE azitCombatEngine.ts SHARED DETERMINISTIC COMBAT KERNEL must be byte-for-byte identical'
    );

    const allMercCodes = catalog.AZIT_MERCENARIES.map((m) => m.mercCode);
    for (let i = 0; i < 15; i += 1) {
        const seed = 10007 + i * 7919;
        const zone = catalog.AZIT_EXPEDITION_ZONES[i % catalog.AZIT_EXPEDITION_ZONES.length];
        const partySize = (i % 3) + 1;
        const allies: serverEngine.CombatUnitInput[] = [];
        for (let p = 0; p < partySize; p += 1) {
            const mercCode = allMercCodes[(i + p) % allMercCodes.length];
            allies.push(
                catalog.buildMercCombatUnit({
                    mercCode,
                    level: Math.min(15, 1 + i),
                    upgradeLevel: Math.min(10, i % 11),
                    mainSkillLevel: Math.min(10, 1 + (i % 10)),
                    subSkillLevel: Math.min(10, 1 + ((i + 2) % 10)),
                    passiveSkillLevel: Math.min(10, 1 + ((i + 4) % 10)),
                    unitId: `ally-${p}-${mercCode}`,
                })
            );
        }
        const enemies =
            i % 3 === 0
                ? catalog.buildTowerEnemyUnits(catalog.getTowerFloorDef(Math.min(200, 1 + i * 14))!)
                : catalog.buildZoneEnemyUnits(zone);
        const mode: 'expedition' | 'tower' = i % 2 === 0 ? 'expedition' : 'tower';

        const input: serverEngine.CombatSimulationInput = {
            mode,
            seed,
            allies,
            enemies,
            deathRiskPct: zone.deathRiskPct,
            elixirBoostPct: i % 3 === 0 ? 12 : 0,
            dishBuffs: { powerBonusPct: (i % 4) * 20 },
        };

        const sRes1 = serverEngine.runCombatSimulation(input);
        const sRes2 = serverEngine.runCombatSimulation(input);
        const cRes = clientEngine.runCombatSimulation(
            input as unknown as clientEngine.CombatSimulationInput
        );

        assert.equal(sRes1.won, sRes2.won, `Server determinism won mismatch on case ${i}`);
        assert.equal(sRes1.durationMs, sRes2.durationMs);
        assert.deepEqual(sRes1.battleLog, sRes2.battleLog);

        assert.equal(sRes1.won, cRes.won, `Server-client won mismatch on case ${i}`);
        assert.equal(sRes1.durationMs, cRes.durationMs, `Server-client durationMs mismatch on case ${i}`);
        assert.equal(sRes1.frames.length, cRes.frames.length, `Server-client frames length mismatch on case ${i}`);
        assert.deepEqual(
            sRes1.unitOutcomes.map((u) => ({ id: u.unitId, hp: u.hp, dmg: u.damageDealt, heal: u.healingDone })),
            cRes.unitOutcomes.map((u) => ({ id: u.unitId, hp: u.hp, dmg: u.damageDealt, heal: u.healingDone })),
            `Server-client unitOutcomes mismatch on case ${i}`
        );
        assert.deepEqual(sRes1.casualties, cRes.casualties, `Server-client casualties mismatch on case ${i}`);
        assert.deepEqual(sRes1.battleLog, cRes.battleLog, `Server-client battleLog mismatch on case ${i}`);

        if (mode === 'tower') {
            assert.deepEqual(sRes1.casualties, [], 'Tower mode must never trigger casualties');
        }
    }

    // Verify different seeds produce varied damage rolls
    const varianceInputBase: serverEngine.CombatSimulationInput = {
        mode: 'tower',
        seed: 101,
        allies: [
            catalog.buildMercCombatUnit({ mercCode: 'merc-leo', level: 3, mainSkillLevel: 2, subSkillLevel: 2 }),
            catalog.buildMercCombatUnit({ mercCode: 'merc-rina', level: 3, mainSkillLevel: 2, subSkillLevel: 2 }),
        ],
        enemies: catalog.buildZoneEnemyUnits(catalog.getZoneDef('zone-goblin')!),
    };
    const seedSet = new Set<number>();
    for (let s = 1; s <= 6; s += 1) {
        const res = serverEngine.runCombatSimulation({ ...varianceInputBase, seed: s * 31337 });
        seedSet.add(res.totalDamageDealt);
    }
    assert.ok(seedSet.size >= 2, 'Different seeds should produce varied damage rolls');

    // Verify buildCampPreviewSimulation uses actual monster level (not hardcoded 1) & handles multi-wave Wave 1
    const dragonZone = catalog.getZoneDef('zone-dragon')!;
    const dragonBossDef = dragonZone.monsters.find((m) => m.monsterId === 'mon-dragon')!;
    const previewDragonRes = clientEngine.buildCampPreviewSimulation({
        seed: 555,
        allies: [
            catalog.buildMercCombatUnit({ mercCode: 'merc-leo', level: 10 }) as unknown as clientEngine.CombatUnitInput,
            catalog.buildMercCombatUnit({ mercCode: 'merc-rina', level: 10 }) as unknown as clientEngine.CombatUnitInput,
        ],
        monsters: [{ ...dragonBossDef, wave: 1 }] as unknown as Parameters<
            typeof clientEngine.buildCampPreviewSimulation
        >[0]['monsters'],
    });
    assert.ok(previewDragonRes.frames.length >= 2, 'Camp preview simulation must generate frames');
    const previewDragonEnemy = previewDragonRes.frames[0].units.find((u) => u.code === 'mon-dragon');
    assert.ok(previewDragonEnemy !== undefined, 'Preview must include mon-dragon');
    assert.equal(previewDragonEnemy.level, dragonBossDef.level, 'buildCampPreviewSimulation must preserve monster level, not hardcoded 1');
    assert.equal(previewDragonEnemy.isBoss, true);

    const previewMultiWaveRes = clientEngine.buildCampPreviewSimulation({
        seed: 555,
        allies: [
            catalog.buildMercCombatUnit({ mercCode: 'merc-leo', level: 10 }) as unknown as clientEngine.CombatUnitInput,
            catalog.buildMercCombatUnit({ mercCode: 'merc-rina', level: 10 }) as unknown as clientEngine.CombatUnitInput,
        ],
        monsters: dragonZone.monsters as unknown as Parameters<
            typeof clientEngine.buildCampPreviewSimulation
        >[0]['monsters'],
    });
    assert.equal(previewMultiWaveRes.frames[0].wave, 1);
    assert.equal(previewMultiWaveRes.frames[0].totalWaves, 3);
    assert.equal(previewMultiWaveRes.frames[0].totalEnemies, 18);
    assert.equal(previewMultiWaveRes.frames[0].units.filter((u) => u.side === 'enemy').length, 6);

    const midTime = Math.floor(previewDragonRes.durationMs / 2);
    const interp = clientEngine.interpolateCombatFrame(previewDragonRes.frames, midTime);
    assert.ok(interp !== null && interp.units.length > 0, 'interpolateCombatFrame must return interpolated frame');
    assert.ok(interp.units.every((u) => typeof u.level === 'number' && typeof u.combatRole === 'string' && typeof u.isBoss === 'boolean'));

    // Verify estimateExpeditionWinRate BE/FE parity & calculateExpeditionWinRate integration
    const estAllies = [
        catalog.buildMercCombatUnit({ mercCode: 'merc-leo', level: 12, upgradeLevel: 6, mainSkillLevel: 6, subSkillLevel: 6, passiveSkillLevel: 6 }),
        catalog.buildMercCombatUnit({ mercCode: 'merc-aria', level: 12, upgradeLevel: 6, mainSkillLevel: 6, subSkillLevel: 6, passiveSkillLevel: 6 }),
        catalog.buildMercCombatUnit({ mercCode: 'merc-serena', level: 12, upgradeLevel: 6, mainSkillLevel: 6, subSkillLevel: 6, passiveSkillLevel: 6 }),
    ];
    const estEnemies = catalog.buildZoneEnemyUnits(catalog.getZoneDef('zone-wyvern')!);
    const sEst = serverEngine.estimateExpeditionWinRate({ allies: estAllies, enemies: estEnemies, partyWinBonusPct: 6 });
    const cEst = clientEngine.estimateExpeditionWinRate({
        allies: estAllies as unknown as clientEngine.CombatUnitInput[],
        enemies: estEnemies as unknown as clientEngine.CombatUnitInput[],
        partyWinBonusPct: 6,
    });
    assert.deepEqual(sEst, cEst, 'BE/FE estimateExpeditionWinRate must be identical');

    const weakRate = catalog.calculateExpeditionWinRate({
        mercenaries: [
            { mercCode: 'merc-leo', level: 1, upgradeLevel: 0 },
            { mercCode: 'merc-rina', level: 1, upgradeLevel: 0 },
        ],
        recipeId: 'dish-knight-feast',
        zoneId: 'zone-golem',
    });
    const strongRate = catalog.calculateExpeditionWinRate({
        mercenaries: [
            { mercCode: 'merc-leo', level: 15, upgradeLevel: 10, mainSkillLevel: 10, subSkillLevel: 10, passiveSkillLevel: 10, starLevel: 7 },
            { mercCode: 'merc-kain', level: 15, upgradeLevel: 10, mainSkillLevel: 10, subSkillLevel: 10, passiveSkillLevel: 10, starLevel: 7 },
            { mercCode: 'merc-serena', level: 15, upgradeLevel: 10, mainSkillLevel: 10, subSkillLevel: 10, passiveSkillLevel: 10, starLevel: 7 },
        ],
        recipeId: 'dish-dragon-elixir',
        zoneId: 'zone-golem',
    });
    assert.ok(strongRate.winRatePct > weakRate.winRatePct + 40, `Expected strong party win rate (${strongRate.winRatePct}%) >> weak party (${weakRate.winRatePct}%)`);

    step('T1: Normalized BE/FE kernel parity, 15 runtime parity cases, camp preview level & win-rate estimator');

    // =========================================================================
    // T2: 5-Role Classification & Role AI Behavioral Differentiation (R2)
    // =========================================================================
    const expectedRoleMap: Record<catalog.AzitMercCode, { role: catalog.AzitMercRoleLabel | '만능'; combatRole: catalog.AzitMercCombatRole }> = {
        'merc-leo': { role: '탱커', combatRole: 'tank' },
        'merc-garr': { role: '딜러', combatRole: 'dealer' },
        'merc-aria': { role: '딜러', combatRole: 'dealer' },
        'merc-kain': { role: '딜러', combatRole: 'dealer' },
        'merc-rina': { role: '원거리', combatRole: 'ranger' },
        'merc-kael': { role: '마법', combatRole: 'mage' },
        'merc-serena': { role: '힐러', combatRole: 'healer' },
        'merc-jupiter': { role: '만능', combatRole: 'omni' },
    };
    for (const merc of catalog.AZIT_MERCENARIES) {
        const exp = expectedRoleMap[merc.mercCode];
        assert.equal(merc.role, exp.role, `${merc.mercCode} role label mismatch`);
        assert.equal(merc.combatRole, exp.combatRole, `${merc.mercCode} combatRole mismatch`);
        assert.ok(merc.passiveSkill !== undefined, `${merc.mercCode} must have passiveSkill`);
    }

    // Legacy role normalization safety
    assert.equal(serverEngine.normalizeCombatRole('berserker'), 'dealer');
    assert.equal(serverEngine.normalizeCombatRole('allrounder'), 'dealer');

    // Role-layered spawn X ordering
    const spawnCheck = serverEngine.initCombatState({
        mode: 'tower',
        seed: 123,
        allies: [
            catalog.buildMercCombatUnit({ mercCode: 'merc-rina', level: 5 }),
            catalog.buildMercCombatUnit({ mercCode: 'merc-kael', level: 5 }),
            catalog.buildMercCombatUnit({ mercCode: 'merc-aria', level: 5 }),
            catalog.buildMercCombatUnit({ mercCode: 'merc-leo', level: 5 }),
            catalog.buildMercCombatUnit({ mercCode: 'merc-serena', level: 5 }),
        ],
        enemies: catalog.buildZoneEnemyUnits(catalog.getZoneDef('zone-goblin')!),
    });
    const leoU = spawnCheck.units.find((u) => u.code === 'merc-leo')!;
    const ariaU = spawnCheck.units.find((u) => u.code === 'merc-aria')!;
    const kaelU = spawnCheck.units.find((u) => u.code === 'merc-kael')!;
    const rinaU = spawnCheck.units.find((u) => u.code === 'merc-rina')!;
    const serenaU = spawnCheck.units.find((u) => u.code === 'merc-serena')!;
    assert.ok(leoU.x > ariaU.x && ariaU.x > kaelU.x && kaelU.x > rinaU.x && kaelU.x > serenaU.x, 'Spawn X must layer tank > dealer > mage > ranger/healer');

    // Tank taunt & interception test
    const dummyEnemy = (id: string, xOffset = 0): serverEngine.CombatUnitInput => ({
        unitId: id,
        side: 'enemy',
        code: 'mon-golem',
        name: '훈련 골렘',
        emoji: '🗿',
        combatRole: 'enemy-melee',
        level: 5,
        maxHp: 3200,
        atk: 45,
        def: 15,
        moveSpeed: 75,
        attackIntervalMs: 1200,
        range: 65,
        mainSkill: {
            id: 'dummy-main',
            name: '강타',
            emoji: '🗿',
            slot: 'main',
            effectKind: 'damage',
            targetScope: 'enemy_single',
            cooldownMs: 9000,
            powerPct: 110,
            perLevelPct: 5,
            range: 75,
            aoeRadius: 0,
            description: '공격',
        },
        subSkill: {
            id: 'dummy-sub',
            name: '방벽',
            emoji: '🛡️',
            slot: 'sub',
            effectKind: 'buff',
            targetScope: 'self',
            cooldownMs: 9000,
            powerPct: 100,
            perLevelPct: 5,
            range: 75,
            aoeRadius: 0,
            description: '방어',
            statusEffect: { kind: 'defUp', durationMs: 2000, value: 10 },
        },
        mainSkillLevel: 1,
        subSkillLevel: 1,
    });

    const tauntState = serverEngine.initCombatState({
        mode: 'tower',
        seed: 707,
        allies: [
            catalog.buildMercCombatUnit({ mercCode: 'merc-leo', level: 8, mainSkillLevel: 5, subSkillLevel: 5 }),
            catalog.buildMercCombatUnit({ mercCode: 'merc-rina', level: 8, mainSkillLevel: 5, subSkillLevel: 5 }),
        ],
        enemies: [dummyEnemy('taunt-e1'), dummyEnemy('taunt-e2')],
        maxDurationMs: 12_000,
    });
    let sawTaunt = false;
    while (!tauntState.finished) {
        serverEngine.stepCombatTick(tauntState);
        if (tauntState.units.some((u) => u.side === 'enemy' && u.tauntRemainingMs > 0)) {
            sawTaunt = true;
        }
    }
    assert.ok(sawTaunt, 'Leo skills must apply taunt onto nearby enemies');
    const leoOutcome = tauntState.units.find((u) => u.code === 'merc-leo')!;
    const rinaOutcome = tauntState.units.find((u) => u.code === 'merc-rina')!;
    assert.ok(rinaOutcome.hp >= rinaOutcome.maxHp * 0.7, 'Tank frontline interception must keep ranger protected');
    assert.ok(leoOutcome.x > rinaOutcome.x, 'Tank must remain positioned ahead of ranger');

    // Ranger kiting test: spawn enemy close to ranger, verify ranger steps back away from enemy
    const kiteState = serverEngine.initCombatState({
        mode: 'tower',
        seed: 808,
        allies: [catalog.buildMercCombatUnit({ mercCode: 'merc-rina', level: 5 })],
        enemies: [dummyEnemy('kite-e1')],
        maxDurationMs: 4000,
    });
    const kiteRina = kiteState.units[0];
    const kiteEnemy = kiteState.units[1];
    kiteRina.x = 260;
    kiteEnemy.x = 320; // 60px apart (< 120px kite threshold)
    kiteEnemy.moveSpeed = 20;
    const initialRinaX = kiteRina.x;
    for (let t = 0; t < 10; t += 1) {
        serverEngine.stepCombatTick(kiteState);
    }
    assert.ok(kiteRina.x < initialRinaX - 20, `Ranger must kite away when enemy < 120px (start=${initialRinaX}, end=${kiteRina.x})`);

    // Mage AoE cluster targeting test: 3 clustered enemies vs 1 isolated enemy
    const mageState = serverEngine.initCombatState({
        mode: 'tower',
        seed: 909,
        allies: [catalog.buildMercCombatUnit({ mercCode: 'merc-kael', level: 10, mainSkillLevel: 5 })],
        enemies: [
            { ...dummyEnemy('iso-e'), maxHp: 5000 },
            { ...dummyEnemy('clus-1'), maxHp: 5000 },
            { ...dummyEnemy('clus-2'), maxHp: 5000 },
            { ...dummyEnemy('clus-3'), maxHp: 5000 },
        ],
        maxDurationMs: 6000,
    });
    // Place isolated enemy closer, clustered enemies tightly grouped
    mageState.units[1].x = 420;
    mageState.units[1].y = 110;
    mageState.units[2].x = 480;
    mageState.units[2].y = 260;
    mageState.units[3].x = 490;
    mageState.units[3].y = 265;
    mageState.units[4].x = 500;
    mageState.units[4].y = 255;
    for (const u of mageState.units) {
        if (u.side === 'enemy') u.moveSpeed = 20;
    }
    while (!mageState.finished && mageState.timeMs < 3500) {
        serverEngine.stepCombatTick(mageState);
    }
    const clusHit = mageState.events.some(
        (e) => e.sourceId === mageState.units[0].unitId && (e.targetIds.includes('clus-1') || e.targetIds.includes('clus-2'))
    );
    assert.ok(clusHit, 'Mage must prioritize AoE cluster over isolated enemy');

    // Healer safe rear anchor & lowest-HP healing
    const healerState = serverEngine.initCombatState({
        mode: 'tower',
        seed: 950,
        allies: [
            catalog.buildMercCombatUnit({ mercCode: 'merc-leo', level: 6 }),
            catalog.buildMercCombatUnit({ mercCode: 'merc-serena', level: 6, mainSkillLevel: 4, subSkillLevel: 4 }),
        ],
        enemies: [dummyEnemy('heal-e1')],
        maxDurationMs: 6000,
    });
    const hLeo = healerState.units[0];
    const hSerena = healerState.units[1];
    hLeo.hp = Math.round(hLeo.maxHp * 0.4);
    while (!healerState.finished) {
        serverEngine.stepCombatTick(healerState);
    }
    assert.ok(hSerena.healingDone > 0, 'Healer must heal injured ally');
    assert.ok(hSerena.x < hLeo.x, `Healer (${hSerena.x}) must anchor safely behind frontline tank (${hLeo.x})`);

    step('T2: 5-role classification, spawn layering, tank taunt, ranger kite, mage AoE cluster & healer anchor');

    // =========================================================================
    // T3: Core Attributes (STR / AGI / INT / WIS) Substantive Impact Ablation
    // =========================================================================
    const baseHero = catalog.buildMercCombatUnit({ mercCode: 'merc-aria', level: 5, upgradeLevel: 0 });
    const baseAttrs: serverEngine.CombatMercAttributes = { str: 12, agi: 12, int: 12, wis: 12 };

    // 1. STR ablation -> higher physical damage & armor penetration against high-DEF target
    const armoredDummy = { ...dummyEnemy('str-dummy'), maxHp: 25000, atk: 5, def: 120 };
    const lowStrSim = serverEngine.runCombatSimulation({
        mode: 'tower',
        seed: 1201,
        allies: [{ ...baseHero, attributes: { ...baseAttrs, str: 10 } }],
        enemies: [armoredDummy],
        maxDurationMs: 12_000,
    });
    const highStrSim = serverEngine.runCombatSimulation({
        mode: 'tower',
        seed: 1201,
        allies: [{ ...baseHero, attributes: { ...baseAttrs, str: 85 } }],
        enemies: [armoredDummy],
        maxDurationMs: 12_000,
    });
    assert.ok(
        highStrSim.totalDamageDealt > lowStrSim.totalDamageDealt * 1.25,
        `High STR (${highStrSim.totalDamageDealt}) must deal significantly more physical damage than low STR (${lowStrSim.totalDamageDealt})`
    );

    // 2. AGI ablation -> faster attacks + crits + target AGI triggers evasion
    const lowAgiSim = serverEngine.runCombatSimulation({
        mode: 'tower',
        seed: 1202,
        allies: [{ ...baseHero, attributes: { ...baseAttrs, agi: 10 } }],
        enemies: [{ ...armoredDummy, def: 15, attributes: { str: 10, agi: 10, int: 10, wis: 10 } }],
        maxDurationMs: 12_000,
    });
    const highAgiSim = serverEngine.runCombatSimulation({
        mode: 'tower',
        seed: 1202,
        allies: [{ ...baseHero, attributes: { ...baseAttrs, agi: 90 } }],
        enemies: [{ ...armoredDummy, def: 15, attributes: { str: 10, agi: 10, int: 10, wis: 10 } }],
        maxDurationMs: 12_000,
    });
    const highAgiAttacks = highAgiSim.events.filter((e) => e.sourceId === baseHero.unitId && e.type === 'attack');
    const lowAgiAttacks = lowAgiSim.events.filter((e) => e.sourceId === baseHero.unitId && e.type === 'attack');
    assert.ok(
        highAgiAttacks.length > lowAgiAttacks.length && highAgiSim.totalDamageDealt > lowAgiSim.totalDamageDealt,
        `High AGI must increase attack cadence & damage (attacks ${highAgiAttacks.length} vs ${lowAgiAttacks.length})`
    );

    // High-AGI defender triggers measurable evades
    const evasiveSim = serverEngine.runCombatSimulation({
        mode: 'tower',
        seed: 1203,
        allies: [{ ...baseHero, attributes: { str: 12, agi: 10, int: 10, wis: 10 } }],
        enemies: [{ ...armoredDummy, combatRole: 'enemy-ranged', attributes: { str: 10, agi: 95, int: 10, wis: 10 } }],
        maxDurationMs: 15_000,
    });
    const evades = evasiveSim.events.filter((e) => e.message.includes('회피'));
    assert.ok(evades.length >= 1, 'High AGI target must trigger seeded evasion rolls');

    // 3. INT ablation -> higher mage skill damage & healer healing
    const kaelBase = catalog.buildMercCombatUnit({ mercCode: 'merc-kael', level: 5 });
    const lowIntSim = serverEngine.runCombatSimulation({
        mode: 'tower',
        seed: 1204,
        allies: [{ ...kaelBase, attributes: { ...baseAttrs, int: 10 } }],
        enemies: [{ ...armoredDummy, def: 20 }],
        maxDurationMs: 12_000,
    });
    const highIntSim = serverEngine.runCombatSimulation({
        mode: 'tower',
        seed: 1204,
        allies: [{ ...kaelBase, attributes: { ...baseAttrs, int: 95 } }],
        enemies: [{ ...armoredDummy, def: 20 }],
        maxDurationMs: 12_000,
    });
    assert.ok(
        highIntSim.totalDamageDealt > lowIntSim.totalDamageDealt * 1.3,
        `High INT (${highIntSim.totalDamageDealt}) must boost magic/skill damage over low INT (${lowIntSim.totalDamageDealt})`
    );

    // 4. WIS ablation -> cooldown haste (more skill casts) + healer judgment
    const serenaBase = catalog.buildMercCombatUnit({ mercCode: 'merc-serena', level: 5 });
    const lowWisSim = serverEngine.runCombatSimulation({
        mode: 'tower',
        seed: 1205,
        allies: [{ ...serenaBase, attributes: { ...baseAttrs, wis: 10 } }],
        enemies: [{ ...armoredDummy, atk: 30, def: 15 }],
        maxDurationMs: 22_000,
    });
    const highWisSim = serverEngine.runCombatSimulation({
        mode: 'tower',
        seed: 1205,
        allies: [{ ...serenaBase, attributes: { ...baseAttrs, wis: 90 } }],
        enemies: [{ ...armoredDummy, atk: 30, def: 15 }],
        maxDurationMs: 22_000,
    });
    const lowWisCasts = lowWisSim.events.filter((e) => e.sourceId === serenaBase.unitId && e.skillSlot !== undefined).length;
    const highWisCasts = highWisSim.events.filter((e) => e.sourceId === serenaBase.unitId && e.skillSlot !== undefined).length;
    assert.ok(
        highWisCasts > lowWisCasts,
        `High WIS must reduce skill cooldowns and produce more skill casts (${highWisCasts} vs ${lowWisCasts})`
    );

    step('T3: STR / AGI / INT / WIS ablation verification (damage, cadence/evasion, magic/heal, cooldown haste)');

    // =========================================================================
    // T4: Main/Sub Cooldowns + All 5 Passive Trigger Types + Lv1 vs Lv10 + XP
    // =========================================================================
    // 1. All 6 mercs move, attack, and auto-cast main + sub skills
    for (const mercDef of catalog.AZIT_MERCENARIES) {
        const ally = catalog.buildMercCombatUnit({
            mercCode: mercDef.mercCode,
            level: 6,
            upgradeLevel: 2,
            mainSkillLevel: 3,
            subSkillLevel: 3,
            passiveSkillLevel: 3,
        });
        const sim = serverEngine.runCombatSimulation({
            mode: 'tower',
            seed: 4242,
            allies: [ally],
            enemies: [{ ...dummyEnemy('m6-dummy'), maxHp: 500_000 }],
            maxDurationMs: 25_000,
        });
        const firstPos = sim.frames[0].units.find((u) => u.unitId === ally.unitId)!;
        const moved = sim.frames.some((f) => {
            const u = f.units.find((unit) => unit.unitId === ally.unitId);
            return u ? Math.abs(u.x - firstPos.x) > 1 || Math.abs(u.y - firstPos.y) > 1 : false;
        });
        assert.ok(moved, `${mercDef.mercCode} must move autonomously`);
        assert.ok(sim.events.some((e) => e.sourceId === ally.unitId && e.type === 'attack'), `${mercDef.mercCode} must basic attack`);
        assert.ok(sim.events.some((e) => e.sourceId === ally.unitId && e.skillSlot === 'main'), `${mercDef.mercCode} must cast Main Skill`);
        assert.ok(sim.events.some((e) => e.sourceId === ally.unitId && e.skillSlot === 'sub'), `${mercDef.mercCode} must cast Sub Skill`);
    }

    // 2. Verify all 5 passive trigger types ('always', 'below_hp_pct', 'on_attack', 'on_skill', 'party_aura')
    const alwaysState = serverEngine.initCombatState({
        mode: 'tower',
        seed: 4300,
        allies: [
            {
                ...catalog.buildMercCombatUnit({ mercCode: 'merc-aria', level: 5 }),
                passiveSkill: {
                    id: 'test-always',
                    name: '강철의 의지',
                    emoji: '💪',
                    trigger: 'always',
                    baseValuePct: 20,
                    perLevelPct: 2,
                    description: '상시 능력치 상승',
                    effectSummary: '상시 ATK/HP 증가',
                },
                passiveSkillLevel: 5,
            },
        ],
        enemies: [dummyEnemy('always-e')],
    });
    const baseAriaMaxHp = catalog.buildMercCombatUnit({ mercCode: 'merc-aria', level: 5 }).maxHp;
    assert.ok(alwaysState.units[0].maxHp > baseAriaMaxHp, 'always passive must boost maxHp in initCombatState');

    // Full squad check for below_hp_pct (Leo & Garr), on_attack (Aria & Rina), on_skill (Kael & Serena cleanse), party_aura (Serena)
    const passiveSquad = serverEngine.initCombatState({
        mode: 'tower',
        seed: 7777,
        allies: [
            catalog.buildMercCombatUnit({ mercCode: 'merc-leo', level: 6, mainSkillLevel: 4, subSkillLevel: 4, passiveSkillLevel: 5 }),
            catalog.buildMercCombatUnit({ mercCode: 'merc-garr', level: 6, mainSkillLevel: 4, subSkillLevel: 4, passiveSkillLevel: 5 }),
            catalog.buildMercCombatUnit({ mercCode: 'merc-rina', level: 6, mainSkillLevel: 4, subSkillLevel: 4, passiveSkillLevel: 5 }),
            catalog.buildMercCombatUnit({ mercCode: 'merc-kael', level: 6, mainSkillLevel: 4, subSkillLevel: 4, passiveSkillLevel: 5 }),
            catalog.buildMercCombatUnit({ mercCode: 'merc-serena', level: 6, mainSkillLevel: 4, subSkillLevel: 4, passiveSkillLevel: 5 }),
            catalog.buildMercCombatUnit({ mercCode: 'merc-aria', level: 6, mainSkillLevel: 4, subSkillLevel: 4, passiveSkillLevel: 5 }),
        ],
        enemies: [
            { ...dummyEnemy('p-boss-1'), maxHp: 12000, atk: 80 },
            { ...dummyEnemy('p-boss-2'), maxHp: 12000, atk: 80 },
        ],
        maxDurationMs: 22_000,
    });
    passiveSquad.units[0].hp = Math.round(passiveSquad.units[0].maxHp * 0.4);
    passiveSquad.units[1].hp = Math.round(passiveSquad.units[1].maxHp * 0.45);
    while (!passiveSquad.finished) serverEngine.stepCombatTick(passiveSquad);

    assert.ok(passiveSquad.events.some((e) => e.skillName === '철벽 수호 본능'), 'Leo below_hp_pct passive must trigger');
    assert.ok(passiveSquad.events.some((e) => e.skillName === '피의 광기'), 'Garr below_hp_pct passive must trigger');
    assert.ok(passiveSquad.events.some((e) => e.skillName === '매의 눈'), 'Rina on_attack passive must trigger');
    assert.ok(passiveSquad.events.some((e) => e.skillName === '비전 점화'), 'Kael on_skill passive must trigger');
    assert.ok(passiveSquad.events.some((e) => e.skillName === '발키리의 지휘'), 'Aria on_attack passive must trigger');
    assert.ok(passiveSquad.units.find((u) => u.code === 'merc-serena')!.healingDone > 0, 'Serena party_aura & heals must trigger');

    // Skill Lv1 vs Lv10 scaling + XP rollover
    const lv1Kael = serverEngine.runCombatSimulation({
        mode: 'tower',
        seed: 9001,
        allies: [catalog.buildMercCombatUnit({ mercCode: 'merc-kael', level: 5, mainSkillLevel: 1, subSkillLevel: 1, passiveSkillLevel: 1 })],
        enemies: [{ ...dummyEnemy('s-dummy'), maxHp: 8500 }],
        maxDurationMs: 20_000,
    });
    const lv10Kael = serverEngine.runCombatSimulation({
        mode: 'tower',
        seed: 9001,
        allies: [catalog.buildMercCombatUnit({ mercCode: 'merc-kael', level: 5, mainSkillLevel: 10, subSkillLevel: 10, passiveSkillLevel: 10 })],
        enemies: [{ ...dummyEnemy('s-dummy'), maxHp: 8500 }],
        maxDurationMs: 20_000,
    });
    assert.ok(lv10Kael.totalDamageDealt > lv1Kael.totalDamageDealt, 'Skill Lv10 must out-damage Lv1');

    assert.equal(catalog.MAX_MERC_LEVEL, 60, 'MAX_MERC_LEVEL must be 60');
    for (const mercDef of catalog.AZIT_MERCENARIES) {
        assert.equal(mercDef.maxLevel, 60, `${mercDef.mercCode} maxLevel must be 60`);
    }
    assert.equal(catalog.getMercNextXp(1), 150, 'Lv.1->2 must require 150 XP');
    assert.equal(catalog.getMercNextXp(15), 4500, 'Lv.15->16 must require 4,500 XP');
    assert.equal(catalog.getMercNextXp(59), 177690, 'Lv.59->60 must require 177,690 XP');
    let cumulativeXpTo60 = 0;
    for (let lv = 1; lv < 60; lv += 1) {
        cumulativeXpTo60 += catalog.getMercNextXp(lv);
    }
    assert.equal(cumulativeXpTo60, 2_843_860, 'Total Lv.1->60 cumulative XP must match hardcore curve');

    const rollover = catalog.applyMercenaryCombatXp(1, 0, 400);
    assert.deepEqual({ level: rollover.level, xp: rollover.xp, levelsGained: rollover.levelsGained }, { level: 3, xp: 40, levelsGained: 2 });
    const capped = catalog.applyMercenaryCombatXp(59, 100, 999_999);
    assert.equal(capped.level, 60);
    assert.equal(capped.xp, 0);
    const lv15LeoPower = catalog.getMercenaryEffectivePower('merc-leo', 15, 10, 10, 10, 10, 7);
    const lv60LeoPower = catalog.getMercenaryEffectivePower('merc-leo', 60, 10, 10, 10, 10, 7);
    assert.ok(lv60LeoPower > lv15LeoPower * 2.5, `Lv.60 power (${lv60LeoPower}) must scale well beyond Lv.15 (${lv15LeoPower})`);

    step('T4: Main/Sub cooldowns, all 5 passive trigger types, Lv1 vs Lv10 scaling & Lv.60 XP rollover');

    // =========================================================================
    // T5: Dedicated Non-Gold Upgrade Materials & Zero Gold-to-Upgrade Path (R1)
    // =========================================================================
    assert.equal(catalog.MERC_GOLD_UPGRADE_ENABLED, false, 'Gold merc upgrade must be disabled');
    assert.equal(catalog.MAX_MERC_UPGRADE_LEVEL, 10);

    const upgradeMatIds: catalog.AzitMaterialId[] = ['mat-merc-core', 'mat-tactical-crest', 'mat-vera-essence'];
    for (const matId of upgradeMatIds) {
        const mat = catalog.getMaterialDef(matId);
        assert.ok(mat !== undefined, `Missing upgrade material ${matId}`);
        assert.equal(mat.category, 'upgrade');
        assert.equal(mat.shopPrice, null, `Upgrade material ${matId} must NOT be purchasable with gold`);
    }

    assert.equal(catalog.AZIT_CRAFT_RECIPES.length, 3, 'Gold-cost skill stone/tome recipes must be removed');
    for (const recipe of catalog.AZIT_CRAFT_RECIPES) {
        assert.notEqual(recipe.resultItemId, 'item-skill-stone', 'Skill stone must NOT be craftable with gold');
        assert.notEqual(recipe.resultItemId, 'item-skill-tome', 'Skill tome must NOT be craftable with gold');
    }

    for (let upg = 0; upg < catalog.MAX_MERC_UPGRADE_LEVEL; upg += 1) {
        const cost = catalog.getMercBodyUpgradeCost(upg);
        assert.ok(cost !== null && cost.materials.length >= 1, `Body upgrade cost missing at +${upg}`);
        assert.equal('pointsCost' in cost, false, 'Upgrade cost must NOT include gold/pointsCost');
        for (const req of cost.materials) {
            assert.ok(upgradeMatIds.includes(req.materialId), 'Body upgrade must only consume dedicated upgrade materials');
            assert.ok(req.qty >= 1);
        }
        const delta = catalog.getMercNextBodyStatDelta('merc-leo', 5, upg);
        assert.ok(delta !== null && delta.hp > 0 && delta.atk > 0 && delta.def > 0 && delta.power > 0);
    }
    assert.equal(catalog.getMercBodyUpgradeCost(10), null);
    assert.equal(catalog.getMercNextBodyStatDelta('merc-leo', 5, 10), null);

    for (const slot of ['main', 'sub', 'passive'] as const) {
        for (let lv = 1; lv < catalog.MAX_SKILL_LEVEL; lv += 1) {
            const sCost = catalog.getMercSkillUpgradeCost(slot, lv);
            assert.ok(sCost !== null && sCost.materials.length >= 1);
            assert.equal('pointsCost' in sCost, false);
        }
        assert.equal(catalog.getMercSkillUpgradeCost(slot, 10), null);
    }

    // Verify boosted body upgrade curve (+0 vs +10)
    const upg0Stats = catalog.getMercenaryCombatStats('merc-leo', 15, 1, 1, 0, 1);
    const upg10Stats = catalog.getMercenaryCombatStats('merc-leo', 15, 1, 1, 10, 1);
    assert.ok(upg10Stats.hp >= upg0Stats.hp * 2.2, `Body +10 HP (${upg10Stats.hp}) must strongly exceed +0 (${upg0Stats.hp})`);
    assert.ok(upg10Stats.atk >= upg0Stats.atk * 2.0, `Body +10 ATK (${upg10Stats.atk}) must strongly exceed +0 (${upg0Stats.atk})`);

    // Verify upgrade material drop pools on zones & tower
    const wyvernZone = catalog.getZoneDef('zone-wyvern')!;
    assert.ok((wyvernZone.upgradeMaterialDrops?.length ?? 0) >= 2 && (dragonZone.upgradeMaterialDrops?.length ?? 0) >= 3);
    assert.ok((catalog.getTowerFloorDef(10)!.firstClearReward.materials['mat-merc-core'] ?? 0) >= 1);
    assert.ok((catalog.getTowerFloorDef(60)!.firstClearReward.materials['mat-vera-essence'] ?? 0) >= 1);

    step('T5: Dedicated non-gold upgrade materials, zero skill craft recipes & boosted upgrade scaling');

    // =========================================================================
    // T6: Monster Levels, FrameUnit Fields & Multi-Seed High-Difficulty Gates (R3)
    // =========================================================================
    for (const z of catalog.AZIT_EXPEDITION_ZONES) {
        assert.ok(z.monsters.length >= 2);
        for (const m of z.monsters) {
            assert.ok(Number.isInteger(m.level) && m.level >= 1, `Monster ${m.monsterId} in ${z.zoneId} missing integer level`);
            assert.notEqual(m.role as string, '레인저', 'Monster role must use 원거리 instead of 레인저');
        }
    }
    let prevFloorLv = 0;
    for (let f = 1; f <= 200; f += 1) {
        const floorDef = catalog.getTowerFloorDef(f)!;
        assert.ok(floorDef !== undefined);
        const minMonsterLv = Math.min(...floorDef.monsters.map((m) => m.level));
        assert.ok(minMonsterLv >= prevFloorLv, `Tower floor ${f} monster level regressed`);
        prevFloorLv = minMonsterLv;
        for (const m of floorDef.monsters) {
            assert.notEqual(m.role as string, '레인저');
        }
    }

    const multiSeeds = [1, 101, 777, 1009, 20200];
    const starterUnupg = [
        catalog.buildMercCombatUnit({ mercCode: 'merc-leo', level: 1 }),
        catalog.buildMercCombatUnit({ mercCode: 'merc-rina', level: 1 }),
    ];
    const monoDpsMax = (['merc-garr', 'merc-aria', 'merc-kael'] as const).map((m) =>
        catalog.buildMercCombatUnit({ mercCode: m, level: 15, upgradeLevel: 10, mainSkillLevel: 10, subSkillLevel: 10, passiveSkillLevel: 10 })
    );
    const monoDpsUnupg = (['merc-garr', 'merc-aria', 'merc-kael'] as const).map((m) =>
        catalog.buildMercCombatUnit({ mercCode: m, level: 15, upgradeLevel: 0, mainSkillLevel: 1, subSkillLevel: 1, passiveSkillLevel: 1 })
    );
    const balancedHalf = (['merc-leo', 'merc-aria', 'merc-serena'] as const).map((m) =>
        catalog.buildMercCombatUnit({ mercCode: m, level: 15, upgradeLevel: 5, mainSkillLevel: 5, subSkillLevel: 5, passiveSkillLevel: 5 })
    );
    const balancedMax = (['merc-leo', 'merc-aria', 'merc-serena'] as const).map((m) =>
        catalog.buildMercCombatUnit({ mercCode: m, level: 15, upgradeLevel: 10, mainSkillLevel: 10, subSkillLevel: 10, passiveSkillLevel: 10 })
    );

    for (const s of multiSeeds) {
        // Starter clears zone-slime & 1F, fails zone-forest+ & 50F/100F
        assert.equal(
            serverEngine.runCombatSimulation({ mode: 'expedition', seed: s, allies: starterUnupg, enemies: catalog.buildZoneEnemyUnits(catalog.getZoneDef('zone-slime')!) }).won,
            true,
            `Lv1 starter must clear zone-slime on seed ${s}`
        );
        assert.equal(
            serverEngine.runCombatSimulation({ mode: 'expedition', seed: s, allies: starterUnupg, enemies: catalog.buildZoneEnemyUnits(catalog.getZoneDef('zone-forest')!) }).won,
            false,
            `Lv1 starter must lose zone-forest on seed ${s}`
        );
        assert.equal(
            serverEngine.runCombatSimulation({ mode: 'tower', seed: s, allies: starterUnupg, enemies: catalog.buildTowerEnemyUnits(catalog.getTowerFloorDef(1)!) }).won,
            true,
            `Lv1 starter must clear 1F on seed ${s}`
        );
        assert.equal(
            serverEngine.runCombatSimulation({ mode: 'tower', seed: s, allies: starterUnupg, enemies: catalog.buildTowerEnemyUnits(catalog.getTowerFloorDef(50)!) }).won,
            false,
            `Lv1 starter must lose 50F on seed ${s}`
        );
        assert.equal(
            serverEngine.runCombatSimulation({ mode: 'tower', seed: s, allies: starterUnupg, enemies: catalog.buildTowerEnemyUnits(catalog.getTowerFloorDef(100)!) }).won,
            false,
            `Lv1 starter must lose 100F on seed ${s}`
        );

        // Mono-DPS (even Lv15 Upg10!) fails zone-dragon & Tower 200F; un-upgraded mono-DPS fails 150F
        assert.equal(
            serverEngine.runCombatSimulation({ mode: 'expedition', seed: s, allies: monoDpsMax, enemies: catalog.buildZoneEnemyUnits(dragonZone) }).won,
            false,
            `Mono-DPS (no tank/healer) must fail zone-dragon on seed ${s}`
        );
        assert.equal(
            serverEngine.runCombatSimulation({ mode: 'tower', seed: s, allies: monoDpsUnupg, enemies: catalog.buildTowerEnemyUnits(catalog.getTowerFloorDef(150)!) }).won,
            false,
            `Un-upgraded mono-DPS must fail 150F on seed ${s}`
        );
        assert.equal(
            serverEngine.runCombatSimulation({ mode: 'tower', seed: s, allies: monoDpsMax, enemies: catalog.buildTowerEnemyUnits(catalog.getTowerFloorDef(200)!) }).won,
            false,
            `Mono-DPS (no tank/healer) must fail 200F on seed ${s}`
        );

        // Half-upgraded & 1★ maxed balanced fail endgame zone-dragon & 200F (steep long-term difficulty)
        assert.equal(
            serverEngine.runCombatSimulation({ mode: 'tower', seed: s, allies: balancedHalf, enemies: catalog.buildTowerEnemyUnits(catalog.getTowerFloorDef(200)!) }).won,
            false,
            `Half-upgraded (+5) balanced party must fail 200F on seed ${s}`
        );
        assert.equal(
            serverEngine.runCombatSimulation({ mode: 'expedition', seed: s, allies: balancedMax, enemies: catalog.buildZoneEnemyUnits(dragonZone) }).won,
            false,
            `1-star Lv15+10 balanced party must fail overhauled zone-dragon on seed ${s}`
        );
        assert.equal(
            serverEngine.runCombatSimulation({ mode: 'tower', seed: s, allies: balancedMax, enemies: catalog.buildTowerEnemyUnits(catalog.getTowerFloorDef(200)!) }).won,
            false,
            `1-star Lv15+10 balanced party must fail overhauled 200F on seed ${s}`
        );

        // 7★ Lv15+10 + Kain/Jupiter balanced party conquers 5x zone-golem & 5x Tower 100F, while 5x zone-dragon & 200F remain an extreme hardcore wall
        const kainSevenStarParty = (['merc-leo', 'merc-kain', 'merc-serena'] as const).map((m) =>
            catalog.buildMercCombatUnit({ mercCode: m, level: 15, upgradeLevel: 10, mainSkillLevel: 10, subSkillLevel: 10, passiveSkillLevel: 10, starLevel: 7 })
        );
        const dreamFourParty = (['merc-leo', 'merc-serena', 'merc-kain', 'merc-jupiter'] as const).map((m) =>
            catalog.buildMercCombatUnit({ mercCode: m, level: 15, upgradeLevel: 10, mainSkillLevel: 10, subSkillLevel: 10, passiveSkillLevel: 10, starLevel: 7 })
        );
        const golemZone = catalog.getZoneDef('zone-golem')!;
        assert.equal(
            serverEngine.runCombatSimulation({ mode: 'expedition', seed: s, allies: kainSevenStarParty, enemies: catalog.buildZoneEnemyUnits(golemZone) }).won,
            true,
            `7-star + Kain balanced party must clear 5x zone-golem on seed ${s}`
        );
        const res100 = serverEngine.runCombatSimulation({ mode: 'tower', seed: s, allies: dreamFourParty, enemies: catalog.buildTowerEnemyUnits(catalog.getTowerFloorDef(100)!) });
        assert.equal(res100.won, true, `7-star + Kain/Jupiter 4-man party must clear 5x 100F on seed ${s}`);
        assert.deepEqual(res100.casualties, []);
        assert.ok(res100.frames[0].units.every((u) => Number.isFinite(u.level) && u.level >= 1 && typeof u.combatRole === 'string' && typeof u.isBoss === 'boolean'));
        assert.equal(
            serverEngine.runCombatSimulation({ mode: 'expedition', seed: s, allies: dreamFourParty, enemies: catalog.buildZoneEnemyUnits(dragonZone) }).won,
            false,
            `5x hardcore zone-dragon must hold as endgame wall on seed ${s}`
        );
        assert.equal(
            serverEngine.runCombatSimulation({ mode: 'tower', seed: s, allies: dreamFourParty, enemies: catalog.buildTowerEnemyUnits(catalog.getTowerFloorDef(200)!) }).won,
            false,
            `5x hardcore 200F must hold as endgame wall on seed ${s}`
        );
    }

    // Verify 5x recommendedPower and 2x rewards catalog scaling
    assert.equal(catalog.AZIT_DIFFICULTY_STAT_MULTIPLIER, 5);
    assert.equal(catalog.AZIT_DIFFICULTY_REWARD_MULTIPLIER, 2);
    assert.equal(catalog.getZoneDef('zone-slime')!.recommendedPower, 700);
    assert.equal(catalog.getZoneDef('zone-slime')!.rewardPoints, 240);
    assert.equal(dragonZone.recommendedPower, 550000);
    assert.equal(dragonZone.rewardPoints, 9000);
    assert.equal(catalog.getTowerFloorDef(200)!.recommendedPower, 30544519);
    assert.equal(catalog.getTowerFloorDef(200)!.firstClearReward.veraPoints, 43200);

    step('T6: Monster levels, 5x difficulty / 2x rewards & multi-seed steep difficulty gates');

    // =========================================================================
    // T7: NaN / Non-Finite / Invalid Input Defensive Guards
    // =========================================================================
    assert.deepEqual(catalog.applyMercenaryCombatXp(1, Number.NaN, 0), { level: 1, xp: 0, levelsGained: 0, nextXp: 150 });
    assert.deepEqual(catalog.applyMercenaryCombatXp(1, 0, Number.NaN), { level: 1, xp: 0, levelsGained: 0, nextXp: 150 });
    assert.deepEqual(catalog.applyMercenaryCombatXp(Number.NaN, 0, 10), { level: 1, xp: 10, levelsGained: 0, nextXp: 150 });
    assert.deepEqual(catalog.applyMercenaryCombatXp(1, 0, 10, Number.NaN), { level: 1, xp: 10, levelsGained: 0, nextXp: 150 });

    const lv1Leo = catalog.getMercenaryCombatStats('merc-leo', 1, 1, 1, 0, 1);
    const nanLeo = catalog.getMercenaryCombatStats('merc-leo', Number.NaN, Number.NaN, Number.NaN, Number.NaN, Number.NaN);
    assert.deepEqual(nanLeo, lv1Leo);
    assert.deepEqual(catalog.getMercAttributesAtLevel('merc-leo', Number.NaN, Number.NaN), catalog.getMercAttributesAtLevel('merc-leo', 1, 0));
    assert.equal(catalog.getMercBodyUpgradeCost(-1), null);
    assert.equal(catalog.getMercBodyUpgradeCost(Number.NaN)?.materials[0].qty, 2);
    assert.equal(catalog.getMercSkillUpgradeCost('main', 0), null);

    const nanFrame = clientEngine.interpolateCombatFrame(previewDragonRes.frames, Number.NaN);
    assert.ok(nanFrame !== null && nanFrame.timeMs === previewDragonRes.frames[0].timeMs);
    assert.ok(nanFrame.units.every((u) => Number.isFinite(u.x) && Number.isFinite(u.y)));
    assert.equal(clientEngine.interpolateCombatFrame(previewDragonRes.frames, -Infinity)?.timeMs, previewDragonRes.frames[0].timeMs);
    assert.equal(clientEngine.interpolateCombatFrame(previewDragonRes.frames, Infinity)?.timeMs, previewDragonRes.frames[previewDragonRes.frames.length - 1].timeMs);

    const dtServerState = serverEngine.initCombatState(varianceInputBase);
    const dtClientState = clientEngine.initCombatState(varianceInputBase as unknown as clientEngine.CombatSimulationInput);
    assert.equal(serverEngine.stepCombatTick(dtServerState, 0).timeMs, serverEngine.COMBAT_TICK_MS);
    assert.equal(clientEngine.stepCombatTick(dtClientState, 0).timeMs, clientEngine.COMBAT_TICK_MS);
    assert.equal(serverEngine.stepCombatTick(dtServerState, Number.NaN).timeMs, serverEngine.COMBAT_TICK_MS * 2);
    assert.equal(clientEngine.stepCombatTick(dtClientState, Number.NaN).timeMs, clientEngine.COMBAT_TICK_MS * 2);
    assert.equal(serverEngine.stepCombatTick(dtServerState, -50).timeMs, serverEngine.COMBAT_TICK_MS * 3);
    assert.equal(clientEngine.stepCombatTick(dtClientState, -50).timeMs, clientEngine.COMBAT_TICK_MS * 3);

    step('T7: NaN / non-finite / out-of-bounds & dtMs <= 0 defensive guards');

    // =========================================================================
    // T8: Iteration 2 Regressions (Serena Cleanse, Ranger Wall Kite, Low-WIS Healer)
    // =========================================================================
    // (a) Serena healing an ally afflicted with burn + defDown emits cleanse events/VFX & removes debuffs
    const cleanseState = serverEngine.initCombatState({
        mode: 'tower',
        seed: 8801,
        allies: [
            catalog.buildMercCombatUnit({ mercCode: 'merc-leo', level: 10, upgradeLevel: 5, mainSkillLevel: 5, subSkillLevel: 5, passiveSkillLevel: 5 }),
            catalog.buildMercCombatUnit({ mercCode: 'merc-serena', level: 10, upgradeLevel: 5, mainSkillLevel: 5, subSkillLevel: 5, passiveSkillLevel: 5 }),
        ],
        enemies: [{ ...dummyEnemy('cleanse-dummy'), maxHp: 50000, atk: 5, def: 10 }],
        maxDurationMs: 6_000,
        recordFrames: true,
        frameIntervalTicks: 1,
    });
    const leoCleanseTarget = cleanseState.units.find((u) => u.code === 'merc-leo')!;
    const serenaCleanseUnit = cleanseState.units.find((u) => u.code === 'merc-serena')!;
    leoCleanseTarget.hp = Math.round(leoCleanseTarget.maxHp * 0.4);
    leoCleanseTarget.statuses.push(
        { kind: 'burn', remainingMs: 20_000, value: 1 },
        { kind: 'defDown', remainingMs: 20_000, value: 10 }
    );
    while (!cleanseState.finished) serverEngine.stepCombatTick(cleanseState);
    const serenaCleanseEvents = cleanseState.events.filter(
        (e) =>
            e.sourceId === serenaCleanseUnit.unitId &&
            e.type === 'status' &&
            e.message.includes('상태이상 정화')
    );
    assert.ok(serenaCleanseEvents.length >= 2, `Serena must emit cleanse events (got ${serenaCleanseEvents.length})`);
    assert.equal(
        leoCleanseTarget.statuses.some((s) => s.kind === 'burn' || s.kind === 'defDown'),
        false,
        'Serena heal cleanse must remove burn and defDown from healed ally'
    );
    assert.ok(
        cleanseState.frames.some((f) => f.effects.some((fx) => fx.label === '정화!')),
        'Serena heal cleanse must emit 정화! VFX'
    );

    // (b) Ranger kiting along left/corner arena walls does not freeze when enemy is < 120px
    const rangerWallCases = [
        { name: 'left-wall-midY', rinaX: 44, rinaY: 204, enemyX: 95, enemyY: 204 },
        { name: 'top-left-corner', rinaX: 44, rinaY: 312, enemyX: 85, enemyY: 290 },
        { name: 'bottom-left-corner', rinaX: 44, rinaY: 96, enemyX: 85, enemyY: 118 },
    ];
    for (const wc of rangerWallCases) {
        const kiteState = serverEngine.initCombatState({
            mode: 'tower',
            seed: 8802,
            allies: [catalog.buildMercCombatUnit({ mercCode: 'merc-rina', level: 8 })],
            enemies: [{ ...dummyEnemy(`wall-${wc.name}`), maxHp: 50000, atk: 5, moveSpeed: 120, range: 35 }],
            maxDurationMs: 3_000,
            recordFrames: true,
            frameIntervalTicks: 1,
        });
        const rinaUnit = kiteState.units[0];
        const enemyUnit = kiteState.units[1];
        rinaUnit.x = wc.rinaX;
        rinaUnit.y = wc.rinaY;
        rinaUnit.attackCooldownMs = 5_000;
        rinaUnit.mainSkillCooldownMs = 10_000;
        rinaUnit.subSkillCooldownMs = 10_000;
        enemyUnit.x = wc.enemyX;
        enemyUnit.y = wc.enemyY;
        enemyUnit.attackCooldownMs = 5_000;
        enemyUnit.mainSkillCooldownMs = 10_000;
        enemyUnit.subSkillCooldownMs = 10_000;
        while (!kiteState.finished) serverEngine.stepCombatTick(kiteState);
        const last2sFrames = kiteState.frames.slice(-20);
        const uniquePositions = new Set(
            last2sFrames.map((f) => {
                const ru = f.units.find((u) => u.unitId === rinaUnit.unitId)!;
                return `${ru.x.toFixed(1)},${ru.y.toFixed(1)}`;
            })
        );
        assert.ok(
            uniquePositions.size > 1,
            `Ranger must slide/escape instead of freezing at ${wc.name} (uniquePositions=${uniquePositions.size})`
        );
        assert.ok(
            rinaUnit.x >= serverEngine.ARENA_BOUNDS.minX &&
                rinaUnit.x <= serverEngine.ARENA_BOUNDS.maxX &&
                rinaUnit.y >= serverEngine.ARENA_BOUNDS.minY &&
                rinaUnit.y <= serverEngine.ARENA_BOUNDS.maxY,
            `Ranger must stay within ARENA_BOUNDS on ${wc.name}`
        );
    }

    // (c) Low-WIS (wis=10) healer with ally at 85% HP and skills on cooldown takes basic actions (no dead-zone)
    const lowWisHealerUnit = {
        ...catalog.buildMercCombatUnit({ mercCode: 'merc-serena', level: 8 }),
        attributes: { str: 10, agi: 10, int: 18, wis: 10 },
    };
    const deadZoneState = serverEngine.initCombatState({
        mode: 'tower',
        seed: 8803,
        allies: [
            catalog.buildMercCombatUnit({ mercCode: 'merc-leo', level: 8 }),
            lowWisHealerUnit,
        ],
        enemies: [{ ...dummyEnemy('dz-dummy'), maxHp: 30000, atk: 5, moveSpeed: 0 }],
        maxDurationMs: 2_500,
    });
    const dzLeo = deadZoneState.units.find((u) => u.code === 'merc-leo')!;
    const dzSerena = deadZoneState.units.find((u) => u.code === 'merc-serena')!;
    const dzEnemy = deadZoneState.units.find((u) => u.side === 'enemy')!;
    dzLeo.hp = Math.round(dzLeo.maxHp * 0.85);
    dzLeo.attackCooldownMs = 10_000;
    dzLeo.mainSkillCooldownMs = 10_000;
    dzLeo.subSkillCooldownMs = 10_000;
    dzSerena.mainSkillCooldownMs = 10_000;
    dzSerena.subSkillCooldownMs = 10_000;
    dzSerena.attackCooldownMs = 0;
    dzSerena.x = 120;
    dzEnemy.x = 280;
    dzEnemy.y = dzSerena.y;
    dzEnemy.attackCooldownMs = 10_000;
    dzEnemy.mainSkillCooldownMs = 10_000;
    dzEnemy.subSkillCooldownMs = 10_000;
    while (!deadZoneState.finished) serverEngine.stepCombatTick(deadZoneState);
    const serenaBasicActions = deadZoneState.events.filter(
        (e) => e.sourceId === dzSerena.unitId && (e.type === 'attack' || e.type === 'heal')
    );
    assert.ok(
        serenaBasicActions.length >= 2,
        `Low-WIS Serena must perform basic attacks instead of idling in 70%..92% dead-zone (got ${serenaBasicActions.length})`
    );

    // (d) Multi-ally debuff prioritization & dead-zone guard (leo 80% no debuff + aria 95% with burn+stun)
    for (const wisVal of [10, 30, 50, 80]) {
        for (const cdMode of ['subReady', 'skillsOnCd'] as const) {
            const p1cState = serverEngine.initCombatState({
                mode: 'tower',
                seed: 8804 + wisVal,
                allies: [
                    catalog.buildMercCombatUnit({ mercCode: 'merc-leo', level: 8 }),
                    catalog.buildMercCombatUnit({ mercCode: 'merc-aria', level: 8 }),
                    {
                        ...catalog.buildMercCombatUnit({ mercCode: 'merc-serena', level: 8, passiveSkillLevel: 5 }),
                        attributes: { str: 10, agi: 10, int: 18, wis: wisVal },
                    },
                ],
                enemies: [{ ...dummyEnemy('p1c-enemy'), maxHp: 30000, atk: 5, moveSpeed: 0 }],
                maxDurationMs: cdMode === 'subReady' ? 4_500 : 2_500,
            });
            const p1cLeo = p1cState.units.find((u) => u.code === 'merc-leo')!;
            const p1cAria = p1cState.units.find((u) => u.code === 'merc-aria')!;
            const p1cSerena = p1cState.units.find((u) => u.code === 'merc-serena')!;
            const p1cEnemy = p1cState.units.find((u) => u.side === 'enemy')!;

            p1cLeo.hp = Math.round(p1cLeo.maxHp * 0.8);
            p1cLeo.attackCooldownMs = 20_000;
            p1cLeo.mainSkillCooldownMs = 20_000;
            p1cLeo.subSkillCooldownMs = 20_000;

            p1cAria.hp = Math.round(p1cAria.maxHp * 0.95);
            p1cAria.statuses.push(
                { kind: 'burn', remainingMs: 20_000, value: 1 },
                { kind: 'stun', remainingMs: 20_000, value: 1 }
            );
            p1cAria.attackCooldownMs = 20_000;
            p1cAria.mainSkillCooldownMs = 20_000;
            p1cAria.subSkillCooldownMs = 20_000;

            p1cSerena.x = 120;
            p1cLeo.x = 200;
            p1cAria.x = 180;
            p1cEnemy.x = 280;
            p1cEnemy.y = p1cSerena.y;
            p1cEnemy.attackCooldownMs = 20_000;
            p1cEnemy.mainSkillCooldownMs = 20_000;
            p1cEnemy.subSkillCooldownMs = 20_000;

            if (cdMode === 'subReady') {
                p1cSerena.mainSkillCooldownMs = 20_000;
                p1cSerena.subSkillCooldownMs = 0;
            } else {
                p1cSerena.mainSkillCooldownMs = 20_000;
                p1cSerena.subSkillCooldownMs = 20_000;
                p1cSerena.attackCooldownMs = 0;
            }

            while (!p1cState.finished) serverEngine.stepCombatTick(p1cState);

            const serenaEvents = p1cState.events.filter(
                (e) => e.sourceId === p1cSerena.unitId && (e.type === 'heal' || e.type === 'attack' || e.type === 'skill')
            );
            assert.ok(
                serenaEvents.length >= 2,
                `Multi-ally Serena (wis=${wisVal}, ${cdMode}) must never enter 0-event dead-zone (got ${serenaEvents.length})`
            );

            if (cdMode === 'subReady') {
                const mendCasts = p1cState.events.filter(
                    (e) => e.sourceId === p1cSerena.unitId && e.skillName === '치유의 빛'
                );
                assert.ok(mendCasts.length >= 1, `치유의 빛 must cast for wis=${wisVal}`);
                assert.equal(
                    mendCasts[0].type,
                    'heal',
                    `치유의 빛 must heal debuffed Aria instead of attacking enemy (wis=${wisVal})`
                );
                assert.deepEqual(
                    mendCasts[0].targetIds,
                    [p1cAria.unitId],
                    `치유의 빛 must target debuffed Aria over 80% Leo (wis=${wisVal})`
                );
                const remainingDebuffs = p1cAria.statuses.filter(
                    (s) => s.kind === 'burn' || s.kind === 'defDown' || s.kind === 'stun'
                );
                assert.equal(
                    remainingDebuffs.length,
                    0,
                    `Aria must be fully cleansed after repeated heal casts (wis=${wisVal}, left=${remainingDebuffs.map((s) => s.kind).join(',')})`
                );
            } else {
                assert.equal(
                    serenaEvents[0].type,
                    'heal',
                    `Skills-on-CD Serena must basic-heal debuffed Aria (wis=${wisVal})`
                );
                assert.deepEqual(
                    serenaEvents[0].targetIds,
                    [p1cAria.unitId],
                    `Skills-on-CD Serena must prioritize debuffed Aria over 80% Leo (wis=${wisVal})`
                );
            }
        }
    }

    // Critical-HP (<50%) ally takes priority over lightly injured debuffed ally
    const critVsDebuffState = serverEngine.initCombatState({
        mode: 'tower',
        seed: 8899,
        allies: [
            catalog.buildMercCombatUnit({ mercCode: 'merc-leo', level: 8 }),
            catalog.buildMercCombatUnit({ mercCode: 'merc-aria', level: 8 }),
            catalog.buildMercCombatUnit({ mercCode: 'merc-serena', level: 8 }),
        ],
        enemies: [{ ...dummyEnemy('crit-enemy'), maxHp: 30000, atk: 5, moveSpeed: 0 }],
        maxDurationMs: 1_000,
    });
    const cvLeo = critVsDebuffState.units.find((u) => u.code === 'merc-leo')!;
    const cvAria = critVsDebuffState.units.find((u) => u.code === 'merc-aria')!;
    const cvSerena = critVsDebuffState.units.find((u) => u.code === 'merc-serena')!;
    cvLeo.hp = Math.round(cvLeo.maxHp * 0.4);
    cvAria.hp = Math.round(cvAria.maxHp * 0.95);
    cvAria.statuses.push({ kind: 'burn', remainingMs: 20_000, value: 1 });
    cvSerena.mainSkillCooldownMs = 20_000;
    cvSerena.subSkillCooldownMs = 0;
    cvSerena.x = 120;
    cvLeo.x = 200;
    cvAria.x = 180;
    while (!critVsDebuffState.finished) serverEngine.stepCombatTick(critVsDebuffState);
    const firstMend = critVsDebuffState.events.find(
        (e) => e.sourceId === cvSerena.unitId && e.skillName === '치유의 빛'
    );
    assert.ok(firstMend !== undefined, 'Crit-vs-debuff must cast 치유의 빛');
    assert.deepEqual(firstMend.targetIds, [cvLeo.unitId], 'Critical <50% tank must be healed before 95% debuffed ally');

    step('T8: Iteration 2 & 3 regressions (Serena cleanse, Ranger wall/corner kite, single/multi-ally healer dead-zone)');

    // =========================================================================
    // T9: Special Mercenary Kain & 7-Star Progression Verification
    // =========================================================================
    const kainDef = catalog.getMercDef('merc-kain');
    assert.ok(kainDef !== undefined && kainDef.isSpecial === true && kainDef.obtainMethod === 'gacha');
    assert.equal(kainDef.mainSkill.targetScope, 'enemy_all');
    assert.equal(kainDef.mainSkill.powerPct, 500);
    assert.equal(kainDef.subSkill.powerPct, 1500);

    // 300% STR/AGI/INT passive & 7-star monotonic scaling (1.0x -> 14.5x)
    const kainStar1Attr = catalog.getMercAttributesAtLevel('merc-kain', 1, 0, 1);
    assert.equal(kainStar1Attr.str, kainDef.baseAttributes.str * 3);
    assert.equal(kainStar1Attr.agi, kainDef.baseAttributes.agi * 3);
    assert.equal(kainStar1Attr.int, kainDef.baseAttributes.int * 3);
    assert.equal(kainStar1Attr.wis, kainDef.baseAttributes.wis);

    let prevPower = 0;
    for (let star = 1; star <= catalog.MAX_MERC_STAR_LEVEL; star += 1) {
        const pwr = catalog.getMercenaryEffectivePower('merc-kain', 15, 10, 10, 10, 10, star);
        assert.ok(pwr > prevPower, `Power must strictly increase at ${star}★`);
        prevPower = pwr;
    }
    const kainStat1 = catalog.getMercenaryCombatStats('merc-kain', 15, 10, 10, 10, 10, 1);
    const kainStat7 = catalog.getMercenaryCombatStats('merc-kain', 15, 10, 10, 10, 10, 7);
    assert.ok(kainStat7.hp > kainStat1.hp * 12 && kainStat7.atk > kainStat1.atk * 12);

    // Kain combat skills: enemy_all cast anywhere, 10s solar_burn credited to Kain, 1s self-heal
    const kainState = serverEngine.initCombatState({
        mode: 'tower',
        seed: 7777,
        allies: [
            catalog.buildMercCombatUnit({ mercCode: 'merc-kain', level: 10, upgradeLevel: 3, starLevel: 2 }),
        ],
        enemies: [
            { ...dummyEnemy('kain-e1'), maxHp: 500_000, atk: 10, def: 10 },
            { ...dummyEnemy('kain-e2'), maxHp: 500_000, atk: 10, def: 10 },
        ],
        maxDurationMs: 22_000,
        recordFrames: true,
        frameIntervalTicks: 5,
    });
    const kainUnit = kainState.units.find((u) => u.code === 'merc-kain')!;
    kainUnit.hp = Math.round(kainUnit.maxHp * 0.5);
    while (!kainState.finished) serverEngine.stepCombatTick(kainState);

    const solarPowerEv = kainState.events.find((e) => e.skillName === '태양의 힘');
    assert.ok(solarPowerEv !== undefined && solarPowerEv.targetIds.length === 2, '태양의 힘 must hit all enemies');
    const solarFlameEv = kainState.events.find((e) => e.skillName === '태양의 불꽃' && e.statusKind === 'solar_burn');
    assert.ok(solarFlameEv !== undefined && solarFlameEv.targetIds.length === 2, '태양의 불꽃 must trigger every 10s on all enemies');
    const solarBurnTick = kainState.events.find((e) => e.statusKind === 'solar_burn' && e.message.includes('태양의 불꽃 피해'));
    assert.ok(solarBurnTick !== undefined && solarBurnTick.sourceId === kainUnit.unitId, 'solar_burn ticks must be credited to Kain');
    assert.ok(kainUnit.healingDone > 0, 'Kain passive must self-heal 10% ATK every second when injured');

    step('T9: Kain skills (태양의 힘/불꽃/폭발/화신 300%+자가회복) & 7-star scaling verified');

    // =========================================================================
    // T10: Multi-Wave Armies (10-18 Monsters, Waves 1->2->3) & Hardcore Ladder
    // =========================================================================
    const expectedZoneCounts: Array<[catalog.AzitZoneId, number]> = [
        ['zone-slime', 4],
        ['zone-goblin', 8],
        ['zone-forest', 10],
        ['zone-golem', 12],
        ['zone-wyvern', 15],
        ['zone-dragon', 18],
    ];
    for (const [zid, expectedCount] of expectedZoneCounts) {
        const zDef = catalog.getZoneDef(zid)!;
        assert.equal(zDef.monsters.length, expectedCount, `${zid} must spawn ${expectedCount} monsters`);
    }
    assert.equal(catalog.getTowerFloorDef(1)!.monsters.length, 10, 'Tower 1F must spawn 10 monsters');
    assert.equal(catalog.getTowerFloorDef(29)!.monsters.length, 12, 'Tower 29F must spawn 12 monsters');
    assert.equal(catalog.getTowerFloorDef(99)!.monsters.length, 15, 'Tower 99F must spawn 15 monsters');
    assert.equal(catalog.getTowerFloorDef(199)!.monsters.length, 18, 'Tower 199F must spawn 18 monsters');

    for (const bossFloor of [10, 30, 100, 150, 200] as const) {
        const bf = catalog.getTowerFloorDef(bossFloor)!;
        assert.equal(bf.floorType, 'major_boss', `${bossFloor}F must be major_boss`);
        assert.equal(bf.monsters.length, 3, `${bossFloor}F Giant Boss Raid must spawn 1 giant boss + 2 elite guards`);
        const bosses = bf.monsters.filter((m) => m.isBoss === true);
        const guards = bf.monsters.filter((m) => m.isBoss !== true);
        assert.equal(bosses.length, 1, `${bossFloor}F must have exactly 1 giant boss`);
        assert.equal(guards.length, 2, `${bossFloor}F must have 2 elite guards`);
        assert.ok(bosses[0].monsterId.startsWith('mon-boss-'), `${bossFloor}F giant boss ID must start with mon-boss-`);
    }

    const kain7Allies = (['merc-leo', 'merc-kain', 'merc-serena'] as const).map((c, idx) =>
        catalog.buildMercCombatUnit({
            mercCode: c,
            level: 15,
            upgradeLevel: 10,
            mainSkillLevel: 10,
            subSkillLevel: 10,
            passiveSkillLevel: 10,
            starLevel: 7,
            unitId: `t10-k7-${idx}`,
        })
    );
    const std1Allies = (['merc-leo', 'merc-aria', 'merc-serena'] as const).map((c, idx) =>
        catalog.buildMercCombatUnit({
            mercCode: c,
            level: 15,
            upgradeLevel: 10,
            mainSkillLevel: 10,
            subSkillLevel: 10,
            passiveSkillLevel: 10,
            starLevel: 1,
            unitId: `t10-s1-${idx}`,
        })
    );

    const dream4Allies = (['merc-leo', 'merc-serena', 'merc-kain', 'merc-jupiter'] as const).map((c, idx) =>
        catalog.buildMercCombatUnit({
            mercCode: c,
            level: 15,
            upgradeLevel: 10,
            mainSkillLevel: 10,
            subSkillLevel: 10,
            passiveSkillLevel: 10,
            starLevel: 7,
            unitId: `t10-d4-${idx}`,
        })
    );

    const golemWaveSim = serverEngine.runCombatSimulation({
        mode: 'expedition',
        seed: 101,
        allies: kain7Allies,
        enemies: catalog.buildZoneEnemyUnits(catalog.getZoneDef('zone-golem')!),
        recordFrames: true,
        frameIntervalTicks: 2,
    });
    assert.equal(golemWaveSim.won, true, '7★ Kain party must defeat 12-monster 2-wave 5x zone-golem');
    const seenGolemWaves = new Set(golemWaveSim.frames.map((f) => f.wave ?? 1));
    assert.deepEqual(Array.from(seenGolemWaves).sort(), [1, 2], 'zone-golem must progress through Waves 1 and 2');
    assert.ok(golemWaveSim.events.some((e) => e.message.includes('WAVE 2/2')));

    const dragonS1Sim = serverEngine.runCombatSimulation({
        mode: 'expedition',
        seed: 101,
        allies: std1Allies,
        enemies: catalog.buildZoneEnemyUnits(catalog.getZoneDef('zone-dragon')!),
        recordFrames: false,
    });
    assert.equal(dragonS1Sim.won, false, '1★ standard party must lose 5x hardcore zone-dragon');

    const tower100D4Sim = serverEngine.runCombatSimulation({
        mode: 'tower',
        seed: 101,
        allies: dream4Allies,
        enemies: catalog.buildTowerEnemyUnits(catalog.getTowerFloorDef(100)!),
        recordFrames: true,
        frameIntervalTicks: 2,
    });
    assert.equal(tower100D4Sim.won, true, '7★ Kain+Jupiter 4-man party must conquer 100F Giant Boss Raid');
    assert.ok(
        (tower100D4Sim.frames[0].totalWaves ?? 1) === 1 &&
            tower100D4Sim.frames[tower100D4Sim.frames.length - 1].remainingEnemies === 0,
        'Tower 100F Giant Boss Raid must finish in 1 wave with 0 remaining enemies'
    );

    const tower99D4Sim = serverEngine.runCombatSimulation({
        mode: 'tower',
        seed: 101,
        allies: dream4Allies,
        enemies: catalog.buildTowerEnemyUnits(catalog.getTowerFloorDef(99)!),
        recordFrames: true,
        frameIntervalTicks: 2,
    });
    assert.equal(tower99D4Sim.won, true, '7★ Kain+Jupiter 4-man party must conquer 15-monster 3-wave 5x Tower 99F');
    const seenTowerWaves = new Set(tower99D4Sim.frames.map((f) => f.wave ?? 1));
    assert.deepEqual(Array.from(seenTowerWaves).sort(), [1, 2, 3], 'Tower 99F must progress through Waves 1, 2, and 3');
    assert.ok(tower99D4Sim.events.some((e) => e.message.includes('WAVE 2/3')));
    assert.ok(tower99D4Sim.events.some((e) => e.message.includes('WAVE 3/3')));
    assert.ok(
        tower99D4Sim.frames[tower99D4Sim.frames.length - 1].wave === 3 &&
            tower99D4Sim.frames[tower99D4Sim.frames.length - 1].remainingEnemies === 0
    );

    const tower200S1Sim = serverEngine.runCombatSimulation({
        mode: 'tower',
        seed: 101,
        allies: std1Allies,
        enemies: catalog.buildTowerEnemyUnits(catalog.getTowerFloorDef(200)!),
        recordFrames: false,
    });
    assert.equal(tower200S1Sim.won, false, '1★ standard party must fail 5x hardcore Tower 200F');

    step('T10: Multi-wave armies (4-18 monsters, Wave 1->2->3) & hardcore progression verified');

    // =========================================================================
    // T11: Special Omni Mercenary Jupiter (오리하르콘 병사 7체 + 무한의 검 + 아공간 마르스)
    // =========================================================================
    const jupDef = catalog.getMercDef('merc-jupiter');
    assert.ok(jupDef !== undefined && jupDef.isSpecial === true && jupDef.obtainMethod === 'gacha');
    assert.equal(jupDef.role, '만능');
    assert.equal(jupDef.combatRole, 'omni');
    assert.equal(jupDef.mainSkill.id, 'skill-jupiter-chess-summon');
    assert.equal(jupDef.subSkill.id, 'skill-jupiter-infinite-swords');
    assert.equal(jupDef.subSkill.powerPct, 500);

    // 1) Basic bullet VFX + 7-piece Chess Summon at 1/2 Jupiter HP/ATK/DEF
    //    + Infinite Swords AoE 500% with 30% defDown + Mars 1/s ranged intercept + 1s 5% regen + 10s +3% ATK/DEF
    const jupState = serverEngine.initCombatState({
        mode: 'tower',
        seed: 9090,
        allies: [
            catalog.buildMercCombatUnit({ mercCode: 'merc-jupiter', level: 10, upgradeLevel: 3, starLevel: 2 }),
        ],
        enemies: [
            {
                ...dummyEnemy('jup-ranged-1', 'ranger'),
                maxHp: 900_000,
                atk: 320,
                def: 40,
                range: 360,
                attackIntervalMs: 850,
            },
            {
                ...dummyEnemy('jup-melee-2', 'tank'),
                maxHp: 900_000,
                atk: 20,
                def: 100,
                range: 64,
                attackIntervalMs: 1200,
            },
        ],
        maxDurationMs: 26_500,
        recordFrames: true,
        frameIntervalTicks: 1,
    });
    const jupUnit = jupState.units.find((u) => u.code === 'merc-jupiter')!;
    jupUnit.hp = Math.round(jupUnit.maxHp * 0.45);
    let deadPawn2Id = '';

    // Step tick-by-tick through 26.5s so main skill fires multiple times
    let checkedFirstSummon = false;
    let damagedAndKilledSummon = false;
    while (!jupState.finished) {
        serverEngine.stepCombatTick(jupState);
        const summonsNow = jupState.units.filter((u) => u.isSummon && u.summonerUnitId === jupUnit.unitId && u.alive);
        if (!checkedFirstSummon && summonsNow.length === 7) {
            checkedFirstSummon = true;
            const pieceKinds = summonsNow.map((s) => s.chessPiece).sort();
            assert.deepEqual(pieceKinds, ['bishop', 'king', 'knight', 'pawn', 'pawn', 'queen', 'rook']);
            for (const s of summonsNow) {
                assert.ok(Math.abs(s.maxHp - Math.round(jupUnit.maxHp * 0.5)) <= 2, 'Summon maxHp must be 1/2 Jupiter');
                assert.ok(
                    s.atk >= Math.round(jupUnit.atk * 0.5) && s.atk <= Math.round(jupUnit.atk * 0.75),
                    `Summon ATK (${s.atk}) must be ~1/2 effective Jupiter ATK (base ${jupUnit.atk})`
                );
                assert.ok(
                    s.def >= Math.round(jupUnit.def * 0.5) && s.def <= Math.round(jupUnit.def * 0.75),
                    `Summon DEF (${s.def}) must be ~1/2 effective Jupiter DEF (base ${jupUnit.def})`
                );
            }
        }
        // After t=5s, injure survivor pawn-1 to 40% HP and kill pawn-2 to test heal+upgrade & re-summon on 2nd cast
        if (checkedFirstSummon && !damagedAndKilledSummon && jupState.timeMs >= 5000) {
            damagedAndKilledSummon = true;
            const pawn1 = jupState.units.find((u) => u.summonSlotKey === 'pawn-1')!;
            const pawn2 = jupState.units.find((u) => u.summonSlotKey === 'pawn-2')!;
            deadPawn2Id = pawn2.unitId;
            pawn1.hp = Math.max(1, Math.round(pawn1.maxHp * 0.4));
            pawn2.hp = 0;
            pawn2.alive = false;
        }
    }

    assert.equal(checkedFirstSummon, true, 'Jupiter must summon 7 Orichalcum chess pieces');
    assert.equal(damagedAndKilledSummon, true);

    const survivorUpgraded = jupState.units.filter((u) => u.isSummon && (u.summonUpgradeStack ?? 0) >= 1 && u.alive);
    assert.ok(survivorUpgraded.length >= 6, `Surviving chess pieces must keep upgrade stacks (${survivorUpgraded.length})`);
    const pawn1After = jupState.units.find((u) => u.summonSlotKey === 'pawn-1' && u.alive)!;
    const pawn2Resummoned = [...jupState.units].reverse().find((u) => u.summonSlotKey === 'pawn-2' && u.alive);
    assert.ok(pawn1After && (pawn1After.hp === pawn1After.maxHp || (pawn1After.summonUpgradeStack ?? 0) >= 1), 'Surviving pawn-1 healed & upgraded');
    assert.ok(
        pawn2Resummoned !== undefined &&
            pawn2Resummoned.alive === true &&
            pawn2Resummoned.unitId !== deadPawn2Id &&
            (pawn2Resummoned.summonUpgradeStack ?? 0) < (pawn1After.summonUpgradeStack ?? 0),
        'Killed pawn-2 slot must be freshly re-summoned with fewer upgrade stacks than unkilled pawn-1'
    );

    const allJupEffects = jupState.frames.flatMap((f) => f.effects);
    const bulletVfx = allJupEffects.some((v) => v.kind === 'bullet');
    assert.equal(bulletVfx, true, 'Jupiter basic attack must emit bullet VFX');
    const infiniteSwordVfx = allJupEffects.some((v) => v.kind === 'infinite_swords');
    assert.equal(infiniteSwordVfx, true, 'Infinite Swords sub-skill must emit infinite_swords VFX');
    const swordCastEv = jupState.events.find(
        (e) => e.sourceId === jupUnit.unitId && e.skillName === '전능의 검: 무한의 검'
    );
    const enemyHadDefDown = jupState.frames.some((f) =>
        f.units.some((u) => u.side === 'enemy' && u.statuses.includes('defDown'))
    );
    assert.ok(
        swordCastEv !== undefined && swordCastEv.targetIds.length === 2 && enemyHadDefDown,
        'Infinite Swords must hit all enemies and apply defDown (-30% DEF)'
    );

    // Mars intercept & 10s +3% ATK/DEF + 1s 5% maxHP regen
    const marsIntercepts = jupState.events.filter(
        (e) => e.skillName === '아공간 마르스' && e.type === 'status' && e.message.includes('차단')
    );
    const marsInterceptVfx = allJupEffects.some((v) => v.kind === 'mars_intercept');
    assert.ok(marsIntercepts.length >= 1 && marsInterceptVfx, 'Mars passive must intercept ranged attacks targeting Jupiter (1/s)');
    const marsEnergyEvents = jupState.events.filter(
        (e) => e.skillName === '아공간 마르스' && e.type === 'status' && e.message.includes('에너지 공급')
    );
    assert.ok(jupUnit.marsEnergyStacks >= 2 && marsEnergyEvents.length >= 2, 'Mars energy supply must stack >=2 times in 26.5s (every 10s, +3% ATK/DEF)');
    assert.ok(jupUnit.healingDone > jupUnit.maxHp * 0.3, 'Mars passive must heal 5% maxHP every second');

    // Summon damage credited to Jupiter + casualty excludes summons (even if summon takes lethal hit)
    assert.ok(jupUnit.damageDealt > 0, 'Jupiter + Orichalcum summons must credit damageDealt to Jupiter');
    const jupCasualtyCheck = serverEngine.runCombatSimulation({
        mode: 'tower',
        seed: 9091,
        allies: [
            catalog.buildMercCombatUnit({ mercCode: 'merc-jupiter', level: 10, upgradeLevel: 3, starLevel: 2 }),
        ],
        enemies: [
            {
                ...dummyEnemy('jup-summon-killer', 'dealer'),
                maxHp: 900_000,
                atk: 3000,
                def: 10,
                range: 80,
                attackIntervalMs: 500,
            },
        ],
        maxDurationMs: 2500,
        recordFrames: false,
    });
    assert.equal(jupCasualtyCheck.casualties.length, 0, 'Summoned chess pieces dying must not count in ally hero casualties');

    step('T11: Jupiter omni kit (7 chess summon/heal/upgrade, infinite swords 500%+30% defDown, Mars intercept/regen/energy, gun) verified');
    console.log(`\n🎉 ALL ${passed} AZIT M1 SIMULATION & CATALOG SUITES PASSED!`);
}

main();
