import assert from 'node:assert/strict';
import {
    DEDICATED_MATERIALS,
    GOLD_FORBIDDEN_PAYLOADS,
    asArray,
    asNumber,
    asRecord,
    assertCanvasMultiLayerAndAnimating,
    assertNoHorizontalOverflow,
    assertRule2RootContainer,
    assertUpgradeCostNoGold,
    assertZIndexAboveNav,
    backdateExpedition,
    battleTower,
    claimExpedition,
    clickButtonByText,
    clickModalButtonByText,
    closeOpenModal,
    extractClaimResult,
    extractErrorCode,
    extractFloorMonsterLevel,
    extractMercComputedStats,
    extractTowerResult,
    findCampBattlefieldCanvasSelector,
    findMerc,
    getAzitState,
    getCampBattlefieldContainerText,
    getComputedStatNumber,
    getMaterialQty,
    getTowerFloors,
    hireMercs,
    isMainModule,
    jsonGet,
    jsonPost,
    openAuthedPage,
    openCampFromMinihome,
    openExpeditionModal,
    openMercDetailModal,
    openMercGuildModal,
    openTowerLobbyModal,
    queryDb,
    rawPost,
    runStandaloneTier,
    saveMercGroup,
    seedDish,
    seedLegacyPreOverhaulUser,
    seedMaterial,
    seedUser,
    setMercLevelAndXp,
    setMercStatus,
    setMercUpgradeAndSkills,
    setTowerHighestFloor,
    simulateExpedition,
    sleepMs,
    startExpedition,
    upgradeMercBody,
    upgradeMercSkill,
    waitForText,
    type TestCaseDefinition,
} from './harness.js';

