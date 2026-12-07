'use client';

import React, { useEffect, useMemo, useState } from 'react';
import type {
    AzitExpeditionRecord,
    AzitFullGameState,
    AzitMercCode,
} from '@/types/azit-game.types';
import { formatCountdownLabel, formatDurationCompact } from '@/types/azit-game.types';
import { getMercRoleBadge, getMercSpriteMeta } from '@/data/azitCharacterAssets';
import { AzitBattlefieldCanvas } from '@/components/minihome/AzitBattlefieldCanvas';

const CAMP_COURTYARD_SLOTS: ReadonlyArray<{ x: number; y: number; scale: number }> = [
    { x: 425, y: 492, scale: 0.86 },
    { x: 555, y: 486, scale: 0.86 },
    { x: 895, y: 492, scale: 0.86 },
    { x: 355, y: 562, scale: 0.94 },
    { x: 500, y: 556, scale: 0.94 },
    { x: 645, y: 562, scale: 0.94 },
    { x: 790, y: 558, scale: 0.94 },
    { x: 940, y: 566, scale: 0.94 },
    { x: 430, y: 636, scale: 1.02 },
    { x: 585, y: 640, scale: 1.02 },
    { x: 740, y: 634, scale: 1.02 },
    { x: 895, y: 642, scale: 1.02 },
];

const RAIN_DROPS: ReadonlyArray<{ x: number; y: number }> = [
    { x: 140, y: 60 },
    { x: 260, y: 120 },
    { x: 380, y: 45 },
    { x: 510, y: 95 },
    { x: 630, y: 50 },
    { x: 760, y: 110 },
    { x: 890, y: 70 },
    { x: 1020, y: 130 },
    { x: 1140, y: 65 },
    { x: 200, y: 240 },
    { x: 450, y: 210 },
    { x: 700, y: 250 },
    { x: 960, y: 220 },
    { x: 1180, y: 260 },
];

const SNOW_FLAKES: ReadonlyArray<{ x: number; y: number; r: number }> = [
    { x: 150, y: 75, r: 4 },
    { x: 290, y: 140, r: 3.5 },
    { x: 430, y: 65, r: 4.5 },
    { x: 570, y: 125, r: 3.5 },
    { x: 710, y: 80, r: 4 },
    { x: 850, y: 145, r: 4.5 },
    { x: 990, y: 70, r: 3.5 },
    { x: 1130, y: 130, r: 4 },
    { x: 220, y: 260, r: 3.5 },
    { x: 490, y: 235, r: 4 },
    { x: 780, y: 270, r: 3.5 },
    { x: 1060, y: 245, r: 4 },
];

interface MercTrainingAnimState {
    roamX: number;
    roamY: number;
    dx: number;
    dy: number;
    facing: 1 | -1;
    scaleX: number;
    scaleY: number;
    tiltDeg: number;
    phaseKind: 'walk_right' | 'walk_down' | 'attack' | 'walk_left' | 'walk_up' | 'skill' | 'idle';
    isBurst: boolean;
    burstPhase: number;
    attackProgress: number;
    stridePhase: number;
}

function computeMercTrainingAnim(mercCode: AzitMercCode, animSec: number, idx: number): MercTrainingAnimState {
    const cycleSec = 8.4;
    const localT = (animSec + idx * 1.15) % cycleSec;
    const stridePhase = animSec * 11 + idx * 1.7;
    const hop = Math.abs(Math.sin(stridePhase));

    // Segment 1: Walk Right (0.0 ~ 1.1s)
    if (localT < 1.1) {
        const p = localT / 1.1;
        return {
            roamX: p * 24,
            roamY: 0,
            dx: 0,
            dy: -hop * 5.5,
            facing: 1,
            scaleX: 1 + Math.cos(stridePhase) * 0.04,
            scaleY: 1 - Math.cos(stridePhase) * 0.04,
            tiltDeg: 7 + Math.sin(stridePhase) * 3,
            phaseKind: 'walk_right',
            isBurst: false,
            burstPhase: 0,
            attackProgress: 0,
            stridePhase,
        };
    }

    // Segment 2: Walk Down (1.1 ~ 2.1s)
    if (localT < 2.1) {
        const p = (localT - 1.1) / 1.0;
        const depth = 1 + p * 0.06;
        return {
            roamX: 24,
            roamY: p * 12,
            dx: Math.sin(stridePhase) * 1.8,
            dy: -hop * 4.5,
            facing: 1,
            scaleX: depth * (1 + hop * 0.04),
            scaleY: depth * (1 - hop * 0.03),
            tiltDeg: Math.sin(stridePhase) * 5,
            phaseKind: 'walk_down',
            isBurst: false,
            burstPhase: 0,
            attackProgress: 0,
            stridePhase,
        };
    }

    // Segment 3: Normal Attack (2.1 ~ 3.2s)
    if (localT < 3.2) {
        const p = (localT - 2.1) / 1.1;
        const windup = p < 0.3 ? -(p / 0.3) * 4 : p < 0.65 ? Math.sin(((p - 0.3) / 0.35) * Math.PI) * 12 : 0;
        const tilt = p < 0.3 ? -9 * (p / 0.3) : p < 0.65 ? 12 * Math.sin(((p - 0.3) / 0.35) * Math.PI) : 0;
        return {
            roamX: 24,
            roamY: 12,
            dx: windup,
            dy: p >= 0.3 && p < 0.65 ? -Math.sin(((p - 0.3) / 0.35) * Math.PI) * 5 : 0,
            facing: 1,
            scaleX: p >= 0.3 && p < 0.65 ? 1.09 : 1,
            scaleY: p >= 0.3 && p < 0.65 ? 0.94 : 1,
            tiltDeg: tilt,
            phaseKind: 'attack',
            isBurst: false,
            burstPhase: 0,
            attackProgress: p,
            stridePhase,
        };
    }

    // Segment 4: Walk Left (3.2 ~ 4.3s)
    if (localT < 4.3) {
        const p = (localT - 3.2) / 1.1;
        return {
            roamX: 24 - p * 42,
            roamY: 12,
            dx: 0,
            dy: -hop * 5.5,
            facing: -1,
            scaleX: 1 + Math.cos(stridePhase) * 0.04,
            scaleY: 1 - Math.cos(stridePhase) * 0.04,
            tiltDeg: 7 + Math.sin(stridePhase) * 3,
            phaseKind: 'walk_left',
            isBurst: false,
            burstPhase: 0,
            attackProgress: 0,
            stridePhase,
        };
    }

    // Segment 5: Walk Up (4.3 ~ 5.3s)
    if (localT < 5.3) {
        const p = (localT - 4.3) / 1.0;
        const depth = 1 - p * 0.06;
        return {
            roamX: -18,
            roamY: 12 - p * 22,
            dx: Math.sin(stridePhase) * 1.5,
            dy: -hop * 4.5,
            facing: -1,
            scaleX: depth * (1 - hop * 0.03),
            scaleY: depth * (1 + hop * 0.04),
            tiltDeg: Math.sin(stridePhase) * 4,
            phaseKind: 'walk_up',
            isBurst: false,
            burstPhase: 0,
            attackProgress: 0,
            stridePhase,
        };
    }

    // Segment 6: Special Skill Burst (5.3 ~ 6.6s) — keeps signature per-merc training & VFX
    if (localT < 6.6) {
        const p = (localT - 5.3) / 1.3;
        const leap = Math.sin(p * Math.PI);
        const roleBonusLift =
            mercCode === 'merc-garr' ? leap * 10 : mercCode === 'merc-kael' || mercCode === 'merc-serena' ? 6 : leap * 6;
        return {
            roamX: -18,
            roamY: -10,
            dx: Math.sin(p * Math.PI * 2) * 5,
            dy: -roleBonusLift - leap * 6,
            facing: 1,
            scaleX: 1 + leap * 0.06,
            scaleY: p < 0.2 ? 0.9 : 1 + leap * 0.05,
            tiltDeg: Math.sin(p * Math.PI * 2) * 8,
            phaseKind: 'skill',
            isBurst: true,
            burstPhase: p,
            attackProgress: 0,
            stridePhase,
        };
    }

    // Segment 7a: Return Right-Down toward origin (6.6 ~ 7.5s)
    if (localT < 7.5) {
        const p = (localT - 6.6) / 0.9;
        return {
            roamX: -18 * (1 - p),
            roamY: -10 * (1 - p),
            dx: 0,
            dy: -hop * 4.5,
            facing: 1,
            scaleX: 1 + Math.cos(stridePhase) * 0.03,
            scaleY: 1 - Math.cos(stridePhase) * 0.03,
            tiltDeg: 5,
            phaseKind: 'walk_right',
            isBurst: false,
            burstPhase: 0,
            attackProgress: 0,
            stridePhase,
        };
    }

    // Segment 7b: Gentle Idle Breathing (7.5 ~ 8.4s)
    return {
        roamX: 0,
        roamY: 0,
        dx: 0,
        dy: Math.sin(animSec * 2.4 + idx) * 1.6,
        facing: 1,
        scaleX: 1,
        scaleY: 1 + Math.sin(animSec * 2.4 + idx) * 0.02,
        tiltDeg: 0,
        phaseKind: 'idle',
        isBurst: false,
        burstPhase: 0,
        attackProgress: 0,
        stridePhase,
    };
}

