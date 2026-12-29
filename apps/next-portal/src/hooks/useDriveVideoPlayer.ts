'use client';

import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '@/context/AuthContext';
import type {
    DriveExplorerTab,
    DriveFilesListResponse,
    DriveFolderBreadcrumb,
    DriveItem,
    RepeatMode,
    VideoPlaylistItem,
    WindowWithGoogleGsi,
} from '@/types/driveVideo.types';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '';
const DEFAULT_GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';

const STORAGE_KEYS = {
    CLIENT_ID: 'vera_google_drive_client_id',
    CLIENT_SECRET: 'vera_google_drive_client_secret',
    PLAYLIST: 'vera_mypage_drive_playlist_v1',
    VOLUME: 'vera_mypage_video_volume',
    SHUFFLE: 'vera_mypage_video_shuffle',
    REPEAT: 'vera_mypage_video_repeat',
    AUDIO_ONLY: 'vera_mypage_video_audio_only_v3',
    ACCESS_TOKEN: 'vera_gdrive_access_token',
    TOKEN_EXPIRY: 'vera_gdrive_token_expiry',
    MINI_BAR_DISMISSED: 'vera_mypage_mini_bar_dismissed',
} as const;

const DRIVE_READONLY_SCOPE = 'https://www.googleapis.com/auth/drive.readonly';
const FOLDER_MIME_TYPE = 'application/vnd.google-apps.folder';

function loadGsiScript(): Promise<void> {
    return new Promise((resolve, reject) => {
        if (typeof window === 'undefined') {
            reject(new Error('브라우저 환경이 아닙니다.'));
            return;
        }
        const win = window as WindowWithGoogleGsi;
        if (win.google?.accounts?.oauth2) {
            resolve();
            return;
        }
        const existingScript = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
        if (existingScript) {
            existingScript.addEventListener('load', () => resolve());
            existingScript.addEventListener('error', () => reject(new Error('Google 인증 스크립트 로드 실패')));
            return;
        }
        const script = document.createElement('script');
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        script.defer = true;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error('Google 인증 스크립트 로드에 실패했습니다.'));
        document.head.appendChild(script);
    });
}

export type DrivePlaybackStrategy = 'passthrough' | 'remux' | 'transcode';

export interface DriveMediaProbeResult {
    fileId: string;
    name: string | null;
    mimeType: string | null;
    sizeBytes: number | null;
    durationSec: number | null;
    container: string | null;
    videoCodec: string | null;
    videoProfile: string | null;
    pixFmt: string | null;
    width: number | null;
    height: number | null;
    audioCodec: string | null;
    strategy: DrivePlaybackStrategy;
    reason: string;
}

type DriveStreamMode = 'audio' | 'probe' | 'transcode';

function buildStreamUrl(
    fileId: string,
    accessToken: string,
    modeOrAudioOnly: boolean | DriveStreamMode = false,
    startSec = 0,
    retry = 0
): string {
    const base = `${API_BASE_URL}/api/user/drive/stream/${encodeURIComponent(fileId)}`;
    const params = new URLSearchParams();
    if (accessToken) {
        params.set('token', accessToken);
    }
    const mode: DriveStreamMode | undefined =
        typeof modeOrAudioOnly === 'boolean'
            ? modeOrAudioOnly
                ? 'audio'
                : undefined
            : modeOrAudioOnly;

    if (mode) {
        params.set('mode', mode);
    }
    if (mode === 'transcode') {
        const clampedStart = Number.isFinite(startSec) && startSec > 0 ? startSec : 0;
        params.set('start', clampedStart.toFixed(2));
    }
    if (retry > 0) {
        params.set('retry', String(retry));
    }
    const qs = params.toString();
    return qs ? `${base}?${qs}` : base;
}

function extractDriveFileId(rawInput: string): string | null {
    const trimmed = rawInput.trim();
    if (!trimmed) return null;

    const filePathMatch = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]{10,120})/);
    if (filePathMatch && filePathMatch[1]) {
        return filePathMatch[1];
    }

    const idQueryMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{10,120})/);
    if (idQueryMatch && idQueryMatch[1]) {
        return idQueryMatch[1];
    }

    if (/^[a-zA-Z0-9_-]{15,120}$/.test(trimmed)) {
        return trimmed;
    }

    return null;
}

export function formatDuration(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
    const totalSecs = Math.floor(seconds);
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    const mm = String(mins).padStart(2, '0');
    const ss = String(secs).padStart(2, '0');
    if (hrs > 0) {
        return `${hrs}:${mm}:${ss}`;
    }
    return `${mm}:${ss}`;
}