export const tier2Cases: TestCaseDefinition[] = [
    // =========================================================================
    // F1 Boundaries (5 tests)
    // =========================================================================
    {
        id: 'T2-F1-01',
        tier: 2,
        feature: 'F1',
        name: 'Unknown or unhired mercCode rejected cleanly on body & skill upgrade endpoints',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f1-01', points: 5000, azitLevel: 4 });
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.mercCore, 50);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.tacticalCrest, 50);

            for (const code of ['merc-invalid', 'merc-leo']) {
                const rBody = await upgradeMercBody(ctx, user.sessionId, { mercCode: code, mode: 'material' });
                assert.ok(rBody.status === 400 || rBody.status === 404, `Expected 400/404 for ${code} body, got ${rBody.status}`);
                const rSkill = await upgradeMercSkill(ctx, user.sessionId, { mercCode: code, skillSlot: 'main' });
                assert.ok(rSkill.status === 400 || rSkill.status === 404, `Expected 400/404 for ${code} skill, got ${rSkill.status}`);
            }
        },
    },
    {
        id: 'T2-F1-02',
        tier: 2,
        feature: 'F1',
        name: 'Malformed or empty JSON body on upgrade endpoints returns 400 (never 500)',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f1-02', points: 5000 });
            const badPayloads = ['', '{bad-json', '[]', '{}'];
            for (const raw of badPayloads) {
                const r1 = await rawPost(ctx.apiBaseUrl, '/api/azit-game/mercenaries/upgrade', user.sessionId, raw);
                assert.equal(r1.status, 400, `Expected 400 on body upgrade with "${raw}", got ${r1.status}`);
                const r2 = await rawPost(ctx.apiBaseUrl, '/api/azit-game/mercenaries/skills/upgrade', user.sessionId, raw);
                assert.equal(r2.status, 400, `Expected 400 on skill upgrade with "${raw}", got ${r2.status}`);
            }
        },
    },
    {
        id: 'T2-F1-03',
        tier: 2,
        feature: 'F1',
        name: 'Invalid skillSlot values rejected with 400 without mutating state',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f1-03', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-leo']);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.tacticalCrest, 10);

            for (const slot of ['ultimate', '', null, 123, 'PASSIVE']) {
                const r = await upgradeMercSkill(ctx, user.sessionId, { mercCode: 'merc-leo', skillSlot: slot });
                assert.equal(r.status, 400, `Expected 400 for skillSlot=${String(slot)}, got ${r.status}`);
            }

            const state = await getAzitState(ctx, user.sessionId);
            assert.equal(getMaterialQty(state, DEDICATED_MATERIALS.tacticalCrest), 10);
        },
    },
    {
        id: 'T2-F1-04',
        tier: 2,
        feature: 'F1',
        name: 'Newly hired Lv1 upgradeLevel=0 merc exposes valid non-negative stat deltas & skill costs',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f1-04', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-serena']);
            const state = await getAzitState(ctx, user.sessionId);
            const serena = findMerc(state, 'merc-serena');
            const delta = asRecord(serena.nextBodyStatDelta);
            for (const [k, v] of Object.entries(delta)) {
                if (typeof v === 'number') {
                    assert.ok(Number.isFinite(v) && v >= 0, `nextBodyStatDelta.${k} invalid: ${v}`);
                }
            }
            const sc = asRecord(serena.skillUpgradeCosts);
            assertUpgradeCostNoGold(sc.main, 'serena.main');
            assertUpgradeCostNoGold(sc.sub, 'serena.sub');
            assertUpgradeCostNoGold(sc.passive, 'serena.passive');
        },
    },
    {
        id: 'T2-F1-05',
        tier: 2,
        feature: 'F1',
        name: 'Switching between different mercenaries Detail modals updates role & skills without stale bleed',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f1-05', points: 10_000, azitLevel: 6 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-serena']);

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '용병 토벌 캠프', 15_000);
                    const leoTxt = await openMercDetailModal(page, 'merc-leo');
                    assert.ok(leoTxt.includes('탱커'), 'First detail modal must show 탱커');
                    await closeOpenModal(page);
                    await sleepMs(200);

                    const serenaTxt = await openMercDetailModal(page, 'merc-serena');
                    assert.ok(serenaTxt.includes('힐러'), 'Second detail modal must show 힐러');
                    assert.ok(!serenaTxt.includes('레오'), 'Second detail modal must not show stale Leo name');
                }
            );
        },
    },

    // =========================================================================
    // F2 Boundaries (5 tests)
    // =========================================================================
    {
        id: 'T2-F2-01',
        tier: 2,
        feature: 'F2',
        name: 'Body upgrade with 0 mat-merc-core rejected (400/409) with zero mutation',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f2-01', points: 50_000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-leo']);
            const stateBefore = await getAzitState(ctx, user.sessionId);
            const pointsBefore = asNumber(stateBefore.veraPoints);
            const res = await upgradeMercBody(ctx, user.sessionId, { mercCode: 'merc-leo', mode: 'material' });
            assert.ok(res.status === 400 || res.status === 409, `Expected 400/409, got ${res.status}`);

            const state = await getAzitState(ctx, user.sessionId);
            assert.equal(asNumber(findMerc(state, 'merc-leo').upgradeLevel), 0);
            assert.equal(asNumber(state.veraPoints), pointsBefore);
        },
    },
    {
        id: 'T2-F2-02',
        tier: 2,
        feature: 'F2',
        name: 'Body upgrade with partial materials (has core, lacks vera-essence) fails atomically without partial deduction',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f2-02', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-leo']);
            setMercUpgradeAndSkills(ctx.dbPath, user.userId, 'merc-leo', { upgradeLevel: 5 });
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.mercCore, 50);
            // mat-vera-essence intentionally 0

            const res = await upgradeMercBody(ctx, user.sessionId, { mercCode: 'merc-leo', mode: 'material' });
            assert.ok(res.status === 400 || res.status === 409, `Expected 400/409 when missing vera-essence, got ${res.status}`);

            const state = await getAzitState(ctx, user.sessionId);
            assert.equal(asNumber(findMerc(state, 'merc-leo').upgradeLevel), 5);
            assert.equal(
                getMaterialQty(state, DEDICATED_MATERIALS.mercCore),
                50,
                'mat-merc-core must NOT be partially deducted when mat-vera-essence is missing'
            );
        },
    },
    {
        id: 'T2-F2-03',
        tier: 2,
        feature: 'F2',
        name: 'Body upgrade gold flag injection returns 403 GOLD_UPGRADE_DISABLED across all payloads',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f2-03', points: 999_999, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-leo']);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.mercCore, 50);

            for (const extra of GOLD_FORBIDDEN_PAYLOADS) {
                const res = await upgradeMercBody(ctx, user.sessionId, { mercCode: 'merc-leo', ...extra });
                assert.equal(res.status, 403, `Expected 403 for payload ${JSON.stringify(extra)}, got ${res.status}: ${res.rawText}`);
                assert.equal(
                    extractErrorCode(res),
                    'GOLD_UPGRADE_DISABLED',
                    `Expected GOLD_UPGRADE_DISABLED for ${JSON.stringify(extra)}, got "${extractErrorCode(res)}"`
                );
            }

            const state = await getAzitState(ctx, user.sessionId);
            assert.equal(asNumber(findMerc(state, 'merc-leo').upgradeLevel), 0);
            assert.equal(getMaterialQty(state, DEDICATED_MATERIALS.mercCore), 50);
        },
    },
    {
        id: 'T2-F2-04',
        tier: 2,
        feature: 'F2',
        name: 'Body upgrade past maxUpgradeLevel (Lv10) rejected without consuming materials',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f2-04', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-leo']);
            const state0 = await getAzitState(ctx, user.sessionId);
            const maxUp = asNumber(findMerc(state0, 'merc-leo').maxUpgradeLevel);

            setMercUpgradeAndSkills(ctx.dbPath, user.userId, 'merc-leo', { upgradeLevel: maxUp });
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.mercCore, 99);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.veraEssence, 99);

            const res = await upgradeMercBody(ctx, user.sessionId, { mercCode: 'merc-leo', mode: 'material' });
            assert.ok(res.status === 400 || res.status === 409, `Expected 400/409 at maxUpgradeLevel, got ${res.status}`);

            const state1 = await getAzitState(ctx, user.sessionId);
            assert.equal(asNumber(findMerc(state1, 'merc-leo').upgradeLevel), maxUp);
            assert.equal(getMaterialQty(state1, DEDICATED_MATERIALS.mercCore), 99);
            assert.equal(getMaterialQty(state1, DEDICATED_MATERIALS.veraEssence), 99);
        },
    },
    {
        id: 'T2-F2-05',
        tier: 2,
        feature: 'F2',
        name: 'Body upgrade rejected (400/409) when mercenary is on expedition or dead',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f2-05', points: 5000, azitLevel: 5 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr']);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.mercCore, 40);

            setMercStatus(ctx.dbPath, user.userId, 'merc-leo', 'expedition');
            setMercStatus(ctx.dbPath, user.userId, 'merc-garr', 'dead');

            const rExp = await upgradeMercBody(ctx, user.sessionId, { mercCode: 'merc-leo', mode: 'material' });
            assert.ok(rExp.status === 400 || rExp.status === 409, `Expected 400/409 for expedition merc, got ${rExp.status}`);

            const rDead = await upgradeMercBody(ctx, user.sessionId, { mercCode: 'merc-garr', mode: 'material' });
            assert.ok(rDead.status === 400 || rDead.status === 409, `Expected 400/409 for dead merc, got ${rDead.status}`);

            const state = await getAzitState(ctx, user.sessionId);
            assert.equal(getMaterialQty(state, DEDICATED_MATERIALS.mercCore), 40);
        },
    },

    // =========================================================================
    // F3 Boundaries (5 tests)
    // =========================================================================
    {
        id: 'T2-F3-01',
        tier: 2,
        feature: 'F3',
        name: 'Skill upgrades (main/sub/passive) with insufficient materials rejected with zero partial deduction',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f3-01', points: 50_000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-kael']);
            // At Lv5 -> Lv6 skill upgrade requires vera-essence; also test 0 materials at Lv1
            for (const slot of ['main', 'sub', 'passive'] as const) {
                const res = await upgradeMercSkill(ctx, user.sessionId, { mercCode: 'merc-kael', skillSlot: slot });
                assert.ok(res.status === 400 || res.status === 409, `Expected 400/409 for ${slot} with 0 mats, got ${res.status}`);
            }

            setMercUpgradeAndSkills(ctx.dbPath, user.userId, 'merc-kael', { passiveSkillLevel: 5 });
            const sLv5 = await getAzitState(ctx, user.sessionId);
            const passiveCost = assertUpgradeCostNoGold(asRecord(findMerc(sLv5, 'merc-kael').skillUpgradeCosts).passive, 'passive');
            const reqEssence = passiveCost.find((m) => m.materialId === DEDICATED_MATERIALS.veraEssence);
            assert.ok(
                reqEssence && reqEssence.qty >= 1,
                `Expected Lv5->Lv6 passive skill upgrade to require ${DEDICATED_MATERIALS.veraEssence}, got ${JSON.stringify(passiveCost)}`
            );

            // Seed sufficient tactical-crest (30) + exact 1-short vera-essence (qty - 1)
            const insufficientEssenceQty = Math.max(0, reqEssence.qty - 1);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.tacticalCrest, 30);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.veraEssence, insufficientEssenceQty);

            const resPartial = await upgradeMercSkill(ctx, user.sessionId, { mercCode: 'merc-kael', skillSlot: 'passive' });
            assert.ok(resPartial.status === 400 || resPartial.status === 409, `Expected 400/409 for partial materials, got ${resPartial.status}`);

            const sAfter = await getAzitState(ctx, user.sessionId);
            assert.equal(getMaterialQty(sAfter, DEDICATED_MATERIALS.tacticalCrest), 30, 'tactical-crest must NOT be partially deducted');
            assert.equal(
                getMaterialQty(sAfter, DEDICATED_MATERIALS.veraEssence),
                insufficientEssenceQty,
                'vera-essence must NOT be partially deducted'
            );
            assert.equal(asNumber(findMerc(sAfter, 'merc-kael').passiveSkillLevel), 5, 'passiveSkillLevel must remain 5');
        },
    },
    {
        id: 'T2-F3-02',
        tier: 2,
        feature: 'F3',
        name: 'Skill upgrade gold flag injection returns 403 GOLD_UPGRADE_DISABLED across all slots & flags',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f3-02', points: 999_999, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-serena']);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.tacticalCrest, 30);

            for (const slot of ['main', 'sub', 'passive'] as const) {
                for (const extra of GOLD_FORBIDDEN_PAYLOADS) {
                    const res = await upgradeMercSkill(ctx, user.sessionId, {
                        mercCode: 'merc-serena',
                        skillSlot: slot,
                        ...extra,
                    });
                    assert.equal(res.status, 403, `Expected 403 for ${slot} + ${JSON.stringify(extra)}, got ${res.status}`);
                    assert.equal(extractErrorCode(res), 'GOLD_UPGRADE_DISABLED');
                }
            }
        },
    },
    {
        id: 'T2-F3-03',
        tier: 2,
        feature: 'F3',
        name: 'Skill upgrade past max skill level rejected for main, sub & passive without material loss',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f3-03', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-rina']);
            const s0 = await getAzitState(ctx, user.sessionId);
            const rina0 = findMerc(s0, 'merc-rina');
            const maxSkill = asNumber(asRecord(rina0.mainSkill).maxLevel);

            setMercUpgradeAndSkills(ctx.dbPath, user.userId, 'merc-rina', {
                mainSkillLevel: maxSkill,
                subSkillLevel: maxSkill,
                passiveSkillLevel: maxSkill,
            });
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.tacticalCrest, 99);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.veraEssence, 99);

            for (const slot of ['main', 'sub', 'passive'] as const) {
                const res = await upgradeMercSkill(ctx, user.sessionId, { mercCode: 'merc-rina', skillSlot: slot });
                assert.ok(res.status === 400 || res.status === 409, `Expected 400/409 at max ${slot} level, got ${res.status}`);
            }

            const s1 = await getAzitState(ctx, user.sessionId);
            assert.equal(getMaterialQty(s1, DEDICATED_MATERIALS.tacticalCrest), 99);
            assert.equal(getMaterialQty(s1, DEDICATED_MATERIALS.veraEssence), 99);
        },
    },
    {
        id: 'T2-F3-04',
        tier: 2,
        feature: 'F3',
        name: 'Skill upgrade rejected (400/409) when mercenary is dead or on expedition',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f3-04', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-kael']);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.tacticalCrest, 30);

            setMercStatus(ctx.dbPath, user.userId, 'merc-leo', 'dead');
            setMercStatus(ctx.dbPath, user.userId, 'merc-kael', 'expedition');

            const rDead = await upgradeMercSkill(ctx, user.sessionId, { mercCode: 'merc-leo', skillSlot: 'passive' });
            assert.ok(rDead.status === 400 || rDead.status === 409);

            const rExp = await upgradeMercSkill(ctx, user.sessionId, { mercCode: 'merc-kael', skillSlot: 'main' });
            assert.ok(rExp.status === 400 || rExp.status === 409);
        },
    },
    {
        id: 'T2-F3-05',
        tier: 2,
        feature: 'F3',
        name: 'Shop buy & Craft endpoints reject all upgrade materials & legacy skill craft recipes',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f3-05', points: 99_999, azitLevel: 10 });
            seedMaterial(ctx.dbPath, user.userId, 'mat-goblin-spice', 50);
            seedMaterial(ctx.dbPath, user.userId, 'mat-forest-honey', 50);
            seedMaterial(ctx.dbPath, user.userId, 'mat-wyvern-jerky', 50);

            for (const itemId of [
                DEDICATED_MATERIALS.mercCore,
                DEDICATED_MATERIALS.tacticalCrest,
                DEDICATED_MATERIALS.veraEssence,
                'item-skill-stone',
                'item-skill-tome',
            ]) {
                const res = await jsonPost(ctx.apiBaseUrl, '/api/azit-game/shop/buy', user.sessionId, { itemId, qty: 1 });
                assert.ok(
                    res.status === 400 || res.status === 403 || res.status === 404,
                    `Shop buy for "${itemId}" must fail, got ${res.status}`
                );
            }

            for (const recipeId of [
                'craft-skill-stone',
                'craft-skill-tome',
                'craft-merc-core',
                'craft-tactical-crest',
                'craft-vera-essence',
            ]) {
                const res = await jsonPost(ctx.apiBaseUrl, '/api/azit-game/craft', user.sessionId, { recipeId, qty: 1 });
                assert.ok(
                    res.status === 400 || res.status === 403 || res.status === 404,
                    `Craft for "${recipeId}" must fail, got ${res.status}`
                );
            }
        },
    },

    // =========================================================================
    // F4 Boundaries (5 tests)
    // =========================================================================
    {
        id: 'T2-F4-01',
        tier: 2,
        feature: 'F4',
        name: 'Legacy user with 0 points & empty Garden resets cleanly without negative balances',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedLegacyPreOverhaulUser(ctx, {
                label: 't2-f4-01',
                points: 0,
                azitLevel: 1,
                legacyMercs: [{ mercCode: 'merc-leo', level: 2 }],
                legacyTowerFloor: 5,
            });
            const state = await getAzitState(ctx, user.sessionId);
            assert.equal(asNumber(state.veraPoints), 0);
            assert.equal(asArray(state.mercenaries).length, 0);
            assert.equal(asNumber(asRecord(state.tower).highestClearedFloor), 0);
        },
    },
    {
        id: 'T2-F4-02',
        tier: 2,
        feature: 'F4',
        name: 'Legacy running expedition & dead merc are invalidated on reset and cannot be claimed',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedLegacyPreOverhaulUser(ctx, {
                label: 't2-f4-02',
                points: 1000,
                legacyMercs: [{ mercCode: 'merc-leo', level: 3, status: 'dead' }],
                legacyRunningExpedition: true,
            });
            const state = await getAzitState(ctx, user.sessionId);
            assert.equal(asArray(state.activeExpeditions).length, 0);
            assert.equal(asArray(state.mercenaries).length, 0);

            const legacyExpId = queryDb(ctx.dbPath, (db) => {
                const row = db
                    .prepare(`SELECT id FROM azit_expeditions WHERE user_id = ? ORDER BY id DESC LIMIT 1`)
                    .get(user.userId) as { id: number } | undefined;
                assert.ok(row && Number.isInteger(row.id) && row.id > 0, 'Expected seeded legacy expedition row');
                return row.id;
            });

            const claimOld = await claimExpedition(ctx, user.sessionId, legacyExpId);
            assert.ok(claimOld.status === 400 || claimOld.status === 404 || claimOld.status === 409);
        },
    },
    {
        id: 'T2-F4-03',
        tier: 2,
        feature: 'F4',
        name: 'Reset preserves Garden/Kitchen/Points even when all 5 legacy camp tables have records',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedLegacyPreOverhaulUser(ctx, {
                label: 't2-f4-03',
                points: 8888,
                azitLevel: 7,
                legacyMercs: [
                    { mercCode: 'merc-leo', level: 9 },
                    { mercCode: 'merc-garr', level: 8 },
                    { mercCode: 'merc-serena', level: 8 },
                ],
                legacyTowerFloor: 50,
                legacyMaterials: { [DEDICATED_MATERIALS.veraEssence]: 20 },
                legacyCrops: { 'crop-pumpkin': 7 },
                legacyDishes: { 'dish-dragon-elixir': { qty: 2, specialQty: 3 } },
                legacyRunningExpedition: true,
            });

            const state = await getAzitState(ctx, user.sessionId);
            assert.equal(asNumber(state.veraPoints), 8888);
            assert.equal(asNumber(asRecord(asRecord(state.garden).harvestCounts)['crop-pumpkin']), 7);
            assert.equal(asNumber(asRecord(state.dishes)['dish-dragon-elixir']), 2);
            assert.equal(asNumber(asRecord(state.specialDishes)['dish-dragon-elixir']), 3);
            assert.equal(asArray(state.mercenaries).length, 0);
            assert.equal(asArray(state.groups).length, 0);
            assert.equal(asArray(state.activeExpeditions).length, 0);
            assert.equal(asNumber(asRecord(state.tower).highestClearedFloor), 0);
            assert.equal(getMaterialQty(state, DEDICATED_MATERIALS.veraEssence), 0);
        },
    },
    {
        id: 'T2-F4-04',
        tier: 2,
        feature: 'F4',
        name: 'Concurrent GET /state requests on legacy user execute reset safely without 500 or lock failure',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedLegacyPreOverhaulUser(ctx, {
                label: 't2-f4-04',
                points: 2000,
                legacyMercs: [{ mercCode: 'merc-leo', level: 5 }],
                legacyTowerFloor: 15,
            });

            const responses = await Promise.all([
                jsonGet(ctx.apiBaseUrl, '/api/azit-game/state', user.sessionId),
                jsonGet(ctx.apiBaseUrl, '/api/azit-game/state', user.sessionId),
                jsonGet(ctx.apiBaseUrl, '/api/azit-game/state', user.sessionId),
            ]);
            for (const r of responses) {
                assert.equal(r.status, 200, `Concurrent GET /state failed: ${r.rawText}`);
                const data = asRecord(r.json.data);
                assert.equal(asArray(data.mercenaries).length, 0);
                assert.equal(asNumber(data.veraPoints), 2000);
            }
        },
    },
    {
        id: 'T2-F4-05',
        tier: 2,
        feature: 'F4',
        name: 'Reset camp in browser mounts zero battlefield canvas when activeExpeditions === 0 & zero mock mercs',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedLegacyPreOverhaulUser(ctx, {
                label: 't2-f4-05',
                points: 1500,
                legacyMercs: [{ mercCode: 'merc-leo', level: 5 }],
                legacyRunningExpedition: true,
            });

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '출정 중인 원정대가 없습니다', 15_000);
                    const canvas = await findCampBattlefieldCanvasSelector(page, 1, 1);
                    assert.equal(canvas, null, 'Reset camp with 0 active expeditions must not mount battlefield canvas');
                }
            );
        },
    },

    // =========================================================================
    // F5 Boundaries (5 tests)
    // =========================================================================
    {
        id: 'T2-F5-01',
        tier: 2,
        feature: 'F5',
        name: 'Duplicate mercCodes in party or group save rejected with 400',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f5-01', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-leo']);

            const rTower = await battleTower(ctx, user.sessionId, {
                floor: 1,
                partyMercCodes: ['merc-leo', 'merc-leo'],
            });
            assert.equal(rTower.status, 400, `Duplicate party in Tower must return 400, got ${rTower.status}`);

            const rGroup = await saveMercGroup(ctx, user.sessionId, 'Dup', ['merc-leo', 'merc-leo']);
            assert.equal(rGroup.status, 400, `Duplicate party in group save must return 400, got ${rGroup.status}`);
        },
    },
    {
        id: 'T2-F5-02',
        tier: 2,
        feature: 'F5',
        name: 'Exceeding maxPartySize in Tower or Expedition rejected with 400',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f5-02', points: 10_000, azitLevel: 5 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr', 'merc-rina', 'merc-serena']);
            seedDish(ctx.dbPath, user.userId, 'dish-carrot-soup', 2);

            const rTower = await battleTower(ctx, user.sessionId, {
                floor: 1,
                partyMercCodes: ['merc-leo', 'merc-garr', 'merc-rina', 'merc-serena'],
            });
            assert.equal(rTower.status, 400, `4-merc Tower party must fail when maxPartySize=3, got ${rTower.status}`);

            const rExp = await startExpedition(ctx, user.sessionId, {
                zoneId: 'zone-slime',
                partyMercCodes: ['merc-leo', 'merc-garr', 'merc-rina', 'merc-serena'],
                dishRecipeId: 'dish-carrot-soup',
            });
            assert.equal(rExp.status, 400, `4-merc Expedition party must fail when maxPartySize=3, got ${rExp.status}`);
        },
    },
    {
        id: 'T2-F5-03',
        tier: 2,
        feature: 'F5',
        name: 'Unhired, dead, or expedition mercenary rejected in Tower & Expedition party',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f5-03', points: 5000, azitLevel: 5 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr']);
            seedDish(ctx.dbPath, user.userId, 'dish-carrot-soup', 2);

            const rUnhired = await battleTower(ctx, user.sessionId, { floor: 1, partyMercCodes: ['merc-kael'] });
            assert.equal(rUnhired.status, 400);

            setMercStatus(ctx.dbPath, user.userId, 'merc-leo', 'dead');
            const rDeadTower = await battleTower(ctx, user.sessionId, { floor: 1, partyMercCodes: ['merc-leo'] });
            assert.ok(rDeadTower.status === 400 || rDeadTower.status === 409);

            setMercStatus(ctx.dbPath, user.userId, 'merc-garr', 'expedition');
            const rExpTower = await battleTower(ctx, user.sessionId, { floor: 1, partyMercCodes: ['merc-garr'] });
            assert.ok(rExpTower.status === 400 || rExpTower.status === 409);

            const rDeadExp = await startExpedition(ctx, user.sessionId, {
                zoneId: 'zone-slime',
                partyMercCodes: ['merc-leo'],
                dishRecipeId: 'dish-carrot-soup',
            });
            assert.ok(rDeadExp.status === 400 || rDeadExp.status === 409);
        },
    },
    {
        id: 'T2-F5-04',
        tier: 2,
        feature: 'F5',
        name: 'Empty partyMercCodes without groupId rejected with 400',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f5-04', points: 5000 });
            const rTower = await battleTower(ctx, user.sessionId, { floor: 1, partyMercCodes: [] });
            assert.equal(rTower.status, 400);

            const rExp = await startExpedition(ctx, user.sessionId, {
                zoneId: 'zone-slime',
                partyMercCodes: [],
                dishRecipeId: 'dish-carrot-soup',
            });
            assert.equal(rExp.status, 400);
        },
    },
    {
        id: 'T2-F5-05',
        tier: 2,
        feature: 'F5',
        name: 'Solo healer on tough floor terminates cleanly in defeat without infinite loop',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f5-05', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-serena']);
            setTowerHighestFloor(ctx.dbPath, user.userId, 19);

            const res = await battleTower(ctx, user.sessionId, { floor: 20, partyMercCodes: ['merc-serena'] });
            assert.equal(res.status, 200);
            const tower = extractTowerResult(res);
            assert.equal(tower.won, false, 'Solo Lv1 healer must lose on 20F');
            assert.ok(tower.durationMs > 0 && tower.durationMs <= 120_000, `Battle durationMs out of bounded range: ${tower.durationMs}`);
        },
    },

    // =========================================================================
    // F6 Boundaries (5 tests)
    // =========================================================================
    {
        id: 'T2-F6-01',
        tier: 2,
        feature: 'F6',
        name: 'All attributes & computedStats remain finite positive numbers (no NaN/Infinity)',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f6-01', points: 10_000, azitLevel: 7 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr', 'merc-aria', 'merc-rina', 'merc-kael', 'merc-serena']);
            const state = await getAzitState(ctx, user.sessionId);

            for (const mRaw of asArray(state.mercenaries)) {
                const m = asRecord(mRaw);
                const attrs = asRecord(m.attributes);
                for (const k of ['str', 'agi', 'int', 'wis']) {
                    const v = asNumber(attrs[k], `attr.${k}`);
                    assert.ok(v >= 1);
                }
                const stats = extractMercComputedStats(m);
                for (const [k, v] of Object.entries(stats)) {
                    if (typeof v === 'number') {
                        assert.ok(Number.isFinite(v) && v >= 0, `Invalid computedStat ${k}=${v}`);
                    }
                }
            }
        },
    },
    {
        id: 'T2-F6-02',
        tier: 2,
        feature: 'F6',
        name: 'Crit, evasion/hit & haste stats stay within safe upper bounds at max upgrade Lv10',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f6-02', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-rina', 'merc-serena']);
            const s0 = await getAzitState(ctx, user.sessionId);
            const maxUp = asNumber(findMerc(s0, 'merc-rina').maxUpgradeLevel);

            for (const c of ['merc-rina', 'merc-serena']) {
                setMercLevelAndXp(ctx.dbPath, user.userId, c, 20, 0);
                setMercUpgradeAndSkills(ctx.dbPath, user.userId, c, {
                    upgradeLevel: maxUp,
                    mainSkillLevel: 5,
                    subSkillLevel: 5,
                    passiveSkillLevel: 5,
                });
            }

            const sMax = await getAzitState(ctx, user.sessionId);
            for (const c of ['merc-rina', 'merc-serena']) {
                const stats = extractMercComputedStats(findMerc(sMax, c));
                const crit = getComputedStatNumber(stats, ['critPct'], c);
                const haste = getComputedStatNumber(stats, ['cooldownHastePct', 'hastePct', 'cdrPct', 'cooldownReductionPct'], c);
                assert.ok(crit >= 0 && crit <= 100, `critPct out of [0,100]: ${crit}`);
                assert.ok(haste >= 0 && haste <= 80, `haste/cdrPct out of [0,80]: ${haste}`);
            }
        },
    },
    {
        id: 'T2-F6-03',
        tier: 2,
        feature: 'F6',
        name: 'Extreme mismatch (Lv1 solo vs 100F boss) terminates cleanly in 0-HP defeat',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f6-03', points: 5000, azitLevel: 7 });
            await hireMercs(ctx, user.sessionId, ['merc-aria']);
            setTowerHighestFloor(ctx.dbPath, user.userId, 99);

            const res = await battleTower(ctx, user.sessionId, { floor: 100, partyMercCodes: ['merc-aria'] });
            assert.equal(res.status, 200);
            const tower = extractTowerResult(res);
            assert.equal(tower.won, false);
            const state = await getAzitState(ctx, user.sessionId);
            assert.equal(findMerc(state, 'merc-aria').status, 'idle');
        },
    },
    {
        id: 'T2-F6-04',
        tier: 2,
        feature: 'F6',
        name: 'POST /expeditions/simulate rejects invalid zoneId or empty partyMercCodes with 400',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f6-04', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-leo']);

            const rBadZone = await simulateExpedition(ctx, user.sessionId, {
                zoneId: 'zone-does-not-exist',
                partyMercCodes: ['merc-leo'],
                dishRecipeId: 'dish-carrot-soup',
            });
            assert.ok(rBadZone.status === 400 || rBadZone.status === 404);

            const rEmptyParty = await simulateExpedition(ctx, user.sessionId, {
                zoneId: 'zone-slime',
                partyMercCodes: [],
                dishRecipeId: 'dish-carrot-soup',
            });
            assert.equal(rEmptyParty.status, 400);
        },
    },
    {
        id: 'T2-F6-05',
        tier: 2,
        feature: 'F6',
        name: 'POST /expeditions/simulate rejects unknown mercCode or invalid dishRecipeId cleanly (no 500)',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f6-05', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-leo']);

            const rBadMerc = await simulateExpedition(ctx, user.sessionId, {
                zoneId: 'zone-slime',
                partyMercCodes: ['merc-unknown'],
                dishRecipeId: 'dish-carrot-soup',
            });
            assert.ok(rBadMerc.status === 400 || rBadMerc.status === 404);

            const rBadDish = await simulateExpedition(ctx, user.sessionId, {
                zoneId: 'zone-slime',
                partyMercCodes: ['merc-leo'],
                dishRecipeId: 'dish-invalid',
            });
            assert.ok(rBadDish.status === 400 || rBadDish.status === 404);
        },
    },

    // =========================================================================
    // F7 Boundaries (5 tests)
    // =========================================================================
    {
        id: 'T2-F7-01',
        tier: 2,
        feature: 'F7',
        name: 'Quick victory before main skill cooldown expires cleanly without negative timer errors',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f7-01', points: 5000, azitLevel: 5 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr', 'merc-kael']);
            for (const c of ['merc-leo', 'merc-garr', 'merc-kael']) {
                setMercUpgradeAndSkills(ctx.dbPath, user.userId, c, { upgradeLevel: 5 });
            }
            const res = await battleTower(ctx, user.sessionId, {
                floor: 1,
                partyMercCodes: ['merc-leo', 'merc-garr', 'merc-kael'],
            });
            assert.equal(res.status, 200);
            const tower = extractTowerResult(res);
            assert.equal(tower.won, true);
        },
    },
    {
        id: 'T2-F7-02',
        tier: 2,
        feature: 'F7',
        name: 'Conditional passive thresholdPct bounded (1..99) when trigger === below_hp_pct',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f7-02', points: 10_000, azitLevel: 7 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr', 'merc-aria', 'merc-rina', 'merc-kael', 'merc-serena']);
            const state = await getAzitState(ctx, user.sessionId);

            for (const mRaw of asArray(state.mercenaries)) {
                const m = asRecord(mRaw);
                const p = asRecord(m.passiveSkill);
                if (p.trigger === 'below_hp_pct') {
                    const pct = asNumber(p.thresholdPct, `${String(m.mercCode)}.passiveSkill.thresholdPct`);
                    assert.ok(pct > 0 && pct < 100, `thresholdPct must be in (0, 100), got ${pct}`);
                }
            }
        },
    },
    {
        id: 'T2-F7-03',
        tier: 2,
        feature: 'F7',
        name: 'All skill cooldowns >= 1000ms and levels stay within [1, maxLevel]',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f7-03', points: 10_000, azitLevel: 7 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr', 'merc-aria', 'merc-rina', 'merc-kael', 'merc-serena']);
            const state = await getAzitState(ctx, user.sessionId);

            for (const mRaw of asArray(state.mercenaries)) {
                const m = asRecord(mRaw);
                const main = asRecord(m.mainSkill);
                const sub = asRecord(m.subSkill);
                assert.ok(asNumber(main.cooldownMs) >= 1000);
                assert.ok(asNumber(sub.cooldownMs) >= 1000);
                assert.ok(asNumber(main.level) >= 1 && asNumber(main.level) <= asNumber(main.maxLevel));
                assert.ok(asNumber(sub.level) >= 1 && asNumber(sub.level) <= asNumber(sub.maxLevel));
                assert.ok(asNumber(m.passiveSkillLevel) >= 1);
            }
        },
    },
    {
        id: 'T2-F7-04',
        tier: 2,
        feature: 'F7',
        name: 'Double claiming an expedition rejects second claim (400/404/409) without double rewards',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f7-04', points: 5000, azitLevel: 5 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr']);
            seedDish(ctx.dbPath, user.userId, 'dish-carrot-soup', 2);

            const startRes = await startExpedition(ctx, user.sessionId, {
                zoneId: 'zone-slime',
                partyMercCodes: ['merc-leo', 'merc-garr'],
                dishRecipeId: 'dish-carrot-soup',
            });
            assert.equal(startRes.status, 200);
            const s1 = await getAzitState(ctx, user.sessionId);
            const expId = asNumber(asRecord(asArray(s1.activeExpeditions)[0]).id);
            backdateExpedition(ctx.dbPath, expId, Date.now() - 5000);

            const c1 = await claimExpedition(ctx, user.sessionId, expId);
            assert.equal(c1.status, 200);
            extractClaimResult(c1);
            const ptsAfterFirst = asNumber((await getAzitState(ctx, user.sessionId)).veraPoints);

            const c2 = await claimExpedition(ctx, user.sessionId, expId);
            assert.ok(c2.status === 400 || c2.status === 404 || c2.status === 409, `Second claim must fail, got ${c2.status}`);
            const ptsAfterSecond = asNumber((await getAzitState(ctx, user.sessionId)).veraPoints);
            assert.equal(ptsAfterSecond, ptsAfterFirst, 'Double claim must not double-grant points');
        },
    },
    {
        id: 'T2-F7-05',
        tier: 2,
        feature: 'F7',
        name: 'Claiming unfinished expedition (endsAtMs > now) rejected with 400/409',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f7-05', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-leo']);
            seedDish(ctx.dbPath, user.userId, 'dish-carrot-soup', 2);

            const startRes = await startExpedition(ctx, user.sessionId, {
                zoneId: 'zone-slime',
                partyMercCodes: ['merc-leo'],
                dishRecipeId: 'dish-carrot-soup',
            });
            assert.equal(startRes.status, 200);
            const s1 = await getAzitState(ctx, user.sessionId);
            const expId = asNumber(asRecord(asArray(s1.activeExpeditions)[0]).id);

            const claimEarly = await claimExpedition(ctx, user.sessionId, expId);
            assert.ok(claimEarly.status === 400 || claimEarly.status === 409, `Early claim must fail, got ${claimEarly.status}`);
        },
    },

    // =========================================================================
    // F8 Boundaries (5 tests)
    // =========================================================================
    {
        id: 'T2-F8-01',
        tier: 2,
        feature: 'F8',
        name: 'Locked Tower floor (highestCleared + 2) rejected with 400/403',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f8-01', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-leo']);

            const res = await battleTower(ctx, user.sessionId, { floor: 2, partyMercCodes: ['merc-leo'] });
            assert.ok(res.status === 400 || res.status === 403, `Expected 400/403 on locked 2F, got ${res.status}`);
        },
    },
    {
        id: 'T2-F8-02',
        tier: 2,
        feature: 'F8',
        name: 'Out-of-range Tower floors (0, -1, 201, 1.5) rejected with 400',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f8-02', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-leo']);

            for (const floor of [0, -1, 201, 1.5]) {
                const res = await battleTower(ctx, user.sessionId, { floor, partyMercCodes: ['merc-leo'] });
                assert.equal(res.status, 400, `Expected 400 for floor=${floor}, got ${res.status}`);
            }
        },
    },
    {
        id: 'T2-F8-03',
        tier: 2,
        feature: 'F8',
        name: 'GET /tower/floors rejects invalid range (from=0, to=201, from > to) with 400',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f8-03', points: 1000 });
            for (const [from, to] of [
                [0, 10],
                [1, 201],
                [20, 10],
            ]) {
                const res = await getTowerFloors(ctx, user.sessionId, from, to);
                assert.equal(res.status, 400, `Expected 400 for from=${from}, to=${to}, got ${res.status}`);
            }
        },
    },
    {
        id: 'T2-F8-04',
        tier: 2,
        feature: 'F8',
        name: 'Tower 0-HP defeat grants penalty-free retry (merc remains idle, floor unchanged)',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f8-04', points: 5000, azitLevel: 7 });
            await hireMercs(ctx, user.sessionId, ['merc-aria']);
            setTowerHighestFloor(ctx.dbPath, user.userId, 24);

            const res1 = await battleTower(ctx, user.sessionId, { floor: 25, partyMercCodes: ['merc-aria'] });
            assert.equal(res1.status, 200);
            const tower1 = extractTowerResult(res1);
            assert.equal(tower1.won, false);

            const state = await getAzitState(ctx, user.sessionId);
            assert.equal(findMerc(state, 'merc-aria').status, 'idle', 'Defeated Tower merc must stay idle');
            assert.equal(asNumber(asRecord(state.tower).highestClearedFloor), 24);

            // Retry immediately allowed
            const res2 = await battleTower(ctx, user.sessionId, { floor: 25, partyMercCodes: ['merc-aria'] });
            assert.equal(res2.status, 200);
            extractTowerResult(res2);
        },
    },
    {
        id: 'T2-F8-05',
        tier: 2,
        feature: 'F8',
        name: 'Expedition start without dish inventory or below minDishTier rejected with 400',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f8-05', points: 5000, azitLevel: 5 });
            await hireMercs(ctx, user.sessionId, ['merc-leo']);

            // Missing dish
            const rNoDish = await startExpedition(ctx, user.sessionId, {
                zoneId: 'zone-slime',
                partyMercCodes: ['merc-leo'],
                dishRecipeId: 'dish-carrot-soup',
            });
            assert.equal(rNoDish.status, 400);

            // Tier 1 dish on minDishTier=3 zone
            seedDish(ctx.dbPath, user.userId, 'dish-carrot-soup', 2);
            const rLowTier = await startExpedition(ctx, user.sessionId, {
                zoneId: 'zone-wyvern',
                partyMercCodes: ['merc-leo'],
                dishRecipeId: 'dish-carrot-soup',
            });
            assert.equal(rLowTier.status, 400);
        },
    },

    // =========================================================================
    // F9 Boundaries (5 tests)
    // =========================================================================
    {
        id: 'T2-F9-01',
        tier: 2,
        feature: 'F9',
        name: 'Low Azit level user blocked from high-tier Expedition zone-wyvern (400/403)',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f9-01', points: 5000, azitLevel: 1 });
            await hireMercs(ctx, user.sessionId, ['merc-leo']);
            seedDish(ctx.dbPath, user.userId, 'dish-knight-feast', 2);

            const res = await startExpedition(ctx, user.sessionId, {
                zoneId: 'zone-wyvern',
                partyMercCodes: ['merc-leo'],
                dishRecipeId: 'dish-knight-feast',
            });
            assert.ok(res.status === 400 || res.status === 403, `Expected 400/403 on zone-wyvern at Azit Lv1, got ${res.status}`);
        },
    },
    {
        id: 'T2-F9-02',
        tier: 2,
        feature: 'F9',
        name: 'Lv1 solo merc in zone-dragon simulate yields very low win rate (< 35%)',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f9-02', points: 5000, azitLevel: 7 });
            await hireMercs(ctx, user.sessionId, ['merc-garr']);
            seedDish(ctx.dbPath, user.userId, 'dish-dragon-elixir', 1);

            const sim = await simulateExpedition(ctx, user.sessionId, {
                zoneId: 'zone-dragon',
                partyMercCodes: ['merc-garr'],
                dishRecipeId: 'dish-dragon-elixir',
            });
            assert.equal(sim.status, 200);
            const rate = asNumber(asRecord(sim.json.data ?? sim.json).predictedWinRate ?? asRecord(sim.json.data ?? sim.json).winRatePct);
            assert.ok(rate < 35, `Expected solo Lv1 dragon win rate < 35%, got ${rate}%`);
        },
    },
    {
        id: 'T2-F9-03',
        tier: 2,
        feature: 'F9',
        name: 'Tower 200F monsterLevel & recommendedPower dwarf 1F and 50F',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f9-03', points: 1000 });
            const res = await getTowerFloors(ctx, user.sessionId, 1, 200);
            assert.equal(res.status, 200);
            const floors = asArray(asRecord(res.json.data).floors).map((f) => asRecord(f));
            const lv1 = extractFloorMonsterLevel(floors[0]);
            const lv50 = extractFloorMonsterLevel(floors[49]);
            const lv200 = extractFloorMonsterLevel(floors[199]);
            assert.ok(lv200 >= lv50 * 2 && lv50 > lv1, `Expected steep floor monster level curve: 1F=${lv1}, 50F=${lv50}, 200F=${lv200}`);
        },
    },
    {
        id: 'T2-F9-04',
        tier: 2,
        feature: 'F9',
        name: 'Tower Lobby marks locked floors with data-tower-locked=true and disables challenge',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f9-04', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-leo']);

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '용병 토벌 캠프', 15_000);
                    await openTowerLobbyModal(page);
                    const lockedAttr = await page.$eval('[data-tower-floor="2"]', (el) => el.getAttribute('data-tower-locked'));
                    assert.equal(lockedAttr, 'true', 'Floor 2 must be locked when highestClearedFloor === 0');
                    await page.click('[data-tower-floor="2"]');
                    const startDisabled = await page.$eval(
                        '[data-testid="azit-tower-start-battle"]',
                        (el) => (el as HTMLButtonElement).disabled
                    );
                    assert.equal(startDisabled, true, 'Start battle button must be disabled for locked floor');
                }
            );
        },
    },
    {
        id: 'T2-F9-05',
        tier: 2,
        feature: 'F9',
        name: 'Browser Tower defeat shows lost overlay and retry button works penalty-free',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f9-05', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-serena']);
            setTowerHighestFloor(ctx.dbPath, user.userId, 24);

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '용병 토벌 캠프', 15_000);
                    await openTowerLobbyModal(page);
                    await page.click('[data-tower-floor="25"]');
                    await page.click('[data-testid="azit-tower-start-battle"]');
                    await page.waitForSelector('[data-testid="azit-tower-canvas"]', { timeout: 10_000 });
                    await page.click('[data-testid="azit-tower-skip-btn"]');
                    await page.waitForSelector('[data-tower-result="lost"]', { timeout: 10_000 });
                    const retryBtn = await page.$('[data-testid="azit-tower-retry-btn"]');
                    assert.ok(retryBtn, 'Expected retry button on Tower defeat');
                    await retryBtn.click();
                    await page.waitForSelector('[data-testid="azit-tower-canvas"]', { timeout: 10_000 });
                }
            );
        },
    },

    // =========================================================================
    // F10 Boundaries (5 tests)
    // =========================================================================
    {
        id: 'T2-F10-01',
        tier: 2,
        feature: 'F10',
        name: 'Tower fullscreen overlay enforces z-[70] above header/nav on 1280x800',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f10-01', points: 5000, azitLevel: 5 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr']);

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '용병 토벌 캠프', 15_000);
                    await openTowerLobbyModal(page);
                    await page.click('[data-testid="azit-tower-start-battle"]');
                    await page.waitForSelector('[data-testid="azit-tower-fullscreen"]', { timeout: 10_000 });
                    await assertZIndexAboveNav(page, '[data-testid="azit-tower-fullscreen"]');
                }
            );
        },
    },
    {
        id: 'T2-F10-02',
        tier: 2,
        feature: 'F10',
        name: 'Tower fullscreen overlay enforces z-[70] above mobile tab bar on 375x812',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f10-02', points: 5000, azitLevel: 5 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr']);

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 375, height: 812 },
                async (page) => {
                    await waitForText(page, '용병 토벌 캠프', 15_000);
                    await openTowerLobbyModal(page);
                    await page.click('[data-testid="azit-tower-start-battle"]');
                    await page.waitForSelector('[data-testid="azit-tower-fullscreen"]', { timeout: 10_000 });
                    await assertZIndexAboveNav(page, '[data-testid="azit-tower-fullscreen"]');
                    await assertNoHorizontalOverflow(page, 'Tower fullscreen mobile');
                }
            );
        },
    },
    {
        id: 'T2-F10-03',
        tier: 2,
        feature: 'F10',
        name: 'Tower 2x speed toggle & skip controls complete battle cleanly without errors',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f10-03', points: 5000, azitLevel: 5 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr']);

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '용병 토벌 캠프', 15_000);
                    await openTowerLobbyModal(page);
                    await page.click('[data-testid="azit-tower-start-battle"]');
                    await page.waitForSelector('[data-testid="azit-tower-speed-btn"]', { timeout: 10_000 });
                    await page.click('[data-testid="azit-tower-speed-btn"]');
                    await page.click('[data-testid="azit-tower-skip-btn"]');
                    await page.waitForSelector('[data-testid="azit-tower-result"]', { timeout: 10_000 });
                }
            );
        },
    },
    {
        id: 'T2-F10-04',
        tier: 2,
        feature: 'F10',
        name: 'Closing Tower fullscreen and re-entering re-mounts Canvas cleanly without errors',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f10-04', points: 5000, azitLevel: 5 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr']);

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '용병 토벌 캠프', 15_000);
                    await openTowerLobbyModal(page);
                    await page.click('[data-testid="azit-tower-start-battle"]');
                    await page.waitForSelector('[data-testid="azit-tower-close-btn"]', { timeout: 10_000 });
                    await page.click('[data-testid="azit-tower-close-btn"]');
                    await sleepMs(200);
                    await page.click('[data-testid="azit-tower-start-battle"]');
                    await page.waitForSelector('[data-testid="azit-tower-canvas"]', { timeout: 10_000 });
                }
            );
        },
    },
    {
        id: 'T2-F10-05',
        tier: 2,
        feature: 'F10',
        name: 'Switching between 2 simultaneous active expeditions updates Camp Battlefield Canvas cleanly',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f10-05', points: 10_000, azitLevel: 5 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr']);
            seedDish(ctx.dbPath, user.userId, 'dish-carrot-soup', 4);
            await startExpedition(ctx, user.sessionId, {
                zoneId: 'zone-slime',
                partyMercCodes: ['merc-leo'],
                dishRecipeId: 'dish-carrot-soup',
            });
            await startExpedition(ctx, user.sessionId, {
                zoneId: 'zone-goblin',
                partyMercCodes: ['merc-garr'],
                dishRecipeId: 'dish-carrot-soup',
            });

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '실시간 전장', 15_000);
                    const switched = await clickButtonByText(page, '고블린 약탈 캠프');
                    assert.ok(switched, 'Expected "고블린 약탈 캠프" expedition switcher button');
                    await sleepMs(300);
                    const sel = await findCampBattlefieldCanvasSelector(page);
                    assert.ok(sel, 'Expected Camp Battlefield canvas after switching expedition');
                    const hudTxt = await getCampBattlefieldContainerText(page, sel);
                    assert.ok(
                        hudTxt.includes('고블린'),
                        `Expected Camp Battlefield HUD to update to Goblin zone after switching, got: ${hudTxt}`
                    );
                    await assertCanvasMultiLayerAndAnimating(page, sel, {
                        delayMs: 550,
                        minDistinctColors: 12,
                        minChangedEnemyPixels: 50,
                    });
                }
            );
        },
    },

    // =========================================================================
    // F11 Boundaries (5 tests)
    // =========================================================================
    {
        id: 'T2-F11-01',
        tier: 2,
        feature: 'F11',
        name: 'Mobile 375x812 on /mypage Camp, Guild, Detail & Expedition modals has zero horizontal overflow',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f11-01', points: 10_000, azitLevel: 5 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-kael']);

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 375, height: 812 },
                async (page) => {
                    await waitForText(page, '용병 토벌 캠프', 15_000);
                    await assertNoHorizontalOverflow(page, 'Mobile /mypage camp');

                    await openMercGuildModal(page);
                    await assertNoHorizontalOverflow(page, 'Mobile Guild modal');

                    await openMercDetailModal(page, 'merc-leo');
                    await assertNoHorizontalOverflow(page, 'Mobile Detail modal');
                    await closeOpenModal(page);
                    await sleepMs(150);
                    await closeOpenModal(page);
                    await sleepMs(150);

                    await openExpeditionModal(page);
                    await assertNoHorizontalOverflow(page, 'Mobile Expedition modal');
                }
            );
        },
    },
    {
        id: 'T2-F11-02',
        tier: 2,
        feature: 'F11',
        name: 'Mobile 375x812 on /minihome/me Camp & Tower Lobby has zero horizontal overflow',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f11-02', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-leo']);

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/minihome/me',
                { width: 375, height: 812 },
                async (page) => {
                    await openCampFromMinihome(page);
                    await assertNoHorizontalOverflow(page, 'Mobile /minihome/me camp');
                    await openTowerLobbyModal(page);
                    await assertNoHorizontalOverflow(page, 'Mobile Tower lobby');
                }
            );
        },
    },
    {
        id: 'T2-F11-03',
        tier: 2,
        feature: 'F11',
        name: 'Rapid zone & Guild tab switching triggers zero console, page, or 5xx errors',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f11-03', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-leo']);

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/minihome/me',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '용병 캠프', 15_000);
                    for (const tab of ['텃밭', '주방', '용병 캠프', '실내', '용병 캠프']) {
                        await clickButtonByText(page, tab);
                        await sleepMs(120);
                    }
                    await waitForText(page, '용병 토벌 캠프', 10_000);
                    await openMercGuildModal(page);
                    for (const modalTab of ['용병 그룹 편성', '상점 · 연금 제작', '용병 · 상세 · 부활']) {
                        await clickModalButtonByText(page, modalTab, '용병 길드');
                        await sleepMs(120);
                    }
                }
            );
        },
    },
    {
        id: 'T2-F11-04',
        tier: 2,
        feature: 'F11',
        name: 'Unauthenticated browser navigation to /mypage?section=dashboard&zone=camp fails safe without 5xx',
        requiresBrowser: true,
        run: async (ctx) => {
            const stats = await openAuthedPage(
                ctx,
                '',
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await page.waitForFunction(
                        () =>
                            window.location.pathname === '/' ||
                            !(document.body?.innerText ?? '').includes('용병 토벌 캠프'),
                        { timeout: 8_000 }
                    );
                    await sleepMs(500);
                    const snap = await page.evaluate(() => ({
                        pathname: window.location.pathname,
                        hasCampHeading: (document.body?.innerText ?? '').includes('용병 토벌 캠프'),
                    }));
                    assert.ok(
                        snap.pathname === '/' && !snap.hasCampHeading,
                        `Expected unauthenticated /mypage to redirect to "/" without rendering Camp dashboard, got pathname="${snap.pathname}", hasCampHeading=${snap.hasCampHeading}`
                    );
                },
                { allowErrors: true }
            );
            assert.equal(
                stats.pageErrors.length,
                0,
                `Expected 0 pageerror events on unauthenticated /mypage, got: ${JSON.stringify(stats.pageErrors)}`
            );
            assert.equal(
                stats.serverErrors.length,
                0,
                `Expected 0 HTTP 5xx responses on unauthenticated /mypage, got: ${JSON.stringify(stats.serverErrors)}`
            );
            const unexpectedConsoleErrors = stats.consoleErrors.filter((m) => !m.includes('401 (Unauthorized)'));
            assert.equal(
                unexpectedConsoleErrors.length,
                0,
                `Expected 0 non-401 console.error messages, got: ${JSON.stringify(unexpectedConsoleErrors)}`
            );
        },
    },
    {
        id: 'T2-F11-05',
        tier: 2,
        feature: 'F11',
        name: 'Rule 2 root container preserved across /mypage & /minihome/me on both desktop & mobile',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't2-f11-05', points: 1000 });
            for (const vp of [
                { width: 1280, height: 800 },
                { width: 375, height: 812 },
            ]) {
                await openAuthedPage(ctx, user.sessionId, '/mypage?section=dashboard&zone=camp', vp, async (page) => {
                    await waitForText(page, '용병 토벌 캠프', 15_000);
                    await assertRule2RootContainer(page, `/mypage ${vp.width}x${vp.height}`);
                });
                await openAuthedPage(ctx, user.sessionId, '/minihome/me', vp, async (page) => {
                    await openCampFromMinihome(page);
                    await assertRule2RootContainer(page, `/minihome/me ${vp.width}x${vp.height}`);
                });
            }
        },
    },
];

if (isMainModule(import.meta.url)) {
    runStandaloneTier('Tier 2 (Boundaries & Negatives F1..F11)', tier2Cases).catch((err) => {
        console.error(err);
        process.exit(1);
    });
}
