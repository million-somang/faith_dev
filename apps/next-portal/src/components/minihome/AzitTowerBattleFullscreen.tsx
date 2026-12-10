'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
    AzitCombatFrame,
    AzitCombatStatusKind,
    AzitCropId,
    AzitFullGameState,
    AzitItemId,
    AzitMaterialId,
    AzitMercCode,
    AzitTowerBattleResponse,
    AzitTowerThemeId,
} from '@/types/azit-game.types';
import {
    ARENA_HEIGHT,
    ARENA_WIDTH,
    COMBAT_TICK_MS,
    MAX_TOWER_FLOOR,
} from '@/types/azit-game.types';
import { interpolateCombatFrame } from '@/utils/azitCombatEngine';
import {
    drawMarsOrbitAura,
    drawOrichalcumChessPiece,
    drawSkillCutinBanners,
    drawSolarHaloGlow,
    drawUnitCastAura,
    drawUnitNameplate,
    drawVfxEvent,
} from '@/utils/azitBattleCanvasRenderer';
import {
    createUnitMotionTracker,
    drawAnimatedMercenarySprite,
    drawAnimatedMonsterSprite,
    getAnimatedUnitOverheadOffsetY,
    resetUnitMotionTracker,
    resolveUnitMotionState,
    type UnitMotionTracker,
} from '@/utils/azitSpriteAnimator';
import {
    createBattleVfxTimeline,
    ingestCombatFramesIntoTimeline,
    pruneBattleVfxTimeline,
    resetBattleVfxTimeline,
    type BattleVfxTimelineState,
} from '@/utils/azitBattleVfxTimeline';
import {
    AZIT_MERC_ANIM_SHEET_SLOTS,
    AZIT_MONSTER_ANIM_SHEET_SLOTS,
    getItemVisualMeta,
    getMercCombatVisual,
    getMercRoleBadge,
    getMercSpriteMeta,
    getMonsterVisual,
    getTowerThemeMeta,
    isGiantBossCode,
    preloadAzitSkillVfxImages,
    preloadOptionalAnimSheets,
    type AzitSkillVfxAssetKey,
    type AzitTowerThemeMeta,
} from '@/data/azitCharacterAssets';

export interface AzitTowerBattleFullscreenProps {
    battleResponse: AzitTowerBattleResponse | null;
    gameState: AzitFullGameState;
    isActing: boolean;
    canUseElixir: boolean;
    onClose: () => void;
    onRetryFloor: (floor: number) => Promise<void>;
    onChallengeNextFloor?: (nextFloor: number) => Promise<void>;
}

interface FloatingPopup {
    id: number;
    x: number;
    y: number;
    text: string;
    color: string;
    isCrit: boolean;
    createdPerfMs: number;
}

const THEME_BADGE_CLASSES: Record<AzitTowerThemeId, string> = {
    'tower-1-forgotten': 'bg-slate-700 text-slate-100 border-slate-500',
    'tower-2-spirit': 'bg-emerald-700 text-emerald-50 border-emerald-500',
    'tower-3-obsidian': 'bg-indigo-700 text-indigo-50 border-indigo-400',
    'tower-4-wyvern': 'bg-orange-700 text-orange-50 border-orange-400',
    'tower-5-abyss': 'bg-rose-700 text-rose-50 border-rose-400',
};

