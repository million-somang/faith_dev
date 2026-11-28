import assert from 'node:assert/strict';
import {
    DEDICATED_MATERIAL_NAMES,
    DEDICATED_MATERIALS,
    GOLD_FORBIDDEN_PAYLOADS,
    asArray,
    asNumber,
    asRecord,
    assertCanvasMultiLayerAndAnimating,
    assertNoHorizontalOverflow,
    assertRule2RootContainer,
    assertZIndexAboveNav,
    backdateExpedition,
    battleTower,
    claimExpedition,
    clickModalButtonByText,
    closeOpenModal,
    extractClaimResult,
    extractErrorCode,
    extractTowerResult,
    findCampBattlefieldCanvasSelector,
    findMerc,
    getAzitState,
    getCampBattlefieldContainerText,
    getMaterialQty,
    getOpenModalText,
    hireMercs,
    isMainModule,
    openAuthedPage,
    openCampFromMinihome,
    openExpeditionModal,
    openMercDetailModal,
    openMercGuildModal,
    openTowerLobbyModal,
    runStandaloneTier,
    seedDish,
    seedLegacyPreOverhaulUser,
    seedMaterial,
    seedUser,
    setMercLevelAndXp,
    setTowerHighestFloor,
    sleepMs,
    startExpedition,
    upgradeMercBody,
    upgradeMercSkill,
    waitForText,
    type TestCaseDefinition,
} from './harness.js';

