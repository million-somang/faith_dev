'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
    AzitCombatSkillSpec,
    AzitCombatUnitTemplate,
    AzitDishEffectiveBuffs,
    AzitDishQuality,
    AzitExpeditionZoneItem,
    AzitFullGameState,
    AzitItemId,
    AzitMercCode,
    AzitMercRoleLabel,
    AzitMercenaryGroupRecord,
    AzitMonsterDef,
    AzitRecipeCatalogItem,
    AzitRecipeId,
    AzitZoneId,
    UseAzitGameController,
} from '@/types/azit-game.types';
import {
    formatCountdownLabel,
    formatDurationCompact,
    getDishEffectiveBuffs,
    MAX_SKILL_LEVEL,
} from '@/types/azit-game.types';
import {
    getMaterialVisualMeta,
    getMercRoleBadge,
    getMercSpriteMeta,
} from '@/data/azitCharacterAssets';
import { estimateExpeditionWinRate } from '@/utils/azitCombatEngine';
import { renderMonsterPortraitDataUrl } from '@/utils/azitMonsterRenderer';

const FIVE_ROLE_ORDER: AzitMercRoleLabel[] = ['탱커', '딜러', '원거리', '마법', '힐러'];

const DEFAULT_PREVIEW_MAIN_SKILL: AzitCombatSkillSpec = {
    id: 'preview-main-strike',
    name: '전술 일격',
    emoji: '⚔️',
    slot: 'main',
    effectKind: 'damage',
    targetScope: 'enemy_single',
    cooldownMs: 7000,
    powerPct: 160,
    perLevelPct: 18,
    range: 90,
    aoeRadius: 0,
    description: '전술 일격으로 적에게 피해를 줍니다.',
};

const DEFAULT_PREVIEW_SUB_SKILL: AzitCombatSkillSpec = {
    id: 'preview-sub-guard',
    name: '전열 태세',
    emoji: '🛡️',
    slot: 'sub',
    effectKind: 'buff',
    targetScope: 'self',
    cooldownMs: 4800,
    powerPct: 100,
    perLevelPct: 10,
    range: 80,
    aoeRadius: 0,
    description: '공격 태세를 정비합니다.',
    statusEffect: { kind: 'atkUp', durationMs: 3000, value: 15 },
};

function resolveMercSpriteUrl(mercCode: AzitMercCode): string {
    return (
        (getMercSpriteMeta(mercCode) ?? getMercSpriteMeta('merc-leo'))?.spriteUrl ??
        '/images/minihome/azit/merc-leo.png'
    );
}

interface EligibleDishOption {
    recipe: AzitRecipeCatalogItem;
    quality: AzitDishQuality;
    qty: number;
    buffs: AzitDishEffectiveBuffs;
}

function buildPreviewAllyUnit(
    mercCode: AzitMercCode,
    idx: number,
    gameState: AzitFullGameState
): AzitCombatUnitTemplate | null {
    const owned = gameState.mercenaries.find((m) => m.mercCode === mercCode);
    const def = gameState.catalog.mercenaries.find((m) => m.mercCode === mercCode);
    if (!owned && !def) return null;

    const lv = Math.max(1, owned?.level ?? 1);
    const upgradeLv = Math.max(0, owned?.upgradeLevel ?? 0);
    const starMult = owned?.starMultiplier ?? 1;
    const base = def?.baseStats;
    const computed = owned?.computedStats;
    const lvFactor = 1 + (lv - 1) * 0.14;
    const defFactor = 1 + (lv - 1) * 0.13;
    const bodyScale = 1 + upgradeLv * 0.19 + (upgradeLv >= 6 ? (upgradeLv - 5) * 0.05 : 0);

    return {
        unitId: `preview-ally-${idx}-${mercCode}`,
        side: 'ally',
        code: mercCode,
        name: def?.name ?? mercCode,
        emoji: def?.emoji ?? '⚔️',
        combatRole: owned?.combatRole ?? def?.combatRole ?? base?.combatRole ?? 'dealer',
        level: lv,
        upgradeLevel: upgradeLv,
        attributes: owned?.attributes ?? def?.baseAttributes,
        maxHp:
            computed?.hp ??
            owned?.maxHp ??
            Math.round((base?.hp ?? 320) * lvFactor * bodyScale * starMult),
        atk:
            computed?.atk ??
            owned?.atk ??
            Math.round((base?.atk ?? 40) * lvFactor * bodyScale * starMult),
        def:
            computed?.def ??
            owned?.def ??
            Math.round((base?.def ?? 16) * defFactor * bodyScale * starMult),
        moveSpeed: computed?.moveSpeed ?? owned?.spd ?? base?.moveSpeed ?? 120,
        attackIntervalMs: computed?.attackIntervalMs ?? base?.attackIntervalMs ?? 950,
        range: computed?.range ?? owned?.range ?? base?.range ?? 72,
        critPct: computed?.critPct ?? base?.critPct ?? 12,
        critDamagePct: computed?.critDamagePct,
        hitPct: computed?.hitPct,
        evasionPct: computed?.evasionPct,
        cooldownHastePct: computed?.cooldownHastePct,
        statusResistPct: computed?.statusResistPct,
        mainSkill: def?.mainSkill ?? DEFAULT_PREVIEW_MAIN_SKILL,
        subSkill: def?.subSkill ?? DEFAULT_PREVIEW_SUB_SKILL,
        mainSkillLevel: owned?.mainSkill?.level ?? 1,
        subSkillLevel: owned?.subSkill?.level ?? 1,
        passiveSkill: def?.passiveSkill,
        passiveSkillLevel: owned?.passiveSkillLevel ?? 1,
    };
}

function buildPreviewEnemyUnit(
    monster: AzitMonsterDef,
    idx: number,
    fallbackLevel: number
): AzitCombatUnitTemplate {
    const monsterLevel = Math.max(1, Math.round(monster.level ?? fallbackLevel));
    const skillLv = Math.max(1, Math.min(MAX_SKILL_LEVEL, Math.round(monsterLevel / 3)));
    const wave = Math.max(1, Math.round(monster.wave ?? 1));
    return {
        unitId: `preview-enemy-w${wave}-${idx}-${monster.monsterId}`,
        side: 'enemy',
        code: monster.monsterId,
        name: monster.name,
        emoji: monster.emoji,
        combatRole: monster.combatRole,
        level: monsterLevel,
        wave,
        maxHp: monster.maxHp,
        atk: monster.atk,
        def: monster.def,
        moveSpeed: monster.moveSpeed,
        attackIntervalMs: monster.attackIntervalMs,
        range: monster.range,
        critPct: monster.isBoss ? 12 : 7,
        isBoss: monster.isBoss,
        mainSkill: monster.mainSkill ?? DEFAULT_PREVIEW_MAIN_SKILL,
        subSkill: monster.subSkill ?? DEFAULT_PREVIEW_SUB_SKILL,
        mainSkillLevel: skillLv,
        subSkillLevel: skillLv,
    };
}

