import assert from 'node:assert/strict';
import {
    ALL_MERC_CODES,
    DEDICATED_MATERIAL_NAMES,
    DEDICATED_MATERIALS,
    EXPECTED_MERC_ROLES,
    OVERHAUL_ROLES,
    ROLE_KOREAN_LABELS,
    asArray,
    asNumber,
    asRecord,
    asString,
    assertCanvasMultiLayerAndAnimating,
    assertNoHorizontalOverflow,
    assertRule2RootContainer,
    assertTableHasColumn,
    assertUpgradeCostNoGold,
    assertZIndexAboveNav,
    backdateExpedition,
    battleTower,
    claimExpedition,
    clickModalButtonByText,
    extractClaimResult,
    extractFloorMonsterLevel,
    extractMercComputedStats,
    extractTowerResult,
    extractZoneMonsterLevel,
    findCampBattlefieldCanvasSelector,
    findCatalogMerc,
    findCatalogZone,
    findMerc,
    getAzitState,
    getCampBattlefieldContainerText,
    getCatalogMaterialEntry,
    getComputedStatNumber,
    getMaterialQty,
    getOpenModalText,
    getTowerFloors,
    hireMercs,
    isMainModule,
    isRecord,
    jsonGet,
    openAuthedPage,
    openCampFromMinihome,
    openExpeditionModal,
    openMercDetailModal,
    openMercGuildModal,
    openTowerLobbyModal,
    queryDb,
    runStandaloneTier,
    seedDish,
    seedLegacyPreOverhaulUser,
    seedMaterial,
    seedUser,
    setMercLevelAndXp,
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

const VALID_PASSIVE_TRIGGERS = new Set(['always', 'below_hp_pct', 'on_attack', 'on_skill', 'party_aura']);

export const tier1Cases: TestCaseDefinition[] = [
    // =========================================================================
    // F1: Mercenary Detail Info UI & API (5 tests)
    // =========================================================================
    {
        id: 'T1-F1-01',
        tier: 1,
        feature: 'F1',
        name: 'GET /state exposes 5 roles, STR/AGI/INT/WIS, 3 skills, growth & cost contracts',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f1-01', points: 10_000, azitLevel: 7 });
            await hireMercs(ctx, user.sessionId, ALL_MERC_CODES);
            const state = await getAzitState(ctx, user.sessionId);

            const seenRoles = new Set<string>();
            for (const mercCode of ALL_MERC_CODES) {
                const expectedRole = EXPECTED_MERC_ROLES[mercCode];
                const m = findMerc(state, mercCode);
                const cat = findCatalogMerc(state, mercCode);

                assert.equal(m.combatRole, expectedRole, `${mercCode}.combatRole mismatch`);
                assert.equal(m.role, ROLE_KOREAN_LABELS[expectedRole], `${mercCode}.role Korean label mismatch`);
                assert.equal(cat.combatRole, expectedRole, `catalog.${mercCode}.combatRole mismatch`);
                seenRoles.add(expectedRole);

                const attrs = asRecord(m.attributes, `${mercCode}.attributes`);
                for (const k of ['str', 'agi', 'int', 'wis']) {
                    const v = asNumber(attrs[k], `${mercCode}.attributes.${k}`);
                    assert.ok(v >= 1, `${mercCode}.attributes.${k} must be >= 1`);
                }

                const upgradeLevel = asNumber(m.upgradeLevel, `${mercCode}.upgradeLevel`);
                const maxUpgradeLevel = asNumber(m.maxUpgradeLevel, `${mercCode}.maxUpgradeLevel`);
                assert.equal(upgradeLevel, 0);
                assert.ok(maxUpgradeLevel >= 10, `${mercCode}.maxUpgradeLevel expected >= 10`);

                const passiveLevel = asNumber(m.passiveSkillLevel, `${mercCode}.passiveSkillLevel`);
                assert.equal(passiveLevel, 1);

                asRecord(m.mainSkill, `${mercCode}.mainSkill`);
                asRecord(m.subSkill, `${mercCode}.subSkill`);
                asRecord(m.passiveSkill, `${mercCode}.passiveSkill`);
                assertUpgradeCostNoGold(m.bodyUpgradeCost, `${mercCode}.bodyUpgradeCost`);
                asRecord(m.nextBodyStatDelta, `${mercCode}.nextBodyStatDelta`);
                const skillCosts = asRecord(m.skillUpgradeCosts, `${mercCode}.skillUpgradeCosts`);
                assertUpgradeCostNoGold(skillCosts.main, `${mercCode}.skillUpgradeCosts.main`);
                assertUpgradeCostNoGold(skillCosts.sub, `${mercCode}.skillUpgradeCosts.sub`);
                assertUpgradeCostNoGold(skillCosts.passive, `${mercCode}.skillUpgradeCosts.passive`);
                extractMercComputedStats(m);
            }

            assert.equal(seenRoles.size, OVERHAUL_ROLES.length, 'Expected all 5 overhaul roles across hired roster');
        },
    },
    {
        id: 'T1-F1-02',
        tier: 1,
        feature: 'F1',
        name: 'nextBodyStatDelta and bodyUpgradeCost accurately preview next body tier gains',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f1-02', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-leo']);
            const state = await getAzitState(ctx, user.sessionId);
            const leo = findMerc(state, 'merc-leo');

            const costMats = assertUpgradeCostNoGold(leo.bodyUpgradeCost, 'leo.bodyUpgradeCost');
            assert.ok(
                costMats.some((c) => c.materialId === DEDICATED_MATERIALS.mercCore),
                `Expected bodyUpgradeCost to require ${DEDICATED_MATERIALS.mercCore}`
            );

            const delta = asRecord(leo.nextBodyStatDelta, 'leo.nextBodyStatDelta');
            const numericDeltas = Object.values(delta).filter((v) => typeof v === 'number' && v > 0);
            assert.ok(numericDeltas.length >= 3, `Expected >= 3 positive stat deltas in nextBodyStatDelta, got ${JSON.stringify(delta)}`);
        },
    },
    {
        id: 'T1-F1-03',
        tier: 1,
        feature: 'F1',
        name: 'Skill specs include main/sub cooldowns, passive trigger/effectSummary & material costs',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f1-03', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-kael', 'merc-serena']);
            const state = await getAzitState(ctx, user.sessionId);

            for (const code of ['merc-kael', 'merc-serena']) {
                const m = findMerc(state, code);
                const main = asRecord(m.mainSkill, `${code}.mainSkill`);
                const sub = asRecord(m.subSkill, `${code}.subSkill`);
                const passive = asRecord(m.passiveSkill, `${code}.passiveSkill`);

                assert.ok(asNumber(main.cooldownMs, `${code}.mainSkill.cooldownMs`) >= 1000);
                assert.ok(asNumber(sub.cooldownMs, `${code}.subSkill.cooldownMs`) >= 1000);
                asString(main.name, `${code}.mainSkill.name`);
                asString(sub.name, `${code}.subSkill.name`);
                asString(passive.name, `${code}.passiveSkill.name`);
                asString(passive.description, `${code}.passiveSkill.description`);
                const trigger = asString(passive.trigger, `${code}.passiveSkill.trigger`);
                assert.ok(VALID_PASSIVE_TRIGGERS.has(trigger), `Invalid passive trigger "${trigger}" on ${code}`);
                asString(passive.effectSummary, `${code}.passiveSkill.effectSummary`);

                const skillCosts = asRecord(m.skillUpgradeCosts, `${code}.skillUpgradeCosts`);
                for (const slot of ['main', 'sub', 'passive'] as const) {
                    const mats = assertUpgradeCostNoGold(skillCosts[slot], `${code}.skillUpgradeCosts.${slot}`);
                    assert.ok(
                        mats.some((e) => e.materialId === DEDICATED_MATERIALS.tacticalCrest),
                        `Expected ${code}.skillUpgradeCosts.${slot} to require ${DEDICATED_MATERIALS.tacticalCrest}`
                    );
                }
            }
        },
    },
    {
        id: 'T1-F1-04',
        tier: 1,
        feature: 'F1',
        name: 'Browser UI displays 5 role labels and Mercenary Detail modal renders attributes & 3 skills',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f1-04', points: 10_000, azitLevel: 7 });
            await hireMercs(ctx, user.sessionId, ALL_MERC_CODES);

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '용병 토벌 캠프', 15_000);
                    await openMercGuildModal(page);
                    const guildTxt = await getOpenModalText(page, '용병 길드');
                    for (const roleLabel of Object.values(ROLE_KOREAN_LABELS)) {
                        assert.ok(guildTxt.includes(roleLabel), `Expected Korean role label "${roleLabel}" in Guild UI`);
                    }

                    const detailTxt = await openMercDetailModal(page, 'merc-leo');
                    assert.ok(detailTxt.includes('탱커'), 'Expected role "탱커" in detail modal');
                    assert.ok(detailTxt.includes('힘') || detailTxt.includes('STR'), 'Expected STR attribute in detail modal');
                    assert.ok(detailTxt.includes('민첩') || detailTxt.includes('AGI'), 'Expected AGI attribute in detail modal');
                    assert.ok(detailTxt.includes('지능') || detailTxt.includes('INT'), 'Expected INT attribute in detail modal');
                    assert.ok(detailTxt.includes('판단력') || detailTxt.includes('WIS'), 'Expected WIS attribute in detail modal');
                    assert.ok(detailTxt.includes('메인'), 'Expected main skill section in detail modal');
                    assert.ok(detailTxt.includes('서브'), 'Expected sub skill section in detail modal');
                    assert.ok(detailTxt.includes('패시브'), 'Expected passive skill section in detail modal');
                }
            );
        },
    },
    {
        id: 'T1-F1-05',
        tier: 1,
        feature: 'F1',
        name: 'Browser Mercenary Detail modal previews dedicated material costs & zero gold-upgrade buttons',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f1-05', points: 50_000, azitLevel: 5 });
            await hireMercs(ctx, user.sessionId, ['merc-kael']);

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '용병 토벌 캠프', 15_000);
                    const detailTxt = await openMercDetailModal(page, 'merc-kael');
                    assert.ok(
                        detailTxt.includes(DEDICATED_MATERIAL_NAMES[DEDICATED_MATERIALS.mercCore]),
                        `Expected "${DEDICATED_MATERIAL_NAMES[DEDICATED_MATERIALS.mercCore]}" in detail modal`
                    );
                    assert.ok(
                        detailTxt.includes(DEDICATED_MATERIAL_NAMES[DEDICATED_MATERIALS.tacticalCrest]),
                        `Expected "${DEDICATED_MATERIAL_NAMES[DEDICATED_MATERIALS.tacticalCrest]}" in detail modal`
                    );
                    assert.ok(
                        !detailTxt.includes('골드로 강화') && !detailTxt.includes('포인트로 강화'),
                        'Detail modal must NOT render any gold-upgrade button text'
                    );
                }
            );
        },
    },

    // =========================================================================
    // F2: Mercenary Body Material Upgrade (5 tests)
    // =========================================================================
    {
        id: 'T1-F2-01',
        tier: 1,
        feature: 'F2',
        name: 'Body material upgrade consumes mat-merc-core, persists in SQLite & spends 0 veraPoints',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f2-01', points: 10_000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-leo']);
            const stateBefore = await getAzitState(ctx, user.sessionId);
            const leoBefore = findMerc(stateBefore, 'merc-leo');
            const costMats = assertUpgradeCostNoGold(leoBefore.bodyUpgradeCost, 'leo.bodyUpgradeCost');
            const reqCore = costMats.find((m) => m.materialId === DEDICATED_MATERIALS.mercCore)?.qty ?? 1;
            const pointsBefore = asNumber(stateBefore.veraPoints, 'veraPoints');

            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.mercCore, reqCore + 5);

            const res = await upgradeMercBody(ctx, user.sessionId, { mercCode: 'merc-leo', mode: 'material' });
            assert.equal(res.status, 200, `Body upgrade failed: ${res.rawText}`);

            const stateAfter = await getAzitState(ctx, user.sessionId);
            const leoAfter = findMerc(stateAfter, 'merc-leo');
            assert.equal(asNumber(leoAfter.upgradeLevel), 1, 'Expected upgradeLevel to increment 0 -> 1');
            assert.equal(asNumber(stateAfter.veraPoints), pointsBefore, 'Body upgrade must spend 0 veraPoints');
            assert.equal(
                getMaterialQty(stateAfter, DEDICATED_MATERIALS.mercCore),
                5,
                'Expected exact mat-merc-core deduction'
            );

            const dbLevel = queryDb(ctx.dbPath, (db) => {
                assertTableHasColumn(db, 'azit_mercenaries', 'upgrade_level');
                const row = db
                    .prepare(`SELECT upgrade_level FROM azit_mercenaries WHERE user_id = ? AND merc_code = 'merc-leo'`)
                    .get(user.userId) as { upgrade_level: number };
                return row.upgrade_level;
            });
            assert.equal(dbLevel, 1, 'SQLite upgrade_level must persist 1');
        },
    },
    {
        id: 'T1-F2-02',
        tier: 1,
        feature: 'F2',
        name: 'Body upgrade delivers boosted stat growth matching nextBodyStatDelta',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f2-02', points: 5000, azitLevel: 5 });
            await hireMercs(ctx, user.sessionId, ['merc-garr']);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.mercCore, 50);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.veraEssence, 50);

            const s0 = await getAzitState(ctx, user.sessionId);
            const g0 = findMerc(s0, 'merc-garr');
            const stats0 = extractMercComputedStats(g0);
            const hp0 = getComputedStatNumber(stats0, ['maxHp', 'hp'], 'garr.computedStats');
            const atk0 = getComputedStatNumber(stats0, ['atk'], 'garr.computedStats');
            const power0 = asNumber(g0.power, 'garr.power');

            for (let i = 0; i < 3; i += 1) {
                const up = await upgradeMercBody(ctx, user.sessionId, { mercCode: 'merc-garr', mode: 'material' });
                assert.equal(up.status, 200, `Upgrade ${i + 1} failed: ${up.rawText}`);
            }

            const s3 = await getAzitState(ctx, user.sessionId);
            const g3 = findMerc(s3, 'merc-garr');
            const stats3 = extractMercComputedStats(g3);
            const hp3 = getComputedStatNumber(stats3, ['maxHp', 'hp'], 'garr.computedStats');
            const atk3 = getComputedStatNumber(stats3, ['atk'], 'garr.computedStats');
            const power3 = asNumber(g3.power, 'garr.power');

            assert.ok(hp3 >= hp0 * 1.25, `Expected boosted HP growth >=25% across 3 tiers (hp0=${hp0}, hp3=${hp3})`);
            assert.ok(atk3 >= atk0 * 1.25, `Expected boosted ATK growth >=25% across 3 tiers (atk0=${atk0}, atk3=${atk3})`);
            assert.ok(power3 > power0 * 1.25, `Expected power growth >=25% across 3 tiers (${power0} -> ${power3})`);
        },
    },
    {
        id: 'T1-F2-03',
        tier: 1,
        feature: 'F2',
        name: 'Higher-tier body upgrade (Lv5 -> Lv6+) consumes both mat-merc-core & mat-vera-essence',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f2-03', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-leo']);
            setMercUpgradeAndSkills(ctx.dbPath, user.userId, 'merc-leo', { upgradeLevel: 5 });
            const stateLv5 = await getAzitState(ctx, user.sessionId);
            const leoLv5 = findMerc(stateLv5, 'merc-leo');
            const costMats = assertUpgradeCostNoGold(leoLv5.bodyUpgradeCost, 'leoLv5.bodyUpgradeCost');
            assert.ok(
                costMats.some((m) => m.materialId === DEDICATED_MATERIALS.veraEssence),
                `Expected Lv5->Lv6 body upgrade to require ${DEDICATED_MATERIALS.veraEssence}, got ${JSON.stringify(costMats)}`
            );

            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.mercCore, 50);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.veraEssence, 50);

            const res = await upgradeMercBody(ctx, user.sessionId, { mercCode: 'merc-leo', mode: 'material' });
            assert.equal(res.status, 200, `Lv5->Lv6 upgrade failed: ${res.rawText}`);

            const stateLv6 = await getAzitState(ctx, user.sessionId);
            assert.equal(asNumber(findMerc(stateLv6, 'merc-leo').upgradeLevel), 6);
            assert.ok(
                getMaterialQty(stateLv6, DEDICATED_MATERIALS.veraEssence) < 50,
                'Expected mat-vera-essence to be deducted at Lv5->Lv6'
            );
        },
    },
    {
        id: 'T1-F2-04',
        tier: 1,
        feature: 'F2',
        name: 'Dedicated upgrade materials exist in catalog with shopPrice: null (boss/tower loot only)',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f2-04', points: 5000 });
            const state = await getAzitState(ctx, user.sessionId);

            for (const matId of Object.values(DEDICATED_MATERIALS)) {
                const entry = getCatalogMaterialEntry(state, matId);
                assert.ok(entry !== null, `Expected dedicated material "${matId}" in state.catalog.materials`);
                assert.ok(
                    entry.shopPrice === null || entry.shopPrice === undefined,
                    `${matId} must NOT have purchasable shopPrice, got ${String(entry.shopPrice)}`
                );
            }
        },
    },
    {
        id: 'T1-F2-05',
        tier: 1,
        feature: 'F2',
        name: 'Browser body upgrade inside Detail modal deducts mat-merc-core & persists across reload',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f2-05', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-leo']);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.mercCore, 20);

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '용병 토벌 캠프', 15_000);
                    await openMercDetailModal(page, 'merc-leo');

                    const upgraded = await page.evaluate(() => {
                        const direct = document.querySelector('[data-testid="merc-body-upgrade-btn"]');
                        if (direct instanceof HTMLButtonElement && !direct.disabled) {
                            direct.click();
                            return true;
                        }
                        const dialogs = Array.from(document.querySelectorAll('[role="dialog"], .fixed.inset-0'));
                        const top = dialogs[dialogs.length - 1];
                        if (!top) return false;
                        const btn = Array.from(top.querySelectorAll('button')).find((b) => {
                            const txt = (b.textContent ?? '').replace(/\s+/g, ' ').trim();
                            return !b.disabled && (txt.includes('본체 강화') || txt.includes('신체 강화') || txt.includes('전장의 투혼석'));
                        });
                        if (!btn) return false;
                        btn.click();
                        return true;
                    });
                    assert.ok(upgraded, 'Expected enabled body upgrade button in Mercenary Detail modal');
                    await sleepMs(600);

                    await page.reload({ waitUntil: 'networkidle2' });
                    const afterState = await getAzitState(ctx, user.sessionId);
                    assert.equal(asNumber(findMerc(afterState, 'merc-leo').upgradeLevel), 1);
                    assert.ok(getMaterialQty(afterState, DEDICATED_MATERIALS.mercCore) < 20);
                }
            );
        },
    },

    // =========================================================================
    // F3: Skill Material Upgrades (Main/Sub/Passive) (5 tests)
    // =========================================================================
    {
        id: 'T1-F3-01',
        tier: 1,
        feature: 'F3',
        name: 'Upgrade main skill via mat-tactical-crest without spending veraPoints',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f3-01', points: 8000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-kael']);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.tacticalCrest, 20);
            const before = await getAzitState(ctx, user.sessionId);

            const res = await upgradeMercSkill(ctx, user.sessionId, { mercCode: 'merc-kael', skillSlot: 'main' });
            assert.equal(res.status, 200, `Main skill upgrade failed: ${res.rawText}`);

            const after = await getAzitState(ctx, user.sessionId);
            const mainAfter = asRecord(findMerc(after, 'merc-kael').mainSkill);
            assert.equal(asNumber(mainAfter.level), 2);
            assert.equal(asNumber(after.veraPoints), asNumber(before.veraPoints));
            assert.ok(getMaterialQty(after, DEDICATED_MATERIALS.tacticalCrest) < 20);
        },
    },
    {
        id: 'T1-F3-02',
        tier: 1,
        feature: 'F3',
        name: 'Upgrade sub skill via mat-tactical-crest without spending veraPoints',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f3-02', points: 8000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-rina']);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.tacticalCrest, 20);
            const before = await getAzitState(ctx, user.sessionId);

            const res = await upgradeMercSkill(ctx, user.sessionId, { mercCode: 'merc-rina', skillSlot: 'sub' });
            assert.equal(res.status, 200, `Sub skill upgrade failed: ${res.rawText}`);

            const after = await getAzitState(ctx, user.sessionId);
            const subAfter = asRecord(findMerc(after, 'merc-rina').subSkill);
            assert.equal(asNumber(subAfter.level), 2);
            assert.equal(asNumber(after.veraPoints), asNumber(before.veraPoints));
            assert.ok(getMaterialQty(after, DEDICATED_MATERIALS.tacticalCrest) < 20);
        },
    },
    {
        id: 'T1-F3-03',
        tier: 1,
        feature: 'F3',
        name: 'Upgrade passive skill via mat-tactical-crest & persist passive_skill_level in SQLite',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f3-03', points: 8000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-serena']);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.tacticalCrest, 20);
            const before = await getAzitState(ctx, user.sessionId);

            const res = await upgradeMercSkill(ctx, user.sessionId, { mercCode: 'merc-serena', skillSlot: 'passive' });
            assert.equal(res.status, 200, `Passive skill upgrade failed: ${res.rawText}`);

            const after = await getAzitState(ctx, user.sessionId);
            assert.equal(asNumber(findMerc(after, 'merc-serena').passiveSkillLevel), 2);
            assert.equal(asNumber(after.veraPoints), asNumber(before.veraPoints));
            assert.ok(getMaterialQty(after, DEDICATED_MATERIALS.tacticalCrest) < 20);

            const dbPassiveLv = queryDb(ctx.dbPath, (db) => {
                assertTableHasColumn(db, 'azit_mercenaries', 'passive_skill_level');
                const row = db
                    .prepare(`SELECT passive_skill_level FROM azit_mercenaries WHERE user_id = ? AND merc_code = 'merc-serena'`)
                    .get(user.userId) as { passive_skill_level: number };
                return row.passive_skill_level;
            });
            assert.equal(dbPassiveLv, 2);
        },
    },
    {
        id: 'T1-F3-04',
        tier: 1,
        feature: 'F3',
        name: 'Gold-craft skill material loophole removed from craftRecipes & shop items',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f3-04', points: 5000 });
            const state = await getAzitState(ctx, user.sessionId);
            const catalog = asRecord(state.catalog, 'state.catalog');
            const recipes = asArray(catalog.craftRecipes, 'catalog.craftRecipes');

            const forbiddenCraftTargets = new Set<string>([
                DEDICATED_MATERIALS.mercCore,
                DEDICATED_MATERIALS.tacticalCrest,
                DEDICATED_MATERIALS.veraEssence,
                'item-skill-stone',
                'item-skill-tome',
            ]);
            for (const r of recipes) {
                const rec = asRecord(r, 'craftRecipe');
                const rid = asString(rec.recipeId, 'recipeId');
                const target = (rec.resultItemId ?? rec.outputItemId ?? '') as string;
                assert.ok(
                    !forbiddenCraftTargets.has(target) && rid !== 'craft-skill-stone' && rid !== 'craft-skill-tome',
                    `Forbidden gold-craft skill loophole recipe still present: ${JSON.stringify(rec)}`
                );
            }

            const items = asArray(catalog.items, 'catalog.items');
            for (const it of items) {
                const item = asRecord(it, 'catalog.item');
                const id = asString(item.itemId, 'itemId');
                if (id.includes('skill') || id.includes('merc-core') || id.includes('crest') || id.includes('essence')) {
                    assert.ok(
                        item.shopPrice === null || item.shopPrice === undefined,
                        `Upgrade material/item "${id}" must not be purchasable with gold`
                    );
                }
            }
        },
    },
    {
        id: 'T1-F3-05',
        tier: 1,
        feature: 'F3',
        name: 'Browser Detail modal upgrades main, sub & passive skills and persists after reload',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f3-05', points: 5000, azitLevel: 7 });
            await hireMercs(ctx, user.sessionId, ['merc-aria']);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.tacticalCrest, 30);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.veraEssence, 30);

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '용병 토벌 캠프', 15_000);
                    await openMercDetailModal(page, 'merc-aria');

                    for (const slot of ['main', 'sub', 'passive'] as const) {
                        const clicked = await page.evaluate((s) => {
                            const byTestId = document.querySelector(`[data-testid="merc-skill-upgrade-${s}"]`);
                            if (byTestId instanceof HTMLButtonElement && !byTestId.disabled) {
                                byTestId.click();
                                return true;
                            }
                            const dialogs = Array.from(document.querySelectorAll('[role="dialog"], .fixed.inset-0'));
                            const top = dialogs[dialogs.length - 1];
                            if (!top) return false;
                            const labelMap: Record<string, string[]> = {
                                main: ['메인 스킬 강화', '메인 강화'],
                                sub: ['서브 스킬 강화', '서브 강화'],
                                passive: ['패시브 스킬 강화', '패시브 강화'],
                            };
                            const btn = Array.from(top.querySelectorAll('button')).find((b) => {
                                const txt = (b.textContent ?? '').replace(/\s+/g, ' ').trim();
                                return !b.disabled && labelMap[s].some((lbl) => txt.includes(lbl));
                            });
                            if (!btn) return false;
                            btn.click();
                            return true;
                        }, slot);
                        assert.ok(clicked, `Expected skill upgrade button for slot "${slot}" in Detail modal`);
                        await sleepMs(450);
                    }

                    await page.reload({ waitUntil: 'networkidle2' });
                    const after = await getAzitState(ctx, user.sessionId);
                    const aria = findMerc(after, 'merc-aria');
                    assert.equal(asNumber(asRecord(aria.mainSkill).level), 2);
                    assert.equal(asNumber(asRecord(aria.subSkill).level), 2);
                    assert.equal(asNumber(aria.passiveSkillLevel), 2);
                }
            );
        },
    },

    // =========================================================================
    // F4: Clean Camp Data Reset (5 tests)
    // =========================================================================
    {
        id: 'T1-F4-01',
        tier: 1,
        feature: 'F4',
        name: 'Legacy pre-overhaul user camp data cleanly resets on GET /state',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedLegacyPreOverhaulUser(ctx, {
                label: 't1-f4-01',
                points: 3500,
                azitLevel: 5,
                legacyMercs: [
                    { mercCode: 'merc-leo', level: 8, status: 'idle' },
                    { mercCode: 'merc-garr', level: 7, status: 'expedition' },
                ],
                legacyTowerFloor: 35,
                legacyMaterials: { 'mat-slime-jelly': 12, [DEDICATED_MATERIALS.mercCore]: 5 },
                legacyRunningExpedition: true,
            });

            const state = await getAzitState(ctx, user.sessionId);
            assert.equal(asArray(state.mercenaries).length, 0, 'Expected legacy mercenaries to be reset');
            assert.equal(asArray(state.groups).length, 0, 'Expected legacy groups to be reset');
            assert.equal(asArray(state.activeExpeditions).length, 0, 'Expected legacy activeExpeditions to be reset');
            const tower = asRecord(state.tower, 'state.tower');
            assert.equal(asNumber(tower.highestClearedFloor), 0, 'Expected legacy tower progress reset to 0F');
            assert.equal(getMaterialQty(state, DEDICATED_MATERIALS.mercCore), 0, 'Expected old camp materials reset');

            const v2Flag = queryDb(ctx.dbPath, (db) => {
                assertTableHasColumn(db, 'azit_profiles', 'camp_overhaul_v2');
                const row = db
                    .prepare(`SELECT camp_overhaul_v2 FROM azit_profiles WHERE user_id = ?`)
                    .get(user.userId) as { camp_overhaul_v2: number };
                return row.camp_overhaul_v2;
            });
            assert.equal(v2Flag, 1, 'Expected camp_overhaul_v2 to be marked 1 after migration');
        },
    },
    {
        id: 'T1-F4-02',
        tier: 1,
        feature: 'F4',
        name: 'Camp reset preserves Garden crops/plots, Kitchen dishes & VeraPoints',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedLegacyPreOverhaulUser(ctx, {
                label: 't1-f4-02',
                points: 4321,
                azitLevel: 6,
                legacyCrops: { 'crop-strawberry': 9, 'crop-tomato': 5 },
                legacyDishes: { 'dish-carrot-soup': { qty: 3, specialQty: 1 }, 'dish-knight-feast': { qty: 2 } },
                legacyTowerFloor: 20,
            });

            const state = await getAzitState(ctx, user.sessionId);
            assert.equal(asNumber(state.veraPoints), 4321, 'VeraPoints must be preserved 1:1');
            const profile = asRecord(state.profile, 'state.profile');
            assert.equal(asNumber(profile.azitLevel), 6, 'Azit level must be preserved');
            const garden = asRecord(state.garden, 'state.garden');
            const harvests = asRecord(garden.harvestCounts, 'garden.harvestCounts');
            assert.equal(asNumber(harvests['crop-strawberry']), 9, 'Garden strawberry harvest must be preserved');
            assert.equal(asNumber(harvests['crop-tomato']), 5, 'Garden tomato harvest must be preserved');
            const dishes = asRecord(state.dishes, 'state.dishes');
            const specialDishes = asRecord(state.specialDishes, 'state.specialDishes');
            assert.equal(asNumber(dishes['dish-carrot-soup']), 3, 'Kitchen normal dishes must be preserved');
            assert.equal(asNumber(specialDishes['dish-carrot-soup']), 1, 'Kitchen special dishes must be preserved');
            assert.equal(asNumber(dishes['dish-knight-feast']), 2, 'Kitchen feast dishes must be preserved');
        },
    },
    {
        id: 'T1-F4-03',
        tier: 1,
        feature: 'F4',
        name: 'Camp reset uses soft delete (is_deleted = 1) in SQLite without hard-deleting rows',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedLegacyPreOverhaulUser(ctx, {
                label: 't1-f4-03',
                points: 1000,
                legacyMercs: [{ mercCode: 'merc-leo', level: 4 }],
                legacyTowerFloor: 15,
            });
            await getAzitState(ctx, user.sessionId);

            const counts = queryDb(ctx.dbPath, (db) => {
                const mercSoftDeleted = db
                    .prepare(
                        `SELECT COUNT(*) AS cnt FROM azit_mercenaries WHERE user_id = ? AND is_deleted = 1 AND deleted_at IS NOT NULL`
                    )
                    .get(user.userId) as { cnt: number };
                const activeMercs = db
                    .prepare(`SELECT COUNT(*) AS cnt FROM azit_mercenaries WHERE user_id = ? AND is_deleted = 0`)
                    .get(user.userId) as { cnt: number };
                return { softDeleted: mercSoftDeleted.cnt, active: activeMercs.cnt };
            });
            assert.ok(counts.softDeleted >= 1, 'Expected soft-deleted legacy merc row with deleted_at');
            assert.equal(counts.active, 0, 'Expected 0 active merc rows after reset');
        },
    },
    {
        id: 'T1-F4-04',
        tier: 1,
        feature: 'F4',
        name: 'Camp reset is idempotent across subsequent GET /state calls (does not wipe new progress)',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedLegacyPreOverhaulUser(ctx, {
                label: 't1-f4-04',
                points: 5000,
                azitLevel: 4,
                legacyMercs: [{ mercCode: 'merc-leo', level: 5 }],
                legacyTowerFloor: 10,
            });
            await getAzitState(ctx, user.sessionId);
            await hireMercs(ctx, user.sessionId, ['merc-rina']);
            const s1 = await getAzitState(ctx, user.sessionId);
            assert.equal(asArray(s1.mercenaries).length, 1);

            const s2 = await getAzitState(ctx, user.sessionId);
            assert.equal(asArray(s2.mercenaries).length, 1, 'Newly hired merc must NOT be wiped on subsequent GET /state');
            assert.equal(findMerc(s2, 'merc-rina').mercCode, 'merc-rina');
        },
    },
    {
        id: 'T1-F4-05',
        tier: 1,
        feature: 'F4',
        name: 'Browser Camp view reflects clean reset for legacy user while preserving points & dishes',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedLegacyPreOverhaulUser(ctx, {
                label: 't1-f4-05',
                points: 2750,
                azitLevel: 5,
                legacyMercs: [{ mercCode: 'merc-leo', level: 6 }],
                legacyDishes: { 'dish-carrot-soup': { qty: 4 } },
                legacyTowerFloor: 25,
            });

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '용병 토벌 캠프', 15_000);
                    const bodyText = await page.evaluate(() => document.body.innerText);
                    assert.ok(bodyText.includes('0/200F'), 'Expected Tower progress reset to 0/200F in UI');
                    assert.ok(bodyText.includes('도시락 4개'), 'Expected preserved Kitchen dishes count in UI');
                    assert.ok(bodyText.includes('출정 중인 원정대가 없습니다'), 'Expected clean empty expeditions notice');
                }
            );
        },
    },

    // =========================================================================
    // F5: 5-Role Classification & Role AI (5 tests)
    // =========================================================================
    {
        id: 'T1-F5-01',
        tier: 1,
        feature: 'F5',
        name: 'All 6 mercenaries map strictly to 5 overhaul roles (tank/dealer/ranger/mage/healer)',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f5-01', points: 10_000, azitLevel: 6 });
            const state = await getAzitState(ctx, user.sessionId);
            const catalog = asRecord(state.catalog, 'state.catalog');
            const catalogMercs = asArray(catalog.mercenaries, 'catalog.mercenaries');
            assert.equal(catalogMercs.length, 6, 'Expected 6 mercenaries in catalog');

            for (const [code, role] of Object.entries(EXPECTED_MERC_ROLES)) {
                const m = findCatalogMerc(state, code);
                assert.equal(m.combatRole, role, `Expected ${code} combatRole=${role}`);
                assert.equal(m.role, ROLE_KOREAN_LABELS[role], `Expected ${code} role=${ROLE_KOREAN_LABELS[role]}`);
            }
        },
    },
    {
        id: 'T1-F5-02',
        tier: 1,
        feature: 'F5',
        name: 'Tank (merc-leo) positions in vanguard closer to enemies than ranged/healer in replay',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f5-02', points: 10_000, azitLevel: 5 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-rina', 'merc-serena']);
            const res = await battleTower(ctx, user.sessionId, {
                floor: 1,
                partyMercCodes: ['merc-leo', 'merc-rina', 'merc-serena'],
            });
            assert.equal(res.status, 200, `Tower 1F failed: ${res.rawText}`);
            const { frames } = extractTowerResult(res);
            assert.ok(frames.length > 2, 'Expected multiple replay frames');

            const midFrame = frames[Math.min(frames.length - 1, Math.floor(frames.length / 2))];
            const units = asArray(midFrame.units, 'midFrame.units').map((u) => asRecord(u));
            const leo = units.find((u) => u.code === 'merc-leo');
            const rina = units.find((u) => u.code === 'merc-rina');
            const serena = units.find((u) => u.code === 'merc-serena');
            assert.ok(leo && rina && serena, 'Expected leo, rina, serena units in replay frame');
            assert.equal(leo.combatRole, 'tank');
            assert.equal(rina.combatRole, 'ranger');
            assert.equal(serena.combatRole, 'healer');
            assert.ok(
                asNumber(leo.x) > asNumber(rina.x) && asNumber(leo.x) > asNumber(serena.x),
                `Tank (x=${String(leo.x)}) must position strictly ahead of Ranger (x=${String(rina.x)}) and Healer (x=${String(serena.x)})`
            );
        },
    },
    {
        id: 'T1-F5-03',
        tier: 1,
        feature: 'F5',
        name: 'Ranger (merc-rina) and Mage (merc-kael) maintain ranged spacing behind frontline',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f5-03', points: 10_000, azitLevel: 5 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-rina', 'merc-kael']);
            const res = await battleTower(ctx, user.sessionId, {
                floor: 1,
                partyMercCodes: ['merc-leo', 'merc-rina', 'merc-kael'],
            });
            assert.equal(res.status, 200);
            const { frames } = extractTowerResult(res);
            const sampleFrame = frames[Math.min(frames.length - 1, Math.max(1, Math.floor(frames.length / 3)))];
            const units = asArray(sampleFrame.units).map((u) => asRecord(u));
            const leo = units.find((u) => u.code === 'merc-leo');
            const rina = units.find((u) => u.code === 'merc-rina');
            const kael = units.find((u) => u.code === 'merc-kael');
            assert.ok(leo && rina && kael);
            assert.equal(kael.combatRole, 'mage');
            assert.ok(
                asNumber(leo.x) > asNumber(kael.x) && asNumber(leo.x) > asNumber(rina.x),
                `Frontline tank (${String(leo.x)}) must remain strictly ahead of ranger (${String(rina.x)}) and mage (${String(kael.x)})`
            );
        },
    },
    {
        id: 'T1-F5-04',
        tier: 1,
        feature: 'F5',
        name: 'Healer (merc-serena) heals injured allies during combat',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f5-04', points: 10_000, azitLevel: 5 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-serena']);
            // Challenge floor 5 so fight lasts long enough for Serena's heal skill/attacks to trigger
            setTowerHighestFloor(ctx.dbPath, user.userId, 4);
            const res = await battleTower(ctx, user.sessionId, {
                floor: 5,
                partyMercCodes: ['merc-leo', 'merc-serena'],
            });
            assert.equal(res.status, 200);
            const { frames, battleLog } = extractTowerResult(res);
            const logText = battleLog.join('\n');
            const hasHealEvent =
                logText.includes('치유') ||
                logText.includes('회복') ||
                logText.includes('힐') ||
                frames.some((f) =>
                    asArray(f.effects ?? []).some(
                        (ef) => isRecord(ef) && (ef.kind === 'heal' || ef.isHeal === true)
                    )
                );
            assert.ok(hasHealEvent, `Expected healer skill/heal effect in Tower 5F battle log/frames:\n${logText}`);
        },
    },
    {
        id: 'T1-F5-05',
        tier: 1,
        feature: 'F5',
        name: 'Dealers (merc-garr, merc-aria) deal higher offensive DPS than Healer (merc-serena)',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f5-05', points: 10_000, azitLevel: 7 });
            await hireMercs(ctx, user.sessionId, ['merc-garr', 'merc-aria', 'merc-serena']);
            const state = await getAzitState(ctx, user.sessionId);

            const garrAtk = getComputedStatNumber(extractMercComputedStats(findMerc(state, 'merc-garr')), ['atk'], 'garr');
            const ariaAtk = getComputedStatNumber(extractMercComputedStats(findMerc(state, 'merc-aria')), ['atk'], 'aria');
            const serenaAtk = getComputedStatNumber(extractMercComputedStats(findMerc(state, 'merc-serena')), ['atk'], 'serena');

            assert.ok(garrAtk > serenaAtk, `Dealer garr ATK (${garrAtk}) must exceed healer serena ATK (${serenaAtk})`);
            assert.ok(ariaAtk > serenaAtk, `Dealer aria ATK (${ariaAtk}) must exceed healer serena ATK (${serenaAtk})`);
        },
    },

    // =========================================================================
    // F6: Core Attributes (STR / AGI / INT / WIS) (5 tests)
    // =========================================================================
    {
        id: 'T1-F6-01',
        tier: 1,
        feature: 'F6',
        name: 'Each mercenary has role-appropriate STR/AGI/INT/WIS attribute distribution',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f6-01', points: 10_000, azitLevel: 7 });
            await hireMercs(ctx, user.sessionId, ALL_MERC_CODES);
            const state = await getAzitState(ctx, user.sessionId);

            const leoAttr = asRecord(findMerc(state, 'merc-leo').attributes);
            const rinaAttr = asRecord(findMerc(state, 'merc-rina').attributes);
            const kaelAttr = asRecord(findMerc(state, 'merc-kael').attributes);
            const serenaAttr = asRecord(findMerc(state, 'merc-serena').attributes);

            assert.ok(asNumber(leoAttr.str) > asNumber(kaelAttr.str), 'Tank Leo STR must exceed Mage Kael STR');
            assert.ok(asNumber(rinaAttr.agi) > asNumber(leoAttr.agi), 'Ranger Rina AGI must exceed Tank Leo AGI');
            assert.ok(asNumber(kaelAttr.int) > asNumber(leoAttr.int), 'Mage Kael INT must exceed Tank Leo INT');
            assert.ok(asNumber(serenaAttr.wis) > asNumber(leoAttr.wis), 'Healer Serena WIS must exceed Tank Leo WIS');
        },
    },
    {
        id: 'T1-F6-02',
        tier: 1,
        feature: 'F6',
        name: 'Upgrading physical merc increases STR/AGI, ATK/crit/evasion & combat damage output',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f6-02', points: 10_000, azitLevel: 5 });
            await hireMercs(ctx, user.sessionId, ['merc-garr']);
            const sBefore = await getAzitState(ctx, user.sessionId);
            const gBefore = findMerc(sBefore, 'merc-garr');
            const attrBefore = asRecord(gBefore.attributes);
            const statsBefore = extractMercComputedStats(gBefore);

            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.mercCore, 100);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.veraEssence, 100);
            for (let i = 0; i < 4; i += 1) {
                const r = await upgradeMercBody(ctx, user.sessionId, { mercCode: 'merc-garr', mode: 'material' });
                assert.equal(r.status, 200);
            }

            const sAfter = await getAzitState(ctx, user.sessionId);
            const gAfter = findMerc(sAfter, 'merc-garr');
            const attrAfter = asRecord(gAfter.attributes);
            const statsAfter = extractMercComputedStats(gAfter);

            assert.ok(asNumber(attrAfter.str) > asNumber(attrBefore.str), 'STR must increase on body upgrade');
            assert.ok(asNumber(attrAfter.agi) > asNumber(attrBefore.agi), 'AGI must increase on body upgrade');
            assert.ok(
                getComputedStatNumber(statsAfter, ['atk'], 'after') > getComputedStatNumber(statsBefore, ['atk'], 'before')
            );
            assert.ok(
                getComputedStatNumber(statsAfter, ['critPct'], 'after') >= getComputedStatNumber(statsBefore, ['critPct'], 'before')
            );
        },
    },
    {
        id: 'T1-F6-03',
        tier: 1,
        feature: 'F6',
        name: 'Upgrading Mage/Healer increases INT/WIS and improves skill power & cooldown haste',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f6-03', points: 10_000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-kael', 'merc-serena']);
            const sBefore = await getAzitState(ctx, user.sessionId);
            const kBefore = findMerc(sBefore, 'merc-kael');
            const sStatsBefore = extractMercComputedStats(findMerc(sBefore, 'merc-serena'));

            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.mercCore, 100);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.veraEssence, 100);
            for (const code of ['merc-kael', 'merc-serena']) {
                for (let i = 0; i < 4; i += 1) {
                    const r = await upgradeMercBody(ctx, user.sessionId, { mercCode: code, mode: 'material' });
                    assert.equal(r.status, 200);
                }
            }

            const sAfter = await getAzitState(ctx, user.sessionId);
            const kAfter = findMerc(sAfter, 'merc-kael');
            const sStatsAfter = extractMercComputedStats(findMerc(sAfter, 'merc-serena'));

            assert.ok(asNumber(asRecord(kAfter.attributes).int) > asNumber(asRecord(kBefore.attributes).int));
            assert.ok(
                asNumber(asRecord(findMerc(sAfter, 'merc-serena').attributes).wis) >
                    asNumber(asRecord(findMerc(sBefore, 'merc-serena').attributes).wis)
            );
            const hasteBefore = getComputedStatNumber(
                sStatsBefore,
                ['cooldownHastePct', 'hastePct', 'cdrPct', 'cooldownReductionPct'],
                'serenaBefore'
            );
            const hasteAfter = getComputedStatNumber(
                sStatsAfter,
                ['cooldownHastePct', 'hastePct', 'cdrPct', 'cooldownReductionPct'],
                'serenaAfter'
            );
            assert.ok(hasteAfter > hasteBefore, `Expected WIS growth to increase cooldown haste (${hasteBefore} -> ${hasteAfter})`);
        },
    },
    {
        id: 'T1-F6-04',
        tier: 1,
        feature: 'F6',
        name: 'computedStats exposes complete combat-derived stats (maxHp, atk, def, crit, evasion/hit, haste)',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f6-04', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-rina']);
            const state = await getAzitState(ctx, user.sessionId);
            const stats = extractMercComputedStats(findMerc(state, 'merc-rina'));

            getComputedStatNumber(stats, ['maxHp', 'hp'], 'rina');
            getComputedStatNumber(stats, ['atk'], 'rina');
            getComputedStatNumber(stats, ['def'], 'rina');
            getComputedStatNumber(stats, ['critPct'], 'rina');
            getComputedStatNumber(stats, ['evasionPct', 'dodgePct', 'hitPct', 'accuracyPct'], 'rina');
            getComputedStatNumber(stats, ['cooldownHastePct', 'hastePct', 'cdrPct', 'cooldownReductionPct'], 'rina');
        },
    },
    {
        id: 'T1-F6-05',
        tier: 1,
        feature: 'F6',
        name: 'Higher attribute/upgrade tiers yield reproducibly faster/stronger combat outcomes',
        requiresBrowser: false,
        run: async (ctx) => {
            const uWeak = await seedUser(ctx, { label: 't1-f6-05-weak', points: 5000, azitLevel: 4 });
            const uStrong = await seedUser(ctx, { label: 't1-f6-05-strong', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, uWeak.sessionId, ['merc-leo', 'merc-kael']);
            await hireMercs(ctx, uStrong.sessionId, ['merc-leo', 'merc-kael']);

            setMercUpgradeAndSkills(ctx.dbPath, uStrong.userId, 'merc-leo', { upgradeLevel: 5 });
            setMercUpgradeAndSkills(ctx.dbPath, uStrong.userId, 'merc-kael', { upgradeLevel: 5 });

            setTowerHighestFloor(ctx.dbPath, uWeak.userId, 14);
            setTowerHighestFloor(ctx.dbPath, uStrong.userId, 14);

            const weakRes = await battleTower(ctx, uWeak.sessionId, { floor: 15, partyMercCodes: ['merc-leo', 'merc-kael'] });
            const strongRes = await battleTower(ctx, uStrong.sessionId, { floor: 15, partyMercCodes: ['merc-leo', 'merc-kael'] });
            assert.equal(weakRes.status, 200);
            assert.equal(strongRes.status, 200);

            const weakTower = extractTowerResult(weakRes);
            const strongTower = extractTowerResult(strongRes);

            assert.ok(
                (strongTower.won && !weakTower.won) || (strongTower.won && weakTower.won && strongTower.durationMs < weakTower.durationMs),
                `Upgraded attributes party (won=${strongTower.won}, dur=${strongTower.durationMs}) must outperform base party (won=${weakTower.won}, dur=${weakTower.durationMs})`
            );
        },
    },

    // =========================================================================
    // F7: Main/Sub Cooldown & Passive Skill System (5 tests)
    // =========================================================================
    {
        id: 'T1-F7-01',
        tier: 1,
        feature: 'F7',
        name: 'Main skill activates automatically in combat when cooldown is met',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f7-01', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-kael']);
            setTowerHighestFloor(ctx.dbPath, user.userId, 4);
            const res = await battleTower(ctx, user.sessionId, { floor: 5, partyMercCodes: ['merc-leo', 'merc-kael'] });
            assert.equal(res.status, 200);

            const { frames, battleLog } = extractTowerResult(res);
            const logText = battleLog.join('\n');
            const mainTriggered =
                frames.some((f) =>
                    asArray(f.units ?? []).some((u) => isRecord(u) && u.side === 'ally' && u.action === 'skill_main')
                ) || logText.includes('메인') || logText.includes('메테오') || logText.includes('아이기스');
            assert.ok(mainTriggered, `Expected automatic main skill cast in replay/log:\n${logText}`);
        },
    },
    {
        id: 'T1-F7-02',
        tier: 1,
        feature: 'F7',
        name: 'Sub skill activates automatically on independent cooldown in combat',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f7-02', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-rina']);
            setTowerHighestFloor(ctx.dbPath, user.userId, 4);
            const res = await battleTower(ctx, user.sessionId, { floor: 5, partyMercCodes: ['merc-leo', 'merc-rina'] });
            assert.equal(res.status, 200);

            const { frames } = extractTowerResult(res);
            const subTriggered = frames.some((f) =>
                asArray(f.units ?? []).some((u) => isRecord(u) && u.side === 'ally' && u.action === 'skill_sub')
            );
            assert.ok(subTriggered, 'Expected automatic sub skill activation (action="skill_sub") in Tower 5F');
        },
    },
    {
        id: 'T1-F7-03',
        tier: 1,
        feature: 'F7',
        name: 'Passive skills declare valid trigger, apply frame statuses/effects & scale with isolated passiveSkillLevel',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f7-03', points: 10_000, azitLevel: 7 });
            await hireMercs(ctx, user.sessionId, ALL_MERC_CODES);
            const state = await getAzitState(ctx, user.sessionId);
            for (const code of ALL_MERC_CODES) {
                const p = asRecord(findMerc(state, code).passiveSkill, `${code}.passiveSkill`);
                assert.ok(VALID_PASSIVE_TRIGGERS.has(asString(p.trigger)), `${code} invalid passive trigger`);
                assert.ok(asString(p.effectSummary).length > 3);
            }

            setTowerHighestFloor(ctx.dbPath, user.userId, 9);
            const battle = await battleTower(ctx, user.sessionId, {
                floor: 10,
                partyMercCodes: ['merc-leo', 'merc-garr', 'merc-serena'],
            });
            assert.equal(battle.status, 200);
            const { frames } = extractTowerResult(battle);
            const passiveStatuses = new Set(['shield', 'defUp', 'atkUp', 'defDown', 'burn']);
            const hasPassiveSignal = frames.some(
                (f) =>
                    asArray(f.units ?? []).some(
                        (u) =>
                            isRecord(u) &&
                            asArray(u.statuses ?? []).some((s) => typeof s === 'string' && passiveStatuses.has(s))
                    ) ||
                    asArray(f.effects ?? []).some(
                        (ef) =>
                            isRecord(ef) &&
                            (ef.kind === 'shield' ||
                                ef.kind === 'status' ||
                                ef.kind === 'heal' ||
                                (typeof ef.label === 'string' && ef.label.length > 0))
                    )
            );
            assert.ok(hasPassiveSignal, 'Expected passive statuses/effects (shield/defUp/atkUp/heal) in Tower 10F frames');

            // Isolated passiveSkillLevel 1 vs 10 comparison (body/main/sub identical, Lv1 u0 on 35F)
            const passiveParty = ['merc-leo', 'merc-aria', 'merc-serena'];
            const uPassBase = await seedUser(ctx, { label: 't1-f7-03-pbase', points: 5000, azitLevel: 7 });
            const uPassUp = await seedUser(ctx, { label: 't1-f7-03-pup', points: 5000, azitLevel: 7 });
            await hireMercs(ctx, uPassBase.sessionId, passiveParty);
            await hireMercs(ctx, uPassUp.sessionId, passiveParty);
            for (const c of passiveParty) {
                setMercUpgradeAndSkills(ctx.dbPath, uPassUp.userId, c, { passiveSkillLevel: 10 });
            }

            const sPassBase = await getAzitState(ctx, uPassBase.sessionId);
            const sPassUp = await getAzitState(ctx, uPassUp.sessionId);
            const basePassivePct = getComputedStatNumber(
                extractMercComputedStats(findMerc(sPassBase, 'merc-serena')),
                ['passiveSkillPowerPct'],
                'serenaBase.computedStats'
            );
            const upPassivePct = getComputedStatNumber(
                extractMercComputedStats(findMerc(sPassUp, 'merc-serena')),
                ['passiveSkillPowerPct'],
                'serenaUp.computedStats'
            );
            assert.ok(
                upPassivePct > basePassivePct,
                `Expected isolated passiveSkillLevel=10 passiveSkillPowerPct (${upPassivePct}) > Lv1 (${basePassivePct})`
            );

            setTowerHighestFloor(ctx.dbPath, uPassBase.userId, 34);
            setTowerHighestFloor(ctx.dbPath, uPassUp.userId, 34);
            const rPassBase = extractTowerResult(
                await battleTower(ctx, uPassBase.sessionId, {
                    floor: 35,
                    partyMercCodes: passiveParty,
                })
            );
            const rPassUp = extractTowerResult(
                await battleTower(ctx, uPassUp.sessionId, {
                    floor: 35,
                    partyMercCodes: passiveParty,
                })
            );

            const allyHpRatio = (frameList: typeof frames): number => {
                const last = frameList[frameList.length - 1];
                const allies = asArray(last?.units ?? []).filter((u) => isRecord(u) && u.side === 'ally') as Array<Record<string, unknown>>;
                const totalMax = allies.reduce((acc, u) => acc + Math.max(1, Number(u.maxHp ?? 1)), 0);
                const totalHp = allies.reduce((acc, u) => acc + Math.max(0, Number(u.hp ?? 0)), 0);
                return totalMax > 0 ? totalHp / totalMax : 0;
            };
            const baseHpRatio = allyHpRatio(rPassBase.frames);
            const upHpRatio = allyHpRatio(rPassUp.frames);
            const passiveImproved =
                (rPassUp.won && !rPassBase.won) ||
                (!rPassBase.won && !rPassUp.won && rPassUp.durationMs > rPassBase.durationMs * 1.5) ||
                (rPassBase.won && rPassUp.won && (rPassUp.durationMs < rPassBase.durationMs || upHpRatio > baseHpRatio));
            assert.ok(
                passiveImproved,
                `Isolated passiveSkillLevel=10 on 35F must outperform Lv1 (baseWon=${rPassBase.won}, dur=${rPassBase.durationMs}, hpRatio=${baseHpRatio.toFixed(3)}; upWon=${rPassUp.won}, dur=${rPassUp.durationMs}, hpRatio=${upHpRatio.toFixed(3)})`
            );
        },
    },
    {
        id: 'T1-F7-04',
        tier: 1,
        feature: 'F7',
        name: 'Upgrading main, sub & passive skills boosts real combat performance',
        requiresBrowser: false,
        run: async (ctx) => {
            const uBase = await seedUser(ctx, { label: 't1-f7-04-base', points: 5000, azitLevel: 5 });
            const uUp = await seedUser(ctx, { label: 't1-f7-04-up', points: 5000, azitLevel: 5 });
            const party = ['merc-leo', 'merc-garr', 'merc-serena'];
            await hireMercs(ctx, uBase.sessionId, party);
            await hireMercs(ctx, uUp.sessionId, party);

            for (const code of party) {
                setMercUpgradeAndSkills(ctx.dbPath, uUp.userId, code, {
                    mainSkillLevel: 10,
                    subSkillLevel: 10,
                    passiveSkillLevel: 10,
                });
            }

            setTowerHighestFloor(ctx.dbPath, uBase.userId, 29);
            setTowerHighestFloor(ctx.dbPath, uUp.userId, 29);
            const rBase = await battleTower(ctx, uBase.sessionId, { floor: 30, partyMercCodes: party });
            const rUp = await battleTower(ctx, uUp.sessionId, { floor: 30, partyMercCodes: party });
            assert.equal(rBase.status, 200);
            assert.equal(rUp.status, 200);

            const baseTower = extractTowerResult(rBase);
            const upTower = extractTowerResult(rUp);

            assert.ok(
                (upTower.won && !baseTower.won) ||
                    (upTower.won && baseTower.won && upTower.durationMs < baseTower.durationMs),
                `Skill-upgraded party (won=${upTower.won}, dur=${upTower.durationMs}) must outperform Lv1-skill party (won=${baseTower.won}, dur=${baseTower.durationMs})`
            );
        },
    },
    {
        id: 'T1-F7-05',
        tier: 1,
        feature: 'F7',
        name: 'Expedition claim executes cooldown main/sub & passive skill simulation',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f7-05', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-kael', 'merc-serena']);
            seedDish(ctx.dbPath, user.userId, 'dish-tomato-stew', 2);

            const startRes = await startExpedition(ctx, user.sessionId, {
                zoneId: 'zone-goblin',
                partyMercCodes: ['merc-leo', 'merc-kael', 'merc-serena'],
                dishRecipeId: 'dish-tomato-stew',
            });
            assert.equal(startRes.status, 200, `Start expedition failed: ${startRes.rawText}`);
            const sAfterStart = await getAzitState(ctx, user.sessionId);
            const expId = asNumber(asRecord(asArray(sAfterStart.activeExpeditions)[0]).id);
            backdateExpedition(ctx.dbPath, expId, Date.now() - 10_000);

            const claimRes = await claimExpedition(ctx, user.sessionId, expId);
            assert.equal(claimRes.status, 200, `Claim expedition failed: ${claimRes.rawText}`);
            const { frames } = extractClaimResult(claimRes);
            assert.ok(frames.length > 0, 'Expected Expedition claim to return combat frames');
            const hasSkillAction = frames.some((f) =>
                asArray(f.units ?? []).some(
                    (u) => isRecord(u) && u.side === 'ally' && (u.action === 'skill_main' || u.action === 'skill_sub')
                )
            );
            assert.ok(hasSkillAction, 'Expected Expedition combat frames to contain skill_main/skill_sub actions');
        },
    },

    // =========================================================================
    // F8: Unified Tower & Expedition Combat Engine (5 tests)
    // =========================================================================
    {
        id: 'T1-F8-01',
        tier: 1,
        feature: 'F8',
        name: 'POST /expeditions/simulate computes preview win rate using unified combat engine',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f8-01', points: 5000, azitLevel: 5 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr', 'merc-serena']);
            seedDish(ctx.dbPath, user.userId, 'dish-carrot-soup', 2);

            const simRes = await simulateExpedition(ctx, user.sessionId, {
                zoneId: 'zone-goblin',
                partyMercCodes: ['merc-leo', 'merc-garr', 'merc-serena'],
                dishRecipeId: 'dish-carrot-soup',
            });
            assert.equal(simRes.status, 200, `POST /expeditions/simulate failed: ${simRes.rawText}`);
            const data = asRecord(simRes.json.data ?? simRes.json, 'simulate response');
            const winRate = asNumber(data.predictedWinRate ?? data.winRatePct, 'predictedWinRate');
            assert.ok(winRate >= 0 && winRate <= 100, `predictedWinRate out of range: ${winRate}`);
        },
    },
    {
        id: 'T1-F8-02',
        tier: 1,
        feature: 'F8',
        name: 'POST /expeditions/simulate differentiates balanced 5-role upgraded vs weak party',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f8-02', points: 10_000, azitLevel: 7 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr', 'merc-aria', 'merc-rina', 'merc-serena']);
            seedDish(ctx.dbPath, user.userId, 'dish-knight-feast', 4);

            const weakSim = await simulateExpedition(ctx, user.sessionId, {
                zoneId: 'zone-wyvern',
                partyMercCodes: ['merc-aria', 'merc-rina'],
                dishRecipeId: 'dish-knight-feast',
            });
            assert.equal(weakSim.status, 200);
            const weakRate = asNumber(asRecord(weakSim.json.data ?? weakSim.json).predictedWinRate ?? asRecord(weakSim.json.data ?? weakSim.json).winRatePct);

            for (const c of ['merc-leo', 'merc-garr', 'merc-serena']) {
                setMercUpgradeAndSkills(ctx.dbPath, user.userId, c, {
                    upgradeLevel: 6,
                    mainSkillLevel: 5,
                    subSkillLevel: 5,
                    passiveSkillLevel: 5,
                });
                setMercLevelAndXp(ctx.dbPath, user.userId, c, 10, 0);
            }

            const strongSim = await simulateExpedition(ctx, user.sessionId, {
                zoneId: 'zone-wyvern',
                partyMercCodes: ['merc-leo', 'merc-garr', 'merc-serena'],
                dishRecipeId: 'dish-knight-feast',
            });
            assert.equal(strongSim.status, 200);
            const strongRate = asNumber(asRecord(strongSim.json.data ?? strongSim.json).predictedWinRate ?? asRecord(strongSim.json.data ?? strongSim.json).winRatePct);

            assert.ok(
                strongRate > weakRate,
                `Upgraded balanced party winRate (${strongRate}%) must exceed weak partial party (${weakRate}%)`
            );
        },
    },
    {
        id: 'T1-F8-03',
        tier: 1,
        feature: 'F8',
        name: 'Expedition start & claim align with unified simulate engine & AzitCombatFrameUnit contract',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f8-03', points: 5000, azitLevel: 5 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr']);
            seedDish(ctx.dbPath, user.userId, 'dish-carrot-soup', 2);

            const simRes = await simulateExpedition(ctx, user.sessionId, {
                zoneId: 'zone-slime',
                partyMercCodes: ['merc-leo', 'merc-garr'],
                dishRecipeId: 'dish-carrot-soup',
            });
            assert.equal(simRes.status, 200);
            const simRate = asNumber(asRecord(simRes.json.data ?? simRes.json).predictedWinRate ?? asRecord(simRes.json.data ?? simRes.json).winRatePct);

            const startRes = await startExpedition(ctx, user.sessionId, {
                zoneId: 'zone-slime',
                partyMercCodes: ['merc-leo', 'merc-garr'],
                dishRecipeId: 'dish-carrot-soup',
            });
            assert.equal(startRes.status, 200);
            const state = await getAzitState(ctx, user.sessionId);
            const exp = asRecord(asArray(state.activeExpeditions)[0]);
            assert.ok(Math.abs(asNumber(exp.predictedWinRate) - simRate) <= 2, 'start predictedWinRate must align with /simulate');

            backdateExpedition(ctx.dbPath, asNumber(exp.id), Date.now() - 5000);
            const claimRes = await claimExpedition(ctx, user.sessionId, asNumber(exp.id));
            assert.equal(claimRes.status, 200);
            const { frames } = extractClaimResult(claimRes);
            const firstUnit = asRecord(asArray(frames[0].units)[0]);
            asString(firstUnit.combatRole, 'unit.combatRole');
            asNumber(firstUnit.level, 'unit.level');
            assert.equal(typeof firstUnit.isBoss, 'boolean');
        },
    },
    {
        id: 'T1-F8-04',
        tier: 1,
        feature: 'F8',
        name: 'Tower battle frames conform strictly to AzitCombatFrameUnit contract with enemy levels',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f8-04', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-kael']);
            setTowerHighestFloor(ctx.dbPath, user.userId, 9);

            const res = await battleTower(ctx, user.sessionId, { floor: 10, partyMercCodes: ['merc-leo', 'merc-kael'] });
            assert.equal(res.status, 200);
            const { frames } = extractTowerResult(res);
            assert.ok(frames.length > 0);

            const units = asArray(frames[0].units).map((u) => asRecord(u));
            const enemies = units.filter((u) => u.side === 'enemy');
            assert.ok(enemies.length > 0, 'Expected enemy units in Tower frame');
            for (const e of enemies) {
                asString(e.combatRole, 'enemy.combatRole');
                const lv = asNumber(e.level, 'enemy.level');
                assert.ok(lv > 1, `Expected Tower 10F enemy level > 1, got ${lv}`);
                assert.equal(typeof e.isBoss, 'boolean');
            }
        },
    },
    {
        id: 'T1-F8-05',
        tier: 1,
        feature: 'F8',
        name: 'Browser Camp Battlefield renders explicit monster level & unified Expedition preview rate',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f8-05', points: 5000, azitLevel: 5 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr', 'merc-serena']);
            seedDish(ctx.dbPath, user.userId, 'dish-tomato-stew', 2);
            const startRes = await startExpedition(ctx, user.sessionId, {
                zoneId: 'zone-forest',
                partyMercCodes: ['merc-leo', 'merc-garr', 'merc-serena'],
                dishRecipeId: 'dish-tomato-stew',
            });
            assert.equal(startRes.status, 200);

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '실시간 전장', 15_000);
                    const canvasSel = await findCampBattlefieldCanvasSelector(page);
                    assert.ok(canvasSel, 'Expected active expedition battlefield canvas');
                    const hudTxt = await getCampBattlefieldContainerText(page, canvasSel);
                    assert.ok(/Lv\.?\s*(?:[2-9]\d*|1\d+)/i.test(hudTxt), `Expected explicit enemy level (>Lv.1) in Camp Battlefield HUD, got: ${hudTxt}`);
                }
            );
        },
    },

    // =========================================================================
    // F9: Monster Levels & High-Difficulty Balance (5 tests)
    // =========================================================================
    {
        id: 'T1-F9-01',
        tier: 1,
        feature: 'F9',
        name: 'Expedition zones & Tower floors 1-200F expose monotonically increasing monsterLevel',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f9-01', points: 5000 });
            const state = await getAzitState(ctx, user.sessionId);

            const zoneIds = ['zone-slime', 'zone-goblin', 'zone-forest', 'zone-golem', 'zone-wyvern', 'zone-dragon'];
            let prevZoneLv = 0;
            for (const zid of zoneIds) {
                const lv = extractZoneMonsterLevel(findCatalogZone(state, zid));
                assert.ok(lv > prevZoneLv, `Zone ${zid} monsterLevel (${lv}) must exceed previous (${prevZoneLv})`);
                prevZoneLv = lv;
            }

            const floorsRes = await getTowerFloors(ctx, user.sessionId, 1, 200);
            assert.equal(floorsRes.status, 200);
            const floorsData = asRecord(floorsRes.json.data);
            const floors = asArray(floorsData.floors, 'tower.floors').map((f) => asRecord(f));
            assert.equal(floors.length, 200);

            const lv1 = extractFloorMonsterLevel(floors[0]);
            const lv50 = extractFloorMonsterLevel(floors[49]);
            const lv100 = extractFloorMonsterLevel(floors[99]);
            const lv200 = extractFloorMonsterLevel(floors[199]);
            assert.ok(lv1 < lv50 && lv50 < lv100 && lv100 < lv200, `Tower monster levels must scale steeply: ${lv1}, ${lv50}, ${lv100}, ${lv200}`);
        },
    },
    {
        id: 'T1-F9-02',
        tier: 1,
        feature: 'F9',
        name: 'High-difficulty Expedition (zone-dragon) rejects/defeats Lv1 un-upgraded party vs upgraded 5-role',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f9-02', points: 20_000, azitLevel: 7 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr', 'merc-aria', 'merc-serena']);
            seedDish(ctx.dbPath, user.userId, 'dish-dragon-elixir', 4, 2);

            const unupgraded = await simulateExpedition(ctx, user.sessionId, {
                zoneId: 'zone-dragon',
                partyMercCodes: ['merc-garr', 'merc-aria'],
                dishRecipeId: 'dish-dragon-elixir',
            });
            assert.equal(unupgraded.status, 200);
            const weakRate = asNumber(asRecord(unupgraded.json.data ?? unupgraded.json).predictedWinRate ?? asRecord(unupgraded.json.data ?? unupgraded.json).winRatePct);
            assert.ok(weakRate < 50, `Expected un-upgraded mono-role dragon winRate < 50%, got ${weakRate}%`);

            for (const c of ['merc-leo', 'merc-garr', 'merc-serena']) {
                setMercLevelAndXp(ctx.dbPath, user.userId, c, 15, 0);
                setMercUpgradeAndSkills(ctx.dbPath, user.userId, c, {
                    upgradeLevel: 8,
                    mainSkillLevel: 7,
                    subSkillLevel: 7,
                    passiveSkillLevel: 7,
                });
            }

            const upgraded = await simulateExpedition(ctx, user.sessionId, {
                zoneId: 'zone-dragon',
                partyMercCodes: ['merc-leo', 'merc-garr', 'merc-serena'],
                dishRecipeId: 'dish-dragon-elixir',
                dishQuality: 'special',
            });
            assert.equal(upgraded.status, 200);
            const strongRate = asNumber(asRecord(upgraded.json.data ?? upgraded.json).predictedWinRate ?? asRecord(upgraded.json.data ?? upgraded.json).winRatePct);
            assert.ok(strongRate > weakRate + 20, `Expected upgraded balanced party dragon winRate (${strongRate}%) >> weak (${weakRate}%)`);
        },
    },
    {
        id: 'T1-F9-03',
        tier: 1,
        feature: 'F9',
        name: 'Steepened Tower balance: un-upgraded Lv1 fails 30F while upgraded balanced party clears 30F',
        requiresBrowser: false,
        run: async (ctx) => {
            const uWeak = await seedUser(ctx, { label: 't1-f9-03-weak', points: 10_000, azitLevel: 7 });
            const uStrong = await seedUser(ctx, { label: 't1-f9-03-strong', points: 10_000, azitLevel: 7 });
            await hireMercs(ctx, uWeak.sessionId, ['merc-garr', 'merc-aria', 'merc-rina']);
            await hireMercs(ctx, uStrong.sessionId, ['merc-leo', 'merc-kael', 'merc-serena']);

            setTowerHighestFloor(ctx.dbPath, uWeak.userId, 29);
            setTowerHighestFloor(ctx.dbPath, uStrong.userId, 29);

            setMercLevelAndXp(ctx.dbPath, uStrong.userId, 'merc-leo', 15, 0);
            setMercLevelAndXp(ctx.dbPath, uStrong.userId, 'merc-kael', 15, 0);
            setMercLevelAndXp(ctx.dbPath, uStrong.userId, 'merc-serena', 15, 0);
            for (const c of ['merc-leo', 'merc-kael', 'merc-serena']) {
                setMercUpgradeAndSkills(ctx.dbPath, uStrong.userId, c, {
                    upgradeLevel: 7,
                    mainSkillLevel: 6,
                    subSkillLevel: 6,
                    passiveSkillLevel: 6,
                });
            }

            const weakRes = await battleTower(ctx, uWeak.sessionId, {
                floor: 30,
                partyMercCodes: ['merc-garr', 'merc-aria', 'merc-rina'],
            });
            assert.equal(weakRes.status, 200);
            const weakData = extractTowerResult(weakRes);
            assert.equal(weakData.won, false, 'Un-upgraded Lv1 mono-role party should lose on steepened 30F boss');

            const strongRes = await battleTower(ctx, uStrong.sessionId, {
                floor: 30,
                partyMercCodes: ['merc-leo', 'merc-kael', 'merc-serena'],
            });
            assert.equal(strongRes.status, 200);
            const strongData = extractTowerResult(strongRes);
            assert.equal(strongData.won, true, 'Upgraded balanced 5-role party should clear 30F boss');
        },
    },
    {
        id: 'T1-F9-04',
        tier: 1,
        feature: 'F9',
        name: 'Browser Expedition Dispatch modal displays explicit monster levels on zones',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f9-04', points: 5000, azitLevel: 5 });
            await hireMercs(ctx, user.sessionId, ['merc-leo']);

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '용병 토벌 캠프', 15_000);
                    await openExpeditionModal(page);
                    const modalTxt = await getOpenModalText(page, '몬스터 토벌 원정 편성');
                    assert.ok(/Lv\.?\s*\d+/i.test(modalTxt), `Expected monster Lv. badges in Expedition Dispatch modal, got:\n${modalTxt}`);
                }
            );
        },
    },
    {
        id: 'T1-F9-05',
        tier: 1,
        feature: 'F9',
        name: 'Browser Vera Tower Lobby & Fullscreen battle HUD display floor monster level',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f9-05', points: 5000, azitLevel: 5 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr']);

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '용병 토벌 캠프', 15_000);
                    await openTowerLobbyModal(page);
                    const lobbyTxt = await page.evaluate(
                        () => document.querySelector('[data-testid="azit-tower-lobby"], [data-tower-lobby="true"]')?.textContent ?? ''
                    );
                    assert.ok(/Lv\.?\s*\d+/i.test(lobbyTxt), `Expected monster level in Tower lobby, got: ${lobbyTxt.slice(0, 300)}`);

                    const started = await page.evaluate(() => {
                        const btn = document.querySelector('[data-testid="azit-tower-start-battle"]');
                        if (!(btn instanceof HTMLButtonElement) || btn.disabled) return false;
                        btn.click();
                        return true;
                    });
                    assert.ok(started, 'Expected enabled start battle button on 1F');
                    await page.waitForSelector('[data-testid="azit-tower-fullscreen"]', { timeout: 10_000 });
                    const fsTxt = await page.evaluate(
                        () => document.querySelector('[data-testid="azit-tower-fullscreen"]')?.textContent ?? ''
                    );
                    assert.ok(/Lv\.?\s*\d+/i.test(fsTxt), 'Expected monster level in Tower fullscreen HUD');
                }
            );
        },
    },

    // =========================================================================
    // F10: Code-Based Multi-Layered Monster Graphics (5 tests)
    // =========================================================================
    {
        id: 'T1-F10-01',
        tier: 1,
        feature: 'F10',
        name: 'Camp Expedition Battlefield renders multi-layered procedural monster art & animates',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f10-01', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-kael']);
            seedDish(ctx.dbPath, user.userId, 'dish-carrot-soup', 2);
            const startRes = await startExpedition(ctx, user.sessionId, {
                zoneId: 'zone-goblin',
                partyMercCodes: ['merc-leo', 'merc-kael'],
                dishRecipeId: 'dish-carrot-soup',
            });
            assert.equal(startRes.status, 200);

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '실시간 전장', 15_000);
                    const sel = await findCampBattlefieldCanvasSelector(page);
                    assert.ok(sel, 'Expected Camp Battlefield canvas');
                    await assertCanvasMultiLayerAndAnimating(page, sel, {
                        delayMs: 550,
                        minDistinctColors: 12,
                        minChangedEnemyPixels: 50,
                    });
                }
            );
        },
    },
    {
        id: 'T1-F10-02',
        tier: 1,
        feature: 'F10',
        name: 'Tower 1F fullscreen Canvas renders multi-layered monster art & animates before 2x/skip',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f10-02', points: 5000, azitLevel: 5 });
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
                    await page.waitForSelector('[data-testid="azit-tower-canvas"]', { timeout: 10_000 });
                    await assertZIndexAboveNav(page, '[data-testid="azit-tower-fullscreen"]');
                    await assertCanvasMultiLayerAndAnimating(page, '[data-testid="azit-tower-canvas"]', {
                        delayMs: 550,
                        minDistinctColors: 12,
                        minChangedEnemyPixels: 50,
                    });
                }
            );
        },
    },
    {
        id: 'T1-F10-03',
        tier: 1,
        feature: 'F10',
        name: 'Tower Boss floor (5F) renders rich multi-layered boss monster graphics & boss HUD',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f10-03', points: 5000, azitLevel: 4 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-kael', 'merc-serena']);
            setTowerHighestFloor(ctx.dbPath, user.userId, 4);

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '용병 토벌 캠프', 15_000);
                    await openTowerLobbyModal(page);
                    await page.click('[data-tower-floor="5"]');
                    await page.click('[data-testid="azit-tower-start-battle"]');
                    await page.waitForSelector('[data-testid="azit-tower-canvas"]', { timeout: 10_000 });
                    await assertCanvasMultiLayerAndAnimating(page, '[data-testid="azit-tower-canvas"]', {
                        delayMs: 550,
                        minDistinctColors: 14,
                        minChangedEnemyPixels: 50,
                    });
                }
            );
        },
    },
    {
        id: 'T1-F10-04',
        tier: 1,
        feature: 'F10',
        name: 'Boss Expedition zone (zone-wyvern) renders distinct multi-layered boss Canvas art on Camp',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f10-04', points: 10_000, azitLevel: 6 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr', 'merc-serena']);
            seedDish(ctx.dbPath, user.userId, 'dish-knight-feast', 2);
            const res = await startExpedition(ctx, user.sessionId, {
                zoneId: 'zone-wyvern',
                partyMercCodes: ['merc-leo', 'merc-garr', 'merc-serena'],
                dishRecipeId: 'dish-knight-feast',
            });
            assert.equal(res.status, 200);

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '홍련의 와이번', 15_000).catch(() => waitForText(page, '창공 와이번 둥지', 15_000));
                    const sel = await findCampBattlefieldCanvasSelector(page);
                    assert.ok(sel, 'Expected Camp Battlefield canvas for zone-wyvern');
                    await assertCanvasMultiLayerAndAnimating(page, sel, {
                        delayMs: 550,
                        minDistinctColors: 12,
                        minChangedEnemyPixels: 50,
                    });
                }
            );
        },
    },
    {
        id: 'T1-F10-05',
        tier: 1,
        feature: 'F10',
        name: 'Mobile (375x812) renders multi-layered animated Canvas on Camp & Tower within viewport',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f10-05', points: 5000, azitLevel: 5 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr']);
            seedDish(ctx.dbPath, user.userId, 'dish-carrot-soup', 2);
            await startExpedition(ctx, user.sessionId, {
                zoneId: 'zone-slime',
                partyMercCodes: ['merc-leo'],
                dishRecipeId: 'dish-carrot-soup',
            });

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 375, height: 812 },
                async (page) => {
                    await waitForText(page, '실시간 전장', 15_000);
                    const campSel = await findCampBattlefieldCanvasSelector(page, 100, 80);
                    assert.ok(campSel, 'Expected Camp canvas on 375x812');
                    await assertCanvasMultiLayerAndAnimating(page, campSel, {
                        delayMs: 550,
                        minWidth: 100,
                        minHeight: 80,
                        minDistinctColors: 12,
                        minChangedEnemyPixels: 50,
                    });

                    await openTowerLobbyModal(page);
                    await page.click('[data-testid="azit-tower-start-battle"]');
                    await page.waitForSelector('[data-testid="azit-tower-canvas"]', { timeout: 10_000 });
                    await assertCanvasMultiLayerAndAnimating(page, '[data-testid="azit-tower-canvas"]', {
                        delayMs: 550,
                        minWidth: 100,
                        minHeight: 80,
                        minDistinctColors: 12,
                        minChangedEnemyPixels: 50,
                    });
                }
            );
        },
    },

    // =========================================================================
    // F11: Production Integration, Auth, Responsive Layout & Rule 6 (5 tests)
    // =========================================================================
    {
        id: 'T1-F11-01',
        tier: 1,
        feature: 'F11',
        name: 'Rule 6 3-endpoint live verification passes on isolated DB (/health, /mini-apps, /news)',
        requiresBrowser: false,
        run: async (ctx) => {
            const h = await jsonGet(ctx.apiBaseUrl, '/health');
            assert.equal(h.status, 200);
            assert.equal(h.json.status, 'ok');
            assert.equal(h.json.db, 'connected');

            const apps = await jsonGet(ctx.apiBaseUrl, '/api/mini-apps');
            assert.equal(apps.status, 200);
            assert.equal(apps.json.success, true);
            const appList = asArray(apps.json.apps ?? apps.json.data, 'mini-apps list');
            const activeUtilities = appList.filter((a) => isRecord(a) && a.status === 'active' && a.category !== 'game');
            assert.ok(activeUtilities.length >= 10, `Expected >=10 active utilities, got ${activeUtilities.length}`);

            const news = await jsonGet(ctx.apiBaseUrl, '/api/news?limit=1');
            assert.equal(news.status, 200);
            assert.equal(news.json.success, true);
        },
    },
    {
        id: 'T1-F11-02',
        tier: 1,
        feature: 'F11',
        name: 'All Azit overhaul endpoints enforce 401 when unauthenticated',
        requiresBrowser: false,
        run: async (ctx) => {
            const getState = await jsonGet(ctx.apiBaseUrl, '/api/azit-game/state');
            assert.equal(getState.status, 401);

            const getFloors = await jsonGet(ctx.apiBaseUrl, '/api/azit-game/tower/floors');
            assert.equal(getFloors.status, 401);

            const postBodyUp = await upgradeMercBody(ctx, '', { mercCode: 'merc-leo', mode: 'material' });
            assert.equal(postBodyUp.status, 401);

            const postSkillUp = await upgradeMercSkill(ctx, '', { mercCode: 'merc-leo', skillSlot: 'passive' });
            assert.equal(postSkillUp.status, 401);

            const postSim = await simulateExpedition(ctx, '', { zoneId: 'zone-slime', partyMercCodes: ['merc-leo'] });
            assert.equal(postSim.status, 401);

            const postTower = await battleTower(ctx, '', { floor: 1, partyMercCodes: ['merc-leo'] });
            assert.equal(postTower.status, 401);
        },
    },
    {
        id: 'T1-F11-03',
        tier: 1,
        feature: 'F11',
        name: '/mypage?section=dashboard&zone=camp renders cleanly at 1280x800 with Rule 2 container',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f11-03', points: 1000 });
            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '용병 토벌 캠프', 15_000);
                    await assertRule2RootContainer(page, '/mypage camp 1280x800');
                    await assertNoHorizontalOverflow(page, '/mypage camp 1280x800');
                }
            );
        },
    },
    {
        id: 'T1-F11-04',
        tier: 1,
        feature: 'F11',
        name: '/minihome/me Camp entry renders cleanly at 1280x800 with Rule 2 container',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f11-04', points: 1000 });
            await openAuthedPage(
                ctx,
                user.sessionId,
                '/minihome/me',
                { width: 1280, height: 800 },
                async (page) => {
                    await openCampFromMinihome(page);
                    await assertRule2RootContainer(page, '/minihome/me camp 1280x800');
                    await assertNoHorizontalOverflow(page, '/minihome/me camp 1280x800');
                }
            );
        },
    },
    {
        id: 'T1-F11-05',
        tier: 1,
        feature: 'F11',
        name: 'Rule 3 zero-mock-data check: fresh user displays honest empty states & zero fake entries',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't1-f11-05', points: 0 });
            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '용병 토벌 캠프', 15_000);
                    const campTxt = await page.evaluate(() => document.body.innerText);
                    assert.ok(campTxt.includes('0/200F'), 'Expected 0/200F on fresh user');
                    assert.ok(campTxt.includes('출정 중인 원정대가 없습니다'), 'Expected honest empty expedition state');
                    assert.ok(!campTxt.includes('MOCK_'), 'Mock string detected in DOM');

                    const canvas = await findCampBattlefieldCanvasSelector(page, 1, 1);
                    assert.equal(canvas, null, 'Empty user must NOT render battlefield canvas');

                    await openMercGuildModal(page);
                    const guildTxt = await getOpenModalText(page, '용병 길드');
                    assert.ok(!guildTxt.includes('영입됨 · Lv.'), 'Fresh user must have 0 hired mercenaries');
                    await clickModalButtonByText(page, '용병 그룹 편성', '용병 길드');
                    const groupTxt = await getOpenModalText(page, '용병 길드');
                    assert.ok(!groupTxt.includes('Legacy Squad'), 'Fresh user must have 0 fake groups');
                }
            );
        },
    },
];

if (isMainModule(import.meta.url)) {
    runStandaloneTier('Tier 1 (Features F1..F11)', tier1Cases).catch((err) => {
        console.error(err);
        process.exit(1);
    });
}