function renderMercSkillFx(mercCode: AzitMercCode, anim: MercTrainingAnimState, animSec: number) {
    if (!anim.isBurst) return null;
    const p = anim.burstPhase;

    switch (mercCode) {
        case 'merc-leo': {
            const pulse = (p * 2) % 1;
            return (
                <g pointerEvents="none" transform="translate(20, -32)">
                    <path
                        d={`M0,-14 L11,-8 L11,6 L0,14 L-6,8`}
                        fill="none"
                        stroke="#60a5fa"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        opacity={Math.sin(pulse * Math.PI)}
                    />
                    <circle cx={6 + pulse * 12} cy={-2} r={3 + pulse * 8} fill="none" stroke="#38bdf8" strokeWidth="1.6" opacity={1 - pulse} />
                    <line x1="2" y1="-8" x2="18" y2="-14" stroke="#fef08a" strokeWidth="2.2" strokeLinecap="round" opacity={Math.sin(pulse * Math.PI)} />
                </g>
            );
        }
        case 'merc-rina': {
            const arrowP = (p * 2) % 1;
            const ax = 14 + arrowP * 38;
            const ay = -34 - arrowP * 14;
            return (
                <g pointerEvents="none" opacity={Math.sin(arrowP * Math.PI)}>
                    <line x1={ax - 14} y1={ay + 5} x2={ax} y2={ay} stroke="#e2e8f0" strokeWidth="1.4" strokeDasharray="3 2" />
                    <line x1={ax - 6} y1={ay + 2.2} x2={ax + 8} y2={ay - 2.8} stroke="#86efac" strokeWidth="2.2" strokeLinecap="round" />
                    <polygon points={`${ax + 8},${ay - 2.8} ${ax + 3},${ay - 4.2} ${ax + 5},${ay + 0.5}`} fill="#fde047" />
                </g>
            );
        }
        case 'merc-kael': {
            const orbP = (p * 2) % 1;
            const rot = (animSec * 160) % 360;
            return (
                <g pointerEvents="none">
                    <ellipse
                        cx="0"
                        cy="2"
                        rx={24 + Math.sin(animSec * 6) * 2}
                        ry={11 + Math.sin(animSec * 6) * 1}
                        fill="none"
                        stroke="#f97316"
                        strokeWidth="1.4"
                        strokeDasharray="6 4"
                        transform={`rotate(${rot * 0.08} 0 2)`}
                        opacity="0.78"
                    />
                    <g transform={`translate(${18 + orbP * 24}, ${-36 - Math.sin(orbP * Math.PI) * 8})`} opacity={Math.sin(orbP * Math.PI)}>
                        <circle cx="0" cy="0" r="6" fill="#f97316" />
                        <circle cx="0" cy="0" r="3.2" fill="#fef08a" />
                    </g>
                </g>
            );
        }
        case 'merc-serena': {
            const wave1 = (p * 2) % 1;
            const wave2 = (p * 2 + 0.5) % 1;
            return (
                <g pointerEvents="none">
                    <ellipse cx="0" cy="3" rx={14 + wave1 * 22} ry={6 + wave1 * 10} fill="none" stroke="#fde047" strokeWidth="1.8" opacity={1 - wave1} />
                    <ellipse cx="0" cy="3" rx={14 + wave2 * 22} ry={6 + wave2 * 10} fill="none" stroke="#7dd3fc" strokeWidth="1.5" opacity={1 - wave2} />
                    {[0, 1, 2].map((sIdx) => {
                        const sp = (animSec * 1.1 + sIdx * 0.33) % 1;
                        return (
                            <text
                                key={`serena-heal-${sIdx}`}
                                x={(sIdx - 1) * 16}
                                y={-34 - sp * 28}
                                fontSize="11"
                                textAnchor="middle"
                                opacity={Math.sin(sp * Math.PI)}
                            >
                                {sIdx === 1 ? '✨' : '✚'}
                            </text>
                        );
                    })}
                </g>
            );
        }
        case 'merc-garr': {
            const arcP = (p * 2) % 1;
            return (
                <g pointerEvents="none">
                    <path
                        d="M-22,-50 Q4,-28 24,-12"
                        fill="none"
                        stroke="#ef4444"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        opacity={Math.sin(arcP * Math.PI)}
                    />
                    <path
                        d="M22,-50 Q-4,-28 -24,-12"
                        fill="none"
                        stroke="#fca5a5"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        opacity={Math.sin(arcP * Math.PI)}
                    />
                    <ellipse cx="0" cy="5" rx={16 + arcP * 20} ry={7 + arcP * 9} fill="none" stroke="#fb923c" strokeWidth="1.8" opacity={1 - arcP} />
                </g>
            );
        }
        case 'merc-aria': {
            const slashP = (p * 3) % 1;
            return (
                <g pointerEvents="none">
                    <path
                        d={`M-18,-48 Q16,-36 26,-16`}
                        fill="none"
                        stroke="#818cf8"
                        strokeWidth="3"
                        strokeLinecap="round"
                        opacity={Math.sin(slashP * Math.PI)}
                    />
                    <path
                        d={`M-14,-44 Q14,-34 22,-18`}
                        fill="none"
                        stroke="#e0e7ff"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        opacity={Math.sin(slashP * Math.PI)}
                    />
                    <text
                        x={16 + slashP * 12}
                        y={-46 - slashP * 14}
                        fontSize="11"
                        textAnchor="middle"
                        opacity={Math.sin(slashP * Math.PI)}
                    >
                        ✨
                    </text>
                </g>
            );
        }
        case 'merc-kain': {
            const solarP = (p * 2) % 1;
            const rot = (animSec * 90) % 360;
            return (
                <g pointerEvents="none">
                    <circle
                        cx="0"
                        cy="-36"
                        r={26 + Math.sin(animSec * 4) * 2}
                        fill="none"
                        stroke="#fbbf24"
                        strokeWidth="1.8"
                        strokeDasharray="6 4"
                        transform={`rotate(${rot} 0 -36)`}
                        opacity="0.72"
                    />
                    <ellipse
                        cx="0"
                        cy="4"
                        rx={18 + solarP * 24}
                        ry={7 + solarP * 10}
                        fill="none"
                        stroke="#f59e0b"
                        strokeWidth="2"
                        opacity={1 - solarP}
                    />
                    <path
                        d="M-20,-48 Q12,-34 28,-14"
                        fill="none"
                        stroke="#fef08a"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        opacity={Math.sin(solarP * Math.PI)}
                    />
                    <text
                        x={18 + solarP * 10}
                        y={-48 - solarP * 14}
                        fontSize="12"
                        textAnchor="middle"
                        opacity={Math.sin(solarP * Math.PI)}
                    >
                        ☀️
                    </text>
                </g>
            );
        }
        case 'merc-jupiter': {
            const shotP = (p * 2) % 1;
            const orbAng = animSec * 2.6;
            return (
                <g pointerEvents="none">
                    <ellipse
                        cx="0"
                        cy="-36"
                        rx="28"
                        ry="10"
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth="1.4"
                        strokeDasharray="5 3"
                        opacity="0.72"
                    />
                    <circle
                        cx={Math.cos(orbAng) * 28}
                        cy={-36 + Math.sin(orbAng) * 10}
                        r="3.6"
                        fill="#e0f2fe"
                        stroke="#0ea5e9"
                        strokeWidth="1.2"
                    />
                    <circle
                        cx={Math.cos(orbAng + Math.PI) * 28}
                        cy={-36 + Math.sin(orbAng + Math.PI) * 10}
                        r="3.6"
                        fill="#e0f2fe"
                        stroke="#fbbf24"
                        strokeWidth="1.2"
                    />
                    <line
                        x1={14 + shotP * 14}
                        y1={-28}
                        x2={24 + shotP * 24}
                        y2={-28}
                        stroke="#38bdf8"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        opacity={Math.sin(shotP * Math.PI)}
                    />
                    <ellipse
                        cx="0"
                        cy="4"
                        rx={16 + shotP * 18}
                        ry={6 + shotP * 8}
                        fill="none"
                        stroke="#fbbf24"
                        strokeWidth="1.6"
                        opacity={1 - shotP}
                    />
                </g>
            );
        }
    }
}

