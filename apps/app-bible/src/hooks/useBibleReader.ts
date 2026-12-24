import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AdjacentVersePreview,
  BibleBookData,
  BibleBookMeta,
  BibleChapterData,
  BibleCommentaryData,
  BibleFontSize,
  BibleHighlightColor,
  BiblePaperTheme,
  BiblePersistedState,
  BibleReadingMode,
  BibleStreakInfo,
  BibleTranslationMode,
  BibleVerseEntry,
  DiscoverTheme,
  DiscoverThemeVerse,
  ReadingPlan,
} from '../types/bible';
import {
  clampVerseTarget,
  loadBookData,
  loadBooksMeta,
  loadDiscoverThemes,
  loadReadingPlans,
} from '../utils/dataLoader';
import { getLocalDateString, getPreviousLocalDateString } from '../utils/safeStorage';

export interface SurroundingVerseItem {
  readonly v: number;
  readonly kr: string;
  readonly en: string;
  readonly isCurrent: boolean;
}

export interface RelatedTopicMatch {
  readonly themeId: string;
  readonly themeTitle: string;
  readonly verse: DiscoverThemeVerse;
  readonly krName: string;
}

export type TtsStatus = 'idle' | 'speaking' | 'paused';

export interface AdjacentVerseTarget {
  readonly bookId: number;
  readonly chapter: number;
  readonly verse: number;
  readonly isBookBoundary: boolean;
  readonly isChapterBoundary: boolean;
}

export function resolveAdjacentVerseTarget(
  pos: { readonly bookId: number; readonly chapter: number; readonly verse: number },
  delta: -1 | 1,
  booksMeta: readonly BibleBookMeta[]
): AdjacentVerseTarget | null {
  if (booksMeta.length === 0) return null;
  const meta = booksMeta.find((b) => b.id === pos.bookId);
  if (!meta) return null;

  const currentMaxVerse = meta.chapterVerseCounts[pos.chapter - 1] ?? 1;

  if (delta === 1) {
    if (pos.verse < currentMaxVerse) {
      return {
        bookId: pos.bookId,
        chapter: pos.chapter,
        verse: pos.verse + 1,
        isBookBoundary: false,
        isChapterBoundary: false,
      };
    }
    if (pos.chapter < meta.chapters) {
      return {
        bookId: pos.bookId,
        chapter: pos.chapter + 1,
        verse: 1,
        isBookBoundary: false,
        isChapterBoundary: true,
      };
    }
    const nextBook = booksMeta.find((b) => b.id === pos.bookId + 1);
    if (!nextBook) return null;
    return {
      bookId: nextBook.id,
      chapter: 1,
      verse: 1,
      isBookBoundary: true,
      isChapterBoundary: true,
    };
  }

  if (pos.verse > 1) {
    return {
      bookId: pos.bookId,
      chapter: pos.chapter,
      verse: pos.verse - 1,
      isBookBoundary: false,
      isChapterBoundary: false,
    };
  }
  if (pos.chapter > 1) {
    const prevChapter = pos.chapter - 1;
    const prevMaxVerse = meta.chapterVerseCounts[prevChapter - 1] ?? 1;
    return {
      bookId: pos.bookId,
      chapter: prevChapter,
      verse: prevMaxVerse,
      isBookBoundary: false,
      isChapterBoundary: true,
    };
  }
  const prevBook = booksMeta.find((b) => b.id === pos.bookId - 1);
  if (!prevBook) return null;
  const lastChapter = prevBook.chapters;
  const lastVerse = prevBook.chapterVerseCounts[lastChapter - 1] ?? 1;
  return {
    bookId: prevBook.id,
    chapter: lastChapter,
    verse: lastVerse,
    isBookBoundary: true,
    isChapterBoundary: true,
  };
}