function summarizeRoleSynergy(
    mercCodes: AzitMercCode[],
    gameState: AzitFullGameState
): { roleCounts: Record<AzitMercRoleLabel, number>; hintText: string; isBalanced: boolean } {
    const roleCounts: Record<AzitMercRoleLabel, number> = {
        탱커: 0,
        딜러: 0,
        원거리: 0,
        마법: 0,
        힐러: 0,
    };
    for (const code of mercCodes) {
        const owned = gameState.mercenaries.find((m) => m.mercCode === code);
        const def = gameState.catalog.mercenaries.find((m) => m.mercCode === code);
        const badge = getMercRoleBadge(owned?.combatRole ?? def?.combatRole ?? def?.role ?? code);
        roleCounts[badge.label] = (roleCounts[badge.label] ?? 0) + 1;
    }
    const hasTank = roleCounts['탱커'] > 0;
    const hasHealer = roleCounts['힐러'] > 0;
    const hasDps = roleCounts['딜러'] + roleCounts['원거리'] + roleCounts['마법'] > 0;
    const distinctCount = FIVE_ROLE_ORDER.filter((r) => roleCounts[r] > 0).length;

    let hintText = '출전 용병을 선택해 역할 시너지를 구성하세요.';
    let isBalanced = false;
    if (mercCodes.length > 0) {
        if (hasTank && hasHealer && hasDps) {
            hintText = '🛡️ 탱커·✨ 힐러·⚔️ 화력 균형 조합! (고난이도 돌파 유리)';
            isBalanced = true;
        } else if (distinctCount >= 2 && (hasTank || hasHealer)) {
            hintText = hasTank
                ? '🛡️ 전열 방어 확보 · ✨ 힐러 합류 시 안정성 상승'
                : '✨ 회복 지원 확보 · 🛡️ 탱커 편성 시 전열 유지 유리';
        } else {
            hintText = '⚠️ 단일 역할 편성 — 탱커·힐러·딜러 조합을 권장합니다.';
        }
    }
    return { roleCounts, hintText, isBalanced };
}

export interface AzitExpeditionModalProps {
    isOpen: boolean;
    onClose: () => void;
    gameState: AzitFullGameState;
    nowMs: number;
    azitGame: UseAzitGameController;
    onGoToKitchen: () => void;
    onOpenMercModal: () => void;
}

