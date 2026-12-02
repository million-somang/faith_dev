'use client';

import React, { useEffect } from 'react';
import type {
    AzitFullGameState,
    AzitMaterialId,
    AzitMercAttributes,
    AzitMercCode,
    AzitMercUpgradeCost,
    AzitPassiveTrigger,
    UseAzitGameController,
} from '@/types/azit-game.types';
import { MAX_MERC_STAR_LEVEL, MAX_MERC_UPGRADE_LEVEL, MAX_SKILL_LEVEL } from '@/types/azit-game.types';
import {
    getMaterialVisualMeta,
    getMercRoleBadge,
    getMercSpriteMeta,
} from '@/data/azitCharacterAssets';

export interface AzitMercDetailModalProps {
    mercCode: AzitMercCode | null;
    onClose: () => void;
    gameState: AzitFullGameState;
    azitGame: UseAzitGameController;
}

const PASSIVE_TRIGGER_LABELS: Record<AzitPassiveTrigger, string> = {
    always: '상시 발동',
    below_hp_pct: '체력 조건 발동',
    on_attack: '공격 시 발동',
    on_skill: '스킬 시전 시',
    party_aura: '파티 오라',
};

function buildCatalogFallbackBodyCost(upgradeLevel: number): AzitMercUpgradeCost | null {
    const safeUp = Number.isFinite(upgradeLevel) ? Math.floor(upgradeLevel) : 0;
    if (safeUp < 0 || safeUp >= MAX_MERC_UPGRADE_LEVEL) return null;
    const coreQty = [2, 3, 5, 7, 10, 12, 15, 18, 22, 28][safeUp] ?? 10;
    const coreMeta = getMaterialVisualMeta('mat-merc-core');
    const materials = [
        {
            materialId: 'mat-merc-core' as AzitMaterialId,
            name: coreMeta.name,
            emoji: coreMeta.emoji,
            qty: coreQty,
        },
    ];
    if (safeUp >= 5) {
        const essenceQty = [2, 3, 5, 7, 10][safeUp - 5] ?? 2;
        const essenceMeta = getMaterialVisualMeta('mat-vera-essence');
        materials.push({
            materialId: 'mat-vera-essence' as AzitMaterialId,
            name: essenceMeta.name,
            emoji: essenceMeta.emoji,
            qty: essenceQty,
        });
    }
    return { materials };
}

function buildCatalogFallbackSkillCost(
    slot: 'main' | 'sub' | 'passive',
    currentLevel: number
): AzitMercUpgradeCost | null {
    const safeLv = Number.isFinite(currentLevel) ? Math.floor(currentLevel) : 1;
    if (safeLv < 1 || safeLv >= MAX_SKILL_LEVEL) return null;
    const crestQty = slot === 'main' ? safeLv + 1 : safeLv;
    const crestMeta = getMaterialVisualMeta('mat-tactical-crest');
    const materials = [
        {
            materialId: 'mat-tactical-crest' as AzitMaterialId,
            name: crestMeta.name,
            emoji: crestMeta.emoji,
            qty: crestQty,
        },
    ];
    if (safeLv >= 5) {
        const essenceMeta = getMaterialVisualMeta('mat-vera-essence');
        materials.push({
            materialId: 'mat-vera-essence' as AzitMaterialId,
            name: essenceMeta.name,
            emoji: essenceMeta.emoji,
            qty: safeLv - 4,
        });
    }
    return { materials };
}