export function formatFileSize(bytes: number | null | undefined): string {
    if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes <= 0) {
        return '';
    }
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unitIndex = 0;
    while (size >= 1024 && unitIndex < units.length - 1) {
        size /= 1024;
        unitIndex += 1;
    }
    return `${size.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

export function isAudioMedia(mimeType?: string, fileName?: string): boolean {
    const lowerMime = (mimeType || '').toLowerCase();
    if (lowerMime.startsWith('audio/')) return true;
    const lowerName = (fileName || '').toLowerCase();
    return /\.(mp3|m4a|flac|wav|ogg|aac|wma|opus|aiff|alac)$/.test(lowerName);
}

async function probeDriveStreamStatus(
    fileId: string,
    accessToken: string,
    useAudio: boolean
): Promise<number> {
    try {
        const res = await fetch(buildStreamUrl(fileId, accessToken, useAudio), {
            method: 'GET',
            headers: { Range: 'bytes=0-0' },
            credentials: 'include',
        });
        return res.status;
    } catch {
        return 0;
    }
}

export function useDriveVideoPlayer() {
    const { user, isLoading: isAuthLoading } = useAuth();
    const isLoggedInRef = useRef<boolean>(Boolean(user));
    const driveTokenUnauthorizedRef = useRef<boolean>(false);
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const playerContainerRef = useRef<HTMLDivElement | null>(null);

    // ─── Google OAuth & Drive 연동 상태 ───
    const [googleClientId, setGoogleClientId] = useState<string>(DEFAULT_GOOGLE_CLIENT_ID);
    const [googleClientSecret, setGoogleClientSecret] = useState<string>('');
    const [hasServerClientSecret, setHasServerClientSecret] = useState<boolean>(false);
    const [isPermanentConnected, setIsPermanentConnected] = useState<boolean>(false);
    const [currentOrigin, setCurrentOrigin] = useState<string>('');
    const [accessToken, setAccessToken] = useState<string>('');
    const [isDriveConnected, setIsDriveConnected] = useState<boolean>(false);
    const [isPickerOpen, setIsPickerOpen] = useState<boolean>(false);
    const [isClientConfigOpen, setIsClientConfigOpen] = useState<boolean>(false);
    const [isShareLinkModalOpen, setIsShareLinkModalOpen] = useState<boolean>(false);

    // ─── 드라이브 탐색기 모달 상태 ───
    const [explorerTab, setExplorerTab] = useState<DriveExplorerTab>('my-drive');
    const [breadcrumbs, setBreadcrumbs] = useState<DriveFolderBreadcrumb[]>([
        { id: 'root', name: '내 드라이브' },
    ]);
    const [driveItems, setDriveItems] = useState<DriveItem[]>([]);
    const [selectedDriveMap, setSelectedDriveMap] = useState<Record<string, DriveItem>>({});
    const [driveSearchQuery, setDriveSearchQuery] = useState<string>('');
    const [isLoadingDrive, setIsLoadingDrive] = useState<boolean>(false);
    const [isLoadingFolderBatch, setIsLoadingFolderBatch] = useState<string | null>(null);
    const [driveError, setDriveError] = useState<string | null>(null);

    // ─── 비디오 플레이리스트 & 재생 상태 ───
    const [playlist, setPlaylist] = useState<VideoPlaylistItem[]>([]);
    const [currentIndex, setCurrentIndex] = useState<number>(0);
    const [isPlaying, setIsPlaying] = useState<boolean>(false);
    const [isShuffle, setIsShuffle] = useState<boolean>(false);
    const [repeatMode, setRepeatMode] = useState<RepeatMode>('all');
    const [volume, setVolume] = useState<number>(0.85);
    const [isMuted, setIsMuted] = useState<boolean>(false);
    const [currentTime, setCurrentTime] = useState<number>(0);
    const [duration, setDuration] = useState<number>(0);
    const [bufferedEnd, setBufferedEnd] = useState<number>(0);
    const [playbackRate, setPlaybackRate] = useState<number>(1);
    const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
    const [isAudioOnlyMode, setIsAudioOnlyMode] = useState<boolean>(true);
    const [isPipActive, setIsPipActive] = useState<boolean>(false);
    const [useDrivePreviewFallback, setUseDrivePreviewFallback] = useState<boolean>(false);
    const [previewFallbackReason, setPreviewFallbackReason] = useState<string | null>(null);
    const [isFullStageMounted, setIsFullStageMounted] = useState<boolean>(false);
    const [isMiniBarDismissed, setIsMiniBarDismissed] = useState<boolean>(true);
    const [isBuffering, setIsBuffering] = useState<boolean>(false);
    const [playerError, setPlayerError] = useState<string | null>(null);
    const [toastNotice, setToastNotice] = useState<string | null>(null);
    const [retryNonce, setRetryNonce] = useState<number>(0);
    const [transcodeStrategy, setTranscodeStrategy] = useState<DrivePlaybackStrategy | null>(null);
    const [transcodeStartSec, setTranscodeStartSec] = useState<number>(0);
    const [probeDurationSec, setProbeDurationSec] = useState<number | null>(null);
    const [isProbing, setIsProbing] = useState<boolean>(false);
    const [probeTriggerNonce, setProbeTriggerNonce] = useState<number>(0);
    const userWantsPlayRef = useRef<boolean>(false);
    const lastUserPauseAtRef = useRef<number>(0);
    const isSeekingRef = useRef<boolean>(false);
    const seekTargetRef = useRef<number | null>(null);
    const seekBufferingTimerRef = useRef<number | null>(null);
    const seekSafetyTimerRef = useRef<number | null>(null);
    const isFullStageMountedRef = useRef<boolean>(false);
    const isAudioOnlyModeRef = useRef<boolean>(isAudioOnlyMode);
    const isCurrentRawAudioRef = useRef<boolean>(false);
    const useDrivePreviewFallbackRef = useRef<boolean>(false);
    const transcodeStrategyRef = useRef<DrivePlaybackStrategy | null>(null);
    const transcodeStartOffsetRef = useRef<number>(0);
    const probeDurationSecRef = useRef<number | null>(null);
    const isProbingRef = useRef<boolean>(false);
    const probeAbortControllerRef = useRef<AbortController | null>(null);
    const probeSeqRef = useRef<number>(0);
    const retryNonceRef = useRef<number>(0);
    const hasAdvancedInCurrentStreamRef = useRef<boolean>(false);
    const streamLoadStartedAtRef = useRef<number>(Date.now());
    const lastObservedMediaTimeRef = useRef<number>(0);
    const lastTimeAdvancedAtRef = useRef<number>(Date.now());
    const lastWatchdogTickAtRef = useRef<number>(Date.now());
    const watchdogRetryCountRef = useRef<number>(0);
    const lastRecoveryTimeRef = useRef<number>(0);
    const wasHiddenRef = useRef<boolean>(false);
    const justReturnedFromHiddenRef = useRef<boolean>(false);
    const pendingResumeTimeRef = useRef<number | null>(null);
    const lastKnownTimeRef = useRef<number>(0);
    const errorRetryCountRef = useRef<number>(0);
    const consecutiveTrackSkipRef = useRef<number>(0);
    const tokenExpiryRef = useRef<number>(0);
    const accessTokenRef = useRef<string>('');
    const playlistRef = useRef<VideoPlaylistItem[]>([]);
    const currentIndexRef = useRef<number>(0);
    const isShuffleRef = useRef<boolean>(false);
    const repeatModeRef = useRef<RepeatMode>('all');
    const playedTrackIdsRef = useRef<Set<string>>(new Set());
    const nextShuffleTargetIdRef = useRef<string | null>(null);
    const endedTrackLockRef = useRef<string>('');
    const endedTrackLockTimerRef = useRef<number | null>(null);
    const prewarmedTrackKeyRef = useRef<string>('');
    const lastTokenPrecheckAtRef = useRef<number>(0);
    const isSwitchingTrackRef = useRef<boolean>(false);
    const switchTrackTimerRef = useRef<number | null>(null);
    const isPlaylistHydratedRef = useRef<boolean>(false);
    const isServerHydratedRef = useRef<boolean>(false);
    const lastSyncedPlaylistJsonRef = useRef<string>('');
    const driveFetchSeqRef = useRef<number>(0);
    const googleClientIdRef = useRef<string>(DEFAULT_GOOGLE_CLIENT_ID);
    const googleClientSecretRef = useRef<string>('');
    const hasServerClientSecretRef = useRef<boolean>(false);
    const silentGsiInflightRef = useRef<Promise<string> | null>(null);
    const activeStreamLockRef = useRef<{ trackId: string; retry: number; url: string }>({
        trackId: '',
        retry: -1,
        url: '',
    });
    const resumeRetryTimersRef = useRef<number[]>([]);

    useEffect(() => {
        isLoggedInRef.current = Boolean(user);
        if (user) {
            driveTokenUnauthorizedRef.current = false;
        }
    }, [user]);

    useEffect(() => {
        playlistRef.current = playlist;
    }, [playlist]);

    useEffect(() => {
        currentIndexRef.current = currentIndex;
    }, [currentIndex]);

    useEffect(() => {
        isShuffleRef.current = isShuffle;
    }, [isShuffle]);

    useEffect(() => {
        repeatModeRef.current = repeatMode;
    }, [repeatMode]);

    useEffect(() => {
        accessTokenRef.current = accessToken;
    }, [accessToken]);

    useEffect(() => {
        googleClientIdRef.current = googleClientId;
    }, [googleClientId]);

    useEffect(() => {
        googleClientSecretRef.current = googleClientSecret;
    }, [googleClientSecret]);

    useEffect(() => {
        hasServerClientSecretRef.current = hasServerClientSecret;
    }, [hasServerClientSecret]);

    useEffect(() => {
        retryNonceRef.current = retryNonce;
    }, [retryNonce]);

    const isTranscodeModeActive = useCallback((): boolean => {
        return (
            !isAudioOnlyModeRef.current &&
            !isCurrentRawAudioRef.current &&
            isFullStageMountedRef.current &&
            !useDrivePreviewFallbackRef.current &&
            (transcodeStrategyRef.current === 'remux' ||
                transcodeStrategyRef.current === 'transcode')
        );
    }, []);

    const resetWatchdogForNewStream = useCallback((resetRetryCount = false) => {
        const now = Date.now();
        hasAdvancedInCurrentStreamRef.current = false;
        streamLoadStartedAtRef.current = now;
        lastObservedMediaTimeRef.current = 0;
        lastTimeAdvancedAtRef.current = now;
        lastWatchdogTickAtRef.current = now;
        if (resetRetryCount) {
            watchdogRetryCountRef.current = 0;
            lastRecoveryTimeRef.current = 0;
        }
    }, []);

    const markTrackSwitching = useCallback(() => {
        isSwitchingTrackRef.current = true;
        if (typeof window !== 'undefined') {
            if (switchTrackTimerRef.current !== null) {
                window.clearTimeout(switchTrackTimerRef.current);
            }
            // 트랙 변경 직후 동기적 src 교체 순간(120ms)만 방어하고, 이후 로딩 중 OS가 강제하는 pause는 즉시 감지·복구
            switchTrackTimerRef.current = window.setTimeout(() => {
                isSwitchingTrackRef.current = false;
                switchTrackTimerRef.current = null;
            }, 120);
        }
    }, []);

    const clearResumeRetryTimers = useCallback(() => {
        if (typeof window === 'undefined') return;
        for (const timerId of resumeRetryTimersRef.current) {
            window.clearTimeout(timerId);
        }
        resumeRetryTimersRef.current = [];
    }, []);

    const clearSeekTimers = useCallback(() => {
        if (typeof window === 'undefined') return;
        if (seekBufferingTimerRef.current !== null) {
            window.clearTimeout(seekBufferingTimerRef.current);
            seekBufferingTimerRef.current = null;
        }
        if (seekSafetyTimerRef.current !== null) {
            window.clearTimeout(seekSafetyTimerRef.current);
            seekSafetyTimerRef.current = null;
        }
    }, []);

    const updateBufferedFromMedia = useCallback(
        (media: HTMLMediaElement) => {
            try {
                const ranges = media.buffered;
                if (!ranges || ranges.length === 0) {
                    setBufferedEnd(
                        isTranscodeModeActive() ? transcodeStartOffsetRef.current : 0
                    );
                    return;
                }
                const cur = media.currentTime || 0;
                let matchedEnd = ranges.end(ranges.length - 1);
                for (let i = 0; i < ranges.length; i += 1) {
                    if (cur >= ranges.start(i) - 0.5 && cur <= ranges.end(i) + 0.5) {
                        matchedEnd = ranges.end(i);
                        break;
                    }
                }
                if (Number.isFinite(matchedEnd)) {
                    const offset = isTranscodeModeActive() ? transcodeStartOffsetRef.current : 0;
                    setBufferedEnd(offset + matchedEnd);
                }
            } catch {
                // ignore TimeRanges access exceptions
            }
        },
        [isTranscodeModeActive]
    );

    const showNotice = useCallback((msg: string) => {
        setToastNotice(msg);
        window.setTimeout(() => {
            setToastNotice((prev) => (prev === msg ? null : prev));
        }, 3200);
    }, []);

    // ─── 초기 설정 및 저장된 재생목록/토큰 복원 ───
    useEffect(() => {
        if (typeof window === 'undefined') return;

        setCurrentOrigin(window.location.origin);

        const savedClientId = localStorage.getItem(STORAGE_KEYS.CLIENT_ID);
        if (savedClientId && savedClientId.trim()) {
            setGoogleClientId(savedClientId.trim());
        }

        const savedClientSecret = localStorage.getItem(STORAGE_KEYS.CLIENT_SECRET);
        if (savedClientSecret && savedClientSecret.trim()) {
            setGoogleClientSecret(savedClientSecret.trim());
        }

        const savedVolume = localStorage.getItem(STORAGE_KEYS.VOLUME);
        if (savedVolume !== null) {
            const parsedVol = Number(savedVolume);
            if (Number.isFinite(parsedVol) && parsedVol >= 0 && parsedVol <= 1) {
                setVolume(parsedVol);
            }
        }

        const savedShuffle = localStorage.getItem(STORAGE_KEYS.SHUFFLE);
        if (savedShuffle === 'true') {
            setIsShuffle(true);
        }

        const savedRepeat = localStorage.getItem(STORAGE_KEYS.REPEAT);
        if (savedRepeat === 'off' || savedRepeat === 'all' || savedRepeat === 'one') {
            setRepeatMode(savedRepeat);
        }

        const isMobileDevice =
            typeof navigator !== 'undefined' &&
            /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
        const savedAudioOnly = localStorage.getItem(STORAGE_KEYS.AUDIO_ONLY);
        if (isMobileDevice) {
            setIsAudioOnlyMode(true);
            localStorage.setItem(STORAGE_KEYS.AUDIO_ONLY, 'true');
        } else if (savedAudioOnly === 'true') {
            setIsAudioOnlyMode(true);
        } else {
            setIsAudioOnlyMode(false);
        }

        const savedToken =
            localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN) ||
            sessionStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
        const savedExpiry = Number(
            localStorage.getItem(STORAGE_KEYS.TOKEN_EXPIRY) ||
                sessionStorage.getItem(STORAGE_KEYS.TOKEN_EXPIRY) ||
                '0'
        );
        let activeToken = '';
        if (savedToken && savedExpiry > Date.now() + 60_000) {
            activeToken = savedToken;
            accessTokenRef.current = savedToken;
            tokenExpiryRef.current = savedExpiry;
            setAccessToken(savedToken);
            setIsDriveConnected(true);
        } else if (savedToken) {
            // 만료된 좀비 토큰은 즉시 폐기하여 스트리밍 URL(?token=...)에 죽은 토큰이 주입되는 것을 원천 차단
            localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
            localStorage.removeItem(STORAGE_KEYS.TOKEN_EXPIRY);
            sessionStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
            sessionStorage.removeItem(STORAGE_KEYS.TOKEN_EXPIRY);
            accessTokenRef.current = '';
            tokenExpiryRef.current = 0;
            setIsDriveConnected(true);
        }

        const savedPlaylistRaw = localStorage.getItem(STORAGE_KEYS.PLAYLIST);
        if (savedPlaylistRaw) {
            try {
                const parsed = JSON.parse(savedPlaylistRaw) as VideoPlaylistItem[];
                if (Array.isArray(parsed) && parsed.length > 0) {
                    const hydrated = parsed
                        .filter((item) => item.sourceType === 'google-drive')
                        .map((item) => ({
                            ...item,
                            streamUrl: buildStreamUrl(item.id, ''),
                        }));
                    if (hydrated.length > 0) {
                        lastSyncedPlaylistJsonRef.current = JSON.stringify(hydrated);
                        playlistRef.current = hydrated;
                        setPlaylist(hydrated);
                        setIsDriveConnected(true);
                    }
                }
            } catch (_) {
                // 손상된 로컬 스토리지 무시
            }
        }
        isPlaylistHydratedRef.current = true;
    }, []);

    // 재생목록을 로컬스토리지 및 백엔드 DB에 즉시 안전하게 저장 (keepalive 적용)
    const syncPlaylistToServer = useCallback(
        (items: VideoPlaylistItem[], allowEmpty = false) => {
            if (typeof window === 'undefined') return;
            const driveOnly = items
                .filter((item) => item.sourceType === 'google-drive')
                .map((item) => ({
                    ...item,
                    streamUrl: buildStreamUrl(item.id, ''),
                }));
            const serialized = JSON.stringify(driveOnly);
            try {
                localStorage.setItem(STORAGE_KEYS.PLAYLIST, serialized);
            } catch (_) {
                // 대용량 재생목록이 브라우저 localStorage 용량을 초과해도 서버 동기화는 정상 수행
            }

            if (driveOnly.length === 0 && !allowEmpty) {
                return;
            }
            if (serialized === lastSyncedPlaylistJsonRef.current && !allowEmpty) {
                return;
            }
            lastSyncedPlaylistJsonRef.current = serialized;

            const payloadBody = JSON.stringify({ playlist: driveOnly });
            const payloadBytes =
                typeof TextEncoder !== 'undefined'
                    ? new TextEncoder().encode(payloadBody).length
                    : payloadBody.length * 3;

            void fetch(`${API_BASE_URL}/api/user/drive/config`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                keepalive: payloadBytes < 60000,
                body: payloadBody,
            }).catch(() => {});
        },
        []
    );

    // 구글 드라이브 항목이 변경될 때 로컬스토리지 및 서버 DB에 보존 (초기 마운트 시 빈 배열 덮어쓰기 방지)
    useEffect(() => {
        if (typeof window === 'undefined' || !isPlaylistHydratedRef.current) return;
        const driveOnly = playlist.filter((item) => item.sourceType === 'google-drive');
        if (driveOnly.length === 0 && !isServerHydratedRef.current) {
            return;
        }
        if (driveOnly.length > 0) {
            syncPlaylistToServer(driveOnly, false);
        }
    }, [playlist, syncPlaylistToServer]);

    // ─── 전체화면 상태 변화 감지 ───
    useEffect(() => {
        const handleFullscreenChange = () => {
            const fsElement = document.fullscreenElement;
            setIsFullscreen(Boolean(fsElement));
        };
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => {
            document.removeEventListener('fullscreenchange', handleFullscreenChange);
        };
    }, []);

    // ─── 트랙의 실시간 스트림 URL 계산 헬퍼 ───
    const getStreamUrlForTrack = useCallback(
        (
            raw: VideoPlaylistItem,
            retry = 0,
            audioMode = true,
            strategy: DrivePlaybackStrategy | null = null,
            startSec = 0,
            probing = false
        ): string => {
            if (raw.sourceType !== 'google-drive') {
                return raw.streamUrl;
            }
            if (!audioMode && probing) {
                return '';
            }
            const modeTag = audioMode
                ? 'audio'
                : strategy === 'remux' || strategy === 'transcode'
                  ? strategy
                  : 'passthrough';
            const normalizedStart =
                modeTag === 'remux' || modeTag === 'transcode'
                    ? Math.max(0, Number(startSec.toFixed(2)))
                    : 0;
            const lockKey = `${raw.id}:${modeTag}:${normalizedStart.toFixed(2)}`;
            // 보수적 만료 시각(tokenExpiryRef)이 막 지났더라도 15분 유예 동안은 백엔드 프록시에 토큰을 전달하여 끊김 없는 검증·갱신 보장
            const isTokenStillValid = tokenExpiryRef.current > Date.now() - 15 * 60 * 1000;
            const freshToken = isTokenStillValid
                ? accessTokenRef.current ||
                  accessToken ||
                  (typeof window !== 'undefined'
                      ? localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN) ||
                        sessionStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN) ||
                        ''
                      : '')
                : '';
            // 현재 재생 중인 트랙/모드/시크오프셋/재시도 시퀀스가 잠금 상태라면 토큰 변동과 무관하게 기존 스트림 URL을 유지하여 곡 중간 리로드 및 start=0 회귀 원천 차단
            // 단, 초기 마운트 시 토큰 없이 잠긴 URL(!url.includes('token='))에 새 유효 토큰(freshToken)이 도착한 경우에는 최신 토큰 URL로 갱신 허용
            if (
                activeStreamLockRef.current.trackId === lockKey &&
                activeStreamLockRef.current.retry === retry &&
                activeStreamLockRef.current.url &&
                (activeStreamLockRef.current.url.includes('token=') || !freshToken)
            ) {
                return activeStreamLockRef.current.url;
            }
            const streamMode: DriveStreamMode | false = audioMode
                ? 'audio'
                : modeTag === 'remux' || modeTag === 'transcode'
                  ? 'transcode'
                  : false;
            const finalStreamUrl = buildStreamUrl(
                raw.id,
                freshToken,
                streamMode,
                normalizedStart,
                retry
            );
            activeStreamLockRef.current = {
                trackId: lockKey,
                retry,
                url: finalStreamUrl,
            };
            return finalStreamUrl;
        },
        [accessToken]
    );

    const isCurrentRawAudio = useMemo(() => {
        if (playlist.length === 0) return false;
        const safeIdx = Math.min(Math.max(0, currentIndex), playlist.length - 1);
        const raw = playlist[safeIdx];
        if (!raw) return false;
        return isAudioMedia(raw.mimeType, raw.name);
    }, [playlist, currentIndex]);

    useEffect(() => {
        isAudioOnlyModeRef.current = isAudioOnlyMode;
    }, [isAudioOnlyMode]);

    useEffect(() => {
        isCurrentRawAudioRef.current = isCurrentRawAudio;
    }, [isCurrentRawAudio]);

    const getActiveMedia = useCallback((): HTMLMediaElement | null => {
        const useAudio =
            isAudioOnlyModeRef.current ||
            isCurrentRawAudioRef.current ||
            !isFullStageMountedRef.current;
        return useAudio
            ? audioRef.current || videoRef.current
            : videoRef.current || audioRef.current;
    }, []);

    const pauseAllMedia = useCallback(() => {
        if (videoRef.current && !videoRef.current.paused) {
            videoRef.current.pause();
        }
        if (audioRef.current && !audioRef.current.paused) {
            audioRef.current.pause();
        }
    }, []);

    const useAudioStreamForCurrent = isAudioOnlyMode || !isFullStageMounted || isCurrentRawAudio;

    const currentRawTrack = useMemo(() => {
        if (playlist.length === 0) return null;
        const safeIdx = Math.min(Math.max(0, currentIndex), playlist.length - 1);
        return playlist[safeIdx] || null;
    }, [playlist, currentIndex]);

    const isVideoProbeEligible =
        !isAuthLoading &&
        !useAudioStreamForCurrent &&
        !useDrivePreviewFallback &&
        currentRawTrack?.sourceType === 'google-drive';

    const shouldDeferVideoSrc =
        !useAudioStreamForCurrent &&
        !useDrivePreviewFallback &&
        currentRawTrack?.sourceType === 'google-drive' &&
        (isAuthLoading || isProbing || transcodeStrategy === null);

    // ─── 현재 재생 중인 트랙 (최신 Google Drive 토큰 및 재시도/트랜스코딩 시퀀스를 실시간 주입) ───
    const currentTrack: VideoPlaylistItem | null = useMemo(() => {
        if (!currentRawTrack) return null;

        if (currentRawTrack.sourceType === 'google-drive') {
            return {
                ...currentRawTrack,
                streamUrl: getStreamUrlForTrack(
                    currentRawTrack,
                    retryNonce,
                    useAudioStreamForCurrent,
                    transcodeStrategy,
                    transcodeStartSec,
                    shouldDeferVideoSrc
                ),
            };
        }

        return currentRawTrack;
    }, [
        currentRawTrack,
        retryNonce,
        useAudioStreamForCurrent,
        transcodeStrategy,
        transcodeStartSec,
        shouldDeferVideoSrc,
        getStreamUrlForTrack,
    ]);

    const isCurrentTrackAudio = isCurrentRawAudio;

    const toggleDrivePreviewFallback = useCallback(() => {
        if (
            !currentTrack ||
            currentTrack.sourceType !== 'google-drive' ||
            isAudioOnlyMode ||
            isCurrentRawAudio ||
            !isFullStageMounted
        ) {
            return;
        }
        if (useDrivePreviewFallbackRef.current) {
            useDrivePreviewFallbackRef.current = false;
            setUseDrivePreviewFallback(false);
            setPreviewFallbackReason(null);
            setPlayerError(null);
            errorRetryCountRef.current = 0;
            userWantsPlayRef.current = true;
            setIsPlaying(true);
            setProbeTriggerNonce((n) => n + 1);
        } else {
            probeAbortControllerRef.current?.abort();
            isProbingRef.current = false;
            setIsProbing(false);
            clearResumeRetryTimers();
            clearSeekTimers();
            pauseAllMedia();
            userWantsPlayRef.current = false;
            setIsPlaying(false);
            setIsBuffering(false);
            setPlayerError(null);
            useDrivePreviewFallbackRef.current = true;
            setUseDrivePreviewFallback(true);
            setPreviewFallbackReason('구글 드라이브 호환 플레이어로 재생 중입니다.');
            showNotice('🎬 구글 드라이브 호환 플레이어로 전환했습니다.');
        }
    }, [
        currentTrack,
        isAudioOnlyMode,
        isCurrentRawAudio,
        isFullStageMounted,
        clearResumeRetryTimers,
        clearSeekTimers,
        pauseAllMedia,
        showNotice,
    ]);

    useEffect(() => {
        if (
            (isAudioOnlyMode || isCurrentRawAudio || !isFullStageMounted || currentTrack?.sourceType !== 'google-drive') &&
            useDrivePreviewFallbackRef.current
        ) {
            useDrivePreviewFallbackRef.current = false;
            setUseDrivePreviewFallback(false);
            setPreviewFallbackReason(null);
        }
    }, [
        currentTrack?.sourceType,
        isAudioOnlyMode,
        isCurrentRawAudio,
        isFullStageMounted,
    ]);

    const effectiveDuration =
        probeDurationSec !== null && Number.isFinite(probeDurationSec) && probeDurationSec > 0
            ? probeDurationSec
            : duration > 0 && Number.isFinite(duration)
              ? duration
              : currentTrack?.durationMs && currentTrack.durationMs > 0
                ? currentTrack.durationMs / 1000
                : 0;

    const applyNewAccessToken = useCallback(
        (newToken: string, expiresInSec = 3500, exactExpiryMs?: number) => {
            const computedExpiry = exactExpiryMs && exactExpiryMs > Date.now()
                ? exactExpiryMs
                : Date.now() + expiresInSec * 1000;
            const expiryTime =
                newToken === accessTokenRef.current && tokenExpiryRef.current > computedExpiry
                    ? tokenExpiryRef.current
                    : computedExpiry;

            accessTokenRef.current = newToken;
            tokenExpiryRef.current = expiryTime;

            if (typeof window !== 'undefined') {
                localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, newToken);
                localStorage.setItem(STORAGE_KEYS.TOKEN_EXPIRY, String(expiryTime));
                sessionStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, newToken);
                sessionStorage.setItem(STORAGE_KEYS.TOKEN_EXPIRY, String(expiryTime));
            }

            setAccessToken((prev) => (prev === newToken ? prev : newToken));
            setIsDriveConnected(true);
            setPlayerError(null);
            if (transcodeStrategyRef.current === null && !isProbingRef.current) {
                setProbeTriggerNonce((n) => n + 1);
            }
        },
        []
    );

    // ─── 브라우저 Google Identity Services 무음 토큰 자동 갱신 (사용자가 명시적으로 드라이브 파일 탐색기를 열 때만 보조 사용) ───
    const silentGsiTokenRefresh = useCallback(async (): Promise<string> => {
        if (typeof window === 'undefined') return '';
        if (silentGsiInflightRef.current) {
            return silentGsiInflightRef.current;
        }

        const activeClientId = (
            googleClientIdRef.current ||
            localStorage.getItem(STORAGE_KEYS.CLIENT_ID) ||
            DEFAULT_GOOGLE_CLIENT_ID
        ).trim();
        if (!activeClientId) return '';

        const task = (async (): Promise<string> => {
            try {
                await loadGsiScript();
                const win = window as WindowWithGoogleGsi;
                const oauth2 = win.google?.accounts?.oauth2;
                if (!oauth2) return '';

                return await new Promise<string>((resolve) => {
                    let settled = false;
                    const timeoutId = window.setTimeout(() => {
                        if (!settled) {
                            settled = true;
                            resolve('');
                        }
                    }, 6000);

                    const finish = (token: string) => {
                        if (!settled) {
                            settled = true;
                            window.clearTimeout(timeoutId);
                            resolve(token);
                        }
                    };

                    try {
                        const tokenClient = oauth2.initTokenClient({
                            client_id: activeClientId,
                            scope: DRIVE_READONLY_SCOPE,
                            callback: (tokenResponse) => {
                                if (tokenResponse.error || !tokenResponse.access_token) {
                                    finish('');
                                    return;
                                }
                                const expiresIn = tokenResponse.expires_in || 3500;
                                applyNewAccessToken(tokenResponse.access_token, expiresIn);
                                void fetch(`${API_BASE_URL}/api/user/drive/oauth/exchange`, {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    credentials: 'include',
                                    keepalive: true,
                                    body: JSON.stringify({
                                        accessToken: tokenResponse.access_token,
                                        expiresIn,
                                        clientId: activeClientId,
                                        clientSecret: googleClientSecretRef.current || undefined,
                                    }),
                                }).catch(() => {});
                                finish(tokenResponse.access_token);
                            },
                            error_callback: () => {
                                finish('');
                            },
                        });
                        tokenClient.requestAccessToken({ prompt: 'none' });
                    } catch (_) {
                        finish('');
                    }
                });
            } catch (_) {
                return '';
            } finally {
                silentGsiInflightRef.current = null;
            }
        })();

        silentGsiInflightRef.current = task;
        return task;
    }, [applyNewAccessToken]);

    // ─── 서버 기반 무음(Zero-Popup) 토큰 자동 갱신 & 동기화 ───
    // 주의: 재생 중이거나 백그라운드 상태에서는 절대 브라우저 GIS 팝업(silentGsiTokenRefresh)을 호출하지 않음 (증상 4 원천 해결)
    const refreshDriveTokenSilently = useCallback(
        async (forceRefresh = true): Promise<string> => {
            const hasFreshLocalToken =
                Boolean(accessTokenRef.current) &&
                tokenExpiryRef.current > Date.now() + 2 * 60 * 1000;

            if (!isLoggedInRef.current || driveTokenUnauthorizedRef.current) {
                return hasFreshLocalToken ? accessTokenRef.current : '';
            }

            try {
                const res = await fetch(
                    `${API_BASE_URL}/api/user/drive/token${forceRefresh ? '?refresh=1' : ''}`,
                    { credentials: 'include' }
                );
                if (res.status === 401) {
                    driveTokenUnauthorizedRef.current = true;
                    return hasFreshLocalToken ? accessTokenRef.current : '';
                }
                if (!res.ok) {
                    return hasFreshLocalToken ? accessTokenRef.current : '';
                }
                const json = (await res.json()) as {
                    success?: boolean;
                    data?: {
                        clientId?: string;
                        hasClientSecret?: boolean;
                        accessToken?: string;
                        expiryDate?: number;
                        hasRefreshToken?: boolean;
                        isPermanentConnected?: boolean;
                        hasEverConnected?: boolean;
                        playlist?: VideoPlaylistItem[];
                    };
                };
                if (!json.success || !json.data) {
                    return hasFreshLocalToken ? accessTokenRef.current : '';
                }

                isServerHydratedRef.current = true;

                const {
                    clientId: serverClientId,
                    hasClientSecret: serverHasSecret,
                    accessToken: serverToken,
                    expiryDate: serverExpiry,
                    isPermanentConnected: permConnected,
                    hasEverConnected,
                    playlist: serverPlaylist,
                } = json.data;

                if (serverClientId) {
                    setGoogleClientId((prev) => prev || serverClientId);
                    if (typeof window !== 'undefined' && !localStorage.getItem(STORAGE_KEYS.CLIENT_ID)) {
                        localStorage.setItem(STORAGE_KEYS.CLIENT_ID, serverClientId);
                    }
                }
                if (serverHasSecret !== undefined) {
                    setHasServerClientSecret(Boolean(serverHasSecret));
                    hasServerClientSecretRef.current = Boolean(serverHasSecret);
                }
                setIsPermanentConnected(Boolean(permConnected));
                if (hasEverConnected) {
                    setIsDriveConnected(true);
                }

                const isServerTokenValid =
                    Boolean(serverToken) && (!serverExpiry || serverExpiry > Date.now() + 60_000);
                const validServerToken = isServerTokenValid ? serverToken || '' : '';

                // 서버 DB에 백업된 재생목록이 있고 현재 로컬 재생목록이 비어 있으면 자동 복원
                if (Array.isArray(serverPlaylist) && serverPlaylist.length > 0) {
                    setPlaylist((prev) => {
                        if (prev.length > 0) return prev;
                        const hydrated = serverPlaylist
                            .filter((item) => item && item.sourceType === 'google-drive')
                            .map((item) => ({
                                ...item,
                                streamUrl: buildStreamUrl(item.id, ''),
                            }));
                        if (hydrated.length > 0) {
                            lastSyncedPlaylistJsonRef.current = JSON.stringify(hydrated);
                            playlistRef.current = hydrated;
                            return hydrated;
                        }
                        return prev;
                    });
                    setIsDriveConnected(true);
                }

                // 만약 로컬 브라우저에 방금 로그인한 더 최신 토큰이 있다면 로컬 토큰을 유지하고 서버에 역동기화
                if (
                    hasFreshLocalToken &&
                    (!validServerToken ||
                        (serverExpiry && tokenExpiryRef.current > serverExpiry + 30_000))
                ) {
                    const remainingLocalSec = Math.max(
                        60,
                        Math.ceil((tokenExpiryRef.current - Date.now()) / 1000)
                    );
                    void fetch(`${API_BASE_URL}/api/user/drive/oauth/exchange`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        credentials: 'include',
                        keepalive: true,
                        body: JSON.stringify({
                            accessToken: accessTokenRef.current,
                            expiresIn: remainingLocalSec,
                            clientId: googleClientIdRef.current || undefined,
                            clientSecret: googleClientSecretRef.current || undefined,
                        }),
                    }).catch(() => {});
                    return accessTokenRef.current;
                }

                if (validServerToken) {
                    const remainingSec = serverExpiry
                        ? Math.max(60, Math.ceil((serverExpiry - Date.now()) / 1000))
                        : 3500;
                    applyNewAccessToken(validServerToken, remainingSec, serverExpiry);
                    return validServerToken;
                }

                if (hasFreshLocalToken) {
                    return accessTokenRef.current;
                }

                // 서버와 로컬 모두에서 유효한 토큰이 없고 기존 로컬 토큰도 만료된 경우 정리
                if (tokenExpiryRef.current <= Date.now() + 10_000) {
                    if (typeof window !== 'undefined') {
                        localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
                        localStorage.removeItem(STORAGE_KEYS.TOKEN_EXPIRY);
                        sessionStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
                        sessionStorage.removeItem(STORAGE_KEYS.TOKEN_EXPIRY);
                    }
                    accessTokenRef.current = '';
                    tokenExpiryRef.current = 0;
                    if (!userWantsPlayRef.current) {
                        activeStreamLockRef.current = { trackId: '', retry: -1, url: '' };
                    }
                    setAccessToken('');
                }
            } catch (_) {
                if (hasFreshLocalToken) {
                    return accessTokenRef.current;
                }
            }
            return '';
        },
        [applyNewAccessToken]
    );

    // ─── 비디오 화면 모드 진입/트랙 전환 시 ?mode=probe 미디어 분석 및 재생 전략 결정 ───
    useEffect(() => {
        if (!isVideoProbeEligible || !currentRawTrack) {
            probeAbortControllerRef.current?.abort();
            probeAbortControllerRef.current = null;
            isProbingRef.current = false;
            setIsProbing(false);
            if (!isVideoProbeEligible) {
                transcodeStrategyRef.current = null;
                setTranscodeStrategy(null);
                transcodeStartOffsetRef.current = 0;
                setTranscodeStartSec(0);
                probeDurationSecRef.current = null;
                setProbeDurationSec(null);
            }
            return;
        }

        const targetTrack = currentRawTrack;
        const seq = ++probeSeqRef.current;
        probeAbortControllerRef.current?.abort();
        const controller = new AbortController();
        probeAbortControllerRef.current = controller;

        isProbingRef.current = true;
        setIsProbing(true);
        transcodeStrategyRef.current = null;
        setTranscodeStrategy(null);
        transcodeStartOffsetRef.current = 0;
        setTranscodeStartSec(0);
        probeDurationSecRef.current = null;
        setProbeDurationSec(null);
        activeStreamLockRef.current = { trackId: '', retry: -1, url: '' };
        resetWatchdogForNewStream(true);

        void (async () => {
            try {
                const currentTok =
                    tokenExpiryRef.current > Date.now() - 15 * 60 * 1000
                        ? accessTokenRef.current
                        : '';
                let res = await fetch(buildStreamUrl(targetTrack.id, currentTok, 'probe'), {
                    method: 'GET',
                    credentials: 'include',
                    signal: controller.signal,
                });

                if (res.status === 401 || res.status === 403) {
                    const refreshedToken = await refreshDriveTokenSilently(true);
                    if (controller.signal.aborted || probeSeqRef.current !== seq) return;
                    if (refreshedToken) {
                        res = await fetch(
                            buildStreamUrl(targetTrack.id, refreshedToken, 'probe'),
                            {
                                method: 'GET',
                                credentials: 'include',
                                signal: controller.signal,
                            }
                        );
                    }
                }

                if (controller.signal.aborted || probeSeqRef.current !== seq) return;

                if (res.status === 401 || res.status === 403) {
                    isProbingRef.current = false;
                    setIsProbing(false);
                    clearResumeRetryTimers();
                    userWantsPlayRef.current = false;
                    setIsPlaying(false);
                    setIsBuffering(false);
                    setPlayerError(
                        '구글 드라이브 로그인 세션이 만료되었습니다. [구글 드라이브 다시 연결] 버튼을 눌러 로그인해 주세요.'
                    );
                    showNotice('🔒 구글 드라이브 로그인이 만료되어 재생이 중지되었습니다.');
                    return;
                }

                if (res.status === 404) {
                    isProbingRef.current = false;
                    setIsProbing(false);
                    clearResumeRetryTimers();
                    userWantsPlayRef.current = false;
                    setIsPlaying(false);
                    setIsBuffering(false);
                    setPlayerError('구글 드라이브에서 해당 영상 파일을 찾을 수 없습니다.');
                    return;
                }

                if (!res.ok) {
                    // ffprobe 일시 실패(502 등) 시 자동 iframe 전환 없이 passthrough로 안전 폴백
                    isProbingRef.current = false;
                    setIsProbing(false);
                    transcodeStrategyRef.current = 'passthrough';
                    setTranscodeStrategy('passthrough');
                    return;
                }

                const json = (await res.json()) as {
                    success?: boolean;
                    data?: DriveMediaProbeResult;
                };
                if (controller.signal.aborted || probeSeqRef.current !== seq) return;

                const data = json.data;
                const resolvedStrategy: DrivePlaybackStrategy =
                    data?.strategy === 'remux' || data?.strategy === 'transcode'
                        ? data.strategy
                        : 'passthrough';

                const measuredDuration =
                    data &&
                    typeof data.durationSec === 'number' &&
                    Number.isFinite(data.durationSec) &&
                    data.durationSec > 0
                        ? data.durationSec
                        : null;

                probeDurationSecRef.current = measuredDuration;
                setProbeDurationSec(measuredDuration);
                if (measuredDuration !== null) {
                    setDuration(measuredDuration);
                }

                if (resolvedStrategy === 'remux' || resolvedStrategy === 'transcode') {
                    let initialStart = 0;
                    if (
                        pendingResumeTimeRef.current !== null &&
                        pendingResumeTimeRef.current > 0
                    ) {
                        const resumePos = pendingResumeTimeRef.current;
                        pendingResumeTimeRef.current = null;
                        initialStart =
                            measuredDuration !== null && measuredDuration > 1
                                ? Math.min(resumePos, measuredDuration - 1)
                                : resumePos;
                        lastKnownTimeRef.current = initialStart;
                        setCurrentTime(initialStart);
                        setBufferedEnd(initialStart);
                    }
                    transcodeStartOffsetRef.current = initialStart;
                    setTranscodeStartSec(initialStart);
                } else {
                    transcodeStartOffsetRef.current = 0;
                    setTranscodeStartSec(0);
                }

                transcodeStrategyRef.current = resolvedStrategy;
                setTranscodeStrategy(resolvedStrategy);
                isProbingRef.current = false;
                setIsProbing(false);
                resetWatchdogForNewStream(true);
            } catch (err: unknown) {
                if (
                    controller.signal.aborted ||
                    probeSeqRef.current !== seq ||
                    (err instanceof Error && err.name === 'AbortError')
                ) {
                    return;
                }
                isProbingRef.current = false;
                setIsProbing(false);
                transcodeStrategyRef.current = 'passthrough';
                setTranscodeStrategy('passthrough');
            }
        })();

        return () => {
            controller.abort();
        };
    }, [
        isVideoProbeEligible,
        currentRawTrack?.id,
        probeTriggerNonce,
        refreshDriveTokenSilently,
        clearResumeRetryTimers,
        resetWatchdogForNewStream,
        showNotice,
    ]);

    // ─── Google Drive API 파일 목록 조회 (폴더 + 동영상 + 음악 통합 지원) ───
    const fetchDriveFiles = useCallback(
        async (
            tokenToUse: string,
            tab: DriveExplorerTab,
            folderId: string,
            searchKeyword: string
        ) => {
            if (!tokenToUse) return;
            const fetchSeq = ++driveFetchSeqRef.current;
            setIsLoadingDrive(true);
            setDriveError(null);

            try {
                const queryParts: string[] = ['trashed = false'];
                const trimmedKeyword = searchKeyword.trim().replace(/'/g, "\\'");
                const mediaOrFolderClause = `(mimeType = '${FOLDER_MIME_TYPE}' or mimeType contains 'video/' or mimeType contains 'audio/')`;

                if (trimmedKeyword) {
                    queryParts.push(`name contains '${trimmedKeyword}'`);
                    queryParts.push(mediaOrFolderClause);
                } else if (tab === 'my-drive') {
                    queryParts.push(`'${folderId}' in parents`);
                    queryParts.push(mediaOrFolderClause);
                } else if (tab === 'shared') {
                    if (folderId !== 'root') {
                        queryParts.push(`'${folderId}' in parents`);
                    } else {
                        queryParts.push('sharedWithMe = true');
                    }
                    queryParts.push(mediaOrFolderClause);
                } else if (tab === 'all-audio') {
                    queryParts.push(`mimeType contains 'audio/'`);
                } else {
                    queryParts.push(`mimeType contains 'video/'`);
                }

                const q = queryParts.join(' and ');
                const fields =
                    'nextPageToken,files(id,name,mimeType,size,thumbnailLink,iconLink,modifiedTime,videoMediaMetadata)';
                const orderBy = 'folder,name_natural';
                const baseUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
                    q
                )}&fields=${encodeURIComponent(
                    fields
                )}&orderBy=${encodeURIComponent(
                    orderBy
                )}&pageSize=1000&includeItemsFromAllDrives=true&supportsAllDrives=true`;

                let activeToken = tokenToUse;
                let hasRetriedAuth = false;
                let pageToken = '';
                const seenPageTokens = new Set<string>();
                const seenIds = new Set<string>();
                const accumulated: DriveItem[] = [];

                while (true) {
                    const pageUrl = pageToken
                        ? `${baseUrl}&pageToken=${encodeURIComponent(pageToken)}`
                        : baseUrl;

                    const response = await fetch(pageUrl, {
                        headers: {
                            Authorization: `Bearer ${activeToken}`,
                        },
                    });

                    if (!response.ok) {
                        let googleErrorMsg = '';
                        try {
                            const errJson = await response.json();
                            googleErrorMsg = errJson?.error?.message || '';
                        } catch (_) {}

                        if (response.status === 401) {
                            // 토큰이 만료된 경우 서버 refresh_token 및 브라우저 무음 GIS로 자동 갱신 후 재조회 시도
                            if (!hasRetriedAuth) {
                                const refreshedToken = await refreshDriveTokenSilently(true);
                                if (refreshedToken && refreshedToken !== activeToken) {
                                    activeToken = refreshedToken;
                                    hasRetriedAuth = true;
                                    continue;
                                }
                            }

                            if (typeof window !== 'undefined') {
                                localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
                                localStorage.removeItem(STORAGE_KEYS.TOKEN_EXPIRY);
                                sessionStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
                                sessionStorage.removeItem(STORAGE_KEYS.TOKEN_EXPIRY);
                            }
                            tokenExpiryRef.current = 0;
                            setAccessToken('');
                            throw new Error(
                                '구글 드라이브 인증 토큰을 갱신할 수 없습니다. 상단 [구글 재로그인] 버튼을 한 번 눌러주세요.'
                            );
                        }

                        if (response.status === 403) {
                            if (googleErrorMsg.toLowerCase().includes('disabled') || googleErrorMsg.toLowerCase().includes('not been used')) {
                                throw new Error(
                                    'Google Cloud Console에서 "Google Drive API"가 활성화되지 않았습니다. API 라이브러리에서 Google Drive API [사용] 버튼을 클릭해 주세요.'
                                );
                            }
                            throw new Error(
                                googleErrorMsg ||
                                '구글 드라이브 접근 권한이 없습니다. 로그인 시 "드라이브 파일 보기" 권한을 허용했는지 확인해 주세요.'
                            );
                        }

                        throw new Error(`구글 드라이브 목록 조회 실패 (HTTP ${response.status}: ${googleErrorMsg})`);
                    }

                    const data = (await response.json()) as DriveFilesListResponse;
                    if (fetchSeq !== driveFetchSeqRef.current) {
                        return;
                    }

                    for (const file of data.files || []) {
                        if (!seenIds.has(file.id)) {
                            seenIds.add(file.id);
                            accumulated.push(file);
                        }
                    }

                    const nextToken = data.nextPageToken || '';
                    if (!nextToken || seenPageTokens.has(nextToken)) {
                        break;
                    }
                    seenPageTokens.add(nextToken);
                    pageToken = nextToken;
                }

                if (fetchSeq === driveFetchSeqRef.current) {
                    setDriveItems(accumulated);
                }
            } catch (err: unknown) {
                if (fetchSeq === driveFetchSeqRef.current) {
                    const msg =
                        err instanceof Error
                            ? err.message
                            : '구글 드라이브 파일 목록을 불러오지 못했습니다.';
                    setDriveError(msg);
                }
            } finally {
                if (fetchSeq === driveFetchSeqRef.current) {
                    setIsLoadingDrive(false);
                }
            }
        },
        [refreshDriveTokenSilently]
    );

    const currentFolderId = useMemo(() => {
        const last = breadcrumbs[breadcrumbs.length - 1];
        return last ? last.id : 'root';
    }, [breadcrumbs]);

    // 모달이 열려 있고 토큰이 있을 때 탭/폴더 변경 시 자동 조회
    useEffect(() => {
        if (isPickerOpen && accessToken) {
            fetchDriveFiles(accessToken, explorerTab, currentFolderId, driveSearchQuery);
        }
    }, [isPickerOpen, accessToken, explorerTab, currentFolderId, driveSearchQuery, fetchDriveFiles]);

    // 마운트 시 서버에 저장된 영구 연결 토큰 자동 복원 + 4분 주기 선제적 백그라운드 무음 리프레시
    useEffect(() => {
        if (typeof window === 'undefined' || isAuthLoading || !user) return;

        // 1) 최초 마운트 시 서버에서 유효 토큰 & 재생목록 동기화
        refreshDriveTokenSilently(false);

        // 2) 4분마다 토큰 만료 12분 전 여부를 체크하여 팝업 없이 서버 또는 브라우저 GIS 무음 리프레시
        const timer = window.setInterval(() => {
            const now = Date.now();
            if (tokenExpiryRef.current === 0 || now >= tokenExpiryRef.current - 12 * 60 * 1000) {
                void refreshDriveTokenSilently(true);
            }
        }, 4 * 60 * 1000);

        return () => {
            window.clearInterval(timer);
        };
    }, [user, isAuthLoading, refreshDriveTokenSilently]);

    const requestGoogleDriveAuth = useCallback(
        async (forceSelectAccount: boolean) => {
            const activeClientId = (googleClientIdRef.current || googleClientId).trim();
            const activeClientSecret = (googleClientSecretRef.current || googleClientSecret).trim();
            if (!activeClientId) {
                setIsClientConfigOpen(true);
                return;
            }

            try {
                await loadGsiScript();
                const win = window as WindowWithGoogleGsi;
                const oauth2 = win.google?.accounts?.oauth2;
                if (!oauth2) {
                    showNotice('구글 OAuth 모듈을 초기화할 수 없습니다.');
                    return;
                }

                const runTokenClientFallback = () => {
                    const tokenClient = oauth2.initTokenClient({
                        client_id: activeClientId,
                        scope: DRIVE_READONLY_SCOPE,
                        callback: async (tokenResponse) => {
                            if (tokenResponse.error || !tokenResponse.access_token) {
                                const errDesc =
                                    tokenResponse.error_description || tokenResponse.error || '';
                                if (errDesc.includes('origin_mismatch') || errDesc.includes('400')) {
                                    setIsClientConfigOpen(true);
                                    showNotice(
                                        `⚠️ 구글 콘솔에 현재 도메인(${window.location.origin}) 등록이 필요합니다.`
                                    );
                                } else {
                                    setDriveError(
                                        errDesc ||
                                            '구글 드라이브 접근 권한 승인이 취소되었거나 실패했습니다.'
                                    );
                                }
                                return;
                            }
                            const expiresIn = tokenResponse.expires_in || 3500;
                            activeStreamLockRef.current = { trackId: '', retry: -1, url: '' };
                            errorRetryCountRef.current = 0;
                            consecutiveTrackSkipRef.current = 0;
                            applyNewAccessToken(tokenResponse.access_token, expiresIn);

                            // 발급된 토큰을 백엔드 DB에도 동기화하여 스트리밍 프록시가 즉시 사용하도록 보장
                            try {
                                const syncRes = await fetch(
                                    `${API_BASE_URL}/api/user/drive/oauth/exchange`,
                                    {
                                        method: 'POST',
                                        headers: { 'Content-Type': 'application/json' },
                                        credentials: 'include',
                                        keepalive: true,
                                        body: JSON.stringify({
                                            accessToken: tokenResponse.access_token,
                                            expiresIn,
                                            clientId: activeClientId,
                                            clientSecret: activeClientSecret || undefined,
                                        }),
                                    }
                                );
                                if (syncRes.ok) {
                                    const syncJson = (await syncRes.json()) as {
                                        data?: { isPermanentConnected?: boolean };
                                    };
                                    if (syncJson.data?.isPermanentConnected) {
                                        setIsPermanentConnected(true);
                                    }
                                }
                            } catch (_) {}

                            setRetryNonce((n) => n + 1);
                            setIsPickerOpen(true);
                            showNotice('구글 드라이브가 성공적으로 연결되었습니다!');
                        },
                        error_callback: (err) => {
                            const msg = err?.message || '';
                            if (
                                msg.includes('origin_mismatch') ||
                                msg.includes('400') ||
                                msg.includes('popup_closed_by_user')
                            ) {
                                showNotice(
                                    msg.includes('origin_mismatch')
                                        ? `⚠️ 구글 콘솔에 현재 도메인(${window.location.origin})을 등록해 주세요.`
                                        : msg || '구글 인증 팝업이 닫혔습니다.'
                                );
                            } else {
                                showNotice(msg || '구글 계정 인증 팝업이 닫혔거나 차단되었습니다.');
                            }
                        },
                    });

                    tokenClient.requestAccessToken({
                        prompt: forceSelectAccount ? 'select_account' : '',
                    });
                };

                // Client Secret이 로컬 또는 서버 DB에 등록된 경우: Offline Authorization Code 플로우로 영구 refresh_token 발급!
                if (
                    (activeClientSecret || hasServerClientSecretRef.current) &&
                    typeof oauth2.initCodeClient === 'function'
                ) {
                    const codeClient = oauth2.initCodeClient({
                        client_id: activeClientId,
                        scope: DRIVE_READONLY_SCOPE,
                        ux_mode: 'popup',
                        access_type: 'offline',
                        prompt: forceSelectAccount ? 'consent select_account' : 'consent',
                        callback: async (codeResponse) => {
                            if (codeResponse.error || !codeResponse.code) {
                                runTokenClientFallback();
                                return;
                            }
                            try {
                                const exRes = await fetch(
                                    `${API_BASE_URL}/api/user/drive/oauth/exchange`,
                                    {
                                        method: 'POST',
                                        headers: { 'Content-Type': 'application/json' },
                                        credentials: 'include',
                                        keepalive: true,
                                        body: JSON.stringify({
                                            code: codeResponse.code,
                                            clientId: activeClientId,
                                            clientSecret: activeClientSecret || undefined,
                                            redirectUri: 'postmessage',
                                        }),
                                    }
                                );
                                const exJson = (await exRes.json()) as {
                                    success?: boolean;
                                    data?: {
                                        accessToken?: string;
                                        expiryDate?: number;
                                        isPermanentConnected?: boolean;
                                    };
                                };
                                if (exRes.ok && exJson.success && exJson.data?.accessToken) {
                                    const remSec = exJson.data.expiryDate
                                        ? Math.max(
                                              60,
                                              Math.ceil((exJson.data.expiryDate - Date.now()) / 1000)
                                          )
                                        : 3500;
                                    activeStreamLockRef.current = { trackId: '', retry: -1, url: '' };
                                    errorRetryCountRef.current = 0;
                                    consecutiveTrackSkipRef.current = 0;
                                    applyNewAccessToken(
                                        exJson.data.accessToken,
                                        remSec,
                                        exJson.data.expiryDate
                                    );
                                    setIsPermanentConnected(Boolean(exJson.data.isPermanentConnected));
                                    setRetryNonce((n) => n + 1);
                                    setIsPickerOpen(true);
                                    showNotice(
                                        '🔒 구글 드라이브 영구 자동연결이 활성화되었습니다! (끊김 시 자동 재연결)'
                                    );
                                    return;
                                }
                                runTokenClientFallback();
                            } catch (_) {
                                runTokenClientFallback();
                            }
                        },
                        error_callback: () => {
                            runTokenClientFallback();
                        },
                    });

                    codeClient.requestCode();
                    return;
                }

                runTokenClientFallback();
            } catch (err: unknown) {
                const msg =
                    err instanceof Error
                        ? err.message
                        : '구글 드라이브 연결 중 오류가 발생했습니다.';
                showNotice(msg);
            }
        },
        [googleClientId, googleClientSecret, applyNewAccessToken, showNotice]
    );

    // ─── Google OAuth 로그인 & 드라이브 모달 열기 ───
    const connectAndOpenDrivePicker = useCallback(async () => {
        const isTokenStillValid =
            Boolean(accessToken) &&
            isDriveConnected &&
            tokenExpiryRef.current > Date.now() + 60_000;

        if (isTokenStillValid) {
            setIsPickerOpen(true);
            return;
        }

        // 팝업을 띄우기 전에 먼저 서버에 저장된 영구 refresh_token으로 무음 갱신이 가능한지 확인!
        const silentlyRefreshed = await refreshDriveTokenSilently(true);
        if (silentlyRefreshed) {
            setIsPickerOpen(true);
            return;
        }

        await requestGoogleDriveAuth(false);
    }, [accessToken, isDriveConnected, refreshDriveTokenSilently, requestGoogleDriveAuth]);

    // ─── Google 계정 강제 재인증 / 계정 전환 팝업 열기 (팝업을 닫더라도 기존 연동 상태가 끊기지 않도록 보호) ───
    const forceReconnectDrive = useCallback(async () => {
        await requestGoogleDriveAuth(true);
    }, [requestGoogleDriveAuth]);

    const saveGoogleClientId = useCallback(
        async (newClientId: string, newClientSecret?: string) => {
            const trimmedId = newClientId.trim();
            const trimmedSecret = (newClientSecret ?? googleClientSecret).trim();
            setGoogleClientId(trimmedId);
            googleClientIdRef.current = trimmedId;
            setGoogleClientSecret(trimmedSecret);
            googleClientSecretRef.current = trimmedSecret;
            if (trimmedSecret) {
                setHasServerClientSecret(true);
                hasServerClientSecretRef.current = true;
            }
            if (typeof window !== 'undefined') {
                if (trimmedId) {
                    localStorage.setItem(STORAGE_KEYS.CLIENT_ID, trimmedId);
                } else {
                    localStorage.removeItem(STORAGE_KEYS.CLIENT_ID);
                }
                if (trimmedSecret) {
                    localStorage.setItem(STORAGE_KEYS.CLIENT_SECRET, trimmedSecret);
                } else {
                    localStorage.removeItem(STORAGE_KEYS.CLIENT_SECRET);
                }
            }
            let serverPermConnected = isPermanentConnected;
            try {
                const res = await fetch(`${API_BASE_URL}/api/user/drive/config`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    keepalive: true,
                    body: JSON.stringify({
                        clientId: trimmedId,
                        clientSecret: trimmedSecret,
                    }),
                });
                if (res.ok) {
                    const json = (await res.json()) as {
                        data?: {
                            hasClientSecret?: boolean;
                            isPermanentConnected?: boolean;
                        };
                    };
                    if (json.data?.hasClientSecret !== undefined) {
                        setHasServerClientSecret(Boolean(json.data.hasClientSecret));
                        hasServerClientSecretRef.current = Boolean(json.data.hasClientSecret);
                    }
                    if (json.data?.isPermanentConnected !== undefined) {
                        serverPermConnected = Boolean(json.data.isPermanentConnected);
                        setIsPermanentConnected(serverPermConnected);
                    }
                }
            } catch (_) {}
            setIsClientConfigOpen(false);

            // Client Secret을 새로 입력했고 아직 영구 refresh_token이 발급되지 않았다면 즉시 오프라인 코드 인증 실행
            if (trimmedId && trimmedSecret && !serverPermConnected) {
                showNotice(
                    '🔒 영구 자동연결 설정이 저장되었습니다. 구글 권한 승인을 완료하면 영구 연결이 활성화됩니다.'
                );
                await requestGoogleDriveAuth(false);
                return;
            }

            showNotice(
                trimmedSecret
                    ? '🔒 구글 OAuth Client ID 및 보안 비밀번호(영구 자동연결용)가 저장되었습니다.'
                    : '구글 OAuth Client ID 설정이 저장되었습니다.'
            );
        },
        [googleClientSecret, isPermanentConnected, requestGoogleDriveAuth, showNotice]
    );

    // ─── 폴더 탐색 제어 ───
    const handleChangeExplorerTab = useCallback((tab: DriveExplorerTab) => {
        setExplorerTab(tab);
        setDriveSearchQuery('');
        if (tab === 'my-drive') {
            setBreadcrumbs([{ id: 'root', name: '내 드라이브' }]);
        } else if (tab === 'shared') {
            setBreadcrumbs([{ id: 'root', name: '공유 문서함' }]);
        } else if (tab === 'all-audio') {
            setBreadcrumbs([{ id: 'root', name: '전체 음악' }]);
        } else {
            setBreadcrumbs([{ id: 'root', name: '전체 동영상' }]);
        }
    }, []);

    const openDriveFolder = useCallback((folder: DriveItem) => {
        if (folder.mimeType !== FOLDER_MIME_TYPE) return;
        setDriveSearchQuery('');
        setBreadcrumbs((prev) => [...prev, { id: folder.id, name: folder.name }]);
    }, []);

    const navigateToBreadcrumb = useCallback((index: number) => {
        setDriveSearchQuery('');
        setBreadcrumbs((prev) => prev.slice(0, index + 1));
    }, []);

    // ─── 비디오 파일 다중 선택 & 폴더 통째로 담기 ───
    const toggleSelectDriveVideo = useCallback((item: DriveItem) => {
        if (item.mimeType === FOLDER_MIME_TYPE) return;
        setSelectedDriveMap((prev) => {
            const next = { ...prev };
            if (next[item.id]) {
                delete next[item.id];
            } else {
                next[item.id] = item;
            }
            return next;
        });
    }, []);

    const selectAllVideosInCurrentView = useCallback(() => {
        const videoItems = driveItems.filter((item) => item.mimeType !== FOLDER_MIME_TYPE);
        if (videoItems.length === 0) return;

        setSelectedDriveMap((prev) => {
            const allAlreadySelected = videoItems.every((v) => Boolean(prev[v.id]));
            const next = { ...prev };
            if (allAlreadySelected) {
                for (const v of videoItems) {
                    delete next[v.id];
                }
            } else {
                for (const v of videoItems) {
                    next[v.id] = v;
                }
            }
            return next;
        });
    }, [driveItems]);

    const clearDriveSelection = useCallback(() => {
        setSelectedDriveMap({});
    }, []);

    const convertDriveItemToPlaylistItem = useCallback(
        (item: DriveItem, folderName?: string): VideoPlaylistItem => {
            const parsedSize = item.size ? Number(item.size) : null;
            const parsedDuration = item.videoMediaMetadata?.durationMillis
                ? Number(item.videoMediaMetadata.durationMillis)
                : null;
            return {
                id: item.id,
                name: item.name,
                mimeType: item.mimeType || 'video/mp4',
                sizeBytes: Number.isFinite(parsedSize) ? parsedSize : null,
                durationMs: Number.isFinite(parsedDuration) ? parsedDuration : null,
                thumbnailUrl: item.thumbnailLink || null,
                sourceType: 'google-drive',
                streamUrl: buildStreamUrl(item.id, ''),
                folderName,
            };
        },
        []
    );

    const appendItemsToPlaylist = useCallback(
        (newItems: VideoPlaylistItem[]) => {
            if (newItems.length === 0) return;
            setPlaylist((prev) => {
                const existingIds = new Set(prev.map((p) => p.id));
                const deduped = newItems.filter((item) => !existingIds.has(item.id));
                const merged = [...prev, ...deduped];
                if (prev.length === 0 && merged.length > 0) {
                    userWantsPlayRef.current = true;
                    setIsMiniBarDismissed(false);
                    if (typeof window !== 'undefined') {
                        localStorage.setItem(STORAGE_KEYS.MINI_BAR_DISMISSED, 'false');
                    }
                    setCurrentIndex(0);
                    setIsPlaying(true);
                }
                const driveOnly = merged.filter((item) => item.sourceType === 'google-drive');
                if (driveOnly.length > 0) {
                    syncPlaylistToServer(driveOnly, false);
                }
                return merged;
            });
        },
        [syncPlaylistToServer]
    );

    const addSelectedDriveVideosToPlaylist = useCallback(() => {
        const selectedList = Object.values(selectedDriveMap);
        if (selectedList.length === 0) return;

        const currentFolderName = breadcrumbs[breadcrumbs.length - 1]?.name;
        const mapped = selectedList.map((item) =>
            convertDriveItemToPlaylistItem(item, currentFolderName)
        );
        appendItemsToPlaylist(mapped);
        setSelectedDriveMap({});
        setIsPickerOpen(false);
        showNotice(`🎵 선택한 미디어(영상·음악) ${mapped.length}개를 재생목록에 추가했습니다.`);
    }, [
        selectedDriveMap,
        breadcrumbs,
        convertDriveItemToPlaylistItem,
        appendItemsToPlaylist,
        showNotice,
    ]);

    const addEntireFolderToPlaylist = useCallback(
        async (folder: DriveItem) => {
            if (!accessToken || folder.mimeType !== FOLDER_MIME_TYPE) return;
            setIsLoadingFolderBatch(folder.id);
            try {
                const q = `'${folder.id}' in parents and trashed = false and (mimeType contains 'video/' or mimeType contains 'audio/')`;
                const fields =
                    'nextPageToken,files(id,name,mimeType,size,thumbnailLink,modifiedTime,videoMediaMetadata)';
                const baseUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
                    q
                )}&fields=${encodeURIComponent(
                    fields
                )}&orderBy=name_natural&pageSize=1000&includeItemsFromAllDrives=true&supportsAllDrives=true`;

                let activeToken = accessToken;
                let hasRetriedAuth = false;
                let pageToken = '';
                const seenPageTokens = new Set<string>();
                const seenIds = new Set<string>();
                const mediaFiles: DriveItem[] = [];

                while (true) {
                    const pageUrl = pageToken
                        ? `${baseUrl}&pageToken=${encodeURIComponent(pageToken)}`
                        : baseUrl;

                    const response = await fetch(pageUrl, {
                        headers: {
                            Authorization: `Bearer ${activeToken}`,
                        },
                    });
                    if (response.status === 401 && !hasRetriedAuth) {
                        const refreshedToken = await refreshDriveTokenSilently(true);
                        if (refreshedToken && refreshedToken !== activeToken) {
                            activeToken = refreshedToken;
                            hasRetriedAuth = true;
                            continue;
                        }
                    }
                    if (!response.ok) {
                        throw new Error(`폴더 내 미디어 조회 실패 (HTTP ${response.status})`);
                    }
                    const data = (await response.json()) as DriveFilesListResponse;
                    for (const file of data.files || []) {
                        if (!seenIds.has(file.id)) {
                            seenIds.add(file.id);
                            mediaFiles.push(file);
                        }
                    }
                    const nextToken = data.nextPageToken || '';
                    if (!nextToken || seenPageTokens.has(nextToken)) {
                        break;
                    }
                    seenPageTokens.add(nextToken);
                    pageToken = nextToken;
                }
                if (mediaFiles.length === 0) {
                    showNotice(`'${folder.name}' 폴더 안에 재생 가능한 동영상이나 음악 파일이 없습니다.`);
                    return;
                }
                const mapped = mediaFiles.map((v) =>
                    convertDriveItemToPlaylistItem(v, folder.name)
                );
                appendItemsToPlaylist(mapped);
                showNotice(
                    `📁 '${folder.name}' 폴더의 영상·음악 ${mapped.length}개를 모두 추가했습니다!`
                );
            } catch (err: unknown) {
                const msg =
                    err instanceof Error ? err.message : '폴더 내 미디어 파일을 불러오지 못했습니다.';
                showNotice(msg);
            } finally {
                setIsLoadingFolderBatch(null);
            }
        },
        [accessToken, refreshDriveTokenSilently, convertDriveItemToPlaylistItem, appendItemsToPlaylist, showNotice]
    );

    // ─── 보조 소스: 구글 드라이브 공유 링크 & 로컬 비디오/음악 파일 추가 ───
    const addDriveSharedLink = useCallback(
        (rawUrlOrId: string, customName?: string): boolean => {
            const fileId = extractDriveFileId(rawUrlOrId);
            if (!fileId) {
                showNotice('유효한 구글 드라이브 파일 공유 링크 또는 파일 ID를 입력해 주세요.');
                return false;
            }
            const label =
                customName && customName.trim()
                    ? customName.trim()
                    : `Google Drive Media (${fileId.slice(0, 8)})`;

            const newItem: VideoPlaylistItem = {
                id: fileId,
                name: label,
                mimeType: isAudioMedia('', label) ? 'audio/mpeg' : 'video/mp4',
                sizeBytes: null,
                durationMs: null,
                thumbnailUrl: null,
                sourceType: 'google-drive',
                streamUrl: buildStreamUrl(fileId, ''),
                folderName: '드라이브 링크',
            };
            appendItemsToPlaylist([newItem]);
            setIsShareLinkModalOpen(false);
            showNotice(`🔗 '${label}' 미디어가 재생목록에 추가되었습니다.`);
            return true;
        },
        [appendItemsToPlaylist, showNotice]
    );

    const handleAddLocalFiles = useCallback(
        (files: FileList | null) => {
            if (!files || files.length === 0) return;
            const added: VideoPlaylistItem[] = [];
            for (let i = 0; i < files.length; i += 1) {
                const file = files[i];
                if (!file) continue;
                const isAudio = isAudioMedia(file.type, file.name);
                const isVideo =
                    file.type.startsWith('video/') ||
                    /\.(mp4|mkv|webm|mov|avi|m4v|ts)$/i.test(file.name);
                if (!isAudio && !isVideo) continue;

                const objectUrl = URL.createObjectURL(file);
                added.push({
                    id: `local_${Date.now()}_${i}_${file.name}`,
                    name: file.name,
                    mimeType: file.type || (isAudio ? 'audio/mpeg' : 'video/mp4'),
                    sizeBytes: file.size,
                    durationMs: null,
                    thumbnailUrl: null,
                    sourceType: 'local',
                    streamUrl: objectUrl,
                    folderName: '내 기기 파일',
                });
            }
            if (added.length > 0) {
                appendItemsToPlaylist(added);
                showNotice(`💻 내 기기에서 영상·음악 파일 ${added.length}개를 불러왔습니다.`);
            }
        },
        [appendItemsToPlaylist, showNotice]
    );

    // ─── 재생목록 편집 ───
    const removePlaylistItem = useCallback(
        (id: string) => {
            playedTrackIdsRef.current.delete(id);
            if (nextShuffleTargetIdRef.current === id) {
                nextShuffleTargetIdRef.current = null;
            }
            setPlaylist((prev) => {
                const idx = prev.findIndex((item) => item.id === id);
                if (idx === -1) return prev;
                const target = prev[idx];
                if (
                    target &&
                    target.sourceType === 'local' &&
                    target.streamUrl.startsWith('blob:')
                ) {
                    URL.revokeObjectURL(target.streamUrl);
                }
                const next = prev.filter((item) => item.id !== id);
                setCurrentIndex((currIdx) => {
                    if (next.length === 0) return 0;
                    if (idx < currIdx) return Math.max(0, currIdx - 1);
                    if (currIdx >= next.length) return next.length - 1;
                    return currIdx;
                });
                const driveOnly = next.filter((item) => item.sourceType === 'google-drive');
                syncPlaylistToServer(driveOnly, true);
                return next;
            });
        },
        [syncPlaylistToServer]
    );

    const clearPlaylist = useCallback(() => {
        clearResumeRetryTimers();
        clearSeekTimers();
        pauseAllMedia();
        isSeekingRef.current = false;
        seekTargetRef.current = null;
        userWantsPlayRef.current = false;
        playedTrackIdsRef.current.clear();
        nextShuffleTargetIdRef.current = null;
        setPlaylist((prev) => {
            for (const item of prev) {
                if (item.sourceType === 'local' && item.streamUrl.startsWith('blob:')) {
                    URL.revokeObjectURL(item.streamUrl);
                }
            }
            return [];
        });
        syncPlaylistToServer([], true);
        setCurrentIndex(0);
        setIsPlaying(false);
        setCurrentTime(0);
        setDuration(0);
        setBufferedEnd(0);
        setPlayerError(null);
        setIsMiniBarDismissed(true);
        if (typeof window !== 'undefined') {
            localStorage.setItem(STORAGE_KEYS.MINI_BAR_DISMISSED, 'true');
        }
    }, [clearResumeRetryTimers, clearSeekTimers, pauseAllMedia, syncPlaylistToServer]);

    // ─── 비디오 플레이어 컨트롤 (재생/일시정지/랜덤/볼륨/진행바/전체화면) ───
    const togglePlayPause = useCallback(() => {
        const media = getActiveMedia();
        if (!media || !currentTrack) return;
        const shouldPause = !media.paused || userWantsPlayRef.current || isPlaying;
        if (shouldPause) {
            lastUserPauseAtRef.current = Date.now();
            clearResumeRetryTimers();
            clearSeekTimers();
            isSeekingRef.current = false;
            seekTargetRef.current = null;
            pendingResumeTimeRef.current = null;
            userWantsPlayRef.current = false;
            setIsPlaying(false);
            setIsBuffering(false);
            pauseAllMedia();
        } else {
            lastUserPauseAtRef.current = 0;
            playedTrackIdsRef.current.add(currentTrack.id);
            errorRetryCountRef.current = 0;
            userWantsPlayRef.current = true;
            setIsPlaying(true);
            setPlayerError(null);
            setIsMiniBarDismissed(false);
            if (typeof window !== 'undefined') {
                localStorage.setItem(STORAGE_KEYS.MINI_BAR_DISMISSED, 'false');
            }
            if (
                tokenExpiryRef.current === 0 ||
                Date.now() >= tokenExpiryRef.current - 10 * 60 * 1000
            ) {
                void refreshDriveTokenSilently(true);
            }
            if (isVideoProbeEligible && transcodeStrategyRef.current === null) {
                if (!isProbingRef.current) {
                    setProbeTriggerNonce((n) => n + 1);
                }
                return;
            }
            if (!currentTrack.streamUrl) {
                return;
            }
            resetWatchdogForNewStream(false);
            media.play().catch((err) => {
                if (err instanceof Error && err.name === 'AbortError') return;
                userWantsPlayRef.current = false;
                setIsPlaying(false);
            });
        }
    }, [
        currentTrack,
        isPlaying,
        isVideoProbeEligible,
        getActiveMedia,
        pauseAllMedia,
        clearResumeRetryTimers,
        clearSeekTimers,
        refreshDriveTokenSilently,
        resetWatchdogForNewStream,
    ]);

    const stopPlayback = useCallback(() => {
        lastUserPauseAtRef.current = Date.now();
        clearResumeRetryTimers();
        clearSeekTimers();
        isSeekingRef.current = false;
        seekTargetRef.current = null;
        userWantsPlayRef.current = false;
        pendingResumeTimeRef.current = null;
        lastKnownTimeRef.current = 0;
        transcodeStartOffsetRef.current = 0;
        setTranscodeStartSec(0);
        resetWatchdogForNewStream(true);
        setIsPlaying(false);
        setIsBuffering(false);
        setCurrentTime(0);
        setIsMiniBarDismissed(true);
        if (typeof window !== 'undefined') {
            localStorage.setItem(STORAGE_KEYS.MINI_BAR_DISMISSED, 'true');
        }
        pauseAllMedia();
        for (const el of [videoRef.current, audioRef.current]) {
            if (el && el.readyState > 0 && el.currentTime > 0) {
                try {
                    el.currentTime = 0;
                } catch (_) {}
            }
        }
    }, [clearResumeRetryTimers, clearSeekTimers, pauseAllMedia, resetWatchdogForNewStream]);

    const switchAndPlayAtIndex = useCallback(
        (targetIndex: number) => {
            const list = playlistRef.current.length > 0 ? playlistRef.current : playlist;
            if (targetIndex < 0 || targetIndex >= list.length) return;
            clearResumeRetryTimers();
            clearSeekTimers();
            probeAbortControllerRef.current?.abort();
            probeAbortControllerRef.current = null;
            lastUserPauseAtRef.current = 0;
            isSeekingRef.current = false;
            seekTargetRef.current = null;
            markTrackSwitching();
            setPlayerError(null);
            errorRetryCountRef.current = 0;
            endedTrackLockRef.current = '';
            setRetryNonce(0);
            pendingResumeTimeRef.current = null;
            lastKnownTimeRef.current = 0;
            transcodeStartOffsetRef.current = 0;
            setTranscodeStartSec(0);
            probeDurationSecRef.current = null;
            setProbeDurationSec(null);
            transcodeStrategyRef.current = null;
            setTranscodeStrategy(null);
            activeStreamLockRef.current = { trackId: '', retry: -1, url: '' };
            resetWatchdogForNewStream(true);
            setIsMiniBarDismissed(false);
            if (typeof window !== 'undefined') {
                localStorage.setItem(STORAGE_KEYS.MINI_BAR_DISMISSED, 'false');
            }
            const prevIndex = currentIndexRef.current;
            currentIndexRef.current = targetIndex;
            setCurrentIndex(targetIndex);
            setCurrentTime(0);
            setDuration(0);
            setBufferedEnd(0);

            const nextTrack = list[targetIndex];
            const nextIsAudio = nextTrack ? isAudioMedia(nextTrack.mimeType, nextTrack.name) : false;
            isCurrentRawAudioRef.current = nextIsAudio;
            if (nextTrack) {
                playedTrackIdsRef.current.add(nextTrack.id);
                if (nextShuffleTargetIdRef.current === nextTrack.id) {
                    nextShuffleTargetIdRef.current = null;
                }
            }

            const useAudioStream =
                isAudioOnlyModeRef.current || !isFullStageMountedRef.current || nextIsAudio;

            useDrivePreviewFallbackRef.current = false;
            setUseDrivePreviewFallback(false);
            setPreviewFallbackReason(null);
            userWantsPlayRef.current = true;
            setIsPlaying(true);

            const shouldAwaitProbe =
                !useAudioStream && nextTrack?.sourceType === 'google-drive';

            if (shouldAwaitProbe) {
                isProbingRef.current = true;
                setIsProbing(true);
                pauseAllMedia();
                if (videoRef.current) {
                    videoRef.current.pause();
                    if (videoRef.current.hasAttribute('src')) {
                        videoRef.current.removeAttribute('src');
                    }
                    try {
                        videoRef.current.load();
                    } catch {
                        // ignore load abort exceptions
                    }
                }
                if (prevIndex === targetIndex) {
                    setProbeTriggerNonce((n) => n + 1);
                }
            } else {
                isProbingRef.current = false;
                setIsProbing(false);
            }

            const media = useAudioStream
                ? audioRef.current || videoRef.current
                : videoRef.current;

            if (
                tokenExpiryRef.current === 0 ||
                Date.now() >= tokenExpiryRef.current - 12 * 60 * 1000
            ) {
                void refreshDriveTokenSilently(true).then((refreshedToken) => {
                    if (useDrivePreviewFallbackRef.current || isProbingRef.current) return;
                    // 만약 트랙 전환 직후 토큰이 비어있던 상태에서 새 토큰이 도착했고 아직 재생 시작 전(paused)이라면 즉시 새 토큰 URL로 재점화
                    const useAudio =
                        isAudioOnlyModeRef.current ||
                        !isFullStageMountedRef.current ||
                        (nextTrack ? isAudioMedia(nextTrack.mimeType, nextTrack.name) : false);
                    if (!useAudio && transcodeStrategyRef.current === null) return;
                    const active = useAudio
                        ? audioRef.current || videoRef.current
                        : videoRef.current;
                    if (
                        refreshedToken &&
                        userWantsPlayRef.current &&
                        currentIndexRef.current === targetIndex &&
                        active &&
                        active.paused &&
                        nextTrack
                    ) {
                        activeStreamLockRef.current = { trackId: '', retry: -1, url: '' };
                        const updatedUrl = getStreamUrlForTrack(
                            nextTrack,
                            0,
                            useAudio,
                            transcodeStrategyRef.current,
                            transcodeStartOffsetRef.current,
                            false
                        );
                        if (updatedUrl && active.getAttribute('src') !== updatedUrl) {
                            active.src = updatedUrl;
                        }
                        if (updatedUrl) {
                            active.play().catch(() => {});
                        }
                    }
                });
            }

            if (!useAudioStream && !videoRef.current) {
                pauseAllMedia();
                return;
            }

            if (media && nextTrack && !shouldAwaitProbe) {
                const nextUrl = getStreamUrlForTrack(nextTrack, 0, useAudioStream);
                if (nextUrl && media.getAttribute('src') !== nextUrl) {
                    // media.load()를 호출하지 않고 src만 교체하여 모바일 백그라운드 오디오 세션을 끊김 없이 유지
                    media.src = nextUrl;
                }
                const playPromise = media.play();
                if (playPromise && typeof playPromise.catch === 'function') {
                    playPromise.catch(() => {});
                }

                // 백그라운드(화면 잠금) 상태에서 대용량 MP4 헤더 파싱(0.8~8초) 완료 즉시 재생이 이어지도록 다중 보장 타이머 가동
                if (typeof window !== 'undefined') {
                    const delays = [150, 450, 1000, 2000, 3200, 4800, 6500, 8500];
                    for (const delay of delays) {
                        const timerId = window.setTimeout(() => {
                            if (useDrivePreviewFallbackRef.current) return;
                            const active = useAudioStream
                                ? audioRef.current || videoRef.current
                                : videoRef.current;
                            if (
                                userWantsPlayRef.current &&
                                active &&
                                active.paused
                            ) {
                                active.play().catch(() => {});
                            }
                        }, delay);
                        resumeRetryTimersRef.current.push(timerId);
                    }
                }
            }
        },
        [
            playlist,
            clearResumeRetryTimers,
            clearSeekTimers,
            pauseAllMedia,
            markTrackSwitching,
            getStreamUrlForTrack,
            refreshDriveTokenSilently,
            resetWatchdogForNewStream,
        ]
    );

    const playTrackAtIndex = useCallback(
        (index: number) => {
            switchAndPlayAtIndex(index);
        },
        [switchAndPlayAtIndex]
    );

    // ─── 이미 재생된 곡을 제외하고 미재생 곡 중에서만 랜덤 선택 (전 곡 1회 재생 완료 시 라운드 리셋) ───
    const pickRandomNextIndex = useCallback(
        (list: VideoPlaylistItem[], currentIdx: number, allowCycleReset = true): number => {
            const totalLength = list.length;
            if (totalLength <= 1) return 0;

            const currentItem = list[currentIdx];
            if (currentItem) {
                playedTrackIdsRef.current.add(currentItem.id);
            }

            // 사전 워밍업(prewarmNextTrack)에서 미리 뽑아둔 미재생 랜덤 곡이 있으면 우선 사용
            if (nextShuffleTargetIdRef.current) {
                const prewarmedIdx = list.findIndex(
                    (item, idx) =>
                        item.id === nextShuffleTargetIdRef.current &&
                        idx !== currentIdx &&
                        !playedTrackIdsRef.current.has(item.id)
                );
                nextShuffleTargetIdRef.current = null;
                if (prewarmedIdx !== -1) {
                    return prewarmedIdx;
                }
            }

            const unplayedCandidates: number[] = [];
            for (let i = 0; i < totalLength; i += 1) {
                const item = list[i];
                if (i !== currentIdx && item && !playedTrackIdsRef.current.has(item.id)) {
                    unplayedCandidates.push(i);
                }
            }

            if (unplayedCandidates.length > 0) {
                const randomPos = Math.floor(Math.random() * unplayedCandidates.length);
                return unplayedCandidates[randomPos] ?? 0;
            }

            // 목록의 모든 곡이 1번씩 재생 완료된 경우
            if (!allowCycleReset) {
                return -1;
            }

            // 새 랜덤 라운드 시작: 방금 재생된 현재 곡만 직후 연속 중복 방지를 위해 기록하고 나머지 전체를 미재생 상태로 복원
            playedTrackIdsRef.current.clear();
            if (currentItem) {
                playedTrackIdsRef.current.add(currentItem.id);
            }
            const freshCandidates: number[] = [];
            for (let i = 0; i < totalLength; i += 1) {
                if (i !== currentIdx) {
                    freshCandidates.push(i);
                }
            }
            const randomPos = Math.floor(Math.random() * freshCandidates.length);
            return freshCandidates[randomPos] ?? 0;
        },
        []
    );

    const playNext = useCallback(() => {
        const list = playlistRef.current.length > 0 ? playlistRef.current : playlist;
        if (list.length === 0) return;
        const activeIdx = currentIndexRef.current;
        const shuffleActive = isShuffleRef.current;
        const repeatActive = repeatModeRef.current;

        if (shuffleActive && list.length > 1) {
            const allowReset = repeatActive !== 'off';
            const nextIdx = pickRandomNextIndex(list, activeIdx, allowReset);
            if (nextIdx >= 0) {
                switchAndPlayAtIndex(nextIdx);
            } else {
                // 반복꺼짐(off) 상태에서 목록 내 모든 곡을 1번씩 다 재생한 경우 깔끔하게 종료
                playedTrackIdsRef.current.clear();
                nextShuffleTargetIdRef.current = null;
                userWantsPlayRef.current = false;
                setIsPlaying(false);
            }
            return;
        }

        const nextIdx = activeIdx + 1;
        if (nextIdx < list.length) {
            switchAndPlayAtIndex(nextIdx);
        } else if (repeatActive === 'all') {
            switchAndPlayAtIndex(0);
        } else {
            userWantsPlayRef.current = false;
            setIsPlaying(false);
        }
    }, [playlist, pickRandomNextIndex, switchAndPlayAtIndex]);

    const toggleShuffle = useCallback(() => {
        setIsShuffle((prev) => {
            const next = !prev;
            isShuffleRef.current = next;
            playedTrackIdsRef.current.clear();
            nextShuffleTargetIdRef.current = null;
            if (next) {
                const list = playlistRef.current;
                const currentItem = list[currentIndexRef.current];
                if (currentItem) {
                    playedTrackIdsRef.current.add(currentItem.id);
                }
            }
            if (typeof window !== 'undefined') {
                localStorage.setItem(STORAGE_KEYS.SHUFFLE, String(next));
            }
            showNotice(
                next
                    ? '🎲 랜덤 재생이 켜졌습니다. (이미 재생된 곡은 제외하고 재생됩니다)'
                    : '➡️ 순차 재생 모드로 전환되었습니다.'
            );
            return next;
        });
    }, [showNotice]);

    const cycleRepeatMode = useCallback(() => {
        setRepeatMode((prev) => {
            const next: RepeatMode = prev === 'all' ? 'one' : prev === 'one' ? 'off' : 'all';
            if (typeof window !== 'undefined') {
                localStorage.setItem(STORAGE_KEYS.REPEAT, next);
            }
            return next;
        });
    }, []);

    const handleSeekChange = useCallback(
        (newTimeSeconds: number, options?: { autoPlay?: boolean }) => {
            if (!Number.isFinite(newTimeSeconds)) return;
            const media = getActiveMedia();
            const isTranscode = isTranscodeModeActive();
            const knownDuration = isTranscode
                ? probeDurationSecRef.current && probeDurationSecRef.current > 0
                    ? probeDurationSecRef.current
                    : effectiveDuration
                : media && Number.isFinite(media.duration) && media.duration > 0
                  ? media.duration
                  : effectiveDuration;
            const clamped =
                knownDuration > 0
                    ? Math.max(0, Math.min(newTimeSeconds, knownDuration))
                    : Math.max(0, newTimeSeconds);

            lastKnownTimeRef.current = clamped;
            setCurrentTime(clamped);
            setPlayerError(null);

            const shouldAutoPlay = Boolean(options?.autoPlay);
            if (shouldAutoPlay) {
                lastUserPauseAtRef.current = 0;
                if (currentTrack) {
                    playedTrackIdsRef.current.add(currentTrack.id);
                }
                userWantsPlayRef.current = true;
                setIsPlaying(true);
                setIsMiniBarDismissed(false);
                if (typeof window !== 'undefined') {
                    localStorage.setItem(STORAGE_KEYS.MINI_BAR_DISMISSED, 'false');
                }
                if (
                    tokenExpiryRef.current === 0 ||
                    Date.now() >= tokenExpiryRef.current - 10 * 60 * 1000
                ) {
                    void refreshDriveTokenSilently(true);
                }
            }

            if (isTranscode) {
                clearSeekTimers();
                const targetStart =
                    knownDuration > 1 ? Math.min(clamped, knownDuration - 1) : clamped;
                lastKnownTimeRef.current = targetStart;
                setCurrentTime(targetStart);
                setBufferedEnd(targetStart);
                transcodeStartOffsetRef.current = targetStart;
                setTranscodeStartSec(targetStart);
                pendingResumeTimeRef.current = null;
                activeStreamLockRef.current = { trackId: '', retry: -1, url: '' };
                resetWatchdogForNewStream(false);

                if (shouldAutoPlay || userWantsPlayRef.current) {
                    isSeekingRef.current = true;
                    seekTargetRef.current = targetStart;
                    setIsBuffering(true);
                    if (typeof window !== 'undefined') {
                        seekSafetyTimerRef.current = window.setTimeout(() => {
                            if (getActiveMedia()?.seeking) return;
                            isSeekingRef.current = false;
                            seekTargetRef.current = null;
                            setIsBuffering(false);
                            seekSafetyTimerRef.current = null;
                        }, 15000);
                    }
                    if (media && currentRawTrack && !isProbingRef.current) {
                        const nextUrl = getStreamUrlForTrack(
                            currentRawTrack,
                            retryNonceRef.current,
                            false,
                            transcodeStrategyRef.current,
                            targetStart,
                            false
                        );
                        if (nextUrl && media.getAttribute('src') !== nextUrl) {
                            media.src = nextUrl;
                        }
                        media.play().catch((err) => {
                            if (err instanceof Error && err.name === 'AbortError') return;
                        });
                    }
                } else {
                    isSeekingRef.current = false;
                    seekTargetRef.current = null;
                    setIsBuffering(false);
                }
                return;
            }

            if (!media) {
                pendingResumeTimeRef.current = clamped;
                return;
            }

            clearSeekTimers();

            if (
                media.readyState === 0 ||
                !Number.isFinite(media.duration) ||
                media.duration <= 0
            ) {
                pendingResumeTimeRef.current = clamped;
                isSeekingRef.current = true;
                seekTargetRef.current = clamped;
                setIsBuffering(true);
                if (
                    media.networkState === HTMLMediaElement.NETWORK_EMPTY ||
                    media.networkState === HTMLMediaElement.NETWORK_IDLE
                ) {
                    try {
                        media.load();
                    } catch {
                        // ignore load call exceptions
                    }
                }
                if (shouldAutoPlay || userWantsPlayRef.current) {
                    media.play().catch((err) => {
                        if (err instanceof Error && err.name === 'AbortError') return;
                    });
                }
                if (typeof window !== 'undefined') {
                    seekSafetyTimerRef.current = window.setTimeout(() => {
                        if (getActiveMedia()?.seeking) return;
                        isSeekingRef.current = false;
                        seekTargetRef.current = null;
                        setIsBuffering(false);
                        seekSafetyTimerRef.current = null;
                    }, 8000);
                }
                return;
            }

            let targetSeek = clamped;
            if (media.seekable && media.seekable.length > 0) {
                const seekableEnd = media.seekable.end(media.seekable.length - 1);
                if (Number.isFinite(seekableEnd) && seekableEnd > 0) {
                    targetSeek = Math.min(clamped, seekableEnd);
                }
                pendingResumeTimeRef.current = null;
            } else if (media.seekable && media.seekable.length === 0 && clamped > 0.5) {
                pendingResumeTimeRef.current = clamped;
            }

            isSeekingRef.current = true;
            seekTargetRef.current = targetSeek;
            lastKnownTimeRef.current = targetSeek;
            setCurrentTime(targetSeek);

            if (typeof window !== 'undefined') {
                seekBufferingTimerRef.current = window.setTimeout(() => {
                    if (isSeekingRef.current) {
                        setIsBuffering(true);
                    }
                    seekBufferingTimerRef.current = null;
                }, 200);

                seekSafetyTimerRef.current = window.setTimeout(() => {
                    if (getActiveMedia()?.seeking) return;
                    isSeekingRef.current = false;
                    seekTargetRef.current = null;
                    setIsBuffering(false);
                    seekSafetyTimerRef.current = null;
                }, 8000);
            }

            try {
                media.currentTime = targetSeek;
            } catch {
                pendingResumeTimeRef.current = targetSeek;
            }

            if ((shouldAutoPlay || userWantsPlayRef.current) && media.paused) {
                media.play().catch((err) => {
                    if (err instanceof Error && err.name === 'AbortError') return;
                });
            }
        },
        [
            currentTrack,
            currentRawTrack,
            effectiveDuration,
            isTranscodeModeActive,
            getActiveMedia,
            getStreamUrlForTrack,
            clearSeekTimers,
            refreshDriveTokenSilently,
            resetWatchdogForNewStream,
        ]
    );

    const seekRelative = useCallback(
        (deltaSeconds: number) => {
            const media = getActiveMedia();
            const base =
                isSeekingRef.current && seekTargetRef.current !== null
                    ? seekTargetRef.current
                    : media
                      ? isTranscodeModeActive()
                          ? transcodeStartOffsetRef.current + media.currentTime
                          : media.currentTime
                      : currentTime;
            handleSeekChange(base + deltaSeconds);
        },
        [currentTime, getActiveMedia, handleSeekChange, isTranscodeModeActive]
    );

    const playPrev = useCallback(() => {
        const list = playlistRef.current.length > 0 ? playlistRef.current : playlist;
        if (list.length === 0) return;
        const activeIdx = currentIndexRef.current;
        const shuffleActive = isShuffleRef.current;

        const media = getActiveMedia();
        const absCur = media
            ? isTranscodeModeActive()
                ? transcodeStartOffsetRef.current + media.currentTime
                : media.currentTime
            : 0;
        if (media && absCur > 4) {
            if (isTranscodeModeActive()) {
                handleSeekChange(0, { autoPlay: userWantsPlayRef.current });
            } else {
                media.currentTime = 0;
                setCurrentTime(0);
            }
            return;
        }
        if (shuffleActive && list.length > 1) {
            const randomIdx = pickRandomNextIndex(list, activeIdx, true);
            switchAndPlayAtIndex(randomIdx);
            return;
        }
        const prevIdx = activeIdx - 1 >= 0 ? activeIdx - 1 : list.length - 1;
        switchAndPlayAtIndex(prevIdx);
    }, [
        playlist,
        getActiveMedia,
        handleSeekChange,
        isTranscodeModeActive,
        pickRandomNextIndex,
        switchAndPlayAtIndex,
    ]);

    const handleVolumeChange = useCallback((newVolume: number) => {
        const clamped = Math.max(0, Math.min(1, newVolume));
        setVolume(clamped);
        setIsMuted(clamped === 0);
        for (const el of [videoRef.current, audioRef.current]) {
            if (el) {
                el.volume = clamped;
                el.muted = clamped === 0;
            }
        }
        if (typeof window !== 'undefined') {
            localStorage.setItem(STORAGE_KEYS.VOLUME, String(clamped));
        }
    }, []);

    const toggleMute = useCallback(() => {
        setIsMuted((prev) => {
            const next = !prev;
            for (const el of [videoRef.current, audioRef.current]) {
                if (el) {
                    el.muted = next;
                }
            }
            return next;
        });
    }, []);

    const handlePlaybackRateChange = useCallback((rate: number) => {
        setPlaybackRate(rate);
        for (const el of [videoRef.current, audioRef.current]) {
            if (el) {
                el.playbackRate = rate;
            }
        }
    }, []);

    const toggleFullscreen = useCallback(async () => {
        const container = playerContainerRef.current;
        const video = videoRef.current;
        try {
            if (document.fullscreenElement) {
                await document.exitFullscreen();
            } else if (container && container.requestFullscreen) {
                await container.requestFullscreen();
            } else if (video && video.requestFullscreen) {
                await video.requestFullscreen();
            }
        } catch (_) {
            // 모바일 Safari 등 전체화면 예외 처리
        }
    }, []);

    // ─── 백그라운드 오디오 전용 모드 전환 (화면 끄고 듣기) ───
    const toggleAudioOnlyMode = useCallback(() => {
        markTrackSwitching();
        probeAbortControllerRef.current?.abort();
        probeAbortControllerRef.current = null;
        isProbingRef.current = false;
        setIsProbing(false);
        const activeBeforeToggle = getActiveMedia();
        const offsetBefore = isTranscodeModeActive() ? transcodeStartOffsetRef.current : 0;
        if (activeBeforeToggle && (activeBeforeToggle.currentTime > 0 || offsetBefore > 0)) {
            pendingResumeTimeRef.current = offsetBefore + activeBeforeToggle.currentTime;
        } else if (lastKnownTimeRef.current > 0) {
            pendingResumeTimeRef.current = lastKnownTimeRef.current;
        } else if (currentTime > 0) {
            pendingResumeTimeRef.current = currentTime;
        }
        if (userWantsPlayRef.current && typeof window !== 'undefined') {
            clearResumeRetryTimers();
            const delays = [80, 220, 500, 1100, 2000];
            for (const delay of delays) {
                const timerId = window.setTimeout(() => {
                    const active = getActiveMedia();
                    if (
                        userWantsPlayRef.current &&
                        active &&
                        active.paused
                    ) {
                        active.play().catch(() => {});
                    }
                }, delay);
                resumeRetryTimersRef.current.push(timerId);
            }
        }
        setIsAudioOnlyMode((prev) => {
            const next = !prev;
            isAudioOnlyModeRef.current = next;
            if (typeof window !== 'undefined') {
                localStorage.setItem(STORAGE_KEYS.AUDIO_ONLY, String(next));
            }
            if (next) {
                showNotice(
                    '🎧 화면 끄고 듣기(백그라운드 오디오) 모드가 켜졌습니다. 핸드폰 화면을 닫아도 끊김 없이 재생됩니다.'
                );
            } else {
                showNotice('🎬 일반 비디오 화면 모드로 전환되었습니다.');
            }
            return next;
        });
    }, [
        currentTime,
        getActiveMedia,
        isTranscodeModeActive,
        markTrackSwitching,
        clearResumeRetryTimers,
        showNotice,
    ]);

    // ─── 미니 팝업 플레이어 (Picture-in-Picture) 전환 ───
    const togglePip = useCallback(async () => {
        const video = videoRef.current as (HTMLVideoElement & {
            webkitPresentationMode?: string;
            webkitSupportsPresentationMode?: (mode: string) => boolean;
            webkitSetPresentationMode?: (mode: string) => void;
        }) | null;

        if (!video) return;

        if (isAudioOnlyMode) {
            showNotice('미니창(PIP)을 사용하려면 먼저 비디오 화면 모드로 전환해 주세요.');
            return;
        }

        try {
            if (document.pictureInPictureElement) {
                await document.exitPictureInPicture();
                setIsPipActive(false);
            } else if (typeof video.requestPictureInPicture === 'function') {
                await video.requestPictureInPicture();
                setIsPipActive(true);
            } else if (
                typeof video.webkitSupportsPresentationMode === 'function' &&
                video.webkitSupportsPresentationMode('picture-in-picture') &&
                typeof video.webkitSetPresentationMode === 'function'
            ) {
                const nextMode =
                    video.webkitPresentationMode === 'picture-in-picture'
                        ? 'inline'
                        : 'picture-in-picture';
                video.webkitSetPresentationMode(nextMode);
                setIsPipActive(nextMode === 'picture-in-picture');
            } else {
                showNotice('현재 브라우저에서는 미니 팝업(PIP) 기능을 지원하지 않습니다.');
            }
        } catch (_) {
            showNotice('미니 팝업(PIP) 모드를 실행할 수 없습니다.');
        }
    }, [isAudioOnlyMode, showNotice]);

    // ─── 현재 곡 재생 중 다음 예정 곡 사전 워밍업 & 토큰 선제 갱신 (백그라운드 곡 전환 무음 공백 제거) ───
    const prewarmNextTrack = useCallback(() => {
        if (!userWantsPlayRef.current) return;
        const list = playlistRef.current;
        if (list.length === 0) return;

        const now = Date.now();
        if (
            now - lastTokenPrecheckAtRef.current > 60_000 &&
            (tokenExpiryRef.current === 0 || now >= tokenExpiryRef.current - 15 * 60 * 1000)
        ) {
            lastTokenPrecheckAtRef.current = now;
            void refreshDriveTokenSilently(true);
        }

        if (list.length <= 1) return;

        let nextIdx = -1;
        if (isShuffleRef.current) {
            const activeIdx = currentIndexRef.current;
            const currentItem = list[activeIdx];
            if (currentItem) {
                playedTrackIdsRef.current.add(currentItem.id);
            }
            if (nextShuffleTargetIdRef.current) {
                nextIdx = list.findIndex(
                    (item, idx) =>
                        item.id === nextShuffleTargetIdRef.current &&
                        idx !== activeIdx &&
                        !playedTrackIdsRef.current.has(item.id)
                );
            }
            if (nextIdx < 0) {
                const unplayedIndices: number[] = [];
                for (let i = 0; i < list.length; i += 1) {
                    const item = list[i];
                    if (i !== activeIdx && item && !playedTrackIdsRef.current.has(item.id)) {
                        unplayedIndices.push(i);
                    }
                }
                if (unplayedIndices.length > 0) {
                    const picked =
                        unplayedIndices[Math.floor(Math.random() * unplayedIndices.length)] ?? -1;
                    nextIdx = picked;
                    nextShuffleTargetIdRef.current = list[picked]?.id || null;
                }
            }
        } else {
            nextIdx =
                currentIndexRef.current + 1 < list.length
                    ? currentIndexRef.current + 1
                    : repeatModeRef.current === 'all'
                    ? 0
                    : -1;
        }
        if (nextIdx < 0) return;
        const nextItem = list[nextIdx];
        if (!nextItem || nextItem.sourceType !== 'google-drive') return;

        const useAudio =
            isAudioOnlyMode ||
            !isFullStageMountedRef.current ||
            isAudioMedia(nextItem.mimeType, nextItem.name);
        const isTokenValid = tokenExpiryRef.current > now - 15 * 60 * 1000;
        const tokenToUse = isTokenValid ? accessTokenRef.current : '';
        const prewarmKey = `${nextItem.id}:${useAudio ? 'audio' : 'video'}:${tokenToUse.slice(-12)}`;
        if (prewarmedTrackKeyRef.current === prewarmKey) return;
        prewarmedTrackKeyRef.current = prewarmKey;

        const prewarmUrl = buildStreamUrl(nextItem.id, tokenToUse, useAudio);
        void fetch(prewarmUrl, {
            method: 'GET',
            headers: { Range: 'bytes=0-262143' },
            credentials: 'include',
        }).catch(() => {});
    }, [isAudioOnlyMode, refreshDriveTokenSilently]);

    // ─── 미디어 메타데이터 로드 및 재생 위치 복원 ───
    const handleLoadedMetadata = useCallback(
        (e: React.SyntheticEvent<HTMLMediaElement>) => {
            const media = e.currentTarget;
            const isTranscode = isTranscodeModeActive();
            const mediaDuration = Number.isFinite(media.duration) ? media.duration : 0;
            if (!isTranscode || !probeDurationSecRef.current || probeDurationSecRef.current <= 0) {
                setDuration(mediaDuration);
            }
            updateBufferedFromMedia(media);
            media.volume = volume;
            media.muted = isMuted;
            media.playbackRate = playbackRate;

            if (isTranscode) {
                clearSeekTimers();
                isSeekingRef.current = false;
                seekTargetRef.current = null;
                setIsBuffering(false);
            } else if (pendingResumeTimeRef.current !== null && pendingResumeTimeRef.current > 0) {
                const resumeTarget = pendingResumeTimeRef.current;
                pendingResumeTimeRef.current = null;
                try {
                    const bounded = Math.min(
                        resumeTarget,
                        Math.max(0, (mediaDuration || resumeTarget) - 0.25)
                    );
                    clearSeekTimers();
                    isSeekingRef.current = true;
                    seekTargetRef.current = bounded;
                    media.currentTime = bounded;
                    lastKnownTimeRef.current = bounded;
                    setCurrentTime(bounded);
                    if (typeof window !== 'undefined') {
                        seekSafetyTimerRef.current = window.setTimeout(() => {
                            if (getActiveMedia()?.seeking) return;
                            isSeekingRef.current = false;
                            seekTargetRef.current = null;
                            setIsBuffering(false);
                            seekSafetyTimerRef.current = null;
                        }, 8000);
                    }
                } catch (_) {
                    isSeekingRef.current = false;
                    seekTargetRef.current = null;
                    setIsBuffering(false);
                }
            } else {
                isSeekingRef.current = false;
                seekTargetRef.current = null;
                setIsBuffering(false);
            }

            if (userWantsPlayRef.current && !useDrivePreviewFallbackRef.current) {
                media.play().catch((err) => {
                    // 다음 곡으로 넘어갈 때 src 변경으로 인한 AbortError는 정상 동작이므로 무시
                    if (err instanceof Error && err.name === 'AbortError') return;
                    if (userWantsPlayRef.current) {
                        return;
                    }
                    setIsPlaying(false);
                });
            }
        },
        [
            volume,
            isMuted,
            playbackRate,
            isTranscodeModeActive,
            getActiveMedia,
            clearSeekTimers,
            updateBufferedFromMedia,
        ]
    );

    const handleMediaSeeking = useCallback((e: React.SyntheticEvent<HTMLMediaElement>) => {
        const media = e.currentTarget;
        if (!userWantsPlayRef.current && !isSeekingRef.current && media.paused && media.currentTime === 0) {
            return;
        }
        isSeekingRef.current = true;
        if (typeof window !== 'undefined' && seekBufferingTimerRef.current === null) {
            seekBufferingTimerRef.current = window.setTimeout(() => {
                if (isSeekingRef.current) {
                    setIsBuffering(true);
                }
                seekBufferingTimerRef.current = null;
            }, 180);
        }
    }, []);

    const handleMediaSeeked = useCallback(
        (e: React.SyntheticEvent<HTMLMediaElement>) => {
            clearSeekTimers();
            isSeekingRef.current = false;
            seekTargetRef.current = null;
            setIsBuffering(false);

            const media = e.currentTarget;
            const rawSettled = Number.isFinite(media.currentTime) ? media.currentTime : 0;
            const settled = isTranscodeModeActive()
                ? transcodeStartOffsetRef.current + rawSettled
                : rawSettled;
            lastKnownTimeRef.current = settled;
            setCurrentTime(settled);
            updateBufferedFromMedia(media);

            if (userWantsPlayRef.current && media.paused) {
                media.play().catch((err) => {
                    if (err instanceof Error && err.name === 'AbortError') return;
                });
            }
        },
        [clearSeekTimers, isTranscodeModeActive, updateBufferedFromMedia]
    );

    const handleMediaProgress = useCallback(
        (e: React.SyntheticEvent<HTMLMediaElement>) => {
            updateBufferedFromMedia(e.currentTarget);
        },
        [updateBufferedFromMedia]
    );

    const handleDurationChange = useCallback(
        (e: React.SyntheticEvent<HTMLMediaElement>) => {
            if (
                isTranscodeModeActive() &&
                probeDurationSecRef.current !== null &&
                probeDurationSecRef.current > 0
            ) {
                return;
            }
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) {
                setDuration(d);
            }
        },
        [isTranscodeModeActive]
    );

    const handleMediaPlay = useCallback(
        (e: React.SyntheticEvent<HTMLMediaElement>) => {
            const media = e.currentTarget;
            if (!userWantsPlayRef.current && Date.now() - lastUserPauseAtRef.current < 500) {
                media.pause();
                setIsPlaying(false);
                return;
            }
            if (media.paused) return;

            clearResumeRetryTimers();
            userWantsPlayRef.current = true;
            setIsMiniBarDismissed(false);
            if (typeof window !== 'undefined') {
                localStorage.setItem(STORAGE_KEYS.MINI_BAR_DISMISSED, 'false');
            }
            setIsPlaying(true);
            setPlayerError(null);

            if (typeof navigator !== 'undefined') {
                const navWithAudioSession = navigator as Navigator & {
                    audioSession?: { type: string };
                };
                if (navWithAudioSession.audioSession) {
                    try {
                        navWithAudioSession.audioSession.type = 'playback';
                    } catch (_) {}
                }
            }
        },
        [clearResumeRetryTimers]
    );

    const handleMediaPlaying = useCallback(
        (e: React.SyntheticEvent<HTMLMediaElement>) => {
            const activeItem = playlistRef.current[currentIndexRef.current];
            if (activeItem) {
                playedTrackIdsRef.current.add(activeItem.id);
            }
            if (isSeekingRef.current && !e.currentTarget.seeking) {
                clearSeekTimers();
                isSeekingRef.current = false;
                seekTargetRef.current = null;
            }
            errorRetryCountRef.current = 0;
            consecutiveTrackSkipRef.current = 0;
            lastTimeAdvancedAtRef.current = Date.now();
            setIsBuffering(false);
            setPlayerError(null);
        },
        [clearSeekTimers]
    );

    // 백그라운드(화면 잠금)에서 다음 곡 MP4 헤더 로드 완료(canplay / loadeddata / canplaythrough) 시 즉시 재생 시작 보장
    const handleMediaCanPlay = useCallback(
        (e: React.SyntheticEvent<HTMLMediaElement>) => {
            const media = e.currentTarget;
            if (isTranscodeModeActive()) {
                if (isSeekingRef.current && !media.seeking) {
                    clearSeekTimers();
                    isSeekingRef.current = false;
                    seekTargetRef.current = null;
                }
            } else if (
                pendingResumeTimeRef.current !== null &&
                media.readyState >= 2 &&
                (!media.seekable || media.seekable.length > 0)
            ) {
                const resumeTarget = pendingResumeTimeRef.current;
                pendingResumeTimeRef.current = null;
                if (Math.abs(media.currentTime - resumeTarget) > 0.5) {
                    const mediaDuration = Number.isFinite(media.duration) ? media.duration : 0;
                    const bounded =
                        mediaDuration > 0
                            ? Math.min(resumeTarget, Math.max(0, mediaDuration - 0.25))
                            : resumeTarget;
                    try {
                        clearSeekTimers();
                        isSeekingRef.current = true;
                        seekTargetRef.current = bounded;
                        media.currentTime = bounded;
                        lastKnownTimeRef.current = bounded;
                        setCurrentTime(bounded);
                    } catch {
                        isSeekingRef.current = false;
                        seekTargetRef.current = null;
                    }
                }
            }
            setIsBuffering(false);
            if (userWantsPlayRef.current && media.paused) {
                media.play().catch((err) => {
                    if (err instanceof Error && err.name === 'AbortError') return;
                });
            }
        },
        [clearSeekTimers, isTranscodeModeActive]
    );

    const handleVideoEnded = useCallback(() => {
        const list = playlistRef.current.length > 0 ? playlistRef.current : playlist;
        const activeIdx = currentIndexRef.current;
        const activeItem = list[activeIdx];
        const endLockKey = `${activeIdx}:${activeItem?.id || ''}`;

        // 동일 곡 끝부분에서 pause(조기 종료 감지)와 ended 이벤트가 연달아 발생해 2곡이 스킵되는 현상 차단
        if (endedTrackLockRef.current === endLockKey) {
            return;
        }
        endedTrackLockRef.current = endLockKey;
        if (typeof window !== 'undefined') {
            if (endedTrackLockTimerRef.current !== null) {
                window.clearTimeout(endedTrackLockTimerRef.current);
            }
            endedTrackLockTimerRef.current = window.setTimeout(() => {
                if (endedTrackLockRef.current === endLockKey) {
                    endedTrackLockRef.current = '';
                }
                endedTrackLockTimerRef.current = null;
            }, 1500);
        }

        const media = getActiveMedia();
        if (repeatModeRef.current === 'one' && media) {
            endedTrackLockRef.current = '';
            if (isTranscodeModeActive()) {
                handleSeekChange(0, { autoPlay: true });
                return;
            }
            media.currentTime = 0;
            userWantsPlayRef.current = true;
            media.play().catch((err) => {
                if (err instanceof Error && err.name === 'AbortError') return;
                setIsPlaying(false);
            });
            return;
        }
        playNext();
    }, [playlist, getActiveMedia, handleSeekChange, isTranscodeModeActive, playNext]);

    const handleTimeUpdate = useCallback(
        (e: React.SyntheticEvent<HTMLMediaElement>) => {
            const media = e.currentTarget;
            const isTranscode = isTranscodeModeActive();
            const rawMediaTime = media.currentTime || 0;
            const absTime = isTranscode
                ? transcodeStartOffsetRef.current + rawMediaTime
                : rawMediaTime;
            const probedDur = probeDurationSecRef.current;
            const mediaDur = Number.isFinite(media.duration) ? media.duration : 0;
            const d = isTranscode ? probedDur || 0 : mediaDur;

            if (!isTranscode && mediaDur > 0) {
                setDuration((prev) => (prev === mediaDur ? prev : mediaDur));
            }
            updateBufferedFromMedia(media);

            if (!isSeekingRef.current && !media.seeking) {
                lastKnownTimeRef.current = absTime;
                setCurrentTime(absTime);
                if (Math.abs(rawMediaTime - lastObservedMediaTimeRef.current) > 0.05) {
                    hasAdvancedInCurrentStreamRef.current = true;
                    lastObservedMediaTimeRef.current = rawMediaTime;
                    lastTimeAdvancedAtRef.current = Date.now();
                    if (
                        watchdogRetryCountRef.current > 0 &&
                        absTime - lastRecoveryTimeRef.current >= 3
                    ) {
                        watchdogRetryCountRef.current = 0;
                    }
                }
            }

            if (userWantsPlayRef.current && (absTime >= 8 || (d > 10 && d - absTime <= 30))) {
                prewarmNextTrack();
            }

            // 곡 최후반부에서 ended 이벤트 없이 멈춰있는 경우 다음 곡으로 인계
            // remux/transcode 모드에서는 fMP4 버퍼 진행분(media.duration)으로 인한 조기 종료를 차단하고 probeDurationSec만 비교
            if (isTranscode) {
                if (
                    userWantsPlayRef.current &&
                    !isSwitchingTrackRef.current &&
                    !isSeekingRef.current &&
                    probedDur !== null &&
                    probedDur > 5 &&
                    absTime >= probedDur - 0.5 &&
                    media.paused
                ) {
                    handleVideoEnded();
                }
            } else if (
                userWantsPlayRef.current &&
                !isSwitchingTrackRef.current &&
                !isSeekingRef.current &&
                mediaDur > 5 &&
                rawMediaTime >= mediaDur - 0.25 &&
                media.paused
            ) {
                handleVideoEnded();
            }
        },
        [isTranscodeModeActive, prewarmNextTrack, handleVideoEnded, updateBufferedFromMedia]
    );

    // 백그라운드 스트리밍 중 버퍼 지연(stalled) 또는 트랙 끝부분 도달 시 자동 복구 및 다음 곡 전환
    const handleMediaStalled = useCallback(
        (e: React.SyntheticEvent<HTMLMediaElement>) => {
            if (!userWantsPlayRef.current || isSwitchingTrackRef.current) return;
            const media = e.currentTarget;
            if (isTranscodeModeActive()) {
                const probedDur = probeDurationSecRef.current;
                const absTime = transcodeStartOffsetRef.current + (media.currentTime || 0);
                if (probedDur !== null && probedDur > 5 && absTime >= probedDur - 0.5) {
                    handleVideoEnded();
                    return;
                }
            } else if (
                media.duration > 5 &&
                Number.isFinite(media.duration) &&
                media.currentTime >= media.duration - 1.5
            ) {
                handleVideoEnded();
                return;
            }
            if (media.paused) {
                media.play().catch(() => {});
            }
        },
        [handleVideoEnded, isTranscodeModeActive]
    );

    const handleMediaError = useCallback(() => {
        setIsBuffering(false);
        if (useDrivePreviewFallbackRef.current || isProbingRef.current) return;
        const list = playlistRef.current.length > 0 ? playlistRef.current : playlist;
        const activeIdx = currentIndexRef.current;
        const activeTrack = list[activeIdx] || currentTrack;
        if (!activeTrack || !activeTrack.streamUrl) return;

        // 사용자가 재생 버튼을 누르지 않은 상태(초기 화면 진입·로그아웃 대기 상태)에서는
        // 절대 재시도하거나 다음 곡으로 자동 스킵하지 않음
        if (!userWantsPlayRef.current) {
            setIsPlaying(false);
            return;
        }

        const isVideoScreenMode =
            !isAudioOnlyModeRef.current &&
            !isCurrentRawAudioRef.current &&
            isFullStageMountedRef.current;

        if (isVideoScreenMode && activeTrack.sourceType === 'google-drive') {
            const currentStrategy = transcodeStrategyRef.current;
            const isTranscode = currentStrategy === 'remux' || currentStrategy === 'transcode';
            const mediaEl = getActiveMedia();
            const absPos = isTranscode
                ? transcodeStartOffsetRef.current + (mediaEl?.currentTime || 0) ||
                  lastKnownTimeRef.current
                : mediaEl?.currentTime || lastKnownTimeRef.current;

            if (errorRetryCountRef.current < 2) {
                errorRetryCountRef.current += 1;
                const attempt = errorRetryCountRef.current;
                if (!isTranscode && absPos > 0) {
                    pendingResumeTimeRef.current = absPos;
                }

                void (async () => {
                    if (useDrivePreviewFallbackRef.current || isProbingRef.current) return;
                    activeStreamLockRef.current = { trackId: '', retry: -1, url: '' };
                    const refreshed = await refreshDriveTokenSilently(true);
                    if (
                        playlistRef.current[currentIndexRef.current]?.id !== activeTrack.id ||
                        useDrivePreviewFallbackRef.current ||
                        isProbingRef.current
                    ) {
                        return;
                    }

                    const status = await probeDriveStreamStatus(
                        activeTrack.id,
                        refreshed || accessTokenRef.current,
                        false
                    );
                    if (
                        playlistRef.current[currentIndexRef.current]?.id !== activeTrack.id ||
                        useDrivePreviewFallbackRef.current ||
                        isProbingRef.current
                    ) {
                        return;
                    }

                    if (status === 401 || status === 403) {
                        clearResumeRetryTimers();
                        userWantsPlayRef.current = false;
                        setIsPlaying(false);
                        setPlayerError(
                            '구글 드라이브 로그인 세션이 만료되었습니다. [구글 드라이브 다시 연결] 버튼을 눌러 로그인해 주세요.'
                        );
                        showNotice('🔒 구글 드라이브 로그인이 만료되어 재생이 중지되었습니다.');
                        return;
                    }

                    window.setTimeout(() => {
                        if (
                            !userWantsPlayRef.current ||
                            useDrivePreviewFallbackRef.current ||
                            isProbingRef.current ||
                            playlistRef.current[currentIndexRef.current]?.id !== activeTrack.id
                        ) {
                            return;
                        }
                        activeStreamLockRef.current = { trackId: '', retry: -1, url: '' };
                        resetWatchdogForNewStream(false);
                        if (isTranscode) {
                            const clampedResume =
                                probeDurationSecRef.current !== null &&
                                probeDurationSecRef.current > 1
                                    ? Math.min(absPos, probeDurationSecRef.current - 1)
                                    : absPos;
                            transcodeStartOffsetRef.current = clampedResume;
                            setTranscodeStartSec(clampedResume);
                        }
                        setRetryNonce((prev) => prev + 1);
                        setIsPlaying(true);

                        const video = videoRef.current;
                        if (video) {
                            const nextUrl = getStreamUrlForTrack(
                                activeTrack,
                                attempt,
                                false,
                                currentStrategy,
                                isTranscode ? transcodeStartOffsetRef.current : 0,
                                false
                            );
                            if (nextUrl && video.getAttribute('src') !== nextUrl) {
                                video.src = nextUrl;
                            }
                            if (nextUrl) {
                                video.play().catch(() => {});
                            }
                        }
                    }, 400 * attempt);
                })();
                return;
            }

            // 2회 재시도 후에도 실패 시: 자동 iframe 전환 및 자동 다음 곡 스킵 절대 금지, 인증 확인 후 정지
            void (async () => {
                const status = await probeDriveStreamStatus(
                    activeTrack.id,
                    accessTokenRef.current,
                    false
                );
                if (
                    playlistRef.current[currentIndexRef.current]?.id !== activeTrack.id ||
                    useDrivePreviewFallbackRef.current
                ) {
                    return;
                }
                clearResumeRetryTimers();
                userWantsPlayRef.current = false;
                setIsPlaying(false);
                if (status === 401 || status === 403) {
                    setPlayerError(
                        '구글 드라이브 로그인 세션이 만료되었습니다. [구글 드라이브 다시 연결] 버튼을 눌러 로그인해 주세요.'
                    );
                    showNotice('🔒 구글 드라이브 로그인이 만료되어 재생이 중지되었습니다.');
                    return;
                }
                setPlayerError(
                    isTranscode
                        ? '변환 스트리밍 연결이 원활하지 않습니다. 다시 재생하거나 상단 [화면 안보임? 호환 재생]을 시도해 주세요.'
                        : '구글 드라이브 스트리밍 연결이 원활하지 않습니다. 다시 시도하거나 상단 [화면 안보임? 호환 재생]을 눌러 주세요.'
                );
            })();
            return;
        }

        // 1) 오디오 모드: 현재 곡 최대 2회 자동 재시도 (구글 드라이브 일시적 연결 끊김 및 서버 토큰 갱신 대응)
        if (errorRetryCountRef.current < 2) {
            errorRetryCountRef.current += 1;
            const attempt = errorRetryCountRef.current;
            if (lastKnownTimeRef.current > 0) {
                pendingResumeTimeRef.current = lastKnownTimeRef.current;
            }

            void (async () => {
                if (useDrivePreviewFallbackRef.current) return;
                activeStreamLockRef.current = { trackId: '', retry: -1, url: '' };
                const refreshed = await refreshDriveTokenSilently(true);
                const hasValidAuth =
                    Boolean(refreshed || accessTokenRef.current) &&
                    tokenExpiryRef.current > Date.now() + 15_000;

                if (!hasValidAuth && activeTrack.sourceType === 'google-drive') {
                    clearResumeRetryTimers();
                    userWantsPlayRef.current = false;
                    setIsPlaying(false);
                    setPlayerError(
                        '구글 드라이브 로그인 세션이 만료되었습니다. [구글 드라이브 다시 연결] 버튼을 눌러 로그인해 주세요.'
                    );
                    showNotice('🔒 구글 드라이브 로그인이 만료되어 재생이 중지되었습니다.');
                    return;
                }

                window.setTimeout(() => {
                    if (!userWantsPlayRef.current || useDrivePreviewFallbackRef.current) return;
                    activeStreamLockRef.current = { trackId: '', retry: -1, url: '' };
                    setRetryNonce((prev) => prev + 1);
                    setIsPlaying(true);

                    const currentItem =
                        (playlistRef.current.length > 0
                            ? playlistRef.current[currentIndexRef.current]
                            : null) || activeTrack;
                    const useAudio =
                        isAudioOnlyModeRef.current ||
                        !isFullStageMountedRef.current ||
                        isAudioMedia(currentItem.mimeType, currentItem.name);
                    const media = useAudio
                        ? audioRef.current || videoRef.current
                        : videoRef.current;
                    if (media && currentItem) {
                        const retryUrl = getStreamUrlForTrack(currentItem, attempt, useAudio);
                        if (media.getAttribute('src') !== retryUrl) {
                            media.src = retryUrl;
                        }
                        media.play().catch(() => {});

                        clearResumeRetryTimers();
                        const delays = [200, 600, 1400, 2800, 4500];
                        for (const delay of delays) {
                            const timerId = window.setTimeout(() => {
                                if (useDrivePreviewFallbackRef.current) return;
                                const active = useAudio
                                    ? audioRef.current || videoRef.current
                                    : videoRef.current;
                                if (
                                    userWantsPlayRef.current &&
                                    active &&
                                    active.paused
                                ) {
                                    active.play().catch(() => {});
                                }
                            }, delay);
                            resumeRetryTimersRef.current.push(timerId);
                        }
                    }
                }, 400 * attempt);
            })();
            return;
        }

        // 2) 오디오 모드 2회 재시도 실패 후: 실제 서버 HTTP 상태를 확인해 401/403이면 정지, 파일 오류면 다음 곡 스킵
        void (async () => {
            let probedStatus = 0;
            if (activeTrack.sourceType === 'google-drive') {
                probedStatus = await probeDriveStreamStatus(
                    activeTrack.id,
                    accessTokenRef.current,
                    true
                );
            }
            if (
                playlistRef.current[currentIndexRef.current]?.id !== activeTrack.id ||
                useDrivePreviewFallbackRef.current
            ) {
                return;
            }

            const hasValidAuthAfterRetries =
                Boolean(accessTokenRef.current) &&
                tokenExpiryRef.current > Date.now() + 15_000 &&
                probedStatus !== 401 &&
                probedStatus !== 403;
            if (!hasValidAuthAfterRetries && activeTrack.sourceType === 'google-drive') {
                clearResumeRetryTimers();
                userWantsPlayRef.current = false;
                setIsPlaying(false);
                setPlayerError(
                    '구글 드라이브 로그인 세션이 만료되었습니다. [구글 드라이브 다시 연결] 버튼을 눌러 로그인해 주세요.'
                );
                showNotice('🔒 구글 드라이브 로그인이 만료되어 재생이 중지되었습니다.');
                return;
            }

            const maxSkips = Math.min(list.length, 3);
            if (list.length > 1 && consecutiveTrackSkipRef.current < maxSkips) {
                consecutiveTrackSkipRef.current += 1;
                showNotice(`⚠️ "${activeTrack.name}" 파일 스트리밍에 실패하여 다음 곡으로 이동합니다.`);
                window.setTimeout(() => {
                    if (userWantsPlayRef.current && !useDrivePreviewFallbackRef.current) {
                        playNext();
                    }
                }, 600);
                return;
            }

            clearResumeRetryTimers();
            userWantsPlayRef.current = false;
            setIsPlaying(false);
            setPlayerError(
                '구글 드라이브 스트리밍 연결이 원활하지 않습니다. 드라이브 다시 연결 또는 파일 공유 권한을 확인해 주세요.'
            );
        })();
    }, [
        playlist,
        currentTrack,
        getActiveMedia,
        playNext,
        clearResumeRetryTimers,
        getStreamUrlForTrack,
        refreshDriveTokenSilently,
        resetWatchdogForNewStream,
        showNotice,
    ]);

    // 모바일 화면 잠금 또는 페이지 이동(DOM 언마운트) 시 강제 일시정지 방지 및 자동 백그라운드 인계
    const handleMediaPause = useCallback(
        (e: React.SyntheticEvent<HTMLMediaElement>) => {
            const media = e.currentTarget;
            if (!userWantsPlayRef.current) {
                setIsPlaying(false);
                setIsBuffering(false);
                return;
            }
            if (media.ended || isSwitchingTrackRef.current) return;

            if (isTranscodeModeActive()) {
                const probedDur = probeDurationSecRef.current;
                const absTime = transcodeStartOffsetRef.current + (media.currentTime || 0);
                if (probedDur !== null && probedDur > 5 && absTime >= probedDur - 0.5) {
                    handleVideoEnded();
                    return;
                }
            } else if (
                userWantsPlayRef.current &&
                media.duration > 5 &&
                Number.isFinite(media.duration) &&
                media.currentTime >= media.duration - 1.5
            ) {
                // 오디오 전용 MP4에서 오디오 트랙(soun)이 컨테이너 전체 길이(mvhd)보다 최대 1.5초 먼저 끝날 때 ended 대신 pause가 발생하는 경우 즉시 다음 곡으로 전환!
                handleVideoEnded();
                return;
            }

            // 다른 페이지로 이동하면서 <video> 태그가 언마운트될 때 발생하는 자동 pause 이벤트는 무시하고 재생 위치만 보존
            if (!media.isConnected) {
                if (userWantsPlayRef.current) {
                    const absTime = isTranscodeModeActive()
                        ? transcodeStartOffsetRef.current + media.currentTime
                        : media.currentTime;
                    pendingResumeTimeRef.current =
                        absTime || lastKnownTimeRef.current || currentTime;
                }
                return;
            }

            if (userWantsPlayRef.current) {
                if (
                    typeof document !== 'undefined' &&
                    document.visibilityState === 'visible' &&
                    document.pictureInPictureElement === media
                ) {
                    clearResumeRetryTimers();
                    userWantsPlayRef.current = false;
                    setIsPlaying(false);
                    return;
                }

                // 스마트폰 전원 버튼(화면 잠금) 또는 백그라운드 전환 시 OS가 강제한 일시정지 복구
                // <video>/<audio> 엘리먼트를 언마운트하지 않고 기존 미디어 인스턴스에서 즉시 재개합니다.
                userWantsPlayRef.current = true;
                setIsPlaying(true);
                media.play().catch(() => {});

                if (typeof window !== 'undefined') {
                    clearResumeRetryTimers();
                    const delays = [80, 220, 500, 1100, 2200];
                    for (const delay of delays) {
                        const timerId = window.setTimeout(() => {
                            const active = getActiveMedia();
                            if (
                                userWantsPlayRef.current &&
                                active &&
                                active.paused
                            ) {
                                active.play().catch(() => {});
                            }
                        }, delay);
                        resumeRetryTimersRef.current.push(timerId);
                    }
                }
                return;
            }

            setIsPlaying(false);
        },
        [currentTime, getActiveMedia, isTranscodeModeActive, clearResumeRetryTimers, handleVideoEnded]
    );

    // ─── 마이페이지 전체 플레이어 화면 마운트/언마운트 시 무손실 인계 ───
    const mountFullStage = useCallback(() => {
        // 오디오 전용 모드이거나 음악 파일인 경우 전역 <audio>가 언마운트 없이 그대로 재생을 유지하므로
        // pendingResumeTimeRef를 덮어쓰지 않아 다음 곡 전환 시 시크 점프 오염을 원천 차단합니다.
        if (!isAudioOnlyModeRef.current && !isCurrentRawAudioRef.current) {
            markTrackSwitching();
            probeAbortControllerRef.current?.abort();
            probeAbortControllerRef.current = null;
            isProbingRef.current = false;
            setIsProbing(false);
            const offset = isTranscodeModeActive() ? transcodeStartOffsetRef.current : 0;
            const prevTime =
                audioRef.current && audioRef.current.currentTime > 0
                    ? audioRef.current.currentTime
                    : videoRef.current && (videoRef.current.currentTime > 0 || offset > 0)
                      ? offset + videoRef.current.currentTime
                      : lastKnownTimeRef.current;
            if (prevTime > 0) {
                pendingResumeTimeRef.current = prevTime;
            }
            if (userWantsPlayRef.current && typeof window !== 'undefined') {
                clearResumeRetryTimers();
                const delays = [80, 220, 500, 1100, 2000];
                for (const delay of delays) {
                    const timerId = window.setTimeout(() => {
                        if (isProbingRef.current) return;
                        const active = getActiveMedia();
                        if (
                            userWantsPlayRef.current &&
                            active &&
                            active.paused &&
                            active.getAttribute('src')
                        ) {
                            active.play().catch(() => {});
                        }
                    }, delay);
                    resumeRetryTimersRef.current.push(timerId);
                }
            }
        }
        isFullStageMountedRef.current = true;
        setIsFullStageMounted(true);
    }, [getActiveMedia, isTranscodeModeActive, markTrackSwitching, clearResumeRetryTimers]);

    const unmountFullStage = useCallback(() => {
        if (!isAudioOnlyModeRef.current && !isCurrentRawAudioRef.current) {
            markTrackSwitching();
            probeAbortControllerRef.current?.abort();
            probeAbortControllerRef.current = null;
            isProbingRef.current = false;
            setIsProbing(false);
            const offset = isTranscodeModeActive() ? transcodeStartOffsetRef.current : 0;
            const prevTime =
                videoRef.current && (videoRef.current.currentTime > 0 || offset > 0)
                    ? offset + videoRef.current.currentTime
                    : audioRef.current && audioRef.current.currentTime > 0
                      ? audioRef.current.currentTime
                      : lastKnownTimeRef.current;
            if (prevTime > 0) {
                pendingResumeTimeRef.current = prevTime;
            }
            isFullStageMountedRef.current = false;
            if (userWantsPlayRef.current && typeof window !== 'undefined') {
                clearResumeRetryTimers();
                const delays = [80, 220, 500, 1100, 2000, 3200];
                for (const delay of delays) {
                    const timerId = window.setTimeout(() => {
                        const active = getActiveMedia();
                        if (
                            userWantsPlayRef.current &&
                            active &&
                            active.paused
                        ) {
                            active.play().catch(() => {});
                        }
                    }, delay);
                    resumeRetryTimersRef.current.push(timerId);
                }
            }
        } else {
            isFullStageMountedRef.current = false;
            const active = getActiveMedia();
            if (
                userWantsPlayRef.current &&
                active &&
                active.paused
            ) {
                active.play().catch(() => {});
            }
        }
        setIsFullStageMounted(false);
    }, [getActiveMedia, isTranscodeModeActive, markTrackSwitching, clearResumeRetryTimers]);

    const dismissMiniBar = useCallback(() => {
        lastUserPauseAtRef.current = Date.now();
        clearResumeRetryTimers();
        clearSeekTimers();
        isSeekingRef.current = false;
        seekTargetRef.current = null;
        userWantsPlayRef.current = false;
        pendingResumeTimeRef.current = null;
        lastKnownTimeRef.current = 0;
        transcodeStartOffsetRef.current = 0;
        setTranscodeStartSec(0);
        resetWatchdogForNewStream(true);
        setIsPlaying(false);
        setIsBuffering(false);
        setCurrentTime(0);
        pauseAllMedia();
        for (const el of [videoRef.current, audioRef.current]) {
            if (el && el.readyState > 0 && el.currentTime > 0) {
                try {
                    el.currentTime = 0;
                } catch (_) {}
            }
        }
        setIsMiniBarDismissed(true);
        if (typeof window !== 'undefined') {
            localStorage.setItem(STORAGE_KEYS.MINI_BAR_DISMISSED, 'true');
        }
    }, [clearResumeRetryTimers, clearSeekTimers, pauseAllMedia, resetWatchdogForNewStream]);

    // 화면 잠금(visibilitychange) 시 백그라운드 재생 보호
    useEffect(() => {
        if (typeof document === 'undefined') return;

        const handleVisibilityChange = () => {
            const media = getActiveMedia();
            if (!currentTrack) return;

            if (document.visibilityState === 'hidden') {
                wasHiddenRef.current = true;
                if (userWantsPlayRef.current) {
                    if (media && media.paused && currentTrack.streamUrl) {
                        media.play().catch(() => {});
                    }
                    if (typeof window !== 'undefined') {
                        clearResumeRetryTimers();
                        const delays = [80, 250, 600];
                        for (const delay of delays) {
                            const timerId = window.setTimeout(() => {
                                const active = getActiveMedia();
                                if (
                                    userWantsPlayRef.current &&
                                    active &&
                                    active.paused &&
                                    active.getAttribute('src')
                                ) {
                                    active.play().catch(() => {});
                                }
                            }, delay);
                            resumeRetryTimersRef.current.push(timerId);
                        }
                    }
                }
            } else if (document.visibilityState === 'visible') {
                if (wasHiddenRef.current) {
                    wasHiddenRef.current = false;
                    justReturnedFromHiddenRef.current = true;
                    lastTimeAdvancedAtRef.current = Date.now();
                    lastWatchdogTickAtRef.current = Date.now();
                }
                if (
                    tokenExpiryRef.current > 0 &&
                    Date.now() >= tokenExpiryRef.current - 15 * 60 * 1000
                ) {
                    void refreshDriveTokenSilently(true);
                }
                if (userWantsPlayRef.current && media && media.paused && currentTrack.streamUrl) {
                    media.play().catch(() => {});
                }
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [
        currentTrack,
        getActiveMedia,
        clearResumeRetryTimers,
        refreshDriveTokenSilently,
    ]);

    // ─── 스트리밍 7초(초기/시크 15초) 진행 정체(stalled) 자동 복구 워치독 ───
    useEffect(() => {
        if (typeof window === 'undefined') return;
        if (
            !isPlaying ||
            !currentTrack ||
            currentTrack.sourceType !== 'google-drive' ||
            useDrivePreviewFallback
        ) {
            return;
        }

        lastWatchdogTickAtRef.current = Date.now();

        const intervalId = window.setInterval(() => {
            if (
                !userWantsPlayRef.current ||
                isSeekingRef.current ||
                useDrivePreviewFallbackRef.current ||
                isProbingRef.current ||
                isSwitchingTrackRef.current
            ) {
                lastTimeAdvancedAtRef.current = Date.now();
                lastWatchdogTickAtRef.current = Date.now();
                return;
            }

            const now = Date.now();
            const tickDelta = now - lastWatchdogTickAtRef.current;
            lastWatchdogTickAtRef.current = now;

            if (tickDelta > 3000 || justReturnedFromHiddenRef.current) {
                justReturnedFromHiddenRef.current = false;
                lastTimeAdvancedAtRef.current = now;
                return;
            }

            const media = getActiveMedia();
            if (!media || media.paused || media.ended) {
                lastTimeAdvancedAtRef.current = now;
                return;
            }

            const curMediaTime = media.currentTime || 0;
            if (Math.abs(curMediaTime - lastObservedMediaTimeRef.current) > 0.05) {
                hasAdvancedInCurrentStreamRef.current = true;
                lastObservedMediaTimeRef.current = curMediaTime;
                lastTimeAdvancedAtRef.current = now;
                const absTime = isTranscodeModeActive()
                    ? transcodeStartOffsetRef.current + curMediaTime
                    : curMediaTime;
                if (
                    watchdogRetryCountRef.current > 0 &&
                    absTime - lastRecoveryTimeRef.current >= 3
                ) {
                    watchdogRetryCountRef.current = 0;
                }
                return;
            }

            const thresholdMs = hasAdvancedInCurrentStreamRef.current ? 7000 : 15000;
            if (now - lastTimeAdvancedAtRef.current < thresholdMs) {
                return;
            }

            const activeItem =
                playlistRef.current[currentIndexRef.current] || currentTrack;
            if (!activeItem || activeItem.sourceType !== 'google-drive') return;

            if (watchdogRetryCountRef.current >= 4) {
                clearResumeRetryTimers();
                userWantsPlayRef.current = false;
                setIsPlaying(false);
                setIsBuffering(false);
                setPlayerError(
                    '스트리밍 연결이 반복적으로 정체되어 재생을 멈췄습니다. 잠시 후 다시 재생해 주세요.'
                );
                return;
            }

            const isTranscode = isTranscodeModeActive();
            const absPos = isTranscode
                ? transcodeStartOffsetRef.current + curMediaTime
                : curMediaTime;

            watchdogRetryCountRef.current += 1;
            lastRecoveryTimeRef.current = absPos;
            lastTimeAdvancedAtRef.current = now;
            hasAdvancedInCurrentStreamRef.current = false;
            lastObservedMediaTimeRef.current = 0;

            const capturedTrackId = activeItem.id;
            const capturedStrategy = transcodeStrategyRef.current;
            const useAudio =
                isAudioOnlyModeRef.current ||
                !isFullStageMountedRef.current ||
                isAudioMedia(activeItem.mimeType, activeItem.name);

            void (async () => {
                await refreshDriveTokenSilently(true);
                if (
                    !userWantsPlayRef.current ||
                    useDrivePreviewFallbackRef.current ||
                    isProbingRef.current ||
                    playlistRef.current[currentIndexRef.current]?.id !== capturedTrackId
                ) {
                    return;
                }

                activeStreamLockRef.current = { trackId: '', retry: -1, url: '' };
                const nextAttempt = retryNonceRef.current + 1;
                setRetryNonce(nextAttempt);
                setIsBuffering(true);

                if (isTranscode) {
                    const clampedStart =
                        probeDurationSecRef.current !== null &&
                        probeDurationSecRef.current > 1
                            ? Math.min(absPos, probeDurationSecRef.current - 1)
                            : absPos;
                    transcodeStartOffsetRef.current = clampedStart;
                    setTranscodeStartSec(clampedStart);
                    const targetMedia = videoRef.current;
                    if (targetMedia) {
                        const reconnectUrl = getStreamUrlForTrack(
                            activeItem,
                            nextAttempt,
                            false,
                            capturedStrategy,
                            clampedStart,
                            false
                        );
                        if (reconnectUrl && targetMedia.getAttribute('src') !== reconnectUrl) {
                            targetMedia.src = reconnectUrl;
                        }
                        if (reconnectUrl) {
                            targetMedia.play().catch(() => {});
                        }
                    }
                } else {
                    if (absPos > 0) {
                        pendingResumeTimeRef.current = absPos;
                    }
                    const targetMedia = useAudio
                        ? audioRef.current || videoRef.current
                        : videoRef.current;
                    if (targetMedia) {
                        const reconnectUrl = getStreamUrlForTrack(
                            activeItem,
                            nextAttempt,
                            useAudio,
                            capturedStrategy,
                            0,
                            false
                        );
                        if (reconnectUrl && targetMedia.getAttribute('src') !== reconnectUrl) {
                            targetMedia.src = reconnectUrl;
                        }
                        if (reconnectUrl) {
                            targetMedia.play().catch(() => {});
                        }
                    }
                }
            })();
        }, 1000);

        return () => {
            window.clearInterval(intervalId);
        };
    }, [
        isPlaying,
        currentTrack,
        useDrivePreviewFallback,
        getActiveMedia,
        isTranscodeModeActive,
        getStreamUrlForTrack,
        refreshDriveTokenSilently,
        clearResumeRetryTimers,
    ]);

    // 트랙 변경 또는 모드/페이지 전환 시 자동 재생 및 볼륨/배속 동기화
    useEffect(() => {
        const media = getActiveMedia();
        if (!media || !currentTrack) return;

        media.volume = volume;
        media.muted = isMuted;
        media.playbackRate = playbackRate;

        if (!currentTrack.streamUrl || isProbingRef.current) {
            return;
        }

        if (userWantsPlayRef.current && media.paused) {
            media.play().catch((err) => {
                // 다음 곡 전환 시 이전 스트림 로드가 취소되면서 발생하는 AbortError는 정상 동작이므로 무시
                if (err instanceof Error && err.name === 'AbortError') return;
                if (userWantsPlayRef.current) {
                    return;
                }
                setIsPlaying(false);
            });
        } else if (!userWantsPlayRef.current && !isPlaying && !media.paused) {
            media.pause();
        }
    }, [
        currentTrack?.streamUrl,
        useAudioStreamForCurrent,
        isPlaying,
        volume,
        isMuted,
        playbackRate,
        getActiveMedia,
    ]);

    // ─── 스마트폰 잠금화면 / 블루투스 이어폰 / 차량 미디어 컨트롤러 (Media Session API) ───
    useEffect(() => {
        if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
        if (!currentTrack) {
            navigator.mediaSession.metadata = null;
            navigator.mediaSession.playbackState = 'none';
            return;
        }

        try {
            navigator.mediaSession.metadata = new MediaMetadata({
                title: currentTrack.name,
                artist: currentTrack.folderName || 'VeraNex 클라우드 플레이어',
                album: isAudioOnlyMode ? '🎧 백그라운드 오디오 모드' : 'VeraNex Drive Video',
                artwork: currentTrack.thumbnailUrl
                    ? [{ src: currentTrack.thumbnailUrl, sizes: '512x512', type: 'image/jpeg' }]
                    : [
                          {
                              src: '/icons/icon-192x192.png',
                              sizes: '192x192',
                              type: 'image/png',
                          },
                      ],
            });
        } catch (_) {
            // MediaMetadata 미지원 구형 브라우저 예외 무시
        }

        navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';

        const safeSetHandler = (
            action: MediaSessionAction,
            handler: MediaSessionActionHandler | null
        ) => {
            try {
                navigator.mediaSession.setActionHandler(action, handler);
            } catch (_) {
                // 지원하지 않는 액션 무시
            }
        };

        safeSetHandler('play', () => {
            lastUserPauseAtRef.current = 0;
            userWantsPlayRef.current = true;
            setIsPlaying(true);
            getActiveMedia()?.play().catch(() => {});
        });

        safeSetHandler('pause', () => {
            lastUserPauseAtRef.current = Date.now();
            clearResumeRetryTimers();
            userWantsPlayRef.current = false;
            setIsPlaying(false);
            pauseAllMedia();
        });

        safeSetHandler('previoustrack', () => {
            playPrev();
        });

        safeSetHandler('nexttrack', () => {
            playNext();
        });

        safeSetHandler('seekbackward', (details) => {
            seekRelative(-(details.seekOffset || 10));
        });

        safeSetHandler('seekforward', (details) => {
            seekRelative(details.seekOffset || 10);
        });

        safeSetHandler('seekto', (details) => {
            if (typeof details.seekTime === 'number') {
                handleSeekChange(details.seekTime);
            }
        });

        return () => {
            safeSetHandler('play', null);
            safeSetHandler('pause', null);
            safeSetHandler('previoustrack', null);
            safeSetHandler('nexttrack', null);
            safeSetHandler('seekbackward', null);
            safeSetHandler('seekforward', null);
            safeSetHandler('seekto', null);
        };
    }, [
        currentTrack,
        isPlaying,
        isAudioOnlyMode,
        getActiveMedia,
        pauseAllMedia,
        playPrev,
        playNext,
        seekRelative,
        handleSeekChange,
        clearResumeRetryTimers,
    ]);

    // 잠금화면 재생바(진행률) 실시간 동기화
    useEffect(() => {
        if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
        if (!('setPositionState' in navigator.mediaSession)) return;
        if (!effectiveDuration || !Number.isFinite(effectiveDuration) || effectiveDuration <= 0) {
            return;
        }

        try {
            navigator.mediaSession.setPositionState({
                duration: Math.max(0, effectiveDuration),
                playbackRate: playbackRate || 1,
                position: Math.min(Math.max(0, currentTime), effectiveDuration),
            });
        } catch (_) {
            // position 범위 오류 무시
        }
    }, [currentTime, effectiveDuration, playbackRate]);

    return {
        videoRef,
        audioRef,
        playerContainerRef,
        // Google Drive OAuth & Picker
        googleClientId,
        googleClientSecret,
        hasServerClientSecret,
        currentOrigin,
        isDriveConnected,
        isPermanentConnected,
        isPickerOpen,
        setIsPickerOpen,
        isClientConfigOpen,
        setIsClientConfigOpen,
        isShareLinkModalOpen,
        setIsShareLinkModalOpen,
        connectAndOpenDrivePicker,
        forceReconnectDrive,
        saveGoogleClientId,
        // Explorer Modal
        explorerTab,
        handleChangeExplorerTab,
        breadcrumbs,
        openDriveFolder,
        navigateToBreadcrumb,
        driveItems,
        selectedDriveMap,
        driveSearchQuery,
        setDriveSearchQuery,
        isLoadingDrive,
        isLoadingFolderBatch,
        driveError,
        toggleSelectDriveVideo,
        selectAllVideosInCurrentView,
        clearDriveSelection,
        addSelectedDriveVideosToPlaylist,
        addEntireFolderToPlaylist,
        addDriveSharedLink,
        handleAddLocalFiles,
        // Playlist & Player
        playlist,
        currentIndex,
        currentTrack,
        isCurrentTrackAudio,
        isPlaying,
        setIsPlaying,
        isShuffle,
        repeatMode,
        volume,
        isMuted,
        currentTime,
        setCurrentTime,
        duration,
        effectiveDuration,
        bufferedEnd,
        setDuration,
        playbackRate,
        isFullscreen,
        isAudioOnlyMode,
        isPipActive,
        useDrivePreviewFallback,
        previewFallbackReason,
        toggleDrivePreviewFallback,
        isFullStageMounted,
        mountFullStage,
        unmountFullStage,
        isMiniBarDismissed,
        dismissMiniBar,
        isBuffering,
        setIsBuffering,
        isProbing,
        transcodeStrategy,
        playerError,
        setPlayerError,
        toastNotice,
        togglePlayPause,
        stopPlayback,
        playTrackAtIndex,
        playNext,
        playPrev,
        toggleShuffle,
        cycleRepeatMode,
        handleSeekChange,
        seekRelative,
        handleVolumeChange,
        toggleMute,
        handlePlaybackRateChange,
        toggleFullscreen,
        toggleAudioOnlyMode,
        togglePip,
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
        removePlaylistItem,
        clearPlaylist,
    };
}