export interface AzitCampPanoramaSceneProps {
    gameState: AzitFullGameState;
    nowMs: number;
    isNightWeather: boolean;
    isRainWeather: boolean;
    isSnowWeather: boolean;
    isActing: boolean;
    onOpenMercModal: () => void;
    onOpenExpeditionModal: () => void;
    onOpenTower: () => void;
    onOpenMercDetail: (mercCode: AzitMercCode) => void;
    onClaimExpedition: (expeditionId: number) => Promise<boolean>;
    onEnterIndoor: () => void;
    onEnterKitchen: () => void;
}

export const AzitCampPanoramaScene: React.FC<AzitCampPanoramaSceneProps> = ({
    gameState,
    nowMs,
    isNightWeather,
    isRainWeather,
    isSnowWeather,
    isActing,
    onOpenMercModal,
    onOpenExpeditionModal,
    onOpenTower,
    onOpenMercDetail,
    onClaimExpedition,
    onEnterIndoor,
    onEnterKitchen,
}) => {
    const [animSec, setAnimSec] = useState<number>(0);

    useEffect(() => {
        let rafId = 0;
        const startMs = performance.now();
        let lastEmitMs = startMs;
        const tick = (now: number) => {
            if (now - lastEmitMs >= 30) {
                lastEmitMs = now;
                setAnimSec((now - startMs) / 1000);
            }
            rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(rafId);
    }, []);

    const mercCatalogMap = useMemo(() => {
        const map = new Map<string, { name: string; emoji: string; role: string; combatRole?: string }>();
        gameState.catalog.mercenaries.forEach((m) =>
            map.set(m.mercCode, {
                name: m.name,
                emoji: m.emoji,
                role: m.role,
                combatRole: m.combatRole,
            })
        );
        return map;
    }, [gameState.catalog.mercenaries]);

    const idleMercs = useMemo(
        () => gameState.mercenaries.filter((m) => m.status === 'idle'),
        [gameState.mercenaries]
    );
    const deadCount = useMemo(
        () => gameState.mercenaries.filter((m) => m.status === 'dead').length,
        [gameState.mercenaries]
    );

    const completedExp = gameState.activeExpeditions.filter((e) => e.endsAtMs <= nowMs);
    const completedCount = completedExp.length;
    const runningCount = gameState.activeExpeditions.length;
    const nextFinishExp =
        gameState.activeExpeditions
            .filter((e) => e.endsAtMs > nowMs)
            .sort((a, b) => a.endsAtMs - b.endsAtMs)[0] || null;
    const highestClearedFloor = gameState.tower?.highestClearedFloor ?? 0;

    const placedIdleMercs = useMemo(() => {
        return idleMercs
            .slice(0, CAMP_COURTYARD_SLOTS.length)
            .map((merc, idx) => ({
                merc,
                idx,
                slot: CAMP_COURTYARD_SLOTS[idx],
            }))
            .sort((a, b) => a.slot.y - b.slot.y);
    }, [idleMercs]);

    return (
        <div className="relative w-full rounded-2xl overflow-hidden bg-slate-950 border border-slate-200/90 shadow-lg flex flex-col">
            {/* 2D 와이드 파노라마 RPG 베이스캠프 스테이지 */}
            <div className="relative w-full aspect-[16/10] sm:aspect-[16/9] min-h-[290px] sm:min-h-[400px] lg:min-h-[460px] overflow-hidden select-none">
                <img
                    src={
                        isNightWeather
                            ? '/images/minihome/azit/camp-bg-night.png'
                            : '/images/minihome/azit/camp-bg-day.png'
                    }
                    alt="베라 용병 베이스캠프 배경"
                    className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
                />

                {/* 상·하단 HUD 가독성 그라디언트 */}
                <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-slate-950/55 to-transparent pointer-events-none" />
                <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/70 to-transparent pointer-events-none" />

                {/* 좌측 상단 플로팅 네비게이션 바 */}
                <div className="absolute top-2.5 left-2.5 sm:top-3.5 sm:left-4 z-20 flex flex-wrap items-center gap-1.5">
                    <span className="px-2.5 py-1 rounded-full bg-slate-950/80 backdrop-blur-xs border border-indigo-400/50 text-indigo-100 text-[10.5px] font-black tracking-wide shadow-md">
                        ⚔️ VERA CAMP
                    </span>
                    <button
                        type="button"
                        onClick={onEnterIndoor}
                        className="px-2.5 py-1 rounded-full bg-white/90 hover:bg-white text-slate-800 border border-white/80 text-[10.5px] font-black shadow-md cursor-pointer transition-all active:scale-95"
                    >
                        🏠 실내
                    </button>
                    <button
                        type="button"
                        onClick={onEnterKitchen}
                        className="px-2.5 py-1 rounded-full bg-amber-50/95 hover:bg-white text-orange-800 border border-amber-200/80 text-[10.5px] font-black shadow-md cursor-pointer transition-all active:scale-95"
                    >
                        👨‍🍳 주방
                    </button>
                </div>

                {/* SVG 오버레이: 날씨 · 모닥불 불티 · 대기 용병 훈련/스킬 FX */}
                <svg
                    viewBox="0 0 1280 720"
                    preserveAspectRatio="xMidYMid slice"
                    className="absolute inset-0 w-full h-full pointer-events-none z-10"
                    aria-hidden="true"
                >
                    {/* 모닥불 불티 파티클 (화덕 중앙 좌표 x:746, y:396) */}
                    <g transform="translate(746, 396)">
                        {[0, 1, 2, 3, 4, 5].map((eIdx) => {
                            const ep = (animSec * 0.75 + eIdx * 0.16) % 1;
                            const ex = Math.sin(animSec * 3.6 + eIdx * 1.5) * (8 + ep * 12);
                            const ey = -14 - ep * 65;
                            return (
                                <circle
                                    key={`pano-ember-${eIdx}`}
                                    cx={ex}
                                    cy={ey}
                                    r={2.8 - ep * 1.6}
                                    fill={eIdx % 2 === 0 ? '#fde047' : '#fb923c'}
                                    opacity={Math.sin(ep * Math.PI) * 0.9}
                                />
                            );
                        })}
                    </g>

                    {/* 비 날씨 빗줄기 */}
                    {isRainWeather && (
                        <g stroke="#7dd3fc" strokeWidth="2.2" strokeLinecap="round" opacity="0.68">
                            {RAIN_DROPS.map((drop, dIdx) => {
                                const fall = ((animSec * 240 + dIdx * 37) % 180) - 40;
                                return (
                                    <line
                                        key={`pano-rain-${dIdx}`}
                                        x1={drop.x - fall * 0.22}
                                        y1={drop.y + fall}
                                        x2={drop.x - fall * 0.22 - 7}
                                        y2={drop.y + fall + 20}
                                    />
                                );
                            })}
                        </g>
                    )}

                    {/* 눈 날씨 눈송이 */}
                    {isSnowWeather && (
                        <g fill="#ffffff" stroke="#bae6fd" strokeWidth="1" opacity="0.88">
                            {SNOW_FLAKES.map((flake, sIdx) => {
                                const drift = ((animSec * 45 + sIdx * 29) % 140) - 30;
                                const sway = Math.sin(animSec * 1.8 + sIdx) * 8;
                                return (
                                    <circle
                                        key={`pano-snow-${sIdx}`}
                                        cx={flake.x + sway}
                                        cy={flake.y + drift}
                                        r={flake.r}
                                    />
                                );
                            })}
                        </g>
                    )}

                    {/* 광장 대기 중(idle) 용병들만 겹침 없이 배치 */}
                    {placedIdleMercs.map(({ merc, idx, slot }) => {
                        const meta = mercCatalogMap.get(merc.mercCode);
                        const sprite =
                            getMercSpriteMeta(merc.mercCode) ?? getMercSpriteMeta('merc-leo');
                        const shadowRx = (sprite?.shadowRx ?? 21) * 1.25;
                        const shadowRy = (sprite?.shadowRy ?? 9.5) * 1.25;
                        const accentRingColor = sprite?.accentRingColor ?? '#3b82f6';
                        const spriteUrl =
                            sprite?.spriteUrl ?? '/images/minihome/azit/merc-leo.png';
                        const spriteWidth = (sprite?.spriteWidth ?? 86) * 1.28;
                        const spriteHeight = (sprite?.spriteHeight ?? 86) * 1.28;
                        const spriteOffsetY = (sprite?.spriteOffsetY ?? 10) * 1.25;
                        const trainAnim = computeMercTrainingAnim(merc.mercCode, animSec, idx);
                        const roleBadge = getMercRoleBadge(
                            merc.combatRole ?? meta?.combatRole ?? meta?.role ?? merc.mercCode
                        );
                        const shortName = meta?.name || merc.mercCode;
                        const isWalking =
                            trainAnim.phaseKind === 'walk_right' ||
                            trainAnim.phaseKind === 'walk_left' ||
                            trainAnim.phaseKind === 'walk_up' ||
                            trainAnim.phaseKind === 'walk_down';
                        const shadowScale = Math.max(0.72, 1 + trainAnim.dy * 0.018);

                        return (
                            <g
                                key={`pano-merc-${merc.mercCode}`}
                                transform={`translate(${slot.x + trainAnim.roamX}, ${slot.y + trainAnim.roamY}) scale(${slot.scale})`}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenMercDetail(merc.mercCode);
                                }}
                                className="pointer-events-auto cursor-pointer group"
                            >
                                <ellipse
                                    cx="0"
                                    cy="6"
                                    rx={shadowRx * shadowScale}
                                    ry={shadowRy * shadowScale}
                                    fill="rgba(15, 23, 42, 0.34)"
                                />
                                {isWalking && (
                                    <g pointerEvents="none">
                                        {[0, 1].map((dIdx) => {
                                            const dp = ((trainAnim.stridePhase / (Math.PI * 2)) + dIdx * 0.5) % 1;
                                            const dustDx =
                                                trainAnim.phaseKind === 'walk_right'
                                                    ? -8 - dp * 14
                                                    : trainAnim.phaseKind === 'walk_left'
                                                      ? 8 + dp * 14
                                                      : (dIdx === 0 ? -7 : 7);
                                            const dustDy =
                                                trainAnim.phaseKind === 'walk_up'
                                                    ? 6 + dp * 10
                                                    : 4 - dp * 7;
                                            return (
                                                <ellipse
                                                    key={`courtyard-dust-${merc.mercCode}-${dIdx}`}
                                                    cx={dustDx}
                                                    cy={dustDy}
                                                    rx={3 + dp * 3.5}
                                                    ry={1.8 + dp * 2}
                                                    fill="#f1f5f9"
                                                    opacity={(1 - dp) * 0.48}
                                                />
                                            );
                                        })}
                                    </g>
                                )}
                                {trainAnim.isBurst && (
                                    <ellipse
                                        cx="0"
                                        cy="6"
                                        rx={shadowRx + 5 + Math.sin(animSec * 7) * 1.8}
                                        ry={shadowRy + 2.5 + Math.sin(animSec * 7) * 0.7}
                                        fill="none"
                                        stroke={accentRingColor}
                                        strokeWidth="1.8"
                                        opacity="0.7"
                                    />
                                )}
                                {(trainAnim.phaseKind === 'skill' || (trainAnim.phaseKind === 'attack' && trainAnim.attackProgress > 0.28 && trainAnim.attackProgress < 0.7)) && (
                                    <g
                                        pointerEvents="none"
                                        opacity="0.24"
                                        transform={`translate(${trainAnim.dx - trainAnim.facing * 9}, ${trainAnim.dy}) scale(${trainAnim.facing * trainAnim.scaleX}, ${trainAnim.scaleY})`}
                                    >
                                        <image
                                            href={spriteUrl}
                                            x={-spriteWidth / 2}
                                            y={-spriteHeight + spriteOffsetY}
                                            width={spriteWidth}
                                            height={spriteHeight}
                                            preserveAspectRatio="xMidYMax meet"
                                        />
                                    </g>
                                )}
                                <g
                                    transform={`translate(${trainAnim.dx}, ${trainAnim.dy}) scale(${trainAnim.facing * trainAnim.scaleX}, ${trainAnim.scaleY}) rotate(${trainAnim.tiltDeg} 0 -22)`}
                                >
                                    <image
                                        href={spriteUrl}
                                        x={-spriteWidth / 2}
                                        y={-spriteHeight + spriteOffsetY}
                                        width={spriteWidth}
                                        height={spriteHeight}
                                        preserveAspectRatio="xMidYMax meet"
                                    />
                                </g>
                                {trainAnim.phaseKind === 'attack' && trainAnim.attackProgress > 0.25 && trainAnim.attackProgress < 0.75 && (
                                    <path
                                        pointerEvents="none"
                                        d="M14,-56 Q34,-34 18,-14"
                                        fill="none"
                                        stroke={accentRingColor}
                                        strokeWidth="3.2"
                                        strokeLinecap="round"
                                        opacity={Math.sin(((trainAnim.attackProgress - 0.25) / 0.5) * Math.PI)}
                                    />
                                )}
                                {renderMercSkillFx(merc.mercCode, trainAnim, animSec)}

                                {/* 초슬림 단일 1줄 이름표 */}
                                <g transform="translate(0, 14)">
                                    <rect
                                        x="-48"
                                        y="0"
                                        width="96"
                                        height="19"
                                        rx="9.5"
                                        fill="rgba(15, 23, 42, 0.86)"
                                        stroke="rgba(255, 255, 255, 0.35)"
                                        strokeWidth="0.9"
                                    />
                                    <circle
                                        cx="-37"
                                        cy="9.5"
                                        r="3.4"
                                        fill={roleBadge.accentHex}
                                        stroke="#ffffff"
                                        strokeWidth="0.8"
                                    />
                                    <text
                                        x="4"
                                        y="12.5"
                                        textAnchor="middle"
                                        fill="#f8fafc"
                                        fontSize="10"
                                        fontWeight="800"
                                    >
                                        {shortName} Lv.{merc.level}
                                    </text>
                                </g>
                            </g>
                        );
                    })}
                </svg>

                {/* 건물 인터랙티브 핫스팟 1: 좌측 용병 길드홀 */}
                <button
                    type="button"
                    data-camp-node="tent"
                    onClick={onOpenMercModal}
                    className="group absolute left-[2%] top-[12%] w-[31%] h-[58%] z-20 cursor-pointer flex items-end justify-center pb-2 focus:outline-none"
                    title="용병 길드 열기"
                >
                    <span className="px-2.5 sm:px-3 py-1 rounded-full bg-slate-950/85 group-hover:bg-indigo-600 backdrop-blur-xs border border-indigo-300/70 text-white text-[10px] sm:text-xs font-black shadow-lg transition-all group-hover:scale-105 flex items-center gap-1.5 whitespace-nowrap">
                        <span>🛡️ 용병 길드</span>
                        <span className="px-1.5 py-0.2 rounded-full bg-indigo-500/40 text-indigo-100 font-mono text-[9.5px]">
                            {gameState.mercenaries.length}/{gameState.profile.limits.maxMercs}
                        </span>
                        {deadCount > 0 && (
                            <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[9px] font-black">
                                💀{deadCount}
                            </span>
                        )}
                    </span>
                </button>

                {/* 건물 인터랙티브 핫스팟 2: 우측 원경 베라의 탑 */}
                <button
                    type="button"
                    data-camp-node="tower"
                    onClick={onOpenTower}
                    className="group absolute left-[69%] top-[9%] w-[15%] h-[36%] z-20 cursor-pointer flex items-end justify-center pb-1 focus:outline-none"
                    title="베라의 탑 입장"
                >
                    <span className="px-2.5 py-1 rounded-full bg-slate-950/85 group-hover:bg-cyan-600 backdrop-blur-xs border border-cyan-300/70 text-white text-[10px] sm:text-[11px] font-black shadow-lg transition-all group-hover:scale-105 whitespace-nowrap">
                        🏰 베라의 탑 {highestClearedFloor}/200F
                    </span>
                </button>

                {/* 건물 인터랙티브 핫스팟 3: 우측 중경 원정 차원 관문 (+ 완료 시 1클릭 정산) */}
                <div className="absolute left-[79%] top-[34%] w-[19%] h-[42%] z-20 flex flex-col items-center justify-end pb-1 pointer-events-none">
                    {completedCount > 0 && (
                        <button
                            type="button"
                            disabled={isActing}
                            onClick={(e) => {
                                e.stopPropagation();
                                if (completedExp[0]) {
                                    onClaimExpedition(completedExp[0].id);
                                }
                            }}
                            className="pointer-events-auto mb-1.5 px-2.5 py-1 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-[10px] sm:text-[11px] font-black shadow-lg border border-white/80 cursor-pointer whitespace-nowrap disabled:opacity-50 transition-transform hover:scale-105"
                        >
                            🏆 전리품 정산 ({completedCount})
                        </button>
                    )}
                    <button
                        type="button"
                        data-camp-node="portal"
                        onClick={onOpenExpeditionModal}
                        className="group pointer-events-auto w-full flex-1 cursor-pointer flex items-end justify-center focus:outline-none"
                        title="몬스터 토벌 원정 열기"
                    >
                        <span
                            className={`px-2.5 sm:px-3 py-1 rounded-full backdrop-blur-xs border text-[10px] sm:text-xs font-black shadow-lg transition-all group-hover:scale-105 whitespace-nowrap ${
                                runningCount > 0
                                    ? 'bg-violet-950/90 group-hover:bg-violet-700 border-violet-300/80 text-white'
                                    : 'bg-slate-950/85 group-hover:bg-rose-600 border-rose-300/75 text-white'
                            }`}
                        >
                            {nextFinishExp
                                ? `⚔️ 원정 ${runningCount}/${gameState.profile.limits.maxActiveExpeditions} · ${formatCountdownLabel(nextFinishExp.endsAtMs, nowMs)}`
                                : runningCount > 0
                                  ? `🏆 원정 귀환 대기 (${completedCount})`
                                  : '🌀 몬스터 원정'}
                        </span>
                    </button>
                </div>

                {/* 광장 Empty State 안내 (보유 0명 또는 전원 출정/사망) */}
                {gameState.mercenaries.length === 0 ? (
                    <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none p-4">
                        <div className="pointer-events-auto px-5 py-4 rounded-2xl bg-slate-950/85 backdrop-blur-md border border-indigo-400/60 text-center space-y-2 shadow-2xl max-w-xs">
                            <p className="text-xs sm:text-sm font-black text-white">
                                🛡️ 영입된 용병이 없습니다
                            </p>
                            <p className="text-[11px] font-semibold text-slate-300">
                                용병 길드에서 첫 동료를 영입하고 몬스터 토벌에 나서보세요!
                            </p>
                            <button
                                type="button"
                                onClick={onOpenMercModal}
                                className="px-4 py-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-black cursor-pointer"
                            >
                                용병 길드 열기 →
                            </button>
                        </div>
                    </div>
                ) : (
                    idleMercs.length === 0 && (
                        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
                            <span
                                className={`px-3.5 py-1.5 rounded-full backdrop-blur-md border text-[11px] font-black shadow-lg whitespace-nowrap ${
                                    deadCount > 0
                                        ? 'bg-rose-950/90 border-rose-400/70 text-rose-100'
                                        : 'bg-violet-950/90 border-violet-400/70 text-violet-100'
                                }`}
                            >
                                {deadCount > 0
                                    ? `💀 부활이 필요한 용병 ${deadCount}명 · 아래 목록에서 선택`
                                    : '⚔️ 전체 용병단 원정 출정 중'}
                            </span>
                        </div>
                    )
                )}
            </div>

            {/* 하단 전체 보유 용병 미니 초상화 HUD 스트립 */}
            <div className="bg-slate-900/95 border-t border-slate-700/80 px-3 py-2 flex items-center gap-2.5">
                <span className="text-[11px] font-black text-indigo-200 shrink-0 hidden sm:inline">
                    🛡️ 용병단 ({gameState.mercenaries.length}/{gameState.profile.limits.maxMercs})
                </span>

                <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto py-0.5">
                    {gameState.mercenaries.length === 0 ? (
                        <span className="text-[11px] font-bold text-slate-400">
                            영입된 용병이 없습니다.
                        </span>
                    ) : (
                        gameState.mercenaries.map((merc) => {
                            const meta = mercCatalogMap.get(merc.mercCode);
                            const sprite =
                                getMercSpriteMeta(merc.mercCode) ?? getMercSpriteMeta('merc-leo');
                            const roleBadge = getMercRoleBadge(
                                merc.combatRole ?? meta?.combatRole ?? meta?.role ?? merc.mercCode
                            );
                            const isDead = merc.status === 'dead';
                            const isOut = merc.status === 'expedition';
                            return (
                                <button
                                    key={`camp-strip-${merc.mercCode}`}
                                    type="button"
                                    onClick={() => onOpenMercDetail(merc.mercCode)}
                                    className={`px-2 py-1 rounded-xl border flex items-center gap-1.5 shrink-0 cursor-pointer transition-all hover:scale-[1.02] ${
                                        isDead
                                            ? 'bg-rose-950/80 border-rose-500/60 text-rose-100 hover:bg-rose-900/80'
                                            : isOut
                                              ? 'bg-violet-950/75 border-violet-500/50 text-violet-100 hover:bg-violet-900/75'
                                              : 'bg-slate-800/90 border-slate-600/70 text-slate-100 hover:border-indigo-400'
                                    }`}
                                    title={`${meta?.name ?? merc.mercCode} 상세정보`}
                                >
                                    <img
                                        src={
                                            sprite?.spriteUrl ?? '/images/minihome/azit/merc-leo.png'
                                        }
                                        alt={meta?.name ?? merc.mercCode}
                                        className={`w-7 h-7 rounded-lg bg-slate-950/70 p-0.5 object-contain shrink-0 ${
                                            isDead ? 'grayscale opacity-70' : ''
                                        }`}
                                    />
                                    <div className="text-left leading-tight">
                                        <div className="text-[10.5px] font-black flex items-center gap-1">
                                            <span>{meta?.name ?? merc.mercCode}</span>
                                            <span className="text-amber-300 font-mono text-[9.5px]">
                                                ★{merc.starLevel ?? 1}
                                            </span>
                                        </div>
                                        <div className="text-[9.5px] font-bold flex items-center gap-1">
                                            <span className="text-slate-300">
                                                {roleBadge.displayLabel ?? roleBadge.label} Lv.
                                                {merc.level}
                                            </span>
                                            <span
                                                className={
                                                    isDead
                                                        ? 'text-rose-300 font-black'
                                                        : isOut
                                                          ? 'text-violet-300 font-black'
                                                          : 'text-emerald-300 font-black'
                                                }
                                            >
                                                {isDead ? '· 부활' : isOut ? '· 출정' : '· 대기'}
                                            </span>
                                        </div>
                                    </div>
                                </button>
                            );
                        })
                    )}
                </div>

                <button
                    type="button"
                    onClick={onOpenMercModal}
                    className="px-2.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-black shrink-0 cursor-pointer transition-colors"
                >
                    🛡️ 길드
                </button>
            </div>
        </div>
    );
};

