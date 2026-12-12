'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { useDrivePlayerContext } from '@/context/DrivePlayerContext';
import { formatDuration } from '@/hooks/useDriveVideoPlayer';

export const GlobalMiniPlayerBar: React.FC = () => {
    const {
        currentTrack,
        playlist,
        currentIndex,
        isPlaying,
        isShuffle,
        currentTime,
        duration,
        effectiveDuration,
        isFullStageMounted,
        isMiniBarDismissed,
        isCurrentTrackAudio,
        togglePlayPause,
        playPrev,
        playNext,
        toggleShuffle,
        handleSeekChange,
        dismissMiniBar,
    } = useDrivePlayerContext();

    const miniTrackRef = useRef<HTMLDivElement | null>(null);
    const isScrubbingRef = useRef<boolean>(false);
    const scrubTimeRef = useRef<number | null>(null);
    const lastPointerSeekAtRef = useRef<number>(0);
    const [scrubTime, setScrubTime] = useState<number | null>(null);

    if (
        !currentTrack ||
        isFullStageMounted ||
        isMiniBarDismissed ||
        (!isPlaying && currentTime <= 0)
    ) {
        return null;
    }

    const activeDuration = effectiveDuration > 0 ? effectiveDuration : duration;
    const displayedTime = scrubTime !== null ? scrubTime : currentTime;
    const progressPercent =
        activeDuration > 0 ? Math.min(100, Math.max(0, (displayedTime / activeDuration) * 100)) : 0;

    const calcMiniTimeFromClientX = (clientX: number): number | null => {
        const track = miniTrackRef.current;
        if (!track || activeDuration <= 0) return null;
        const rect = track.getBoundingClientRect();
        if (rect.width <= 0) return null;
        const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        return ratio * activeDuration;
    };

    const commitMiniSeek = (targetTime: number) => {
        if (!Number.isFinite(targetTime)) return;
        lastPointerSeekAtRef.current = Date.now();
        handleSeekChange(targetTime, { autoPlay: true });
    };

    const handleMiniSeekDown = (e: React.PointerEvent<HTMLDivElement>) => {
        if (activeDuration <= 0) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault();
        try {
            e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
            // ignore
        }
        const t = calcMiniTimeFromClientX(e.clientX);
        if (t === null) return;
        isScrubbingRef.current = true;
        scrubTimeRef.current = t;
        setScrubTime(t);
    };

    const handleMiniSeekMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!isScrubbingRef.current) return;
        const t = calcMiniTimeFromClientX(e.clientX);
        if (t !== null) {
            scrubTimeRef.current = t;
            setScrubTime(t);
        }
    };

    const handleMiniSeekUp = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!isScrubbingRef.current) return;
        try {
            e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
            // ignore
        }
        isScrubbingRef.current = false;
        const computed = calcMiniTimeFromClientX(e.clientX);
        const target = computed !== null ? computed : scrubTimeRef.current;
        scrubTimeRef.current = null;
        setScrubTime(null);
        if (target !== null && Number.isFinite(target)) {
            commitMiniSeek(target);
        }
    };

    const handleMiniLostPointerCapture = () => {
        if (!isScrubbingRef.current) return;
        isScrubbingRef.current = false;
        const target = scrubTimeRef.current;
        scrubTimeRef.current = null;
        setScrubTime(null);
        if (target !== null && Number.isFinite(target)) {
            commitMiniSeek(target);
        }
    };

    const handleMiniSeekClick = (e: React.MouseEvent<HTMLDivElement>) => {
        if (activeDuration <= 0) return;
        if (isScrubbingRef.current || Date.now() - lastPointerSeekAtRef.current <= 250) {
            return;
        }
        const t = calcMiniTimeFromClientX(e.clientX);
        if (t !== null) {
            commitMiniSeek(t);
        }
    };

    return (
        <div
            role="region"
            aria-label="전역 미니 미디어 플레이어"
            className="fixed bottom-[calc(64px+env(safe-area-inset-bottom,0px)+8px)] min-[1025px]:bottom-4 left-0 right-0 z-[55] pointer-events-none"
        >
            <div className="max-w-6xl mx-auto px-3 sm:px-4 w-full">
                <div className="pointer-events-auto bg-slate-900/95 backdrop-blur-md text-white rounded-2xl border border-slate-700/90 shadow-2xl overflow-hidden">
                    {/* 상단 클릭·드래그 정밀 진행 바 */}
                    <div
                        ref={miniTrackRef}
                        role="slider"
                        tabIndex={0}
                        aria-label="미니 플레이어 재생 위치 이동"
                        aria-valuemin={0}
                        aria-valuemax={Math.round(activeDuration)}
                        aria-valuenow={Math.round(displayedTime)}
                        onPointerDown={handleMiniSeekDown}
                        onPointerMove={handleMiniSeekMove}
                        onPointerUp={handleMiniSeekUp}
                        onLostPointerCapture={handleMiniLostPointerCapture}
                        onPointerCancel={() => {
                            isScrubbingRef.current = false;
                            scrubTimeRef.current = null;
                            setScrubTime(null);
                        }}
                        onClick={handleMiniSeekClick}
                        className="relative group h-3.5 bg-slate-800 w-full cursor-pointer touch-none select-none"
                    >
                        <div
                            className="h-full bg-gradient-to-r from-indigo-500 via-violet-500 to-amber-400 transition-[width] duration-75"
                            style={{ width: `${progressPercent}%` }}
                        />
                    </div>

                    <div className="px-3.5 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-3">
                        {/* 좌측: 아이콘 + 곡 제목 + 재생 시간 */}
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                            <button
                                type="button"
                                onClick={togglePlayPause}
                                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-md transition-transform cursor-pointer ${
                                    isPlaying
                                        ? 'bg-gradient-to-br from-amber-500 to-orange-600 text-white'
                                        : 'bg-slate-800 text-slate-300 border border-slate-700'
                                }`}
                                title={isPlaying ? '일시정지' : '재생'}
                            >
                                <i
                                    className={`fas ${
                                        isPlaying
                                            ? isCurrentTrackAudio
                                                ? 'fa-music animate-bounce'
                                                : 'fa-headphones-alt animate-pulse'
                                            : 'fa-play ml-0.5'
                                    } text-sm`}
                                ></i>
                            </button>

                            <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                    <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-[10px] font-black shrink-0">
                                        {currentIndex + 1}/{playlist.length}
                                    </span>
                                    <p className="text-xs sm:text-sm font-extrabold text-white truncate">
                                        {currentTrack.name}
                                    </p>
                                </div>
                                <div className="flex items-center gap-2 text-[11px] text-slate-400 font-semibold mt-0.5">
                                    <span className="font-mono text-amber-300">
                                        {formatDuration(displayedTime)} / {formatDuration(activeDuration)}
                                    </span>
                                    {currentTrack.folderName && (
                                        <span className="hidden sm:inline truncate max-w-[160px]">
                                            • 📁 {currentTrack.folderName}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* 우측: 컨트롤 버튼 그룹 */}
                        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={playPrev}
                                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
                                title="이전 곡"
                            >
                                <i className="fas fa-step-backward text-xs"></i>
                            </button>

                            <button
                                type="button"
                                onClick={togglePlayPause}
                                className="w-9 h-8 sm:w-10 sm:h-9 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center shadow-sm transition-colors cursor-pointer"
                                title={isPlaying ? '일시정지' : '재생'}
                            >
                                <i className={`fas ${isPlaying ? 'fa-pause' : 'fa-play'} text-xs`}></i>
                            </button>

                            <button
                                type="button"
                                onClick={playNext}
                                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
                                title="다음 곡"
                            >
                                <i className="fas fa-step-forward text-xs"></i>
                            </button>

                            <button
                                type="button"
                                onClick={toggleShuffle}
                                className={`hidden sm:flex w-9 h-9 rounded-xl items-center justify-center border transition-colors cursor-pointer ${
                                    isShuffle
                                        ? 'bg-emerald-600 text-white border-emerald-500'
                                        : 'bg-slate-800 hover:bg-slate-700 text-slate-400 border-slate-700'
                                }`}
                                title="랜덤 재생 켜기/끄기"
                            >
                                <i className="fas fa-random text-xs"></i>
                            </button>

                            <Link
                                href="/mypage?section=video"
                                onClick={() => {
                                    if (typeof window !== 'undefined') {
                                        window.dispatchEvent(new CustomEvent('vera:open-video-player'));
                                    }
                                }}
                                className="px-2.5 sm:px-3 h-8 sm:h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-indigo-300 border border-indigo-500/30 text-[11px] font-extrabold flex items-center gap-1 transition-colors"
                                title="전체 플레이어 화면 열기"
                            >
                                <i className="fas fa-expand-alt text-[10px]"></i>
                                <span className="hidden md:inline">플레이어 열기</span>
                            </Link>

                            <button
                                type="button"
                                onClick={dismissMiniBar}
                                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-slate-800/80 hover:bg-rose-600/80 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                                title="재생 정지 및 미니 플레이어 닫기"
                            >
                                <i className="fas fa-times text-xs"></i>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
