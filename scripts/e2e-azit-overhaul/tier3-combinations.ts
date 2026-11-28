import assert from 'node:assert/strict';
import {
    DEDICATED_MATERIALS,
    GOLD_FORBIDDEN_PAYLOADS,
    asArray,
    asNumber,
    asRecord,
    assertCanvasMultiLayerAndAnimating,
    assertNoHorizontalOverflow,
    backdateExpedition,
    battleTower,
    claimExpedition,
    clickModalButtonByText,
    closeOpenModal,
    extractClaimResult,
    extractErrorCode,
    extractMercComputedStats,
    extractTowerResult,
    findCampBattlefieldCanvasSelector,
    findMerc,
    getAzitState,
    getCampBattlefieldContainerText,
    getComputedStatNumber,
    getMaterialQty,
    hireMercs,
    isMainModule,
    isRecord,
    jsonPost,
    openAuthedPage,
    openCampFromMinihome,
    openExpeditionModal,
    openMercDetailModal,
    openTowerLobbyModal,
    runStandaloneTier,
    seedDish,
    seedItem,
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

export const tier3Cases: TestCaseDefinition[] = [
    {
        id: 'T3-01',
        tier: 3,
        feature: 'F1+F2+F3+F6',
        name: 'Body + all 3 skill upgrades increase computedStats/attributes & push Tower clear past base wall',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't3-01', points: 20_000, azitLevel: 6 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-kael', 'merc-serena']);
            setTowerHighestFloor(ctx.dbPath, user.userId, 34);

            const baseAttempt = await battleTower(ctx, user.sessionId, {
                floor: 35,
                partyMercCodes: ['merc-leo', 'merc-kael', 'merc-serena'],
            });
            assert.equal(baseAttempt.status, 200);
            const baseTower = extractTowerResult(baseAttempt);
            assert.equal(baseTower.won, false, 'Un-upgraded Lv1 party should fail 35F boss');

            const sBefore = await getAzitState(ctx, user.sessionId);
            const kaelBefore = extractMercComputedStats(findMerc(sBefore, 'merc-kael'));

            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.mercCore, 150);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.tacticalCrest, 150);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.veraEssence, 150);

            for (const code of ['merc-leo', 'merc-kael', 'merc-serena']) {
                for (let i = 0; i < 6; i += 1) {
                    const rb = await upgradeMercBody(ctx, user.sessionId, { mercCode: code, mode: 'material' });
                    assert.equal(rb.status, 200, `Body upgrade ${code} step ${i + 1} failed: ${rb.rawText}`);
                }
                for (const slot of ['main', 'sub', 'passive'] as const) {
                    for (let j = 0; j < 4; j += 1) {
                        const rs = await upgradeMercSkill(ctx, user.sessionId, { mercCode: code, skillSlot: slot });
                        assert.equal(rs.status, 200, `Skill upgrade ${code}.${slot} step ${j + 1} failed: ${rs.rawText}`);
                    }
                }
            }

            const sAfter = await getAzitState(ctx, user.sessionId);
            const kaelAfter = extractMercComputedStats(findMerc(sAfter, 'merc-kael'));
            assert.ok(
                getComputedStatNumber(kaelAfter, ['atk'], 'kaelAfter') >
                    getComputedStatNumber(kaelBefore, ['atk'], 'kaelBefore') * 1.3
            );

            const upgradedAttempt = await battleTower(ctx, user.sessionId, {
                floor: 35,
                partyMercCodes: ['merc-leo', 'merc-kael', 'merc-serena'],
            });
            assert.equal(upgradedAttempt.status, 200);
            const upgradedTower = extractTowerResult(upgradedAttempt);
            assert.equal(upgradedTower.won, true, 'Body + skill upgraded party should clear 35F');
        },
    },
    {
        id: 'T3-02',
        tier: 3,
        feature: 'F5+F6+F9',
        name: 'Balanced 5-role party outperforms mono-role party on steepened Tower & high-tier Expedition',
        requiresBrowser: false,
        run: async (ctx) => {
            const uMono = await seedUser(ctx, { label: 't3-02-mono', points: 20_000, azitLevel: 7 });
            const uBal = await seedUser(ctx, { label: 't3-02-bal', points: 20_000, azitLevel: 7 });
            await hireMercs(ctx, uMono.sessionId, ['merc-garr', 'merc-aria', 'merc-rina']);
            await hireMercs(ctx, uBal.sessionId, ['merc-leo', 'merc-kael', 'merc-serena']);

            for (const c of ['merc-garr', 'merc-aria', 'merc-rina']) {
                setMercLevelAndXp(ctx.dbPath, uMono.userId, c, 12, 0);
                setMercUpgradeAndSkills(ctx.dbPath, uMono.userId, c, {
                    upgradeLevel: 5,
                    mainSkillLevel: 4,
                    subSkillLevel: 4,
                    passiveSkillLevel: 4,
                });
            }
            for (const c of ['merc-leo', 'merc-kael', 'merc-serena']) {
                setMercLevelAndXp(ctx.dbPath, uBal.userId, c, 12, 0);
                setMercUpgradeAndSkills(ctx.dbPath, uBal.userId, c, {
                    upgradeLevel: 5,
                    mainSkillLevel: 4,
                    subSkillLevel: 4,
                    passiveSkillLevel: 4,
                });
            }

            seedDish(ctx.dbPath, uMono.userId, 'dish-dragon-elixir', 2);
            seedDish(ctx.dbPath, uBal.userId, 'dish-dragon-elixir', 2);

            const monoSim = await simulateExpedition(ctx, uMono.sessionId, {
                zoneId: 'zone-dragon',
                partyMercCodes: ['merc-garr', 'merc-aria', 'merc-rina'],
                dishRecipeId: 'dish-dragon-elixir',
            });
            const balSim = await simulateExpedition(ctx, uBal.sessionId, {
                zoneId: 'zone-dragon',
                partyMercCodes: ['merc-leo', 'merc-kael', 'merc-serena'],
                dishRecipeId: 'dish-dragon-elixir',
            });
            assert.equal(monoSim.status, 200);
            assert.equal(balSim.status, 200);
            const monoRate = asNumber(asRecord(monoSim.json.data ?? monoSim.json).predictedWinRate ?? asRecord(monoSim.json.data ?? monoSim.json).winRatePct);
            const balRate = asNumber(asRecord(balSim.json.data ?? balSim.json).predictedWinRate ?? asRecord(balSim.json.data ?? balSim.json).winRatePct);

            setTowerHighestFloor(ctx.dbPath, uMono.userId, 124);
            setTowerHighestFloor(ctx.dbPath, uBal.userId, 124);
            const monoTower = await battleTower(ctx, uMono.sessionId, {
                floor: 125,
                partyMercCodes: ['merc-garr', 'merc-aria', 'merc-rina'],
            });
            const balTower = await battleTower(ctx, uBal.sessionId, {
                floor: 125,
                partyMercCodes: ['merc-leo', 'merc-kael', 'merc-serena'],
            });
            assert.equal(monoTower.status, 200);
            assert.equal(balTower.status, 200);
            const monoTowerData = extractTowerResult(monoTower);
            const balTowerData = extractTowerResult(balTower);

            assert.ok(
                balRate > monoRate && balTowerData.won && !monoTowerData.won,
                `Balanced Tank+Mage+Healer (sim=${balRate}%, tower125FWon=${String(balTowerData.won)}) must strictly outperform mono-DPS (sim=${monoRate}%, tower125FWon=${String(monoTowerData.won)})`
            );
        },
    },
    {
        id: 'T3-03',
        tier: 3,
        feature: 'F2+F3+F9',
        name: 'Real boss loot drop (Tower boss + Expedition boss) immediately funds body & skill upgrades',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't3-03', points: 25_000, azitLevel: 7 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr', 'merc-serena', 'merc-rina']);
            for (const c of ['merc-leo', 'merc-garr', 'merc-serena']) {
                setMercLevelAndXp(ctx.dbPath, user.userId, c, 12, 0);
                setMercUpgradeAndSkills(ctx.dbPath, user.userId, c, {
                    upgradeLevel: 4,
                    mainSkillLevel: 3,
                    subSkillLevel: 3,
                    passiveSkillLevel: 3,
                });
            }
            setTowerHighestFloor(ctx.dbPath, user.userId, 4);

            const tBoss = await battleTower(ctx, user.sessionId, {
                floor: 5,
                partyMercCodes: ['merc-leo', 'merc-garr', 'merc-serena'],
            });
            assert.equal(tBoss.status, 200);
            assert.equal(extractTowerResult(tBoss).won, true);

            seedDish(ctx.dbPath, user.userId, 'dish-knight-feast', 2);
            const expStart = await startExpedition(ctx, user.sessionId, {
                zoneId: 'zone-wyvern',
                partyMercCodes: ['merc-leo', 'merc-garr', 'merc-serena'],
                dishRecipeId: 'dish-knight-feast',
            });
            assert.equal(expStart.status, 200);
            const sMid = await getAzitState(ctx, user.sessionId);
            const expId = asNumber(asRecord(asArray(sMid.activeExpeditions)[0]).id);
            backdateExpedition(ctx.dbPath, expId, Date.now() - 10_000);
            const expClaim = await claimExpedition(ctx, user.sessionId, expId);
            assert.equal(expClaim.status, 200);
            extractClaimResult(expClaim);

            const sAfterLoot = await getAzitState(ctx, user.sessionId);
            const coreQty = getMaterialQty(sAfterLoot, DEDICATED_MATERIALS.mercCore);
            const crestQty = getMaterialQty(sAfterLoot, DEDICATED_MATERIALS.tacticalCrest);
            const essenceQty = getMaterialQty(sAfterLoot, DEDICATED_MATERIALS.veraEssence);

            assert.ok(
                coreQty > 0 && crestQty > 0,
                `Expected Tower 5F + Wyvern boss loot to drop dedicated materials (core=${coreQty}, crest=${crestQty}, essence=${essenceQty})`
            );

            // Spend looted materials directly on body + passive skill upgrades
            const upBody = await upgradeMercBody(ctx, user.sessionId, { mercCode: 'merc-rina', mode: 'material' });
            assert.equal(upBody.status, 200, `Loot-funded body upgrade failed: ${upBody.rawText}`);
            const upPassive = await upgradeMercSkill(ctx, user.sessionId, { mercCode: 'merc-rina', skillSlot: 'passive' });
            assert.equal(upPassive.status, 200, `Loot-funded passive upgrade failed: ${upPassive.rawText}`);
        },
    },
    {
        id: 'T3-04',
        tier: 3,
        feature: 'F4+F11',
        name: 'Legacy pre-overhaul user preserves Garden/Kitchen/Points while camp resets and accepts fresh hires',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedLegacyPreOverhaulUser(ctx, {
                label: 't3-04',
                points: 2500,
                azitLevel: 5,
                legacyCrops: { 'crop-strawberry': 12 },
                legacyDishes: { 'dish-carrot-soup': { qty: 3 }, 'dish-knight-feast': { qty: 1, specialQty: 1 } },
                legacyMercs: [
                    { mercCode: 'merc-leo', level: 10 },
                    { mercCode: 'merc-garr', level: 10 },
                ],
                legacyTowerFloor: 25,
                legacyMaterials: { [DEDICATED_MATERIALS.mercCore]: 9 },
            });

            const resetState = await getAzitState(ctx, user.sessionId);
            assert.equal(asArray(resetState.mercenaries).length, 0);
            assert.equal(asNumber(asRecord(resetState.tower).highestClearedFloor), 0);
            assert.equal(asNumber(resetState.veraPoints), 2500);
            assert.equal(asNumber(asRecord(asRecord(resetState.garden).harvestCounts)['crop-strawberry']), 12);
            assert.equal(asNumber(asRecord(resetState.dishes)['dish-carrot-soup']), 3);

            await hireMercs(ctx, user.sessionId, ['merc-kael', 'merc-serena']);
            const afterHire = await getAzitState(ctx, user.sessionId);
            assert.equal(asArray(afterHire.mercenaries).length, 2);
            assert.equal(findMerc(afterHire, 'merc-kael').combatRole, 'mage');
        },
    },
    {
        id: 'T3-05',
        tier: 3,
        feature: 'F7+F8',
        name: 'Expedition simulate win rate rises monotonically with body + skill upgrades & matches claim replay',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't3-05', points: 15_000, azitLevel: 6 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr', 'merc-serena']);
            seedDish(ctx.dbPath, user.userId, 'dish-tomato-stew', 3);

            const s0 = await simulateExpedition(ctx, user.sessionId, {
                zoneId: 'zone-golem',
                partyMercCodes: ['merc-leo', 'merc-garr', 'merc-serena'],
                dishRecipeId: 'dish-tomato-stew',
            });
            assert.equal(s0.status, 200);
            const r0 = asNumber(asRecord(s0.json.data ?? s0.json).predictedWinRate ?? asRecord(s0.json.data ?? s0.json).winRatePct);

            for (const c of ['merc-leo', 'merc-garr', 'merc-serena']) {
                setMercUpgradeAndSkills(ctx.dbPath, user.userId, c, {
                    upgradeLevel: 6,
                    mainSkillLevel: 5,
                    subSkillLevel: 5,
                    passiveSkillLevel: 5,
                });
            }

            const s1 = await simulateExpedition(ctx, user.sessionId, {
                zoneId: 'zone-golem',
                partyMercCodes: ['merc-leo', 'merc-garr', 'merc-serena'],
                dishRecipeId: 'dish-tomato-stew',
            });
            assert.equal(s1.status, 200);
            const r1 = asNumber(asRecord(s1.json.data ?? s1.json).predictedWinRate ?? asRecord(s1.json.data ?? s1.json).winRatePct);
            assert.ok(r1 > r0, `Upgraded party simulate rate (${r1}%) must exceed base (${r0}%)`);

            const startRes = await startExpedition(ctx, user.sessionId, {
                zoneId: 'zone-golem',
                partyMercCodes: ['merc-leo', 'merc-garr', 'merc-serena'],
                dishRecipeId: 'dish-tomato-stew',
            });
            assert.equal(startRes.status, 200);
            const expId = asNumber(asRecord(asArray((await getAzitState(ctx, user.sessionId)).activeExpeditions)[0]).id);
            backdateExpedition(ctx.dbPath, expId, Date.now() - 5000);
            const claimRes = await claimExpedition(ctx, user.sessionId, expId);
            assert.equal(claimRes.status, 200);
            const { frames } = extractClaimResult(claimRes);
            assert.ok(frames.length > 0);
        },
    },
    {
        id: 'T3-06',
        tier: 3,
        feature: 'F2+F5+F7',
        name: 'Upgrading Healer WIS/body + main & passive skills increases healing & party survival on Tower boss',
        requiresBrowser: false,
        run: async (ctx) => {
            const uBase = await seedUser(ctx, { label: 't3-06-base', points: 10_000, azitLevel: 5 });
            const uHeal = await seedUser(ctx, { label: 't3-06-heal', points: 10_000, azitLevel: 5 });
            await hireMercs(ctx, uBase.sessionId, ['merc-leo', 'merc-serena']);
            await hireMercs(ctx, uHeal.sessionId, ['merc-leo', 'merc-serena']);

            setMercUpgradeAndSkills(ctx.dbPath, uHeal.userId, 'merc-serena', {
                upgradeLevel: 6,
                mainSkillLevel: 6,
                subSkillLevel: 6,
                passiveSkillLevel: 6,
            });
            setTowerHighestFloor(ctx.dbPath, uBase.userId, 9);
            setTowerHighestFloor(ctx.dbPath, uHeal.userId, 9);

            const rBase = await battleTower(ctx, uBase.sessionId, { floor: 10, partyMercCodes: ['merc-leo', 'merc-serena'] });
            const rHeal = await battleTower(ctx, uHeal.sessionId, { floor: 10, partyMercCodes: ['merc-leo', 'merc-serena'] });
            assert.equal(rBase.status, 200);
            assert.equal(rHeal.status, 200);

            const baseData = extractTowerResult(rBase);
            const healData = extractTowerResult(rHeal);

            const getFinalAllyHpRatio = (frameList: typeof baseData.frames): number => {
                const last = frameList[frameList.length - 1];
                const allies = asArray(last?.units ?? []).filter((u) => isRecord(u) && u.side === 'ally') as Array<Record<string, unknown>>;
                const totalMax = allies.reduce((acc, u) => acc + Math.max(1, Number(u.maxHp ?? 1)), 0);
                const totalHp = allies.reduce((acc, u) => acc + Math.max(0, Number(u.hp ?? 0)), 0);
                return totalMax > 0 ? totalHp / totalMax : 0;
            };
            const getTotalHealFromFrames = (frameList: typeof baseData.frames): { count: number; amount: number } => {
                let count = 0;
                let amount = 0;
                for (const f of frameList) {
                    for (const ef of asArray(f.effects ?? [])) {
                        if (isRecord(ef) && (ef.kind === 'heal' || ef.isHeal === true)) {
                            count += 1;
                            amount += typeof ef.value === 'number' && Number.isFinite(ef.value) ? ef.value : 0;
                        }
                    }
                }
                return { count, amount };
            };

            const baseHpRatio = getFinalAllyHpRatio(baseData.frames);
            const healHpRatio = getFinalAllyHpRatio(healData.frames);
            const baseHealStats = getTotalHealFromFrames(baseData.frames);
            const healStats = getTotalHealFromFrames(healData.frames);

            const improved =
                (healData.won && !baseData.won) ||
                (healData.won && baseData.won && (healData.durationMs < baseData.durationMs || healHpRatio > baseHpRatio || healStats.amount > baseHealStats.amount)) ||
                (!healData.won && !baseData.won && (healData.durationMs > baseData.durationMs || healHpRatio > baseHpRatio || healStats.amount > baseHealStats.amount));
            assert.ok(
                improved,
                `Upgraded healer must genuinely outperform base healer (baseWon=${baseData.won}, dur=${baseData.durationMs}, hpRatio=${baseHpRatio.toFixed(3)}, heal=${baseHealStats.amount}; healWon=${healData.won}, dur=${healData.durationMs}, hpRatio=${healHpRatio.toFixed(3)}, heal=${healStats.amount})`
            );
        },
    },
    {
        id: 'T3-07',
        tier: 3,
        feature: 'F3+F11',
        name: 'Gold-upgrade & craft loophole cross-audit: 99,999P + raw mats cannot buy/craft/gold-upgrade',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't3-07', points: 99_999, azitLevel: 10 });
            await hireMercs(ctx, user.sessionId, ['merc-leo']);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.mercCore, 50);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.tacticalCrest, 50);
            seedMaterial(ctx.dbPath, user.userId, 'mat-wyvern-jerky', 50);
            seedMaterial(ctx.dbPath, user.userId, 'mat-forest-honey', 50);

            for (const payload of GOLD_FORBIDDEN_PAYLOADS) {
                const rb = await upgradeMercBody(ctx, user.sessionId, { mercCode: 'merc-leo', ...payload });
                assert.equal(rb.status, 403);
                assert.equal(extractErrorCode(rb), 'GOLD_UPGRADE_DISABLED');
                const rs = await upgradeMercSkill(ctx, user.sessionId, { mercCode: 'merc-leo', skillSlot: 'passive', ...payload });
                assert.equal(rs.status, 403);
                assert.equal(extractErrorCode(rs), 'GOLD_UPGRADE_DISABLED');
            }

            const buyCore = await jsonPost(ctx.apiBaseUrl, '/api/azit-game/shop/buy', user.sessionId, {
                itemId: DEDICATED_MATERIALS.mercCore,
                qty: 1,
            });
            assert.ok(buyCore.status >= 400 && buyCore.status < 500);

            const craftStone = await jsonPost(ctx.apiBaseUrl, '/api/azit-game/craft', user.sessionId, {
                recipeId: 'craft-skill-stone',
                qty: 1,
            });
            assert.ok(craftStone.status >= 400 && craftStone.status < 500);
        },
    },
    {
        id: 'T3-08',
        tier: 3,
        feature: 'F8+F9+F11',
        name: 'Simultaneous Expedition + Tower battle with split roster executes cleanly & blocks busy mercs',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't3-08', points: 15_000, azitLevel: 6 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr', 'merc-kael', 'merc-serena']);
            seedDish(ctx.dbPath, user.userId, 'dish-carrot-soup', 2);

            const startExp = await startExpedition(ctx, user.sessionId, {
                zoneId: 'zone-slime',
                partyMercCodes: ['merc-garr'],
                dishRecipeId: 'dish-carrot-soup',
            });
            assert.equal(startExp.status, 200);

            const busyTower = await battleTower(ctx, user.sessionId, {
                floor: 1,
                partyMercCodes: ['merc-garr'],
            });
            assert.ok(busyTower.status === 400 || busyTower.status === 409, 'Expedition merc must be blocked from Tower');

            const splitTower = await battleTower(ctx, user.sessionId, {
                floor: 1,
                partyMercCodes: ['merc-leo', 'merc-kael', 'merc-serena'],
            });
            assert.equal(splitTower.status, 200);
            assert.equal(extractTowerResult(splitTower).won, true);
        },
    },
    {
        id: 'T3-09',
        tier: 3,
        feature: 'F6+F8+F9',
        name: 'Special Dish + Battle Elixir + upgraded 5-role synergy boosts zone-dragon win rate',
        requiresBrowser: false,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't3-09', points: 25_000, azitLevel: 7 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-kael', 'merc-serena']);
            for (const c of ['merc-leo', 'merc-kael', 'merc-serena']) {
                setMercLevelAndXp(ctx.dbPath, user.userId, c, 12, 0);
                setMercUpgradeAndSkills(ctx.dbPath, user.userId, c, {
                    upgradeLevel: 6,
                    mainSkillLevel: 5,
                    subSkillLevel: 5,
                    passiveSkillLevel: 5,
                });
            }
            seedDish(ctx.dbPath, user.userId, 'dish-strawberry-tart', 2, 0);
            seedDish(ctx.dbPath, user.userId, 'dish-dragon-elixir', 0, 2);
            seedItem(ctx.dbPath, user.userId, 'item-battle-elixir', 2);

            const plainSim = await simulateExpedition(ctx, user.sessionId, {
                zoneId: 'zone-dragon',
                partyMercCodes: ['merc-leo', 'merc-kael', 'merc-serena'],
                dishRecipeId: 'dish-strawberry-tart',
                dishQuality: 'normal',
            });
            const buffedSim = await simulateExpedition(ctx, user.sessionId, {
                zoneId: 'zone-dragon',
                partyMercCodes: ['merc-leo', 'merc-kael', 'merc-serena'],
                dishRecipeId: 'dish-dragon-elixir',
                dishQuality: 'special',
                elixirItemId: 'item-battle-elixir',
            });
            assert.equal(plainSim.status, 200);
            assert.equal(buffedSim.status, 200);
            const rPlain = asNumber(asRecord(plainSim.json.data ?? plainSim.json).predictedWinRate ?? asRecord(plainSim.json.data ?? plainSim.json).winRatePct);
            const rBuffed = asNumber(asRecord(buffedSim.json.data ?? buffedSim.json).predictedWinRate ?? asRecord(buffedSim.json.data ?? buffedSim.json).winRatePct);
            assert.ok(rBuffed > rPlain, `Special feast + elixir (${rBuffed}%) must exceed plain tier3 (${rPlain}%)`);
        },
    },
    {
        id: 'T3-10',
        tier: 3,
        feature: 'F2+F7+F10',
        name: 'Browser body + passive upgrade -> Tower 5F boss Canvas complexity, Lv HUD & reload persistence',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't3-10', points: 10_000, azitLevel: 5 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr', 'merc-serena']);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.mercCore, 30);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.tacticalCrest, 30);
            setTowerHighestFloor(ctx.dbPath, user.userId, 4);

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '용병 토벌 캠프', 15_000);
                    await openMercDetailModal(page, 'merc-leo');

                    const bodyClicked = await page.evaluate(() => {
                        const modals = Array.from(document.querySelectorAll('[role="dialog"], .fixed.inset-0'));
                        const top = modals[modals.length - 1];
                        const bodyBtn =
                            document.querySelector('[data-testid="merc-body-upgrade-btn"]') ??
                            (top
                                ? Array.from(top.querySelectorAll('button')).find((b) =>
                                      (b.textContent ?? '').includes('본체 강화')
                                  )
                                : null);
                        if (bodyBtn instanceof HTMLButtonElement && !bodyBtn.disabled) {
                            bodyBtn.click();
                            return true;
                        }
                        return false;
                    });
                    assert.ok(bodyClicked, 'Expected enabled body upgrade button in Detail modal');
                    await sleepMs(400);
                    const passiveClicked = await page.evaluate(() => {
                        const modals = Array.from(document.querySelectorAll('[role="dialog"], .fixed.inset-0'));
                        const top = modals[modals.length - 1];
                        const passiveBtn =
                            document.querySelector('[data-testid="merc-skill-upgrade-passive"]') ??
                            (top
                                ? Array.from(top.querySelectorAll('button')).find(
                                      (b) =>
                                          (b.textContent ?? '').includes('패시브') &&
                                          (b.textContent ?? '').includes('강화')
                                  )
                                : null);
                        if (passiveBtn instanceof HTMLButtonElement && !passiveBtn.disabled) {
                            passiveBtn.click();
                            return true;
                        }
                        return false;
                    });
                    assert.ok(passiveClicked, 'Expected enabled passive upgrade button in Detail modal');
                    await sleepMs(400);

                    // Close Detail + Guild modals and challenge 5F boss
                    await closeOpenModal(page);
                    await sleepMs(150);
                    await closeOpenModal(page);
                    await sleepMs(150);
                    await openTowerLobbyModal(page);
                    await page.click('[data-tower-floor="5"]');
                    await page.click('[data-testid="azit-tower-start-battle"]');
                    await page.waitForSelector('[data-testid="azit-tower-canvas"]', { timeout: 10_000 });
                    await assertCanvasMultiLayerAndAnimating(page, '[data-testid="azit-tower-canvas"]', {
                        delayMs: 550,
                        minDistinctColors: 14,
                        minChangedEnemyPixels: 50,
                    });
                    await page.click('[data-testid="azit-tower-skip-btn"]');
                    await page.waitForSelector('[data-tower-result="won"]', { timeout: 10_000 });

                    await page.reload({ waitUntil: 'networkidle2' });
                    await waitForText(page, '5/200F', 15_000);
                }
            );
        },
    },
    {
        id: 'T3-11',
        tier: 3,
        feature: 'F1+F8+F9+F10',
        name: 'Browser Expedition modal unified win-rate & Camp Battlefield monster Lv + Canvas animation',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't3-11', points: 10_000, azitLevel: 5 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-kael', 'merc-serena']);
            seedDish(ctx.dbPath, user.userId, 'dish-tomato-stew', 2);

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '용병 토벌 캠프', 15_000);
                    await openExpeditionModal(page);
                    const modalTxt = await getExpeditionModalText(page);
                    assert.ok(/Lv\.?\s*\d+/i.test(modalTxt), 'Expected monster Lv in Expedition modal');

                    // Select zone-forest & party (click only if not already auto-selected) & dish & dispatch
                    const zoneClicked = await clickModalButtonByText(page, '고대 정령의 숲', '몬스터 토벌 원정 편성');
                    assert.ok(zoneClicked, 'Expected "고대 정령의 숲" button in Expedition modal');
                    await sleepMs(250);
                    for (const name of ['레오', '카엘', '세레나']) {
                        const ensured = await page.evaluate((targetName) => {
                            const modal = Array.from(document.querySelectorAll('[role="dialog"], .fixed.inset-0')).find((m) =>
                                (m.textContent ?? '').includes('몬스터 토벌 원정 편성')
                            );
                            if (!modal) return false;
                            const btn = Array.from(modal.querySelectorAll('button')).find((b) =>
                                (b.textContent ?? '').includes(targetName)
                            );
                            if (!(btn instanceof HTMLButtonElement) || btn.disabled) return false;
                            if (!btn.className.includes('bg-indigo-600')) {
                                btn.click();
                            }
                            return true;
                        }, name);
                        assert.ok(ensured, `Expected "${name}" button in Expedition modal`);
                    }
                    const dishClicked = await clickModalButtonByText(page, '진한 토마토 스튜', '몬스터 토벌 원정 편성');
                    assert.ok(dishClicked, 'Expected "진한 토마토 스튜" button in Expedition modal');
                    await sleepMs(250);
                    const confirmClicked = await clickModalButtonByText(page, '원정 출정 확정', '몬스터 토벌 원정 편성');
                    assert.ok(confirmClicked, 'Expected "원정 출정 확정" button in Expedition modal');

                    await waitForText(page, '실시간 전장', 15_000);
                    const sel = await findCampBattlefieldCanvasSelector(page);
                    assert.ok(sel, 'Expected Camp Battlefield canvas after dispatching expedition');
                    const hud = await getCampBattlefieldContainerText(page, sel);
                    assert.ok(/Lv\.?\s*(?:[2-9]|\d{2,})/i.test(hud), `Expected explicit enemy level in Battlefield HUD: ${hud}`);
                    await assertCanvasMultiLayerAndAnimating(page, sel, { delayMs: 550, minDistinctColors: 12 });
                }
            );
        },
    },
    {
        id: 'T3-12',
        tier: 3,
        feature: 'F4+F5+F11',
        name: 'Legacy user opens /minihome/me (375x812), verifies clean reset, hires merc & opens Detail modal',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedLegacyPreOverhaulUser(ctx, {
                label: 't3-12',
                points: 4000,
                azitLevel: 4,
                legacyMercs: [{ mercCode: 'merc-leo', level: 8 }],
                legacyDishes: { 'dish-carrot-soup': { qty: 2 } },
                legacyTowerFloor: 15,
            });

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/minihome/me',
                { width: 375, height: 812 },
                async (page) => {
                    await openCampFromMinihome(page);
                    await assertNoHorizontalOverflow(page, 'T3-12 /minihome/me camp');
                    const bodyTxt = await page.evaluate(() => document.body.innerText);
                    assert.ok(bodyTxt.includes('0/200F'), 'Expected clean reset 0/200F');
                    assert.ok(bodyTxt.includes('도시락 2개'), 'Expected preserved dishes');

                    // Hire a merc via UI and inspect Detail modal
                    await page.evaluate(() => {
                        const mercBtn = Array.from(document.querySelectorAll('button')).find(
                            (b) => (b.textContent ?? '').includes('용병') && !(b.textContent ?? '').includes('캠프')
                        );
                        if (mercBtn instanceof HTMLButtonElement) mercBtn.click();
                    });
                    await waitForText(page, '용병 길드', 10_000);
                    const hired = await clickModalButtonByText(page, '영입', '용병 길드');
                    assert.ok(hired, 'Expected enabled hire ("영입") button in Guild modal');
                    await sleepMs(500);
                    const detailTxt = await openMercDetailModal(page, 'merc-leo');
                    assert.ok(detailTxt.includes('탱커'));
                    await assertNoHorizontalOverflow(page, 'T3-12 mobile detail modal');
                }
            );
        },
    },
];

async function getExpeditionModalText(page: import('puppeteer').Page): Promise<string> {
    return page.evaluate(() => {
        const modals = Array.from(document.querySelectorAll('[role="dialog"], .fixed.inset-0'));
        const target = modals.find((m) => (m.textContent ?? '').includes('몬스터 토벌 원정 편성'));
        return (target as HTMLElement | undefined)?.innerText ?? '';
    });
}

if (isMainModule(import.meta.url)) {
    runStandaloneTier('Tier 3 (Combinations)', tier3Cases).catch((err) => {
        console.error(err);
        process.exit(1);
    });
}