export const AzitMercDetailModal: React.FC<AzitMercDetailModalProps> = ({
    mercCode,
    onClose,
    gameState,
    azitGame,
}) => {
    useEffect(() => {
        if (!mercCode) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !azitGame.isActing) {
                onClose();
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [mercCode, azitGame.isActing, onClose]);

    if (!mercCode) return null;

    const merc = gameState.catalog.mercenaries.find((m) => m.mercCode === mercCode);
    if (!merc) return null;

    const owned = gameState.mercenaries.find((m) => m.mercCode === mercCode);
    const spriteUrl =
        (getMercSpriteMeta(merc.mercCode) ?? getMercSpriteMeta('merc-leo'))?.spriteUrl ??
        '/images/minihome/azit/merc-leo.png';
    const roleBadge = getMercRoleBadge(owned?.combatRole ?? merc.combatRole ?? merc.role);

    const isDead = owned?.status === 'dead';
    const isOut = owned?.status === 'expedition';
    const upgradeLevel = owned?.upgradeLevel ?? 0;
    const maxUpgradeLevel = owned?.maxUpgradeLevel ?? MAX_MERC_UPGRADE_LEVEL;
    const starLevel = owned?.starLevel ?? 1;
    const maxStarLevel = owned?.maxStarLevel ?? MAX_MERC_STAR_LEVEL;
    const starMultiplier = owned?.starMultiplier ?? 1;
    const nextStarMultiplier = owned?.nextStarMultiplier ?? (starLevel < MAX_MERC_STAR_LEVEL ? null : null);
    const isSpecialMerc = Boolean(merc.isSpecial || owned?.isSpecial);
    const bodyPct = Math.min(100, Math.round((upgradeLevel / Math.max(1, maxUpgradeLevel)) * 100));

    const attributes: AzitMercAttributes | null =
        owned?.attributes ?? merc.baseAttributes ?? null;
    const nextDelta = owned?.nextBodyStatDelta ?? null;

    const statHp = owned?.computedStats?.hp ?? owned?.maxHp ?? owned?.hp ?? merc.baseStats?.hp ?? 0;
    const statAtk = owned?.computedStats?.atk ?? owned?.atk ?? merc.baseStats?.atk ?? 0;
    const statDef = owned?.computedStats?.def ?? owned?.def ?? merc.baseStats?.def ?? 0;
    const statSpd = owned?.computedStats?.moveSpeed ?? owned?.spd ?? merc.baseStats?.moveSpeed ?? 0;
    const statRng = owned?.computedStats?.range ?? owned?.range ?? merc.baseStats?.range ?? 0;
    const statCritPct = owned?.computedStats?.critPct ?? merc.baseStats?.critPct ?? null;
    const statCritDmg = owned?.computedStats?.critDamagePct ?? null;
    const statHitPct = owned?.computedStats?.hitPct ?? null;
    const statEvaPct = owned?.computedStats?.evasionPct ?? null;
    const statHastePct = owned?.computedStats?.cooldownHastePct ?? null;
    const statResistPct = owned?.computedStats?.statusResistPct ?? null;

    const mainSkill =
        owned?.mainSkill ??
        (merc.mainSkill
            ? {
                  id: merc.mainSkill.id,
                  name: merc.mainSkill.name,
                  emoji: merc.mainSkill.emoji,
                  description: merc.mainSkill.description,
                  level: 1,
                  maxLevel: MAX_SKILL_LEVEL,
                  cooldownMs: merc.mainSkill.cooldownMs,
                  powerPct: merc.mainSkill.powerPct,
              }
            : null);
    const subSkill =
        owned?.subSkill ??
        (merc.subSkill
            ? {
                  id: merc.subSkill.id,
                  name: merc.subSkill.name,
                  emoji: merc.subSkill.emoji,
                  description: merc.subSkill.description,
                  level: 1,
                  maxLevel: MAX_SKILL_LEVEL,
                  cooldownMs: merc.subSkill.cooldownMs,
                  powerPct: merc.subSkill.powerPct,
              }
            : null);

    const passiveLv = owned?.passiveSkillLevel ?? owned?.passiveSkill?.level ?? 1;
    const passiveMaxLv = owned?.passiveSkill?.maxLevel ?? MAX_SKILL_LEVEL;
    const passiveMeta = owned?.passiveSkill ?? (merc.passiveSkill
        ? {
              id: merc.passiveSkill.id,
              name: merc.passiveSkill.name,
              emoji: merc.passiveSkill.emoji,
              description: merc.passiveSkill.description,
              level: passiveLv,
              maxLevel: MAX_SKILL_LEVEL,
              cooldownMs: 0,
              powerPct: Math.round(
                  merc.passiveSkill.baseValuePct +
                      (passiveLv - 1) * merc.passiveSkill.perLevelPct
              ),
              trigger: merc.passiveSkill.trigger,
              ...(merc.passiveSkill.thresholdPct !== undefined
                  ? { thresholdPct: merc.passiveSkill.thresholdPct }
                  : {}),
              effectSummary: merc.passiveSkill.effectSummary,
          }
        : null);

    const bodyUpgradeCost =
        owned === undefined
            ? null
            : owned.bodyUpgradeCost !== undefined
              ? owned.bodyUpgradeCost
              : buildCatalogFallbackBodyCost(upgradeLevel);

    const hasMaterials = (cost: AzitMercUpgradeCost | null): boolean => {
        if (!cost || cost.materials.length === 0) return false;
        return cost.materials.every(
            (req) => (gameState.materials?.[req.materialId] ?? 0) >= req.qty
        );
    };

    const isMaxBody = Boolean(owned && (upgradeLevel >= maxUpgradeLevel || bodyUpgradeCost === null));
    const canUpgradeBody = Boolean(
        owned && !isDead && !isOut && !isMaxBody && hasMaterials(bodyUpgradeCost) && !azitGame.isActing
    );

    const skillCostMain =
        owned === undefined
            ? null
            : owned.skillUpgradeCosts?.main !== undefined
              ? owned.skillUpgradeCosts.main
              : mainSkill
                ? buildCatalogFallbackSkillCost('main', mainSkill.level)
                : null;
    const skillCostSub =
        owned === undefined
            ? null
            : owned.skillUpgradeCosts?.sub !== undefined
              ? owned.skillUpgradeCosts.sub
              : subSkill
                ? buildCatalogFallbackSkillCost('sub', subSkill.level)
                : null;
    const skillCostPassive =
        owned === undefined
            ? null
            : owned.skillUpgradeCosts?.passive !== undefined
              ? owned.skillUpgradeCosts.passive
              : passiveMeta
                ? buildCatalogFallbackSkillCost('passive', passiveLv)
                : null;

    const renderMaterialCostBadges = (cost: AzitMercUpgradeCost | null) => {
        if (!cost || cost.materials.length === 0) return null;
        return (
            <div className="flex flex-wrap items-center gap-1.5">
                {cost.materials.map((req) => {
                    const ownedQty = gameState.materials?.[req.materialId] ?? 0;
                    const enough = ownedQty >= req.qty;
                    const vis = getMaterialVisualMeta(req.materialId);
                    return (
                        <span
                            key={`mat-req-${req.materialId}`}
                            className={`px-2 py-0.5 rounded-lg border text-[10px] font-black font-mono flex items-center gap-1 ${
                                enough
                                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                    : 'bg-rose-50 border-rose-300 text-rose-700'
                            }`}
                        >
                            <span>{req.emoji || vis.emoji}</span>
                            <span>{req.name || vis.name}</span>
                            <span>
                                {ownedQty}/{req.qty}
                            </span>
                        </span>
                    );
                })}
            </div>
        );
    };

    const coreCount = gameState.materials?.['mat-merc-core'] ?? 0;
    const crestCount = gameState.materials?.['mat-tactical-crest'] ?? 0;
    const essenceCount = gameState.materials?.['mat-vera-essence'] ?? 0;

    return (
        <div
            data-testid="azit-merc-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`${merc.name} 용병 상세정보 및 강화`}
            onClick={() => {
                if (!azitGame.isActing) onClose();
            }}
            className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-2 sm:p-4"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="bg-[#f0f4f8] w-full max-w-2xl max-h-[92vh] rounded-3xl shadow-2xl border border-white/90 flex flex-col overflow-hidden min-w-0"
            >
                {/* Top Header */}
                <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200/80 bg-gradient-to-r from-indigo-50 via-white to-cyan-50 flex items-start justify-between gap-2 shrink-0 min-w-0">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white border border-indigo-200 shadow-xs p-1 flex items-center justify-center shrink-0 overflow-hidden">
                            <img
                                src={spriteUrl}
                                alt={merc.name}
                                className={`w-full h-full object-contain ${isDead ? 'grayscale opacity-60' : ''}`}
                            />
                        </div>
                        <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                <h3 className="text-base sm:text-lg font-black text-slate-900 truncate">
                                    {merc.name}
                                </h3>
                                <span
                                    className={`px-2 py-0.5 rounded-full border text-[10px] font-black shrink-0 ${roleBadge.bgClass} ${roleBadge.textClass} ${roleBadge.borderClass}`}
                                >
                                    {roleBadge.emoji} {roleBadge.label}
                                </span>
                                {isSpecialMerc && (
                                    <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[10px] font-black shrink-0">
                                        ☀️ SPECIAL
                                    </span>
                                )}
                                {owned ? (
                                    <>
                                        <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black font-mono shrink-0">
                                            ★{starLevel}/{maxStarLevel} (×{starMultiplier.toFixed(2)})
                                        </span>
                                        <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-black font-mono shrink-0">
                                            Lv.{owned.level}/{merc.maxLevel}
                                        </span>
                                        <span className="px-2 py-0.5 rounded-full bg-cyan-600 text-white text-[10px] font-black font-mono shrink-0">
                                            +{upgradeLevel} / +{maxUpgradeLevel}
                                        </span>
                                    </>
                                ) : (
                                    <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-black shrink-0">
                                        미영입 (도감)
                                    </span>
                                )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-slate-600">
                                {owned ? (
                                    <>
                                        <span className="font-mono text-rose-700 font-black">
                                            ⚔️ 전투력 {owned.power.toLocaleString()}
                                            {nextDelta && nextDelta.power > 0 && (
                                                <span className="text-emerald-600 ml-1">
                                                    (+{nextDelta.power})
                                                </span>
                                            )}
                                        </span>
                                        <span>·</span>
                                        <span
                                            className={
                                                isDead
                                                    ? 'text-rose-600 font-black'
                                                    : isOut
                                                      ? 'text-violet-700 font-black'
                                                      : 'text-emerald-700 font-black'
                                            }
                                        >
                                            {isDead ? '💀 전투불능' : isOut ? '⚔️ 원정 중' : '🏕️ 대기 중'}
                                        </span>
                                    </>
                                ) : (
                                    <span>기본 전투력 {merc.basePower.toLocaleString()} · 아지트 Lv.{merc.requiredAzitLevel} 해금</span>
                                )}
                            </div>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={azitGame.isActing}
                        aria-label="상세정보 닫기"
                        className="w-8 h-8 rounded-full bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-black cursor-pointer shrink-0 flex items-center justify-center"
                    >
                        ×
                    </button>
                </div>

                {/* Upgrade Material Stock Strip */}
                <div className="px-4 sm:px-5 py-2 border-b border-slate-200/70 bg-[#e8edf2]/80 flex flex-wrap items-center gap-1.5 text-[10px] font-black shrink-0 min-w-0">
                    <span className="text-slate-600">보유 전용 재료:</span>
                    <span className="px-2 py-0.5 rounded-lg bg-cyan-50 border border-cyan-200 text-cyan-800 font-mono">
                        💠 전장의 투혼석 {coreCount}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800 font-mono">
                        🎖️ 고대 전술 문장 {crestCount}
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-purple-50 border border-purple-200 text-purple-800 font-mono">
                        🔮 베라의 정화 정수 {essenceCount}
                    </span>
                </div>

                {/* Scrollable Body */}
                <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3.5 sm:p-5 space-y-4">
                    <p className="text-xs text-slate-600 font-semibold leading-relaxed break-words">
                        {merc.description}
                    </p>

                    {/* 0. 7-Star Progression Card */}
                    <div className="p-3 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50/60 border border-amber-200 flex flex-wrap items-center justify-between gap-2">
                        <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5 text-xs font-black text-amber-950">
                                <span>⭐ 성급 등급</span>
                                <span className="tracking-tight text-amber-500">
                                    {Array.from({ length: maxStarLevel }, (_, idx) =>
                                        idx < (owned ? starLevel : 1) ? '★' : '☆'
                                    ).join('')}
                                </span>
                                <span className="font-mono text-[11px] text-amber-800">
                                    ({owned ? starLevel : 1}성 / {maxStarLevel}성 · 스탯 ×{starMultiplier.toFixed(2)})
                                </span>
                            </div>
                            <p className="text-[10.5px] font-semibold text-amber-800">
                                {owned && starLevel >= maxStarLevel
                                    ? '🏆 최고 성급 7성(MAX) 달성! (HP·ATK·DEF·전투력 ×14.50배)'
                                    : nextStarMultiplier
                                      ? `상점 뽑기에서 동일 용병 획득 시 자동 +1성 승급! (다음 성급 배율 ×${nextStarMultiplier.toFixed(2)})`
                                      : '상점 용병 뽑기에서 획득 후 동일 용병 중복 획득 시 7성까지 대폭 승급합니다.'}
                            </p>
                        </div>
                    </div>

                    {/* 1. Core Attributes (STR / AGI / INT / WIS) */}
                    <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2.5 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h4 className="text-xs font-black text-slate-900">
                                📊 핵심 능력치 (힘 · 민첩 · 지능 · 판단력)
                            </h4>
                            <span className="text-[10px] font-bold text-slate-500">
                                전투 피해 · 명중/회피/치명 · 스킬/회복 · 쿨감/저항 반영
                            </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {[
                                {
                                    key: 'str' as const,
                                    label: '힘 (STR)',
                                    sub: '물리·체력·방어',
                                    val: attributes?.str ?? null,
                                    delta: nextDelta?.attributes.str ?? 0,
                                    cls: 'bg-rose-50 border-rose-200 text-rose-800',
                                },
                                {
                                    key: 'agi' as const,
                                    label: '민첩 (AGI)',
                                    sub: '명중·회피·치명·속도',
                                    val: attributes?.agi ?? null,
                                    delta: nextDelta?.attributes.agi ?? 0,
                                    cls: 'bg-emerald-50 border-emerald-200 text-emerald-800',
                                },
                                {
                                    key: 'int' as const,
                                    label: '지능 (INT)',
                                    sub: '마법·스킬·치유 위력',
                                    val: attributes?.int ?? null,
                                    delta: nextDelta?.attributes.int ?? 0,
                                    cls: 'bg-orange-50 border-orange-200 text-orange-800',
                                },
                                {
                                    key: 'wis' as const,
                                    label: '판단력 (WIS)',
                                    sub: '쿨감·저항·생존 판단',
                                    val: attributes?.wis ?? null,
                                    delta: nextDelta?.attributes.wis ?? 0,
                                    cls: 'bg-indigo-50 border-indigo-200 text-indigo-800',
                                },
                            ].map((attr) => (
                                <div
                                    key={attr.key}
                                    className={`p-2.5 rounded-xl border min-w-0 ${attr.cls}`}
                                >
                                    <div className="text-[10px] font-black">{attr.label}</div>
                                    <div className="text-base font-black font-mono mt-0.5">
                                        {attr.val !== null ? attr.val : '—'}
                                        {attr.delta > 0 && (
                                            <span className="text-xs text-emerald-600 ml-1">
                                                +{attr.delta}
                                            </span>
                                        )}
                                    </div>
                                    <div className="text-[9.5px] opacity-80 font-semibold truncate">
                                        {attr.sub}
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Derived Combat Stats */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-1 text-[10.5px]">
                            <div className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-1 font-mono">
                                <span className="font-bold text-slate-500">체력 HP</span>
                                <span className="font-black text-emerald-700">
                                    {statHp}
                                    {nextDelta && nextDelta.hp > 0 && (
                                        <span className="text-emerald-600 ml-1">(+{nextDelta.hp})</span>
                                    )}
                                </span>
                            </div>
                            <div className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-1 font-mono">
                                <span className="font-bold text-slate-500">공격 ATK</span>
                                <span className="font-black text-rose-700">
                                    {statAtk}
                                    {nextDelta && nextDelta.atk > 0 && (
                                        <span className="text-emerald-600 ml-1">(+{nextDelta.atk})</span>
                                    )}
                                </span>
                            </div>
                            <div className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-1 font-mono">
                                <span className="font-bold text-slate-500">방어 DEF</span>
                                <span className="font-black text-sky-700">
                                    {statDef}
                                    {nextDelta && nextDelta.def > 0 && (
                                        <span className="text-emerald-600 ml-1">(+{nextDelta.def})</span>
                                    )}
                                </span>
                            </div>
                            <div className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-1 font-mono">
                                <span className="font-bold text-slate-500">속도/사거리</span>
                                <span className="font-black text-slate-800">
                                    {statSpd}/{statRng}
                                    {nextDelta && nextDelta.moveSpeed > 0 && (
                                        <span className="text-emerald-600 ml-1">(+{nextDelta.moveSpeed})</span>
                                    )}
                                </span>
                            </div>
                            <div className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-1 font-mono">
                                <span className="font-bold text-slate-500">치명타</span>
                                <span className="font-black text-amber-700">
                                    {statCritPct !== null ? `${statCritPct}%` : '—'}
                                    {statCritDmg !== null ? ` (${statCritDmg}%)` : ''}
                                    {nextDelta && nextDelta.critPct > 0 && (
                                        <span className="text-emerald-600 ml-1">(+{nextDelta.critPct}%)</span>
                                    )}
                                </span>
                            </div>
                            <div className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-1 font-mono">
                                <span className="font-bold text-slate-500">명중/회피</span>
                                <span className="font-black text-indigo-700">
                                    {statHitPct !== null && statEvaPct !== null
                                        ? `${statHitPct}%/${statEvaPct}%`
                                        : '—'}
                                </span>
                            </div>
                            {statHastePct !== null && statResistPct !== null && (
                                <div className="col-span-2 sm:col-span-3 px-2.5 py-1.5 rounded-xl bg-indigo-50/70 border border-indigo-200/80 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                                    <span className="font-bold text-indigo-800">
                                        ⏱ 쿨타임 가속 +{statHastePct}%
                                    </span>
                                    <span className="font-bold text-indigo-800">
                                        🛡️ 상태이상 저항 +{statResistPct}%
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* 2. Body Material Upgrade (Material-Only, ZERO Gold Upgrade) */}
                    {owned ? (
                        <div className="p-3.5 rounded-2xl bg-white border border-cyan-200 shadow-xs space-y-2.5 min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <h4 className="text-xs font-black text-slate-900">
                                    💠 용병 본체 강화 (+{upgradeLevel} / +{maxUpgradeLevel})
                                </h4>
                                <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-black">
                                    골드 강화 불가 · 전용 재료 전용
                                </span>
                            </div>

                            <svg
                                viewBox="0 0 100 6"
                                className="w-full h-1.5"
                                aria-label={`본체 강화 진행률 ${upgradeLevel}/${maxUpgradeLevel}`}
                            >
                                <rect x="0" y="0" width="100" height="6" rx="3" fill="#e2e8f0" />
                                <rect x="0" y="0" width={bodyPct} height="6" rx="3" fill="#06b6d4" />
                            </svg>

                            {isMaxBody ? (
                                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-black text-emerald-800 text-center">
                                    🏆 본체 강화 최고 단계 (+{maxUpgradeLevel}) 달성 완료
                                </div>
                            ) : (
                                <>
                                    {nextDelta && (
                                        <div className="p-2 rounded-xl bg-emerald-50/80 border border-emerald-200 text-[10.5px] font-bold text-emerald-900 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                                            <span className="font-black">다음 단계 상승 폭:</span>
                                            <span>전투력 +{nextDelta.power}</span>
                                            <span>HP +{nextDelta.hp}</span>
                                            <span>ATK +{nextDelta.atk}</span>
                                            <span>DEF +{nextDelta.def}</span>
                                            <span>
                                                능력치 +{nextDelta.attributes.str}/{nextDelta.attributes.agi}/
                                                {nextDelta.attributes.int}/{nextDelta.attributes.wis}
                                            </span>
                                        </div>
                                    )}
                                    <div className="space-y-1">
                                        <div className="text-[10px] font-bold text-slate-500">
                                            필요 전용 재료 (원정 보스 · 베라의 탑 드롭)
                                        </div>
                                        {renderMaterialCostBadges(bodyUpgradeCost)}
                                    </div>
                                    <button
                                        type="button"
                                        data-testid="azit-merc-body-upgrade-btn"
                                        disabled={!canUpgradeBody}
                                        onClick={() => void azitGame.upgradeMercenary(owned.mercCode)}
                                        className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-700 hover:to-indigo-700 text-white text-xs font-black shadow-xs cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                                    >
                                        {azitGame.isActing
                                            ? '강화 진행 중...'
                                            : isDead
                                              ? '부활 후 본체 강화 가능'
                                              : isOut
                                                ? '원정 귀환 후 본체 강화 가능'
                                                : !hasMaterials(bodyUpgradeCost)
                                                  ? '전용 재료 부족 (전장의 투혼석·정화 정수 필요)'
                                                  : `💠 전용 재료로 용병 본체 강화 (+${upgradeLevel} → +${upgradeLevel + 1})`}
                                    </button>
                                </>
                            )}
                        </div>
                    ) : (
                        <div className="p-3.5 rounded-2xl bg-slate-100 border border-slate-200 text-center space-y-1">
                            <div className="text-xs font-black text-slate-800">
                                아직 영입하지 않은 용병입니다.
                            </div>
                            <p className="text-[11px] font-semibold text-slate-500">
                                용병 길드에서 영입한 뒤 원정 보스와 베라의 탑 전리품 전용 재료로 본체와 스킬을 강화할 수 있습니다.
                            </p>
                        </div>
                    )}

                    {/* 3. Main, Sub & Passive Skills */}
                    <div className="space-y-2.5 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h4 className="text-xs font-black text-slate-900">
                                ⚡ 보유 스킬 (메인 · 서브 · 패시브)
                            </h4>
                            <span className="text-[10px] font-bold text-slate-500">
                                고대 전술 문장 · 베라의 정화 정수 전용 (골드 강화 불가)
                            </span>
                        </div>

                        {/* Main Skill */}
                        {mainSkill && (
                            <div className="p-3 rounded-2xl bg-white border border-indigo-200 space-y-2 min-w-0">
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                    <span className="text-xs font-black text-indigo-950">
                                        {mainSkill.emoji} [메인] {mainSkill.name}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-mono font-black">
                                        Lv.{mainSkill.level}/{mainSkill.maxLevel} · 쿨타임 {(mainSkill.cooldownMs / 1000).toFixed(1)}s · 위력 {mainSkill.powerPct}%
                                    </span>
                                </div>
                                <p className="text-[11px] text-slate-600 font-semibold leading-snug break-words">
                                    {mainSkill.description}
                                    {merc.mainSkill && mainSkill.level < mainSkill.maxLevel && (
                                        <span className="text-emerald-700 font-black ml-1">
                                            (다음 Lv: 위력 +{merc.mainSkill.perLevelPct}%)
                                        </span>
                                    )}
                                </p>
                                {owned && azitGame.upgradeMercSkill && (
                                    mainSkill.level >= mainSkill.maxLevel ? (
                                        <div className="py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-[11px] font-black text-center">
                                            메인 스킬 MAX 달성
                                        </div>
                                    ) : (
                                        <div className="space-y-1.5 pt-1 border-t border-slate-100">
                                            {renderMaterialCostBadges(skillCostMain)}
                                            <button
                                                type="button"
                                                data-testid="azit-merc-skill-upgrade-main"
                                                disabled={
                                                    isDead ||
                                                    isOut ||
                                                    !hasMaterials(skillCostMain) ||
                                                    azitGame.isActing
                                                }
                                                onClick={() =>
                                                    void azitGame.upgradeMercSkill?.(owned.mercCode, 'main')
                                                }
                                                className="w-full py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                                            >
                                                {isDead
                                                    ? '부활 후 강화'
                                                    : isOut
                                                      ? '원정 중 강화 불가'
                                                      : !hasMaterials(skillCostMain)
                                                        ? '전용 재료 부족'
                                                        : `🎖️ 메인 스킬 강화 (Lv.${mainSkill.level} → Lv.${mainSkill.level + 1})`}
                                            </button>
                                        </div>
                                    )
                                )}
                            </div>
                        )}

                        {/* Sub Skill */}
                        {subSkill && (
                            <div className="p-3 rounded-2xl bg-white border border-sky-200 space-y-2 min-w-0">
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                    <span className="text-xs font-black text-sky-950">
                                        {subSkill.emoji} [서브] {subSkill.name}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-700 text-[10px] font-mono font-black">
                                        Lv.{subSkill.level}/{subSkill.maxLevel} · 쿨타임 {(subSkill.cooldownMs / 1000).toFixed(1)}s · 위력 {subSkill.powerPct}%
                                    </span>
                                </div>
                                <p className="text-[11px] text-slate-600 font-semibold leading-snug break-words">
                                    {subSkill.description}
                                    {merc.subSkill && subSkill.level < subSkill.maxLevel && (
                                        <span className="text-emerald-700 font-black ml-1">
                                            (다음 Lv: 위력 +{merc.subSkill.perLevelPct}%)
                                        </span>
                                    )}
                                </p>
                                {owned && azitGame.upgradeMercSkill && (
                                    subSkill.level >= subSkill.maxLevel ? (
                                        <div className="py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-[11px] font-black text-center">
                                            서브 스킬 MAX 달성
                                        </div>
                                    ) : (
                                        <div className="space-y-1.5 pt-1 border-t border-slate-100">
                                            {renderMaterialCostBadges(skillCostSub)}
                                            <button
                                                type="button"
                                                data-testid="azit-merc-skill-upgrade-sub"
                                                disabled={
                                                    isDead ||
                                                    isOut ||
                                                    !hasMaterials(skillCostSub) ||
                                                    azitGame.isActing
                                                }
                                                onClick={() =>
                                                    void azitGame.upgradeMercSkill?.(owned.mercCode, 'sub')
                                                }
                                                className="w-full py-2 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-black cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                                            >
                                                {isDead
                                                    ? '부활 후 강화'
                                                    : isOut
                                                      ? '원정 중 강화 불가'
                                                      : !hasMaterials(skillCostSub)
                                                        ? '전용 재료 부족'
                                                        : `🎖️ 서브 스킬 강화 (Lv.${subSkill.level} → Lv.${subSkill.level + 1})`}
                                            </button>
                                        </div>
                                    )
                                )}
                            </div>
                        )}

                        {/* Passive Skill */}
                        {passiveMeta && (
                            <div className="p-3 rounded-2xl bg-white border border-purple-200 space-y-2 min-w-0">
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                    <span className="text-xs font-black text-purple-950">
                                        {passiveMeta.emoji} [패시브] {passiveMeta.name}
                                    </span>
                                    <div className="flex flex-wrap items-center gap-1">
                                        {passiveMeta.trigger && (
                                            <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[10px] font-black">
                                                {PASSIVE_TRIGGER_LABELS[passiveMeta.trigger] ?? '상시 발동'}
                                            </span>
                                        )}
                                        <span className="px-2 py-0.5 rounded-full bg-purple-600 text-white text-[10px] font-mono font-black">
                                            Lv.{passiveLv}/{passiveMaxLv}
                                        </span>
                                    </div>
                                </div>
                                {passiveMeta.effectSummary && (
                                    <div className="text-[10.5px] font-black text-purple-700">
                                        ✨ {passiveMeta.effectSummary} (효과 {passiveMeta.powerPct}%)
                                    </div>
                                )}
                                <p className="text-[11px] text-slate-600 font-semibold leading-snug break-words">
                                    {passiveMeta.description}
                                    {merc.passiveSkill && passiveLv < passiveMaxLv && (
                                        <span className="text-emerald-700 font-black ml-1">
                                            (다음 Lv: +{merc.passiveSkill.perLevelPct}%)
                                        </span>
                                    )}
                                </p>
                                {owned && azitGame.upgradeMercSkill && (
                                    passiveLv >= passiveMaxLv ? (
                                        <div className="py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-[11px] font-black text-center">
                                            패시브 스킬 MAX 달성
                                        </div>
                                    ) : (
                                        <div className="space-y-1.5 pt-1 border-t border-slate-100">
                                            {renderMaterialCostBadges(skillCostPassive)}
                                            <button
                                                type="button"
                                                data-testid="azit-merc-skill-upgrade-passive"
                                                disabled={
                                                    isDead ||
                                                    isOut ||
                                                    !hasMaterials(skillCostPassive) ||
                                                    azitGame.isActing
                                                }
                                                onClick={() =>
                                                    void azitGame.upgradeMercSkill?.(owned.mercCode, 'passive')
                                                }
                                                className="w-full py-2 px-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-black cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                                            >
                                                {isDead
                                                    ? '부활 후 강화'
                                                    : isOut
                                                      ? '원정 중 강화 불가'
                                                      : !hasMaterials(skillCostPassive)
                                                        ? '전용 재료 부족'
                                                        : `🎖️ 패시브 스킬 강화 (Lv.${passiveLv} → Lv.${passiveLv + 1})`}
                                            </button>
                                        </div>
                                    )
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