interface AzitCampControlPanelProps {
    gameState: AzitFullGameState;
    nowMs: number;
    isActing: boolean;
    onClaimExpedition: (expeditionId: number) => Promise<boolean>;
    onOpenMercModal: () => void;
    onOpenExpeditionModal: () => void;
    onGoToKitchen: () => void;
    onOpenTower?: () => void;
}

export const AzitCampControlPanel: React.FC<AzitCampControlPanelProps> = ({
    gameState,
    nowMs,
    isActing,
    onClaimExpedition,
    onOpenMercModal,
    onOpenExpeditionModal,
    onOpenTower,
}) => {
    const [selectedBattleExpId, setSelectedBattleExpId] = useState<number | null>(null);
    const totalPower = gameState.mercenaries.reduce((sum, m) => sum + m.power, 0);
    const deadCount = gameState.mercenaries.filter((m) => m.status === 'dead').length;
    const totalDishes =
        Object.values(gameState.dishes).reduce((sum, v) => sum + v, 0) +
        Object.values(gameState.specialDishes ?? {}).reduce((sum, v) => sum + v, 0);
    const highestClearedFloor = gameState.tower?.highestClearedFloor ?? 0;

    const calcProgressPct = (exp: AzitExpeditionRecord): number => {
        const total = Math.max(1, exp.endsAtMs - exp.startedAtMs);
        const elapsed = Math.max(0, nowMs - exp.startedAtMs);
        return Math.min(100, Math.max(4, Math.round((elapsed / total) * 100)));
    };

    return (
        <div className="w-full mt-2 rounded-2xl bg-[#f0f4f8] border border-white/85 shadow-[4px_4px_10px_rgba(163,177,198,0.35),-4px_-4px_10px_rgba(255,255,255,0.85)] p-3.5 sm:p-4 space-y-3 shrink-0">
            {/* 상단 요약 1줄 (중복 버튼 제거, 구역 고유 원정 출정 및 탑 입장 액션) */}
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span className="px-2.5 py-0.5 rounded-full bg-rose-600 text-white font-black text-[11px] shadow-sm shrink-0">
                        ⚔️ 용병 토벌 캠프
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#e8edf2] border border-white/80 shadow-[inset_1px_1px_3px_rgba(163,177,198,0.35),inset_-1px_-1px_3px_rgba(255,255,255,0.8)] text-[#1e293b] text-[10px] font-extrabold font-mono">
                        전투력 {totalPower.toLocaleString()} · {gameState.profile.totalExpeditionsWon}승{' '}
                        {gameState.profile.totalExpeditionsLost}패
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-white/90 border border-white text-orange-700 text-[10px] font-black shadow-sm">
                        🍱 도시락 {totalDishes}개
                    </span>
                    {deadCount > 0 && (
                        <button
                            type="button"
                            onClick={onOpenMercModal}
                            className="px-2 py-0.5 rounded-full bg-rose-100 hover:bg-rose-200 border border-rose-300 text-rose-800 text-[10px] font-black cursor-pointer shrink-0"
                        >
                            💀 부활 필요 {deadCount}명
                        </button>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                    {onOpenTower ? (
                        <button
                            type="button"
                            data-testid="azit-tower-open-btn"
                            onClick={onOpenTower}
                            className="px-2.5 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black cursor-pointer transition-all shadow-sm active:scale-95"
                        >
                            🏰 베라의 탑 ({highestClearedFloor}/200F)
                        </button>
                    ) : (
                        <span className="px-2.5 py-1 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-black">
                            🏰 베라의 탑 {highestClearedFloor}/200F
                        </span>
                    )}
                    <button
                        type="button"
                        onClick={onOpenExpeditionModal}
                        className="px-2.5 py-1 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black cursor-pointer transition-all shadow-sm active:scale-95"
                    >
                        ⚔️ 몬스터 원정 출정 ({gameState.activeExpeditions.length}/
                        {gameState.profile.limits.maxActiveExpeditions})
                    </button>
                </div>
            </div>

            {/* 진행 중 / 완료 대기 원정대 카드 */}
            {gameState.activeExpeditions.length === 0 ? (
                <div className="px-3.5 py-2.5 rounded-xl bg-[#e8edf2]/80 border border-white/75 shadow-[inset_2px_2px_5px_rgba(163,177,198,0.3),inset_-2px_-2px_5px_rgba(255,255,255,0.85)] text-xs text-[#64748b] font-bold flex flex-wrap items-center justify-between gap-2">
                    <span>
                        출정 중인 원정대가 없습니다. 도시락을 챙겨 1~8시간 몬스터 토벌을 떠나보세요.
                    </span>
                    <button
                        type="button"
                        onClick={onOpenExpeditionModal}
                        className="px-2.5 py-1 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black cursor-pointer shrink-0 shadow-sm"
                    >
                        출정 편성 →
                    </button>
                </div>
            ) : (
                <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {gameState.activeExpeditions.map((exp) => {
                            const zone = gameState.catalog.zones.find((z) => z.zoneId === exp.zoneId);
                            const recipe = gameState.catalog.recipes.find((r) => r.recipeId === exp.dishRecipeId);
                            const isFinished = exp.endsAtMs <= nowMs;
                            const pct = calcProgressPct(exp);
                            const durationLabel = formatDurationCompact(
                                exp.durationSec ?? zone?.durationSec ?? 3600
                            );
                            const expMonsters = (exp.monsters && exp.monsters.length > 0 ? exp.monsters : zone?.monsters) ?? [];
                            const maxMonsterLv = expMonsters.reduce(
                                (mx, mon) => Math.max(mx, mon.level ?? (zone?.requiredAzitLevel ?? 1)),
                                0
                            );

                            return (
                                <div
                                    key={`active-exp-card-${exp.id}`}
                                    onClick={() => setSelectedBattleExpId(exp.id)}
                                    className={`p-2.5 rounded-xl border flex flex-col gap-2 cursor-pointer transition-all ${
                                        isFinished
                                            ? 'bg-amber-50 border-amber-300/80 shadow-sm'
                                            : 'bg-white/90 border-white shadow-[2px_2px_6px_rgba(163,177,198,0.35),-2px_-2px_6px_rgba(255,255,255,0.9)]'
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="min-w-0">
                                            <div className="text-xs font-black text-[#1e293b] truncate flex items-center gap-1.5">
                                                <span className="truncate">
                                                    {zone?.emoji} {zone?.name || exp.zoneId}
                                                </span>
                                                {maxMonsterLv > 0 && (
                                                    <span className="px-1.5 py-0.2 rounded bg-rose-50 text-rose-700 font-mono text-[9.5px] font-black shrink-0">
                                                        적 Lv.{maxMonsterLv}
                                                    </span>
                                                )}
                                                <span className="px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700 text-[9.5px] font-black shrink-0">
                                                    {exp.groupName || `${exp.partyMercCodes.length}인 편성`}
                                                </span>
                                            </div>
                                            <div className="text-[10px] text-[#64748b] font-bold truncate">
                                                ⏱ {durationLabel} ·{' '}
                                                {exp.dishQuality === 'special' && (
                                                    <span className="px-1 py-0.2 mr-1 rounded bg-amber-200 text-amber-900 font-black">
                                                        ★특제
                                                    </span>
                                                )}
                                                {recipe?.emoji} {recipe?.name} · 예상 승률{' '}
                                                <span className="text-emerald-700 font-black">
                                                    {exp.predictedWinRate}%
                                                </span>
                                            </div>
                                        </div>
                                        {isFinished ? (
                                            <button
                                                type="button"
                                                disabled={isActing}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onClaimExpedition(exp.id);
                                                }}
                                                className="px-2.5 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-black shrink-0 cursor-pointer disabled:opacity-50 shadow-sm"
                                            >
                                                🏆 전리품 정산!
                                            </button>
                                        ) : (
                                            <span className="px-2 py-0.5 rounded-lg bg-[#e8edf2] text-indigo-700 font-mono text-[11px] font-black shrink-0">
                                                {formatCountdownLabel(exp.endsAtMs, nowMs)}
                                            </span>
                                        )}
                                    </div>

                                    <svg viewBox="0 0 100 6" className="w-full h-1.5" aria-hidden="true">
                                        <rect x="0" y="0" width="100" height="6" rx="3" fill="#cbd5e1" />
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

                    {/* R1: 캠프 하단 출정 전장터 실시간 전투 연출 (activeExpeditions > 0일 때만 마운트) */}
                    <AzitBattlefieldCanvas
                        gameState={gameState}
                        nowMs={nowMs}
                        isActing={isActing}
                        selectedExpeditionId={selectedBattleExpId}
                        onSelectExpedition={setSelectedBattleExpId}
                        onClaimExpedition={onClaimExpedition}
                    />
                </div>
            )}

            {/* 최근 원정 전적 요약 */}
            {gameState.recentExpeditions.length > 0 && (
                <div className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="font-black text-[#64748b] mr-1">최근 원정</span>
                    {gameState.recentExpeditions.slice(0, 4).map((rec) => {
                        const zone = gameState.catalog.zones.find((z) => z.zoneId === rec.zoneId);
                        return (
                            <span
                                key={`recent-exp-${rec.id}`}
                                className={`px-2 py-0.5 rounded-full border font-extrabold ${
                                    rec.status === 'won'
                                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                        : 'bg-rose-50 border-rose-200 text-rose-700'
                                }`}
                            >
                                {zone?.emoji} {zone?.name}{' '}
                                {rec.status === 'won' ? `승 (+${rec.rewardPoints}P)` : '패'}
                            </span>
                        );
                    })}
                </div>
            )}
        </div>
    );
};