export const AzitExpeditionModal: React.FC<AzitExpeditionModalProps> = ({
    isOpen,
    onClose,
    gameState,
    nowMs,
    azitGame,
    onGoToKitchen,
    onOpenMercModal,
}) => {
    const [modeTab, setModeTab] = useState<'dispatch' | 'active'>('dispatch');
    const [selectedZoneId, setSelectedZoneId] = useState<AzitZoneId>('zone-slime');
    const [selectedParty, setSelectedParty] = useState<AzitMercCode[]>([]);
    const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null);
    const [useElixir, setUseElixir] = useState<boolean>(false);
    const [selectedDish, setSelectedDish] = useState<{
        recipeId: AzitRecipeId;
        quality: AzitDishQuality;
    } | null>(null);
    const [monsterPortraits, setMonsterPortraits] = useState<Record<string, string>>({});

    const idleMercs = useMemo(
        () => gameState.mercenaries.filter((m) => m.status === 'idle'),
        [gameState.mercenaries]
    );
    const savedGroups = useMemo(() => gameState.groups ?? [], [gameState.groups]);
    const itemQtyMap = useMemo(() => {
        const map = new Map<AzitItemId, number>();
        for (const entry of gameState.items ?? []) {
            map.set(entry.itemId, entry.qty);
        }
        return map;
    }, [gameState.items]);
    const elixirQty = itemQtyMap.get('item-battle-elixir') ?? 0;

    const selectedZone = useMemo<AzitExpeditionZoneItem | undefined>(
        () =>
            gameState.catalog.zones.find((z) => z.zoneId === selectedZoneId) ??
            gameState.catalog.zones[0],
        [gameState.catalog.zones, selectedZoneId]
    );

    const eligibleDishes = useMemo<EligibleDishOption[]>(() => {
        if (!selectedZone) return [];
        const options: EligibleDishOption[] = [];
        const specialDishes = gameState.specialDishes ?? ({} as Record<AzitRecipeId, number>);
        for (const recipe of gameState.catalog.recipes) {
            if (recipe.tier < selectedZone.minDishTier) continue;
            const specialQty = specialDishes[recipe.recipeId] || 0;
            if (specialQty > 0) {
                options.push({
                    recipe,
                    quality: 'special',
                    qty: specialQty,
                    buffs: getDishEffectiveBuffs(recipe, 'special'),
                });
            }
            const normalQty = gameState.dishes[recipe.recipeId] || 0;
            if (normalQty > 0) {
                options.push({
                    recipe,
                    quality: 'normal',
                    qty: normalQty,
                    buffs: getDishEffectiveBuffs(recipe, 'normal'),
                });
            }
        }
        return options;
    }, [gameState.catalog.recipes, gameState.dishes, gameState.specialDishes, selectedZone]);

    const prevOpenRef = useRef<boolean>(false);

    // 모달 최초 오픈 시에만 초기 파티·비약·모드 설정 (수동 해제 후 자동 재채움 금지)
    useEffect(() => {
        const wasOpen = prevOpenRef.current;
        prevOpenRef.current = isOpen;
        if (isOpen && !wasOpen) {
            const maxSize = gameState.profile.limits.maxPartySize;
            const autoParty = idleMercs.slice(0, maxSize).map((m) => m.mercCode);
            setSelectedParty(autoParty);
            setSelectedGroupId(null);
            setUseElixir(false);
            setModeTab('dispatch');
        }
    }, [isOpen, idleMercs, gameState.profile.limits.maxPartySize]);

    // 대기 상태에서 벗어난 용병만 파티에서 제거 (자동 재채움 금지)
    useEffect(() => {
        if (!isOpen) return;
        const maxSize = gameState.profile.limits.maxPartySize;
        const idleSet = new Set(idleMercs.map((m) => m.mercCode));
        setSelectedParty((prev) => {
            const validPrev = prev.filter((code) => idleSet.has(code)).slice(0, maxSize);
            if (
                prev.length === validPrev.length &&
                prev.every((c, idx) => c === validPrev[idx])
            ) {
                return prev;
            }
            return validPrev;
        });
    }, [isOpen, idleMercs, gameState.profile.limits.maxPartySize]);

    useEffect(() => {
        if (!isOpen || selectedGroupId === null) return;
        const maxSize = gameState.profile.limits.maxPartySize;
        const idleSet = new Set(idleMercs.map((m) => m.mercCode));
        const pickedGroup = savedGroups.find((g) => g.id === selectedGroupId);
        const stillValid =
            Boolean(pickedGroup) &&
            pickedGroup!.mercCodes.length > 0 &&
            pickedGroup!.mercCodes.length <= maxSize &&
            pickedGroup!.mercCodes.every((code) => idleSet.has(code));
        if (!stillValid) {
            setSelectedGroupId(null);
        }
    }, [isOpen, selectedGroupId, savedGroups, idleMercs, gameState.profile.limits.maxPartySize]);

    useEffect(() => {
        if (elixirQty <= 0 && useElixir) {
            setUseElixir(false);
        }
    }, [elixirQty, useElixir]);

    useEffect(() => {
        if (!isOpen) return;
        const nextPortraits: Record<string, string> = {};
        for (const zone of gameState.catalog.zones) {
            for (const m of zone.monsters ?? []) {
                const key = `${m.monsterId}:${m.isBoss ? 'boss' : 'normal'}`;
                if (!nextPortraits[key]) {
                    const url = renderMonsterPortraitDataUrl(m.monsterId, 44, m.isBoss);
                    if (url) nextPortraits[key] = url;
                }
            }
        }
        setMonsterPortraits(nextPortraits);
    }, [isOpen, gameState.catalog.zones]);

    useEffect(() => {
        if (!isOpen) return;
        if (eligibleDishes.length > 0) {
            if (
                !selectedDish ||
                !eligibleDishes.some(
                    (d) =>
                        d.recipe.recipeId === selectedDish.recipeId &&
                        d.quality === selectedDish.quality
                )
            ) {
                setSelectedDish({
                    recipeId: eligibleDishes[0].recipe.recipeId,
                    quality: eligibleDishes[0].quality,
                });
            }
        } else {
            setSelectedDish(null);
        }
    }, [isOpen, eligibleDishes, selectedDish]);

    const previewStats = useMemo(() => {
        if (!selectedZone) {
            return {
                rawPower: 0,
                effectivePower: 0,
                winRatePct: 0,
                maxWinRateCap: 92,
                effectiveDurationSec: 0,
                buffs: null,
            };
        }
        const recipe = selectedDish
            ? gameState.catalog.recipes.find((r) => r.recipeId === selectedDish.recipeId)
            : undefined;
        const buffs = recipe
            ? getDishEffectiveBuffs(recipe, selectedDish?.quality ?? 'normal')
            : null;
        const maxWinRateCap = buffs?.maxWinRateCap ?? 92;
        const effectiveDurationSec = buffs
            ? Math.max(
                  3600,
                  Math.min(
                      28800,
                      Math.round(
                          selectedZone.durationSec * (1 - buffs.expeditionSpeedBonusPct / 100)
                      )
                  )
              )
            : selectedZone.durationSec;

        let rawPower = 0;
        let partyWinBonusPct = 0;
        const allies: AzitCombatUnitTemplate[] = [];
        selectedParty.forEach((code, idx) => {
            const owned = gameState.mercenaries.find((m) => m.mercCode === code);
            const def = gameState.catalog.mercenaries.find((m) => m.mercCode === code);
            if (owned) rawPower += owned.power;
            else if (def) rawPower += def.basePower;
            if (def) partyWinBonusPct += def.partyWinBonusPct;
            const unit = buildPreviewAllyUnit(code, idx, gameState);
            if (unit) allies.push(unit);
        });

        const elixirBoostPct = useElixir && elixirQty > 0 ? 12 : 0;
        const effectivePower = Math.round(
            rawPower *
                (1 + (buffs?.powerBonusPct ?? 0) / 100) *
                (1 + elixirBoostPct / 100)
        );

        if (allies.length === 0) {
            return {
                rawPower,
                effectivePower,
                winRatePct: 5,
                maxWinRateCap,
                effectiveDurationSec,
                buffs,
            };
        }

        const fallbackMonsterLv = selectedZone.isBoss
            ? Math.max(5, selectedZone.requiredAzitLevel * 3)
            : Math.max(1, selectedZone.requiredAzitLevel * 2);
        const zoneMonsters: AzitMonsterDef[] =
            selectedZone.monsters && selectedZone.monsters.length > 0
                ? selectedZone.monsters
                : [
                      {
                          monsterId: `mon-${selectedZone.zoneId.replace('zone-', '')}`,
                          name: selectedZone.monsterName,
                          emoji: selectedZone.emoji,
                          role: selectedZone.isBoss ? '보스' : '딜러',
                          combatRole: selectedZone.isBoss ? 'enemy-boss' : 'enemy-melee',
                          level: fallbackMonsterLv,
                          maxHp: Math.round(selectedZone.recommendedPower * 3.2),
                          atk: Math.round(selectedZone.recommendedPower * 0.35),
                          def: Math.round(selectedZone.recommendedPower * 0.14),
                          moveSpeed: 98,
                          attackIntervalMs: 1050,
                          range: 74,
                          isBoss: selectedZone.isBoss,
                          mainSkill: DEFAULT_PREVIEW_MAIN_SKILL,
                          subSkill: DEFAULT_PREVIEW_SUB_SKILL,
                      },
                  ];
        const enemies = zoneMonsters.map((m, idx) =>
            buildPreviewEnemyUnit(m, idx, fallbackMonsterLv)
        );
        const sim = estimateExpeditionWinRate({
            allies,
            enemies,
            dishBuffs: buffs ?? undefined,
            elixirBoostPct,
            partyWinBonusPct,
            deathRiskPct: selectedZone.deathRiskPct ?? 0,
            maxWinRateCap,
        });

        return {
            rawPower,
            effectivePower,
            winRatePct: sim.winRatePct,
            maxWinRateCap,
            effectiveDurationSec,
            buffs,
        };
    }, [gameState, selectedZone, selectedParty, selectedDish, useElixir, elixirQty]);

    if (!isOpen) return null;

    const completedCount = gameState.activeExpeditions.filter((e) => e.endsAtMs <= nowMs).length;
    const isSlotFull =
        gameState.activeExpeditions.length >= gameState.profile.limits.maxActiveExpeditions;

    const togglePartyMember = (code: AzitMercCode) => {
        setSelectedGroupId(null);
        setSelectedParty((prev) => {
            if (prev.includes(code)) {
                return prev.filter((c) => c !== code);
            }
            if (prev.length >= gameState.profile.limits.maxPartySize) {
                return [...prev.slice(1), code];
            }
            return [...prev, code];
        });
    };

    const handlePickGroupForExpedition = (group: AzitMercenaryGroupRecord) => {
        const usable = group.mercCodes
            .filter((code) => idleMercs.some((m) => m.mercCode === code))
            .slice(0, gameState.profile.limits.maxPartySize);
        if (usable.length === 0) return;
        setSelectedGroupId(group.id);
        setSelectedParty(usable);
    };

    const handleDispatchSubmit = async () => {
        if (!selectedZone || !selectedDish || selectedParty.length === 0 || isSlotFull) return;
        const dispatchOpts: { groupId?: number; elixirItemId?: AzitItemId } = {};
        if (selectedGroupId !== null) {
            dispatchOpts.groupId = selectedGroupId;
        }
        if (useElixir && elixirQty > 0) {
            dispatchOpts.elixirItemId = 'item-battle-elixir';
        }
        const ok = await azitGame.startExpedition(
            selectedZone.zoneId,
            selectedParty,
            selectedDish.recipeId,
            selectedDish.quality,
            Object.keys(dispatchOpts).length > 0 ? dispatchOpts : undefined
        );
        if (ok) {
            onClose();
        }
    };

    const selectedZoneMonsters = selectedZone?.monsters ?? [];
    const fallbackMonLv = selectedZone
        ? selectedZone.isBoss
            ? Math.max(5, selectedZone.requiredAzitLevel * 3)
            : Math.max(1, selectedZone.requiredAzitLevel * 2)
        : 1;
    const waveCount = selectedZoneMonsters.reduce((mx, m) => Math.max(mx, m.wave ?? 1), 1);
    const summarizedMonsters = (() => {
        const map = new Map<string, { rep: AzitMonsterDef; count: number; maxLv: number }>();
        for (const m of selectedZoneMonsters) {
            const key = `${m.monsterId}:${m.isBoss ? '1' : '0'}`;
            const lv = m.level ?? fallbackMonLv;
            const cur = map.get(key);
            if (cur) {
                cur.count += 1;
                if (lv >= cur.maxLv) {
                    cur.maxLv = lv;
                    cur.rep = m;
                }
            } else {
                map.set(key, { rep: m, count: 1, maxLv: lv });
            }
        }
        return Array.from(map.values());
    })();

    const selectedMat = selectedZone
        ? gameState.catalog.materials.find((m) => m.materialId === selectedZone.dropMaterialId)
        : undefined;
    const selectedUpgradeDrops = (selectedZone?.upgradeMaterialDrops ?? []).map((d) => {
        const vis = getMaterialVisualMeta(d.materialId);
        return `${vis.emoji} ${vis.name}`;
    });
    const selectedItemDrops = (selectedZone?.itemDrops ?? [])
        .filter((d) => d.itemId !== 'item-skill-stone' && d.itemId !== 'item-skill-tome')
        .map((d) => {
            const itemDef = (gameState.catalog.items ?? []).find((it) => it.itemId === d.itemId);
            return itemDef ? `${itemDef.emoji} ${itemDef.name}` : null;
        })
        .filter((v): v is string => Boolean(v));

    const winGaugeColor =
        previewStats.winRatePct >= 80
            ? '#10b981'
            : previewStats.winRatePct >= 55
              ? '#f59e0b'
              : '#ef4444';

    return (
        <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-2.5 sm:p-4"
            onClick={onClose}
        >
            <div
                className="bg-white w-full max-w-5xl max-h-[90vh] rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                {/* 헤더 */}
                <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2.5 bg-gradient-to-r from-rose-50/90 via-white to-indigo-50/90 shrink-0">
                    <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base sm:text-lg font-black text-slate-900">
                                ⚔️ 몬스터 토벌 원정 지휘소
                            </h3>
                            <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10.5px] font-black font-mono">
                                출정 {gameState.activeExpeditions.length}/
                                {gameState.profile.limits.maxActiveExpeditions}팀
                            </span>
                        </div>
                        <p className="text-[11px] text-slate-600 font-semibold">
                            사냥터별 동시 출정 · 패배 시 사망 위험이 적용되며 부활 아이템으로만 소생합니다
                        </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <div className="inline-flex rounded-xl bg-slate-100 p-0.5 border border-slate-200">
                            <button
                                type="button"
                                onClick={() => setModeTab('dispatch')}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer transition-all ${
                                    modeTab === 'dispatch'
                                        ? 'bg-white text-slate-900 shadow-2xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                🗺️ 출정 편성
                            </button>
                            <button
                                type="button"
                                onClick={() => setModeTab('active')}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer transition-all flex items-center gap-1 ${
                                    modeTab === 'active'
                                        ? 'bg-indigo-600 text-white shadow-2xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                <span>🔥 진행 중 ({gameState.activeExpeditions.length})</span>
                                {completedCount > 0 && (
                                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                                )}
                            </button>
                        </div>

                        <span className="hidden sm:inline-flex px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-black font-mono">
                            🪙 {(gameState.azitGold ?? gameState.veraPoints).toLocaleString()} AG
                        </span>
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="모달 닫기"
                            className="w-8 h-8 rounded-full bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 font-black cursor-pointer"
                        >
                            ×
                        </button>
                    </div>
                </div>

                {/* 본문 */}
                {modeTab === 'active' ? (
                    <div className="p-4 sm:p-6 overflow-y-auto flex-1 min-h-0 bg-slate-50/40 space-y-3">
                        {gameState.activeExpeditions.length === 0 ? (
                            <div className="py-12 px-4 rounded-2xl bg-white border border-slate-200 text-center space-y-3">
                                <div className="text-3xl">⚔️</div>
                                <p className="text-sm font-black text-slate-800">
                                    현재 출정 중인 원정대가 없습니다.
                                </p>
                                <p className="text-xs font-semibold text-slate-500">
                                    사냥터와 부대, 도시락을 편성해 몬스터 토벌에 나서보세요.
                                </p>
                                <button
                                    type="button"
                                    onClick={() => setModeTab('dispatch')}
                                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black cursor-pointer"
                                >
                                    🗺️ 신규 원정 편성하기 →
                                </button>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {gameState.activeExpeditions.map((exp) => {
                                    const zone = gameState.catalog.zones.find(
                                        (z) => z.zoneId === exp.zoneId
                                    );
                                    const recipe = gameState.catalog.recipes.find(
                                        (r) => r.recipeId === exp.dishRecipeId
                                    );
                                    const isFinished = exp.endsAtMs <= nowMs;
                                    const total = Math.max(1, exp.endsAtMs - exp.startedAtMs);
                                    const elapsed = Math.max(0, nowMs - exp.startedAtMs);
                                    const pct = Math.min(
                                        100,
                                        Math.max(4, Math.round((elapsed / total) * 100))
                                    );
                                    return (
                                        <div
                                            key={`modal-active-exp-${exp.id}`}
                                            className={`p-4 rounded-2xl border space-y-3 ${
                                                isFinished
                                                    ? 'bg-amber-50/90 border-amber-300 shadow-xs'
                                                    : 'bg-white border-slate-200 shadow-2xs'
                                            }`}
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0 space-y-0.5">
                                                    <div className="text-sm font-black text-slate-900 truncate">
                                                        {zone?.emoji} {zone?.name ?? exp.zoneId}
                                                    </div>
                                                    <div className="text-[11px] font-bold text-slate-600">
                                                        {exp.groupName ||
                                                            `${exp.partyMercCodes.length}인 편성`}{' '}
                                                        · {recipe?.emoji} {recipe?.name} · 예상 승률{' '}
                                                        <span className="text-emerald-700 font-black">
                                                            {exp.predictedWinRate}%
                                                        </span>
                                                    </div>
                                                </div>
                                                {isFinished ? (
                                                    <button
                                                        type="button"
                                                        disabled={azitGame.isActing}
                                                        onClick={() =>
                                                            azitGame.claimExpedition(exp.id)
                                                        }
                                                        className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black cursor-pointer shrink-0 disabled:opacity-50"
                                                    >
                                                        🏆 전리품 정산
                                                    </button>
                                                ) : (
                                                    <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-mono text-xs font-black shrink-0">
                                                        {formatCountdownLabel(exp.endsAtMs, nowMs)}
                                                    </span>
                                                )}
                                            </div>

                                            <div className="flex flex-wrap gap-1.5">
                                                {exp.partyMercCodes.map((code) => {
                                                    const def =
                                                        gameState.catalog.mercenaries.find(
                                                            (m) => m.mercCode === code
                                                        );
                                                    return (
                                                        <span
                                                            key={`active-exp-${exp.id}-m-${code}`}
                                                            className="px-2 py-0.5 rounded-lg bg-slate-100 border border-slate-200 text-[10.5px] font-bold text-slate-800 inline-flex items-center gap-1"
                                                        >
                                                            <img
                                                                src={resolveMercSpriteUrl(code)}
                                                                alt={def?.name ?? code}
                                                                className="w-4 h-4 rounded object-contain"
                                                            />
                                                            {def?.name ?? code}
                                                        </span>
                                                    );
                                                })}
                                            </div>

                                            <svg
                                                viewBox="0 0 100 6"
                                                className="w-full h-2"
                                                aria-hidden="true"
                                            >
                                                <rect
                                                    x="0"
                                                    y="0"
                                                    width="100"
                                                    height="6"
                                                    rx="3"
                                                    fill="#e2e8f0"
                                                />
                                                <rect
                                                    x="0"
                                                    y="0"
                                                    width={pct}
                                                    height="6"
                                                    rx="3"
                                                    fill={isFinished ? '#f59e0b' : '#6366f1'}
                                                />
                                            </svg>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                ) : !selectedZone || gameState.catalog.zones.length === 0 ? (
                    <div className="p-8 overflow-y-auto flex-1 flex flex-col items-center justify-center text-center space-y-2">
                        <div className="text-3xl">🗺️</div>
                        <p className="text-sm font-black text-slate-800">
                            등록된 원정 사냥터가 없습니다.
                        </p>
                        <p className="text-xs font-semibold text-slate-500">
                            사냥터 목록을 불러오는 중이거나 잠시 후 다시 확인해 주세요.
                        </p>
                    </div>
                ) : (
                    <>
                        {/* 좌·우 2단 전술 지휘판 */}
                        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[310px_1fr] overflow-hidden bg-slate-50/50">
                            {/* 좌측: 컴팩트 사냥터 목록 */}
                            <div className="border-b lg:border-b-0 lg:border-r border-slate-200/80 bg-white overflow-y-auto max-h-56 lg:max-h-none p-3 space-y-1.5">
                                <div className="px-1 pb-1 text-[11px] font-black text-slate-500 uppercase tracking-wide flex items-center justify-between">
                                    <span>1. 토벌 사냥터 선택</span>
                                    <span>{gameState.catalog.zones.length}개 지역</span>
                                </div>
                                {gameState.catalog.zones.map((zone) => {
                                    const isPicked = selectedZone.zoneId === zone.zoneId;
                                    const locked =
                                        gameState.profile.azitLevel < zone.requiredAzitLevel;
                                    return (
                                        <button
                                            key={`pick-zone-${zone.zoneId}`}
                                            type="button"
                                            disabled={locked}
                                            onClick={() => setSelectedZoneId(zone.zoneId)}
                                            className={`w-full p-2.5 rounded-2xl border text-left transition-all flex items-start gap-2.5 relative ${
                                                locked
                                                    ? 'bg-slate-100 border-slate-200 opacity-55 cursor-not-allowed'
                                                    : isPicked
                                                      ? 'bg-indigo-50/90 border-indigo-500 ring-1 ring-indigo-300 cursor-pointer'
                                                      : 'bg-white border-slate-200 hover:border-indigo-300 hover:bg-slate-50 cursor-pointer'
                                            }`}
                                        >
                                            <span className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-lg shrink-0">
                                                {zone.emoji}
                                            </span>
                                            <div className="flex-1 min-w-0 space-y-0.5">
                                                <div className="flex items-center justify-between gap-1">
                                                    <span className="text-xs font-black text-slate-900 truncate">
                                                        {zone.name}
                                                    </span>
                                                    <div className="flex items-center gap-1 shrink-0">
                                                        {typeof zone.deathRiskPct === 'number' && (
                                                            <span className="px-1.5 py-0.2 rounded bg-rose-100 text-rose-700 text-[9px] font-black">
                                                                💀{zone.deathRiskPct}%
                                                            </span>
                                                        )}
                                                        {zone.isBoss && (
                                                            <span className="px-1.5 py-0.2 rounded bg-rose-600 text-white text-[9px] font-black">
                                                                BOSS
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="text-[10.5px] font-bold text-slate-500 flex flex-wrap items-center gap-x-1.5">
                                                    {locked ? (
                                                        <span className="text-rose-600">
                                                            🔒 아지트 Lv.{zone.requiredAzitLevel} 해금
                                                        </span>
                                                    ) : (
                                                        <>
                                                            <span>
                                                                ⏱{' '}
                                                                {formatDurationCompact(
                                                                    zone.durationSec
                                                                )}
                                                            </span>
                                                            <span>
                                                                · 권장{' '}
                                                                {zone.recommendedPower.toLocaleString()}
                                                            </span>
                                                            <span className="text-amber-700">
                                                                · {zone.entryCost}P
                                                            </span>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* 우측: 선택 사냥터 전술 브리핑 + 부대 편성 + 보급품 */}
                            <div className="overflow-y-auto p-3.5 sm:p-5 space-y-4">
                                {isSlotFull && (
                                    <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 text-xs font-black text-amber-900 flex flex-wrap items-center justify-between gap-2">
                                        <span>
                                            ⚠️ 최대 동시 출정 한도(
                                            {gameState.profile.limits.maxActiveExpeditions}팀)에
                                            도달했습니다.
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setModeTab('active')}
                                            className="px-2.5 py-1 rounded-lg bg-amber-500 text-white text-[11px] font-black cursor-pointer"
                                        >
                                            진행 중 원정 확인 →
                                        </button>
                                    </div>
                                )}

                                {/* 1. 사냥터 전술 브리핑 카드 */}
                                <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3">
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                        <div className="min-w-0 space-y-0.5">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <span className="text-lg">{selectedZone.emoji}</span>
                                                <h4 className="text-sm sm:text-base font-black text-slate-900">
                                                    {selectedZone.name}
                                                </h4>
                                                {selectedZone.isBoss && (
                                                    <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[9.5px] font-black">
                                                        BOSS 구역
                                                    </span>
                                                )}
                                                {typeof selectedZone.deathRiskPct === 'number' && (
                                                    <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[9.5px] font-black">
                                                        패배 시 전사 위험 {selectedZone.deathRiskPct}%
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-[11px] text-slate-600 font-medium">
                                                {selectedZone.description}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-1.5 text-[11px] font-black shrink-0">
                                            <span className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-700">
                                                ⏱ {formatDurationCompact(selectedZone.durationSec)}
                                            </span>
                                            <span className="px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-700">
                                                권장 {selectedZone.recommendedPower.toLocaleString()}
                                            </span>
                                        </div>
                                    </div>

                                    {/* 출현 몬스터 */}
                                    {selectedZoneMonsters.length > 0 && (
                                        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
                                            <span className="px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-[10px] font-black text-amber-800">
                                                ⚔️ {waveCount}웨이브 · {selectedZoneMonsters.length}
                                                체
                                            </span>
                                            {summarizedMonsters.map(
                                                ({ rep: m, count, maxLv }, mIdx) => {
                                                    const pKey = `${m.monsterId}:${
                                                        m.isBoss ? 'boss' : 'normal'
                                                    }`;
                                                    const pUrl = monsterPortraits[pKey];
                                                    return (
                                                        <span
                                                            key={`${selectedZone.zoneId}-mon-${m.monsterId}-${mIdx}`}
                                                            className="px-2 py-0.5 rounded-lg bg-slate-50 border border-slate-200 text-[10.5px] font-bold text-slate-800 inline-flex items-center gap-1"
                                                        >
                                                            {pUrl ? (
                                                                <img
                                                                    src={pUrl}
                                                                    alt={m.name}
                                                                    className="w-4 h-4 rounded object-contain shrink-0"
                                                                />
                                                            ) : (
                                                                <span>{m.emoji}</span>
                                                            )}
                                                            <span>{m.name}</span>
                                                            {count > 1 && (
                                                                <span className="text-[9.5px] font-black text-indigo-700">
                                                                    ×{count}
                                                                </span>
                                                            )}
                                                            <span className="px-1 rounded bg-slate-800 text-amber-300 font-mono text-[9px]">
                                                                Lv.{maxLv}
                                                            </span>
                                                        </span>
                                                    );
                                                }
                                            )}
                                        </div>
                                    )}

                                    {/* 예상 전리품 칩 */}
                                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100 text-[10.5px] font-black">
                                        <span className="px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800">
                                            🪙 +{selectedZone.rewardPoints.toLocaleString()}P
                                        </span>
                                        <span className="px-2 py-0.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800">
                                            ⭐ 용병EXP +{selectedZone.rewardMercXp}
                                        </span>
                                        {selectedMat && (
                                            <span className="px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">
                                                {selectedMat.emoji} {selectedMat.name}
                                            </span>
                                        )}
                                        {selectedUpgradeDrops.map((lbl) => (
                                            <span
                                                key={`up-drop-${lbl}`}
                                                className="px-2 py-0.5 rounded-lg bg-cyan-50 border border-cyan-200 text-cyan-800"
                                            >
                                                {lbl}
                                            </span>
                                        ))}
                                        {selectedItemDrops.map((lbl) => (
                                            <span
                                                key={`item-drop-${lbl}`}
                                                className="px-2 py-0.5 rounded-lg bg-violet-50 border border-violet-200 text-violet-800"
                                            >
                                                {lbl}
                                            </span>
                                        ))}
                                    </div>
                                </div>

                                {/* 2. 부대 및 용병 편성 */}
                                <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <h4 className="text-xs font-black text-slate-900">
                                            2. 출전 부대 편성 ({selectedParty.length}/
                                            {gameState.profile.limits.maxPartySize}명)
                                        </h4>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                onClose();
                                                onOpenMercModal();
                                            }}
                                            className="text-[11px] font-black text-indigo-600 hover:underline cursor-pointer"
                                        >
                                            🛡️ 용병 길드·부활 관리 →
                                        </button>
                                    </div>

                                    {savedGroups.length > 0 && (
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <span className="text-[10.5px] font-black text-slate-500">
                                                저장 부대:
                                            </span>
                                            {savedGroups.map((group) => {
                                                const hasBusyOrDead = group.mercCodes.some(
                                                    (code) => {
                                                        const m = gameState.mercenaries.find(
                                                            (x) => x.mercCode === code
                                                        );
                                                        return !m || m.status !== 'idle';
                                                    }
                                                );
                                                const isPicked = selectedGroupId === group.id;
                                                return (
                                                    <button
                                                        key={`exp-quick-group-${group.id}`}
                                                        type="button"
                                                        disabled={hasBusyOrDead}
                                                        onClick={() =>
                                                            handlePickGroupForExpedition(group)
                                                        }
                                                        className={`px-2.5 py-1 rounded-xl border text-[10.5px] font-black cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                                                            isPicked
                                                                ? 'bg-indigo-600 text-white border-indigo-600'
                                                                : 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100'
                                                        }`}
                                                    >
                                                        👥 {group.name} ({group.mercCodes.length}명)
                                                        {hasBusyOrDead ? ' · 출정/부활불가' : ''}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}

                                    {idleMercs.length === 0 ? (
                                        <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 text-center space-y-2">
                                            <p className="text-xs font-bold text-indigo-900">
                                                출정 가능한 대기 중 용병이 없습니다.
                                                {gameState.mercenaries.some(
                                                    (m) => m.status === 'dead'
                                                )
                                                    ? ' (사망한 용병은 부활 아이템으로 먼저 소생시켜야 합니다)'
                                                    : ''}
                                            </p>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    onClose();
                                                    onOpenMercModal();
                                                }}
                                                className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-black cursor-pointer"
                                            >
                                                🛡️ 용병 길드 열기
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="space-y-2.5">
                                            {(() => {
                                                const syn = summarizeRoleSynergy(
                                                    selectedParty,
                                                    gameState
                                                );
                                                return (
                                                    <div
                                                        className={`p-2 rounded-xl border text-[10px] flex flex-wrap items-center justify-between gap-1.5 ${
                                                            syn.isBalanced
                                                                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                                                : 'bg-slate-50 border-slate-200 text-slate-700'
                                                        }`}
                                                    >
                                                        <div className="flex flex-wrap items-center gap-1">
                                                            {FIVE_ROLE_ORDER.map((rLabel) => {
                                                                const b = getMercRoleBadge(rLabel);
                                                                const active =
                                                                    syn.roleCounts[rLabel] > 0;
                                                                return (
                                                                    <span
                                                                        key={`exp-syn-${rLabel}`}
                                                                        className={`px-1.5 py-0.5 rounded border text-[9.5px] font-black ${
                                                                            active
                                                                                ? `${b.bgClass} ${b.textClass} ${b.borderClass}`
                                                                                : 'bg-white text-slate-400 border-slate-200'
                                                                        }`}
                                                                    >
                                                                        {b.emoji} {rLabel}
                                                                        {active
                                                                            ? `×${syn.roleCounts[rLabel]}`
                                                                            : ''}
                                                                    </span>
                                                                );
                                                            })}
                                                        </div>
                                                        <span className="font-bold">
                                                            {syn.hintText}
                                                        </span>
                                                    </div>
                                                );
                                            })()}

                                            <div className="flex flex-wrap gap-2">
                                                {gameState.mercenaries.map((merc) => {
                                                    const def =
                                                        gameState.catalog.mercenaries.find(
                                                            (m) => m.mercCode === merc.mercCode
                                                        );
                                                    const roleBadge = getMercRoleBadge(
                                                        merc.combatRole ??
                                                            def?.combatRole ??
                                                            def?.role ??
                                                            merc.mercCode
                                                    );
                                                    const isIdle = merc.status === 'idle';
                                                    const isDead = merc.status === 'dead';
                                                    const checked = selectedParty.includes(
                                                        merc.mercCode
                                                    );
                                                    return (
                                                        <button
                                                            key={`pick-party-${merc.mercCode}`}
                                                            type="button"
                                                            disabled={!isIdle}
                                                            onClick={() =>
                                                                togglePartyMember(merc.mercCode)
                                                            }
                                                            className={`px-3 py-2 rounded-xl border text-xs font-black transition-all flex items-center gap-1.5 ${
                                                                !isIdle
                                                                    ? isDead
                                                                        ? 'bg-rose-50 text-rose-400 border-rose-200 opacity-65 cursor-not-allowed'
                                                                        : 'bg-violet-50 text-violet-500 border-violet-200 opacity-65 cursor-not-allowed'
                                                                    : checked
                                                                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs cursor-pointer'
                                                                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 cursor-pointer'
                                                            }`}
                                                        >
                                                            <img
                                                                src={resolveMercSpriteUrl(
                                                                    merc.mercCode
                                                                )}
                                                                alt={def?.name || merc.mercCode}
                                                                className={`w-7 h-7 rounded-lg bg-white/95 p-0.5 object-contain shrink-0 ${
                                                                    isDead ? 'grayscale' : ''
                                                                }`}
                                                            />
                                                            <span>
                                                                {def?.name} Lv.{merc.level}
                                                            </span>
                                                            <span
                                                                className={`px-1 rounded text-[9.5px] font-black ${
                                                                    checked
                                                                        ? 'bg-white/20 text-white'
                                                                        : `${roleBadge.bgClass} ${roleBadge.textClass}`
                                                                }`}
                                                            >
                                                                {roleBadge.displayLabel ??
                                                                    roleBadge.label}
                                                            </span>
                                                            <span className="text-[10px] opacity-85">
                                                                {isDead
                                                                    ? '💀사망'
                                                                    : !isIdle
                                                                      ? '⚔️출정중'
                                                                      : `⚔️${merc.power}`}
                                                            </span>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* 3. 보급 도시락 & 투지의 비약 */}
                                <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <h4 className="text-xs font-black text-slate-900">
                                            3. 보급 도시락 (필수 · 티어 {selectedZone.minDishTier}+) &amp;
                                            투지의 비약 (선택)
                                        </h4>
                                    </div>

                                    <button
                                        type="button"
                                        disabled={elixirQty < 1}
                                        onClick={() => setUseElixir((prev) => !prev)}
                                        className={`w-full p-2.5 rounded-2xl border text-left transition-all flex items-center justify-between gap-2 ${
                                            elixirQty < 1
                                                ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                                                : useElixir
                                                  ? 'bg-rose-50 border-rose-400 ring-2 ring-rose-200 text-rose-950 cursor-pointer'
                                                  : 'bg-slate-50 border-slate-200 hover:border-rose-300 text-slate-800 cursor-pointer'
                                        }`}
                                    >
                                        <div className="min-w-0">
                                            <div className="text-xs font-black">
                                                ⚗️ 투지의 비약 사용{' '}
                                                {useElixir ? '(적용됨 ✓)' : '(선택 사항)'}
                                            </div>
                                            <div className="text-[10.5px] font-semibold">
                                                출전 시 파티 전원 ATK·최대 HP +12% 증가 (보유{' '}
                                                {elixirQty}개)
                                            </div>
                                        </div>
                                        <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-black shrink-0">
                                            {elixirQty > 0
                                                ? useElixir
                                                    ? '사용 해제'
                                                    : '사용하기'
                                                : '미보유'}
                                        </span>
                                    </button>

                                    {eligibleDishes.length === 0 ? (
                                        <div className="p-4 rounded-2xl bg-orange-50 border border-orange-200 text-center space-y-2">
                                            <p className="text-xs font-bold text-orange-900">
                                                출정 조건(티어 {selectedZone.minDishTier}+)을 만족하는
                                                보유 도시락이 없습니다!
                                            </p>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    onClose();
                                                    onGoToKitchen();
                                                }}
                                                className="px-3.5 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-black cursor-pointer"
                                            >
                                                👨‍🍳 주방에서 도시락 조리하기
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            {eligibleDishes.map(
                                                ({ recipe, quality, qty, buffs }) => {
                                                    const isSpecial = quality === 'special';
                                                    const picked =
                                                        selectedDish?.recipeId ===
                                                            recipe.recipeId &&
                                                        selectedDish?.quality === quality;
                                                    return (
                                                        <button
                                                            key={`pick-dish-${quality}-${recipe.recipeId}`}
                                                            type="button"
                                                            onClick={() =>
                                                                setSelectedDish({
                                                                    recipeId: recipe.recipeId,
                                                                    quality,
                                                                })
                                                            }
                                                            className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                                                                picked
                                                                    ? isSpecial
                                                                        ? 'bg-amber-50 border-amber-500 ring-2 ring-amber-200'
                                                                        : 'bg-orange-50 border-orange-500 ring-2 ring-orange-200'
                                                                    : isSpecial
                                                                      ? 'bg-amber-50/40 border-amber-300 hover:border-amber-400'
                                                                      : 'bg-slate-50/70 border-slate-200 hover:border-orange-300'
                                                            }`}
                                                        >
                                                            <div className="min-w-0 space-y-0.5">
                                                                <div className="text-xs font-black text-slate-900 truncate flex items-center gap-1">
                                                                    {isSpecial && (
                                                                        <span className="px-1.5 py-0.2 rounded bg-amber-400 text-slate-950 text-[9px] font-black shrink-0">
                                                                            ★특제 +20%
                                                                        </span>
                                                                    )}
                                                                    <span>{recipe.emoji}</span>
                                                                    <span className="truncate">
                                                                        {recipe.name} ({qty}개)
                                                                    </span>
                                                                </div>
                                                                <div className="text-[10px] font-bold text-emerald-700">
                                                                    ⚔️전투력 +{buffs.powerBonusPct}% ·
                                                                    🎯승률 +{buffs.winRateBonusPct}%
                                                                    (상한 {buffs.maxWinRateCap}%)
                                                                </div>
                                                                <div className="text-[10px] font-bold text-indigo-700">
                                                                    💰전리품 +{buffs.rewardBonusPct}%
                                                                    · ⭐EXP +{buffs.mercXpBonusPct}%
                                                                    {buffs.expeditionSpeedBonusPct >
                                                                    0
                                                                        ? ` · ⚡시간 -${buffs.expeditionSpeedBonusPct}%`
                                                                        : ''}
                                                                </div>
                                                            </div>
                                                            <span className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-800 text-[10px] font-black shrink-0">
                                                                티어{recipe.tier}
                                                            </span>
                                                        </button>
                                                    );
                                                }
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* 하단 고정 전술 요약 & 출정 확정 바 */}
                        <div className="px-4 sm:px-6 py-3.5 bg-white border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
                            <div className="flex-1 min-w-0 space-y-1.5">
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-black text-slate-900">
                                    <span>
                                        유효 전투력{' '}
                                        <span className="text-indigo-600 font-mono">
                                            {previewStats.effectivePower.toLocaleString()}
                                        </span>{' '}
                                        / 권장 {selectedZone.recommendedPower.toLocaleString()}
                                    </span>
                                    <span className="text-emerald-700 font-mono">
                                        예상 승률 {previewStats.winRatePct}% (상한{' '}
                                        {previewStats.maxWinRateCap}%)
                                    </span>
                                    <span className="text-indigo-700">
                                        ⏱{' '}
                                        {formatDurationCompact(previewStats.effectiveDurationSec)}
                                    </span>
                                    {useElixir && (
                                        <span className="text-rose-600">⚗️ 비약 +12%</span>
                                    )}
                                </div>

                                <div className="flex items-center gap-2.5">
                                    <svg
                                        viewBox="0 0 100 6"
                                        className="flex-1 max-w-xs h-2"
                                        aria-hidden="true"
                                    >
                                        <rect
                                            x="0"
                                            y="0"
                                            width="100"
                                            height="6"
                                            rx="3"
                                            fill="#e2e8f0"
                                        />
                                        <rect
                                            x="0"
                                            y="0"
                                            width={Math.min(100, Math.max(2, previewStats.winRatePct))}
                                            height="6"
                                            rx="3"
                                            fill={winGaugeColor}
                                        />
                                    </svg>
                                    <span className="text-[11px] font-bold text-rose-600 shrink-0">
                                        출정비 {selectedZone.entryCost}P · 도시락 1개 소모
                                    </span>
                                </div>
                            </div>

                            <button
                                type="button"
                                disabled={
                                    isSlotFull ||
                                    selectedParty.length === 0 ||
                                    !selectedDish ||
                                    gameState.veraPoints < selectedZone.entryCost ||
                                    azitGame.isActing
                                }
                                onClick={handleDispatchSubmit}
                                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-indigo-600 hover:from-rose-700 hover:to-indigo-700 text-white text-xs font-black shadow-md cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                            >
                                {azitGame.isActing
                                    ? '출정 준비 중...'
                                    : isSlotFull
                                      ? '출정 슬롯 가득 참'
                                      : !selectedDish
                                        ? '보급 도시락 필요'
                                        : selectedParty.length === 0
                                          ? '출전 용병 선택 필요'
                                          : gameState.veraPoints < selectedZone.entryCost
                                            ? `포인트 부족 (${selectedZone.entryCost}P)`
                                            : '⚔️ 원정 출정 확정'}
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};