export function buildAdjacentVersePreview(
  target: AdjacentVerseTarget | null,
  booksMeta: readonly BibleBookMeta[],
  currentBookData: BibleBookData | null,
  adjacentBookData: BibleBookData | null
): AdjacentVersePreview | null {
  if (!target) return null;
  const meta = booksMeta.find((b) => b.id === target.bookId);
  if (!meta) return null;

  const sourceBookData =
    currentBookData && currentBookData.bookId === target.bookId
      ? currentBookData
      : adjacentBookData && adjacentBookData.bookId === target.bookId
        ? adjacentBookData
        : null;

  if (!sourceBookData) return null;

  const chapterData = sourceBookData.chapters.find((c) => c.chapter === target.chapter);
  if (!chapterData) return null;

  const verseEntry = chapterData.verses.find((v) => v.v === target.verse);
  if (!verseEntry) return null;

  return {
    bookId: target.bookId,
    krName: meta.krName,
    enName: meta.enName,
    chapter: target.chapter,
    verse: target.verse,
    kr: verseEntry.kr,
    en: verseEntry.en,
    isBookBoundary: target.isBookBoundary,
    isChapterBoundary: target.isChapterBoundary,
  };
}

interface CommentaryApiResponse {
  readonly success: boolean;
  readonly data?: BibleCommentaryData;
  readonly error?: {
    readonly code: number;
    readonly message: string;
  };
}

function advanceStreak(prev: BibleStreakInfo): BibleStreakInfo {
  const today = getLocalDateString();
  if (prev.lastReadDate === today) {
    return prev;
  }
  const yesterday = getPreviousLocalDateString(today);
  const nextCurrent = prev.lastReadDate === yesterday ? prev.current + 1 : 1;
  const nextLongest = Math.max(prev.longest, nextCurrent);
  return {
    current: nextCurrent,
    longest: nextLongest,
    lastReadDate: today,
  };
}

