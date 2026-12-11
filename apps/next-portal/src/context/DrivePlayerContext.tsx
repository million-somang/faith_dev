'use client';

import React, { createContext, useCallback, useContext, useLayoutEffect, useRef } from 'react';
import { useDriveVideoPlayer } from '@/hooks/useDriveVideoPlayer';

export type DrivePlayerContextValue = ReturnType<typeof useDriveVideoPlayer>;

const DrivePlayerContext = createContext<DrivePlayerContextValue | null>(null);

export const DrivePlayerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const player = useDriveVideoPlayer();
    const globalAudioRef = useRef<HTMLAudioElement | null>(null);

    const {
        videoRef,
        currentTrack,
        isPlaying,
        isAudioOnlyMode,
        isCurrentTrackAudio,
        isFullStageMounted,
        setIsBuffering,
        handleLoadedMetadata,
        handleDurationChange,
        handleMediaSeeking,
        handleMediaSeeked,
        handleMediaProgress,
        handleTimeUpdate,
        handleMediaPlay,
        handleMediaPlaying,
        handleMediaCanPlay,
        handleMediaStalled,
        handleMediaPause,
        handleMediaError,
        handleVideoEnded,
    } = player;

    // 음악 파일이거나, '화면 끄고 듣기' 모드이거나, 마이페이지 비디오 탭이 아닌 다른 페이지(베라 홈/뉴스/게임 등)로 이동한 경우
    // 전역 Provider 내부의 단일 <audio> 엔진이 언마운트 없이 계속 스트리밍을 유지합니다.
    const shouldRenderGlobalAudio =
        Boolean(currentTrack) &&
        (isAudioOnlyMode || isCurrentTrackAudio || !isFullStageMounted);

    const attachGlobalAudioRef = useCallback(
        (el: HTMLAudioElement | null) => {
            globalAudioRef.current = el;
            if (shouldRenderGlobalAudio) {
                (videoRef as React.MutableRefObject<HTMLMediaElement | null>).current = el;
            }
        },
        [shouldRenderGlobalAudio, videoRef]
    );

    useLayoutEffect(() => {
        const audio = globalAudioRef.current;
        if (!audio) return;

        if (shouldRenderGlobalAudio) {
            (videoRef as React.MutableRefObject<HTMLMediaElement | null>).current = audio;
            return;
        }

        // 비디오 모드로 전환될 때 기존 <audio> 요소에서 src만 제거하면 HTML5 스펙상 기존 스트림이 계속 재생되므로
        // 명시적으로 pause() 및 src 제거 + load()로 백그라운드 좀비 재생을 즉시 종료합니다.
        if (!audio.paused) {
            audio.pause();
        }
        if (audio.hasAttribute('src')) {
            audio.removeAttribute('src');
            try {
                audio.load();
            } catch {
                // ignore load abort exceptions
            }
        }
    }, [shouldRenderGlobalAudio, videoRef]);

    return (
        <DrivePlayerContext.Provider value={player}>
            {children}
            {Boolean(currentTrack) && currentTrack && (
                <audio
                    ref={attachGlobalAudioRef}
                    src={shouldRenderGlobalAudio ? currentTrack.streamUrl : undefined}
                    playsInline
                    preload={shouldRenderGlobalAudio ? (isPlaying ? 'auto' : 'metadata') : 'none'}
                    className="fixed -bottom-20 left-0 w-px h-px opacity-0 pointer-events-none"
                    onPlay={shouldRenderGlobalAudio ? handleMediaPlay : undefined}
                    onPause={shouldRenderGlobalAudio ? handleMediaPause : undefined}
                    onWaiting={shouldRenderGlobalAudio ? () => setIsBuffering(true) : undefined}
                    onPlaying={shouldRenderGlobalAudio ? handleMediaPlaying : undefined}
                    onCanPlay={shouldRenderGlobalAudio ? handleMediaCanPlay : undefined}
                    onCanPlayThrough={shouldRenderGlobalAudio ? handleMediaCanPlay : undefined}
                    onLoadedData={shouldRenderGlobalAudio ? handleMediaCanPlay : undefined}
                    onLoadedMetadata={shouldRenderGlobalAudio ? handleLoadedMetadata : undefined}
                    onDurationChange={shouldRenderGlobalAudio ? handleDurationChange : undefined}
                    onSeeking={shouldRenderGlobalAudio ? handleMediaSeeking : undefined}
                    onSeeked={shouldRenderGlobalAudio ? handleMediaSeeked : undefined}
                    onProgress={shouldRenderGlobalAudio ? handleMediaProgress : undefined}
                    onTimeUpdate={shouldRenderGlobalAudio ? handleTimeUpdate : undefined}
                    onStalled={shouldRenderGlobalAudio ? handleMediaStalled : undefined}
                    onEnded={shouldRenderGlobalAudio ? handleVideoEnded : undefined}
                    onError={shouldRenderGlobalAudio ? handleMediaError : undefined}
                />
            )}
        </DrivePlayerContext.Provider>
    );
};

export function useDrivePlayerContext(): DrivePlayerContextValue {
    const ctx = useContext(DrivePlayerContext);
    if (!ctx) {
        throw new Error('useDrivePlayerContext must be used within a DrivePlayerProvider');
    }
    return ctx;
}