const STATUS_BADGE_META: Record<AzitCombatStatusKind, { label: string; cls: string }> = {
    shield: { label: '보호막', cls: 'bg-sky-500/25 text-sky-200 border-sky-400/50' },
    regen: { label: '재생', cls: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/50' },
    atkUp: { label: '공격↑', cls: 'bg-amber-500/25 text-amber-200 border-amber-400/50' },
    defUp: { label: '방어↑', cls: 'bg-blue-500/25 text-blue-200 border-blue-400/50' },
    defDown: { label: '방어↓', cls: 'bg-rose-500/25 text-rose-200 border-rose-400/50' },
    burn: { label: '화상', cls: 'bg-orange-500/25 text-orange-200 border-orange-400/50' },
    solar_burn: { label: '태양불꽃', cls: 'bg-amber-500/30 text-amber-200 border-amber-400/60' },
    stun: { label: '기절', cls: 'bg-yellow-500/25 text-yellow-200 border-yellow-400/50' },
};

function resolveThemeIdByFloor(floor: number): AzitTowerThemeId {
    if (floor <= 40) return 'tower-1-forgotten';
    if (floor <= 80) return 'tower-2-spirit';
    if (floor <= 120) return 'tower-3-obsidian';
    if (floor <= 160) return 'tower-4-wyvern';
    return 'tower-5-abyss';
}

function drawTowerArenaBackground(
    ctx: CanvasRenderingContext2D,
    theme: AzitTowerThemeMeta,
    timeSec: number,
    floor: number
) {
    // 1. Tower chamber wall gradient
    const wallGrad = ctx.createLinearGradient(0, 0, 0, 128);
    wallGrad.addColorStop(0, theme.skyTop);
    wallGrad.addColorStop(1, theme.skyBottom);
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, ARENA_WIDTH, 128);

    // 2. Gothic stone arches & pillars
    const pillarPositions = [60, 210, 400, 590, 740];
    for (let i = 0; i < pillarPositions.length; i++) {
        const px = pillarPositions[i];
        ctx.fillStyle = theme.pillarColor;
        ctx.globalAlpha = 0.35;
        ctx.fillRect(px - 14, 0, 28, 128);
        ctx.globalAlpha = 0.65;
        ctx.fillRect(px - 18, 108, 36, 16);

        // Wall torch beside pillar
        if (i % 2 === 0 || i === 2) {
            const flicker = Math.sin(timeSec * 11 + i * 2.1) * 1.8;
            ctx.globalAlpha = 0.25;
            ctx.fillStyle = theme.torchColor;
            ctx.beginPath();
            ctx.arc(px, 54, 22 + flicker, 0, Math.PI * 2);
            ctx.fill();

            ctx.globalAlpha = 0.95;
            ctx.fillStyle = '#451a03';
            ctx.fillRect(px - 2.5, 58, 5, 14);
            ctx.fillStyle = theme.torchColor;
            ctx.beginPath();
            ctx.arc(px, 54, 5.5 + flicker * 0.35, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fef9c3';
            ctx.beginPath();
            ctx.arc(px, 55, 2.5, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.globalAlpha = 1;

    // Subtle floor watermark rune on floor center
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.font = '900 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${floor}F`, ARENA_WIDTH / 2, 72);

    // 3. Chamber stone floor
    const floorGrad = ctx.createLinearGradient(0, 120, 0, ARENA_HEIGHT);
    floorGrad.addColorStop(0, theme.floorColor);
    floorGrad.addColorStop(1, '#090d16');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, 120, ARENA_WIDTH, ARENA_HEIGHT - 120);

    // Perspective stone tile grid & battle lanes
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1.1;
    for (const laneY of [162, 222, 284]) {
        ctx.beginPath();
        ctx.moveTo(20, laneY);
        ctx.lineTo(ARENA_WIDTH - 20, laneY);
        ctx.stroke();
    }
    for (let x = 80; x < ARENA_WIDTH; x += 90) {
        ctx.beginPath();
        ctx.moveTo(x, 120);
        ctx.lineTo(x + (x - ARENA_WIDTH / 2) * 0.25, ARENA_HEIGHT);
        ctx.stroke();
    }
    ctx.restore();

    // 4. Ambient particles matching tower theme
    ctx.save();
    for (let i = 0; i < 22; i++) {
        const seed = i * 53.7;
        const rising = theme.particleKind === 'embers' || theme.particleKind === 'sparks';
        const speed = rising ? 28 : 16;
        const rawX = (seed * 17 + timeSec * 12 * (i % 2 === 0 ? 1 : -0.7)) % ARENA_WIDTH;
        const px = rawX < 0 ? rawX + ARENA_WIDTH : rawX;
        const py = rising
            ? ARENA_HEIGHT - ((seed * 13 + timeSec * speed) % ARENA_HEIGHT)
            : (seed * 11 + timeSec * speed) % ARENA_HEIGHT;
        ctx.globalAlpha = 0.32 + Math.sin(timeSec * 3.2 + i) * 0.18;
        ctx.fillStyle =
            theme.particleKind === 'embers' || theme.particleKind === 'sparks'
                ? theme.torchColor
                : theme.particleKind === 'leaves'
                  ? '#6ee7b7'
                  : theme.particleKind === 'void'
                    ? '#fb7185'
                    : '#cbd5e1';
        ctx.beginPath();
        ctx.arc(px, py, theme.particleKind === 'leaves' ? 3 : 2.1, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
}

export const AzitTowerBattleFullscreen: React.FC<AzitTowerBattleFullscreenProps> = ({
    battleResponse,
    gameState,
    isActing,
    canUseElixir,
    onClose,
    onRetryFloor,
    onChallengeNextFloor,
}) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const spriteCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
    const animSheetCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
    const vfxImagesRef = useRef<Map<AzitSkillVfxAssetKey, HTMLImageElement>>(new Map());
    const vfxTimelineRef = useRef<BattleVfxTimelineState>(createBattleVfxTimeline());
    const motionTrackerRef = useRef<UnitMotionTracker>(createUnitMotionTracker());
    const popupsRef = useRef<FloatingPopup[]>([]);
    const popupSeqRef = useRef<number>(1);

    const [speed, setSpeed] = useState<1 | 2>(1);
    const speedRef = useRef<1 | 2>(1);
    const elapsedMsRef = useRef<number>(0);
    const [hudElapsedMs, setHudElapsedMs] = useState<number>(0);
    const [hudFrame, setHudFrame] = useState<AzitCombatFrame | null>(null);
    const [waveBanner, setWaveBanner] = useState<string | null>(null);
    const lastWaveAnnouncedRef = useRef<number>(1);
    const [isPlaybackComplete, setIsPlaybackComplete] = useState<boolean>(false);
    const [isDomFullscreen, setIsDomFullscreen] = useState<boolean>(false);

    useEffect(() => {
        speedRef.current = speed;
    }, [speed]);

    const floorSummary = useMemo(() => {
        if (!battleResponse) return null;
        return (
            gameState.catalog.towerFloorsSummary?.find((f) => f.floor === battleResponse.floor) ?? null
        );
    }, [battleResponse, gameState.catalog.towerFloorsSummary]);

    const themeId: AzitTowerThemeId = useMemo(() => {
        if (floorSummary) return floorSummary.themeId;
        return resolveThemeIdByFloor(battleResponse?.floor ?? 1);
    }, [floorSummary, battleResponse?.floor]);

    const themeMeta = useMemo(() => getTowerThemeMeta(themeId), [themeId]);

    // Lock body scroll while fullscreen overlay is mounted
    useEffect(() => {
        if (!battleResponse) return;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = prevOverflow;
        };
    }, [battleResponse]);

    // Track browser Fullscreen API status safely
    useEffect(() => {
        const handleFsChange = () => {
            setIsDomFullscreen(Boolean(document.fullscreenElement));
        };
        document.addEventListener('fullscreenchange', handleFsChange);
        return () => document.removeEventListener('fullscreenchange', handleFsChange);
    }, []);

    // Escape key closes fullscreen overlay when not acting
    useEffect(() => {
        if (!battleResponse) return;
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !isActing && !document.fullscreenElement) {
                onClose();
            }
        };
        document.addEventListener('keydown', handleKey);
        return () => document.removeEventListener('keydown', handleKey);
    }, [battleResponse, isActing, onClose]);

    // Preload 10 Nano Banana skill VFX sprites & optional anim sheets once
    useEffect(() => {
        vfxImagesRef.current = preloadAzitSkillVfxImages();
        animSheetCacheRef.current = preloadOptionalAnimSheets();
    }, []);

    // Preload ally PNG sprites for units in frames
    useEffect(() => {
        if (!battleResponse) return;
        const firstFrame = battleResponse.frames[0];
        if (!firstFrame) return;
        for (const unit of firstFrame.units) {
            if (unit.side !== 'ally') continue;
            if (spriteCacheRef.current.has(unit.code)) continue;
            const sprite =
                getMercSpriteMeta(unit.code as AzitMercCode) ?? getMercSpriteMeta('merc-leo');
            if (!sprite?.spriteUrl) continue;
            const img = new Image();
            img.src = sprite.spriteUrl;
            spriteCacheRef.current.set(unit.code, img);
        }
    }, [battleResponse]);

    // Reset & drive 60fps Canvas playback when battleResponse changes
    useEffect(() => {
        if (!battleResponse) return;
        popupsRef.current = [];
        resetBattleVfxTimeline(vfxTimelineRef.current);
        resetUnitMotionTracker(motionTrackerRef.current);
        setWaveBanner(null);
        elapsedMsRef.current = 0;

        const frames = battleResponse.frames;
        lastWaveAnnouncedRef.current = frames[0]?.wave ?? 1;
        const lastFrameMs = frames.length > 0 ? frames[frames.length - 1].timeMs : 0;
        const totalMs = Math.max(battleResponse.durationMs, lastFrameMs);

        if (frames.length === 0 || totalMs <= 0) {
            setHudElapsedMs(totalMs);
            setHudFrame(frames[frames.length - 1] ?? null);
            setIsPlaybackComplete(true);
            return;
        }

        setHudElapsedMs(0);
        setHudFrame(frames[0]);
        setIsPlaybackComplete(false);

        let rafId = 0;
        let lastPerf = performance.now();
        let lastHudEmitPerf = 0;
        let completed = false;

        const tickRender = (perfNow: number) => {
            const dt = Math.min(100, Math.max(0, perfNow - lastPerf));
            lastPerf = perfNow;

            if (!completed) {
                elapsedMsRef.current = Math.min(totalMs, elapsedMsRef.current + dt * speedRef.current);
                if (elapsedMsRef.current >= totalMs) {
                    completed = true;
                    setHudElapsedMs(totalMs);
                    setHudFrame(frames[frames.length - 1] ?? null);
                    setIsPlaybackComplete(true);
                }
            }

            const frame = interpolateCombatFrame(frames, elapsedMsRef.current);
            if (!completed && perfNow - lastHudEmitPerf >= 100) {
                lastHudEmitPerf = perfNow;
                setHudElapsedMs(Math.round(elapsedMsRef.current));
                if (frame) {
                    setHudFrame(frame);
                    const fw = frame.wave ?? 1;
                    const ftw = frame.totalWaves ?? 1;
                    if (fw > lastWaveAnnouncedRef.current) {
                        lastWaveAnnouncedRef.current = fw;
                        setWaveBanner(`⚔️ WAVE ${fw}/${ftw} 증원 군단 출현!`);
                    }
                }
            }

            const canvas = canvasRef.current;
            const ctx = canvas?.getContext('2d');
            if (canvas && ctx) {
                const dpr = Math.min(window.devicePixelRatio || 1, 2);
                const targetW = Math.round(ARENA_WIDTH * dpr);
                const targetH = Math.round(ARENA_HEIGHT * dpr);
                if (canvas.width !== targetW || canvas.height !== targetH) {
                    canvas.width = targetW;
                    canvas.height = targetH;
                }

                ctx.save();
                ctx.scale(dpr, dpr);

                const timeSec = perfNow / 1000;
                const timeline = vfxTimelineRef.current;

                const ingestedPopups = ingestCombatFramesIntoTimeline(
                    timeline,
                    frames,
                    elapsedMsRef.current,
                    perfNow,
                    { speed: speedRef.current }
                );
                if (ingestedPopups.length > 0) {
                    for (const pop of ingestedPopups) {
                        popupsRef.current.push({
                            id: popupSeqRef.current++,
                            x: pop.x + (Math.random() - 0.5) * 14,
                            y: pop.y - 46,
                            text: pop.isHeal ? `+${pop.value}` : `-${pop.value}`,
                            color: pop.isHeal
                                ? '#4ade80'
                                : pop.isCrit
                                  ? '#fde047'
                                  : '#f8fafc',
                            isCrit: pop.isCrit,
                            createdPerfMs: perfNow,
                        });
                    }
                    if (popupsRef.current.length > 28) {
                        popupsRef.current = popupsRef.current.slice(-28);
                    }
                }

                const { shakeX, shakeY } = pruneBattleVfxTimeline(timeline, perfNow);

                ctx.save();
                ctx.translate(shakeX, shakeY);
                drawTowerArenaBackground(ctx, themeMeta, timeSec, battleResponse.floor);

                if (frame) {
                    const sortedUnits = [...frame.units].sort((a, b) => a.y - b.y);
                    const vfxProgress =
                        elapsedMsRef.current >= totalMs
                            ? 0.5
                            : Math.max(
                                  0.1,
                                  Math.min(
                                      0.95,
                                      (elapsedMsRef.current % COMBAT_TICK_MS) / COMBAT_TICK_MS
                                  )
                              );

                    for (const unit of sortedUnits) {
                        const activeCast = timeline.unitCasts.get(unit.unitId);
                        const motion = resolveUnitMotionState(
                            motionTrackerRef.current,
                            unit,
                            activeCast,
                            perfNow
                        );
                        if (unit.side === 'ally') {
                            ctx.save();
                            ctx.translate(unit.x, unit.y);
                            if (!unit.alive) {
                                ctx.globalAlpha = 0.35;
                            }

                            if (unit.isSummon || unit.code.startsWith('summon-chess-')) {
                                const bobY = !unit.alive
                                    ? 0
                                    : motion.isMoving
                                      ? Math.abs(Math.sin(motion.stridePhase)) * -4
                                      : Math.sin(timeSec * 3.5 + unit.y * 0.04) * 1.5;
                                ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
                                ctx.beginPath();
                                ctx.ellipse(0, 4, 16, 6, 0, 0, Math.PI * 2);
                                ctx.fill();
                                ctx.translate(0, bobY);
                                drawOrichalcumChessPiece(
                                    ctx,
                                    unit.chessPiece ?? 'pawn',
                                    timeSec,
                                    unit.summonUpgradeStack ?? 0,
                                    unit.facing
                                );
                                drawUnitNameplate(ctx, unit, {
                                    overheadY: -50,
                                    barW: 34,
                                    barH: 4,
                                    showRoleBadge: false,
                                    showLevel: false,
                                    isBoss: false,
                                    activeCast,
                                    perfNow,
                                });
                                ctx.restore();
                                continue;
                            }

                            const mercCode = unit.code as AzitMercCode;
                            const visual =
                                getMercCombatVisual(mercCode) ?? getMercCombatVisual('merc-leo');
                            const spriteMeta =
                                getMercSpriteMeta(mercCode) ?? getMercSpriteMeta('merc-leo');
                            const img = spriteCacheRef.current.get(unit.code);

                            if (unit.alive && activeCast) {
                                drawUnitCastAura(ctx, activeCast, perfNow);
                            }

                            if (unit.alive && mercCode === 'merc-kain') {
                                drawSolarHaloGlow(ctx, timeSec);
                            } else if (unit.alive && mercCode === 'merc-jupiter') {
                                drawMarsOrbitAura(ctx, timeSec, unit.statuses.includes('shield'));
                            }

                            drawAnimatedMercenarySprite(ctx, unit, {
                                img,
                                animSheet: animSheetCacheRef.current.get(unit.code),
                                sheetSlot: AZIT_MERC_ANIM_SHEET_SLOTS[mercCode],
                                spriteMeta,
                                visual,
                                motion,
                                activeCast,
                                perfNow,
                                baseScale: 0.94,
                            });

                            drawUnitNameplate(ctx, unit, {
                                overheadY: getAnimatedUnitOverheadOffsetY(unit),
                                isBoss: false,
                                activeCast,
                                perfNow,
                            });
                            ctx.restore();
                        } else {
                            const monsterVisual = getMonsterVisual(unit.code);
                            const isBoss = unit.isBoss ?? monsterVisual.isBoss;
                            ctx.save();
                            ctx.translate(unit.x, unit.y);
                            if (unit.alive && activeCast) {
                                drawUnitCastAura(ctx, activeCast, perfNow);
                            }
                            drawAnimatedMonsterSprite(ctx, unit, monsterVisual, {
                                animSheet: animSheetCacheRef.current.get(unit.code),
                                sheetSlot: AZIT_MONSTER_ANIM_SHEET_SLOTS[unit.code],
                                motion,
                                activeCast,
                                perfNow,
                                vfxProgress,
                            });
                            if (!unit.alive) {
                                ctx.globalAlpha = 0.45;
                            }
                            drawUnitNameplate(ctx, unit, {
                                overheadY: getAnimatedUnitOverheadOffsetY(unit, monsterVisual),
                                isBoss,
                                activeCast,
                                perfNow,
                            });
                            ctx.restore();
                        }
                    }

                    for (const entry of timeline.vfxEntries) {
                        const entryProgress = Math.max(
                            0,
                            Math.min(1, (perfNow - entry.startedPerfMs) / entry.durationMs)
                        );
                        drawVfxEvent(ctx, entry.fx, entryProgress, {
                            vfxImages: vfxImagesRef.current,
                            isSkill: entry.isSkill,
                            suppressSkillLabel: true,
                        });
                    }

                    popupsRef.current = popupsRef.current.filter(
                        (p) => perfNow - p.createdPerfMs < 750
                    );
                    for (const pop of popupsRef.current) {
                        const age = (perfNow - pop.createdPerfMs) / 750;
                        ctx.save();
                        ctx.globalAlpha = Math.max(0, 1 - age);
                        ctx.font = pop.isCrit ? '900 13px sans-serif' : '800 11px sans-serif';
                        ctx.textAlign = 'center';
                        ctx.strokeStyle = '#0f172a';
                        ctx.lineWidth = 2.6;
                        const py = pop.y - age * 22;
                        ctx.strokeText(pop.text, pop.x, py);
                        ctx.fillStyle = pop.color;
                        ctx.fillText(pop.text, pop.x, py);
                        ctx.restore();
                    }
                }

                ctx.restore();

                // 상단 스킬 컷인 배너는 카메라 흔들림 바깥에서 선명하게 렌더링
                drawSkillCutinBanners(ctx, timeline.skillBanners, perfNow, spriteCacheRef.current);

                ctx.restore();
            }

            rafId = requestAnimationFrame(tickRender);
        };

        rafId = requestAnimationFrame(tickRender);
        return () => cancelAnimationFrame(rafId);
    }, [battleResponse, themeMeta]);

    useEffect(() => {
        if (!waveBanner) return;
        const timer = window.setTimeout(() => setWaveBanner(null), 2200);
        return () => window.clearTimeout(timer);
    }, [waveBanner]);

    const handleSkipToResult = () => {
        if (!battleResponse) return;
        const frames = battleResponse.frames;
        const lastFrameMs = frames.length > 0 ? frames[frames.length - 1].timeMs : 0;
        const totalMs = Math.max(battleResponse.durationMs, lastFrameMs);
        elapsedMsRef.current = totalMs;
        resetBattleVfxTimeline(vfxTimelineRef.current);
        resetUnitMotionTracker(motionTrackerRef.current);
        popupsRef.current = [];
        setHudElapsedMs(totalMs);
        setHudFrame(frames[frames.length - 1] ?? null);
        setIsPlaybackComplete(true);
    };

    const handleToggleDomFullscreen = async () => {
        try {
            if (!document.fullscreenElement) {
                await containerRef.current?.requestFullscreen();
            } else {
                await document.exitFullscreen();
            }
        } catch {
            // Optional browser Fullscreen API — fixed inset-0 z-[70] remains active
        }
    };

    if (!battleResponse) return null;

    const lastFrameMs =
        battleResponse.frames.length > 0
            ? battleResponse.frames[battleResponse.frames.length - 1].timeMs
            : 0;
    const totalDurationMs = Math.max(battleResponse.durationMs, lastFrameMs);
    const activeFrame = hudFrame ?? battleResponse.frames[0] ?? null;
    const activeUnits = activeFrame?.units ?? [];
    const allAllyUnits = activeUnits.filter((u) => u.side === 'ally');
    const allyUnits = allAllyUnits.filter(
        (u) => !u.isSummon && !u.code.startsWith('summon-chess-')
    );
    const activeChessSummonCount = allAllyUnits.filter(
        (u) => (u.isSummon || u.code.startsWith('summon-chess-')) && u.alive
    ).length;
    const enemyUnits = activeUnits.filter((u) => u.side === 'enemy');
    const giantBossUnit =
        enemyUnits.find(
            (u) =>
                isGiantBossCode(u.code) ||
                (floorSummary?.floorType === 'major_boss' && Boolean(u.isBoss))
        ) ?? null;
    const giantBossHpPct = giantBossUnit
        ? Math.max(0, Math.min(100, (giantBossUnit.hp / Math.max(1, giantBossUnit.maxHp)) * 100))
        : 0;
    const currentWave = activeFrame?.wave ?? 1;
    const totalWaves = activeFrame?.totalWaves ?? 1;
    const totalEnemies = activeFrame?.totalEnemies ?? enemyUnits.length;
    const remainingEnemies =
        activeFrame?.remainingEnemies ?? enemyUnits.filter((u) => u.alive).length;
    const leadEnemyLevel = enemyUnits.reduce(
        (mx, u) => Math.max(mx, typeof u.level === 'number' && u.level > 0 ? u.level : 1),
        0
    );

    const materialEntries = Object.entries(battleResponse.rewards.materials) as Array<
        [AzitMaterialId, number]
    >;
    const cropEntries = Object.entries(battleResponse.rewards.crops) as Array<[AzitCropId, number]>;
    const itemEntries = Object.entries(battleResponse.rewards.items) as Array<[AzitItemId, number]>;

    return (
        <div
            ref={containerRef}
            data-tower-fullscreen="true"
            data-testid="azit-tower-fullscreen"
            role="dialog"
            aria-modal="true"
            aria-label={`베라의 탑 ${battleResponse.floor}층 실시간 자동 전투`}
            className="fixed inset-0 z-[70] bg-slate-950 text-white flex flex-col overflow-hidden min-w-0"
        >
            {/* Top HUD */}
            <div className="px-3 sm:px-5 py-2.5 bg-slate-900/95 border-b border-slate-800 flex flex-wrap items-center gap-2 shrink-0 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
                    <span
                        className={`px-2 py-0.5 rounded-lg border text-[10px] font-black shrink-0 ${
                            THEME_BADGE_CLASSES[themeId]
                        }`}
                    >
                        {themeMeta.name}
                    </span>
                    <h2 className="text-xs sm:text-sm font-black text-white truncate">
                        🏰 {battleResponse.floor}층 {floorSummary?.name ?? '수호전'}
                    </h2>
                    {leadEnemyLevel > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-rose-500/40 text-amber-300 font-mono text-[10px] font-black shrink-0">
                            적 Lv.{leadEnemyLevel}
                        </span>
                    )}
                    {floorSummary?.isBoss && (
                        <span
                            className={`px-2 py-0.5 rounded text-white text-[10px] font-black shrink-0 ${
                                floorSummary.floorType === 'major_boss'
                                    ? 'bg-gradient-to-r from-rose-600 to-amber-500 border border-amber-300/60 shadow-sm'
                                    : 'bg-rose-600'
                            }`}
                        >
                            {floorSummary.floorType === 'major_boss'
                                ? '👑 10F 거대 보스 레이드'
                                : '⚔️ 보스'}
                        </span>
                    )}
                    <span className="px-2 py-0.5 rounded-md bg-amber-950/90 border border-amber-500/40 text-amber-200 font-mono text-[10px] font-black shrink-0">
                        WAVE {currentWave}/{totalWaves} · 남은 적 {remainingEnemies}/{totalEnemies}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-800 text-emerald-300 font-mono text-[10px] font-black shrink-0">
                        {(hudElapsedMs / 1000).toFixed(1)}s / {(totalDurationMs / 1000).toFixed(1)}s
                    </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                        type="button"
                        data-testid="azit-tower-speed-btn"
                        onClick={() => setSpeed((prev) => (prev === 1 ? 2 : 1))}
                        className={`px-2.5 py-1 rounded-xl text-[11px] font-black border cursor-pointer transition-all ${
                            speed === 2
                                ? 'bg-amber-400 text-slate-950 border-amber-300'
                                : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                        }`}
                    >
                        {speed === 1 ? '⚡ 1x → 2x' : '⚡ 2x → 1x'}
                    </button>

                    <button
                        type="button"
                        onClick={() => void handleToggleDomFullscreen()}
                        className="hidden sm:inline-flex px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-black cursor-pointer"
                    >
                        {isDomFullscreen ? '⛶ 창모드' : '⛶ 전체화면'}
                    </button>

                    {!isPlaybackComplete && (
                        <button
                            type="button"
                            data-testid="azit-tower-skip-btn"
                            onClick={handleSkipToResult}
                            className="px-2.5 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-black cursor-pointer"
                        >
                            ⏭ 결과 보기
                        </button>
                    )}

                    <button
                        type="button"
                        data-testid="azit-tower-close-btn"
                        disabled={isActing}
                        onClick={onClose}
                        aria-label="전투 종료"
                        className="px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-rose-600 text-slate-200 hover:text-white border border-slate-700 text-[11px] font-black cursor-pointer disabled:opacity-50"
                    >
                        × 나가기
                    </button>
                </div>
            </div>

            {/* Center Battlefield Canvas */}
            <div className="flex-1 min-h-0 flex flex-col items-center justify-center p-2 sm:p-4 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 overflow-hidden relative">
                {giantBossUnit && !isPlaybackComplete && (
                    <div
                        data-testid="azit-giant-boss-hud"
                        className="pointer-events-none w-full max-w-2xl mb-2 px-3.5 py-2 rounded-2xl bg-slate-900/90 backdrop-blur-md border border-rose-500/60 shadow-lg shrink-0"
                    >
                        <div className="flex items-center justify-between gap-2 text-xs mb-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                                <span className="px-1.5 py-0.5 rounded bg-gradient-to-r from-rose-600 to-amber-500 text-white text-[9.5px] font-black tracking-wide shrink-0">
                                    👑 GIANT BOSS RAID
                                </span>
                                <span className="font-black text-white truncate">
                                    {giantBossUnit.emoji} {giantBossUnit.name}
                                </span>
                                <span className="font-mono text-[10px] font-black text-amber-300 shrink-0">
                                    Lv.{giantBossUnit.level}
                                </span>
                            </div>
                            <div className="font-mono text-[11px] font-black shrink-0">
                                {!giantBossUnit.alive ? (
                                    <span className="text-emerald-300">격파!</span>
                                ) : (
                                    <span className="text-rose-200">
                                        {Math.max(0, Math.round(giantBossUnit.hp)).toLocaleString()} /{' '}
                                        {Math.round(giantBossUnit.maxHp).toLocaleString()} (
                                        {giantBossHpPct.toFixed(1)}%)
                                        {giantBossUnit.shield > 0 &&
                                            ` · 🛡️${Math.round(giantBossUnit.shield).toLocaleString()}`}
                                    </span>
                                )}
                            </div>
                        </div>
                        <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden border border-slate-700/80">
                            <div
                                className="h-full rounded-full bg-gradient-to-r from-rose-600 via-red-500 to-amber-400 transition-all duration-150"
                                style={{ width: `${giantBossHpPct}%` }}
                            />
                        </div>
                    </div>
                )}

                {battleResponse.frames.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-slate-900 border border-slate-700 text-center space-y-2 max-w-md">
                        <div className="text-sm font-black text-slate-200">
                            전투 리플레이 프레임이 없습니다.
                        </div>
                        <p className="text-xs text-slate-400">
                            서버 전투 결과 및 전투 로그를 확인하세요.
                        </p>
                    </div>
                ) : (
                    <canvas
                        ref={canvasRef}
                        data-testid="azit-tower-canvas"
                        width={ARENA_WIDTH}
                        height={ARENA_HEIGHT}
                        className="w-full max-w-5xl max-h-full aspect-[800/360] rounded-2xl border border-slate-700/90 bg-slate-950 shadow-2xl block"
                    />
                )}

                {waveBanner && !isPlaybackComplete && (
                    <div className="pointer-events-none absolute top-5 left-1/2 -translate-x-1/2 z-10 px-4 py-1.5 rounded-full bg-amber-500/95 border border-amber-200 text-slate-950 text-xs sm:text-sm font-black shadow-xl animate-bounce">
                        {waveBanner}
                    </div>
                )}

                {/* Post-Battle Result Overlay */}
                {isPlaybackComplete && (
                    <div
                        data-tower-result={battleResponse.won ? 'won' : 'lost'}
                        data-testid="azit-tower-result"
                        className="absolute inset-0 z-10 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
                    >
                        <div className="w-full max-w-lg my-auto rounded-3xl bg-slate-900 border-2 border-slate-700 shadow-2xl p-4 sm:p-6 space-y-4 text-white min-w-0">
                            {battleResponse.won ? (
                                <>
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-[11px] font-black mb-1.5">
                                                {battleResponse.isFirstClear
                                                    ? '🌟 최초 클리어 보상!'
                                                    : '🔄 반복 정복 보상'}
                                            </div>
                                            <h3 className="text-lg sm:text-xl font-black text-white">
                                                🏆 {battleResponse.floor}층 공략 성공!
                                            </h3>
                                        </div>
                                        <span className="px-2.5 py-1 rounded-xl bg-indigo-600/80 text-xs font-mono font-black shrink-0">
                                            {battleResponse.floor} / {MAX_TOWER_FLOOR}F
                                        </span>
                                    </div>

                                    {/* Itemized R5 Rewards */}
                                    <div className="p-3.5 rounded-2xl bg-slate-800/90 border border-slate-700 space-y-2.5">
                                        <div className="text-xs font-black text-slate-300">
                                            🎁 획득 보상 내역
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                                            <div className="p-2 rounded-xl bg-slate-900/90 border border-amber-500/30">
                                                <div className="text-[10px] text-slate-400 font-bold">
                                                    아지트 골드
                                                </div>
                                                <div className="text-sm font-black font-mono text-amber-300">
                                                    +{battleResponse.rewards.veraPoints.toLocaleString()} AG
                                                </div>
                                            </div>
                                            <div className="p-2 rounded-xl bg-slate-900/90 border border-indigo-500/30">
                                                <div className="text-[10px] text-slate-400 font-bold">
                                                    용병 전투 EXP
                                                </div>
                                                <div className="text-sm font-black font-mono text-indigo-300">
                                                    +{battleResponse.rewards.mercXp.toLocaleString()}
                                                </div>
                                            </div>
                                            <div className="p-2 rounded-xl bg-slate-900/90 border border-emerald-500/30">
                                                <div className="text-[10px] text-slate-400 font-bold">
                                                    아지트 EXP
                                                </div>
                                                <div className="text-sm font-black font-mono text-emerald-300">
                                                    +{battleResponse.rewards.azitXp.toLocaleString()}
                                                </div>
                                            </div>
                                        </div>

                                        {(materialEntries.length > 0 ||
                                            cropEntries.length > 0 ||
                                            itemEntries.length > 0) && (
                                            <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-700/80">
                                                {materialEntries.map(([matId, qty]) => {
                                                    const mat = gameState.catalog.materials.find(
                                                        (m) => m.materialId === matId
                                                    );
                                                    return (
                                                        <span
                                                            key={matId}
                                                            className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] font-bold text-slate-200"
                                                        >
                                                            {mat?.emoji ?? '🪨'} {mat?.name ?? matId} x{qty}
                                                        </span>
                                                    );
                                                })}
                                                {cropEntries.map(([cropId, qty]) => {
                                                    const crop = gameState.catalog.crops.find(
                                                        (c) => c.cropId === cropId
                                                    );
                                                    return (
                                                        <span
                                                            key={cropId}
                                                            className="px-2 py-0.5 rounded-lg bg-emerald-950/80 border border-emerald-700/60 text-[11px] font-bold text-emerald-200"
                                                        >
                                                            {crop?.emoji ?? '🌿'} {crop?.name ?? cropId} x{qty}
                                                        </span>
                                                    );
                                                })}
                                                {itemEntries.map(([itemId, qty]) => {
                                                    const itemCat = gameState.catalog.items?.find(
                                                        (it) => it.itemId === itemId
                                                    );
                                                    const vis = getItemVisualMeta(itemId);
                                                    return (
                                                        <span
                                                            key={itemId}
                                                            className="px-2 py-0.5 rounded-lg bg-indigo-950/90 border border-indigo-600/70 text-[11px] font-black text-indigo-200"
                                                        >
                                                            {vis.emoji} {itemCat?.name ?? itemId} x{qty}
                                                        </span>
                                                    );
                                                })}
                                            </div>
                                        )}

                                        <div className="text-[10px] font-semibold text-slate-400">
                                            💡 출전 용병에게 전투 경험치가 지급되어 조건 달성 시 자동으로 레벨업합니다.
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center justify-end gap-2">
                                        <button
                                            type="button"
                                            onClick={onClose}
                                            disabled={isActing}
                                            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-black cursor-pointer disabled:opacity-50"
                                        >
                                            탑 로비로
                                        </button>
                                        {battleResponse.floor < MAX_TOWER_FLOOR && onChallengeNextFloor && (
                                            <button
                                                type="button"
                                                data-testid="azit-tower-next-floor-btn"
                                                disabled={isActing}
                                                onClick={() =>
                                                    void onChallengeNextFloor(battleResponse.floor + 1)
                                                }
                                                className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-400 hover:to-violet-500 text-white text-xs font-black cursor-pointer shadow-lg disabled:opacity-50"
                                            >
                                                {isActing
                                                    ? '전투 준비 중...'
                                                    : `⚔️ 다음 층 도전 (${battleResponse.floor + 1}F)`}
                                            </button>
                                        )}
                                    </div>
                                </>
                            ) : (
                                <>
                                    <div className="space-y-1">
                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/50 text-rose-200 text-[11px] font-black">
                                            전투 패배
                                        </span>
                                        <h3 className="text-lg sm:text-xl font-black text-white">
                                            💔 {battleResponse.floor}층 공략 실패...
                                        </h3>
                                    </div>

                                    <div className="p-3.5 rounded-2xl bg-emerald-950/60 border border-emerald-500/60 text-emerald-100 space-y-1">
                                        <div className="text-xs font-black">
                                            🛡️ 패배 — 용병 상태 100% 회복 (사망 패널티 및 부활 아이템 소모 없음)
                                        </div>
                                        <p className="text-[11px] text-emerald-200/90 font-semibold">
                                            베라의 탑 수호 결계 덕분에 부활 아이템 소모나 전투불능 상태 없이 즉시 재도전하거나 파티를 재편성할 수 있습니다.
                                        </p>
                                        {!canUseElixir && (
                                            <p className="text-[10px] text-amber-300 font-bold">
                                                ℹ️ 보유한 투지의 비약이 없어 재도전 시 비약 버프 없이 진행됩니다.
                                            </p>
                                        )}
                                    </div>

                                    <div className="flex flex-wrap items-center justify-end gap-2">
                                        <button
                                            type="button"
                                            onClick={onClose}
                                            disabled={isActing}
                                            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-black cursor-pointer disabled:opacity-50"
                                        >
                                            편성 변경
                                        </button>
                                        <button
                                            type="button"
                                            data-testid="azit-tower-retry-btn"
                                            disabled={isActing}
                                            onClick={() => void onRetryFloor(battleResponse.floor)}
                                            className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white text-xs font-black cursor-pointer shadow-lg disabled:opacity-50"
                                        >
                                            {isActing ? '전장 재진입 중...' : '🔄 즉시 다시 도전'}
                                        </button>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Bottom HUD: Live Unit Cards + Battle Log */}
            <div className="px-3 sm:px-5 py-2.5 bg-slate-900/95 border-t border-slate-800 grid grid-cols-1 lg:grid-cols-12 gap-2.5 shrink-0 min-w-0">
                {/* Ally & Enemy Unit Strips */}
                <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0">
                    {/* Allies */}
                    <div className="space-y-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                            <div className="text-[10px] font-black text-indigo-300">🛡️ 아군 용병</div>
                            {activeChessSummonCount > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-cyan-950/90 border border-cyan-500/40 text-cyan-200 text-[9px] font-black">
                                    ♟️ 오리하르콘 체스 ×{activeChessSummonCount}
                                </span>
                            )}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                            {allyUnits.map((u) => {
                                const roleMeta = getMercRoleBadge(u.combatRole ?? u.code);
                                const hpPct = Math.max(
                                    0,
                                    Math.min(100, Math.round((u.hp / Math.max(1, u.maxHp)) * 100))
                                );
                                const shieldPct = Math.max(
                                    0,
                                    Math.min(
                                        100,
                                        Math.round((u.shield / Math.max(1, u.maxHp * 0.5)) * 100)
                                    )
                                );
                                return (
                                    <div
                                        key={u.unitId}
                                        className={`p-1.5 rounded-xl border text-[10px] min-w-0 ${
                                            u.alive
                                                ? 'bg-slate-800/90 border-slate-700'
                                                : 'bg-slate-950/80 border-rose-900/70 opacity-60'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-1 min-w-0">
                                            <span className="font-black text-slate-100 truncate">
                                                {u.emoji} {u.name}
                                            </span>
                                            <div className="flex items-center gap-1 shrink-0">
                                                <span className="px-1 rounded bg-slate-900 text-indigo-200 font-mono text-[9px] font-black">
                                                    Lv.{u.level || 1}
                                                </span>
                                                <span
                                                    className={`px-1 rounded text-[8.5px] font-black ${roleMeta.bgClass} ${roleMeta.textClass}`}
                                                >
                                                    {roleMeta.displayLabel ?? roleMeta.label}
                                                </span>
                                                {!u.alive && (
                                                    <span className="text-[9px] font-black text-rose-400">
                                                        KO
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        <svg
                                            viewBox="0 0 100 6"
                                            className="w-full h-1.5 rounded-full overflow-hidden mt-1"
                                            aria-label={`${u.name} HP ${hpPct}%`}
                                        >
                                            <rect x="0" y="0" width="100" height="6" fill="#0f172a" />
                                            <rect
                                                x="0"
                                                y="0"
                                                width={hpPct}
                                                height="6"
                                                fill="#22c55e"
                                            />
                                        </svg>
                                        {u.shield > 0 && (
                                            <svg
                                                viewBox="0 0 100 4"
                                                className="w-full h-1 rounded-full overflow-hidden mt-0.5"
                                                aria-label={`${u.name} 보호막`}
                                            >
                                                <rect x="0" y="0" width="100" height="4" fill="#0f172a" />
                                                <rect
                                                    x="0"
                                                    y="0"
                                                    width={shieldPct}
                                                    height="4"
                                                    fill="#38bdf8"
                                                />
                                            </svg>
                                        )}
                                        <div className="flex flex-wrap items-center gap-1 mt-1 min-w-0">
                                            {u.activeSkillName && (
                                                <span className="px-1 rounded bg-indigo-600 text-white text-[9px] font-black truncate max-w-full">
                                                    {u.activeSkillName}
                                                </span>
                                            )}
                                            {u.statuses.slice(0, 2).map((st) => {
                                                const meta = STATUS_BADGE_META[st];
                                                return (
                                                    <span
                                                        key={st}
                                                        className={`px-1 rounded border text-[8.5px] font-bold ${
                                                            meta?.cls ??
                                                            'bg-slate-700/50 text-slate-200 border-slate-500/50'
                                                        }`}
                                                    >
                                                        {meta?.label ?? String(st)}
                                                    </span>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Enemies */}
                    <div className="space-y-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 text-[10px] font-black text-rose-300">
                            <span>👾 탑 수호 몬스터 (WAVE {currentWave}/{totalWaves})</span>
                            <span className="font-mono text-amber-300">남은 적 {remainingEnemies}/{totalEnemies}</span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-28 overflow-y-auto pr-0.5">
                            {enemyUnits.map((u) => {
                                const hpPct = Math.max(
                                    0,
                                    Math.min(100, Math.round((u.hp / Math.max(1, u.maxHp)) * 100))
                                );
                                return (
                                    <div
                                        key={u.unitId}
                                        className={`p-1.5 rounded-xl border text-[10px] min-w-0 ${
                                            u.alive
                                                ? 'bg-slate-800/90 border-slate-700'
                                                : 'bg-slate-950/80 border-slate-800 opacity-50'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-1 min-w-0">
                                            <span className="font-black text-rose-100 truncate">
                                                {u.isBoss ? '👑 ' : ''}{u.emoji} {u.name}
                                            </span>
                                            <div className="flex items-center gap-1 shrink-0">
                                                <span className="px-1 rounded bg-slate-900 text-amber-300 font-mono text-[9px] font-black">
                                                    Lv.{u.level || 1}
                                                </span>
                                                {!u.alive && (
                                                    <span className="text-[9px] font-black text-slate-400">
                                                        처치
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        <svg
                                            viewBox="0 0 100 6"
                                            className="w-full h-1.5 rounded-full overflow-hidden mt-1"
                                            aria-label={`${u.name} HP ${hpPct}%`}
                                        >
                                            <rect x="0" y="0" width="100" height="6" fill="#0f172a" />
                                            <rect
                                                x="0"
                                                y="0"
                                                width={hpPct}
                                                height="6"
                                                fill="#ef4444"
                                            />
                                        </svg>
                                        {(u.activeSkillName || u.statuses.length > 0) && (
                                            <div className="flex flex-wrap items-center gap-1 mt-1 min-w-0">
                                                {u.activeSkillName && (
                                                    <span className="px-1 rounded bg-rose-600 text-white text-[9px] font-black truncate max-w-full">
                                                        {u.activeSkillName}
                                                    </span>
                                                )}
                                                {u.statuses.slice(0, 2).map((st) => {
                                                    const meta = STATUS_BADGE_META[st];
                                                    return (
                                                        <span
                                                            key={st}
                                                            className={`px-1 rounded border text-[8.5px] font-bold ${
                                                                meta?.cls ??
                                                                'bg-slate-700/50 text-slate-200 border-slate-500/50'
                                                            }`}
                                                        >
                                                            {meta?.label ?? String(st)}
                                                        </span>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Live Battle Log */}
                <div className="lg:col-span-4 rounded-xl bg-slate-950/90 border border-slate-800 p-2 max-h-24 overflow-y-auto space-y-0.5 text-[10px] text-slate-300 font-medium min-w-0">
                    <div className="text-[9.5px] font-black text-indigo-300 pb-0.5 border-b border-slate-800/90">
                        📜 전투 로그 · 쿨타임 스킬
                    </div>
                    {battleResponse.battleLog.length === 0 ? (
                        <div className="text-slate-500 font-bold">전투 기록이 없습니다.</div>
                    ) : (
                        battleResponse.battleLog.map((line, idx) => (
                            <div key={`tower-log-${idx}`} className="leading-snug break-words">
                                {line}
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
};
