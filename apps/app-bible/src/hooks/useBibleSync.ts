import { useCallback, useEffect, useRef, useState } from 'react';
import { createDefaultBibleState } from '../constants/paperThemes';
import type {
  BiblePaperTheme,
  BiblePersistedState,
  BibleReadingMode,
  BibleTranslationMode,
} from '../types/bible';
import {
  clearLocalStorageState,
  readLocalStorageJson,
  writeLocalStorageJson,
} from '../utils/safeStorage';

export interface DeepLinkOverrides {
  readonly bookId: number | null;
  readonly chapter: number | null;
  readonly verse: number | null;
  readonly mode: BibleReadingMode | null;
  readonly translation: BibleTranslationMode | null;
  readonly paper: BiblePaperTheme | null;
}

interface AuthMeResponse {
  readonly success?: boolean;
  readonly loggedIn?: boolean;
  readonly user?: {
    readonly id: number;
    readonly name: string;
  } | null;
}

interface StateGetApiResponse {
  readonly success: boolean;
  readonly data?: {
    readonly state: BiblePersistedState | null;
    readonly version: number;
    readonly updatedAt: string | null;
  };
}

export type SyncStatus = 'guest' | 'checking' | 'synced' | 'syncing' | 'error';

function isValidPersistedState(candidate: unknown): candidate is BiblePersistedState {
  if (typeof candidate !== 'object' || candidate === null) return false;
  const rec = candidate as Record<string, unknown>;
  return (
    rec.version === 1 &&
    typeof rec.lastPosition === 'object' &&
    rec.lastPosition !== null &&
    Array.isArray(rec.bookmarks) &&
    Array.isArray(rec.highlights) &&
    Array.isArray(rec.notes) &&
    Array.isArray(rec.planProgress) &&
    Array.isArray(rec.readChapters)
  );
}

function applyOverrides(
  base: BiblePersistedState,
  overrides: DeepLinkOverrides
): BiblePersistedState {
  const nextBookId = overrides.bookId ?? base.lastPosition.bookId;
  const nextChapter =
    overrides.chapter ?? (overrides.bookId !== null ? 1 : base.lastPosition.chapter);
  const nextVerse =
    overrides.verse ??
    (overrides.bookId !== null || overrides.chapter !== null ? 1 : base.lastPosition.verse);
  const nextMode = overrides.mode ?? base.lastPosition.mode;
  const nextTranslation = overrides.translation ?? base.lastPosition.translation;
  const nextTheme = overrides.paper ?? base.theme;

  return {
    ...base,
    theme: nextTheme,
    lastPosition: {
      bookId: nextBookId,
      chapter: nextChapter,
      verse: nextVerse,
      mode: nextMode,
      translation: nextTranslation,
    },
  };
}

