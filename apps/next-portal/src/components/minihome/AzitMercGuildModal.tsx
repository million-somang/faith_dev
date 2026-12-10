'use client';

import React, { useMemo, useState } from 'react';
import type {
    AzitCropId,
    AzitFullGameState,
    AzitItemId,
    AzitMaterialId,
    AzitMercCode,
    AzitMercRoleLabel,
    AzitMercenaryGroupRecord,
    UseAzitGameController,
} from '@/types/azit-game.types';
import { MAX_MERC_STAR_LEVEL } from '@/types/azit-game.types';
import {
    getItemVisualMeta,
    getMaterialVisualMeta,
    getMercRoleBadge,
    getMercSpriteMeta,
} from '@/data/azitCharacterAssets';
import { AzitMercGachaPanel } from './AzitMercGachaPanel';

export type MercGuildTab = 'roster' | 'groups' | 'gacha' | 'shop_craft';
type RosterStatusFilter = 'all' | 'owned' | 'idle' | 'expedition' | 'dead' | 'unowned';
type RosterRoleFilter = 'all' | AzitMercRoleLabel;

const FIVE_ROLE_ORDER: AzitMercRoleLabel[] = ['탱커', '딜러', '원거리', '마법', '힐러'];

function resolveMercSpriteUrl(mercCode: AzitMercCode): string {
    return (
        (getMercSpriteMeta(mercCode) ?? getMercSpriteMeta('merc-leo'))?.spriteUrl ??
        '/images/minihome/azit/merc-leo.png'
    );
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

export interface AzitMercGuildModalProps {
    isOpen: boolean;
    onClose: () => void;
    gameState: AzitFullGameState;
    azitGame: UseAzitGameController;
    onOpenDetail: (mercCode: AzitMercCode) => void;
    initialTab?: MercGuildTab;
}

export const AzitMercGuildModal: React.FC<AzitMercGuildModalProps> = ({
    isOpen,
    onClose,
    gameState,
    azitGame,
    onOpenDetail,
    initialTab = 'roster',
}) => {
    const [activeTab, setActiveTab] = useState<MercGuildTab>(initialTab);
    const [statusFilter, setStatusFilter] = useState<RosterStatusFilter>('all');
    const [roleFilter, setRoleFilter] = useState<RosterRoleFilter>('all');
    const [editingGroupId, setEditingGroupId] = useState<number | null>(null);
    const [groupNameInput, setGroupNameInput] = useState<string>('');
    const [groupMercCodes, setGroupMercCodes] = useState<AzitMercCode[]>([]);

    const itemQtyMap = useMemo(() => {
        const map = new Map<AzitItemId, number>();
        for (const entry of gameState.items ?? []) {
            map.set(entry.itemId, entry.qty);
        }
        return map;
    }, [gameState.items]);

    const savedGroups = useMemo(() => gameState.groups ?? [], [gameState.groups]);
    const activeGroupIds = useMemo(
        () =>
            new Set(
                gameState.activeExpeditions
                    .map((e) => e.groupId)
                    .filter((gid): gid is number => typeof gid === 'number')
            ),
        [gameState.activeExpeditions]
    );

    const idleCount = gameState.mercenaries.filter((m) => m.status === 'idle').length;
    const outCount = gameState.mercenaries.filter((m) => m.status === 'expedition').length;
    const deadCount = gameState.mercenaries.filter((m) => m.status === 'dead').length;
    const herbQty = itemQtyMap.get('item-revival-herb') ?? 0;
    const featherQty = itemQtyMap.get('item-phoenix-feather') ?? 0;

    const filteredCatalog = useMemo(() => {
        return gameState.catalog.mercenaries.filter((merc) => {
            const owned = gameState.mercenaries.find((m) => m.mercCode === merc.mercCode);
            const roleBadge = getMercRoleBadge(owned?.combatRole ?? merc.combatRole ?? merc.role);

            if (roleFilter !== 'all' && roleBadge.label !== roleFilter) {
                return false;
            }
            if (statusFilter === 'owned') return Boolean(owned);
            if (statusFilter === 'unowned') return !owned;
            if (statusFilter === 'idle') return owned?.status === 'idle';
            if (statusFilter === 'expedition') return owned?.status === 'expedition';
            if (statusFilter === 'dead') return owned?.status === 'dead';
            return true;
        });
    }, [gameState.catalog.mercenaries, gameState.mercenaries, roleFilter, statusFilter]);

    if (!isOpen) return null;

    const toggleGroupBuilderMerc = (code: AzitMercCode) => {
        setGroupMercCodes((prev) => {
            if (prev.includes(code)) {
                return prev.filter((c) => c !== code);
            }
            if (prev.length >= gameState.profile.limits.maxPartySize) {
                return [...prev.slice(1), code];
            }
            return [...prev, code];
        });
    };

    const handleSaveGroup = async () => {
        if (!azitGame.saveGroup) return;
        const trimmedName = groupNameInput.trim();
        if (!trimmedName || groupMercCodes.length === 0) return;
        const ok = await azitGame.saveGroup({
            ...(editingGroupId !== null ? { id: editingGroupId } : {}),
            name: trimmedName,
            mercCodes: groupMercCodes,
        });
        if (ok) {
            setEditingGroupId(null);
            setGroupNameInput('');
            setGroupMercCodes([]);
        }
    };

    const handleStartEditGroup = (group: AzitMercenaryGroupRecord) => {
        setEditingGroupId(group.id);
        setGroupNameInput(group.name);
        setGroupMercCodes([...group.mercCodes]);
    };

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
                <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200/80 flex items-center justify-between gap-3 bg-gradient-to-r from-indigo-50 via-white to-amber-50/70 shrink-0">
                    <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base sm:text-lg font-black text-slate-900">
                                🛡️ 베라 용병 길드
                            </h3>
                            <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-black font-mono">
                                보유 {gameState.mercenaries.length}/{gameState.profile.limits.maxMercs}명
                            </span>
                            <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-black">
                                대기 {idleCount} · 출정 {outCount}
                            </span>
                            {deadCount > 0 && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setActiveTab('roster');
                                        setStatusFilter('dead');
                                    }}
                                    className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black cursor-pointer hover:bg-rose-700"
                                >
                                    💀 부활 필요 {deadCount}명
                                </button>
                            )}
                        </div>
                        <p className="text-[11px] text-slate-600 font-semibold">
                            전투로 성장하고 전용 재료로 강화하는 정예 용병단 관리소 · 파티 정원 {gameState.profile.limits.maxPartySize}명
                        </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-black font-mono">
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

                {/* 4탭 바 + 보유 자원 리본 */}
                <div className="px-4 sm:px-6 py-2.5 border-b border-slate-100 bg-slate-50/80 space-y-2 shrink-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                            <button
                                type="button"
                                data-testid="azit-merc-tab-roster"
                                onClick={() => setActiveTab('roster')}
                                className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition-all ${
                                    activeTab === 'roster'
                                        ? 'bg-indigo-600 text-white shadow-xs'
                                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                                }`}
                            >
                                🛡️ 용병단 ({gameState.mercenaries.length})
                            </button>
                            <button
                                type="button"
                                data-testid="azit-merc-tab-groups"
                                onClick={() => setActiveTab('groups')}
                                className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition-all ${
                                    activeTab === 'groups'
                                        ? 'bg-indigo-600 text-white shadow-xs'
                                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                                }`}
                            >
                                👥 부대 편성 ({savedGroups.length})
                            </button>
                            <button
                                type="button"
                                data-testid="azit-merc-tab-gacha"
                                onClick={() => setActiveTab('gacha')}
                                className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition-all ${
                                    activeTab === 'gacha'
                                        ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-xs'
                                        : 'bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100'
                                }`}
                            >
                                ✨ 스페셜 소환
                            </button>
                            <button
                                type="button"
                                data-testid="azit-merc-tab-shop"
                                onClick={() => setActiveTab('shop_craft')}
                                className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition-all ${
                                    activeTab === 'shop_craft'
                                        ? 'bg-emerald-600 text-white shadow-xs'
                                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                                }`}
                            >
                                ⚗️ 보급 · 연금
                            </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-1 text-[10px] font-black">
                            {(
                                [
                                    'mat-merc-core',
                                    'mat-tactical-crest',
                                    'mat-vera-essence',
                                ] as AzitMaterialId[]
                            ).map((matId) => {
                                const visual = getMaterialVisualMeta(matId);
                                const qty = gameState.materials?.[matId] ?? 0;
                                return (
                                    <span
                                        key={`guild-mat-${matId}`}
                                        className={`px-2 py-0.5 rounded-lg border font-mono ${visual.bgClass} ${visual.textClass} ${visual.borderClass}`}
                                    >
                                        {visual.emoji} {visual.shortName} {qty}
                                    </span>
                                );
                            })}
                            {(
                                [
                                    { id: 'item-revival-herb', label: '약초' },
                                    { id: 'item-phoenix-feather', label: '깃털' },
                                    { id: 'item-battle-elixir', label: '비약' },
                                ] as Array<{ id: AzitItemId; label: string }>
                            ).map(({ id, label }) => {
                                const visual = getItemVisualMeta(id);
                                const qty = itemQtyMap.get(id) ?? 0;
                                return (
                                    <span
                                        key={`guild-item-${id}`}
                                        className={`px-2 py-0.5 rounded-lg border font-mono ${visual.bgClass} ${visual.textClass} ${visual.borderClass}`}
                                    >
                                        {visual.emoji} {label} {qty}
                                    </span>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* 본문 영역 */}
                <div className="p-4 sm:p-6 overflow-y-auto flex-1 min-h-0 bg-slate-50/40">
                    {/* ═══ TAB 1: 용병단 (슬림 카드 그리드 + 필터) ═══ */}
                    {activeTab === 'roster' && (
                        <div className="space-y-4">
                            {/* 필터 바 */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white p-2.5 rounded-2xl border border-slate-200/80">
                                <div className="flex flex-wrap items-center gap-1">
                                    {(
                                        [
                                            { id: 'all', label: '전체' },
                                            { id: 'owned', label: '보유 중' },
                                            { id: 'idle', label: '대기' },
                                            { id: 'expedition', label: '출정 중' },
                                            { id: 'dead', label: '💀 부활 필요' },
                                            { id: 'unowned', label: '미영입' },
                                        ] as Array<{ id: RosterStatusFilter; label: string }>
                                    ).map((f) => (
                                        <button
                                            key={`status-filter-${f.id}`}
                                            type="button"
                                            onClick={() => setStatusFilter(f.id)}
                                            className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer transition-colors ${
                                                statusFilter === f.id
                                                    ? 'bg-slate-900 text-white'
                                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                            }`}
                                        >
                                            {f.label}
                                        </button>
                                    ))}
                                </div>

                                <div className="flex flex-wrap items-center gap-1">
                                    <button
                                        type="button"
                                        onClick={() => setRoleFilter('all')}
                                        className={`px-2 py-1 rounded-lg text-[10.5px] font-black cursor-pointer ${
                                            roleFilter === 'all'
                                                ? 'bg-indigo-600 text-white'
                                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                        }`}
                                    >
                                        전 역할
                                    </button>
                                    {FIVE_ROLE_ORDER.map((r) => {
                                        const b = getMercRoleBadge(r);
                                        const active = roleFilter === r;
                                        return (
                                            <button
                                                key={`role-filter-${r}`}
                                                type="button"
                                                onClick={() => setRoleFilter(r)}
                                                className={`px-2 py-1 rounded-lg text-[10.5px] font-black cursor-pointer border ${
                                                    active
                                                        ? 'bg-indigo-600 text-white border-indigo-600'
                                                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                                                }`}
                                            >
                                                {b.emoji} {r}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {filteredCatalog.length === 0 ? (
                                <div className="py-12 px-4 rounded-2xl bg-white border border-slate-200 text-center space-y-2.5">
                                    <div className="text-2xl">🛡️</div>
                                    <p className="text-sm font-black text-slate-800">
                                        조건에 맞는 용병이 없습니다.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setStatusFilter('all');
                                            setRoleFilter('all');
                                        }}
                                        className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black cursor-pointer"
                                    >
                                        필터 초기화
                                    </button>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                    {filteredCatalog.map((merc) => {
                                        const owned = gameState.mercenaries.find(
                                            (m) => m.mercCode === merc.mercCode
                                        );
                                        const levelLocked =
                                            gameState.profile.azitLevel < merc.requiredAzitLevel;
                                        const slotsFull =
                                            !owned &&
                                            gameState.mercenaries.length >=
                                                gameState.profile.limits.maxMercs;
                                        const xpPct = owned
                                            ? Math.min(
                                                  100,
                                                  Math.round(
                                                      (owned.xp / Math.max(1, owned.nextXp)) * 100
                                                  )
                                              )
                                            : 0;
                                        const isDead = owned?.status === 'dead';
                                        const isOut = owned?.status === 'expedition';
                                        const isSpecialMerc = Boolean(
                                            merc.isSpecial || owned?.isSpecial
                                        );
                                        const isGachaOnly =
                                            (merc.obtainMethod ?? owned?.obtainMethod) === 'gacha';
                                        const upgradeLevel = owned?.upgradeLevel ?? 0;
                                        const starLevel = owned?.starLevel ?? 1;
                                        const roleBadge = getMercRoleBadge(
                                            owned?.combatRole ?? merc.combatRole ?? merc.role
                                        );

                                        return (
                                            <div
                                                key={`guild-merc-${merc.mercCode}`}
                                                data-merc-code={merc.mercCode}
                                                className={`p-3.5 rounded-2xl border flex flex-col justify-between gap-3 transition-all ${
                                                    isDead
                                                        ? 'bg-rose-50/75 border-rose-300 shadow-xs'
                                                        : isSpecialMerc
                                                          ? 'bg-gradient-to-br from-amber-50/80 via-white to-cyan-50/50 border-amber-300 shadow-xs'
                                                          : owned
                                                            ? 'bg-white border-indigo-200 shadow-xs hover:border-indigo-400'
                                                            : 'bg-slate-50/90 border-slate-200 opacity-90'
                                                }`}
                                            >
                                                {/* 상단: 초상화 + 핵심 정보 */}
                                                <div className="space-y-2.5">
                                                    <div className="flex items-start gap-3">
                                                        <button
                                                            type="button"
                                                            onClick={() => onOpenDetail(merc.mercCode)}
                                                            className="w-16 h-16 rounded-2xl bg-gradient-to-b from-slate-50 to-white border border-slate-200 p-1 flex items-center justify-center shrink-0 overflow-hidden cursor-pointer hover:border-indigo-400 transition-colors"
                                                            title="상세정보 열기"
                                                        >
                                                            <img
                                                                src={resolveMercSpriteUrl(merc.mercCode)}
                                                                alt={merc.name}
                                                                className={`w-full h-full object-contain ${
                                                                    isDead || (levelLocked && !owned)
                                                                        ? 'grayscale opacity-60'
                                                                        : ''
                                                                }`}
                                                                loading="lazy"
                                                            />
                                                        </button>

                                                        <div className="flex-1 min-w-0 space-y-1">
                                                            <div className="flex items-center justify-between gap-1">
                                                                <div className="text-sm font-black text-slate-900 truncate">
                                                                    {merc.name}
                                                                    {owned && (
                                                                        <span className="ml-1 text-indigo-600 font-mono text-xs">
                                                                            Lv.{owned.level}
                                                                        </span>
                                                                    )}
                                                                    {owned && upgradeLevel > 0 && (
                                                                        <span className="ml-1 px-1 py-0.2 rounded bg-cyan-600 text-white text-[9.5px] font-mono">
                                                                            +{upgradeLevel}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                {!owned && (
                                                                    <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[9.5px] font-black shrink-0">
                                                                        Lv.{merc.requiredAzitLevel}
                                                                    </span>
                                                                )}
                                                            </div>

                                                            <div className="flex flex-wrap items-center gap-1">
                                                                <span
                                                                    className={`text-[10px] font-black px-1.5 py-0.5 rounded border ${roleBadge.bgClass} ${roleBadge.textClass} ${roleBadge.borderClass}`}
                                                                >
                                                                    {roleBadge.emoji}{' '}
                                                                    {roleBadge.displayLabel ??
                                                                        roleBadge.label}
                                                                </span>
                                                                {owned && (
                                                                    <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 font-mono">
                                                                        ★{starLevel}/{MAX_MERC_STAR_LEVEL}
                                                                    </span>
                                                                )}
                                                                {isSpecialMerc && (
                                                                    <span
                                                                        className={`text-[9.5px] font-black text-white px-1.5 py-0.5 rounded ${
                                                                            merc.mercCode ===
                                                                            'merc-jupiter'
                                                                                ? 'bg-gradient-to-r from-cyan-600 to-indigo-600'
                                                                                : 'bg-gradient-to-r from-amber-500 to-orange-500'
                                                                        }`}
                                                                    >
                                                                        {merc.mercCode ===
                                                                        'merc-jupiter'
                                                                            ? '🪐'
                                                                            : '☀️'}{' '}
                                                                        SP
                                                                    </span>
                                                                )}
                                                            </div>

                                                            <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-black">
                                                                <span className="text-rose-700 font-mono">
                                                                    ⚔️{' '}
                                                                    {(owned
                                                                        ? owned.power
                                                                        : merc.basePower
                                                                    ).toLocaleString()}
                                                                </span>
                                                                {merc.partyWinBonusPct > 0 && (
                                                                    <span className="text-emerald-700">
                                                                        · 승률 +{merc.partyWinBonusPct}%
                                                                    </span>
                                                                )}
                                                                {merc.bossRewardBonusPct > 0 && (
                                                                    <span className="text-amber-700">
                                                                        · 보스 +{merc.bossRewardBonusPct}%
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* EXP 슬림 바 (보유 시) 또는 간단 소개 (미보유 시) */}
                                                    {owned ? (
                                                        <div className="space-y-1">
                                                            <div className="flex items-center justify-between text-[10px] font-bold">
                                                                <span
                                                                    className={
                                                                        isDead
                                                                            ? 'text-rose-700 font-black'
                                                                            : isOut
                                                                              ? 'text-violet-700 font-black'
                                                                              : 'text-emerald-700 font-black'
                                                                    }
                                                                >
                                                                    {isDead
                                                                        ? '💀 전투불능 (부활 필요)'
                                                                        : isOut
                                                                          ? '⚔️ 원정 출정 중'
                                                                          : '🏕️ 캠프 대기 중'}
                                                                </span>
                                                                <span className="font-mono text-slate-500">
                                                                    {owned.level >= merc.maxLevel
                                                                        ? 'EXP MAX'
                                                                        : `EXP ${owned.xp}/${owned.nextXp}`}
                                                                </span>
                                                            </div>
                                                            <svg
                                                                viewBox="0 0 100 5"
                                                                className="w-full h-1.5"
                                                                aria-hidden="true"
                                                            >
                                                                <rect
                                                                    x="0"
                                                                    y="0"
                                                                    width="100"
                                                                    height="5"
                                                                    rx="2.5"
                                                                    fill="#e2e8f0"
                                                                />
                                                                <rect
                                                                    x="0"
                                                                    y="0"
                                                                    width={
                                                                        owned.level >= merc.maxLevel
                                                                            ? 100
                                                                            : xpPct
                                                                    }
                                                                    height="5"
                                                                    rx="2.5"
                                                                    fill={
                                                                        isDead
                                                                            ? '#e11d48'
                                                                            : isOut
                                                                              ? '#7c3aed'
                                                                              : '#6366f1'
                                                                    }
                                                                />
                                                            </svg>
                                                        </div>
                                                    ) : (
                                                        <p className="text-[11px] text-slate-600 line-clamp-2 leading-snug">
                                                            {merc.description}
                                                        </p>
                                                    )}
                                                </div>

                                                {/* 하단 액션 */}
                                                <div className="pt-2 border-t border-slate-200/70 space-y-1.5">
                                                    <div className="flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            data-testid={`azit-merc-detail-btn-${merc.mercCode}`}
                                                            onClick={() => onOpenDetail(merc.mercCode)}
                                                            className="flex-1 py-1.5 px-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-black cursor-pointer transition-colors"
                                                        >
                                                            {owned
                                                                ? '🔍 상세 · 스킬 · 강화'
                                                                : '🔍 스킬 미리보기'}
                                                        </button>

                                                        {!owned &&
                                                            (isGachaOnly ? (
                                                                <button
                                                                    type="button"
                                                                    data-testid={`azit-merc-go-gacha-${merc.mercCode}`}
                                                                    onClick={() => setActiveTab('gacha')}
                                                                    className="flex-1 py-1.5 px-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-[11px] font-black cursor-pointer"
                                                                >
                                                                    ✨ 소환 획득 →
                                                                </button>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    disabled={
                                                                        levelLocked ||
                                                                        slotsFull ||
                                                                        gameState.veraPoints <
                                                                            merc.hireCost ||
                                                                        azitGame.isActing
                                                                    }
                                                                    onClick={() =>
                                                                        azitGame.hireMercenary(
                                                                            merc.mercCode
                                                                        )
                                                                    }
                                                                    className="flex-1 py-1.5 px-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-black cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                                                                >
                                                                    {levelLocked
                                                                        ? `🔒 Lv.${merc.requiredAzitLevel}`
                                                                        : slotsFull
                                                                          ? '정원 초과'
                                                                          : gameState.veraPoints <
                                                                              merc.hireCost
                                                                            ? `${merc.hireCost.toLocaleString()}P`
                                                                            : `영입 ${merc.hireCost.toLocaleString()}P`}
                                                                </button>
                                                            ))}
                                                    </div>

                                                    {owned && isDead && (
                                                        <div className="pt-0.5">
                                                            {herbQty + featherQty === 0 ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setActiveTab('shop_craft')
                                                                    }
                                                                    className="w-full py-1.5 px-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black cursor-pointer"
                                                                >
                                                                    ⚗️ 보급소에서 부활 아이템 구하기 →
                                                                </button>
                                                            ) : (
                                                                <div className="grid grid-cols-2 gap-1.5">
                                                                    {herbQty > 0 && (
                                                                        <button
                                                                            type="button"
                                                                            disabled={azitGame.isActing}
                                                                            onClick={() =>
                                                                                azitGame.reviveMercenary?.(
                                                                                    owned.mercCode,
                                                                                    'item-revival-herb'
                                                                                )
                                                                            }
                                                                            className="py-1.5 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-black cursor-pointer disabled:opacity-50"
                                                                        >
                                                                            🌿 약초 부활 ({herbQty})
                                                                        </button>
                                                                    )}
                                                                    {featherQty > 0 && (
                                                                        <button
                                                                            type="button"
                                                                            disabled={azitGame.isActing}
                                                                            onClick={() =>
                                                                                azitGame.reviveMercenary?.(
                                                                                    owned.mercCode,
                                                                                    'item-phoenix-feather'
                                                                                )
                                                                            }
                                                                            className="py-1.5 px-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[10.5px] font-black cursor-pointer disabled:opacity-50"
                                                                        >
                                                                            🪶 깃털 부활 ({featherQty})
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {/* ═══ TAB 2: 부대 편성 ═══ */}
                    {activeTab === 'groups' && (
                        <div className="space-y-5">
                            <div className="space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h4 className="text-xs font-black text-slate-900">
                                        📋 저장된 원정 부대 ({savedGroups.length}개)
                                    </h4>
                                    <span className="text-[11px] font-bold text-slate-500">
                                        최대 {gameState.profile.limits.maxPartySize}명 편성 · 동시 출정{' '}
                                        {gameState.profile.limits.maxActiveExpeditions}팀 가능
                                    </span>
                                </div>

                                {savedGroups.length === 0 ? (
                                    <div className="p-6 rounded-2xl bg-white border border-slate-200 text-center space-y-1">
                                        <p className="text-xs font-black text-slate-800">
                                            아직 저장된 용병 부대가 없습니다.
                                        </p>
                                        <p className="text-[11px] font-semibold text-slate-500">
                                            아래 부대 편성기에서 원정·탑 공략용 부대를 등록해 보세요.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        {savedGroups.map((group) => {
                                            const isOnExpedition = activeGroupIds.has(group.id);
                                            const groupPower = group.mercCodes.reduce((sum, code) => {
                                                const m = gameState.mercenaries.find(
                                                    (x) => x.mercCode === code
                                                );
                                                return sum + (m?.power ?? 0);
                                            }, 0);
                                            return (
                                                <div
                                                    key={`saved-group-${group.id}`}
                                                    className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-2.5"
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <div className="min-w-0">
                                                            <div className="text-xs font-black text-slate-900 truncate">
                                                                👥 {group.name}
                                                            </div>
                                                            <div className="text-[11px] font-black text-indigo-600 font-mono">
                                                                ⚔️ 총 전투력 {groupPower.toLocaleString()}
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-1 shrink-0">
                                                            <button
                                                                type="button"
                                                                disabled={
                                                                    isOnExpedition || azitGame.isActing
                                                                }
                                                                onClick={() =>
                                                                    handleStartEditGroup(group)
                                                                }
                                                                className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-300 hover:bg-slate-100 text-slate-700 text-[10.5px] font-black cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                                                            >
                                                                수정
                                                            </button>
                                                            <button
                                                                type="button"
                                                                disabled={
                                                                    isOnExpedition || azitGame.isActing
                                                                }
                                                                onClick={() =>
                                                                    azitGame.deleteGroup?.(group.id)
                                                                }
                                                                className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 text-[10.5px] font-black cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                                                            >
                                                                {isOnExpedition ? '출정중' : '삭제'}
                                                            </button>
                                                        </div>
                                                    </div>

                                                    <div className="flex flex-wrap gap-1.5">
                                                        {group.mercCodes.map((code) => {
                                                            const def =
                                                                gameState.catalog.mercenaries.find(
                                                                    (m) => m.mercCode === code
                                                                );
                                                            const owned = gameState.mercenaries.find(
                                                                (m) => m.mercCode === code
                                                            );
                                                            const roleBadge = getMercRoleBadge(
                                                                owned?.combatRole ??
                                                                    def?.combatRole ??
                                                                    def?.role ??
                                                                    code
                                                            );
                                                            return (
                                                                <span
                                                                    key={`group-${group.id}-merc-${code}`}
                                                                    className={`px-2 py-1 rounded-xl border text-[10.5px] font-bold flex items-center gap-1.5 ${
                                                                        owned?.status === 'dead'
                                                                            ? 'bg-rose-50 border-rose-200 text-rose-700'
                                                                            : owned?.status ===
                                                                                'expedition'
                                                                              ? 'bg-violet-50 border-violet-200 text-violet-700'
                                                                              : 'bg-slate-50 border-slate-200 text-slate-800'
                                                                    }`}
                                                                >
                                                                    <img
                                                                        src={resolveMercSpriteUrl(
                                                                            code
                                                                        )}
                                                                        alt={def?.name ?? code}
                                                                        className="w-5 h-5 rounded object-contain bg-white"
                                                                    />
                                                                    <span
                                                                        className={`px-1 rounded text-[9px] font-black ${roleBadge.bgClass} ${roleBadge.textClass}`}
                                                                    >
                                                                        {roleBadge.displayLabel ??
                                                                            roleBadge.label}
                                                                    </span>
                                                                    <span>{def?.name ?? code}</span>
                                                                    {owned?.status === 'dead' && (
                                                                        <span>💀</span>
                                                                    )}
                                                                </span>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            {/* 시각적 부대 편성기 */}
                            <div className="p-4 rounded-2xl bg-white border border-indigo-200 shadow-xs space-y-3.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h4 className="text-xs font-black text-indigo-950">
                                        {editingGroupId !== null
                                            ? '✏️ 용병 부대 수정'
                                            : '➕ 새 용병 부대 편성'}
                                    </h4>
                                    {editingGroupId !== null && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setEditingGroupId(null);
                                                setGroupNameInput('');
                                                setGroupMercCodes([]);
                                            }}
                                            className="text-[11px] font-black text-slate-500 hover:underline cursor-pointer"
                                        >
                                            편집 취소
                                        </button>
                                    )}
                                </div>

                                <div className="flex flex-col sm:flex-row gap-2">
                                    <input
                                        type="text"
                                        maxLength={20}
                                        value={groupNameInput}
                                        onChange={(e) => setGroupNameInput(e.target.value)}
                                        placeholder="예: 1군 보스 토벌대"
                                        className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                                    />
                                    <button
                                        type="button"
                                        disabled={
                                            !groupNameInput.trim() ||
                                            groupMercCodes.length === 0 ||
                                            azitGame.isActing ||
                                            !azitGame.saveGroup
                                        }
                                        onClick={handleSaveGroup}
                                        className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
                                    >
                                        {editingGroupId !== null ? '부대 수정 저장' : '부대 저장'}
                                    </button>
                                </div>

                                {/* 선택 슬롯 미리보기 */}
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                    {Array.from({
                                        length: gameState.profile.limits.maxPartySize,
                                    }).map((_, slotIdx) => {
                                        const code = groupMercCodes[slotIdx];
                                        const def = code
                                            ? gameState.catalog.mercenaries.find(
                                                  (m) => m.mercCode === code
                                              )
                                            : null;
                                        const owned = code
                                            ? gameState.mercenaries.find((m) => m.mercCode === code)
                                            : null;
                                        if (!code || !def) {
                                            return (
                                                <div
                                                    key={`group-slot-empty-${slotIdx}`}
                                                    className="h-14 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/70 flex items-center justify-center text-[10.5px] font-bold text-slate-400"
                                                >
                                                    슬롯 {slotIdx + 1} (빈 칸)
                                                </div>
                                            );
                                        }
                                        return (
                                            <button
                                                key={`group-slot-fill-${code}`}
                                                type="button"
                                                onClick={() => toggleGroupBuilderMerc(code)}
                                                className="h-14 px-2.5 rounded-xl border border-indigo-300 bg-indigo-50/80 hover:bg-rose-50 hover:border-rose-300 flex items-center gap-2 text-left cursor-pointer transition-colors group"
                                                title="클릭하여 슬롯에서 제외"
                                            >
                                                <img
                                                    src={resolveMercSpriteUrl(code)}
                                                    alt={def.name}
                                                    className="w-9 h-9 rounded-lg bg-white p-0.5 object-contain shrink-0"
                                                />
                                                <div className="min-w-0 flex-1">
                                                    <div className="text-[11px] font-black text-slate-900 truncate">
                                                        {def.name}
                                                    </div>
                                                    <div className="text-[10px] font-bold text-indigo-700 font-mono">
                                                        ⚔️ {owned?.power ?? def.basePower}
                                                    </div>
                                                </div>
                                                <span className="text-slate-400 group-hover:text-rose-600 text-xs font-black">
                                                    ×
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>

                                {gameState.mercenaries.length === 0 ? (
                                    <div className="text-xs font-bold text-slate-500 py-2">
                                        영입된 용병이 없습니다. 먼저 용병을 영입해 주세요.
                                    </div>
                                ) : (
                                    <div className="space-y-2.5">
                                        {(() => {
                                            const syn = summarizeRoleSynergy(
                                                groupMercCodes,
                                                gameState
                                            );
                                            return (
                                                <div
                                                    className={`p-2.5 rounded-xl border text-[10.5px] flex flex-wrap items-center justify-between gap-2 ${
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
                                                                    key={`grp-syn-${rLabel}`}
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
                                                    <span className="font-bold">{syn.hintText}</span>
                                                </div>
                                            );
                                        })()}

                                        <div className="flex flex-wrap gap-1.5">
                                            {gameState.mercenaries.map((merc) => {
                                                const def = gameState.catalog.mercenaries.find(
                                                    (m) => m.mercCode === merc.mercCode
                                                );
                                                const roleBadge = getMercRoleBadge(
                                                    merc.combatRole ??
                                                        def?.combatRole ??
                                                        def?.role ??
                                                        merc.mercCode
                                                );
                                                const picked = groupMercCodes.includes(
                                                    merc.mercCode
                                                );
                                                return (
                                                    <button
                                                        key={`builder-merc-${merc.mercCode}`}
                                                        type="button"
                                                        onClick={() =>
                                                            toggleGroupBuilderMerc(merc.mercCode)
                                                        }
                                                        className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-black cursor-pointer flex items-center gap-1.5 transition-colors ${
                                                            picked
                                                                ? 'bg-indigo-600 text-white border-indigo-600'
                                                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                                        }`}
                                                    >
                                                        <img
                                                            src={resolveMercSpriteUrl(
                                                                merc.mercCode
                                                            )}
                                                            alt={def?.name ?? merc.mercCode}
                                                            className="w-5 h-5 rounded object-contain bg-white/90"
                                                        />
                                                        <span>
                                                            {def?.name} Lv.{merc.level}
                                                        </span>
                                                        <span
                                                            className={`px-1 rounded text-[9px] font-black ${
                                                                picked
                                                                    ? 'bg-white/20 text-white'
                                                                    : `${roleBadge.bgClass} ${roleBadge.textClass}`
                                                            }`}
                                                        >
                                                            {roleBadge.displayLabel ??
                                                                roleBadge.label}
                                                        </span>
                                                        {merc.status === 'dead' && <span>💀</span>}
                                                        {merc.status === 'expedition' && (
                                                            <span>⚔️</span>
                                                        )}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* ═══ TAB 3: 스페셜 소환 ═══ */}
                    {activeTab === 'gacha' && (
                        <AzitMercGachaPanel gameState={gameState} azitGame={azitGame} />
                    )}

                    {/* ═══ TAB 4: 보급 · 연금 ═══ */}
                    {activeTab === 'shop_craft' && (
                        <div className="space-y-6">
                            {/* 보급 상점 */}
                            <div className="space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h4 className="text-xs font-black text-slate-900">
                                        🛒 아지트 보급 상점 (부활 · 전투 비약)
                                    </h4>
                                    <span className="text-[11px] font-black font-mono text-amber-700">
                                        보유 🪙 {(gameState.azitGold ?? gameState.veraPoints).toLocaleString()} AG
                                    </span>
                                </div>

                                {(() => {
                                    const shopItems = (gameState.catalog.items ?? []).filter(
                                        (it) =>
                                            it.shopPrice !== null &&
                                            it.itemId !== 'item-skill-stone' &&
                                            it.itemId !== 'item-skill-tome'
                                    );
                                    if (shopItems.length === 0) {
                                        return (
                                            <div className="p-5 rounded-2xl bg-white border border-slate-200 text-center text-xs font-bold text-slate-500">
                                                현재 판매 중인 상점 아이템이 없습니다.
                                            </div>
                                        );
                                    }
                                    return (
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                            {shopItems.map((item) => {
                                                const price = item.shopPrice ?? 0;
                                                const ownedQty = itemQtyMap.get(item.itemId) ?? 0;
                                                const locked =
                                                    gameState.profile.azitLevel <
                                                    item.requiredAzitLevel;
                                                const visual = getItemVisualMeta(item.itemId);
                                                return (
                                                    <div
                                                        key={`shop-item-${item.itemId}`}
                                                        className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs flex flex-col justify-between gap-3"
                                                    >
                                                        <div className="space-y-1.5">
                                                            <div className="flex items-center justify-between gap-2">
                                                                <span className="text-xs font-black text-slate-900">
                                                                    {item.emoji} {item.name}
                                                                </span>
                                                                <span
                                                                    className={`px-2 py-0.5 rounded-full border text-[10px] font-mono font-black ${visual.bgClass} ${visual.textClass} ${visual.borderClass}`}
                                                                >
                                                                    보유 {ownedQty}
                                                                </span>
                                                            </div>
                                                            <p className="text-[11px] text-slate-600 leading-relaxed">
                                                                {item.description}
                                                            </p>
                                                        </div>

                                                        <div className="space-y-2 pt-2 border-t border-slate-100">
                                                            <div className="flex items-center justify-between text-[10.5px] font-black">
                                                                <span className="text-amber-700 font-mono">
                                                                    🪙 {price.toLocaleString()} P
                                                                </span>
                                                                {locked && (
                                                                    <span className="text-rose-600">
                                                                        🔒 Lv.
                                                                        {item.requiredAzitLevel}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="grid grid-cols-2 gap-1.5">
                                                                <button
                                                                    type="button"
                                                                    disabled={
                                                                        locked ||
                                                                        gameState.veraPoints <
                                                                            price ||
                                                                        azitGame.isActing ||
                                                                        !azitGame.buyShopItem
                                                                    }
                                                                    onClick={() =>
                                                                        azitGame.buyShopItem?.(
                                                                            item.itemId,
                                                                            1
                                                                        )
                                                                    }
                                                                    className="py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-black cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                                                                >
                                                                    1개 구매
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    disabled={
                                                                        locked ||
                                                                        gameState.veraPoints <
                                                                            price * 5 ||
                                                                        azitGame.isActing ||
                                                                        !azitGame.buyShopItem
                                                                    }
                                                                    onClick={() =>
                                                                        azitGame.buyShopItem?.(
                                                                            item.itemId,
                                                                            5
                                                                        )
                                                                    }
                                                                    className="py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                                                                >
                                                                    5개 구매
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    );
                                })()}
                            </div>

                            {/* 아지트 연금 제작 */}
                            <div className="space-y-2.5">
                                <h4 className="text-xs font-black text-slate-900">
                                    ⚗️ 아지트 연금 제작 (작물 · 몬스터 재료 조합)
                                </h4>

                                {(() => {
                                    const craftRecipes = (
                                        gameState.catalog.craftRecipes ?? []
                                    ).filter(
                                        (r) =>
                                            r.resultItemId !== 'item-skill-stone' &&
                                            r.resultItemId !== 'item-skill-tome'
                                    );
                                    if (craftRecipes.length === 0) {
                                        return (
                                            <div className="p-5 rounded-2xl bg-white border border-slate-200 text-center text-xs font-bold text-slate-500">
                                                사용 가능한 연금 제작 레시피가 없습니다.
                                            </div>
                                        );
                                    }
                                    return (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            {craftRecipes.map((recipe) => {
                                                const locked =
                                                    gameState.profile.azitLevel <
                                                    recipe.requiredAzitLevel;
                                                const enoughPoints =
                                                    gameState.veraPoints >= recipe.pointsCost;
                                                let allIngredientsMet = true;

                                                const ingredientRows = recipe.ingredients.map(
                                                    (ing) => {
                                                        let ownedQty = 0;
                                                        let label = String(ing.id);
                                                        let emoji = '📦';
                                                        if (ing.kind === 'crop') {
                                                            const cropId = ing.id as AzitCropId;
                                                            ownedQty =
                                                                gameState.garden?.harvestCounts?.[
                                                                    cropId
                                                                ] ?? 0;
                                                            const cDef =
                                                                gameState.catalog.crops.find(
                                                                    (c) => c.cropId === cropId
                                                                );
                                                            label = cDef?.name ?? label;
                                                            emoji = cDef?.emoji ?? '🌱';
                                                        } else if (ing.kind === 'material') {
                                                            const matId =
                                                                ing.id as AzitMaterialId;
                                                            ownedQty =
                                                                gameState.materials[matId] ?? 0;
                                                            const mDef =
                                                                gameState.catalog.materials.find(
                                                                    (m) => m.materialId === matId
                                                                );
                                                            label = mDef?.name ?? label;
                                                            emoji = mDef?.emoji ?? '🧪';
                                                        } else {
                                                            const itemId = ing.id as AzitItemId;
                                                            ownedQty =
                                                                itemQtyMap.get(itemId) ?? 0;
                                                            const iDef = (
                                                                gameState.catalog.items ?? []
                                                            ).find((it) => it.itemId === itemId);
                                                            label = iDef?.name ?? label;
                                                            emoji = iDef?.emoji ?? '✨';
                                                        }
                                                        const met = ownedQty >= ing.qty;
                                                        if (!met) allIngredientsMet = false;
                                                        return {
                                                            ing,
                                                            ownedQty,
                                                            label,
                                                            emoji,
                                                            met,
                                                        };
                                                    }
                                                );

                                                const resultQtyOwned =
                                                    itemQtyMap.get(recipe.resultItemId) ?? 0;
                                                const canCraft =
                                                    !locked &&
                                                    enoughPoints &&
                                                    allIngredientsMet &&
                                                    !azitGame.isActing &&
                                                    Boolean(azitGame.craftItem);

                                                return (
                                                    <div
                                                        key={`craft-recipe-${recipe.recipeId}`}
                                                        className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs flex flex-col justify-between gap-2.5"
                                                    >
                                                        <div className="space-y-2">
                                                            <div className="flex items-center justify-between gap-2">
                                                                <span className="text-xs font-black text-slate-900">
                                                                    {recipe.emoji} {recipe.name} (×
                                                                    {recipe.resultQty})
                                                                </span>
                                                                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-mono font-black">
                                                                    보유 {resultQtyOwned}
                                                                </span>
                                                            </div>
                                                            <p className="text-[11px] text-slate-500">
                                                                {recipe.description}
                                                            </p>
                                                            <div className="flex flex-wrap gap-1">
                                                                {ingredientRows.map(
                                                                    ({
                                                                        ing,
                                                                        ownedQty,
                                                                        label,
                                                                        emoji,
                                                                        met,
                                                                    }) => (
                                                                        <span
                                                                            key={`craft-${recipe.recipeId}-${ing.kind}-${ing.id}`}
                                                                            className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold font-mono ${
                                                                                met
                                                                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                                                                    : 'bg-rose-50 border-rose-200 text-rose-700'
                                                                            }`}
                                                                        >
                                                                            {emoji} {label}{' '}
                                                                            {ownedQty}/{ing.qty}
                                                                        </span>
                                                                    )
                                                                )}
                                                            </div>
                                                        </div>

                                                        <button
                                                            type="button"
                                                            disabled={!canCraft}
                                                            onClick={() =>
                                                                azitGame.craftItem?.(
                                                                    recipe.recipeId,
                                                                    1
                                                                )
                                                            }
                                                            className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                                                        >
                                                            {locked
                                                                ? `🔒 아지트 Lv.${recipe.requiredAzitLevel} 필요`
                                                                : !enoughPoints
                                                                  ? `포인트 부족 (${recipe.pointsCost}P)`
                                                                  : !allIngredientsMet
                                                                    ? '제작 재료 부족'
                                                                    : `⚗️ 제작하기 (${recipe.pointsCost}P)`}
                                                        </button>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    );
                                })()}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