export const tier4Cases: TestCaseDefinition[] = [
    {
        id: 'T4-01',
        tier: 4,
        feature: 'F1+F2+F3+F4+F5+F11',
        name: 'Fresh / Reset Camp Progression Journey (1280x800 Browser)',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't4-01', points: 15_000, azitLevel: 5 });
            seedDish(ctx.dbPath, user.userId, 'dish-carrot-soup', 3);

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    // 1. Verify honest empty state
                    await waitForText(page, '출정 중인 원정대가 없습니다', 15_000);
                    assert.equal(await findCampBattlefieldCanvasSelector(page, 1, 1), null);

                    // 2. Hire balanced Tank + Mage + Healer roles via UI
                    await openMercGuildModal(page);
                    for (const mercName of ['레오', '카엘', '세레나']) {
                        const hired = await page.evaluate((targetName) => {
                            const modal = Array.from(document.querySelectorAll('[role="dialog"], .fixed.inset-0')).find((m) =>
                                (m.textContent ?? '').includes('용병 길드')
                            );
                            if (!modal) return false;
                            const cards = Array.from(modal.querySelectorAll('div, article')).filter((el) => {
                                const txt = el.textContent ?? '';
                                return txt.includes(targetName) && txt.includes('영입') && txt.length < 700;
                            });
                            const card = cards[cards.length - 1];
                            if (!card) return false;
                            const btn = Array.from(card.querySelectorAll('button')).find((b) =>
                                (b.textContent ?? '').includes('영입')
                            );
                            if (btn instanceof HTMLButtonElement && !btn.disabled) {
                                btn.click();
                                return true;
                            }
                            return false;
                        }, mercName);
                        assert.ok(hired, `Expected to hire "${mercName}" in Guild UI`);
                        await sleepMs(450);
                    }

                    // 3. Seed boss/tower materials (as if earned) and inspect Detail modal
                    seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.mercCore, 20);
                    seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.tacticalCrest, 20);
                    await closeOpenModal(page);
                    await sleepMs(200);
                    await page.reload({ waitUntil: 'networkidle2' });
                    await waitForText(page, '용병 토벌 캠프', 15_000);

                    const detailTxt = await openMercDetailModal(page, 'merc-leo');
                    assert.ok(detailTxt.includes('탱커'));
                    assert.ok(detailTxt.includes('힘') || detailTxt.includes('STR'));
                    assert.ok(detailTxt.includes('패시브'));
                    assert.ok(detailTxt.includes(DEDICATED_MATERIAL_NAMES[DEDICATED_MATERIALS.mercCore]));

                    // 4. Upgrade body + passive skill in UI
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
                        const pBtn =
                            document.querySelector('[data-testid="merc-skill-upgrade-passive"]') ??
                            (top
                                ? Array.from(top.querySelectorAll('button')).find(
                                      (b) =>
                                          (b.textContent ?? '').includes('패시브') &&
                                          (b.textContent ?? '').includes('강화')
                                  )
                                : null);
                        if (pBtn instanceof HTMLButtonElement && !pBtn.disabled) {
                            pBtn.click();
                            return true;
                        }
                        return false;
                    });
                    assert.ok(passiveClicked, 'Expected enabled passive upgrade button in Detail modal');
                    await sleepMs(400);

                    // Close Detail + Guild modals & dispatch expedition
                    await closeOpenModal(page);
                    await sleepMs(150);
                    await closeOpenModal(page);
                    await sleepMs(150);
                    await openExpeditionModal(page);
                    assert.ok(
                        await clickModalButtonByText(page, '슬라임 습지대', '몬스터 토벌 원정 편성'),
                        'Expected "슬라임 습지대" zone button'
                    );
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
                    assert.ok(
                        await clickModalButtonByText(page, '당근 수프', '몬스터 토벌 원정 편성'),
                        'Expected "당근 수프" dish button in Expedition modal'
                    );
                    await sleepMs(250);
                    assert.ok(
                        await clickModalButtonByText(page, '원정 출정 확정', '몬스터 토벌 원정 편성'),
                        'Expected "원정 출정 확정" confirm button'
                    );

                    await waitForText(page, '실시간 전장', 15_000);
                    const sel = await findCampBattlefieldCanvasSelector(page);
                    assert.ok(sel, 'Expected Camp Battlefield canvas');
                    await assertCanvasMultiLayerAndAnimating(page, sel, { delayMs: 550, minDistinctColors: 12 });

                    const midState = await getAzitState(ctx, user.sessionId);
                    const expId = asNumber(asRecord(asArray(midState.activeExpeditions)[0]).id);
                    backdateExpedition(ctx.dbPath, expId, Date.now() - 5000);
                    await page.reload({ waitUntil: 'networkidle2' });
                    await waitForText(page, '전리품 정산', 15_000);
                    await page.evaluate(() => {
                        const btn = Array.from(document.querySelectorAll('button')).find((b) =>
                            (b.textContent ?? '').includes('전리품 정산')
                        );
                        if (btn instanceof HTMLButtonElement) btn.click();
                    });
                    await sleepMs(700);

                    await page.reload({ waitUntil: 'networkidle2' });
                    const finalState = await getAzitState(ctx, user.sessionId);
                    const leoFinal = findMerc(finalState, 'merc-leo');
                    assert.equal(asNumber(leoFinal.upgradeLevel), 1);
                    assert.equal(asNumber(leoFinal.passiveSkillLevel), 2);
                }
            );
        },
    },
    {
        id: 'T4-02',
        tier: 4,
        feature: 'F1+F2+F3+F5+F7+F8+F9+F10',
        name: 'Tower Difficulty Wall & Upgrade Breakthrough (1280x800 Browser)',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't4-02', points: 25_000, azitLevel: 7 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr', 'merc-aria', 'merc-kael', 'merc-serena']);
            setTowerHighestFloor(ctx.dbPath, user.userId, 24);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.mercCore, 150);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.tacticalCrest, 150);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.veraEssence, 150);

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    // 1. Challenge 25F boss un-upgraded mono-role -> defeat penalty-free
                    await waitForText(page, '용병 토벌 캠프', 15_000);
                    await openTowerLobbyModal(page);
                    await page.click('[data-tower-floor="25"]');
                    await page.evaluate(() => {
                        const lobby = document.querySelector('[data-testid="azit-tower-lobby"]');
                        if (!lobby) return;
                        for (const name of ['가르', '아리아']) {
                            const b = Array.from(lobby.querySelectorAll('button')).find((btn) =>
                                (btn.textContent ?? '').includes(name)
                            );
                            if (b instanceof HTMLButtonElement) b.click();
                        }
                    });
                    await page.click('[data-testid="azit-tower-start-battle"]');
                    await page.waitForSelector('[data-testid="azit-tower-canvas"]', { timeout: 10_000 });
                    await assertZIndexAboveNav(page, '[data-testid="azit-tower-fullscreen"]');
                    await page.click('[data-testid="azit-tower-skip-btn"]');
                    await page.waitForSelector('[data-tower-result="lost"]', { timeout: 10_000 });
                    await page.click('[data-testid="azit-tower-close-btn"]');

                    // 2. Upgrade balanced 5-role party (Tank + Mage + Healer) body + skills via API/UI materials
                    for (const c of ['merc-leo', 'merc-kael', 'merc-serena']) {
                        setMercLevelAndXp(ctx.dbPath, user.userId, c, 12, 0);
                        for (let i = 0; i < 6; i += 1) {
                            const r = await upgradeMercBody(ctx, user.sessionId, { mercCode: c, mode: 'material' });
                            assert.equal(r.status, 200);
                        }
                        for (const slot of ['main', 'sub', 'passive'] as const) {
                            for (let j = 0; j < 4; j += 1) {
                                const rs = await upgradeMercSkill(ctx, user.sessionId, { mercCode: c, skillSlot: slot });
                                assert.equal(rs.status, 200);
                            }
                        }
                    }

                    // 3. Reload, assemble balanced 5-role party, and clear 25F boss in z-[70] fullscreen Canvas
                    await page.reload({ waitUntil: 'networkidle2' });
                    await waitForText(page, '용병 토벌 캠프', 15_000);
                    await openTowerLobbyModal(page);
                    await page.click('[data-tower-floor="25"]');
                    await page.evaluate(() => {
                        const lobby = document.querySelector('[data-testid="azit-tower-lobby"]');
                        if (!lobby) return;
                        for (const name of ['레오', '카엘', '세레나']) {
                            const b = Array.from(lobby.querySelectorAll('button')).find((btn) =>
                                (btn.textContent ?? '').includes(name)
                            );
                            if (b instanceof HTMLButtonElement) b.click();
                        }
                    });
                    await page.click('[data-testid="azit-tower-start-battle"]');
                    await page.waitForSelector('[data-testid="azit-tower-canvas"]', { timeout: 10_000 });
                    await assertZIndexAboveNav(page, '[data-testid="azit-tower-fullscreen"]');
                    await assertCanvasMultiLayerAndAnimating(page, '[data-testid="azit-tower-canvas"]', {
                        delayMs: 550,
                        minDistinctColors: 14,
                        minChangedEnemyPixels: 50,
                    });
                    await page.click('[data-testid="azit-tower-skip-btn"]');
                    await page.waitForSelector('[data-tower-result="won"]', { timeout: 10_000 });

                    await page.reload({ waitUntil: 'networkidle2' });
                    await waitForText(page, '25/200F', 15_000);
                }
            );
        },
    },
    {
        id: 'T4-03',
        tier: 4,
        feature: 'F5+F8+F9+F10+F11',
        name: 'Expedition Battlefield vs Tower Engine & Multi-Layered Graphics Parity (1280x800)',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't4-03', points: 20_000, azitLevel: 6 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr', 'merc-rina', 'merc-kael', 'merc-serena']);
            seedDish(ctx.dbPath, user.userId, 'dish-tomato-stew', 3);
            setTowerHighestFloor(ctx.dbPath, user.userId, 4);

            const expStart = await startExpedition(ctx, user.sessionId, {
                zoneId: 'zone-forest',
                partyMercCodes: ['merc-garr', 'merc-rina'],
                dishRecipeId: 'dish-tomato-stew',
            });
            assert.equal(expStart.status, 200);

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '실시간 전장', 15_000);
                    const campSel = await findCampBattlefieldCanvasSelector(page);
                    assert.ok(campSel, 'Expected Camp Battlefield canvas');
                    const hud = await getCampBattlefieldContainerText(page, campSel);
                    assert.ok(/Lv\.?\s*(?:[2-9]|\d{2,})/i.test(hud), `Expected explicit enemy level in Camp Battlefield HUD: ${hud}`);
                    await assertCanvasMultiLayerAndAnimating(page, campSel, {
                        delayMs: 550,
                        minDistinctColors: 12,
                        minChangedEnemyPixels: 50,
                    });

                    // Simultaneously enter Tower 5F boss with idle mercs
                    await openTowerLobbyModal(page);
                    await page.click('[data-tower-floor="5"]');
                    await page.click('[data-testid="azit-tower-start-battle"]');
                    await page.waitForSelector('[data-testid="azit-tower-canvas"]', { timeout: 10_000 });
                    await assertZIndexAboveNav(page, '[data-testid="azit-tower-fullscreen"]');
                    const fsText = await page.evaluate(
                        () => document.querySelector('[data-testid="azit-tower-fullscreen"]')?.textContent ?? ''
                    );
                    assert.ok(/Lv\.?\s*\d+/i.test(fsText), 'Expected monster level badge in Tower fullscreen');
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
        id: 'T4-04',
        tier: 4,
        feature: 'F4+F11',
        name: 'Legacy Pre-Overhaul Migration & Garden/Kitchen/Points Preservation (375x812 Mobile)',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedLegacyPreOverhaulUser(ctx, {
                label: 't4-04',
                points: 6789,
                azitLevel: 6,
                legacyCrops: { 'crop-strawberry': 14 },
                legacyDishes: { 'dish-carrot-soup': { qty: 3 }, 'dish-knight-feast': { qty: 2 } },
                legacyMercs: [
                    { mercCode: 'merc-leo', level: 10, status: 'idle' },
                    { mercCode: 'merc-garr', level: 9, status: 'dead' },
                ],
                legacyTowerFloor: 40,
                legacyMaterials: { [DEDICATED_MATERIALS.mercCore]: 15, [DEDICATED_MATERIALS.veraEssence]: 5 },
                legacyRunningExpedition: true,
            });

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/minihome/me',
                { width: 375, height: 812 },
                async (page) => {
                    await openCampFromMinihome(page);
                    await assertRule2RootContainer(page, 'T4-04 /minihome/me mobile');
                    await assertNoHorizontalOverflow(page, 'T4-04 /minihome/me mobile camp');

                    const bodyTxt = await page.evaluate(() => document.body.innerText);
                    assert.ok(bodyTxt.includes('0/200F'), 'Legacy Tower progress must reset to 0/200F');
                    assert.ok(bodyTxt.includes('도시락 5개'), 'Kitchen dishes must be preserved');
                    assert.ok(bodyTxt.includes('출정 중인 원정대가 없습니다'), 'Legacy running expedition must reset cleanly');
                    assert.ok(!bodyTxt.includes('MOCK_'), 'Zero mock data allowed');
                    assert.equal(await findCampBattlefieldCanvasSelector(page, 1, 1), null);

                    const stateAfter = await getAzitState(ctx, user.sessionId);
                    assert.equal(asNumber(stateAfter.veraPoints), 6789);
                    assert.equal(asArray(stateAfter.mercenaries).length, 0);
                    assert.equal(asNumber(asRecord(asRecord(stateAfter.garden).harvestCounts)['crop-strawberry']), 14);
                }
            );
        },
    },
    {
        id: 'T4-05',
        tier: 4,
        feature: 'F1+F2+F3+F7+F9+F11',
        name: 'Full Resource Loop on Mobile (375x812): Boss Drops -> Zero Gold Craft -> Upgrade -> Tower Push',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't4-05', points: 50_000, azitLevel: 7 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-garr', 'merc-serena']);
            for (const c of ['merc-leo', 'merc-garr', 'merc-serena']) {
                setMercLevelAndXp(ctx.dbPath, user.userId, c, 12, 0);
            }
            seedDish(ctx.dbPath, user.userId, 'dish-knight-feast', 2);
            setTowerHighestFloor(ctx.dbPath, user.userId, 4);

            // Earn dedicated materials from Tower 5F boss + Expedition boss
            const t5 = await battleTower(ctx, user.sessionId, {
                floor: 5,
                partyMercCodes: ['merc-leo', 'merc-garr', 'merc-serena'],
            });
            assert.equal(t5.status, 200);
            assert.equal(extractTowerResult(t5).won, true);

            const expStart = await startExpedition(ctx, user.sessionId, {
                zoneId: 'zone-wyvern',
                partyMercCodes: ['merc-leo', 'merc-garr', 'merc-serena'],
                dishRecipeId: 'dish-knight-feast',
            });
            assert.equal(expStart.status, 200);
            const expId = asNumber(asRecord(asArray((await getAzitState(ctx, user.sessionId)).activeExpeditions)[0]).id);
            backdateExpedition(ctx.dbPath, expId, Date.now() - 5000);
            const expClaim = await claimExpedition(ctx, user.sessionId, expId);
            assert.equal(expClaim.status, 200);
            extractClaimResult(expClaim);

            const stateLoot = await getAzitState(ctx, user.sessionId);
            assert.ok(getMaterialQty(stateLoot, DEDICATED_MATERIALS.mercCore) > 0);
            assert.ok(getMaterialQty(stateLoot, DEDICATED_MATERIALS.tacticalCrest) > 0);

            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 375, height: 812 },
                async (page) => {
                    await waitForText(page, '용병 토벌 캠프', 15_000);
                    await assertNoHorizontalOverflow(page, 'T4-05 mobile camp');

                    // Verify Shop/Craft tab has zero gold-craft loopholes
                    await openMercGuildModal(page, '상점 · 연금 제작');
                    const shopTxt = await getOpenModalText(page, '용병 길드');
                    assert.ok(!shopTxt.includes('전술 연마석 세공') && !shopTxt.includes('비전 스킬 교본 제본'));
                    await assertNoHorizontalOverflow(page, 'T4-05 mobile shop tab');

                    // Open Detail modal on mobile & upgrade body + passive
                    await clickModalButtonByText(page, '용병 · 상세 · 부활', '용병 길드');
                    await sleepMs(200);
                    await openMercDetailModal(page, 'merc-leo');
                    await assertNoHorizontalOverflow(page, 'T4-05 mobile detail modal');

                    const bodyClicked = await page.evaluate(() => {
                        const modals = Array.from(document.querySelectorAll('[role="dialog"], .fixed.inset-0'));
                        const top = modals[modals.length - 1];
                        const bBtn =
                            document.querySelector('[data-testid="merc-body-upgrade-btn"]') ??
                            (top
                                ? Array.from(top.querySelectorAll('button')).find((b) =>
                                      (b.textContent ?? '').includes('본체 강화')
                                  )
                                : null);
                        if (bBtn instanceof HTMLButtonElement && !bBtn.disabled) {
                            bBtn.click();
                            return true;
                        }
                        return false;
                    });
                    assert.ok(bodyClicked, 'Expected enabled mobile body upgrade button in Detail modal');
                    await sleepMs(400);
                    const passiveClicked = await page.evaluate(() => {
                        const modals = Array.from(document.querySelectorAll('[role="dialog"], .fixed.inset-0'));
                        const top = modals[modals.length - 1];
                        const pBtn =
                            document.querySelector('[data-testid="merc-skill-upgrade-passive"]') ??
                            (top
                                ? Array.from(top.querySelectorAll('button')).find(
                                      (b) =>
                                          (b.textContent ?? '').includes('패시브') &&
                                          (b.textContent ?? '').includes('강화')
                                  )
                                : null);
                        if (pBtn instanceof HTMLButtonElement && !pBtn.disabled) {
                            pBtn.click();
                            return true;
                        }
                        return false;
                    });
                    assert.ok(passiveClicked, 'Expected enabled mobile passive upgrade button in Detail modal');
                    await sleepMs(450);

                    const stateAfterMobileUpgrade = await getAzitState(ctx, user.sessionId);
                    const leoAfterMobile = findMerc(stateAfterMobileUpgrade, 'merc-leo');
                    assert.ok(
                        asNumber(leoAfterMobile.upgradeLevel) >= 1,
                        `Expected mobile body upgradeLevel >= 1, got ${String(leoAfterMobile.upgradeLevel)}`
                    );
                    assert.ok(
                        asNumber(leoAfterMobile.passiveSkillLevel) >= 2,
                        `Expected mobile passiveSkillLevel >= 2, got ${String(leoAfterMobile.passiveSkillLevel)}`
                    );

                    // Close Detail + Guild modals and push next Tower floor (6F)
                    await closeOpenModal(page);
                    await sleepMs(150);
                    await closeOpenModal(page);
                    await sleepMs(150);
                    await openTowerLobbyModal(page);
                    await page.click('[data-tower-floor="6"]');
                    await page.click('[data-testid="azit-tower-start-battle"]');
                    await page.waitForSelector('[data-testid="azit-tower-canvas"]', { timeout: 10_000 });
                    await assertZIndexAboveNav(page, '[data-testid="azit-tower-fullscreen"]');
                    await page.click('[data-testid="azit-tower-skip-btn"]');
                    await page.waitForSelector('[data-tower-result="won"]', { timeout: 10_000 });
                }
            );
        },
    },
    {
        id: 'T4-06',
        tier: 4,
        feature: 'F1+F2+F3+F8+F9+F10+F11',
        name: 'Cross-Surface Sync (/mypage -> /minihome/me) & Zero-Gold-Upgrade Audit',
        requiresBrowser: true,
        run: async (ctx) => {
            const user = await seedUser(ctx, { label: 't4-06', points: 25_000, azitLevel: 6 });
            await hireMercs(ctx, user.sessionId, ['merc-leo', 'merc-kael', 'merc-serena']);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.mercCore, 30);
            seedMaterial(ctx.dbPath, user.userId, DEDICATED_MATERIALS.tacticalCrest, 30);
            seedDish(ctx.dbPath, user.userId, 'dish-carrot-soup', 3);

            // Upgrade body + passive + clear 1F + start expedition
            assert.equal((await upgradeMercBody(ctx, user.sessionId, { mercCode: 'merc-leo', mode: 'material' })).status, 200);
            assert.equal((await upgradeMercSkill(ctx, user.sessionId, { mercCode: 'merc-serena', skillSlot: 'passive' })).status, 200);
            const t1 = await battleTower(ctx, user.sessionId, { floor: 1, partyMercCodes: ['merc-leo', 'merc-kael', 'merc-serena'] });
            assert.equal(t1.status, 200);
            assert.equal(extractTowerResult(t1).won, true);
            assert.equal(
                (await startExpedition(ctx, user.sessionId, {
                    zoneId: 'zone-goblin',
                    partyMercCodes: ['merc-leo', 'merc-kael', 'merc-serena'],
                    dishRecipeId: 'dish-carrot-soup',
                })).status,
                200
            );

            // Gold-upgrade audit
            for (const payload of GOLD_FORBIDDEN_PAYLOADS) {
                const r = await upgradeMercBody(ctx, user.sessionId, { mercCode: 'merc-kael', ...payload });
                assert.equal(r.status, 403);
                assert.equal(extractErrorCode(r), 'GOLD_UPGRADE_DISABLED');
            }

            // Surface A: /mypage desktop
            await openAuthedPage(
                ctx,
                user.sessionId,
                '/mypage?section=dashboard&zone=camp',
                { width: 1280, height: 800 },
                async (page) => {
                    await waitForText(page, '1/200F', 15_000);
                    await assertRule2RootContainer(page, 'T4-06 /mypage');
                    const sel = await findCampBattlefieldCanvasSelector(page);
                    assert.ok(sel);
                    await assertCanvasMultiLayerAndAnimating(page, sel, { delayMs: 550, minDistinctColors: 12 });
                }
            );

            // Surface B: /minihome/me mobile
            await openAuthedPage(
                ctx,
                user.sessionId,
                '/minihome/me',
                { width: 375, height: 812 },
                async (page) => {
                    await openCampFromMinihome(page);
                    await waitForText(page, '1/200F', 15_000);
                    await assertRule2RootContainer(page, 'T4-06 /minihome/me');
                    await assertNoHorizontalOverflow(page, 'T4-06 /minihome/me mobile');
                    const sel = await findCampBattlefieldCanvasSelector(page, 100, 80);
                    assert.ok(sel, 'Expected synced active battlefield canvas on /minihome/me');
                    await assertCanvasMultiLayerAndAnimating(page, sel, {
                        delayMs: 550,
                        minWidth: 100,
                        minHeight: 80,
                        minDistinctColors: 12,
                    });
                }
            );
        },
    },
];

if (isMainModule(import.meta.url)) {
    runStandaloneTier('Tier 4 (Real-World Scenarios)', tier4Cases).catch((err) => {
        console.error(err);
        process.exit(1);
    });
}
