'use client';

import React, { useState } from 'react';
import type {
    AzitFullGameState,
    AzitGachaPullResponse,
    AzitMercCode,
    UseAzitGameController,
} from '@/types/azit-game.types';
import { getMercSpriteMeta } from '@/data/azitCharacterAssets';

interface AzitMercGachaPanelProps {
    gameState: AzitFullGameState;
    azitGame: UseAzitGameController;
}

const STAR_MULT_PREVIEW: ReadonlyArray<{ star: number; mult: string }> = [
    { star: 1, mult: '×1.00' },
    { star: 2, mult: '×1.65' },
    { star: 3, mult: '×2.65' },
    { star: 4, mult: '×4.20' },
    { star: 5, mult: '×6.50' },
    { star: 6, mult: '×9.80' },
    { star: 7, mult: '×14.50' },
];

function resolveSprite(mercCode: AzitMercCode): string {
    return (
        (getMercSpriteMeta(mercCode) ?? getMercSpriteMeta('merc-leo'))?.spriteUrl ??
        '/images/minihome/azit/merc-leo.png'
    );
}

export const AzitMercGachaPanel: React.FC<AzitMercGachaPanelProps> = ({
    gameState,
    azitGame,
}) => {
    const [lastPull, setLastPull] = useState<AzitGachaPullResponse | null>(null);
    const [showRates, setShowRates] = useState<boolean>(false);

    const gacha = gameState.gachaConfig ?? {
        singleCost: 1500,
        tenPullCost: 13500,
        pityThreshold: 30,
        currentPityCount: 0,
        specialMercCode: 'merc-kain' as AzitMercCode,
        rates: [],
    };

    const kainOwned = gameState.mercenaries.find((m) => m.mercCode === 'merc-kain');
    const jupiterOwned = gameState.mercenaries.find((m) => m.mercCode === 'merc-jupiter');
    const pityPct = Math.min(
        100,
        Math.round((gacha.currentPityCount / Math.max(1, gacha.pityThreshold)) * 100)
    );
    const remainToPity = Math.max(1, gacha.pityThreshold - gacha.currentPityCount);
    const canPullOne =
        Boolean(azitGame.pullMercGacha) &&
        !azitGame.isActing &&
        gameState.veraPoints >= gacha.singleCost;
    const canPullTen =
        Boolean(azitGame.pullMercGacha) &&
        !azitGame.isActing &&
        gameState.veraPoints >= gacha.tenPullCost;

    const handlePull = async (count: 1 | 10) => {
        if (!azitGame.pullMercGacha) return;
        const res = await azitGame.pullMercGacha(count);
        if (res) {
            setLastPull(res);
        }
    };

    return (
        <div
            data-testid="azit-merc-gacha-panel"
            className="rounded-2xl border-2 border-amber-300 bg-gradient-to-br from-amber-50 via-cyan-50/40 to-yellow-50 p-3.5 sm:p-4 space-y-3.5 shadow-sm"
        >
            {/* 픽업 헤더 배너 */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="flex items-center -space-x-2 shrink-0">
                        <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-b from-amber-100 to-white border-2 border-amber-400 shadow-inner p-1 flex items-center justify-center overflow-hidden">
                            <img
                                src={resolveSprite('merc-kain')}
                                alt="스페셜 용병 카인"
                                className="w-full h-full object-contain drop-shadow"
                            />
                            <span className="absolute -top-1 -right-1 px-1 py-0.5 rounded-full bg-amber-500 text-white text-[8px] font-black shadow">
                                ☀️
                            </span>
                        </div>
                        <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-b from-cyan-100 to-white border-2 border-cyan-400 shadow-inner p-1 flex items-center justify-center overflow-hidden">
                            <img
                                src={resolveSprite('merc-jupiter')}
                                alt="스페셜 용병 쥬피터"
                                className="w-full h-full object-contain drop-shadow"
                            />
                            <span className="absolute -top-1 -right-1 px-1 py-0.5 rounded-full bg-cyan-600 text-white text-[8px] font-black shadow">
                                🪐
                            </span>
                        </div>
                    </div>
                    <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-500 via-orange-500 to-cyan-600 text-white text-[10px] font-black">
                                ✨ 더블 스페셜 확률 구매
                            </span>
                            <h4 className="text-sm sm:text-base font-black text-slate-900 truncate">
                                스페셜 [카인 · 쥬피터] 더블 픽업 &amp; 7성 승급 뽑기
                            </h4>
                        </div>
                        <p className="text-[11px] font-semibold text-slate-700 leading-snug">
                            ☀️ <span className="text-amber-700 font-black">카인</span> (태양의 힘 500%·폭발 1500%·능력치 300%) &amp;{' '}
                            🪐 <span className="text-cyan-700 font-black">쥬피터</span> (오리하르콘 체스 7기·무한의 검 500% 방깎 30%·아공간 마르스)
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-black">
                            <span className="px-2 py-0.5 rounded-md bg-white/90 border border-amber-200 text-amber-800">
                                {kainOwned
                                    ? `☀️ 카인 보유 (${kainOwned.starLevel ?? 1}★ / 7★)`
                                    : '🔒 카인 미보유'}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-white/90 border border-cyan-200 text-cyan-800">
                                {jupiterOwned
                                    ? `🪐 쥬피터 보유 (${jupiterOwned.starLevel ?? 1}★ / 7★)`
                                    : '🔒 쥬피터 미보유'}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-white/90 border border-orange-200 text-orange-800">
                                ★ 동일 용병 +1성 대폭 승급!
                            </span>
                        </div>
                    </div>
                </div>

                {/* 보유 포인트 & 확률표 토글 */}
                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1.5 shrink-0">
                    <div className="px-2.5 py-1 rounded-xl bg-white border border-amber-200 text-xs font-black font-mono text-amber-800">
                        🪙 보유 {(gameState.azitGold ?? gameState.veraPoints).toLocaleString()} AG
                    </div>
                    <button
                        type="button"
                        onClick={() => setShowRates((prev) => !prev)}
                        className="px-2.5 py-1 rounded-xl bg-white hover:bg-amber-100 border border-amber-300 text-[10.5px] font-black text-amber-900 cursor-pointer"
                    >
                        {showRates ? '확률·7성표 닫기 ▲' : '확률·7성 배율표 ▼'}
                    </button>
                </div>
            </div>

            {/* 천장 진행 게이지 */}
            <div className="p-2.5 rounded-xl bg-white/85 border border-amber-200/90 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-black">
                    <span className="text-amber-900">
                        🎯 스페셜 천장 게이지 ({gacha.currentPityCount} / {gacha.pityThreshold}회)
                    </span>
                    <span className="text-orange-700 font-mono">
                        {remainToPity === 1
                            ? '⚡ 다음 뽑기에서 스페셜(카인·쥬피터 중 1명) 100% 확정!'
                            : `스페셜 확정까지 ${remainToPity}회 남음`}
                    </span>
                </div>
                <svg viewBox="0 0 100 8" className="w-full h-2.5" aria-hidden="true">
                    <defs>
                        <linearGradient id="azitGachaPityGrad" x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0%" stopColor="#fbbf24" />
                            <stop offset="55%" stopColor="#f97316" />
                            <stop offset="100%" stopColor="#f43f5e" />
                        </linearGradient>
                    </defs>
                    <rect x="0" y="0" width="100" height="8" rx="4" fill="#fef3c7" stroke="#fde68a" strokeWidth="0.6" />
                    <rect x="0" y="0" width={pityPct} height="8" rx="4" fill="url(#azitGachaPityGrad)" />
                </svg>
            </div>

            {/* 1회 / 10회 뽑기 버튼 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                    type="button"
                    data-testid="azit-gacha-pull-1"
                    disabled={!canPullOne}
                    onClick={() => handlePull(1)}
                    className="py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-black text-xs shadow-sm cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-between transition-colors"
                >
                    <span>☀️ 용병 1회 뽑기</span>
                    <span className="font-mono px-2 py-0.5 rounded-lg bg-black/20">
                        {gacha.singleCost.toLocaleString()}P
                    </span>
                </button>
                <button
                    type="button"
                    data-testid="azit-gacha-pull-10"
                    disabled={!canPullTen}
                    onClick={() => handlePull(10)}
                    className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-600 hover:to-rose-600 text-white font-black text-xs shadow-sm cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-between transition-colors"
                >
                    <span>🔥 용병 10회 연속 뽑기 (10% 할인)</span>
                    <span className="font-mono px-2 py-0.5 rounded-lg bg-black/20">
                        {gacha.tenPullCost.toLocaleString()}P
                    </span>
                </button>
            </div>

            {/* 확률 및 7성 성장 배율 안내 */}
            {showRates && (
                <div className="p-3 rounded-xl bg-white border border-amber-200 space-y-2.5 text-[11px]">
                    <div className="space-y-1">
                        <div className="font-black text-slate-900">📊 소환 확률표 (합계 100%)</div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                            {gacha.rates.map((r) => (
                                <div
                                    key={`rate-${r.mercCode}`}
                                    className={`px-2 py-1 rounded-lg border flex items-center justify-between gap-1 font-bold ${
                                        r.isSpecial
                                            ? 'bg-amber-50 border-amber-300 text-amber-900'
                                            : 'bg-slate-50 border-slate-200 text-slate-700'
                                    }`}
                                >
                                    <span className="truncate">
                                        {r.emoji} {r.name}
                                    </span>
                                    <span className="font-mono font-black shrink-0">{r.chancePct}%</span>
                                </div>
                            ))}
                        </div>
                    </div>
                    <div className="space-y-1 pt-1 border-t border-slate-100">
                        <div className="font-black text-slate-900">
                            ⭐ 7성 승급 스탯 배율 (HP·ATK·DEF·전투력 대폭 상승)
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                            {STAR_MULT_PREVIEW.map((s) => (
                                <span
                                    key={`star-prev-${s.star}`}
                                    className={`px-2 py-0.5 rounded-md border font-mono text-[10px] font-black ${
                                        s.star === 7
                                            ? 'bg-amber-100 border-amber-400 text-amber-900'
                                            : 'bg-slate-50 border-slate-200 text-slate-700'
                                    }`}
                                >
                                    {s.star}★ {s.mult}
                                </span>
                            ))}
                        </div>
                        <p className="text-[10px] text-slate-500 font-semibold">
                            이미 7★(MAX)인 용병 중복 시 일반 500P+전용재료, 카인·쥬피터 1,200P+전용재료로 자동 환급됩니다.
                        </p>
                    </div>
                </div>
            )}

            {/* 실제 뽑기 결과 영역 (목업 금지: 결과 없을 시 정직한 안내) */}
            {lastPull ? (
                <div
                    data-testid="azit-gacha-results"
                    className="p-3 rounded-xl bg-white border-2 border-amber-300 space-y-2.5"
                >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-black text-slate-900">
                            ✨ 최근 소환 결과 ({lastPull.pullCount}회 · {lastPull.totalCost.toLocaleString()}P 사용)
                        </span>
                        <button
                            type="button"
                            onClick={() => setLastPull(null)}
                            className="text-[10px] font-black text-slate-500 hover:text-slate-800 cursor-pointer"
                        >
                            결과 닫기 ×
                        </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                        {lastPull.results.map((item) => {
                            const isKain = item.mercCode === 'merc-kain';
                            const isJupiter = item.mercCode === 'merc-jupiter';
                            return (
                                <div
                                    key={`gacha-res-${item.pullIndex}-${item.mercCode}`}
                                    className={`p-2 rounded-xl border flex flex-col items-center text-center gap-1 ${
                                        isKain
                                            ? 'bg-gradient-to-b from-amber-100 via-yellow-50 to-white border-amber-400 shadow-xs'
                                            : isJupiter
                                              ? 'bg-gradient-to-b from-cyan-100 via-sky-50 to-white border-cyan-400 shadow-xs'
                                              : item.outcome === 'star_up'
                                                ? 'bg-indigo-50/70 border-indigo-300'
                                                : 'bg-slate-50 border-slate-200'
                                    }`}
                                >
                                    <img
                                        src={resolveSprite(item.mercCode)}
                                        alt={item.name}
                                        className="w-11 h-11 object-contain"
                                    />
                                    <div className="text-[11px] font-black text-slate-900 truncate w-full">
                                        {item.name}
                                    </div>
                                    {item.outcome === 'new' && (
                                        <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-black">
                                            NEW ★1 합류!
                                        </span>
                                    )}
                                    {item.outcome === 'star_up' && (
                                        <span className="px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[9px] font-black font-mono">
                                            ★{item.previousStarLevel} → ★{item.newStarLevel} UP!
                                        </span>
                                    )}
                                    {item.outcome === 'max_refund' && (
                                        <span className="px-1.5 py-0.5 rounded bg-amber-600 text-white text-[9px] font-black">
                                            7★ MAX +{item.refundPoints}P
                                        </span>
                                    )}
                                    {item.triggeredPity && (
                                        <span className="text-[9px] font-black text-rose-600">
                                            🎯 천장 확정
                                        </span>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            ) : (
                <div className="px-3 py-2 rounded-xl bg-white/70 border border-amber-200/70 text-[11px] font-semibold text-slate-500 text-center">
                    아직 소환 기록이 없습니다. 상점 뽑기를 통해 스페셜 용병 카인·쥬피터와 7성 승급에 도전해 보세요!
                </div>
            )}
        </div>
    );
};
