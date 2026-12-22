import { useCallback, useEffect, useRef, useState } from 'react';

export interface UseFullscreenOptions {
  readonly initialExpanded?: boolean;
  readonly blockEscape?: boolean;
}

export interface FullscreenController {
  readonly isNativeFullscreen: boolean;
  readonly isExpanded: boolean;
  readonly isActive: boolean;
  readonly isWakeLocked: boolean;
  readonly enterFullscreen: () => Promise<void>;
  readonly exitFullscreen: () => Promise<void>;
  readonly toggleFullscreen: () => Promise<void>;
}

function getCurrentFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  if (document.fullscreenElement) return document.fullscreenElement;
  const webkitEl: unknown = Reflect.get(document, 'webkitFullscreenElement');
  return webkitEl instanceof Element ? webkitEl : null;
}

export function useFullscreen(options: UseFullscreenOptions = {}): FullscreenController {
  const { initialExpanded = false, blockEscape = false } = options;
  const [isNativeFullscreen, setIsNativeFullscreen] = useState<boolean>(() =>
    Boolean(getCurrentFullscreenElement())
  );
  const [isExpanded, setIsExpanded] = useState<boolean>(initialExpanded);
  const [isWakeLocked, setIsWakeLocked] = useState<boolean>(false);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const wasNativeRef = useRef<boolean>(Boolean(getCurrentFullscreenElement()));

  const isActive = isExpanded || isNativeFullscreen;

  const enterFullscreen = useCallback(async () => {
    setIsExpanded(true);
    if (typeof document === 'undefined') return;
    if (getCurrentFullscreenElement()) return;
    const root = document.documentElement;
    try {
      if (typeof root.requestFullscreen === 'function') {
        await root.requestFullscreen();
        return;
      }
      const webkitReq: unknown = Reflect.get(root, 'webkitRequestFullscreen');
      if (typeof webkitReq === 'function') {
        await Promise.resolve((webkitReq as () => void | Promise<void>).call(root));
      }
    } catch {
      // 팝업·iOS Safari·iframe 제한 환경에서는 뷰포트 전체화면 폴백 유지
    }
  }, []);

  const exitFullscreen = useCallback(async () => {
    setIsExpanded(false);
    if (typeof document === 'undefined') return;
    if (!getCurrentFullscreenElement()) return;
    try {
      if (typeof document.exitFullscreen === 'function') {
        await document.exitFullscreen();
        return;
      }
      const webkitExit: unknown = Reflect.get(document, 'webkitExitFullscreen');
      if (typeof webkitExit === 'function') {
        await Promise.resolve((webkitExit as () => void | Promise<void>).call(document));
      }
    } catch {
      // 이미 전체화면이 해제된 경우 무시
    }
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (isExpanded || getCurrentFullscreenElement()) {
      await exitFullscreen();
    } else {
      await enterFullscreen();
    }
  }, [enterFullscreen, exitFullscreen, isExpanded]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const syncState = () => {
      const activeNative = Boolean(getCurrentFullscreenElement());
      if (wasNativeRef.current && !activeNative) {
        setIsExpanded(false);
      }
      wasNativeRef.current = activeNative;
      setIsNativeFullscreen(activeNative);
    };

    syncState();
    document.addEventListener('fullscreenchange', syncState);
    document.addEventListener('webkitfullscreenchange', syncState);
    return () => {
      document.removeEventListener('fullscreenchange', syncState);
      document.removeEventListener('webkitfullscreenchange', syncState);
    };
  }, []);

  useEffect(() => {
    if (!isExpanded || blockEscape || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        void exitFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [blockEscape, exitFullscreen, isExpanded]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || typeof document === 'undefined') return;
    let cancelled = false;

    const releaseLock = async () => {
      const sentinel = wakeLockRef.current;
      wakeLockRef.current = null;
      if (sentinel && !sentinel.released) {
        try {
          await sentinel.release();
        } catch {
          // ignore release error
        }
      }
      if (!cancelled) {
        setIsWakeLocked(false);
      }
    };

    const requestLock = async () => {
      if (!isActive || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
      if (wakeLockRef.current && !wakeLockRef.current.released) return;
      try {
        const sentinel = await navigator.wakeLock.request('screen');
        if (cancelled) {
          await sentinel.release().catch(() => {});
          return;
        }
        wakeLockRef.current = sentinel;
        setIsWakeLocked(true);
      } catch {
        if (!cancelled) {
          setIsWakeLocked(false);
        }
      }
    };

    if (isActive) {
      void requestLock();
    } else {
      void releaseLock();
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && isActive) {
        void requestLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      void releaseLock();
    };
  }, [isActive]);

  return {
    isNativeFullscreen,
    isExpanded,
    isActive,
    isWakeLocked,
    enterFullscreen,
    exitFullscreen,
    toggleFullscreen,
  };
}