export function useBibleSync(overrides: DeepLinkOverrides) {
  const overridesRef = useRef<DeepLinkOverrides>(overrides);
  overridesRef.current = overrides;

  const [state, setState] = useState<BiblePersistedState>(() => {
    const stored = readLocalStorageJson<unknown>(null);
    const base = isValidPersistedState(stored) ? stored : createDefaultBibleState();
    return applyOverrides(base, overrides);
  });

  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const [userName, setUserName] = useState<string | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState<boolean>(true);
  const [hasHydrated, setHasHydrated] = useState<boolean>(false);
  const [hydrationFailed, setHydrationFailed] = useState<boolean>(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('checking');

  const skipNextPutRef = useRef<boolean>(true);
  const putTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 마운트 시 /api/auth/me 우선 조회 → 비로그인 시 /api/bible/state 미호출(401 차단)
  useEffect(() => {
    let cancelled = false;

    const bootstrapSync = async () => {
      try {
        const authRes = await fetch('/api/auth/me', {
          method: 'GET',
          credentials: 'include',
          headers: { Accept: 'application/json' },
        });
        if (!authRes.ok) {
          if (!cancelled) {
            setIsLoggedIn(false);
            setUserName(null);
            setSyncStatus('guest');
            setIsCheckingAuth(false);
          }
          return;
        }

        const authData = (await authRes.json()) as AuthMeResponse;
        if (authData.loggedIn !== true) {
          if (!cancelled) {
            setIsLoggedIn(false);
            setUserName(null);
            setSyncStatus('guest');
            setIsCheckingAuth(false);
          }
          return;
        }

        if (!cancelled) {
          setIsLoggedIn(true);
          setUserName(authData.user?.name ?? null);
          setIsCheckingAuth(false);
          setSyncStatus('syncing');
        }

        const stateRes = await fetch('/api/bible/state', {
          method: 'GET',
          credentials: 'include',
          headers: { Accept: 'application/json' },
        });
        if (!stateRes.ok) {
          if (!cancelled) {
            setHydrationFailed(true);
            setSyncStatus('error');
          }
          return;
        }

        const stateData = (await stateRes.json()) as StateGetApiResponse;
        if (cancelled) return;

        if (stateData.success && stateData.data && stateData.data.state) {
          const merged = applyOverrides(stateData.data.state, overridesRef.current);
          skipNextPutRef.current = true;
          setState(merged);
          writeLocalStorageJson(merged);
        }
        setHasHydrated(true);
        setHydrationFailed(false);
        setSyncStatus('synced');
      } catch {
        if (!cancelled) {
          setIsCheckingAuth(false);
          setSyncStatus((prev) => (prev === 'checking' ? 'guest' : 'error'));
          setHydrationFailed((prev) => (isLoggedIn ? true : prev));
        }
      }
    };

    void bootstrapSync();

    return () => {
      cancelled = true;
      if (putTimerRef.current) {
        clearTimeout(putTimerRef.current);
        putTimerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateState = useCallback(
    (updater: (prev: BiblePersistedState) => BiblePersistedState) => {
      setState((prev) => {
        const next = {
          ...updater(prev),
          version: 1 as const,
          updatedAt: new Date().toISOString(),
        };
        writeLocalStorageJson(next);
        return next;
      });
    },
    []
  );

  // 로그인 + 하이드레이션 완료 + 실패 없음 가드 하에 800ms 디바운스 PUT
  useEffect(() => {
    if (!isLoggedIn || !hasHydrated || hydrationFailed) return;
    if (skipNextPutRef.current) {
      skipNextPutRef.current = false;
      return;
    }

    if (putTimerRef.current) clearTimeout(putTimerRef.current);
    setSyncStatus('syncing');

    putTimerRef.current = setTimeout(() => {
      putTimerRef.current = null;
      void fetch('/api/bible/state', {
        method: 'PUT',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ state }),
      })
        .then((res) => {
          setSyncStatus(res.ok ? 'synced' : 'error');
        })
        .catch(() => {
          setSyncStatus('error');
        });
    }, 800);

    return () => {
      if (putTimerRef.current) {
        clearTimeout(putTimerRef.current);
        putTimerRef.current = null;
      }
    };
  }, [hasHydrated, hydrationFailed, isLoggedIn, state]);

  const resetAllData = useCallback(async (): Promise<boolean> => {
    if (putTimerRef.current) {
      clearTimeout(putTimerRef.current);
      putTimerRef.current = null;
    }
    clearLocalStorageState();
    const fresh = createDefaultBibleState();
    skipNextPutRef.current = true;
    setState(fresh);

    if (isLoggedIn) {
      try {
        const res = await fetch('/api/bible/state/reset', {
          method: 'POST',
          credentials: 'include',
          headers: { Accept: 'application/json' },
        });
        setSyncStatus(res.ok ? 'synced' : 'error');
        return res.ok;
      } catch {
        setSyncStatus('error');
        return false;
      }
    }
    return true;
  }, [isLoggedIn]);

  return {
    state,
    updateState,
    resetAllData,
    isLoggedIn,
    userName,
    isCheckingAuth,
    syncStatus,
    hasHydrated,
    hydrationFailed,
  };
}