export function useBibleReader(
  state: BiblePersistedState,
  updateState: (updater: (prev: BiblePersistedState) => BiblePersistedState) => void,
  onToast: (message: string) => void
) {
  const [booksMeta, setBooksMeta] = useState<readonly BibleBookMeta[]>([]);
  const [discoverThemes, setDiscoverThemes] = useState<readonly DiscoverTheme[]>([]);
  const [readingPlans, setReadingPlans] = useState<readonly ReadingPlan[]>([]);
  const [currentBookData, setCurrentBookData] = useState<BibleBookData | null>(null);
  const [adjacentBookCache, setAdjacentBookCache] = useState<Record<number, BibleBookData>>({});
  const [isLoadingMeta, setIsLoadingMeta] = useState<boolean>(true);
  const [isLoadingBook, setIsLoadingBook] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  // TTS state
  const [ttsStatus, setTtsStatus] = useState<TtsStatus>('idle');
  const [ttsLang, setTtsLang] = useState<'ko-KR' | 'en-US'>('ko-KR');

  // AI Commentary state
  const commentaryCacheRef = useRef<Map<string, BibleCommentaryData>>(new Map());
  const [commentaryLoading, setCommentaryLoading] = useState<boolean>(false);
  const [commentaryError, setCommentaryError] = useState<string | null>(null);
  const [commentaryData, setCommentaryData] = useState<BibleCommentaryData | null>(null);

  const pos = state.lastPosition;

  // 1. Load static metadata (books-meta, discover-curated, reading-plans)
  useEffect(() => {
    let cancelled = false;
    setIsLoadingMeta(true);
    setLoadError(null);

    Promise.all([loadBooksMeta(), loadDiscoverThemes(), loadReadingPlans()])
      .then(([meta, themes, plans]) => {
        if (cancelled) return;
        setBooksMeta(meta);
        setDiscoverThemes(themes);
        setReadingPlans(plans);
        setIsLoadingMeta(false);

        // Clamp initial position once booksMeta is loaded
        const clamped = clampVerseTarget(
          { bookId: pos.bookId, chapter: pos.chapter, verse: pos.verse },
          meta
        );
        if (
          clamped.bookId !== pos.bookId ||
          clamped.chapter !== pos.chapter ||
          clamped.verse !== pos.verse
        ) {
          updateState((prev) => ({
            ...prev,
            lastPosition: {
              ...prev.lastPosition,
              bookId: clamped.bookId,
              chapter: clamped.chapter,
              verse: clamped.verse,
            },
          }));
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg =
          err instanceof Error ? err.message : '성경 메타 데이터를 불러오는 중 오류가 발생했습니다.';
        setLoadError(msg);
        setIsLoadingMeta(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadNonce]);

  // 2. Lazy-load current book JSON
  useEffect(() => {
    let cancelled = false;
    setIsLoadingBook(true);
    setLoadError(null);

    loadBookData(pos.bookId)
      .then((book) => {
        if (cancelled) return;
        setCurrentBookData(book);
        setIsLoadingBook(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg =
          err instanceof Error ? err.message : '성경 본문 데이터를 불러오지 못했습니다.';
        setLoadError(msg);
        setIsLoadingBook(false);
      });

    return () => {
      cancelled = true;
    };
  }, [pos.bookId, reloadNonce]);

  // 3. Cleanup speechSynthesis on unmount or verse change
  const stopTts = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setTtsStatus('idle');
  }, []);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    stopTts();
    const key = `${pos.bookId}:${pos.chapter}:${pos.verse}`;
    const cached = commentaryCacheRef.current.get(key) ?? null;
    setCommentaryData(cached);
    setCommentaryError(null);
  }, [pos.bookId, pos.chapter, pos.verse, stopTts]);

  const retryLoad = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  const currentBookMeta = useMemo(
    () => booksMeta.find((b) => b.id === pos.bookId) ?? null,
    [booksMeta, pos.bookId]
  );

  const currentChapterData: BibleChapterData | null = useMemo(() => {
    if (!currentBookData) return null;
    return currentBookData.chapters.find((c) => c.chapter === pos.chapter) ?? null;
  }, [currentBookData, pos.chapter]);

  const currentVerseEntry: BibleVerseEntry | null = useMemo(() => {
    if (!currentChapterData) return null;
    return currentChapterData.verses.find((v) => v.v === pos.verse) ?? null;
  }, [currentChapterData, pos.verse]);

  const currentChapterVerseCount = useMemo(() => {
    if (currentBookMeta) {
      return currentBookMeta.chapterVerseCounts[pos.chapter - 1] ?? 1;
    }
    return currentChapterData?.verses.length ?? 0;
  }, [currentBookMeta, currentChapterData, pos.chapter]);

  // Lazy book-boundary prefetch for prev/next verse previews (never sets loadError)
  useEffect(() => {
    let cancelled = false;
    const bookIdsToPrefetch: number[] = [];

    if (pos.chapter === 1 && pos.verse === 1 && pos.bookId > 1) {
      bookIdsToPrefetch.push(pos.bookId - 1);
    }
    if (
      currentBookMeta !== null &&
      pos.chapter === currentBookMeta.chapters &&
      pos.verse === currentChapterVerseCount &&
      pos.bookId < 66
    ) {
      bookIdsToPrefetch.push(pos.bookId + 1);
    }

    for (const adjBookId of bookIdsToPrefetch) {
      if (adjacentBookCache[adjBookId]) continue;
      loadBookData(adjBookId)
        .then((book) => {
          if (cancelled) return;
          setAdjacentBookCache((prev) =>
            prev[adjBookId] ? prev : { ...prev, [adjBookId]: book }
          );
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [
    adjacentBookCache,
    currentBookMeta,
    currentChapterVerseCount,
    pos.bookId,
    pos.chapter,
    pos.verse,
    reloadNonce,
  ]);

  const prevTarget = useMemo(
    () =>
      resolveAdjacentVerseTarget(
        { bookId: pos.bookId, chapter: pos.chapter, verse: pos.verse },
        -1,
        booksMeta
      ),
    [booksMeta, pos.bookId, pos.chapter, pos.verse]
  );

  const nextTarget = useMemo(
    () =>
      resolveAdjacentVerseTarget(
        { bookId: pos.bookId, chapter: pos.chapter, verse: pos.verse },
        1,
        booksMeta
      ),
    [booksMeta, pos.bookId, pos.chapter, pos.verse]
  );

  const prevVersePreview = useMemo(
    () =>
      buildAdjacentVersePreview(
        prevTarget,
        booksMeta,
        currentBookData,
        prevTarget ? (adjacentBookCache[prevTarget.bookId] ?? null) : null
      ),
    [adjacentBookCache, booksMeta, currentBookData, prevTarget]
  );

  const nextVersePreview = useMemo(
    () =>
      buildAdjacentVersePreview(
        nextTarget,
        booksMeta,
        currentBookData,
        nextTarget ? (adjacentBookCache[nextTarget.bookId] ?? null) : null
      ),
    [adjacentBookCache, booksMeta, currentBookData, nextTarget]
  );

  const canStepPrev = prevTarget !== null;
  const canStepNext = nextTarget !== null;

  const surroundingVerses: readonly SurroundingVerseItem[] = useMemo(() => {
    if (!currentChapterData) return [];
    const list = currentChapterData.verses;
    const minV = pos.verse - 2;
    const maxV = pos.verse + 2;
    return list
      .filter((item) => item.v >= minV && item.v <= maxV)
      .map((item) => ({
        v: item.v,
        kr: item.kr,
        en: item.en,
        isCurrent: item.v === pos.verse,
      }));
  }, [currentChapterData, pos.verse]);

  const relatedTopicVerses: readonly RelatedTopicMatch[] = useMemo(() => {
    if (discoverThemes.length === 0 || booksMeta.length === 0) return [];
    const directThemes = discoverThemes.filter((theme) =>
      theme.verses.some(
        (v) => v.bookId === pos.bookId && v.chapter === pos.chapter && v.verse === pos.verse
      )
    );
    const chosenThemes =
      directThemes.length > 0
        ? directThemes
        : [discoverThemes[(pos.bookId + pos.chapter) % discoverThemes.length]];

    const matches: RelatedTopicMatch[] = [];
    for (const theme of chosenThemes) {
      for (const item of theme.verses) {
        if (
          item.bookId === pos.bookId &&
          item.chapter === pos.chapter &&
          item.verse === pos.verse
        ) {
          continue;
        }
        const meta = booksMeta.find((b) => b.id === item.bookId);
        matches.push({
          themeId: theme.id,
          themeTitle: theme.title,
          verse: item,
          krName: meta?.krName ?? `${item.bookId}권`,
        });
        if (matches.length >= 4) return matches;
      }
    }
    return matches;
  }, [booksMeta, discoverThemes, pos.bookId, pos.chapter, pos.verse]);

  const goToVerse = useCallback(
    (bookId: number, chapter: number, verse: number, modeOverride?: BibleReadingMode) => {
      updateState((prev) => {
        const target =
          booksMeta.length > 0
            ? clampVerseTarget({ bookId, chapter, verse }, booksMeta)
            : { bookId, chapter, verse };
        return {
          ...prev,
          lastPosition: {
            ...prev.lastPosition,
            bookId: target.bookId,
            chapter: target.chapter,
            verse: target.verse,
            mode: modeOverride ?? prev.lastPosition.mode,
          },
        };
      });
    },
    [booksMeta, updateState]
  );

  const stepVerse = useCallback(
    (delta: -1 | 1) => {
      if (booksMeta.length === 0) return;
      const meta = booksMeta.find((b) => b.id === pos.bookId);
      if (!meta) return;

      const currentMaxVerse = meta.chapterVerseCounts[pos.chapter - 1] ?? 1;
      if (delta === 1) {
        if (pos.verse < currentMaxVerse) {
          goToVerse(pos.bookId, pos.chapter, pos.verse + 1);
          return;
        }
        if (pos.chapter < meta.chapters) {
          goToVerse(pos.bookId, pos.chapter + 1, 1);
          return;
        }
        const nextBook = booksMeta.find((b) => b.id === pos.bookId + 1);
        if (nextBook) {
          goToVerse(nextBook.id, 1, 1);
          onToast(`${nextBook.krName} 1장으로 이동했습니다.`);
        } else {
          onToast('성경의 마지막 구절(요한계시록 22장 21절)입니다.');
        }
        return;
      }

      if (pos.verse > 1) {
        goToVerse(pos.bookId, pos.chapter, pos.verse - 1);
        return;
      }
      if (pos.chapter > 1) {
        const prevChapter = pos.chapter - 1;
        const prevMaxVerse = meta.chapterVerseCounts[prevChapter - 1] ?? 1;
        goToVerse(pos.bookId, prevChapter, prevMaxVerse);
        return;
      }
      const prevBook = booksMeta.find((b) => b.id === pos.bookId - 1);
      if (prevBook) {
        const lastCh = prevBook.chapters;
        const lastV = prevBook.chapterVerseCounts[lastCh - 1] ?? 1;
        goToVerse(prevBook.id, lastCh, lastV);
        onToast(`${prevBook.krName} ${lastCh}장으로 이동했습니다.`);
      } else {
        onToast('성경의 첫 구절(창세기 1장 1절)입니다.');
      }
    },
    [booksMeta, goToVerse, onToast, pos.bookId, pos.chapter, pos.verse]
  );

  const stepChapter = useCallback(
    (delta: -1 | 1) => {
      if (booksMeta.length === 0) return;
      const meta = booksMeta.find((b) => b.id === pos.bookId);
      if (!meta) return;

      if (delta === 1) {
        if (pos.chapter < meta.chapters) {
          goToVerse(pos.bookId, pos.chapter + 1, 1);
        } else {
          const nextBook = booksMeta.find((b) => b.id === pos.bookId + 1);
          if (nextBook) {
            goToVerse(nextBook.id, 1, 1);
          } else {
            onToast('요한계시록 마지막 장입니다.');
          }
        }
      } else if (pos.chapter > 1) {
        goToVerse(pos.bookId, pos.chapter - 1, 1);
      } else {
        const prevBook = booksMeta.find((b) => b.id === pos.bookId - 1);
        if (prevBook) {
          goToVerse(prevBook.id, prevBook.chapters, 1);
        } else {
          onToast('창세기 1장입니다.');
        }
      }
    },
    [booksMeta, goToVerse, onToast, pos.bookId, pos.chapter]
  );

  const setTranslation = useCallback(
    (translation: BibleTranslationMode) => {
      updateState((prev) => ({
        ...prev,
        lastPosition: { ...prev.lastPosition, translation },
      }));
    },
    [updateState]
  );

  const setReadingMode = useCallback(
    (mode: BibleReadingMode) => {
      updateState((prev) => ({
        ...prev,
        lastPosition: { ...prev.lastPosition, mode },
      }));
    },
    [updateState]
  );

  const setPaperTheme = useCallback(
    (theme: BiblePaperTheme) => {
      updateState((prev) => ({ ...prev, theme }));
    },
    [updateState]
  );

  const setFontSize = useCallback(
    (fontSize: BibleFontSize) => {
      updateState((prev) => ({ ...prev, fontSize }));
    },
    [updateState]
  );

  const toggleBookmark = useCallback(
    (bookId = pos.bookId, chapter = pos.chapter, verse = pos.verse) => {
      const exists = state.bookmarks.some(
        (b) => b.bookId === bookId && b.chapter === chapter && b.verse === verse
      );
      updateState((prev) => {
        const already = prev.bookmarks.some(
          (b) => b.bookId === bookId && b.chapter === chapter && b.verse === verse
        );
        if (already) {
          return {
            ...prev,
            bookmarks: prev.bookmarks.filter(
              (b) => !(b.bookId === bookId && b.chapter === chapter && b.verse === verse)
            ),
          };
        }
        return {
          ...prev,
          bookmarks: [
            {
              id: `bm-${bookId}-${chapter}-${verse}-${Date.now()}`,
              bookId,
              chapter,
              verse,
              createdAt: new Date().toISOString(),
            },
            ...prev.bookmarks,
          ],
        };
      });
      onToast(exists ? '북마크를 해제했습니다.' : '내 보관함에 말씀을 북마크했습니다.');
    },
    [onToast, pos.bookId, pos.chapter, pos.verse, state.bookmarks, updateState]
  );

  const setHighlight = useCallback(
    (
      color: BibleHighlightColor | null,
      bookId = pos.bookId,
      chapter = pos.chapter,
      verse = pos.verse
    ) => {
      updateState((prev) => {
        const filtered = prev.highlights.filter(
          (h) => !(h.bookId === bookId && h.chapter === chapter && h.verse === verse)
        );
        if (!color) {
          return { ...prev, highlights: filtered };
        }
        return {
          ...prev,
          highlights: [
            {
              id: `hl-${bookId}-${chapter}-${verse}`,
              bookId,
              chapter,
              verse,
              color,
              updatedAt: new Date().toISOString(),
            },
            ...filtered,
          ],
        };
      });
      onToast(color ? '형광펜으로 말씀을 표시했습니다.' : '형광펜 표시를 지웠습니다.');
    },
    [onToast, pos.bookId, pos.chapter, pos.verse, updateState]
  );

  const saveNote = useCallback(
    (
      rawText: string,
      bookId = pos.bookId,
      chapter = pos.chapter,
      verse = pos.verse
    ) => {
      const cleaned = rawText.trim().slice(0, 2000);
      if (!cleaned) return;
      updateState((prev) => {
        const filtered = prev.notes.filter(
          (n) => !(n.bookId === bookId && n.chapter === chapter && n.verse === verse)
        );
        return {
          ...prev,
          notes: [
            {
              id: `note-${bookId}-${chapter}-${verse}`,
              bookId,
              chapter,
              verse,
              text: cleaned,
              updatedAt: new Date().toISOString(),
            },
            ...filtered,
          ],
        };
      });
      onToast('묵상 노트를 저장했습니다.');
    },
    [onToast, pos.bookId, pos.chapter, pos.verse, updateState]
  );

  const deleteNote = useCallback(
    (bookId = pos.bookId, chapter = pos.chapter, verse = pos.verse) => {
      updateState((prev) => ({
        ...prev,
        notes: prev.notes.filter(
          (n) => !(n.bookId === bookId && n.chapter === chapter && n.verse === verse)
        ),
      }));
      onToast('묵상 노트를 삭제했습니다.');
    },
    [onToast, pos.bookId, pos.chapter, pos.verse, updateState]
  );

  const toggleChapterRead = useCallback(
    (bookId = pos.bookId, chapter = pos.chapter) => {
      const key = `${bookId}:${chapter}`;
      const wasRead = state.readChapters.includes(key);
      updateState((prev) => {
        const exists = prev.readChapters.includes(key);
        const nextChapters = exists
          ? prev.readChapters.filter((k) => k !== key)
          : [...prev.readChapters, key];
        return {
          ...prev,
          readChapters: nextChapters,
          streak: exists ? prev.streak : advanceStreak(prev.streak),
        };
      });
      onToast(
        wasRead
          ? `${chapter}장 완독 체크를 해제했습니다.`
          : `${chapter}장 통독 완료! 연속 읽기 기록에 반영되었습니다.`
      );
    },
    [onToast, pos.bookId, pos.chapter, state.readChapters, updateState]
  );

  const togglePlanDay = useCallback(
    (planId: string, day: number) => {
      const nowIso = new Date().toISOString();
      updateState((prev) => {
        const existing = prev.planProgress.find((p) => p.planId === planId);
        const currentDays = existing ? existing.completedDays : [];
        const hasDay = currentDays.includes(day);
        const nextDays = hasDay
          ? currentDays.filter((d) => d !== day)
          : [...currentDays, day].sort((a, b) => a - b);

        const nextEntry = {
          planId,
          completedDays: nextDays,
          startedAt: existing?.startedAt ?? nowIso,
          updatedAt: nowIso,
        };
        const others = prev.planProgress.filter((p) => p.planId !== planId);
        return {
          ...prev,
          planProgress: [nextEntry, ...others],
          streak: hasDay ? prev.streak : advanceStreak(prev.streak),
        };
      });
    },
    [updateState]
  );

  const speakVerse = useCallback(
    (langOverride?: 'ko-KR' | 'en-US') => {
      if (!currentVerseEntry) return;
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        onToast('이 브라우저는 음성 낭독(TTS)을 지원하지 않습니다.');
        return;
      }

      const chosenLang: 'ko-KR' | 'en-US' =
        langOverride ?? (pos.translation === 'en' ? 'en-US' : 'ko-KR');

      window.speechSynthesis.cancel();
      const textToSpeak =
        chosenLang === 'en-US' ? currentVerseEntry.en : currentVerseEntry.kr;
      const utterance = new SpeechSynthesisUtterance(textToSpeak);
      utterance.lang = chosenLang;
      utterance.rate = chosenLang === 'ko-KR' ? 0.96 : 0.92;
      utterance.onend = () => setTtsStatus('idle');
      utterance.onerror = () => setTtsStatus('idle');

      setTtsLang(chosenLang);
      setTtsStatus('speaking');
      window.speechSynthesis.speak(utterance);
    },
    [currentVerseEntry, onToast, pos.translation]
  );

  const togglePauseTts = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (ttsStatus === 'speaking') {
      window.speechSynthesis.pause();
      setTtsStatus('paused');
    } else if (ttsStatus === 'paused') {
      window.speechSynthesis.resume();
      setTtsStatus('speaking');
    }
  }, [ttsStatus]);

  const fetchCommentary = useCallback(
    async (bookId = pos.bookId, chapter = pos.chapter, verse = pos.verse) => {
      const key = `${bookId}:${chapter}:${verse}`;
      const cached = commentaryCacheRef.current.get(key);
      if (cached) {
        setCommentaryData(cached);
        setCommentaryError(null);
        return;
      }

      setCommentaryLoading(true);
      setCommentaryError(null);
      try {
        const res = await fetch('/api/bible/commentary', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({ bookId, chapter, verse }),
        });

        const body = (await res.json().catch(() => null)) as CommentaryApiResponse | null;
        if (!res.ok || !body || !body.success || !body.data) {
          const message =
            body?.error?.message ||
            (res.status === 503
              ? 'AI 해설 서비스가 아직 구성되지 않았습니다. 잠시 후 다시 시도해 주세요.'
              : res.status === 429
                ? '단시간 요청이 많습니다. 잠시 후 다시 시도해 주세요.'
                : `AI 해설을 불러오지 못했습니다 (HTTP ${res.status}).`);
          setCommentaryError(message);
          return;
        }

        commentaryCacheRef.current.set(key, body.data);
        setCommentaryData(body.data);
      } catch {
        setCommentaryError('네트워크 연결을 확인한 뒤 다시 시도해 주세요.');
      } finally {
        setCommentaryLoading(false);
      }
    },
    [pos.bookId, pos.chapter, pos.verse]
  );

  const pickRandomVerse = useCallback((): {
    bookId: number;
    chapter: number;
    verse: number;
  } | null => {
    if (booksMeta.length === 0) return null;
    const book = booksMeta[Math.floor(Math.random() * booksMeta.length)];
    if (!book) return null;
    const chapter = Math.floor(Math.random() * book.chapters) + 1;
    const maxV = book.chapterVerseCounts[chapter - 1] ?? 1;
    const verse = Math.floor(Math.random() * maxV) + 1;
    return { bookId: book.id, chapter, verse };
  }, [booksMeta]);

  return {
    booksMeta,
    discoverThemes,
    readingPlans,
    currentBookMeta,
    currentBookData,
    currentChapterData,
    currentChapterVerseCount,
    currentVerseEntry,
    prevVersePreview,
    nextVersePreview,
    canStepPrev,
    canStepNext,
    surroundingVerses,
    relatedTopicVerses,
    isLoadingMeta,
    isLoadingBook,
    loadError,
    retryLoad,
    goToVerse,
    stepVerse,
    stepChapter,
    setTranslation,
    setReadingMode,
    setPaperTheme,
    setFontSize,
    toggleBookmark,
    setHighlight,
    saveNote,
    deleteNote,
    toggleChapterRead,
    togglePlanDay,
    ttsStatus,
    ttsLang,
    speakVerse,
    togglePauseTts,
    stopTts,
    commentaryLoading,
    commentaryError,
    commentaryData,
    fetchCommentary,
    pickRandomVerse,
  };
}
